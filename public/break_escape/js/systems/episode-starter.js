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

import { stateKey, readState, stepAwayHeld, stagesFor, worldFor, writeKind, callOutcomeKey, resumeBeatFromState } from '../minigames/episode-runner/episode-model.js';
import { writeGlobal } from './global-writer.js';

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
 * when the debrief closes). Brief-only and check episodes have no debrief, so nothing holds them.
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
