/**
 * Awareness episode starter (SE design 11 N1; PHASE7_PACKETS §2.3, packet P7-A).
 *
 * startEpisodeRunner(lockable, options) opens the 'episode-runner' overlay for the
 * kiosk's episode. The kiosk carries only minigameData.episodeId; it must equal
 * social.awarenessEpisode.id, or the player gets a gameAlert and nothing opens.
 * P7-H puts this on window (minigame-starters.js) and registers the scene.
 *
 * Returns the params the runner was started with, or null.
 */

import { stateKey, defendPrefix, readState, awarenessSettings, stepAwayHeld, stagesFor, worldFor, writeKind, callOutcomeKey, resumeBeatFromState, stepAwayBeatLive, stepAwayBeats } from '../minigames/episode-runner/episode-model.js';
import { writeGlobal } from './global-writer.js';
import { storedHeadline, bandsFor } from '../minigames/inbox-triage/triage-scoring.js';

const win = () => (typeof window !== 'undefined' ? window : {});

export const EPISODE_MISSING = 'This kiosk has no training to run.';
export const STEP_AWAY_HOLD = 'episode-step-away';
export const CA_END_HOLD = 'episode-ca-end';

/**
 * EC1 (d): the success screen's step-away hold. Read live from the saved episode state on each of
 * the screen's idle polls, so it is in place from boot and after a reload with no write of its
 * own: it holds while a stepAway episode has its defend round complete (the stage done, or the
 * round's done global true while the stage still reads defend) and its debrief neither finished
 * nor closed. Registered on window.successScreenHolds (the success screen's registry) without
 * importing that module.
 */
export function stepAwayHoldNow(w = win()) {
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episode.id) return false;
    const globals = w.gameState?.globalVariables;
    return stepAwayHeld(episode, globals?.[stateKey(episode.id)], globals);
}

export function installStepAwayHold(w = win()) {
    if (!w || typeof w !== 'object') return;
    if (!(w.successScreenHolds instanceof Map)) w.successScreenHolds = new Map();
    w.successScreenHolds.set(STEP_AWAY_HOLD, () => stepAwayHoldNow(w));
}

/**
 * X1: the success screen's Cyber Aware hold. A CA episode that runs a debrief keeps the screen
 * back until the player has read it and chosen "End the episode" (systems/ending-check.js asks
 * once the debrief is finished). Brief-only and check episodes have no debrief, so nothing holds them.
 * Non-CA games never hold.
 */
export function caEndHoldNow(w = win()) {
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episode.id) return false;
    if (!stagesFor(episode).includes('debrief')) return false;
    return w.endingCheck?.caHeld?.(w.breakEscapeConfig) === true;
}

export function installCaEndHold(w = win()) {
    if (!w || typeof w !== 'object') return;
    if (!(w.successScreenHolds instanceof Map)) w.successScreenHolds = new Map();
    w.successScreenHolds.set(CA_END_HOLD, () => caEndHoldNow(w));
}

if (typeof window !== 'undefined') { installStepAwayHold(window); installCaEndHold(window); }

/** Whether this game's episode runs a debrief stage (null with no episode). The CA end screen reads it through window. */
export function episodeHasDebriefNow(w = win()) {
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episode.id) return null;
    return stagesFor(episode).includes('debrief');
}

/**
 * Whether a step-away or world beat is live, from saved state alone: the shell's `kit_<ep>_out` /
 * `_done` pair, or a resumeOnDone beat whose `<pickedKey>Via` is "lookup" and whose done global is
 * not true. The objectives pill reads it to name the place the player was sent to.
 */
export function episodeBeatLiveNow(w = win()) {
    const globals = w.gameState?.globalVariables;
    if (stepAwayBeatLive(globals)) return true;
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episode.id) return false;
    const raw = globals?.[stateKey(episode.id)];
    if (!raw || typeof raw !== 'object') return false;
    // Any lookup beat whose done global is not true counts (the first may already be done or resumed).
    // A1: a slip beat the player went out on (Via lookup, or resumed after the held card was opened) stays live until its scene is done.
    return stepAwayBeats(episode).some((b) => b.resumeOnDone && globals?.[b.doneGlobal] !== true
        && (raw[`${b.pickedKey}Via`] === 'lookup'
            || (b.slipGlobal && raw[`${b.pickedKey}Via`] === 'resumed' && globals?.[b.slipGlobal] !== true)));
}

/**
 * X1: whether a Cyber Aware learner's results are waiting on the kiosk: the episode is at its debrief,
 * Finish has not been pressed, and no step-away or world beat has sent the learner elsewhere. Read from
 * saved state alone, so it holds after a reload. The objectives panel shows it as the next step.
 */
export function episodeResultsWaitingNow(w = win()) {
    if (w.breakEscapeConfig?.missionTitleStyle !== 'ca') return false;
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episode.id || episode.facilitated === true) return false;
    const globals = w.gameState?.globalVariables;
    if (globals?.__ca_episode_ended === true) return false; // an older save can end with Finish never pressed
    const raw = globals?.[stateKey(episode.id)];
    if (!raw || typeof raw !== 'object') return false;
    const state = readState(episode, raw);
    if (state.stage !== 'debrief' || state.done.includes('debrief') || episodeBeatLiveNow(w)) return false;
    // A holdDebrief beat keeps its waiting card up, with no Finish, until its scene is over (the runner's _debriefHeld).
    return !stepAwayBeats(episode).some((b) => b.holdDebrief && b.resumeOnDone && b.doneGlobal
        && raw[b.pickedKey] === true && raw[`${b.pickedKey}Via`] !== 'carry' && globals[b.doneGlobal] !== true);
}

const beatHandlers = new Set();
let beatSubscribedFor = null;   // the episode object the global subscriptions were made for

/**
 * Subscribe `fn` to every event that can change episodeBeatLive or episodeResultsWaiting: the episode's
 * own saved state, the step-away and world beat events, each beat's done global and the shell's `kit_<ep>_out` / `_done` pair (a kit_ prefix wildcard). The beats come from
 * gameScenario, so call it once the scenario is loaded; calling it again for the same scenario
 * adds the handler but no second set of subscriptions. Returns a function that removes the handler
 * (the shared event subscriptions stay: they only call the handler set); false for a non-function.
 */
export function onEpisodeBeatChange(fn, w = win()) {
    if (typeof fn !== 'function') return false;
    beatHandlers.add(fn);
    const unsubscribe = () => { beatHandlers.delete(fn); };
    const ed = w.eventDispatcher;
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!ed?.on || !episode || typeof episode !== 'object' || !episode.id || beatSubscribedFor === episode) return unsubscribe;
    beatSubscribedFor = episode;
    const fire = () => { for (const h of beatHandlers) { try { h(); } catch (e) { /* a listener fault must not break the game */ } } };
    const names = new Set(['episode_step_away', 'episode_world_beat', 'global_variable_changed:kit_*', `global_variable_changed:${stateKey(episode.id)}`]);
    for (const beat of stepAwayBeats(episode)) {
        if (beat.event) names.add(beat.event);
        if (beat.doneGlobal) names.add(`global_variable_changed:${beat.doneGlobal}`);
    }
    for (const n of names) ed.on(n, fire);
    return unsubscribe;
}

/**
 * The CA end card's recap for a debrief episode, read from saved state so a reload shows the same
 * card: { headline, percent, habit, research }. `headline` is the defend round's saved band (storedHeadline:
 * the result screen's headline, caps included; the band for the saved percent in an older save); `percent` is that figure, or null when the host hides results
 * (show_result false) or the run is facilitated; `habit` is strings.endCardHabit, else
 * strings.habitLine, else ''. `research` is strings.endCardResearch (a one-line pointer to look up or check at
 * work), else ''. `next` is strings.endCardNext (an optional line sending the player back to their course list), present only when set. Null when there is no saved defend record and no habit or research (nothing to recap), so
 * the card keeps only its heading. Never throws.
 */
export function episodeEndRecap(w = win()) {
    try {
        const episode = w.gameScenario?.social?.awarenessEpisode;
        if (!episode || typeof episode !== 'object' || !episode.id) return null;
        const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : '');
        const habit = str(episode.strings?.endCardHabit) || str(episode.strings?.habitLine);
        const research = str(episode.strings?.endCardResearch);
        const next = str(episode.strings?.endCardNext);
        const globals = w.gameState?.globalVariables;
        const defend = readState(episode, globals?.[stateKey(episode.id)]).defend;
        if (!defend || !Number.isFinite(defend.percent)) return (habit || research) ? { headline: '', percent: null, habit, ...(research ? { research } : {}), ...(next ? { next } : {}) } : null;
        const social = w.gameScenario?.social;
        const set = (Array.isArray(social?.triageSets) ? social.triageSets : []).find((s) => s && s.id === episode.defend?.setId);
        // The band saved with the round (<defendPrefix>band), so a capped round (a trusted trap at 90%)
        // reads as the result screen did; bandFor(percent) for a save from before the key.
        // The band belongs to the kept (best) round, whose percent is <prefix>percent; the episode state holds
        // the latest round's, which a lower, capped retry leaves different. Match the key against the kept one.
        const prefix = defendPrefix(episode.id);
        const kept = globals?.[`${prefix}percent`];
        const percent = Number.isFinite(kept) ? kept : defend.percent;
        const headline = storedHeadline(globals, prefix, percent, bandsFor(set?.bands, set?.scoringProfile));
        const shown = episode.facilitated !== true && awarenessSettings(social, w.breakEscapeConfig).showResult;
        return { headline: str(headline), percent: shown ? Math.round(percent) : null, habit, ...(research ? { research } : {}), ...(next ? { next } : {}) };
    } catch (e) {
        return null;
    }
}

if (typeof window !== 'undefined') {
    window.episodeHasDebrief = () => episodeHasDebriefNow(window);
    window.episodeBeatLive = () => episodeBeatLiveNow(window);
    window.episodeResultsWaiting = () => episodeResultsWaitingNow(window);
    window.episodeEndRecap = () => episodeEndRecap(window);
    window.onEpisodeBeatChange = (fn) => onEpisodeBeatChange(fn, window);
}

/**
 * E2: settle a world hold left open by a reload. The hold's cap clock and watcher live in page
 * memory, so after a reload nothing would end it until the learner opened the kiosk, and the
 * beat's window mappings gated on the hold global would stay armed. On game load this writes the
 * hold global true (one delta, then a sync) when the episode has a hold, its call's outcome is
 * set, the learner is at the write stage and the hold global is falsy. It does not touch the stage
 * state or open anything: the runner's own open completes the stage and flips. Returns true when
 * it wrote. `write` is a test seam.
 */
export function settleHeldWorld(w = win(), write = writeGlobal) {
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episode.id) return false;
    const hold = worldFor(episode)?.holdUntil;
    if (!hold || writeKind(episode) !== 'call') return false;
    const globals = w.gameState?.globalVariables;
    if (!globals || globals[hold]) return false;
    const outcome = globals[callOutcomeKey(episode.attack.callId)];
    if (typeof outcome !== 'string' || !outcome) return false;
    // the runner's own test (_settleCall): only a learner already at the write stage has made the call
    if (readState(episode, globals[stateKey(episode.id)]).stage !== 'write') return false;
    write(hold, true, { openChat: false });
    w.stateSync?.sync?.();
    return true;
}

if (typeof window !== 'undefined') window.settleHeldWorld = () => settleHeldWorld(window);
if (typeof window !== 'undefined') window.startStepAwayWatchFromState = () => startStepAwayWatchFromState(window);

/**
 * E3: restart a resumeOnDone beat's watcher after a reload. The watcher's timer lives in page
 * memory, so a reload between Look up and the done global would leave the learner out in the room
 * with the kiosk never reopening. A pure function of the saved episode state: the watcher starts
 * for a beat whose `<pickedKey>Via` is "lookup" (Look up picked, next stage not started) and for
 * nothing else, whatever the done global says (a true one reopens after the grace). The spot did
 * not survive the reload, so the return makes no move: a reload spawns the learner in the start
 * room, which holds the kiosk. Dynamically imports the runner module (only when it starts).
 * Returns the beat started, or null. `watch` is a test seam.
 */
export async function startStepAwayWatchFromState(w = win(), watch = null) {
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episode.id) return null;
    const globals = w.gameState?.globalVariables;
    const beat = resumeBeatFromState(episode, globals?.[stateKey(episode.id)]);
    if (!beat) return null;
    const run = watch ?? (await import('../minigames/episode-runner/episode-runner-minigame.js')).watchStepAway;
    run({
        episode, beat,
        reopen: { title: episode.brand?.name || 'Training', episode, state: readState(episode, globals[stateKey(episode.id)]),
            requiresKeyboardInput: true, disableClose: true, resume: true, suspended: false },
        globals: () => win().gameState?.globalVariables || null,
        now: () => Date.now(),
        returnToSpot: null,
        schedule: (fn, ms) => setTimeout(fn, ms),
        clearScheduled: (h) => clearTimeout(h)
    });
    return beat;
}

export function startEpisodeRunner(lockable, options = {}) {
    const w = win();
    const episodeId = lockable?.scenarioData?.minigameData?.episodeId;
    const episode = w.gameScenario?.social?.awarenessEpisode;
    if (!episode || typeof episode !== 'object' || !episodeId || episode.id !== episodeId) {
        console.error(`[episode] Kiosk episodeId "${episodeId}" does not match social.awarenessEpisode`,
            episode?.id ?? null);
        w.gameAlert?.(EPISODE_MISSING, 'error', 'Error', 3000);
        return null;
    }
    if (!w.MinigameFramework) {
        console.error('MinigameFramework not available');
        w.gameAlert?.('Kiosk unavailable.', 'error', 'Error', 3000);
        return null;
    }
    if (!w.MinigameFramework.mainGameScene) {
        w.MinigameFramework.init(w.game);
    }
    const state = readState(episode, w.gameState?.globalVariables?.[stateKey(episode.id)]);
    const params = {
        title: lockable?.scenarioData?.name || episode.brand?.name || 'Training',
        lockable,
        episode,
        state,
        requiresKeyboardInput: true, // socialOverlayParams' two keys, without its import chain
        disableClose: true,
        ...options
    };
    w.MinigameFramework.startMinigame('episode-runner', null, params);
    return params;
}

export default startEpisodeRunner;
