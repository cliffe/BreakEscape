/**
 * Move the scenario clock forward for a live proof (window.__test.advanceScenarioClock).
 * Test bridge only: loaded by the bridge, which never ships to players.
 *
 * A jump of `ms` is played as if that much game time had passed with the player standing
 * still. It is cut into steps that end at the next moment something falls due, and after
 * each step the game's own checks run (the dispatcher's update, the NPC manager's timed
 * message check, which also ticks the mail queue). So each due timer fires once and in due
 * order, and a timer or timed text that a fired timer starts counts only the rest of the jump
 * (a mapping's delayMs does not: see below).
 *
 * The jump stops (`stopped: 'conversation'`) at the first step where a conversation has started
 * but not yet opened: a timed conversation was delivered, a scripted one is queued or in its
 * start delay, or the ringer has a call queued, ringing or answered and not yet open. In play the
 * player would be taken into it, so the caller lets it open, plays it, then jumps `leftMs`.
 * A conversation that is already open does not stop the jump.
 *
 * What moves (every start time goes back by the step, so "now minus start" grows):
 *   - ScenarioTimerDispatcher (ui/scenario-timer-dispatcher.js): startTime, the started
 *     startOnGlobal timers, and the idle-run marks for waitUntilIdle / idleForMs timers.
 *     A holdWhileForced timer does not move while a forced call holds it, nor a
 *     holdInVmContext timer while the player is in the VM view, as in play.
 *   - ScenarioTimerUI (ui/scenario-timer.js): its own startTime and started timers. It reads
 *     the dispatcher when there is one; its own copy is kept in step for the fallback.
 *   - GameClock (systems/game-clock.js): startTime, so message stamps, the in-game time and
 *     the saved scenarioClock.elapsedMs move with the timers (a reload resumes after the jump).
 *   - NPCManager timed messages and timedConversations (gameStartTime) and the text pacing
 *     mark (_lastTimedTextAt).
 *   - MailScheduler job deadlines (_due): replies and timed mail.
 *
 * What does not move: NPC routines, needs and bark cooldowns, Phaser scene time and tweens,
 * the mail client's authored scene time (a fixed "HH:MM"), the server's doom drift (it
 * counts server time), and anything read from the wall clock. Event mapping delayMs and
 * barkDelay (real setTimeout, counted in pendingDelayedMappings) and holdWhileGlobal releases
 * (texts and mappings waiting for a global to clear) also run on real time.
 */

/** Most steps in one jump; the rest of the jump is then applied in one go (`truncated`). */
export const MAX_STEPS = 500;

function finite(n) { return typeof n === 'number' && Number.isFinite(n); }

/** True while a holdWhileForced timer is held (a forced call playing its lines). */
function forcedHold(d) {
    try { return !!(d._forcedMinigameOpen?.() && !d._forcedCallAwaitingChoice?.()); } catch (e) { return false; }
}

/** True while the player is in the VM view, where holdInVmContext timers stand still. */
function vmHold() {
    try { return !!window.isVmContextActive?.(); } catch (e) { return false; }
}

/** 'debrief' while the final debrief freeze holds the timers, 'mission-over' once concluded, else null. */
function timersStop() {
    try {
        if (window.scenarioTimersMissionOver?.() === true) return 'mission-over';
        if (window.scenarioTimersStopped?.() === true) return 'debrief';
    } catch (e) { /* no dispatcher */ }
    return null;
}

/** The stop's start (ui/scenario-timer-dispatcher.js scenarioTimersStoppedSince), or null. */
function stopSince() {
    try { const s = window.scenarioTimersStoppedSince?.(); return finite(s) ? s : null; } catch (e) { return null; }
}

function isVmHoldTimer(t) {
    return t.holdInVmContext === true && !!t.startOnGlobal && !t.progressBar;
}

/**
 * How many conversations have started but not yet opened. Reads only:
 * scriptedConversationActive() would clear the manager's record.
 */
function pendingCount(npc, ringer) {
    let n = npc?._scriptedCallQueue?.length || 0;
    if (npc?._scriptedCall && !npc._scriptedCall.minigame) n++; // inside its start delay
    try {
        n += ringer?.queueLength?.() || 0;
        const call = ringer?.current?.();
        if (call && (call.state === 'ringing' || call.state === 'held' || (call.state === 'connected' && !call.opened))) n++;
    } catch (e) { /* no ringer state to read */ }
    return n;
}

/** Mapping delayMs and barkDelay timers still waiting on real time (earshot polls are not counted). */
function delayedMappingCount(npc) {
    let n = 0;
    for (const timers of npc?._delayedMappings?.values?.() || []) {
        for (const key of timers.keys()) if (!String(key).startsWith('earshot:')) n++;
    }
    return n;
}

/** Offer the moments a held text is released whatever the player is doing (_heldForIdle, _heldForCall). */
function offerHoldCaps(m, elapsed, npc, offer) {
    const fallback = npc.constructor?.DEFAULT_WAIT_IDLE_MAX_MS ?? 120000;
    if (m.waitUntilIdle) {
        const own = Math.round(Number(m.maxWaitMs));
        offer(m.triggerTime + (own > 0 ? own : fallback) - elapsed);
    }
    if (!m.deliverWhileTalking) offer(m.triggerTime + fallback - elapsed);
}

/** Push every clock `step` ms into the past. */
function shiftAll(step, deps) {
    const { dispatcher: d, timerUI: ui, gameClock, npcManager: npc, mailScheduler: mail } = deps;
    const held = forcedHold(d);
    const vm = vmHold();
    const skip = (timers, id) => (held && timers.some(t => t.id === id && t.holdWhileForced && t.startOnGlobal))
        || (vm && timers.some(t => t.id === id && isVmHoldTimer(t)));
    // Stopped (the final debrief, or the mission over): scenario timers, and texts, calls and mail counting from
    // before the stop, stand still; the game clock and what the debrief itself sent move on
    if (timersStop()) {
        const since = stopSince();
        if (gameClock && finite(gameClock.startTime)) gameClock.startTime -= step;
        if (npc) {
            if (finite(npc.gameStartTime)) npc.gameStartTime -= step;
            if (finite(npc._lastTimedTextAt)) npc._lastTimedTextAt -= step;
            for (const m of [...(npc.timedMessages || []), ...(npc.timedConversations || [])]) {
                if (m && !m.delivered && finite(m.triggerTime) && npc._heldByStop?.(m, since)) m.triggerTime += step;
            }
        }
        if (mail?._due instanceof Map) {
            for (const [id, at] of mail._due) if (finite(at) && !mail._heldByStop?.(id, since)) mail._due.set(id, at - step);
        }
        return;
    }
    if (finite(d.startTime)) d.startTime -= step;
    if (finite(d._idleSince)) d._idleSince -= step;
    if (finite(d._chatIdleSince)) d._chatIdleSince -= step;
    if (finite(d._screensClosedAt)) d._screensClosedAt -= step;
    for (const [id, at] of d._timerStartTimes) {
        if (finite(at) && !skip(d.timers, id)) d._timerStartTimes.set(id, at - step);
    }
    if (ui) {
        if (finite(ui.startTime)) ui.startTime -= step;
        for (const [id, at] of ui._timerStartTimes || []) {
            if (finite(at) && !skip(ui.timers || [], id)) ui._timerStartTimes.set(id, at - step);
        }
    }
    if (gameClock && finite(gameClock.startTime)) gameClock.startTime -= step;
    if (npc) {
        if (finite(npc.gameStartTime)) npc.gameStartTime -= step;
        if (finite(npc._lastTimedTextAt)) npc._lastTimedTextAt -= step;
    }
    if (mail?._due instanceof Map) {
        for (const [id, at] of mail._due) if (finite(at)) mail._due.set(id, at - step);
    }
    // Progress bars count filled time, not "now minus start": fill them by the step (a held bar stays put)
    d.advanceProgressBars?.(step);
}

/** Milliseconds until the next thing falls due (> 0), or null when nothing is waiting on time. */
function nextDueIn(now, deps) {
    const { dispatcher: d, npcManager: npc, mailScheduler: mail } = deps;
    let best = null;
    const offer = (v) => { if (finite(v) && v > 0 && (best === null || v < best)) best = v; };
    const held = forcedHold(d);
    const stop = timersStop();
    const since = stop ? stopSince() : null;
    for (const t of stop ? [] : d.timers || []) {
        if (d.isDone(t.id) || d._inFlight?.has(t.id)) continue;
        if (t.progressBar && typeof d.progressBarRemainingMs === 'function') {
            if (!d._barHeld?.()) offer(d.progressBarRemainingMs(t));
            continue;
        }
        let start;
        if (t.startOnGlobal) {
            start = d._timerStartTimes.get(t.id);
            if (!finite(start)) continue; // dormant
            if (held && t.holdWhileForced) continue;
            if (vmHold() && isVmHoldTimer(t)) continue;
        } else start = d.startTime;
        const elapsed = now - start;
        const delay = Number(t.delayMs) || 0;
        offer(delay - elapsed);
        // waitForScreens: the settle beat after the last window closed
        if (t.waitUntilIdle && t.waitForScreens === true && finite(d._screensClosedAt)) {
            const settle = Math.min(Math.max(Number(t.settleMs) || 0, 0), d.constructor?.SETTLE_MAX_MS ?? 0);
            offer(d._screensClosedAt + settle - now);
        }
        // An idle-gated timer can also come due when its cap passes or its quiet spell ends
        const cap = Number(t.idleMaxWaitMs) > 0 ? Number(t.idleMaxWaitMs) : 0;
        if (cap) { offer(delay + cap - elapsed); offer(delay + 2 * cap - elapsed); }
        const idleFor = Number(t.idleForMs) > 0 ? Number(t.idleForMs) : 0;
        if (idleFor) {
            const grace = Math.min(idleFor, d.constructor?.CAP_GRACE_MS ?? idleFor);
            for (const since of [d._idleSince, d._chatIdleSince]) {
                if (finite(since)) { offer(since + idleFor - now); offer(since + grace - now); }
            }
        }
    }
    if (npc && finite(npc.gameStartTime)) {
        const elapsed = now - npc.gameStartTime;
        for (const m of [...(npc.timedMessages || []), ...(npc.timedConversations || [])]) {
            if (m && !m.delivered && finite(m.triggerTime) && !(stop && npc._heldByStop?.(m, since))) offer(m.triggerTime - elapsed);
        }
        for (const m of npc.timedMessages || []) {
            if (m && !m.delivered && finite(m.triggerTime)) offerHoldCaps(m, elapsed, npc, offer);
        }
        // Texts due together are paced; the next one may go once the gap has passed
        const gap = typeof npc._phoneTextGapMs === 'function' ? Number(npc._phoneTextGapMs()) : NaN;
        const waitingText = (npc.timedMessages || []).some(m => m && !m.delivered && finite(m.triggerTime) && elapsed >= m.triggerTime);
        if (waitingText && finite(gap) && finite(npc._lastTimedTextAt)) offer(npc._lastTimedTextAt + gap - now);
    }
    if (mail?._due instanceof Map && (mail.state?.jobs?.length ?? 0) > 0) {
        for (const [id, at] of mail._due) if (!(stop && mail._heldByStop?.(id, since))) offer(at - now);
    }
    return best;
}

/**
 * @param {*} ms - milliseconds to move forward: a finite number, 0 or more
 * @param {object} deps - { dispatcher, timerUI, gameClock, npcManager, mailScheduler, phoneRinger, isPaused(), now() }
 * @returns {object} { ok: true, advancedMs, leftMs, stopped, fired, cancelled, texts, conversations, waiting,
 *   pendingConversations, pendingDelayedMappings, steps, truncated } or { ok: false, reason }.
 *   advancedMs: the time really moved; leftMs: the rest of ms after a stop (else 0); stopped: 'conversation' or null. fired: timer ids in the order they fired (a timer skipped by its
 *   condition counts as fired, as in the dispatcher); waiting: timers that are due but held
 *   (waitUntilIdle while the player is busy, a give_item still settling).
 */
export function advanceScenarioClock(ms, deps = {}) {
    if (typeof ms !== 'number') return { ok: false, reason: 'not-a-number', got: typeof ms };
    if (!Number.isFinite(ms)) return { ok: false, reason: 'not-finite' };
    if (ms < 0) return { ok: false, reason: 'negative' };
    const d = deps.dispatcher;
    if (!d || typeof d.update !== 'function' || !(d._timerStartTimes instanceof Map)) return { ok: false, reason: 'no-dispatcher' };
    // Under the Resume dialog or title screen the dispatcher counts nothing; a jump there would be lost
    if (d._loadOverlayUp?.()) return { ok: false, reason: 'load-overlay' };
    // A paused game (rite screen, game menu) runs no timers; firing them under it would not match play
    if (deps.isPaused?.()) return { ok: false, reason: 'game-paused' };
    const now = deps.now || (() => Date.now());
    const npc = deps.npcManager && typeof deps.npcManager._checkTimedMessages === 'function' ? deps.npcManager : null;
    const all = { ...deps, npcManager: npc };

    const firedBefore = new Set(d.firedTimers);
    const cancelledBefore = new Set(d._cancelledTimers);
    const fired = [];
    const cancelled = [];
    const seen = new Set();
    const texts = [];
    const conversations = [];
    const collect = () => {
        for (const id of d.firedTimers) if (!firedBefore.has(id) && !seen.has(`f:${id}`)) { seen.add(`f:${id}`); fired.push(id); }
        for (const id of d._cancelledTimers) if (!cancelledBefore.has(id) && !seen.has(`c:${id}`)) { seen.add(`c:${id}`); cancelled.push(id); }
        if (!npc) return;
        for (const m of npc.timedMessages || []) {
            if (m?.delivered && !seen.has(m)) { seen.add(m); texts.push(m.id || m.npcId || null); }
        }
        for (const c of npc.timedConversations || []) {
            if (c?.delivered && !seen.has(c)) { seen.add(c); conversations.push(`${c.npcId}:${c.targetKnot || ''}`); }
        }
    };
    // Things already delivered before the jump are not reported
    for (const m of npc?.timedMessages || []) if (m?.delivered) seen.add(m);
    for (const c of npc?.timedConversations || []) if (c?.delivered) seen.add(c);

    const run = () => {
        d.update(now());
        collect();
        if (npc) { npc._checkTimedMessages(); collect(); }
    };

    const pending = () => pendingCount(deps.npcManager, deps.phoneRinger);
    let left = ms;
    let steps = 0;
    // One step's checks; true when a conversation is now waiting to open
    const runAndCheck = () => {
        const delivered = conversations.length;
        run();
        return conversations.length > delivered || pending() > 0;
    };
    // Already waiting when called: move nothing. Otherwise anything already due goes first
    let stopped = pending() > 0 || runAndCheck();
    while (!stopped && left > 0 && steps < MAX_STEPS) {
        const next = nextDueIn(now(), all);
        const step = next === null ? left : Math.min(left, Math.max(1, Math.ceil(next)));
        shiftAll(step, all);
        left -= step;
        steps++;
        stopped = runAndCheck();
    }
    const truncated = !stopped && left > 0;
    if (truncated) {
        shiftAll(left, all);
        left = 0;
        stopped = runAndCheck();
    }

    const t = now();
    const waiting = [];
    for (const timer of d.timers || []) {
        if (d.isDone(timer.id)) continue;
        if (d._inFlight?.has(timer.id)) { waiting.push(timer.id); continue; }
        if (timer.progressBar && typeof d.progressBarRemainingMs === 'function') {
            if (d.progressBarRemainingMs(timer) === 0) waiting.push(timer.id);
            continue;
        }
        const start = timer.startOnGlobal ? d._timerStartTimes.get(timer.id) : d.startTime;
        if (finite(start) && t - start >= (Number(timer.delayMs) || 0)) waiting.push(timer.id);
    }
    // The timers' own stop ('debrief', 'mission-over') is reported when no conversation stopped the jump: the
    // whole jump was applied, but only to the clock and to what the debrief sent
    return {
        ok: true, advancedMs: ms - left, leftMs: left, stopped: stopped ? 'conversation' : timersStop(),
        fired, cancelled, texts, conversations, waiting,
        pendingConversations: pending(), pendingDelayedMappings: delayedMappingCount(deps.npcManager),
        steps, truncated
    };
}
