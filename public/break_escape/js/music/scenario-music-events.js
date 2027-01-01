/**
 * scenario-music-events.js
 *
 * Data-driven music event wiring for Break Escape.
 * Reads the `music.events` array from the loaded scenario JSON and registers
 * the appropriate listeners on window.eventDispatcher so that gameplay events
 * automatically switch the active music playlist via MusicController.
 *
 * Supported trigger formats:
 *   "game_loaded"                          — fires once when the game is ready
 *   "conversation_closed:<npcId>"          — NPC conversation window closes
 *   "npc_hostile_state_changed"            — any NPC's hostile flag changes
 *   "global_variable_changed:<varName>"    — a global game variable changes
 *   "all_hostiles_ko"                      — special: all currently hostile NPCs are KO'd
 *
 * Optional per-event fields:
 *   condition  — JS expression string evaluated against event data (e.g. "isHostile === true")
 *   fade       — boolean, defaults to true
 *   restoreOnReload — true: a global_variable_changed cue is replayed after a reload (reloadCueEntry)
 */

import MusicController from './music-controller.js';
import { buildEndSequence, replayEndingEntry } from './closing-sequence.js';
import { playEndingMusic, whenEndingAudible } from './ending-audio.js';
import { MUSIC_CONFIG } from './music-config.js';
import { concludeWithRetry, offlineEndingOptions, refusedEndingOptions, queueConcludeRetry, withScoreLine, withCaseClosedLine, scoreStatusNote } from './conclude-mission.js';

const TAG = '[ScenarioMusic]';

/**
 * Safely evaluate a condition string against an event data object.
 * Returns true if no condition is specified.
 * Isolates eval so unknown properties don't throw.
 *
 * @param {string|undefined} condition - JS expression string
 * @param {object} data               - event data object
 * @returns {boolean}
 */
function evaluateCondition(condition, data) {
    if (!condition) return true;
    try {
        // Build a local scope from the event data keys so the expression can
        // reference them directly (e.g. "isHostile === true" or "value === true").
        // Also expose globalVars (window.gameState.globalVariables) so conditions
        // can check persistent state like "!globalVars.briefing_played".
        const scope = Object.assign(
            { globalVars: window.gameState?.globalVariables || {} },
            data || {}
        );
        const keys = Object.keys(scope);
        const values = keys.map(k => scope[k]);
        // eslint-disable-next-line no-new-func
        const fn = new Function(...keys, `return (${condition});`);
        return !!fn(...values);
    } catch (err) {
        console.warn(`${TAG} Failed to evaluate condition "${condition}":`, err);
        return false;
    }
}

/**
 * Options for the credits screen on reload of a concluded game: the same card and
 * credits the live ending showed, rebuilt from the saved globals. No music or
 * forced-close options, since nothing is playing. Null when the scenario has none.
 * @param {object} scenario - window.gameScenario
 * @param {object} [globals] - defaults to window.gameState.globalVariables
 * @param {number|null} [score] - defaults to breakEscapeConfig.missionScore (null when a host owns scoring)
 * @param {object|null} [counts] - defaults to breakEscapeConfig.missionScoreCounts when score is defaulted too
 */
export function endingReplayOptions(scenario, globals, score, counts) {
    const found = replayEndingEntry(
        scenario?.music?.events,
        globals || window.gameState?.globalVariables || {},
        (cond, data) => evaluateCondition(cond, data),
        typeof window !== 'undefined' ? window.deductionRuntime?.case?.credits : undefined
    );
    if (!found) return null;
    const shown = score !== undefined ? score : (typeof window !== 'undefined' ? window.breakEscapeConfig?.missionScore : null);
    const num = Number.isFinite(shown) ? shown : null;
    const made = score !== undefined ? counts : (typeof window !== 'undefined' ? window.breakEscapeConfig?.missionScoreCounts : null);
    const credits = withScoreLine(withCaseClosedLine(found.sequence, scenario, { caseClosedLine: found.entry.caseClosedLine }), num, made);
    // A reload of a concluded game: ask for "How you did" now (ui/case-outcome.js)
    if (typeof window !== 'undefined' && window.breakEscapeConfig?.missionConcludedAt) window.caseOutcome?.askEarly?.(credits);
    return {
        credits,
        endNote: scoreStatusNote(num),
        headerText: found.entry.headerText,
        statusText: found.entry.statusText,
        threatText: found.entry.threatText,
        threatTone: found.entry.threatTone,
        outcome: found.entry.outcome,
    };
}
if (typeof window !== 'undefined') window.endingReplayOptions = endingReplayOptions;

/**
 * Can an ending entry still fire in this game (conclusionScreen.deferToMusic)? True when some music
 * event that carries credits or a closing card has a `global_variable_changed:<name>` trigger whose
 * global is set now and whose condition holds with the event's data. The same test replayEndingEntry
 * applies, minus the credits it would build. An entry on any other trigger never counts: only a
 * global trigger can be told to be set or setting from here.
 * @param {Array} events - scenario.music.events
 * @param {object} globals - window.gameState.globalVariables
 * @param {(condition: string, data: object) => boolean} test
 * @returns {boolean}
 */
export function endingEntryCanFire(events, globals, test) {
    for (const entry of events || []) {
        if (!entry || !(entry.credits?.length || entry.closingCard)) continue;
        const m = /^global_variable_changed:(.+)$/.exec(entry.trigger || '');
        if (!m) continue;
        const data = { name: m[1], value: globals?.[m[1]] };
        if (!data.value) continue;
        if (entry.condition && !test(entry.condition, data)) continue;
        return true;
    }
    return false;
}

/**
 * conclusionScreen.deferToMusic: can a music ending still fire in this game? True when the credits
 * already own the screen or the ending question is up, or when an ending entry's trigger global is
 * set and its condition holds. False once the player chose "Keep going" (the entry is held), so the
 * aim's own screen shows instead. (Opt-in; objectives-manager asks.)
 * @param {object} scenario - window.gameScenario
 * @param {object} [globals] - defaults to window.gameState.globalVariables
 */
export function endingCanFire(scenario, globals) {
    if (_endingHeld) return false;
    if (_endingOwnsMusic || _endingCheckPending) return true;
    return endingEntryCanFire(
        scenario?.music?.events,
        globals || window.gameState?.globalVariables || {},
        (cond, data) => evaluateCondition(cond, data),
        typeof window !== 'undefined' ? window.deductionRuntime?.case?.credits : undefined
    );
}
if (typeof window !== 'undefined') {
    window.musicEndingCanFire = endingCanFire;
    // A music ending has fired and has no result yet: its question is up, or the server is being asked
    window.musicEndingInFlight = () => _endingCheckPending || _endingAsking;
    window.musicEndingOwnsScreen = () => _endingOwnsMusic;
}

/**
 * The global that records which song the live ending played, so a reload of the
 * concluded game plays the same one (a shuffled playlist would pick another). It is
 * not declared in any scenario, so it stays out of the inks; it is saved to the
 * server with the other globals, so it holds on any device.
 */
export const ENDING_TRACK_GLOBAL = 'ending_track_heard';

/** Set a global the way the game's own setters do, and save it. */
function setEndingTrackGlobal(title, syncNow) {
    const globals = window.gameState?.globalVariables;
    if (!globals || !title) return;
    const oldValue = globals[ENDING_TRACK_GLOBAL];
    if (oldValue === title) return;
    globals[ENDING_TRACK_GLOBAL] = title;
    window.npcConversationStateManager?.broadcastGlobalVariableChange?.(ENDING_TRACK_GLOBAL, title, null);
    window.eventDispatcher?.emit?.(`global_variable_changed:${ENDING_TRACK_GLOBAL}`,
        { name: ENDING_TRACK_GLOBAL, value: title, oldValue });
    console.log(`${TAG} Ending track recorded: '${title}'`);
    if (syncNow) window.stateSync?.sync?.();
}

/**
 * Record the song an ending entry is playing. Call right after asking
 * MusicController for it: the leader has chosen the track by then (the conclude
 * request's sync then carries it); otherwise wait for its trackchange and save then.
 */
function rememberEndingTrack(entry) {
    if (!entry?.playlist) return;
    const st = MusicController.getState?.();
    if (MusicController.isLeader && st?.playlist === entry.playlist && st.trackTitle) {
        setEndingTrackGlobal(st.trackTitle, false);
        return;
    }
    const onTrack = (e) => {
        if (e?.detail?.playlist !== entry.playlist) return;
        window.removeEventListener('musiccontroller:trackchange', onTrack);
        setEndingTrackGlobal(e.detail.title, true);
    };
    window.addEventListener('musiccontroller:trackchange', onTrack);
}

// Once an ending's credits are up, the ending owns the music: no later event (a
// game_loaded mood on reload, a global set after the credits) plays under or after it.
let _endingOwnsMusic = false;
// The ending was held by "Keep going": nothing shows until the player ends it, so a deferred aim screen must.
let _endingHeld = false;
export function endingOwnsMusic() { return _endingOwnsMusic; }
export function _resetEndingMusicLock() { _endingOwnsMusic = false; _endingHeld = false; clearRefusedRetry(); }

/**
 * Reload of a concluded game: play the track the live ending played with these
 * credits (the same entry endingReplayOptions rebuilds them from). On a fresh page
 * the browser may hold audio until the first click or key; the returned options
 * make the visualiser hold the credits until the track sounds.
 * @param {object} scenario - window.gameScenario
 * @param {object} [globals]
 * @param {object} [deps] - passed to playEndingMusic (tests)
 * @returns {{creditsAfter: Promise, autoStop?: boolean}|null}
 */
export function startEndingReplayMusic(scenario, globals, deps) {
    const saved = globals || window.gameState?.globalVariables || {};
    const found = replayEndingEntry(
        scenario?.music?.events,
        saved,
        (cond, data) => evaluateCondition(cond, data),
        typeof window !== 'undefined' ? window.deductionRuntime?.case?.credits : undefined
    );
    if (!found) return null;
    _endingOwnsMusic = true;
    // A shuffled playlist (m10 arrest, m09 victory) picked a song at the live ending;
    // play that one again, when it is still in the entry's playlist.
    const heard = saved[ENDING_TRACK_GLOBAL];
    const inPlaylist = typeof heard === 'string' &&
        !!MUSIC_CONFIG.playlists[found.entry.playlist]?.tracks?.some(t => t.title === heard);
    const entry = inPlaylist ? { ...found.entry, track: heard } : found.entry;
    const { ready } = playEndingMusic(entry, { mc: MusicController, ...deps });
    const opts = { creditsAfter: ready };
    if (found.entry.autoStop) opts.autoStop = true;
    return opts;
}
if (typeof window !== 'undefined') window.startEndingReplayMusic = startEndingReplayMusic;

/**
 * Check whether any still-alive hostile NPC exists.
 * Returns true if at least one NPC is hostile AND not KO'd AND not hidden by a
 * setVisible:false mapping (a hidden NPC cannot attack, so it cannot keep a fight going).
 * An NPC that merely starts hidden has no recorded state and still counts.
 *
 * @returns {boolean}
 */
export function anyHostilesAlive() {
    if (!window.npcManager || !window.npcHostileSystem) return false;

    const npcs = window.npcManager.getAllNPCs(); // Array of NPC objects
    for (const npc of npcs) {
        const npcId = npc.id;
        if (window.npcManager.isHiddenByMapping?.(npcId)) continue;
        if (window.roomDormancy?.isNpcDormant?.(npcId)) continue;   // a previewed room's NPC is no live threat until it wakes
        if (
            window.npcHostileSystem.isNPCHostile(npcId) &&
            !window.npcHostileSystem.isNPCKO(npcId)
        ) {
            return true;
        }
    }
    return false;
}

/**
 * Handle a music event entry — switch playlist or play a specific track,
 * optionally stopping after one track and/or displaying a credits scroll.
 *
 * Supported entry fields (in addition to trigger/condition/fade):
 *   track          — title of a specific track to play (requires playlist)
 *   playlist       — playlist key to switch to
 *   stopAfterTrack — if true, stop playback when the current track ends
 *   credits        — array of { text, style?, condition? } lines for the
 *                    BondVisualiser credits scroll; conditions are evaluated
 *                    against globalVars at trigger time. A { section, people,
 *                    lines } item is a block (closing-sequence.js)
 *   closingCard    — { lines, teaser } shown before the credits (closing-sequence.js)
 *   headerText     — visualiser header for this ending (default MISSION COMPLETE // AUDIO INTEL)
 *   statusText     — visualiser STATUS row for this ending (default MONITORING)
 *   threatText     — visualiser THREAT row once the credits roll (default: the stated outcome, ACTIVE for a failed ending, else ASSESSED)
 *   threatTone     — "red" | "green" | "cyan": the colour of threatText (known words pick their own)
 *   outcome        — "contained" | "active": the end state, when threatText is not set (a credit line may carry it too)
 *   caseClosedLine — false: a deduction scenario's "Case closed" credits line is left out of this ending (a lost case)
 *
 * @param {object} entry - music event config entry
 * @param {object} data  - event payload
 */
function switchIfConditionMet(entry, data) {
    if (!evaluateCondition(entry.condition, data)) return;

    // The credits are up (or were, on a concluded game): leave the ending's music alone.
    if (_endingOwnsMusic) {
        console.log(`${TAG} Trigger '${entry.trigger}' ignored: the ending owns the music`);
        return;
    }

    // An entry carrying credits is the story's ending. If optional objectives are still open
    // the player is asked first (systems/ending-check.js): the ending music and credits wait
    // for the answer, and "Keep going" holds the ending for the objectives panel's button.
    const hasEnding = !!(entry.credits?.length || entry.closingCard);
    // deferToMusic: the ending has fired, so the aim's screen stops waiting for it and never opens beside it
    if (hasEnding) { try { window.objectivesManager?.musicEndingTookOver?.(); } catch (e) { console.warn(`${TAG} takeover note failed:`, e); } }
    if (hasEnding && window.endingCheck?.needsAnswer?.()) {
        if (_endingCheckPending) return;
        _endingCheckPending = true;
        const persist = { reason: 'credits', trigger: entry.trigger };
        window.endingCheck.confirm({ reason: 'credits', persist }).then((endNow) => {
            _endingCheckPending = false;
            if (endNow) {
                playEntry(entry, data);
            } else {
                _endingHeld = true;
                window.endingCheck.hold(() => playEntry(entry, data), { reason: 'credits', persist });
                // deferToMusic: the aim's screen was held back for this ending; it shows now instead
                try { window.objectivesManager?.openDeferredConclusionScreen?.(); } catch (e) { console.warn(`${TAG} deferred screen failed:`, e); }
            }
        }, () => {
            _endingCheckPending = false;
            playEntry(entry, data);
        });
        return;
    }
    playEntry(entry, data);
}

let _endingCheckPending = false;
let _endingAsking = false; // an ending's /conclude request is out; its credits open on the answer

const NOT_YET_FALLBACK = 'There is still required work to finish. Check your objectives.';

/** The "Not Yet" toast for a refused conclude: names only titles the objectives panel already shows. */
function showNotYetToast(missing) {
    if (!window.gameAlert) return;
    let text;
    try { text = window.endingCheck?.refusedToastText?.(missing, window.objectivesManager); } catch (e) { console.warn(`${TAG} toast text failed:`, e); }
    window.gameAlert(text || NOT_YET_FALLBACK, 'warning', 'Not Yet', 6000);
}

// One retry after a refusal that named tasks: when the last of them completes and the player is
// between scenes, the conclude is asked again once, and the ending plays if the server now agrees.
// Not kept across a reload (no honest player route reaches a refusal; see docs/IDEAS_BACKLOG.md).
let _refusedRetry = null;
let _retryTiming = { quietMs: 1500, pollMs: 500 };
export function _setRefusedRetryTiming(t) { _retryTiming = { ..._retryTiming, ...t }; }

function clearRefusedRetry() {
    const r = _refusedRetry;
    _refusedRetry = null;
    if (!r) return;
    r.offs.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });
    r.offs = [];
    if (r.poll) clearInterval(r.poll);
    r.poll = null;
}

function armRefusedRetry(entry, data, missing) {
    clearRefusedRetry();
    const tasks = (Array.isArray(missing) ? missing : []).filter(m => typeof m === 'string' && m.startsWith('task:')).map(m => m.slice(5));
    const ed = window.eventDispatcher;
    const known = window.objectivesManager?.taskIndex;
    if (!tasks.length || !ed?.on || !tasks.every(id => known?.[id])) return;
    const retry = { entry, data, tasks, offs: [], poll: null, quietSince: 0 };
    _refusedRetry = retry;
    const listen = (name, fn) => { ed.on(name, fn); retry.offs.push(() => ed.off?.(name, fn)); };

    // Waits for a clear moment: no scene open, no call ringing or queued, held for a beat.
    const tick = () => {
        if (_refusedRetry !== retry || retry.firing) return;
        const busy = !!window.objectivesManager?._sceneOpen?.()
            || !!window.phoneRinger?.current?.()
            || (window.phoneRinger?.queueLength?.() || 0) > 0;
        if (busy) { retry.quietSince = 0; return; }
        if (!retry.quietSince) { retry.quietSince = Date.now(); return; }
        if (Date.now() - retry.quietSince >= _retryTiming.quietMs) fireRefusedRetry(retry);
    };
    const onTask = (payload) => {
        if (_refusedRetry !== retry || retry.poll || payload?._reconcile) return;
        const index = window.objectivesManager?.taskIndex;
        if (!tasks.every(id => index?.[id]?.status === 'completed')) return;
        listen('minigame_ended', () => setTimeout(tick, 0));
        retry.poll = setInterval(tick, _retryTiming.pollMs);
        tick();
    };
    tasks.forEach(id => listen(`objective_task_completed:${id}`, onTask));
}

async function fireRefusedRetry(retry) {
    retry.firing = true;
    if (retry.poll) clearInterval(retry.poll);
    retry.poll = null;
    const stillOurs = () => _refusedRetry === retry && !window.objectivesManager?._conclusionHandled && !_endingOwnsMusic;
    if (!stillOurs()) { if (_refusedRetry === retry) clearRefusedRetry(); return; }
    let result2;
    try {
        result2 = await concludeMission();
    } catch (e) {
        console.warn(`${TAG} Retried conclusion failed:`, e);
        if (_refusedRetry === retry) clearRefusedRetry();
        showNotYetToast([]);
        return;
    }
    // Something else ended the mission, or a fresh credits trigger took over, while the request was out
    if (!stillOurs()) { if (_refusedRetry === retry) clearRefusedRetry(); return; }
    clearRefusedRetry();
    if (result2.concluded || result2.refused) {
        playEntry(retry.entry, retry.data, { knownResult: result2 });
        return;
    }
    console.warn(`${TAG} Retried conclusion refused again; missing:`, result2.missing);
    showNotYetToast(result2.missing);
}

/**
 * Play a music event's track and, for an ending, the credits and the conclude request.
 * `opts.knownResult`: the retry already asked the server; use its answer instead of asking again.
 */
function playEntry(entry, data, opts = {}) {
    clearRefusedRetry();
    _endingHeld = false;
    const fade = entry.fade !== false; // default true

    // An entry carrying credits owns the visualiser itself, gated on the server
    // agreeing the mission concluded. Suppress the auto-open that would
    // otherwise fire from bond-visualiser.js the instant the playlist below
    // switches to 'victory' -- that happens synchronously, long before the
    // server answers, and on a refusal it put a fullscreen end-of-mission
    // screen in front of a player who was simultaneously being told they were
    // not finished.
    const hasEnding = !!(entry.credits?.length || entry.closingCard);
    // The credits are starting: the ending is committed whatever came before it (hostile NPCs stand down)
    if (hasEnding) { try { window.endingCheck?.commit?.('credits'); } catch (e) { console.warn(`${TAG} ending commit failed:`, e); } }
    // D4: the credits are rolling, so the final debrief has begun if nothing began it earlier (scenario timers
    // freeze). Not on "Keep going", which holds the entry and never gets here. A refusal thaws (uncommit)
    if (hasEnding) { try { window.endingCheck?.beginDebrief?.('credits'); } catch (e) { /* timers carry on */ } }
    // Phone calls plan 2.3 row 28: the ringer closes only once the server agrees the mission
    // concluded (the two `result.concluded` branches below). A refusal leaves the player
    // playing, so calls must still ring.
    const closeRinger = () => {
        try { window.phoneRinger?.close?.(); } catch (e) { console.warn(`${TAG} phoneRinger.close failed:`, e); }
    };
    // The ringer is held from now until the server answers: no call rings or opens over the
    // credits while the conclude is in flight (A3 R1 m5, A2c R3 m1). Agreement closes it above;
    // a refusal lifts the hold.
    const suspendRinger = (on) => {
        try { window.phoneRinger?.suspend?.(on); } catch (e) { console.warn(`${TAG} phoneRinger.suspend failed:`, e); }
    };
    const ownsVisualiser = hasEnding;
    if (ownsVisualiser && window.BondVisualiser?.setAutoOpenSuppressed) {
        window.BondVisualiser.setAutoOpenSuppressed(true);
    }

    // An ending can fire before the player has clicked or pressed a key on this page
    // (m10's catch-up on load), while the browser still holds audio: the credits then
    // wait for the first gesture and the track, rather than scrolling past unheard.
    // Watching starts before the track is asked for, so its trackchange is seen.
    const audible = hasEnding ? whenEndingAudible(entry.track || entry.playlist, { mc: MusicController }) : null;

    // ── Music playback ────────────────────────────────────────────────────────
    // A retried ending (knownResult) leaves its own track playing: asking again would restart it.
    // "Playing" is read from the controller: the music may have moved on, or the track ended, since the refusal.
    let alreadyPlaying = false;
    if (opts.knownResult && hasEnding && entry.playlist) {
        const st = MusicController.getState?.();
        alreadyPlaying = !!st?.playing && st.playlist === entry.playlist && (!entry.track || st.trackTitle === entry.track);
    }
    if (alreadyPlaying) {
        console.log(`${TAG} Retried ending: '${entry.playlist}' already playing`);
    } else if (entry.track && entry.playlist) {
        console.log(`${TAG} Trigger '${entry.trigger}' → track '${entry.track}' in '${entry.playlist}' (fade=${fade})`);
        MusicController.playTrack(entry.track, entry.playlist, fade);
    } else if (entry.playlist) {
        console.log(`${TAG} Trigger '${entry.trigger}' → playlist '${entry.playlist}' (fade=${fade})`);
        MusicController.switchPlaylist(entry.playlist, fade);
    }

    if (hasEnding && !alreadyPlaying) rememberEndingTrack(entry);

    // ── Stop-after-one-track flag ─────────────────────────────────────────────
    // stopAfterTrack: stop music + auto-close visualiser (legacy)
    // autoStop:       stop music but keep visualiser open
    if ((entry.stopAfterTrack || entry.autoStop) && !alreadyPlaying) {
        MusicController.stopAfterCurrentTrack();
    }

    // ── Credits scroll ────────────────────────────────────────────────────────
    if (hasEnding && window.BondVisualiser) {
        // closingCard (card + teaser) first, then the credits with sections and
        // per-person clauses resolved (closing-sequence.js). Chosen now, at the
        // trigger, as the plain conditioned lines always were.
        const filteredLines = buildEndSequence(
            entry,
            window.gameState?.globalVariables || {},
            condition => evaluateCondition(condition, data),
            window.deductionRuntime?.case?.credits
        );

        // Credits mean the story is over, so this is also the moment the
        // mission concludes. The client is trusted to decide the story ended;
        // the server still gates on the scenario's concludeRequires (see
        // Game#conclude_mission!). Credits therefore open only once the server
        // has agreed, so MISSION COMPLETE can no longer print over a game the
        // server still calls in_progress -- which is exactly what used to
        // happen here, because this path opened the visualiser and never asked.
        const openCredits = (adjust = (o) => o, score = null, counts = null, concluded = false) => {
            const options = adjust({
            credits:      withScoreLine(withCaseClosedLine(filteredLines, window.gameScenario, { caseClosedLine: entry.caseClosedLine }), score, counts),
            endNote:      scoreStatusNote(score),                 // stays in the STATUS row once the credits have finished
            autoClose:    !!entry.stopAfterTrack,  // legacy: close when track ends
            autoStop:     !!entry.autoStop,         // new: stop music, keep vis open
            disableClose: !!entry.disableClose,
            missionOver:  true,                         // concluded: EXIT MISSION, no way back in
            headerText:   entry.headerText,             // optional, e.g. "MISSION FAILED // AUDIO INTEL"
            statusText:   entry.statusText,             // optional, e.g. "COMPROMISED"
            threatText:   entry.threatText,             // optional, e.g. "CONTAINED"
            threatTone:   entry.threatTone,             // optional "red" | "green" | "cyan"
            outcome:      entry.outcome,                // optional "contained" | "active"
            creditsAfter: MusicController.context?.state === 'suspended' ? audible?.ready : undefined,
            });
            window.BondVisualiser.open(options);
            // Only once the conclusion is saved can the "How you did" list be asked for
            if (concluded) window.caseOutcome?.askEarly?.(options.credits);
        };

        suspendRinger(true);
        _endingAsking = true;
        (opts.knownResult ? Promise.resolve(opts.knownResult) : concludeMission()).then((result) => {
            // Decision made: restore normal auto-open behaviour for any later
            // victory playlist change.
            window.BondVisualiser?.setAutoOpenSuppressed?.(false);

            if (result.refused) {
                // The server answered with a 4xx: the mission ends, but is not shown as complete.
                _endingOwnsMusic = true;
                closeRinger();
                openCredits(refusedEndingOptions);
                return;
            }
            // Concluded (offline included): scenario timers stop for good. No mission_concluded here (its listeners
            // are the task route's), so the timers are told directly
            if (result.concluded) {
                try { window.endScenarioTimersForMission?.(); } catch (e) { /* timers keep running */ }
            }
            if (result.concluded && result.offline) {
                // R14: the server never answered. The player keeps the ending, but it
                // says the result is not recorded yet, and the conclude is retried.
                _endingOwnsMusic = true;
                closeRinger();
                openCredits(offlineEndingOptions);
                window.__concludeRetry = queueConcludeRetry(window.breakEscapeConfig?.gameId);
                return;
            }
            if (result.concluded) {
                _endingOwnsMusic = true;
                // The score the server holds goes on the screen as the last credit line.
                closeRinger();
                openCredits(undefined, result.score, result.scoreCounts, true);
                return;
            }
            // Refused: the scenario declared technical work that is not done.
            // Say what is outstanding rather than rolling credits.
            console.warn(`${TAG} Conclusion refused; missing:`, result.missing);
            // The ending did not happen: hostiles resume (the credits entry had committed it)
            try { window.endingCheck?.uncommit?.('conclusion-refused'); } catch (e) { /* ignore */ }
            suspendRinger(false);
            // deferToMusic: no credits will roll, so the aim's screen held back for them shows
            try { window.objectivesManager?.openDeferredConclusionScreen?.(); } catch (e) { console.warn(`${TAG} deferred screen failed:`, e); }
            showNotYetToast(result.missing);
            armRefusedRetry(entry, data, result.missing);
        }).finally(() => { _endingAsking = false; });
    }
}

/**
 * Ask the server to conclude the mission. Resolves { concluded, missing, offline }.
 *
 * A request that never gets an answer (network failure, HTTP error, a body that
 * is not JSON) is retried; if every attempt fails it resolves concluded:true with
 * offline:true. The player has reached the end of the story and a dropped request
 * must not cost them the ending, but the ending then says the result is not
 * recorded yet (R14, conclude-mission.js) and the conclude keeps retrying.
 */
async function concludeMission() {
    const gameId = window.breakEscapeConfig?.gameId;
    if (!gameId) return { concluded: true, missing: [], offline: false };

    // Save first: the server checks concludeRequires against stored state, and a
    // global set moments ago (sis01's debrief_complete) only reaches it with the
    // 30 s sync. Without this the server refuses an ending the player has earned.
    await window.stateSync?.sync?.();
    // Once more: a no-op when the first was saved, a resend when it was answered
    // stale or failed. The conclude also snapshots the story globals that later
    // missions import (CARRY_OVER_PLAN.md), so the debrief's last choices matter.
    await window.stateSync?.sync?.();

    return concludeWithRetry(gameId);
}

/**
 * Wire up all music event listeners declared in the scenario.
 * Safe to call multiple times — cleans up previous listeners first.
 *
 * @param {object} scenario - window.gameScenario
 */
let _cleanupFns = [];

/**
 * The global-change entry a reload should restore: of those marked restoreOnReload, the last one in
 * list order whose global is set (truthy, so a cue on a global going false never fires on a fresh
 * game) and whose condition holds with its saved value. Plain playlist cues only (no track, credits,
 * closing card or stop). Null when none applies. Exported for tests.
 */
export function reloadCueEntry(events, globals) {
    let found = null;
    for (const entry of events || []) {
        if (entry?.restoreOnReload !== true) continue;
        const m = /^global_variable_changed:(.+)$/.exec(entry.trigger || '');
        if (!m || !entry.playlist || entry.track || entry.credits?.length || entry.closingCard) continue;
        if (entry.autoStop || entry.stopAfterTrack) continue;
        const value = globals?.[m[1]];
        if (!value) continue;
        const data = { name: m[1], value };
        if (evaluateCondition(entry.condition, data)) found = { entry, data };
    }
    return found;
}

export function initScenarioMusicEvents(scenario) {
    // Remove any previously registered listeners from a prior call
    _cleanupFns.forEach(fn => fn());
    _cleanupFns = [];
    clearRefusedRetry();

    const musicConfig = scenario?.music;
    if (!musicConfig?.events?.length) {
        console.log(`${TAG} No music events configured in scenario — starting default playlist.`);
        MusicController.startDefault();
        return;
    }

    if (!window.eventDispatcher) {
        console.warn(`${TAG} window.eventDispatcher not available — music events will not fire.`);
        return;
    }

    console.log(`${TAG} Initialising ${musicConfig.events.length} music event(s) from scenario.`);

    // Teach the ending warning how to rebuild a held credits ending after a reload
    // (systems/ending-check.js): find the ending music entry by its trigger and replay it.
    // Several endings can share one trigger (m01's abort and launch both end on the debrief
    // closing), so the entry is the first whose condition holds with the saved globals, as the
    // live trigger chose it; the first on the trigger alone played the abort ending after a launch.
    if (typeof window !== 'undefined') {
        window.endingCheck?.registerRebuilder?.('credits', (record) => {
            // A global trigger's condition reads its value ("value === true"), as replayEndingEntry gives it
            const g = /^global_variable_changed:(.+)$/.exec(record?.trigger || '');
            const data = g ? { name: g[1], value: window.gameState?.globalVariables?.[g[1]] } : {};
            const e = musicConfig.events.find(ev =>
                ev.trigger === record?.trigger && (ev.credits?.length || ev.closingCard)
                && evaluateCondition(ev.condition, data));
            return e ? (() => playEntry(e, data)) : null;
        });
    }

    for (const entry of musicConfig.events) {
        const { trigger } = entry;

        if (trigger === 'all_hostiles_ko') {
            // Special virtual trigger: listen to every npc_ko and npc_hidden and check remaining hostiles
            const handler = (data) => {
                if (anyHostilesAlive()) return; // still fighting
                switchIfConditionMet(entry, data);
            };
            window.eventDispatcher.on('npc_ko', handler);
            _cleanupFns.push(() => window.eventDispatcher.off('npc_ko', handler));
            // Hiding the last conscious hostile (setVisible:false) ends the fight too; the
            // emitter only fires for a hostile, not KO'd NPC, so a peaceful hide never switches
            window.eventDispatcher.on('npc_hidden', handler);
            _cleanupFns.push(() => window.eventDispatcher.off('npc_hidden', handler));
            // The last hostile calming down after the leash (hostile.calmAfterLeashMs) ends the fight
            // too. Only that event: a story or ink setNPCHostile(false), or influence recovery, must not
            // switch tracks mid-scene. npc_calmed:<id> is emitted after the hostile system already reads
            // calm, so anyHostilesAlive sees it. The dispatcher's trailing * matches every id.
            const calmHandler = (data) => handler(data);
            window.eventDispatcher.on('npc_calmed:*', calmHandler);
            _cleanupFns.push(() => window.eventDispatcher.off('npc_calmed:*', calmHandler));
            console.log(`${TAG} Registered 'all_hostiles_ko' (via npc_ko) → '${entry.track || entry.playlist}'`);

        } else {
            const handler = (data) => switchIfConditionMet(entry, data);
            window.eventDispatcher.on(trigger, handler);
            _cleanupFns.push(() => window.eventDispatcher.off(trigger, handler));
            console.log(`${TAG} Registered '${trigger}' → '${entry.track || entry.playlist}'`);
        }
    }

    // A reload replays only game_loaded entries, so a mood set by a global's change (threat while a
    // crisis runs) was lost. On game_loaded, after the entries above, play the last plain playlist
    // entry marked restoreOnReload (list order) whose global is set and whose condition holds now. Endings and one-track
    // cues are left out, and nothing changes while an ending owns the music.
    const onLoaded = () => {
        if (_endingOwnsMusic) return;
        const g = reloadCueEntry(musicConfig.events, window.gameState?.globalVariables);
        // Straight to the controller: playEntry would clear a held ending and its refused-retry timer
        if (g) MusicController.switchPlaylist(g.entry.playlist, false);
    };
    window.eventDispatcher.on('game_loaded', onLoaded);
    _cleanupFns.push(() => window.eventDispatcher.off('game_loaded', onLoaded));

    // If no game_loaded trigger was registered, nothing will start music at load time.
    // Fall back to the default playlist so background music still plays.
    const hasGameLoadedTrigger = musicConfig.events.some(e => e.trigger === 'game_loaded');
    if (!hasGameLoadedTrigger) {
        console.log(`${TAG} No game_loaded trigger — starting default playlist.`);
        MusicController.startDefault();
    }
}
