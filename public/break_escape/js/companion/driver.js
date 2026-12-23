/**
 * companion/driver.js - the guide plays the owner's tab (slice 4a), and hands it back.
 *
 * The owner presses "Hand over"; begin() posts `hand_over`, and on the reply lifts the bridge's
 * hold and runs the steps of each `cmd` outbox line in order, through the test bridge's own
 * real-input actions (window.__test). The run ends when the goal is reached, when something the
 * guide must not do comes up (a minigame, a popup, a fight, the ending, a hidden page, a lost
 * server), when a step fails, when the queue runs dry, when the owner takes back, or when the
 * server says someone else did. Every end calls bridge.companion.takeBack() first: it sets the
 * hold, releases synthetic keys and pointer, and cancels the engine's pending walks and taps.
 * The driver never calls hold(true) itself, and calls hold(false) only on a successful hand-over
 * once the last run's bridge call has settled.
 *
 * The driver owns every control post (hand_over, take_back, hand_back) and their retries, the 1 s
 * heartbeat (status?tab=, only while driving), the 250 ms rule poll and the visibility listener.
 * Plan: tmp/handover/companion/SLICE4_PLAN.md sections 2.2, 4, 5 and 7.4.
 *
 * No engine imports: everything goes through `bridge` (window.__test), `win` and `doc`.
 */
import { parseCmdLine, checkGoal, isEpoch } from './commands.js';

export const HEARTBEAT_MS = 1000;
export const POLL_MS = 250;
export const LAPSE_MS = 5000;
export const RETRY_MS = 1000;
export const STUCK_MS = 10000;
export const STEP_TIMEOUT_MS = 10000;
export const LOG_PEEK = 500;

const WALK_OPS = new Set(['moveToNear', 'enterRoom', 'interact', 'walk']);
const CONVERSATIONS = new Set(['person-chat', 'phone-chat']);
const OPENED = { notes: 'the notes', 'text-file': 'a file', container: 'a container' };
// Minigame ids come from the registrations in minigames/index.js (MinigameFramework.registerScene)
// and systems/minigame-registry.js (registerMinigameStarter): check new code-entry ones against this.
const NEEDS_CODE = new Set(['pin', 'password', 'code-device', 'flag-station', 'password-guesser',
    'authenticator', 'authenticator-live', 'ops-cracker', 'vm-launcher']);
const ENDING_KINDS = new Set(['ending-check-overlay', 'credits', 'success']);
const POPUP_IDS = ['laptop-popup', 'lab-popup'];
const PANEL_SELECTOR = '#be-companion-panel, #be-companion-button';

export const MESSAGES = {
    goal: "Conversation's open; over to you.",
    ringing: "Your phone's ringing; over to you.",
    code: 'This needs a code typed in; over to you.',
    screen: 'Something on screen needs you; over to you.',
    computer: 'This needs the computer; over to you.',
    fight: "Someone's turned hostile; your fight.",
    ending: "The mission's ending; over to you.",
    session: 'The game is asking about your session; over to you.',
    hidden: 'The page was hidden, so I stopped.',
    offline: 'Lost touch with the server, so I stopped.',
    stuck: "I'm stuck; over to you.",
    queueEmpty: "I've done what I planned; handing back.",
    outside: 'The guide has stopped; you are playing.',
    postFailed: 'Take back failed; press Take back again.',
    refused: 'Feedback folder was refused. Take back not saved.'
};

/** Plain words for the reasons the bridge gives when a step fails; a code never reaches the screen. */
const STEP_FAILURES = {
    'blocking-ui': 'something was in the way',
    'interaction-menu-open': 'a menu was open',
    'minigame-active': 'another screen was open',
    'blocked-by-minigame': 'another screen was open',
    'unrelated-minigame': 'another screen was open',
    'movement-prevented': "the game wouldn't let me move just then",
    'no-player': "the game wasn't ready",
    'unknown-entity': "I couldn't find what I was looking for",
    'unknown-room': "I couldn't find that room",
    'unknown-npc': "I couldn't find that person",
    'no-viable-standing-point': "I couldn't get close enough",
    'still-out-of-range': "I couldn't get close enough",
    'arrived-but-outside-plain-range': "I couldn't get close enough",
    'different-room': "that's in another room",
    stuck: 'I got stuck on the way',
    blocked: 'the way was blocked',
    timeout: 'it took too long',
    'door-locked': "the door's locked",
    'door-did-not-open': "the door didn't open",
    'did-not-cross': "I couldn't get through the door",
    'no-doorway': "I couldn't find the way through",
    'wrong-door-opened': 'the wrong door opened',
    'move-triggered-interaction': 'something got set off on the way',
    'move-interrupted-by-game-event': 'something happened on the way',
    'wrong-target': 'I reached the wrong thing',
    'wrong-target-opened': 'the wrong thing opened',
    'no-effect-confirmed': 'nothing seemed to happen'
};

// Door lock types opened by typing something in
const CODE_LOCKS = new Set(['pin', 'password']);

/** The chat line for a failed step. A reason may carry a detail after a colon (unknown-entity:desk). */
export function stepFailureText(reason, lockType = null) {
    const code = String(reason ?? '').split(':')[0];
    let words = Object.prototype.hasOwnProperty.call(STEP_FAILURES, code) ? STEP_FAILURES[code] : null;
    if (code === 'door-locked' && CODE_LOCKS.has(lockType)) words = 'the door needs a code';
    return words ? `I couldn't do that: ${words}.` : "I couldn't do that step; over to you.";
}

/** One line, at most `max` characters. */
export function oneLine(text, max = 200) {
    return String(text ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function defaultClock() {
    return {
        now: () => Date.now(),
        setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
        clearTimeout: (id) => globalThis.clearTimeout(id),
        setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
        clearInterval: (id) => globalThis.clearInterval(id)
    };
}

export function createDriver({
    bridge,
    transport,
    rules,
    tab,
    win = globalThis,
    doc = win?.document,
    onState = () => {},
    clock = defaultClock()
} = {}) {
    let holder = 'owner';
    let epoch = null;          // highest epoch seen from the server
    let statusSeen = false;
    let phase = 'idle';        // idle | pressing | running
    let driving = false;
    let lastWhy = null;
    let stepInfo = null;
    let run = null;            // the live run
    let press = null;          // the hand-over whose reply is out
    let rawPending = 0;        // bridge promises of past steps not settled yet
    let unsent = 0;            // take_back / hand_back posts still trying
    const retries = new Set();
    let destroyed = false;
    let leaving = {};          // { why: 'pagehide' } once destroyed by the page going away
    let lastKey = '';

    const companion = () => bridge?.companion || null;
    const isBusy = () => phase === 'pressing' || rawPending > 0 || unsent > 0;
    const payload = (message = null) => ({ holder, driving, waiting: driving && !run?.gotCmd, busy: isBusy(), why: lastWhy, step: stepInfo ? { ...stepInfo } : null, message });

    function emit(message = null) {
        const p = payload(message);
        const key = JSON.stringify({ ...p, message: null });
        if (message === null && key === lastKey) return;
        lastKey = key;
        try { onState(p); } catch (e) { /* the panel's problem */ }
    }

    /** bridge.companion.takeBack(): synchronous; sets the hold, releases input, cancels pending walks. */
    function takeBackBridge() {
        try { companion()?.takeBack?.(); } catch (e) { /* the hold is the bridge's job */ }
    }

    // ---- control posts -------------------------------------------------------------------------

    /**
     * Post a control action, retried every RETRY_MS until a success, a 409 or another 4xx (a
     * refused take_back puts a line in the chat; other actions stay quiet), or a status showing
     * holder owner or an epoch newer than `atEpoch`.
     * `reload` posts retry only when no reply arrives, since "unchanged" is a valid answer.
     */
    function postControl(action, body, atEpoch, { reload = false } = {}) {
        const r = { epoch: atEpoch, cancelled: false, timer: null, wake: null };
        r.cancel = () => {
            r.cancelled = true;
            if (r.timer !== null) clock.clearTimeout(r.timer);
            if (r.wake) r.wake();
        };
        retries.add(r);
        unsent++;
        (async () => {
            let failed = null;     // the chat line for a take_back the server refused
            try {
                for (;;) {
                    if (r.cancelled || destroyed) return;
                    let res;
                    try { res = await transport.sendControl(action, body); } catch (e) { res = null; }
                    if (!res) res = { ok: false, status: 0, error: 'network' };
                    if (res.ok) {
                        if (isEpoch(res.epoch)) take({ holder: res.holder, epoch: res.epoch });
                        return;
                    }
                    const status = Number(res.status) || 0;
                    if (reload && status !== 0) return;
                    if (status === 409) {
                        // Only a take_back speaks (finally, below): a stale hand_back stays quiet
                        failed = res.error === 'folder_refused' ? MESSAGES.refused : MESSAGES.postFailed;
                        return;
                    }
                    if (status >= 400 && status < 500) { failed = MESSAGES.postFailed; return; }
                    if (r.cancelled || destroyed) return;
                    await new Promise((resolve) => {
                        r.wake = resolve;
                        r.timer = clock.setTimeout(resolve, RETRY_MS);
                    });
                    r.timer = null;
                    r.wake = null;
                }
            } finally {
                retries.delete(r);
                unsent--;
                if (!destroyed) emit(action === 'take_back' ? failed : null);
            }
        })();
    }

    // ---- server state --------------------------------------------------------------------------

    /** Apply a status (or reply) the driver trusts: { holder, epoch }. */
    function take(st) {
        const h = st.holder === 'guide' ? 'guide' : st.holder === 'owner' ? 'owner' : null;
        if (!h || !isEpoch(st.epoch)) return;
        if (epoch !== null && st.epoch < epoch) return;
        const first = !statusSeen;
        statusSeen = true;
        epoch = st.epoch;
        holder = h;
        for (const r of [...retries]) {
            if (h === 'owner' || st.epoch > r.epoch) r.cancel();
        }
        if (run && (st.epoch !== run.epoch || h !== 'guide')) {
            stopRun('other-tab', MESSAGES.outside, null);
            return;
        }
        if (first && h === 'guide' && !driving) {
            postControl('take_back', { epoch, tab, why: 'reload' }, epoch, { reload: true });
        }
        emit();
    }

    function status(s) {
        if (destroyed || !s || typeof s !== 'object' || !isEpoch(s.epoch)) return;
        if (s.holder !== 'guide' && s.holder !== 'owner') return;
        const st = { holder: s.holder, epoch: s.epoch };
        if (phase === 'pressing' && press) { press.statuses.push(st); return; }
        take(st);
    }

    // ---- the run -------------------------------------------------------------------------------

    function stopRun(why, message, post, step = null) {
        if (!driving) return;
        const R = run;
        takeBackBridge();
        driving = false;
        phase = 'idle';
        run = null;
        lastWhy = why;
        stepInfo = null;
        if (R) {
            R.live = false;
            clock.clearInterval(R.heartbeat);
            clock.clearInterval(R.poll);
            try { doc?.removeEventListener?.('visibilitychange', R.onVisibility); } catch (e) { /* gone */ }
            try { R.ac.abort(); } catch (e) { /* already */ }
            if (R.wake) R.wake();
        }
        if (R && post === 'hand_back') {
            const body = { epoch: R.epoch, tab, handover: R.handover, why };
            if (step) body.step = step;
            postControl('hand_back', body, R.epoch);
        } else if (R && post === 'take_back') {
            postControl('take_back', { epoch: R.epoch, tab, why }, R.epoch);
        }
        emit(message);
    }

    function readState() {
        try { return bridge.getState({ radius: 1, limit: 1 }) || null; } catch (e) { return null; }
    }

    function newEvents(R) {
        let entries = [];
        try { entries = bridge.peekLog(LOG_PEEK) || []; } catch (e) { entries = []; }
        const out = [];
        for (const e of entries) {
            if (!e || typeof e.seq !== 'number' || e.seq <= R.logSeq) continue;
            out.push(e);
        }
        for (const e of out) if (e.seq > R.logSeq) R.logSeq = e.seq;
        return out.filter(e => e.kind === 'event');
    }

    function highestLogSeq() {
        let max = 0;
        try { for (const e of bridge.peekLog(LOG_PEEK) || []) if (typeof e?.seq === 'number' && e.seq > max) max = e.seq; } catch (e) { /* none */ }
        return max;
    }

    function popupOpen() {
        if (!doc) return false;
        for (const id of POPUP_IDS) {
            const el = doc.getElementById?.(id);
            if (el && el.style && el.style.display !== '' && el.style.display !== 'none') return true;
        }
        let frames = [];
        try { frames = Array.from(doc.querySelectorAll?.('iframe') || []); } catch (e) { frames = []; }
        return frames.some((f) => {
            if (f.closest?.(PANEL_SELECTOR)) return false;
            const r = f.getBoundingClientRect?.();
            return !!r && r.width >= 100 && r.height >= 100;
        });
    }

    function roomHostile(room) {
        const sys = win?.npcHostileSystem;
        if (!room || typeof sys?.isNPCHostile !== 'function') return false;
        let npcs = [];
        try { npcs = bridge.roomContents(room)?.npcs || []; } catch (e) { npcs = []; }
        return npcs.some((n) => { try { return sys.isNPCHostile(n.id) === true; } catch (e) { return false; } });
    }

    function minigameStop(mg) {
        const id = String(mg.id || '');
        if (OPENED[id]) {
            const name = oneLine(mg.title, 60) || OPENED[id];
            return { why: 'minigame', message: `I opened ${name}; over to you.` };
        }
        if (NEEDS_CODE.has(id)) return { why: 'minigame', message: MESSAGES.code };
        return { why: 'minigame', message: MESSAGES.screen };
    }

    function stuckNow(R, now) {
        if (!R.stepOp || !WALK_OPS.has(R.stepOp)) return false;
        const p = win?.player;
        if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return false;
        if (!R.lastPos || Math.abs(p.x - R.lastPos.x) > 1 || Math.abs(p.y - R.lastPos.y) > 1) {
            R.lastPos = { x: p.x, y: p.y };
            R.lastMoveAt = now;
            return false;
        }
        return now - R.lastMoveAt >= STUCK_MS;
    }

    /** The first end rule that applies: { why, message, post } or null. */
    function rulesHit(R) {
        const now = clock.now();
        if (now - R.lastOk > LAPSE_MS) return { why: 'offline', message: MESSAGES.offline, post: null };
        if (doc?.visibilityState === 'hidden') return { why: 'hidden', message: MESSAGES.hidden };
        const events = newEvents(R);
        const state = readState();
        const ui = state?.blockingUi;
        if (state?.missionEnd || (ui && ENDING_KINDS.has(ui.kind)) || events.some(e => e.event === 'mission_concluded')) {
            return { why: 'ending', message: MESSAGES.ending };
        }
        if (ui && ui.id === 'session-resume-overlay') return { why: 'ending', message: MESSAGES.session };
        let ringing = null;
        try { ringing = companion()?.ringing?.() ?? null; } catch (e) { ringing = null; }
        if (ringing) return { why: 'ringing', message: MESSAGES.ringing };
        const mg = state?.activeMinigame;
        if (mg) {
            if (CONVERSATIONS.has(mg.id) && R.goal.type === 'next_conversation') return { why: 'goal', message: MESSAGES.goal };
            return minigameStop(mg);
        }
        if (popupOpen()) return { why: 'minigame', message: MESSAGES.computer };
        const hostileEvent = events.some(e => e.event === 'npc_became_hostile' ||
            (e.event === 'npc_hostile_changed' && e.data?.hostile === true));
        if (hostileEvent || roomHostile(state?.room)) return { why: 'fight', message: MESSAGES.fight };
        if (stuckNow(R, now)) return { why: 'stuck', message: MESSAGES.stuck };
        return null;
    }

    /** Run the end rules now; true when they stopped the run. */
    function check() {
        const R = run;
        if (!R || phase !== 'running') return false;
        const hit = rulesHit(R);
        if (!hit) return false;
        const step = hit.why === 'stuck' && R.stepOp ? { op: R.stepOp, ok: false, reason: 'stuck' } : null;
        stopRun(hit.why, hit.message, hit.post === null ? null : 'hand_back', step);
        return true;
    }

    function callBridge(step) {
        const t = { timeoutMs: STEP_TIMEOUT_MS };
        switch (step.op) {
        case 'moveToNear': return bridge.moveToNear(step.id, t);
        case 'enterRoom': return bridge.enterRoom(step.room, t);
        case 'interact': return bridge.interact(step.id, t);
        case 'walk': return bridge.walk(step.dir, step.ms);
        case 'pressKey': return bridge.pressKey(step.key);
        case 'wait': {
            const w = { timeoutMs: step.ms ?? STEP_TIMEOUT_MS };
            if (step.for === 'movement') return bridge.waitForMovementEnd(w);
            if (step.for === 'minigame') return bridge.waitForMinigame(null, w);
            return bridge.waitForDialogue(w);
        }
        default: return Promise.resolve({ ok: false, reason: 'bad_op' });
        }
    }

    function race(raw, signal) {
        return new Promise((resolve) => {
            if (signal.aborted) { resolve({ aborted: true }); return; }
            const onAbort = () => resolve({ aborted: true });
            signal.addEventListener('abort', onAbort, { once: true });
            raw.then(
                (value) => { signal.removeEventListener('abort', onAbort); resolve({ value }); },
                (error) => { signal.removeEventListener('abort', onAbort); resolve({ error }); }
            );
        });
    }

    function sleep(R, ms) {
        return new Promise((resolve) => {
            if (R.ac.signal.aborted) { resolve(); return; }
            const t = clock.setTimeout(resolve, ms);
            R.ac.signal.addEventListener('abort', () => { clock.clearTimeout(t); resolve(); }, { once: true });
        });
    }

    async function runStep(R, item) {
        const { step } = item;
        stepInfo = { op: step.op, index: item.index, total: item.total };
        R.stepOp = step.op;
        R.lastPos = null;
        R.lastMoveAt = clock.now();
        let raw;
        try { raw = Promise.resolve(callBridge(step)); } catch (e) { raw = Promise.reject(e); }
        rawPending++;
        const settled = () => { rawPending--; if (!destroyed) emit(); };
        raw.then(settled, settled);
        emit();
        const res = await race(raw, R.ac.signal);
        R.stepOp = null;
        if (!R.live || res.aborted) return false;
        const v = res.value;
        if (res.error !== undefined || !v || v.ok !== true) {
            const why = res.error !== undefined ? String(res.error?.message || res.error) : (v?.reason || v?.hint || 'failed');
            const reason = oneLine(why);
            stopRun('step-failed', stepFailureText(reason, v?.lockType), 'hand_back', { op: step.op, ok: false, reason });
            return false;
        }
        return true;
    }

    async function loop(R) {
        let ranAny = false;
        while (R.live) {
            if (!R.queue.length) {
                if (ranAny) { stopRun('queue-empty', MESSAGES.queueEmpty, 'hand_back'); return; }
                await new Promise((resolve) => { R.wake = resolve; });
                R.wake = null;
                continue;
            }
            const item = R.queue.shift();
            // Before every step: the server still says this run holds the game, and no rule applies
            if (holder !== 'guide' || epoch !== R.epoch) { stopRun('other-tab', MESSAGES.outside, null); return; }
            if (check()) return;
            if (!await runStep(R, item)) return;
            ranAny = true;
            if (check()) return;
            await sleep(R, R.gap);
        }
    }

    function startRun(reply, p) {
        const R = {
            epoch: reply.epoch,
            handover: reply.handover,
            goal: p.goal,
            pace: p.pace,
            gap: rules.paces[p.pace],
            queue: [],
            lastCmdSeq: -1,
            gotCmd: false,       // a cmd line of this hand-over has arrived
            ac: new AbortController(),
            wake: null,
            live: true,
            lastOk: clock.now(),
            logSeq: highestLogSeq(),
            stepOp: null,
            lastPos: null,
            lastMoveAt: 0,
            heartbeatOut: false
        };
        R.onVisibility = () => { check(); };
        run = R;
        phase = 'running';
        try { companion().hold(false); } catch (e) { /* the bridge refuses: the first step will fail */ }
        R.heartbeat = clock.setInterval(async () => {
            if (run !== R || R.heartbeatOut) return;
            R.heartbeatOut = true;
            let s = null;
            try { s = await transport.status(tab); } catch (e) { s = null; }
            R.heartbeatOut = false;
            if (s && isEpoch(s.epoch) && run === R) R.lastOk = clock.now();
            if (s) status(s);
        }, HEARTBEAT_MS);
        R.poll = clock.setInterval(() => { if (run === R) check(); }, POLL_MS);
        try { doc?.addEventListener?.('visibilitychange', R.onVisibility); } catch (e) { /* no document */ }
        emit();
        for (const line of p.lines) runLine(line);
        if (check()) return;
        loop(R);
    }

    function runLine(line) {
        if (destroyed || !line || typeof line !== 'object') return;
        if (phase === 'pressing' && press) { press.lines.push(line); return; }
        const R = run;
        if (!R || phase !== 'running') return;
        if (line.kind === 'handback') {
            // The chat line is the handback's own `why`, shown by the guide-line queue; no message here
            if (line.epoch === R.epoch) stopRun('queue-empty', null, 'hand_back');
            return;
        }
        if (line.kind !== 'cmd') return;
        const parsed = parseCmdLine(line, rules);
        if (!parsed.ok) return;
        const { cmd } = parsed;
        if (cmd.epoch !== R.epoch || cmd.handover !== R.handover) return;
        if (typeof line.seq === 'number') {
            if (line.seq <= R.lastCmdSeq) return;
            R.lastCmdSeq = line.seq;
        }
        cmd.steps.forEach((step, index) => R.queue.push({ step, index, total: cmd.steps.length }));
        R.gotCmd = true;
        emit(cmd.note ? oneLine(cmd.note) : null);
        if (R.wake) R.wake();
    }

    // ---- the public face -----------------------------------------------------------------------

    async function begin({ goal, pace } = {}) {
        if (destroyed) return { ok: false, error: 'not-ready' };
        if (phase !== 'idle' || driving || isBusy()) return { ok: false, error: 'busy' };
        const c = companion();
        if (!c || typeof c.takeBack !== 'function' || typeof c.hold !== 'function' || !statusSeen ||
            typeof transport?.sendControl !== 'function' || !rules) {
            return { ok: false, error: 'not-ready' };
        }
        if (!checkGoal(goal, pace, rules)) return { ok: false, error: 'bad_control' };
        const p = {
            epoch,
            goal: goal.id === undefined ? { type: goal.type } : { type: goal.type, id: goal.id },
            pace,
            takeBack: null,
            statuses: [],
            lines: []
        };
        press = p;
        phase = 'pressing';
        driving = true;
        lastWhy = null;
        stepInfo = null;
        emit();
        let r;
        try { r = await transport.sendControl('hand_over', { epoch: p.epoch, tab, goal: p.goal, pace }); } catch (e) { r = null; }
        if (!r) r = { ok: false, status: 0, error: 'network' };
        press = null;
        phase = 'idle';
        const replyOk = r.ok && isEpoch(r.epoch) && typeof r.handover === 'string';

        if (destroyed) {
            if (replyOk) Promise.resolve(transport.sendControl('take_back', { epoch: r.epoch, tab, ...leaving, ...firstCause(p) })).catch(() => {});
            return { ok: false, error: 'not-ready' };
        }

        // The owner took back while the reply was out: the hold stays; post take_back only when the
        // server may have applied the hand-over (a success, or no reply at all)
        if (p.takeBack) {
            if (replyOk) {
                take({ holder: 'guide', epoch: r.epoch });
                postControl('take_back', { epoch: r.epoch, tab, why: p.takeBack }, r.epoch);
            } else if ((Number(r.status) || 0) === 0) {
                postControl('take_back', { epoch: p.epoch, tab, why: p.takeBack }, p.epoch);
            }
            for (const s of p.statuses) take(s);
            emit();
            return { ok: false, error: 'taken-back' };
        }

        if (!replyOk) {
            driving = false;
            for (const s of p.statuses) take(s);
            emit();
            return { ok: false, error: typeof r.error === 'string' ? r.error : 'failed' };
        }

        // Statuses that came in while the reply was out. Older than the reply: answered before the
        // server applied the hand-over, ignored. Guide at the reply's epoch: this run. Owner at that
        // epoch or later, or any newer epoch: someone took back from outside.
        const outside = p.statuses.some(s => s.epoch > r.epoch || (s.epoch === r.epoch && s.holder === 'owner'));
        if (outside) {
            takeBackBridge();
            driving = false;
            lastWhy = 'other-tab';
            take({ holder: 'guide', epoch: r.epoch });
            for (const s of p.statuses) take(s);
            emit(MESSAGES.outside);
            return { ok: false, error: 'taken-back' };
        }
        epoch = epoch === null ? r.epoch : Math.max(epoch, r.epoch);
        holder = 'guide';
        startRun(r, p);
        return { ok: true };
    }

    function takeBack(why) {
        if (destroyed) return;
        const message = `You took over (${why}).`;
        if (phase === 'pressing' && press && driving) {
            takeBackBridge();
            press.takeBack = why;
            driving = false;
            lastWhy = why;
            emit(message);
            return;
        }
        if (driving && run) { stopRun(why, message, 'take_back'); return; }
        if (!driving && holder === 'guide' && isEpoch(epoch)) {
            postControl('take_back', { epoch, tab, why }, epoch);
            emit();
        }
    }

    /** A take-back made while the reply was out keeps its reason: it came before the page left. */
    function firstCause(p) {
        return p.takeBack ? { why: p.takeBack } : {};
    }

    function destroy(why) {
        if (destroyed) return;
        if (why) leaving = { why };
        const R = run;
        if (driving) {
            takeBackBridge();
            if (R) {
                R.live = false;
                clock.clearInterval(R.heartbeat);
                clock.clearInterval(R.poll);
                try { doc?.removeEventListener?.('visibilitychange', R.onVisibility); } catch (e) { /* gone */ }
                try { R.ac.abort(); } catch (e) { /* already */ }
                if (R.wake) R.wake();
                Promise.resolve(transport.sendControl('take_back', { epoch: R.epoch, tab, ...leaving })).catch(() => {});
            }
            driving = false;
            run = null;
        }
        // The hand_over reply is still out. A closed tab never sees it, so give the game back
        // now; a page that lives on posts again from begin() when the reply lands.
        if (press) Promise.resolve(transport.sendControl('take_back', { epoch: press.epoch, tab, ...leaving, ...firstCause(press) })).catch(() => {});
        destroyed = true;
        for (const r of [...retries]) r.cancel();
    }

    return {
        begin,
        status,
        run: runLine,
        takeBack,
        destroy,
        get state() { return payload(null); }
    };
}
