/**
 * The doom bar's browser runtime (DOOM_BAR_DESIGN.md sections 2.2, 3.3, 3.4, 3.6; doom/CONTRACT.md).
 *
 * Opt-in (design section 5, D1): `installDoomBar` returns null before any listener, `window` write, DOM
 * node, `body` class, interval, global write, fetch or `import()` unless the scenario's top-level `doom`
 * is a plain object. Importing this module does nothing beyond defining exports (D2).
 *
 * The server owns the level (section 3.1). This runtime never computes it: it keeps the last view the
 * server sent, queues `POST doom/add { source, n }` one at a time, ticks `POST doom/tick` for drift,
 * runs each effect at most once (mark `doom_ran:<token>`, then run; a confirm_action effect first waits for an idle player) and holds toasts until `showWhen`.
 * The view (DB-D2) reads `window.doomBar.getView()` and these events on the dispatcher:
 *   doom_changed   { level, previous, delta, entries, initial }   the level or the recent list moved
 *   doom_threshold { id, at, label, toast, held }                 a mark was passed (once per id)
 *   doom_threshold:<id>  (same data)                              emitted right after it, so a trigger can match one mark
 *   doom_shown     { level }                                      showWhen turned true (never fires with no showWhen)
 *   doom_visibility { hidden }                                    hideWhen changed (never fires with no hideWhen)
 * Answers reach the runtime only through StateSync#applyServerWrites (its one doom line), so
 * `serverGlobals` and the clientTs ordering always run first.
 */

import { writeGlobal } from './global-writer.js';
import { isVmContextActive } from './vm-context-pause.js';
import { doomStrings, fillDoom } from './doom-strings.js';
import { playerBusy } from './player-idle.js';

export const TICK_MS = 60000;
export const PAUSE_WATCH_MS = 1000;
export const RISE_FOLD_MS = 1500;
export const IDLE_MS = 1000; // a confirm_action effect waits for this much continuous idle (CONTRACT section 8, L6 R1 B1)
export const FALL_WAIT_CAP_MS = 30000; // the held catch message is raised by then, busy or not (as the rite's own wait is capped)
export const IDLE_POLL_MS = 250;
export const RETRY_BASE_MS = 1000;
export const RETRY_MAX_MS = 30000;
export const RETRY_MAX_TRIES = 5; // a 5xx is retried this many times, then dropped (the next load replays it from doom_sent)
export const PREFIX = { sent: 'doom_sent:', ran: 'doom_ran:' };
const SYNC_OK_EVENT = 'break-escape:sync-ok';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

function defaultApi() {
    let mod = null;
    return {
        async post(endpoint, body) {
            if (!mod) mod = await import('../api-client.js');
            return mod.ApiClient.post(endpoint, body);
        }
    };
}

/** A failure the queue retries with back-off: no answer (no HTTP status) or a 5xx (a deploy, a proxy). A 4xx is final. */
const isNetworkFailure = (e) => !(typeof e?.status === 'number' && e.status > 0) || e.status >= 500;

/** Entries of `next` appended since `prev` (the recent list keeps the last three, oldest first). */
export function newEntries(prev, next) {
    const a = Array.isArray(prev) ? prev : [];
    const b = Array.isArray(next) ? next : [];
    const same = (x, y) => x && y && x.source === y.source && x.amount === y.amount && x.level === y.level;
    for (let k = Math.min(a.length, b.length); k > 0; k--) {
        let ok = true;
        for (let i = 0; i < k && ok; i++) ok = same(a[a.length - k + i], b[i]);
        if (ok) return b.slice(k);
    }
    return b.slice();
}

/**
 * Install the runtime for a scenario with a top-level `doom` object; null otherwise.
 *
 * @param {Object} opts
 * @param {Object} opts.scenario     the stored scenario (window.gameScenario): the public `doom` view,
 *                                   `savedDoom` ({ level, crossed, recent, effects, applied })
 * @param {Object} [opts.dispatcher] the event dispatcher (defaults to window.eventDispatcher)
 * @param {Object} [opts.api]        transport `{ post(endpoint, body) }` shaped like ApiClient.post
 * @param {number} [opts.pauseWatchMs] how often the pause state is sampled (H-m2)
 * @param {number} [opts.tickMs], [opts.riseFoldMs], [opts.retryBaseMs], [opts.retryMaxMs], [opts.retryMaxTries]  timings (tests shorten them)
 * @param {Function} [opts.vmActive] () => boolean, default isVmContextActive (tests stub it)
 * @param {number} [opts.idleMs], [opts.idlePollMs]  the idle second a confirm_action effect waits for, and its poll (tests shorten them)
 * @param {Function} [opts.currentMinigame] () => the open minigame or null, default MinigameFramework.currentMinigame
 * @returns {Object|null} the handle, also set on window.doomBar
 */
export function installDoomBar({
    scenario = null, dispatcher = null, api = null, tickMs = TICK_MS, pauseWatchMs = PAUSE_WATCH_MS, riseFoldMs = RISE_FOLD_MS,
    retryBaseMs = RETRY_BASE_MS, retryMaxMs = RETRY_MAX_MS, retryMaxTries = RETRY_MAX_TRIES, vmActive = null, currentMinigame = null, idleMs = IDLE_MS, idlePollMs = IDLE_POLL_MS, fallCapMs = FALL_WAIT_CAP_MS
} = {}) {
    const cfg = scenario?.doom;
    if (!isObj(cfg)) return null;
    if (typeof window === 'undefined') return null;

    if (window.doomBar && typeof window.doomBar.uninstall === 'function') {
        try { window.doomBar.uninstall(); } catch (e) { /* the old handle is gone either way */ }
    }

    const events = dispatcher || window.eventDispatcher || null;
    const transport = api || defaultApi();
    const S = doomStrings(cfg.strings);
    const label = typeof cfg.label === 'string' ? cfg.label : '';
    const thresholds = (Array.isArray(cfg.thresholds) ? cfg.thresholds : []).filter((t) => isObj(t) && typeof t.id === 'string')
        .slice().sort((a, b) => a.at - b.at);
    const thresholdById = new Map(thresholds.map((t) => [t.id, t]));
    const drift = isObj(cfg.drift) && cfg.drift.on === true ? cfg.drift : null;
    const pauseIn = drift ? (Array.isArray(drift.pauseIn) ? drift.pauseIn : ['vm']) : [];
    let installed = true;

    // ---- the view: what the server last said (never computed here) ---------------------------------
    const saved = isObj(scenario.savedDoom) ? scenario.savedDoom : null;
    const startLevel = typeof cfg.start === 'number' ? cfg.start : 0;
    let view = {
        level: saved && typeof saved.level === 'number' ? saved.level : startLevel,
        crossed: saved && Array.isArray(saved.crossed) ? saved.crossed.slice() : [],
        recent: saved && Array.isArray(saved.recent) ? clone(saved.recent) : []
    };
    // The server's count of applied sends per source: the highest seen (saved game, then every answer's doom.applied).
    const appliedSeen = {};
    const noteApplied = (map) => {
        if (!isObj(map)) return;
        for (const [k, v] of Object.entries(map)) if (Number(v) > (appliedSeen[k] || 0)) appliedSeen[k] = Number(v);
    };
    noteApplied(saved && saved.applied);
    let appliedTs = -Infinity;           // the highest clientTs a view was taken from (m3)
    let appliedRev = typeof (saved && saved.rev) === 'number' ? saved.rev : -Infinity; // D-m3: the server's own order, wins when present
    const announced = new Set(view.crossed); // thresholds already shown passed: a load shows them with no toast

    // ---- globals ----------------------------------------------------------------------------------
    const globals = () => window.gameState?.globalVariables || {};
    const readG = (name) => globals()[name];
    function writeState(name, value) {
        writeGlobal(name, value, { openChat: false });
        try { window.stateSync?.sync?.(); } catch (e) { /* a failed save retries on the timer */ }
    }

    // ---- showWhen and held toasts (section 1.3, n11) -----------------------------------------------
    const showWhen = typeof cfg.showWhen === 'string' && cfg.showWhen ? cfg.showWhen : null;
    let shown = !showWhen || !!readG(showWhen);
    // hideWhen only hides the view: read live, never latched or saved, and `shown` (held toasts) ignores it
    const hideWhen = typeof cfg.hideWhen === 'string' && cfg.hideWhen ? cfg.hideWhen : null;
    const hiddenNow = () => !!hideWhen && !!readG(hideWhen);
    const visible = () => shown && !hiddenNow();
    let wasHidden = hiddenNow();
    const heldRises = [];    // { amount, reason }
    const heldMarks = [];    // { id, at, label, toast }
    const ebbedMarks = [];   // passed, but the level was already back under the mark when its toast was due
    let riseBuf = [];
    let riseTimer = null;

    function alertText(text, title, type = 'info', ms = 5000, options) {
        if (!text && !title) return;
        try { window.gameAlert?.(text || title, type, text ? title : '', ms, ...(options ? [options] : [])); } catch (e) { /* a toast never stops the runtime */ }
    }
    /** Rises and falls get separate toasts (a +10 and a -10 inside the fold window must not read as one "rises"). */
    function foldRises(list, options) {
        for (const group of [list.filter((r) => !((Number(r.amount) || 0) < 0)), list.filter((r) => (Number(r.amount) || 0) < 0)]) {
            if (!group.length) continue;
            const amount = group.reduce((s, r) => s + (Number(r.amount) || 0), 0);
            const counts = new Map(); // H-n1: a repeated reason reads "Wrong call (x2)", not twice
            for (const r of group) if (typeof r.reason === 'string' && r.reason) counts.set(r.reason, (counts.get(r.reason) || 0) + 1);
            const reasons = [...counts].map(([text, n]) => (n > 1 ? `${text} (\u00d7${n})` : text));
            const title = fillDoom(amount >= 0 ? S.riseTitle : S.fallTitle, { label });
            alertText(reasons.join(' '), group.length > 1 ? fillDoom(S.summedTitle, { title, amount: Math.abs(amount) }) : title, 'info', 5000, options);
        }
    }
    function flushRises() {
        if (riseTimer) { clearTimeout(riseTimer); riseTimer = null; }
        const list = riseBuf; riseBuf = [];
        if (shown) foldRises(list); else heldRises.push(...list);
        return shown ? list.length : 0;
    }
    function queueRise(entries) {
        for (const e of entries) riseBuf.push({ amount: e.amount, reason: e.reason });
        if (!shown) { flushRises(); return; } // held: folded when the bar is first shown
        if (!riseTimer) riseTimer = setTimeout(() => { riseTimer = null; flushRises(); }, riseFoldMs);
    }
    // The fall that says who was stopped arrives as the confession opens. Raised then, it was lost: folded into
    // "earlier updates" at the chat's close, or painted under the KNOCKED OUT card. Hold it until the player is
    // free, then show it once, kept from the fold. The rite screen lists the catch among its causes, and a toast paints
    // under it: once that screen opens, the message is dropped.
    const riteUp = () => typeof document !== 'undefined' && !!document.querySelector?.('.rite-overlay');
    async function showFallWhenFree(falls) {
        if (await idleWait({ capMs: fallCapMs, drop: riteUp })) foldRises(falls, { keep: true, staleIf: riteUp });
    }
    // A warning shows at once, even over an open chat, while the cause's info toast waits for the panel to close
    // (notifications.js HOLDABLE_TYPES). Just after a cause toast the mark asks to queue behind whatever is held
    // ({ after: 'held' }): it stays a warning, and shows right after the cause when the hold releases.
    function markToast(m, afterCause = false) {
        alertText(m.toast || '', fillDoom(S.passedTitle, { threshold: m.label }), 'warning', 6000, afterCause ? { after: 'held' } : undefined);
    }
    /** The toast says what is true now: a mark passed and dropped below in one settlement waits for the level to be back at it. */
    function showMark(m, afterCause = false) {
        if (view.level < m.at) { ebbedMarks.push(m); return; }
        markToast(m, afterCause);
    }
    function refreshShown() {
        if (!installed || shown) return;
        if (showWhen && !readG(showWhen)) return;
        shown = true;
        const rises = heldRises.splice(0);
        const marks = heldMarks.splice(0).sort((a, b) => a.at - b.at);
        foldRises(rises);
        // The silent-after-close rule (as for a live crossing): a mark held past the case closing never toasts.
        if (readG('deduction_closed') !== true) for (const m of marks) showMark(m);
        emit('doom_shown', { level: view.level });
    }

    function refreshHidden() {
        if (!installed || hiddenNow() === wasHidden) return;
        wasHidden = !wasHidden;
        emit('doom_visibility', { hidden: wasHidden });
    }

    const listeners = [];
    function on(event, fn) {
        if (!events || typeof events.on !== 'function') return;
        events.on(event, fn);
        listeners.push([event, fn]);
    }
    function emit(event, data) { try { events?.emit?.(event, data); } catch (e) { console.warn('[doom]', event, e); } }

    // ---- effects: mark, then run, at most once (section 3.4) ---------------------------------------
    const waitingTokens = new Set(); // effects holding for an idle player (not marked yet), so a replay never queues a second wait
    const hasConfirm = (actions) => actions.some((a) => isObj(a) && (a.type === 'confirm_action' || a.type === 'open_rite'));
    const playerIdle = () => !playerBusy({ minigame: framework(), confirms: true, fights: true, combat: true });
    // The finale for a full meter: openRite holds it for a fight and its result, two minutes at most counted from the fill.
    // Waiting out the fight here as well meant openRite was never asked and that limit never applied.
    const isTideRite = (actions) => actions.some((a) => isObj(a) && a.type === 'open_rite')
        && actions.every((a) => isObj(a) && a.type !== 'confirm_action' && (a.type !== 'open_rite' || a.trigger === undefined || a.trigger === 'tide'));
    const riteMayBeAsked = () => !playerBusy({ minigame: framework(), confirms: true, ignoreDelayed: true });
    /** Resolves true after idleMs of continuous idle or at capMs, false if drop() turns true or the bar is uninstalled first. */
    function idleWait({ capMs = Infinity, drop = () => false, idle = playerIdle } = {}) {
        const from = Date.now();
        return new Promise((resolve) => {
            let idleFor = 0;
            const tick = () => {
                if (!installed || drop()) { resolve(false); return; }
                idleFor = idle() ? idleFor + idlePollMs : 0;
                if (idleFor >= idleMs || Date.now() - from >= capMs) { resolve(true); return; }
                const t = setTimeout(tick, idlePollMs);
                if (t && typeof t.unref === 'function') t.unref();
            };
            const t0 = setTimeout(tick, idlePollMs);
            if (t0 && typeof t0.unref === 'function') t0.unref();
        });
    }
    async function runEffects(list) {
        for (const e of Array.isArray(list) ? list : []) {
            if (!installed) return;
            if (!isObj(e) || typeof e.token !== 'string' || !e.token) continue;
            const key = `${PREFIX.ran}${e.token}`;
            if (readG(key) === true) continue;
            const actions = Array.isArray(e.actions) ? e.actions : [];
            if (actions.length && hasConfirm(actions)) {
                // A confirm over an open chat or a starting fight is the rite's offer lost: wait for an idle player
                if (waitingTokens.has(e.token)) continue;
                waitingTokens.add(e.token);
                let idle = false;
                try { idle = await idleWait({ idle: isTideRite(actions) ? riteMayBeAsked : playerIdle }); } finally { waitingTokens.delete(e.token); }
                if (!idle || !installed || readG(key) === true) continue; // uninstalled: the mark stays unwritten, a reload offers it again
            }
            writeState(key, true);
            if (!actions.length) continue;
            if (typeof window.applyActions !== 'function') { console.warn('[doom] applyActions missing; effect not run'); continue; }
            try { await window.applyActions(actions, { source: 'deduction_server' }); } catch (err) { console.warn('[doom] effect failed', err); }
        }
    }

    // ---- applying an answer (called by StateSync#applyServerWrites) --------------------------------
    function applyAnswer(answer, clientTs) {
        if (!installed || !isObj(answer)) return;
        const effects = Array.isArray(answer.doomEffects) ? answer.doomEffects : [];
        const toastFor = new Map();
        for (const e of effects) {
            if (isObj(e) && typeof e.token === 'string' && e.token.startsWith('doom:')) {
                toastFor.set(e.token.slice(5), typeof e.toast === 'string' ? e.toast : '');
            }
        }
        const d = answer.doom;
        let fresh = false;
        if (isObj(d)) {
            // The server's rev (a count of level changes) orders answers when both sides carry one: an add sent before a
            // tick but answered after it has an older clientTs and a newer rev. Without a rev, the clientTs rule.
            if (typeof d.rev === 'number') fresh = d.rev >= appliedRev;
            else fresh = typeof clientTs !== 'number' || clientTs >= appliedTs;
            if (fresh) {
                if (typeof d.rev === 'number') appliedRev = d.rev;
                if (typeof clientTs === 'number') appliedTs = Math.max(appliedTs, clientTs);
                const previous = view.level;
                let entries = newEntries(view.recent, d.recent);
                // A doom/add answer that applied a source always adds one entry. newEntries cannot tell a repeat of
                // the last three identical entries (a rise at the wall) from no change, so the answer's own flag wins.
                if (!entries.length && answer.applied === true && Array.isArray(d.recent) && d.recent.length) entries = [d.recent[d.recent.length - 1]];
                noteApplied(d.applied);
                view = {
                    level: typeof d.level === 'number' ? d.level : view.level,
                    crossed: Array.isArray(d.crossed) ? d.crossed.slice() : view.crossed,
                    recent: Array.isArray(d.recent) ? clone(d.recent) : view.recent
                };
                if (view.level !== previous || entries.length) {
                    emit('doom_changed', { level: view.level, previous, delta: view.level - previous, entries: clone(entries), initial: false });
                }
                const loud = entries.filter((e) => e && e.quiet !== true); // a quiet source gives no toast, but still emits doom_changed
                // d.fallReason: this answer's own words for its fall (who was stopped), over the source's shared reason
                const why = typeof d.fallReason === 'string' ? d.fallReason : '';
                const falls = why && shown ? loud.filter((e) => e.amount < 0).map((e) => ({ amount: e.amount, reason: why })) : [];
                if (falls.length) showFallWhenFree(falls);
                const rest = falls.length ? loud.filter((e) => !(e.amount < 0)) : loud;
                // not yet shown: the fall is held with the rises, still in its own words
                if (rest.length) queueRise(why ? rest.map((e) => (e.amount < 0 ? { ...e, reason: why } : e)) : rest);
            }
        }
        // A mark is passed once. It is read from this answer's view, or from an effect that names it (a
        // late, older answer can still carry a mark's toast text), whichever shows it first.
        const ids = new Set(toastFor.keys());
        if (fresh) for (const id of view.crossed) ids.add(id);
        const passed = [...ids].filter((id) => !announced.has(id))
            .sort((a, b) => ((thresholdById.get(a) || {}).at || 0) - ((thresholdById.get(b) || {}).at || 0));
        // H-m7: the rises that caused the mark toast before the mark does; with a chat open the cause is held, so the mark waits behind it
        const back = ebbedMarks.some((m) => view.level >= m.at);
        const causeToasted = (passed.length || back) && shown ? flushRises() > 0 : false;
        if (shown && ebbedMarks.length && readG('deduction_closed') !== true) {
            for (const m of ebbedMarks.splice(0)) showMark(m, causeToasted);
        }
        for (const id of passed) {
            announced.add(id);
            const t = thresholdById.get(id) || { id, at: 0, label: id };
            const m = { id, at: t.at, label: t.label || id, toast: toastFor.get(id) || '' };
            // After the case closes a crossed mark latches silently (lodge plan checklist row 18; live R1 Part 2 step 5):
            // no card, nothing held for later, the events still fire so the mark's own triggers set their globals
            if (readG('deduction_closed') === true) { /* silent */ } else if (shown) showMark(m, causeToasted); else heldMarks.push(m);
            emit('doom_threshold', { id, at: m.at, label: m.label, toast: m.toast, held: !shown });
            emit(`doom_threshold:${id}`, { id, at: m.at, label: m.label, toast: m.toast, held: !shown }); // design 4: a top-level trigger can match `on: doom_threshold:<id>`
        }
        refreshShown();
        refreshHidden();
        if (effects.length) Promise.resolve(runEffects(effects)).catch(() => {});
    }

    // ---- doom/add: the one-at-a-time queue, retry with back-off on network failure -----------------
    const queue = [];
    const queued = new Set();
    let pumping = false;
    let retryTimer = null;
    let attempt = 0;
    // source -> fn(answer): called after a 200 for that source is delivered (seen fight: its first-time line)
    const answerHooks = new Map();

    function deliver(answer, clientTs) {
        if (window.stateSync && typeof window.stateSync.applyServerWrites === 'function') window.stateSync.applyServerWrites(answer, clientTs);
        else applyAnswer(answer, clientTs); // no state sync (a bare harness)
    }
    async function pump() {
        if (pumping || retryTimer) return;
        pumping = true;
        try {
            while (queue.length && installed) {
                const job = queue[0];
                const clientTs = window.stateSync?.nextClientTs?.();
                let answer;
                try {
                    answer = await transport.post('/doom/add', { source: job.source, n: job.n });
                } catch (e) {
                    if (!installed) return;
                    const serverFault = typeof e?.status === 'number' && e.status >= 500;
                    if (serverFault && attempt >= retryMaxTries) {
                        // A deterministic 5xx must not hold every later rise for the session: drop it quietly.
                        // doom_sent keeps the count, so the next load replays it (replayLost).
                        console.warn(`[doom] doom/add ${job.source} #${job.n} failed ${attempt + 1} times (${e.status}); dropped`);
                        queue.shift(); queued.delete(`${job.source}:${job.n}`); attempt = 0;
                        continue;
                    }
                    if (isNetworkFailure(e)) {
                        const wait = Math.min(retryMaxMs, retryBaseMs * (2 ** attempt));
                        attempt += 1;
                        retryTimer = setTimeout(() => { retryTimer = null; pump(); }, wait);
                        return; // hold the queue: the next request waits for this one (m4)
                    }
                    console.warn(`[doom] doom/add ${job.source} #${job.n} refused (${e.status}); dropped`);
                    queue.shift(); queued.delete(`${job.source}:${job.n}`); attempt = 0;
                    continue;
                }
                attempt = 0;
                queue.shift(); queued.delete(`${job.source}:${job.n}`);
                try { deliver(answer, clientTs); } catch (e) { console.warn('[doom] could not apply the answer:', e?.message || e); }
                const hook = answerHooks.get(job.source);
                if (hook) { try { hook(answer); } catch (e) { /* the hook's own fault */ } }
            }
        } finally {
            pumping = false;
        }
    }
    function enqueue(source, n) {
        const key = `${source}:${n}`;
        if (queued.has(key)) return;
        queued.add(key);
        queue.push({ source, n });
        pump();
    }

    /** The client path of `doom_add` (action case and ink tag): count it, sync the count, queue the request. */
    function addSource(source) {
        if (!installed) return false;
        if (typeof source !== 'string' || !source) { console.warn('[doom] doom_add without a source'); return false; }
        // Sends are numbered past both the saved count and what the server says it applied: doom_sent is only
        // queued for sync before the POST, so after a reload in that window it can lag the server (D-M1).
        const n = Math.max(Number(readG(PREFIX.sent + source)) || 0, appliedSeen[source] || 0) + 1;
        writeState(PREFIX.sent + source, n);
        enqueue(source, n);
        return true;
    }

    /** At load: every client-run apply the server lacks, one request per n in order (section 3.6, n4). */
    function replayLost() {
        if (!installed || !saved) return 0;
        const applied = isObj(saved.applied) ? saved.applied : {};
        let count = 0;
        for (const key of Object.keys(globals())) {
            if (!key.startsWith(PREFIX.sent)) continue;
            const source = key.slice(PREFIX.sent.length);
            const sent = Number(readG(key)) || 0;
            const done = Number(applied[source]) || 0;
            if (done > sent) writeState(key, done); // the count lagged the server (D-M1): catch it up
            for (let n = done + 1; n <= Math.min(sent, done + 20); n++) { enqueue(source, n); count++; } // H-n2: repeat is at most 20 (DB4)
        }
        return count;
    }

    // ---- drift: the ticker (section 3.3) -----------------------------------------------------------
    const framework = () => (typeof currentMinigame === 'function' ? currentMinigame() : window.MinigameFramework?.currentMinigame) || null;
    const isChat = (m) => m && (m._sceneType === 'person-chat' || m._sceneType === 'phone-chat');
    /** Why the ticker is not ticking, or null. A hidden page always pauses, whatever `pauseIn` says. */
    function pausedBy() {
        if (typeof document !== 'undefined' && document.hidden === true) return 'hidden';
        if (pauseIn.includes('vm') && (typeof vmActive === 'function' ? vmActive() : isVmContextActive())) return 'vm';
        const m = framework();
        if (m && !m._ending) {
            if (pauseIn.includes('conversation') && isChat(m)) return 'conversation';
            if (pauseIn.includes('minigame') && !isChat(m)) return 'minigame';
        }
        return null;
    }
    /**
     * B2: the NPC whose chat is open, for a scenario whose doom view says `chatTicks` (an event names a graceNpc), else
     * null. The server reads it as the client's word: it can only hold one event's charge, once, up to a cap.
     */
    function openChatNpc() {
        const m = framework();
        if (!m || m._ending || !isChat(m)) return null;
        // The phone on its contact list is no chat, whatever id it still holds (a contact that fell back to the list).
        if (m.ui?.getCurrentView?.() === 'contact-list') return null;
        // The minigame's own id only, never the window global, which keeps the last one.
        const id = m.npcId || m.currentNPCId;
        return typeof id === 'string' && id ? id : null;
    }
    let ticking = false;
    let tickTimer = null;
    let pauseTimer = null;
    let wasStopped = false;   // the scenario timers were stopped at the last attempt: the next tick is a resume
    /** True while the scenario timers are stopped (the final debrief has begun, or the mission is over). */
    function timersStopped() {
        try { return window.scenarioTimersStopped?.() === true; } catch (e) { return false; }
    }
    /** One tick if nothing pauses it and none is in flight. Failures (and the 204) are ignored: the next minute ticks again. */
    async function tickNow({ force = false, resume = false } = {}) {
        if (!installed || !drift || ticking) return false;
        // No drift while the scenario timers are stopped, forced or not; after a thaw the gap counts as 0
        if (timersStopped()) { wasStopped = true; return false; }
        if (!force && pausedBy()) return false;
        if (wasStopped) { resume = true; wasStopped = false; }
        ticking = true;
        const clientTs = window.stateSync?.nextClientTs?.();
        try {
            // resume: a pause just ended, so the server counts this tick's gap as 0 (H-m2). A client can always stop its own drift (design 3.2).
            const body = resume ? { resume: true } : {};
            const chat = cfg.chatTicks === true ? openChatNpc() : null;
            if (chat) body.chat = chat;
            const answer = await transport.post('/doom/tick', body);
            if (answer && isObj(answer)) deliver(answer, clientTs);
        } catch (e) {
            /* a 204 has no body (ApiClient's json() throws), a network blip loses one tick: both fine */
        } finally {
            ticking = false;
        }
        return true;
    }

    /** H-m2: a pause shorter than a tick period must not count as drift. Sample the pause state; on the way in, one tick
     *  closes the counted interval (play up to now), and on the way out a resume tick restarts it at gap 0. */
    let wasPaused = false;
    function schedulePauseWatch() {
        pauseTimer = setTimeout(() => { pauseTimer = null; watchPause(); if (installed) schedulePauseWatch(); }, pauseWatchMs);
    }
    function watchPause() {
        if (!installed || !drift) return;
        const paused = !!pausedBy();
        if (paused === wasPaused) return;
        // Move wasPaused only once the tick ran: tickNow returns false while another is in flight, and the next
        // sample must then try this edge again (a lost pause-entry or resume tick would count the pause as drift).
        tickNow(paused ? { force: true } : { resume: true }).then((ran) => { if (ran) wasPaused = paused; }, () => {});
    }

    // ---- wiring (after the gate) -------------------------------------------------------------------
    if (showWhen) on(`global_variable_changed:${showWhen}`, () => refreshShown());
    if (hideWhen) on(`global_variable_changed:${hideWhen}`, () => refreshHidden());
    on('game_loaded', () => {
        if (!installed) return;
        refreshShown();
        refreshHidden();
        replayLost();
        Promise.resolve(runEffects(saved && saved.effects)).catch(() => {});
        if (drift) tickNow();
    });
    const onOnline = () => { if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; } pump(); };
    const onSyncOk = () => { refreshShown(); refreshHidden(); };
    if (typeof window.addEventListener === 'function') {
        window.addEventListener('online', onOnline);
        window.addEventListener(SYNC_OK_EVENT, onSyncOk);
    }
    if (drift) tickTimer = setInterval(() => { tickNow(); }, tickMs);
    if (drift) schedulePauseWatch();

    const handle = {
        applyAnswer,
        addSource,
        /** Set a global the way doom_sent is saved (written and synced, so it survives a reload). */
        saveGlobal: writeState,
        runEffects,
        replayLost,
        /** Call fn(answer) after each doom/add answer for `source` is delivered; returns the remover. */
        onSourceAnswer(source, fn) {
            if (typeof source !== 'string' || typeof fn !== 'function') return () => {};
            answerHooks.set(source, fn);
            return () => { if (answerHooks.get(source) === fn) answerHooks.delete(source); };
        },
        tickNow,
        getView: () => ({ ...clone(view), shown: visible() }),
        isShown: visible,
        isHidden: hiddenNow,
        pausedBy,
        queueLength: () => queue.length,
        config: cfg,
        strings: S,
        uninstall() {
            installed = false;
            if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
            if (pauseTimer) { clearTimeout(pauseTimer); pauseTimer = null; }
            if (riseTimer) { clearTimeout(riseTimer); riseTimer = null; }
            if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
            for (const [event, fn] of listeners) { try { events.off?.(event, fn); } catch (e) { /* gone */ } }
            listeners.length = 0;
            if (typeof window.removeEventListener === 'function') {
                window.removeEventListener('online', onOnline);
                window.removeEventListener(SYNC_OK_EVENT, onSyncOk);
            }
            if (window.doomBar === handle) delete window.doomBar;
        }
    };
    window.doomBar = handle;
    return handle;
}

export default installDoomBar;
