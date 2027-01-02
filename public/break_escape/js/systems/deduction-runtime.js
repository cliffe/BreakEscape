/**
 * The deduction runtime (deduction plan §5.5; P10-U1a: the route client, verdicts, cell and route
 * claims, close, the offline queue and persistence; P10-U1b: Finish, the retry and openDebrief).
 *
 * Opt-in (§4.10): `installDeductionRuntime` returns null before any listener, `window` write, DOM node,
 * global write or `import()` when the scenario has no `social.deduction`. Importing this module does
 * nothing beyond defining exports.
 *
 * The server holds the case (`player_state['deduction']`, §5.14). The browser keeps the client view
 * (`case`) in memory and its own private state as one small `ded_*` global per thing (§4.5), each
 * written through `writeGlobal` and synced as a per-key delta. Every request goes through one ordered
 * queue; a close is sent only once no `ded_pv`, `ded_pf` or `ded_pr` entry is left.
 *
 * The truth is never computed before disclosure (§4.10 invariant 10): `truth` and the grading
 * functions are called only once a reveal has been merged.
 */

import * as D from './social-deduction.js';
import { riteTriggerNow, riteTideFull, RITE_AUTO_ORDER, deductionStrings, fillString, belowNowView, questActCounts, everyoneJudged, firstPunchNotice, grantNotice, kindWord, nudgeHowLine, builtBoardView, outcomeToast, heldItemIds, questConfirmPrompt, heldItemName, QUEST_AWAY_STRINGS } from './deduction-strings.js';
import { writeGlobal } from './global-writer.js';
import { playerBusy } from './player-idle.js';
import { grantFact as grantIntelFact, intelGlobal } from './social-intel.js';
import { installBodySearch } from './body-search.js';

export const PREFIX = {
    hint: 'ded_hint', mark: 'ded_mark:', seen: 'ded_seen:', tip: 'ded_tip:', saved: 'ded_saved:', ran: 'ded_ran:',
    pv: 'ded_pv:', pf: 'ded_pf:', pr: 'ded_pr:', pc: 'ded_pc', nudged: 'ded_nudged:', kow: 'ded_kow:', faded: 'ded_faded:',
    fight: 'ded_fight:', fl: 'ded_fl:', dseen: 'ded_dseen:', hsStruck: 'ded_hs_struck', src: 'ded_src:'
};
export const VERDICT_LIMIT_MS = 5000;
/** How long the chat waits for the quest ticks before it opens anyway (syncQuestReady). */
const QUEST_READY_MS = 2500;
/** The success screen's idle rule (ui/success-screen.js): 1 s of continuous idle, polled every 250 ms. */
export const IDLE_MS = 1000;
export const POLL_MS = 250;
const SEARCH_TIP_MS = 1500; // a knockout's own messages come first
/**
 * The tide entries added since a snapshot of `doomBar.getView().recent` (the last three entries, oldest first).
 * A local mirror of doom-bar.js `newEntries`, kept here so this module imports nothing from doom-bar.js (four
 * test harnesses load this file with fixed import lists). A parity test holds the two together.
 */
export function tideEntriesSince(prev, next) {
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

/** A concluded mission's Finish retry: the conclude's cadence (conclude-mission.js queueConcludeRetry). */
export const FINISH_RETRY_MS = 30000;
/** Finish holds movement until the credits are up, or this long. */
export const CREDITS_WAIT_MS = 10000;
/** The minigame scene types that are a chat (F1 holds its card while one is open). */
export const CHAT_SCENES = Object.freeze(['person-chat', 'phone-chat', 'person-chat-minigame']);
export const LOAD_SETTLED_CAP_MS = 10000;
// Not yet in deduction-strings.js (H1's table): the offline verdict line of §5.5. Read from the table
// first, so the line moves there without a change here.
const VERDICT_NOTED = 'Your call is noted; it will be filed when the connection is back.';
const SYNC_OK_EVENT = 'break-escape:sync-ok';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const readValue = (raw) => {
    if (typeof raw === 'string') { try { return JSON.parse(raw); } catch (e) { return null; } }
    return raw;
};

/** The client view of a case with nothing recorded (§5.14). */
export function emptyCaseView() {
    return { verdicts: {}, closed: false, retry: 'none', disclosed: false, finished: false, favours: [], outcomes: {}, deduced: {}, earned: [], fadedEarned: [], quiet: [], closedCells: [], quietText: {} };
}

/**
 * §5.5 "Where a claim's route comes from": a caller's grant options to the claim `{ via, id }`, or null
 * when no row matches (logged by the caller). The single mapping for `grantFact`'s cell branch and
 * `claimRoute`. `timer:<id>` and `trigger:<id>` split on the first `:` only.
 */
export function claimFor(options) {
    const o = isObj(options) ? options : {};
    const source = typeof o.source === 'string' ? o.source : '';
    if (source === 'object_interact') return (typeof o.objectId === 'string' && o.objectId) ? { via: 'object', id: o.objectId } : null;
    for (const via of ['timer', 'trigger']) {
        if (source.startsWith(`${via}:`) && source.length > via.length + 1) return { via, id: source.slice(via.length + 1) };
    }
    if (source === 'osint' || source === 'mail') return { via: source };
    if ((source === '' || source === 'ink' || source === 'scenario') && typeof o.npcId === 'string' && o.npcId) {
        return { via: 'npc', id: o.npcId };
    }
    return null;
}

/**
 * A request that failed in a way the queue keeps: no answer, a 5xx, the format conflict, or a 403. A 403
 * is the engine's authorisation refusal (Pundit, a lost sign-in): state-sync treats it as a refusal, not
 * a blip, and stops its confirm loop but keeps the unsaved state for a later sync (state-sync.js
 * syncConfirmed and _syncOnce). The entry is kept the same way: it is resent only on the next successful
 * sync or game_loaded, so it never loops while the refusal lasts.
 * not_dealt is a 409 that never clears (the game has no dealt case), so nothing is kept for it.
 */
const notDealt = (error) => error?.body?.error === 'not_dealt';
/** A failed call's reason: the server's not_dealt, else 'request'. */
const failedReason = (error) => (notDealt(error) ? 'not_dealt' : 'request');
/** True when the request never got the server's own answer: no status, or a 5xx. */
const unreached = (error) => { const st = error && error.status; return !st || st >= 500; };
/** The server's refusal code (`error` or `reason` in the body), or null. */
const serverCode = (error) => { const b = error && error.body; if (!b || typeof b !== 'object') return null; const c = typeof b.error === 'string' ? b.error : b.reason; return typeof c === 'string' && c ? c : null; };
function keepsEntry(error) {
    if (notDealt(error)) return false;
    const status = error && error.status;
    return !status || status >= 500 || status === 409 || status === 403;
}

/** The default transport: ApiClient.post, loaded with import() on the first request (after the gate). */
function defaultApi(finishLimitMs, load) {
    let mod = null;
    let finishCtl = null;
    return {
        abortFinish() { finishCtl?.abort(); },
        async post(endpoint, body) {
            if (!mod) mod = await load();
            // Finish is bounded: the ending gate waits for it, so a request that hangs must end in an error
            let signal = endpoint.endsWith('/finish') ? globalThis.AbortSignal?.timeout?.(finishLimitMs) : undefined;
            if (signal) {
                const limit = signal;
                const ctl = finishCtl = new AbortController();
                limit.addEventListener?.('abort', () => ctl.abort(limit.reason));
                signal = ctl.signal;
            }
            return mod.ApiClient.post(endpoint, body, { signal });
        }
    };
}

/**
 * Install the runtime for a scenario with `social.deduction`; null otherwise (§4.10).
 *
 * @param {Object} opts
 * @param {Object} opts.scenario     the stored scenario (window.gameScenario); carries the bootstrap's
 *                                   `deductionCase`, `deductionEffects` and `deductionReveal`
 * @param {Object} [opts.dispatcher] the event dispatcher (defaults to window.eventDispatcher)
 * @param {number} [opts.verdictLimitMs] the ink wait for a verdict answer (5 s; tests shorten it)
 * @param {number} [opts.idleMs], [opts.pollMs], [opts.finishRetryMs], [opts.creditsWaitMs], [opts.gateWaitMs], [opts.finishLimitMs], [opts.searchTipMs]  timings (tests shorten them)
 * @param {Object} [opts.riteTimings]  { capMs, settleMs, retryMs, hudWaitMs } for whenRiteMayOpen (tests shorten them)
 * @param {Function} [opts.loadRegistry]  resolves the launch registry module (default: import('./minigame-registry.js'))
 * @param {Object} [opts.api]        transport `{ post(endpoint, body) }` shaped like ApiClient.post
 *                                   (resolves the JSON of a 2xx, throws an error with `.status`)
 * @returns {Object|null} the runtime handle, also set on window.deductionRuntime
 */
export function installDeductionRuntime({
    scenario = null, dispatcher = null, api = null, verdictLimitMs = VERDICT_LIMIT_MS,
    idleMs = IDLE_MS, pollMs = POLL_MS, searchTipMs = SEARCH_TIP_MS, finishRetryMs = FINISH_RETRY_MS, creditsWaitMs = CREDITS_WAIT_MS,
    gateWaitMs = 60000, finishLimitMs = 30000, loadApiClient = () => import('../api-client.js'), loadRegistry = null, riteTimings = null, questReadyMs = QUEST_READY_MS
} = {}) {
    const deduction = scenario?.social?.deduction;
    if (!isObj(deduction)) return null;
    if (typeof window === 'undefined') return null;

    // Idempotent: a second install replaces the first, so no listener is ever doubled.
    if (window.deductionRuntime && typeof window.deductionRuntime.uninstall === 'function') {
        try { window.deductionRuntime.uninstall(); } catch (e) { /* the old handle is gone either way */ }
    }

    const events = dispatcher || window.eventDispatcher || null;
    const transport = api || defaultApi(finishLimitMs, loadApiClient);
    const S = deductionStrings(deduction.strings);
    // BF-E1 reads the re-click line from here (apply-actions.js); the runtime owns the install and uninstall below
    window.deductionStrings = S;
    // MCI J (m4): route objects held per this game, in memory only; a new game or a load starts with none
    const routeHeldSet = new Set();
    window.routeHeldIds = routeHeldSet;
    // MCI J2: route objects a tamper destroyed this session (a sync answer lists them); the bootstrap flag covers a reload
    const routeFadedSet = new Set();
    window.routeFadedIds = routeFadedSet;
    const publishedStrings = S;
    const social = scenario.social;
    const suspects = Array.isArray(deduction.suspects) ? deduction.suspects.slice() : [];
    const verdictsCfg = isObj(deduction.verdicts) ? deduction.verdicts : {};
    const allowed = Array.isArray(verdictsCfg.allowed) ? verdictsCfg.allowed : [];
    // The one default for `verdicts.when`, shared with the server (deduction_case.rb `deduction_when`): only
    // 'final' is final; anything else, a missing value included, is 'anytime' (milestone R1 F4).
    const when = verdictsCfg.when === 'final' ? 'final' : 'anytime';
    const revealMode = verdictsCfg.reveal === 'now' ? 'now' : 'end';
    // The one default for `verdicts.knockouts`, shared with the server (deduction_case.rb `deduction_knockouts`): only
    // 'fight' opts out; anything else, a missing value included, is 'verdict' (a suspect's KO is a verdict).
    const knockouts = verdictsCfg.knockouts === 'fight' ? 'fight' : 'verdict';
    // A quests case ignores the opt-out (its KO is a fight's end, never a verdict), so the key is a no-op there.
    const fightOptOut = () => knockouts === 'fight' && !Array.isArray(kase.quests);

    let kase = Object.assign(emptyCaseView(), clone(isObj(scenario.deductionCase) ? scenario.deductionCase : {}));
    // Whether Finish reaches the ending: from the close answer; on a reload, from the bootstrap when it
    // carries it, else unknown (null), and step 0 then asks as if true (a warning too many, never too few).
    let finishEnds = scenario.deductionFinishEnds ?? scenario.deductionCase?.finishEnds ?? null;
    let revealMerged = false;
    let installed = true;
    // Set once the load chain has settled: a reconcile after it is live play (noteClue), one before it a restore
    let loadIsSettled = false;

    // ---- globals --------------------------------------------------------------------------------
    const globals = () => window.gameState?.globalVariables || {};
    const readG = (name) => {
        const v = readValue(globals()[name]);
        return v === null ? undefined : v;
    };
    /** One key, one delta: writeGlobal then a sync (§4.5). A null value deletes the global. */
    function writeState(name, value) {
        writeGlobal(name, value, { openChat: false });
        if (value === null) { try { delete globals()[name]; } catch (e) { /* frozen in a test */ } }
        try { window.stateSync?.sync?.(); } catch (e) { /* a failed save retries on the timer */ }
    }
    const entries = (prefix) => Object.keys(globals())
        .filter((k) => k.startsWith(prefix) && readG(k) !== undefined)
        .map((k) => ({ key: k, value: readG(k) }));
    const pendingCount = () => entries(PREFIX.pv).length + entries(PREFIX.pf).length + entries(PREFIX.pr).length;

    // ---- announcements (§5.5): created only once the gate has passed -----------------------------
    const nodes = [];
    function makeNode(attrs) {
        if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return null;
        const n = document.createElement('div');
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        n.className = 'visually-hidden ded-announce';
        n.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;';
        document.body.appendChild(n);
        nodes.push(n);
        return n;
    }
    const politeNode = makeNode({ role: 'status', 'aria-live': 'polite' });
    const alertNode = makeNode({ role: 'alert' });
    function announce(text, { alert = false } = {}) {
        const n = alert ? alertNode : politeNode;
        if (n) n.textContent = text;
    }
    function toast(text, { type = 'info', title = S.toastTitle, ms = 5000, alert = false, options = null } = {}) {
        if (!text) return;
        try { window.gameAlert?.(text, type, title, ms, ...(options ? [options] : [])); } catch (e) { /* a toast never stops the runtime */ }
        announce(text, { alert });
    }
    const warn = (text, options = null) => toast(text, { type: 'warning', ms: 10000, alert: true, options });

    // ---- names ------------------------------------------------------------------------------------
    function nameOf(s) {
        const p = (Array.isArray(social.people) ? social.people : []).find((x) => x && x.id === s);
        const i = suspects.indexOf(s);
        return (p && (p.forms?.full || p.name)) || `Suspect ${i + 1}`;
    }
    const profileLabel = (id) => ((Array.isArray(deduction.profiles) ? deduction.profiles : []).find((p) => p && p.id === id) || {}).label || '';

    // ---- held cells (never the truth) -------------------------------------------------------------
    const intelFacts = () => window.gameScenario?.social?.intelFacts || social.intelFacts || {};
    const heldCells = () => D.cellsOf(deduction, intelFacts()).filter((c) => c.clue && globals()[intelGlobal(c.fact)] === true);
    const heldIds = () => heldCells().map((c) => c.fact);
    /** Held clues the board has not yet shown (no ded_seen global): the casebook button's "new" count. A pure read. */
    const unseenCount = () => heldIds().filter((f) => readG(PREFIX.seen + f) !== true).length;
    const decidable = (s, held = heldIds()) => D.isDecidable(s, held, deduction, intelFacts());
    /**
     * EQ13 R1 minor 3: the case view's `earned` (earned cells only) is the server's list. A cell earned
     * without a client claim (a flag reward, a favour, an item's revealsFacts, a feed post) is held only
     * once the browser applies the answer that earned it; if that answer was lost or the page reloaded,
     * make it held now, through writeGlobal, from the entry the server sent. No toast: one quiet log line.
     * A cell with no entry here is left alone (its answer's own handler merges the entry and grants it).
     */
    function reconcileEarned({ live = false } = {}) {
        if (!installed) return [];
        const facts = intelFacts();
        const skeleton = isObj(deduction.skeleton) ? deduction.skeleton : null;
        const fixed = [];
        for (const f of Array.isArray(kase.earned) ? kase.earned : []) {
            // EQ19/EQ16 R1 minor 1: a fade this browser wrote (tamper) on a cell the server had already earned
            // was dropped by the server (earned fades are read-only), so clear it here; a fade that came from
            // the server (a reload) is left alone and still shows "(recovered)".
            // EQ19 R2-1: a cell in the server's `fadedEarned` kept its fade (faded, then earned by a route that
            // skips the fade check): that fade is real, so keep it and show "(recovered)".
            if (typeof f === 'string' && tamperedHere.has(f)) {
                tamperedHere.delete(f);
                if (!(Array.isArray(kase.fadedEarned) && kase.fadedEarned.includes(f))) {
                    for (const [name] of fadePairs(f)) {
                        writeGlobal(name, null, { openChat: false });
                        try { delete globals()[name]; } catch (e) { /* frozen in a test */ }
                    }
                }
            }
            if (typeof f !== 'string' || !f || !isObj(facts[f])) continue;
            if (skeleton && !Object.prototype.hasOwnProperty.call(skeleton, f)) continue;
            if (globals()[intelGlobal(f)] === true) continue;
            // Live (a route answer after the load has settled): a cell the server earned without a claim of this
            // page (a feed post read, a flag reward) is news to the player, so it gets the clue notice; held while a
            // chat, laptop or social page is open and shown when it closes (owner playtest 29 Dec, point 5)
            const r = grantIntelFact(f, { scenario: window.gameScenario || scenario, source: live ? 'deduction_reconcile' : 'deduction_restore' });
            if (r.granted) { fixed.push(f); if (live) noteClue(f, r.label); }
        }
        if (fixed.length) console.log('[deduction] restored server-earned cells', fixed);
        return fixed;
    }

    // ---- the route client and the one ordered queue -----------------------------------------------
    /** POST deduction/<route>: clientTs at dispatch; server writes applied on every 2xx before it resolves. */
    async function request(route, body) {
        const clientTs = window.stateSync?.nextClientTs?.();
        const answer = await transport.post(`/deduction/${route}`, body);
        // topic cases: the early catch's fall says who and why (the source's reason is shared by card and rite screen)
        if (answer && answer.earlyCatch && body?.suspect && isObj(deduction.topicClues) && isObj(answer.doom)) {
            answer.doom.fallReason = fillString(S.threatStopped, { name: nameOf(body.suspect) });
        }
        holdInfluence = true; // one clue_influence_changed per answer, sent once the view is up to date
        try {
            if (answer && (answer.serverGlobals || answer.serverCompletedTasks || answer.serverMissionConcluded || answer.doom)) { // H-n3: a rise at the wall always rides along
                window.stateSync?.applyServerWrites?.(answer, clientTs);
            }
            if (answer && isObj(answer.case)) { kase = Object.assign(emptyCaseView(), clone(answer.case)); reconcileEarned({ live: loadIsSettled }); clearDeducedSeen(); }
            // Refused for influence: our number was stale. Take the server's, written as its own inf_ value, with no notice.
            if (answer?.asked === false && answer.reason === 'influence' && Number.isInteger(answer.have) && body?.speaker) {
                const name = `inf_${body.speaker}`;
                window.stateSync?.applyServerWrites?.({ serverGlobals: { [name]: answer.have } }, clientTs);
                noteInfluence(body.speaker, readG(name), { quiet: true });
            }
        } finally {
            holdInfluence = false;
        }
        refreshInfluence(answer);
        syncPoll();
        return answer;
    }

    const queue = [];
    let pumping = false;
    /** Enqueue synchronously; the job runs only when every job before it has settled. */
    function enqueue(job) {
        return new Promise((resolve) => {
            queue.push({ job, resolve });
            pump();
        });
    }
    async function pump() {
        if (pumping) return;
        pumping = true;
        while (queue.length) {
            const { job, resolve } = queue.shift();
            let out;
            try { out = await job(); } catch (e) { out = { error: e }; }
            resolve(out);
        }
        pumping = false;
    }
    const inFlight = new Set(); // keys of saved entries queued or being sent

    // ---- effects (§5.5 "Talking to the server") ---------------------------------------------------
    const waitingTamper = [];
    const tamperedHere = new Set(); // cells this browser faded this session (reconcileEarned undoes one the server had earned)
    const tamperBusy = new Set(); // tokens whose tamper effect is mid-wait or mid-run (one run per token)
    const holdsTamper = (e) => Array.isArray(e?.actions) && e.actions.some((a) => a && a.type === 'deduction_tamper');
    async function runActions(actions, opts) {
        if (typeof window.applyActions !== 'function') { console.warn('[deduction] applyActions missing; effect not run'); return; }
        try { await window.applyActions(actions, opts); } catch (e) { console.warn('[deduction] effect failed', e); }
    }
    // Every runEffects call is counted while it runs, so the rite can wait for a reveal's effects (whenRiteMayOpen)
    let effectsInFlight = 0;
    const trackEffects = (promise) => {
        effectsInFlight += 1;
        return Promise.resolve(promise).finally(() => { effectsInFlight -= 1; });
    };
    function runEffects(list, extra) { return trackEffects(runEffectsRaw(list, extra)); }
    async function runEffectsRaw(list, extra) {
        for (const e of Array.isArray(list) ? list : []) {
            if (!e || typeof e.token !== 'string' || !installed) continue;
            const key = `${PREFIX.ran}${e.token}`;
            if (readG(key) === true) continue;
            if (holdsTamper(e)) {
                // At most once. The confirm covers the state before the mark; ded_ran is written after
                // it, and writeState syncs it (stateSync.sync()) before the fade's own writes, so the
                // server never gets the fade without the mark (state-sync sends stay in order; §5.5,
                // risk 26). A reload while the wait is open re-runs the effect. Overlapping calls with
                // one token (a repeat answer during game_loaded's wait) run it once: tamperBusy.
                if (tamperBusy.has(e.token) || waitingTamper.some((w) => w.token === e.token)) continue;
                tamperBusy.add(e.token);
                try {
                    const ok = await (window.stateSync?.syncConfirmed?.() ?? Promise.resolve(true));
                    if (!installed) return; // uninstalled during the confirm: do nothing
                    if (!ok) { waitingTamper.push(e); continue; }
                    writeState(key, true);
                    await runActions(e.actions, { source: 'deduction_server', ...(extra || {}) });
                } finally {
                    tamperBusy.delete(e.token);
                }
                continue;
            }
            writeState(key, true);
            await runActions(e.actions, { source: 'deduction_server', ...(extra || {}) });
        }
    }
    let waitingRunning = false;
    let waitingRerun = false; // a call arrived while a run was going: one more pass if that run's confirm fails
    async function runWaitingTamper() {
        if (waitingRunning) { waitingRerun = true; return; } // one at a time: a second caller must not shift an empty list
        waitingRunning = true;
        waitingRerun = false;
        try {
            while (waitingTamper.length && installed) {
                const ok = await (window.stateSync?.syncConfirmed?.() ?? Promise.resolve(true));
                if (!installed) return;
                if (!ok) {
                    if (waitingRerun) { waitingRerun = false; continue; } // a sync-ok arrived meanwhile: confirm once more
                    return;
                }
                const e = waitingTamper.shift();
                if (!e) return;
                if (readG(`${PREFIX.ran}${e.token}`) === true) continue;
                tamperBusy.add(e.token);
                try {
                    writeState(`${PREFIX.ran}${e.token}`, true);
                    await runActions(e.actions, { source: 'deduction_server' });
                } finally {
                    tamperBusy.delete(e.token);
                }
            }
        } finally {
            waitingRunning = false;
            waitingRerun = false;
        }
    }

    // ---- marks ------------------------------------------------------------------------------------
    const markOf = (s) => {
        const m = readG(`${PREFIX.mark}${s}`);
        return isObj(m) ? m : { mark: 'undecided' };
    };
    const isLocked = (s) => !!kase.verdicts?.[s] || readG(`${PREFIX.pv}${s}`) !== undefined;
    /** The mark that matches a verdict value, keeping the player's profile or reasons. */
    function matchMark(s, value) {
        const m = markOf(s);
        const mark = value === 'guilty' ? 'guilty' : 'clear';
        if (m.mark === mark) return;
        writeState(`${PREFIX.mark}${s}`, mark === 'guilty' ? { mark, profile: m.profile || null } : { mark, because: Array.isArray(m.because) ? m.because : [] });
    }

    // ---- verdicts (§5.5 "Verdicts") ---------------------------------------------------------------
    /** The local refusals; null when the request may go. */
    function localRefusal(s, value, kind, { fromClose = false } = {}) {
        if (!suspects.includes(s)) return 'unknown suspect';
        if (kind === 'none' && !fromClose) return 'kind';
        if (kind === 'ko' && !koVerdicts()) return 'kind'; // knockouts "fight" (or attacks off): the server refuses it too
        if (kind !== 'ko' && kind !== 'none' && !allowed.includes(kind)) return 'kind';
        if (when === 'final' && ['accuse', 'act', 'trust'].includes(kind)) return 'kind';
        if (value !== 'guilty' && value !== 'clear') return 'value';
        if (value === 'clear' && !['trust', 'final', 'none'].includes(kind)) return 'value';
        if (value === 'guilty' && kind === 'trust') return 'value';
        if (kase.closed) return 'case closed';
        if (kase.verdicts?.[s]) return 'verdict already given';
        if (readG(`${PREFIX.pv}${s}`) !== undefined) return 'pending';
        return null;
    }

    function verdictToast(s, kind, answer, earlyOpen, source) {
        // verdictBeat "ink": the ink line speaks for a verdict made in ink. A fight or KO verdict has no ink beat,
        // so it still toasts, at once, as a warning (an info toast would wait behind an open chat).
        const inkBeat = deduction.verdictBeat === 'ink';
        // Only while the ink is still held on this answer: an answer that lands after the ink gave up waiting (the
        // 5 s limit, or a retry after a reload) has no beat to speak for it, so the engine's toast stands in.
        if (inkBeat && source === 'ink' && inkWaiting.has(s)) return;
        const toast_ = inkBeat ? (text) => toast(text, { type: 'warning', ms: 8000 }) : toast;
        if (revealMode === 'now') {
            const t = isObj(answer.truth) ? answer.truth : {};
            toast_(outcomeToast(S, answer.outcome, { name: nameOf(s), profileLabel: profileLabel(t.profile), early: earlyOpen }));
        } else if (kind !== 'final' && kind !== 'none') {
            toast_(fillString(S.verdictRecorded, { name: nameOf(s), 'kind word': source === 'fight' ? S.kindFight : kindWord(S, kind) }));
        }
    }

    function maybeCloseHint() {
        if (kase.closed || !suspects.length || !suspects.every((x) => kase.verdicts?.[x])) return;
        const hint = isObj(readG(PREFIX.hint)) ? readG(PREFIX.hint) : {};
        if (hint.hinted) return;
        writeState(PREFIX.hint, { ...hint, hinted: true });
        toast(deduction.closeHint || S.closeHint);
    }

    /** Apply a verdict answer (a first answer or a stored replay). */
    async function applyVerdictAnswer(s, value, kind, answer, earlyOpen, source) {
        writeState(`${PREFIX.pv}${s}`, null);
        if (answer && answer.recorded) {
            matchMark(s, value);
            verdictToast(s, kind, answer, earlyOpen, source);
            // stakes.solvedTaskLost "verdict": the server skipped the solved task now; mirror it here
            for (const id of Array.isArray(answer.skippedTasks) ? answer.skippedTasks : []) {
                try { await window.objectivesManager?.skipTask?.(id); } catch (e) { console.warn('[deduction] skipTask failed', id, e); }
            }
            // A fight verdict's lose_ally keeps its global and text at once; only the walk-out waits (d17)
            await runEffects(answer.effects, source === 'fight' ? { deferLeave: (npc) => deferWalkOut(s, npc, true) } : undefined);
            maybeCloseHint();
            return { recorded: true, outcome: answer.outcome };
        }
        // A refusal: the mark follows the server's stored verdict, else it is unlocked (local path)
        const held = kase.verdicts?.[s];
        if (held) matchMark(s, held.value);
        return { recorded: false, reason: answer?.reason || 'refused' };
    }

    // The last verdict answer per suspect, in memory only (never a global, never saved): the board reads it
    // for a call's result strip. Gone on a reload (icon board plan 1.5, choice b).
    const lastVerdicts = new Map();
    const tideRecent = () => {
        try { const r = window.doomBar?.getView?.()?.recent; return Array.isArray(r) ? r.map(clone) : []; } catch (e) { return []; }
    };
    const lastVerdict = (s) => { const v = lastVerdicts.get(s); return v ? clone(v) : null; };

    /** The profile the player named with a guilty call (the Deduced stamp's pick, plan 11.8); null for any other call. */
    function pickOf(s, value, kind) {
        if (value !== 'guilty' || kind === 'ko') return null;
        const p = markOf(s).profile;
        return typeof p === 'string' && p ? p : null;
    }

    /** The queued verdict job, for a first call and for a saved `ded_pv` retry alike. */
    async function sendVerdict(s, value, kind, source, earlyOpen) {
        const key = `${PREFIX.pv}${s}`;
        try {
            if (readG(key) === undefined) return { recorded: false, reason: 'settled' };
            // The snapshot is taken here, inside the queued job just before the POST, so an earlier queued
            // call has already landed and cannot pollute this one's diff (icon board plan 1.5).
            const heldAtCall = heldIds();
            const tideBefore = tideRecent();
            const body = { suspect: s, value, kind, source };
            const pick = pickOf(s, value, kind);
            if (pick) body.profile = pick;
            const answer = await request('verdict', body);
            if (answer && answer.recorded) {
                lastVerdicts.set(s, {
                    outcome: answer.outcome ?? null,
                    truth: isObj(answer.truth) ? clone(answer.truth) : null,
                    heldAtCall,
                    // A quiet entry (a source with `toast: false`, like the lodge's wrong_call) skips the rise toast, not the strip:
                    // the call's own rise is what the result strip's tide chip is for, so it is kept.
                    doomEntries: tideEntriesSince(tideBefore, tideRecent()).filter((e) => e && typeof e === 'object').map(clone)
                });
            }
            return await applyVerdictAnswer(s, value, kind, answer, earlyOpen, source);
        } catch (error) {
            if (!keepsEntry(error)) writeState(key, null);
            if (notDealt(error)) warn(S.caseNotReady);
            return { recorded: false, pending: keepsEntry(error), error };
        }
    }
    function verdictJob(s, value, kind, source, earlyOpen) {
        const key = `${PREFIX.pv}${s}`;
        inFlight.add(key);
        return enqueue(() => sendVerdict(s, value, kind, source, earlyOpen).finally(() => inFlight.delete(key)));
    }

    const inkWaiting = new Set(); // suspects whose ink is held on a #verdict answer right now (verdictBeat "ink")
    async function recordVerdict(s, value, kind, { source = 'scenario', fromClose = false } = {}) {
        const reason = localRefusal(s, value, kind, { fromClose });
        if (reason) return { recorded: false, reason };
        const earlyOpen = !decidable(s);
        writeState(`${PREFIX.pv}${s}`, { value, kind, source, earlyOpen });
        if (source === 'ink') inkWaiting.add(s);
        const job = verdictJob(s, value, kind, source, earlyOpen);
        let timer = null;
        const limit = new Promise((resolve) => { timer = setTimeout(() => resolve({ recorded: false, pending: true, limit: true }), verdictLimitMs); });
        let out;
        try {
            out = await Promise.race([job, limit]);
        } finally {
            // A rejected job must not leave the toast suppressed for this suspect
            clearTimeout(timer);
            inkWaiting.delete(s);
        }
        if (out.pending) {
            toast(S.verdictNoted || VERDICT_NOTED);
            return { recorded: false, pending: true };
        }
        const { error, ...rest } = out;
        return rest;
    }

    // ---- knockouts (§5.5 "Knockouts"): the sweep; U2 wires its listeners --------------------------
    function reconcileKOs() {
        const hostile = window.npcHostileSystem;
        if (!hostile || typeof hostile.isNPCKO !== 'function' || kase.closed || !koVerdicts()) return [];
        const out = [];
        for (const s of suspects) {
            let ko = false;
            try { ko = hostile.isNPCKO(s) === true; } catch (e) { ko = false; }
            if (!ko || kase.verdicts?.[s]) continue;
            out.push(s);
            // Quests case: a KO is a fight's end, never a verdict (S5). settleAfterKo ignores a member with no open
            // accusation and one already settling, so the sweep and onKO cannot settle twice.
            // searchBody: the search settles it, never the sweep (the server refuses a plain settle as not_searched)
            if (Array.isArray(kase.quests)) { if (bodySearch) placeSpot(s); else settleAfterKo(s); continue; }
            if (readG(`${PREFIX.pv}${s}`) === undefined) recordVerdict(s, 'guilty', 'ko', { source: 'ko' });
        }
        return out;
    }

    // ---- cell and route claims (§5.5 "Cells and the answer key") ----------------------------------
    /**
     * Clue confirm: a find's origin replaces a held told one (as grantReadFacts F6), so the live casebook reads as a
     * reload does. Never the other way: a told origin never replaces a find. True when the origin was copied.
     */
    function adoptFindOrigin(fact, held, entry) {
        if (deduction.cluePopup !== true || !bookEntries || !isObj(entry) || !isObj(entry.origin)) return false;
        if (!isObj(held) || globals()[intelGlobal(fact)] !== true) return false;
        if (!bookEntries.factTold(held) || bookEntries.factTold(entry)) return false;
        held.origin = clone(entry.origin);
        return true;
    }
    async function grantEntries(facts, options) {
        const ids = Object.keys(isObj(facts) ? facts : {});
        for (const fact of ids) {
            // a dealt hearsay entry (hearsay block, no deduction block) is noted even if the ink already set its global
            const e = facts[fact];
            adoptFindOrigin(fact, (window.gameScenario?.social || social).intelFacts?.[fact], e);
            const heard = isObj(e) && isObj(e.hearsay) && !isObj(e.deduction);
            await runActions([{ type: 'grant_fact', fact, entry: e, ...(heard ? { heard: true } : {}) }], { ...(isObj(options) ? options : {}), source: options?.source || 'deduction_claim' });
        }
        return ids;
    }

    // The cells each settled route claim earned this session, by its ded_pr key (not kept over a reload).
    // Declared before sendClaim, which writes it, so no early settle can reach it in its temporal dead zone.
    const routeFacts = new Map();

    /** Writes `{ id, field, text }` into the tapped object's data and marks it earned; the value used, or null. */
    function applyObjectText(options, value) {
        const data = options?.objectData;
        if (!isObj(data) || !isObj(value) || value.id !== data.id || typeof value.field !== 'string' || typeof value.text !== 'string') return null;
        data[value.field] = value.text;
        data.clueEarned = true;
        return value;
    }
    const routeClaims = new Map(); // ded_pr key -> the promise of the claim in flight

    async function sendClaim(key, body, options) {
        try {
            if (readG(key) === undefined) return { granted: false, reason: 'settled' };
            const answer = await request('fact', body);
            writeState(key, null);
            if (!answer || !answer.granted) {
                console.warn('[deduction] claim refused', body);
                return { granted: false };
            }
            // MCI J (M1): route objects this grant made fully held, kept in memory only (the examine line reads it)
            if (Array.isArray(answer.routeHeld) && typeof window !== 'undefined') {
                window.routeHeldIds = window.routeHeldIds || new Set();
                for (const id of answer.routeHeld) if (typeof id === 'string') window.routeHeldIds.add(id);
                // An open lock screen or panel showing that object's line follows it (MCI J3; conditional-text.js watchRouteInfo)
                if (answer.routeHeld.length && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                    const ids = answer.routeHeld.filter((id) => typeof id === 'string' && id);
                    if (ids.length) window.dispatchEvent(new CustomEvent('break-escape:route-info', { detail: { ids } }));
                }
            }
            // An objectTexts clue: the dealt words arrive with the claim that earns them
            const objectText = applyObjectText(options, answer.objectText);
            const via = isObj(options) && typeof options.via === 'string' ? options.via
                : (typeof body?.via === 'string' ? `${body.via}:${body.id ?? ''}` : undefined);
            const facts = await grantEntries(answer.facts, via ? { ...(isObj(options) ? options : {}), via } : options);
            scheduleStanding(options?.source !== 'deduction_restore');
            // A route claim (ded_pr:) remembers the cells it earned, so a repeat click on the same source can say
            // they are already held (apply-actions routeHeld). The shipped list has no fact ids to read.
            // Accepted limit (ROUTEHELD R1 minor 1): only the cells this answer granted are recorded, not the route's
            // full list. A multi-cell route whose cells pass different gates can say "already" on the click that
            // earns its last cell. Rare and cosmetic (a hint footer), so it is left.
            if (key.startsWith(PREFIX.pr)) routeFacts.set(key, facts.slice());
            return { granted: true, facts, ...(objectText ? { objectText } : {}) };
        } catch (error) {
            if (!keepsEntry(error)) writeState(key, null);
            return { granted: false, pending: keepsEntry(error), error };
        }
    }
    function claimJob(key, body, options) {
        inFlight.add(key);
        // A grant_facts batch (R2-1): held open until this claim settles, then it may show its one toast
        const batch = isObj(options) && isObj(options.batch) ? options.batch : null;
        if (batch) batch.open += 1;
        return enqueue(() => sendClaim(key, body, options).finally(() => {
            inFlight.delete(key);
            if (batch) { batch.open -= 1; if (typeof batch.flush === 'function') batch.flush(); }
        }));
    }

    /** Claim one withheld cell: `ded_pf:<fact>` before the request; the entry merges then grants. */
    function claimCell(factId, claim, options = {}) {
        if (!isObj(claim) || typeof claim.via !== 'string') return Promise.resolve({ granted: false, reason: 'no claim' });
        const key = `${PREFIX.pf}${factId}`;
        if (inFlight.has(key)) return Promise.resolve({ granted: false, pending: true });
        const value = claim.id !== undefined ? { via: claim.via, id: claim.id } : { via: claim.via };
        writeState(key, value);
        return claimJob(key, { fact: factId, ...value }, options);
    }

    const warnedNoRow = new Set();
    /** True once the route's claim settled and every cell it earned is held (the "already in your case file" line). */
    function routeHeld(options, n) {
        const claim = claimFor(options);
        if (!claim || typeof n !== 'number') return false;
        const facts = routeFacts.get(`${PREFIX.pr}${claim.via}:${claim.id ?? ''}:${n}`);
        return Array.isArray(facts) && facts.length > 0 && facts.every((f) => globals()[intelGlobal(f)] === true);
    }
    /** The route form of a shipped grant (§4.1): options through the claim table, `ded_pr` before the post. */
    function claimRoute(options, n) {
        const claim = claimFor(options);
        if (!claim || typeof n !== 'number') {
            const tag = String(options?.source || '');
            if (!warnedNoRow.has(tag)) { warnedNoRow.add(tag); console.warn(`[deduction] route ${n}: no claim for source "${tag}"; not claimed`); }
            return Promise.resolve({ granted: false, reason: 'no claim' });
        }
        const value = { ...claim, n };
        const key = `${PREFIX.pr}${claim.via}:${claim.id ?? ''}:${n}`;
        if (inFlight.has(key)) {
            // A second tap on a clue still being claimed waits for that claim's answer, on its own copy of the object
            const first = options.onClaimSettled && routeClaims.get(key);
            if (first) return first.then((r) => { applyObjectText(options, r?.objectText); return r; });
            return Promise.resolve({ granted: false, pending: true });
        }
        writeState(key, value);
        const sent = claimJob(key, value, options);
        routeClaims.set(key, sent);
        return sent.finally(() => { if (routeClaims.get(key) === sent) routeClaims.delete(key); });
    }

    /**
     * The clue notice for a fact granted by a caller that raises none of its own (the OSINT browser's direct grant, a
     * live reconcile): the clue popup when it covers the fact (it hears intel_collected itself), else the "Noted" toast,
     * which waits while a chat, laptop or page is open and shows when it closes. Only for this case's cells and hearsay.
     * Returns true when a notice is due.
     */
    function noteClue(factId, label) {
        if (!installed) return false;
        const bare = String(factId || '').replace(/^(se_)?intel_/, '');
        const facts = intelFacts();
        const isClue = D.cellsOf(deduction, facts).some((c) => c.clue && c.fact === bare)
            || D.hearsayOf(deduction, facts).some((h) => h.fact === bare);
        if (!isClue) return false;
        if (cluePopupCovers(bare)) return true;
        const text = typeof label === 'string' && label ? label : '';
        if (!text) return false;
        window.gameAlert?.(text, 'info', 'Noted', 4000, clueToastOptions(bare));
        return true;
    }

    /** grantFact for the board and `#grant_fact`: a cell goes through claimCell (social-intel's branch). */
    function grantFact(factId, options = {}) {
        const result = grantIntelFact(factId, { ...options, scenario: window.gameScenario || scenario });
        if (result.granted && !cluePopupCovers(factId)) window.gameAlert?.(result.label, 'info', 'Noted', 4000, clueToastOptions(factId));
        return result;
    }

    // ---- close (§5.5 "Closing") -------------------------------------------------------------------
    /**
     * The saved entries in the fixed order (ded_pf, ded_pr, ded_pv), each request built from its stored
     * value, never from its key (an id may hold `:`).
     */
    const RESTORE = { source: 'deduction_restore' }; // saved entries re-sent after a load, sync or close: F1 stays silent for them
    function savedEntries() {
        const out = [];
        for (const { key, value } of entries(PREFIX.pf)) {
            if (isObj(value)) out.push({ key, send: () => sendClaim(key, { fact: key.slice(PREFIX.pf.length), ...value }, RESTORE) });
        }
        for (const { key, value } of entries(PREFIX.pr)) {
            if (isObj(value)) out.push({ key, send: () => sendClaim(key, value, RESTORE) });
        }
        for (const { key, value } of entries(PREFIX.pv)) {
            if (isObj(value)) out.push({ key, send: () => sendVerdict(key.slice(PREFIX.pv.length), value.value, value.kind, value.source || 'retry', value.earlyOpen === true) });
        }
        return out;
    }
    /** Retry every saved entry through the queue (game_loaded, a successful sync), then a held ded_pc. */
    function flushPending() {
        const jobs = [];
        for (const { key, send } of savedEntries()) {
            if (inFlight.has(key)) continue;
            inFlight.add(key);
            jobs.push(enqueue(() => send().finally(() => inFlight.delete(key))));
        }
        if (readG(PREFIX.pc) === true && !inFlight.has(PREFIX.pc)) jobs.push(closeJob({ ink: true }));
        return Promise.all(jobs);
    }
    /** Inside a queued close: the entries still saved are sent once more, in order, inline. */
    async function retryInline() {
        for (const { send } of savedEntries()) await send();
    }

    /** Merge the reveal (§5.5): cells into intelFacts, the rest into social.deduction.reveal. */
    function mergeReveal(reveal) {
        if (!isObj(reveal)) return;
        const live = window.gameScenario?.social || social;
        live.intelFacts = live.intelFacts || {};
        for (const [id, entry] of Object.entries(isObj(reveal.facts) ? reveal.facts : {})) live.intelFacts[id] = clone(entry);
        const { facts, ...rest } = reveal;
        const ded = live.deduction || deduction;
        ded.reveal = clone(rest);
        if (live !== social) { social.intelFacts = live.intelFacts; deduction.reveal = ded.reveal; }
        revealMerged = true;
    }

    /** Where an open board shows a view, else the debrief launch (openDebrief, U1b). */
    function showView(view) {
        const current = window.MinigameFramework?.currentMinigame;
        if (current && current.mode === 'deduction' && typeof current.showView === 'function') {
            current.showView(view);
            return true;
        }
        openDebrief({ view });
        return false;
    }

    /** Closing the case ends the fight: every suspect who is hostile and still standing is calmed (live R1, Part 4
     *  step 1: "Go below" left Hargreaves swinging, and the player was KO'd after the close). A knocked-out suspect
     *  stays down. The behaviour's own setHostile also ends the chase and the hostile health-bar marker; the bare hostile system is
     *  the fallback when no behaviour exists (not built yet). Runs when the close lands and on a load of a closed case.
     *  Re-calming on every load is intended for v1 (a closed case is over; a later mission that wants a post-close
     *  boss suspect must not rely on a suspect staying hostile across a reload). A fight-verdict suspect also walks out
     *  at the close (the calm clears her ded_fl pending), accepted: CONTRACT.md section 8. */
    function standDownHostiles() {
        if (!kase.closed || fightOptOut()) return []; // knockouts "fight": fights are not the case's business
        const out = [];
        for (const s of suspects) {
            if (!hostileNow(s) || koNow(s)) continue;
            try {
                const behavior = window.npcBehaviorManager?.getBehavior?.(s);
                if (behavior && typeof behavior.setHostile === 'function') behavior.setHostile(false);
                // A punched suspect is hostile in the system only (the behaviour's own flag can read calm and
                // skip the call): the system is the truth the chase and the attacks read, so calm it directly
                if (hostileNow(s)) window.npcHostileSystem?.setNPCHostile?.(s, false);
                if (behavior) { behavior.chasePath = []; behavior.chasePathIndex = 0; }
                out.push(s);
            } catch (e) { /* a failed stand-down never blocks the close */ }
        }
        return out;
    }

    function applyCloseAnswer(answer) {
        if (answer && answer.reveal) mergeReveal(answer.reveal);
        if (answer && answer.finishEnds !== undefined) finishEnds = answer.finishEnds;
        standDownHostiles();
        return { ok: true, retry: kase.retry === 'due' };
    }

    function closeJob({ ink = false, verdicts = null, ko = [] } = {}) {
        if (ink) inFlight.add(PREFIX.pc);
        return enqueue(async () => {
            try {
                if (pendingCount()) await retryInline();
                if (pendingCount()) {
                    if (!ink) warn(S.reachFailed);
                    return { ok: false, reason: 'offline', pending: ink };
                }
                if (kase.closed) {
                    if (ink) writeState(PREFIX.pc, null);
                    return ink ? { ok: true, already: true } : { ok: false, reason: 'closed' };
                }
                const body = { ko };
                if (verdicts) body.verdicts = verdicts;
                const answer = await request('close', body);
                if (ink) writeState(PREFIX.pc, null);
                const out = applyCloseAnswer(answer);
                showView(kase.retry === 'due' ? 'retry' : (kase.disclosed ? 'debrief' : 'board'));
                return out;
            } catch (error) {
                if (ink && !keepsEntry(error)) writeState(PREFIX.pc, null);
                if (notDealt(error)) { warn(S.caseNotReady); return { ok: false, reason: 'not_dealt', pending: false }; }
                // "Couldn't reach the case file" only when it was not reached: no answer, or the server failed. A refusal
                // (a 4xx with the server's own code) says the case file would not take the call, and passes that code on.
                if (!unreached(error)) {
                    if (!ink) warn(S.callRefused);
                    return { ok: false, reason: serverCode(error) || 'refused', refused: true, pending: ink && keepsEntry(error) };
                }
                if (!ink) warn(S.reachFailed);
                return { ok: false, reason: error && error.status ? 'request' : 'network', pending: ink && keepsEntry(error) };
            } finally {
                if (ink) inFlight.delete(PREFIX.pc);
            }
        });
    }

    /** A close from ink or an action: `ded_pc` before any await; held while a verdict or claim is left. */
    async function close({ source = 'scenario' } = {}) {
        if (kase.closed) return { ok: true, already: true };
        const ko = reconcileKOs();
        if (readG(PREFIX.pc) !== true) writeState(PREFIX.pc, true);
        if (inFlight.has(PREFIX.pc)) return { ok: false, pending: true };
        const out = await closeJob({ ink: true, ko });
        return { ...out, source };
    }

    /** The board's final call: one close carrying every mark as a `final` verdict (undecided as clear). */
    async function submitFinal() {
        const fc = isObj(verdictsCfg.finalCall) ? verdictsCfg.finalCall : {};
        if (!allowed.includes('final')) return { ok: false, reason: 'kind' };
        if (kase.closed) return { ok: false, reason: 'closed' };
        if (fc.requireGlobal && globals()[fc.requireGlobal] !== true) return { ok: false, reason: 'requireGlobal' };
        const open = suspects.filter((s) => !kase.verdicts?.[s]);
        // A KO'd or pending suspect gets its verdict from the KO or the queue, not from a mark
        const koNow = (s) => { try { return window.npcHostileSystem?.isNPCKO?.(s) === true; } catch (e) { return false; } };
        if (fc.requiresAll === true && open.some((s) => !isLocked(s) && !(!fightOptOut() && koNow(s)) && markOf(s).mark === 'undecided')) return { ok: false, reason: 'requiresAll' };
        const ko = reconcileKOs();
        const verdicts = open.filter((s) => !ko.includes(s))
            .map((s) => {
                const value = markOf(s).mark === 'guilty' ? 'guilty' : 'clear';
                const pick = pickOf(s, value, 'final');
                return pick ? { suspect: s, value, profile: pick } : { suspect: s, value };
            });
        return closeJob({ verdicts, ko });
    }

    // ---- board-facing state -----------------------------------------------------------------------
    function setMark(s, mark, { profile = null, because = null } = {}) {
        if (!suspects.includes(s) || kase.closed || isLocked(s)) return { ok: false };
        const key = `${PREFIX.mark}${s}`;
        if (mark === 'undecided') { if (readG(key) !== undefined) writeState(key, null); return { ok: true }; }
        if (mark !== 'guilty' && mark !== 'clear') return { ok: false };
        writeState(key, { mark, profile: mark === 'guilty' ? (profile || null) : null, because: mark === 'clear' && Array.isArray(because) ? because.slice() : [] });
        return { ok: true };
    }

    /** The "Noted" toast's options: the clue's icon under the icon view, else none (plan 1.8). */
    function clueToastOptions(factId) {
        if (deduction.boardView !== 'icons') return {};
        const bare = String(factId || '').replace(/^intel_/, '');
        const cell = D.cellsOf(deduction, intelFacts()).find((c) => c.clue && (c.fact === factId || c.fact === bare));
        const c = cell ? (isObj(deduction.clues) ? deduction.clues[cell.clue] : null) : null;
        const icon = isObj(c) && typeof c.icon === 'string' && /^[a-z0-9-]+(\/none)?$/.test(c.icon) ? c.icon.split('/')[0] : null;
        return icon ? { icon: `/break_escape/assets/icons/deduction/${icon}.png` } : {};
    }

    /**
     * The clue popup's card for a fact (ui/clue-popup.js), or null. Only a case with `cluePopup: true` has one. A cell gives
     * { kind: 'cell', suspect, name, npcId, total, of, icon? }, `total` being the cells of that suspect the player holds now (never a
     * count of unseen ones). A hearsay item gives { kind: 'hearsay', suspect, name, npcId } with no total. Reads held state only.
     */
    function cardOf(factId) {
        if (deduction.cluePopup !== true) return null;
        const bare = String(factId || '').replace(/^(se_)?intel_/, '');
        const cell = D.cellsOf(deduction, intelFacts()).find((c) => c.clue && c.fact === bare);
        if (cell) {
            // the casebook's own count for this person: its boxes filled, of the boxes it shows
            const { total, of } = casebookCount(cell.suspect);
            // `icon`: the clue's casebook picture id ("x" or "x/none"), only where the casebook shows pictures (boardView icons)
            const def = isObj(deduction.clues) ? deduction.clues[cell.clue] : null;
            const icon = deduction.boardView === 'icons' && isObj(def) && typeof def.icon === 'string' && /^[a-z0-9-]+(\/none)?$/.test(def.icon) ? def.icon : null;
            return { kind: 'cell', fact: bare, suspect: cell.suspect, name: nameOf(cell.suspect), npcId: personNpcId(cell.suspect), total, of, ...(icon ? { icon } : {}), ...(pencilled(bare) ? { told: true } : {}), ...cameFrom(bare) };
        }
        const hs = D.hearsayOf(deduction, intelFacts()).find((h) => h.fact === bare);
        if (hs) return { kind: 'hearsay', fact: bare, suspect: hs.suspect, name: nameOf(hs.suspect), npcId: personNpcId(hs.suspect), ...cameFrom(bare) };
        return null;
    }
    /**
     * cardOf plus how it stands against what the player held before it came (clue confirm): `confirmed: 'clue'` when a
     * clue held only as hearsay is now found, `confirmed: 'note'` when only a Mythos note is borne out, or the small popup
     * { kind: 'again', fact, suspect, name, npcId, clueLabel } for a clue already held for certain. Else the card as it was.
     */
    function clueCard(factId) {
        const card = cardOf(factId);
        if (!card) return null;
        const c = confirmOf(card.fact);
        if (c === 'again') return againCard(card.fact, card.suspect, clueOfFact(card.fact));
        return c ? { ...card, confirmed: c } : card;
    }

    // ---- clue confirm (SE1): what a clue arriving now settles, read against what was held before -----
    // The STANDING snapshot: per suspect|clue with a held cell, 'told' (every held cell of it came from someone's words,
    // book casebook only) or 'certain'; per held hearsay item and topic `heard` entry, its state as the casebook shows it
    // ('U' while a Mythos note is unchecked). Rebuilt a tick after each change, silently on a load or restore.
    const cellKey = (suspect, clue) => `${suspect}|${clue}`;
    const normText = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').replace(/[\s.!?"']+$/, '').trim();
    function clueOfFact(bare) {
        const intel = intelFacts();
        const cell = D.cellsOf(deduction, intel).find((c) => c.clue && c.fact === bare);
        if (cell) return cell.clue;
        const hs = D.hearsayOf(deduction, intel).find((h) => h.fact === bare);
        return hs ? hs.clue : null;
    }
    function clueLabelOf(clue, bare) {
        const def = isObj(deduction.clues) ? deduction.clues[clue] : null;
        const fact = bare ? intelFacts()[bare] : null;
        const out = (isObj(def) && (def.label || def.short)) || (isObj(fact) && fact.label) || '';
        return typeof out === 'string' ? out : '';
    }
    function againCard(bare, suspect, clue) {
        return { kind: 'again', fact: bare, suspect, name: nameOf(suspect), npcId: personNpcId(suspect), clueLabel: clueLabelOf(clue, bare) };
    }
    function readStanding() {
        const intel = intelFacts();
        const held = new Set(D.heldFromGlobals(globals(), intel));
        const book = deduction.casebook === 'book' && !!bookEntries;
        const told = (f) => book && !!bookEntries.factTold(intel[f]);
        const cells = new Map();
        const cellList = D.cellsOf(deduction, intel);
        for (const c of cellList) {
            if (!c.clue || !held.has(c.fact)) continue;
            const k = cellKey(c.suspect, c.clue);
            const row = cells.get(k) || { state: 'told', facts: [] };
            row.facts.push(c.fact);
            if (!told(c.fact)) row.state = 'certain';
            cells.set(k, row);
        }
        const items = new Map();
        const hsList = D.hearsayOf(deduction, intel);
        if (hsList.length) {
            // as deduction-model.js and checkHearsayStruck: what a person said is settled by found cells only (the book),
            // a Mythos note by any held cell, and never while it is unchecked
            const proved = book ? new Set([...held].filter((f) => !told(f))) : held;
            const ctx = D.buildContext(proved, deduction, intel);
            const all = D.buildContext(held, deduction, intel);
            for (const item of hsList) {
                if (!held.has(item.fact)) continue;
                const mythos = item.source === 'mythos';
                const state = D.mythosUnchecked(item, held) ? 'U' : D.hearsayState(item, mythos ? all : ctx);
                items.set(item.fact, { state, suspect: item.suspect, clue: item.clue, slot: item.slot, mythos });
            }
        }
        // topic answers (kase.heard), as casebook-entries bookRows reads them; a request is not something heard
        const clues = isObj(deduction.clues) ? deduction.clues : {};
        for (const e of Array.isArray(kase.heard) ? kase.heard : []) {
            if (!isObj(e) || !Number.isInteger(e.n) || e.how === 'request' || !Object.prototype.hasOwnProperty.call(clues, e.clue)) continue;
            const inTopic = cellList.filter((c) => c.suspect === e.about && c.slot === e.topic);
            const found = inTopic.filter((c) => c.clue && held.has(c.fact) && !told(c.fact));
            const state = found.some((c) => c.clue === e.clue) ? 'T' : (inTopic.length && found.length === inTopic.length ? 'F' : 'U');
            items.set(`heard-${e.n}`, { state, suspect: e.about, clue: e.clue, slot: e.topic, mythos: false, heard: true });
        }
        return { cells, items, held };
    }
    const emptyStanding = () => ({ cells: new Map(), items: new Map(), held: new Set() });
    let standing = emptyStanding();
    const confirmMemo = new Map(); // fact -> its confirm this round
    const consumed = new Set(); // cell keys and item keys a card already said this round
    const collectedSlots = new Set(); // suspect|slot that had an intel_collected of its own this round
    let standTimer = null;
    let confirmsSaid = 0; // confirms said (or about to be): a search that says one skips its "already have" toast
    let standLoud = true;
    const confirmOn = () => installed && deduction.cluePopup === true;
    function rebaseStanding() {
        if (deduction.cluePopup !== true) return;
        try { standing = readStanding(); } catch (e) { standing = emptyStanding(); }
        confirmMemo.clear();
        consumed.clear();
        collectedSlots.clear();
    }
    /** What the arriving fact confirms: 'clue', 'note', 'again' or null. Only a fact that was not held at the last rebase. */
    function confirmOf(bare) {
        if (!confirmOn() || globals()[intelGlobal(bare)] !== true || standing.held.has(bare)) return null;
        if (confirmMemo.has(bare)) return confirmMemo.get(bare);
        let res = null;
        try { res = computeConfirm(bare); } catch (e) { res = null; }
        confirmMemo.set(bare, res);
        return res;
    }
    function computeConfirm(bare) {
        const intel = intelFacts();
        const before = standing;
        const now = readStanding();
        const cell = D.cellsOf(deduction, intel).find((c) => c.clue && c.fact === bare);
        if (cell) {
            const k = cellKey(cell.suspect, cell.clue);
            const b = before.cells.get(k);
            const n = now.cells.get(k);
            const settled = [...now.items].filter(([ik, it]) => it.state === 'T' && it.suspect === cell.suspect && it.slot === cell.slot
                && before.items.get(ik)?.state === 'U' && !consumed.has(ik)).map(([ik]) => ik);
            let res = null;
            if (b?.state === 'told' && n?.state === 'certain') res = consumed.has(k) ? null : 'clue'; // said once a round
            else if (settled.length) res = n?.state === 'certain' ? 'clue' : 'note';
            else if (b?.state === 'certain') {
                // held for certain through another cell: the small popup only when this one says nothing new
                const t = normText(intel[bare]?.text);
                res = !t || b.facts.some((f) => normText(intel[f]?.text) === t) ? 'again' : null;
            }
            if (res) { consumed.add(k); for (const ik of settled) consumed.add(ik); }
            return res;
        }
        const hs = D.hearsayOf(deduction, intel).find((h) => h.fact === bare);
        // words already borne out by a clue held for certain. A Mythos note reads 'U' until its own cell is held, so a right
        // and a wrong one look the same until checked; one arriving after that is 'T' only if the clue was certain already
        const proof = hs && (hs.source === 'mythos' ? before : now).cells.get(cellKey(hs.suspect, hs.clue));
        if (hs && now.items.get(bare)?.state === 'T' && proof?.state === 'certain') {
            consumed.add(bare);
            return 'again';
        }
        return null;
    }
    /** Show a confirm the grant raised no card for: the popup, else a toast titled "Confirmed". */
    function showConfirm(info, text, factId) {
        confirmsSaid += 1;
        const popup = window.__cluePopupStarted;
        if (popup && typeof popup.show === 'function') { try { popup.show(info); return; } catch (e) { /* the toast below */ } }
        if (text) window.gameAlert?.(text, 'info', 'Confirmed', 4000, clueToastOptions(factId));
    }
    function confirmCard(bare, kind) {
        const card = cardOf(bare);
        if (!card) return;
        const fact = intelFacts()[bare];
        const title = (isObj(fact) && (fact.label || fact.text)) || clueLabelOf(clueOfFact(bare), bare);
        showConfirm({ ...card, confirmed: kind, title }, title, bare);
    }
    function confirmAgain(bare, suspect, clue) {
        const info = againCard(bare, suspect, clue);
        showConfirm(info, [info.name, info.clueLabel].filter(Boolean).join(': '), bare);
    }
    /** The changes since the snapshot that no card has said yet (a log pick's find, a claim's origin, a topic answer). */
    function announceStanding(before, now) {
        const quiet = (slotKey) => !window.__cluePopupStarted && collectedSlots.has(slotKey); // its own Noted toast said it
        const said = new Set();
        const firstFact = (suspect, clue) => (now.cells.get(cellKey(suspect, clue))?.facts || [])[0] || null;
        for (const [k, row] of now.cells) {
            if (row.state !== 'certain' || before.cells.get(k)?.state !== 'told' || consumed.has(k)) continue;
            const c = D.cellsOf(deduction, intelFacts()).find((x) => x.fact === row.facts[0]);
            if (!c) continue;
            const slotKey = `${c.suspect}|${c.slot}`;
            said.add(slotKey);
            if (quiet(slotKey)) continue;
            confirmCard(row.facts.find((f) => !(deduction.casebook === 'book' && bookEntries?.factTold(intelFacts()[f]))) || row.facts[0], 'clue');
        }
        for (const [ik, it] of now.items) {
            if (consumed.has(ik) || it.state !== 'T') continue;
            const slotKey = `${it.suspect}|${it.slot}`;
            if (said.has(slotKey) || quiet(slotKey)) continue;
            const was = before.items.get(ik);
            if (was && was.state === 'U') {
                const f = firstFact(it.suspect, it.clue);
                if (!f) continue; // settled with no held cell of its clue (a dealt "clean" card): the casebook says it
                said.add(slotKey);
                confirmCard(f, now.cells.get(cellKey(it.suspect, it.clue))?.state === 'certain' ? 'clue' : 'note');
            } else if (!was && it.heard && now.cells.get(cellKey(it.suspect, it.clue))?.state === 'certain') {
                // a topic answer that tells the player what they already hold for certain
                said.add(slotKey);
                confirmAgain(firstFact(it.suspect, it.clue) || ik, it.suspect, it.clue);
            }
        }
    }
    /** Read the standing now and announce what changed (loud) or only move the snapshot on (a load or restore). */
    function checkStanding(loud = true) {
        if (!confirmOn()) return;
        let now;
        try { now = readStanding(); } catch (e) { return; }
        if (loud) { try { announceStanding(standing, now); } catch (e) { console.warn('[deduction] clue confirm:', e); } }
        standing = now;
        confirmMemo.clear();
        consumed.clear();
        collectedSlots.clear();
    }
    /** A tick later, so every intel_collected listener reads the same "before". A silent request keeps the round silent. */
    function scheduleStanding(loud = true) {
        if (!confirmOn()) return;
        if (!loud) standLoud = false;
        if (standTimer) return;
        standTimer = setTimeout(() => {
            standTimer = null;
            const l = standLoud;
            standLoud = true;
            if (installed) checkStanding(l);
        }, 0);
    }
    const srcKeyOf = (d) => (typeof d.via === 'string' && d.via) || (typeof d.objectId === 'string' && d.objectId ? `object:${d.objectId}`
        : typeof d.npcId === 'string' && d.npcId ? `npc:${d.npcId}` : (typeof d.source === 'string' ? d.source : ''));
    const SRC = PREFIX.src;
    const SRC_CAP = 12; // the first twelve sources are kept; once full nothing more is written or said
    /** The first source of a cell, kept silently so the same one met again later says nothing (after a reload too). */
    function noteFirstSource(d) {
        const id = bareId(d.id || d.fact);
        if (typeof id !== 'string' || !id || readG(`${SRC}${id}`) !== undefined) return;
        if (!D.cellsOf(deduction, intelFacts()).some((c) => c.clue && c.fact === id)) return;
        const key = srcKeyOf(d);
        // a restored mail or page claim no longer says which one it was: keep nothing, so the next one met is taken silently
        if (!key || key === 'deduction_restore' || key === 'deduction_reconcile') return;
        if (d.source === 'deduction_restore' && (key === 'mail:' || key === 'osint:')) return;
        writeGlobal(`${SRC}${id}`, [key], { openChat: false }); // no sync of its own: the shared writer's later one carries it
    }
    /** A held cell met again (social-intel's flip-only return): the small popup once per new source. */
    function onMetAgain(d) {
        if (!confirmOn() || !isObj(d)) return;
        const id = bareId(d.id);
        const cell = D.cellsOf(deduction, intelFacts()).find((c) => c.clue && c.fact === id);
        if (!cell) return; // hearsay is flip-only: said once
        const key = srcKeyOf(d);
        if (!key) return;
        const list = readG(`${SRC}${id}`);
        // no list (granted before this build): take this source silently rather than risk a false "confirmed"
        if (!Array.isArray(list)) { writeState(`${SRC}${id}`, [key]); return; }
        if (list.includes(key) || list.length >= SRC_CAP) return;
        writeState(`${SRC}${id}`, list.concat(key));
        if (standing.cells.get(cellKey(cell.suspect, cell.clue))?.state !== 'certain') { scheduleStanding(true); return; }
        confirmAgain(id, cell.suspect, cell.clue);
    }
    /** The clue of this cell stood as only told at the last snapshot, so finding it now is announced. */
    function pencilledBefore(bare) {
        const cell = D.cellsOf(deduction, intelFacts()).find((c) => c.clue && c.fact === bare);
        return !!cell && standing.cells.get(cellKey(cell.suspect, cell.clue))?.state === 'told';
    }
    // The casebook's own test for a clue drawn in pencil: the book only, a clue that came from someone's words
    const pencilled = (bare) => deduction.casebook === 'book' && !!bookEntries?.factTold(intelFacts()[bare]);
    // Only while the popup is running (hud.js started it): a failed import or __cluePopupDisabled leaves the "Noted" toast
    const cluePopupCovers = (factId) => !!window.__cluePopupStarted && clueCard(factId) !== null;
    // The casebook's own source wording, loaded only for a case with the clue popup (not a static import: most
    // test harnesses load this file alone). Until it arrives a card has no source line.
    let factOrigin = null;
    let bookEntries = null;
    let boardModel = null;
    if (deduction.cluePopup === true) {
        // the book's told test arrives with it: the clue-confirm snapshot starts again from here, silently
        import('../minigames/intel-board/casebook-entries.js').then((m) => { bookEntries = m; factOrigin = m.factOrigin; rebaseStanding(); }).catch(() => {});
        import('../minigames/intel-board/deduction-model.js').then((m) => { boardModel = m; }).catch(() => {});
        rebaseStanding(); // what is held at install is never announced
    }

    /**
     * { total, of } for a person as their casebook page counts them: `of` is the boxes it shows for them, `total` the
     * boxes filled. The book (`casebook: 'book'`) also fills a box with something only heard, so its own model is asked;
     * any other board, or before the modules load, counts the cells held.
     */
    function casebookCount(suspect) {
        const of = D.cellsOf(deduction, intelFacts()).filter((c) => c.suspect === suspect).length;
        const held = heldCells().filter((c) => c.suspect === suspect).length;
        if (deduction.casebook !== 'book' || deduction.boardView !== 'icons' || !bookEntries || !boardModel) return { total: held, of };
        try {
            const social = window.gameScenario?.social || scenario?.social || {};
            const ib = boardModel.buildDeductionModel(social, globals(), kase).iconBoard;
            const people = Object.fromEntries((Array.isArray(social.people) ? social.people : []).filter((p) => p?.id).map((p) => [p.id, p]));
            const heard = Array.isArray(kase?.heard) ? kase.heard : window.gameState?.deductionCase?.heard;
            const row = bookEntries.bookRows(ib, deductionStrings(deduction.strings), { heard, clues: deduction.clues || {}, people }).rows.find((r) => r.suspect === suspect);
            if (row) return { total: bookEntries.boxesFilled(row), of: row.tiles.length };
        } catch (e) { console.warn('[deduction] clue card count:', e); }
        return { total: held, of };
    }

    /**
     * The card's "who or what it came from" line, in the casebook's own words: { from } or {} when the fact's record and
     * routes say nothing, or name someone with no display name (an id is never shown).
     */
    function cameFrom(bare) {
        const fact = intelFacts()[bare];
        if (!fact) return {};
        const social = window.gameScenario?.social || scenario?.social || {};
        const people = {};
        for (const p of Array.isArray(social.people) ? social.people : []) if (p?.id) people[p.id] = p;
        const origin = fact.origin;
        // a record says how the clue came; a route's NPC is only a stand-in when there is no record
        const who = origin ? origin.from : (Array.isArray(fact.deduction?.routes) ? fact.deduction.routes.find((r) => r?.via === 'npc')?.id : null);
        if (who && !people[who]?.name) {
            const npc = (window.npcManager?.getNPC?.(who));
            if (!npc?.displayName) return {};
            people[who] = { name: npc.displayName };
        }
        let from = null;
        try { from = factOrigin ? factOrigin(S, fact, people) : null; } catch (e) { from = null; }
        return from ? { from } : {};
    }

    function personNpcId(s) {
        const p = (Array.isArray(social.people) ? social.people : []).find((x) => x && x.id === s) || {};
        return p.npcId || p.npc || s;
    }

    /** The one-time count tip (plan 1.9): `ded_tip:count`, not `ded_seen:`, so getState().seen never lists it. */
    function markTipSeen(tip = 'count') {
        if (tip !== 'count') return false;
        const key = `${PREFIX.tip}count`;
        if (readG(key) === true) return false;
        writeState(key, true);
        return true;
    }

    /**
     * MCI L: the casebook has marked a hearsay entry wrong for the first time. Writes `ded_hs_struck` once and never clears it.
     * The words are not here: an ink `Narrator:` line in each member's ink reads the flag at the next greeting. False if already set.
     */
    function markHearsayStruck() {
        if (readG(PREFIX.hsStruck) === true) return false;
        writeState(PREFIX.hsStruck, true);
        return true;
    }

    /** The first show of a Deduced stamp (plan 11.8): `ded_dseen:<s>`, so it flashes and announces once. False if already marked. */
    function markDeducedSeen(s) {
        if (!suspects.includes(s)) return false;
        const key = `${PREFIX.dseen}${s}`;
        if (readG(key) === true) return false;
        writeState(key, true);
        return true;
    }

    /** Wherever a case is adopted (the bootstrap, any answer or lost-answer case), a seen mark whose verdict is gone is cleared, so a new stamp shows once again. */
    function clearDeducedSeen() {
        for (const { key } of entries(PREFIX.dseen)) {
            if (!kase.verdicts?.[key.slice(PREFIX.dseen.length)]) writeState(key, null);
        }
    }

    function markSeen() {
        const written = [];
        for (const f of heldIds()) {
            const key = `${PREFIX.seen}${f}`;
            if (readG(key) === true) continue;
            writeState(key, true);
            written.push(f);
        }
        return written;
    }

    function getState() {
        reconcileKOs();
        const held = heldIds();
        const state = { marks: {}, seen: [], dseen: [], faded: [], saved: [], hint: readG(PREFIX.hint) || {} };
        for (const s of suspects) state.marks[s] = markOf(s);
        for (const { key } of entries(PREFIX.seen)) state.seen.push(key.slice(PREFIX.seen.length));
        for (const { key } of entries(PREFIX.dseen)) state.dseen.push(key.slice(PREFIX.dseen.length));
        for (const { key } of entries(PREFIX.faded)) state.faded.push(key.slice(PREFIX.faded.length));
        for (const { key } of entries(PREFIX.saved)) state.saved.push(key.slice(PREFIX.saved.length));
        return {
            case: clone(kase),
            truth: (kase.disclosed && revealMerged) ? D.truth(deduction, intelFacts()) : null,
            held,
            decidable: suspects.filter((s) => decidable(s, held)),
            state,
            finishEnds
        };
    }

    // ---- the retry (§5.5 "Retry") -----------------------------------------------------------------
    /** One queued request; resolves { answer } or { error }, never throws. */
    const queued = (route, body) => enqueue(async () => {
        try { return { answer: await request(route, body) }; } catch (error) {
            if (error && isObj(error.body) && isObj(error.body.case)) { kase = Object.assign(emptyCaseView(), clone(error.body.case)); clearDeducedSeen(); syncPoll(); }
            return { error };
        }
    });

    /** "Try again": the server clears every final verdict and reopens the case; the marks unlock. */
    async function retryCall() {
        const { answer, error } = await queued('retry', { choice: 'retry' });
        if (error) { warn(notDealt(error) ? S.caseNotReady : S.reachFailed); return { ok: false, reason: failedReason(error) }; }
        applyCloseAnswer(answer);
        showView(kase.closed ? (kase.disclosed ? 'debrief' : 'retry') : 'board');
        return { ok: true };
    }

    /** "See the debrief": the server discloses; `show: false` (a concluded mission) shows nothing. */
    async function declineRetry({ show = true } = {}) {
        const { answer, error } = await queued('retry', { choice: 'decline' });
        if (error) { if (show) warn(notDealt(error) ? S.caseNotReady : S.reachFailed); return { ok: false, reason: failedReason(error), retryable: keepsEntry(error) }; }
        applyCloseAnswer(answer);
        if (show) showView('debrief');
        return { ok: true };
    }

    // ---- a concluded mission (§5.5 "A concluded mission with the case closed and not finished") -----
    let concludedSeen = !!window.breakEscapeConfig?.missionConcludedAt;
    const missionConcluded = () => {
        if (concludedSeen) return true;
        try { return window.BondVisualiser?.isMissionOver?.() === true; } catch (e) { return false; }
    };
    const closedNotFinished = () => kase.closed === true && kase.finished !== true;

    let concludedRunning = false;
    /** Decline a due retry without a view, then Finish with step 0 skipped; once at a time. */
    async function onConcluded() {
        if (!installed || !closedNotFinished() || concludedRunning || finishing) return;
        concludedRunning = true;
        try {
            if (kase.retry === 'due' && !kase.disclosed) {
                const out = await declineRetry({ show: false });
                if (!out.ok) {
                    // A refusal can carry the disclosed case: go on to Finish. Otherwise retry only if retryable.
                    if (!kase.disclosed) { if (out.retryable) scheduleFinishRetry(); return; }
                }
            }
            if (kase.disclosed) await finishDebrief({ concluded: true });
        } finally {
            concludedRunning = false;
        }
    }

    // The poll of BondVisualiser.isMissionOver(): only while the case is closed and not finished.
    let pollTimer = null;
    function syncPoll() {
        const want = installed && closedNotFinished() && !concludedSeen;
        if (want && !pollTimer && typeof setInterval === 'function') {
            pollTimer = setInterval(() => {
                if (!installed || !closedNotFinished()) { syncPoll(); return; }
                if (heldView !== null) releaseHeldDebrief(); // a hold global's change event can be missed
                if (waiting) return; // openDebrief's idle loop polls it while it waits
                if (missionConcluded()) { concludedSeen = true; syncPoll(); onConcluded(); }
            }, pollMs);
            pollTimer.unref?.();
        } else if (!want && pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    // The concluded-mission Finish retry: every finishRetryMs and on `online`, one at a time, no toast.
    let retryTimer = null;
    const onOnline = () => { if (retryTimer || retryArmed) fireFinishRetry(); };
    let retryArmed = false;
    function scheduleFinishRetry() {
        if (!installed || !closedNotFinished()) return;
        retryArmed = true;
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = setTimeout(fireFinishRetry, finishRetryMs);
        retryTimer.unref?.();
    }
    function fireFinishRetry() {
        if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
        retryArmed = false;
        if (!installed || !closedNotFinished() || finishing || concludedRunning) return;
        if (unsavedFinish && !missionConcluded()) { finishDebrief({ again: unsavedFinish }); return; }
        onConcluded();
    }
    if (typeof window.addEventListener === 'function') window.addEventListener('online', onOnline);

    // ---- the debrief launch (§5.5 "The debrief, once"; S24) --------------------------------------
    let launching = false; // set while a launch waits or its board shows
    let waiting = false;
    let launchView = null;
    // True while the launch in progress came from a view parked by the hold and then released (releaseHeldDebrief).
    // Such a launch does not wait for pending delayed NPC mappings: the story has just settled its last decision
    // (m08: the fate), and the mappings it set going (tens of seconds of delay) would leave an empty screen. It
    // still waits for an open minigame and everything else playerBusy checks, then idleMs. Every other launch (no
    // hold configured, never parked, or a reload whose hold was already met at load, where nothing was parked)
    // keeps the full wait.
    let launchReleased = false;
    let watchTimer = null;
    const isDeductionBoard = (m) => !!m && m.mode === 'deduction' && typeof m.showView === 'function';
    const currentMinigame = () => window.MinigameFramework?.currentMinigame || null;
    function busy({ ignoreDelayed = false } = {}) { return playerBusy({ minigame: currentMinigame(), ignoreDelayed }); }
    // The scenario's debrief hold (`holdDebriefUntil`: a global name or a list of them). Until every one of them is
    // true the story has not settled the last decision (m08: the fate, put off by "Not yet" or "Back"), so the board
    // does not launch by itself; the request waits in heldView and goes ahead once all of them are true, whichever
    // route set them (ink choice or event mapping). A board the player opens is not affected.
    const holdGlobals = [].concat(deduction.holdDebriefUntil ?? []).filter((g) => typeof g === 'string' && g);
    const debriefHeld = () => holdGlobals.some((g) => readG(g) !== true);
    let heldView = null;
    /** A held launch goes ahead once the hold has lifted (a hold global's change event, or the case poll). */
    function releaseHeldDebrief() {
        if (!installed || heldView === null || debriefHeld()) return;
        const view = heldView;
        heldView = null;
        if (closedNotFinished()) openDebrief({ view, released: true });
    }

    // The ending gate (ending-check.js setEndingGate), only with a hold configured: once the hold is met, a
    // mapping that would open the debrief waits until the board has been shown and closed (after a reload the
    // room-entry mapping fires before the board has had its idle wait, and the debrief chat closes it).
    // One go per load, and it always gives up: a board that never shows must not keep the debrief back.
    let gateSpent = false;
    const endingGate = {
        due: () => installed && !gateSpent && !finishing && closedNotFinished() && !debriefHeld() && !missionConcluded(),
        run() {
            gateSpent = true;
            // The board's own close starts Finish before this runs: then there is nothing to open, only to wait
            const keptAtStart = keptCount;
            if (!finishing && closedNotFinished()) openDebrief({ released: true });
            const start = Date.now();
            let seen = null;
            return new Promise((resolve) => {
                const tick = () => {
                    if (!installed || missionConcluded()) { resolve(); return; }
                    const current = currentMinigame();
                    if (!seen && isDeductionBoard(current)) seen = current;
                    if (!finishing) {
                        // "Keep going" answers the ending for this attempt too: no second question
                        if (keptCount !== keptAtStart) { resolve('kept'); return; }
                        if (seen ? current !== seen
                            : (!closedNotFinished() || debriefHeld() || Date.now() - start >= gateWaitMs
                                || (!launching && !waiting))) { resolve(); return; }
                    }
                    setTimeout(tick, pollMs);
                };
                setTimeout(tick, pollMs);
            });
        }
    };
    if (holdGlobals.length) window.endingCheck?.setGate?.(endingGate);
    /**
     * Resolves 'idle' after idleMs of continuous idle, 'concluded' or 'gone'. With `hold` (the debrief launch only)
     * it also resolves 'held' once the debrief hold is on; other callers (the rite) never see 'held'.
     * `ignoreDelayed` (the rite only): a function read on every poll; while it is true, pending delayed NPC mappings
     * do not count as busy (whenRiteMayOpen, once its cap has passed).
     */
    function idleWait({ hold = false, ignoreDelayed = null } = {}) {
        return new Promise((resolve) => {
            let idleFor = 0;
            const tick = () => {
                if (!installed) { resolve('gone'); return; }
                if (closedNotFinished() && missionConcluded()) { resolve('concluded'); return; }
                if (hold && debriefHeld()) { resolve('held'); return; }
                const skipDelayed = (hold && launchReleased) || (typeof ignoreDelayed === 'function' && ignoreDelayed() === true);
                idleFor = busy({ ignoreDelayed: skipDelayed }) ? 0 : idleFor + pollMs;
                if (idleFor >= idleMs) { resolve('idle'); return; }
                setTimeout(tick, pollMs);
            };
            setTimeout(tick, pollMs);
        });
    }
    async function launchRegistry() {
        if (loadRegistry) return loadRegistry();
        return import('./minigame-registry.js');
    }
    /** Clear the launch flag once the launched board is no longer the current minigame. */
    function watchBoard(board) {
        if (watchTimer) clearInterval(watchTimer);
        watchTimer = setInterval(() => {
            if (!installed || currentMinigame() !== board) {
                clearInterval(watchTimer);
                watchTimer = null;
                launching = false;
            }
        }, pollMs);
        watchTimer.unref?.();
    }

    /**
     * Show the retry panel or the debrief: on the open deduction board, else by launching the board once
     * the game is idle. In a concluded mission it launches nothing and runs Finish instead.
     */
    function openDebrief({ view = null, released = false } = {}) {
        if (!installed) return false;
        if (!view) {
            if (!closedNotFinished()) return false;
            view = kase.retry === 'due' && !kase.disclosed ? 'retry' : 'debrief';
        }
        if (closedNotFinished() && missionConcluded()) { onConcluded(); return false; }
        const current = currentMinigame();
        if (isDeductionBoard(current)) { current.showView(view); return true; }
        // The story holds the debrief: keep the request for when the hold lifts, launch nothing now. launchView takes
        // it too, so a launch already waiting parks this (newer) view and not the one it was started with.
        if (debriefHeld()) { heldView = view; launchView = view; return false; }
        heldView = null; // a newer request supersedes a parked one
        launchView = view;
        if (launching) { if (released) launchReleased = true; return false; }
        launchReleased = released;
        const keptAtRequest = keptCount;
        launching = true;
        waiting = true;
        (async () => {
            const why = await idleWait({ hold: true });
            waiting = false;
            if (why === 'concluded') { launching = false; onConcluded(); return; }
            if (why === 'held') { heldView = launchView; launching = false; return; }
            if (why !== 'idle') { launching = false; return; }
            try {
                const { startRegisteredMinigame } = await launchRegistry();
                // the hold can land while the registry loads
                if (debriefHeld()) { heldView = launchView; launching = false; return; }
                // Finish has started, finished, or been put off since this launch was asked for: no extra board
                if (finishing || kase.finished === true || keptCount !== keptAtRequest) { launching = false; return; }
                startRegisteredMinigame('case-file', { minigameData: { mode: 'deduction' } }, { view: launchView });
            } catch (e) {
                console.warn('[deduction] the case file could not be launched', e);
            }
            const board = currentMinigame();
            if (isDeductionBoard(board)) watchBoard(board); else launching = false;
        })();
        return true;
    }

    // ---- Finish (§5.5 "Endings") ------------------------------------------------------------------
    let finishing = false;
    let keptCount = 0; // times the player answered Finish's ending question with "Keep going"
    /** The globals a credits or closing-card music entry keys on (`global_variable_changed:<name>`). */
    function creditsGlobals() {
        const events = (window.gameScenario || scenario)?.music?.events;
        const out = new Set();
        for (const e of Array.isArray(events) ? events : []) {
            if (!e || !(e.credits?.length || e.closingCard)) continue;
            const m = /^global_variable_changed:(.+)$/.exec(String(e.trigger || ''));
            if (m) out.add(m[1]);
        }
        return out;
    }
    const nextFrame = (fn) => (typeof window.requestAnimationFrame === 'function' ? window.requestAnimationFrame(fn) : setTimeout(fn, 16));

    /**
     * The debrief's Finish (async; the view closes the overlay first and does not await it). Holds
     * movement and the inventory guard from the call; step 0's ending warning (skipped in a concluded
     * mission); one syncConfirmed; one deduction/finish; skippedTasks; the effects in their order.
     */
    /** A Finish that did not go through (the server refused or errored: live run 1, L7 Part 1 step 3, one 500) leaves
     *  the debrief closed, since the view closes its overlay first, and nothing else reopens it: the toast says "open
     *  the case file to try again" and the player cannot. Bring it back once the finish has let go (a next-frame hop). */
    function reopenDebriefSoon() {
        setTimeout(() => { try { if (installed && !finishing && closedNotFinished()) openDebrief(); } catch (e) { /* the toast stands */ } }, 0);
    }

    /** A Finish that ends the mission and got no answer: { endingConfirmed }, sent again until it does. */
    let unsavedFinish = null;
    let cutSync = null;
    /** "Try again" on the "not saved yet" box: give up on what is out, then send at once. */
    async function sendFinishNow() {
        if (finishing) {
            cutSync?.(true);
            transport.abortFinish?.();
            for (let i = 0; i < 100 && finishing; i++) await new Promise((r) => setTimeout(r, 20));
        }
        if (finishing || !unsavedFinish) return;
        if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
        await finishDebrief({ again: unsavedFinish });
    }

    // The "could not be closed" toast belongs to one Finish: held behind the reopened case file, it is
    // dropped once another Finish starts, which says its own thing
    let finishRuns = 0;
    const warnStopped = () => { const run = finishRuns; warn(S.toastFinishStopped, { staleIf: () => run !== finishRuns }); };

    async function finishDebrief({ concluded = false, again = null } = {}) {
        if (finishing) return { ok: false, reason: 'running' };
        finishRuns++;
        if (!(kase.closed && kase.disclosed && !kase.finished)) return { ok: false, reason: 'state' };
        // The story still holds the debrief (the fate is undecided): leaving the board is only a look. Park
        // the debrief, if nothing has yet (the case locked in on this open board), so the hold's release
        // brings the board back.
        if (!again && !concluded && !missionConcluded() && debriefHeld()) {
            heldView = heldView ?? 'debrief';
            toast(S.toastFinishHeld);
            return { ok: false, reason: 'held' };
        }
        finishing = true;
        const over = concluded || missionConcluded();
        const player = window.player || null;
        const found = player ? player.disableMovement : undefined;
        if (player) player.disableMovement = true;
        runtime.blockingInventory = true;
        let holdForCredits = false;
        let endHeld = false;
        const giveBack = () => { if (player) player.disableMovement = found; };
        try {
            // 0. the engine's ending warning
            let endingConfirmed = again?.endingConfirmed === true;
            // noGate: Finish is what the gate waits for, so it must not wait on the gate
            if (!again && !over && finishEnds !== false && window.endingCheck?.needsAnswer?.({ noGate: true }) === true) {
                const endNow = await window.endingCheck.confirm({ reason: 'deduction' }, { noGate: true });
                if (!endNow) {
                    keptCount++;
                    toast(S.toastFinishStays);
                    return { ok: false, reason: 'keep going' };
                }
                endingConfirmed = true;
            }
            if (!again && !over && finishEnds !== false && !endingConfirmed) window.endingCheck?.commitIfNoQuestion?.('deduction', { noGate: true });
            // 1. the browser's globals on the server first
            // This Finish ends the mission: say so if it is still unanswered after 6 seconds
            const notice = !over && finishEnds !== false && window.objectivesManager?.watchUnsavedResult ? window.objectivesManager : null;
            notice?.watchUnsavedResult(() => finishing || !!unsavedFinish, sendFinishNow);
            // A sync that hangs ends Finish like a failed request: nothing is sent, however late it answers
            let timer;
            const hung = await Promise.race([
                Promise.resolve().then(() => window.stateSync?.syncConfirmed?.()).then(() => false, () => false /* Finish still asks; the server rechecks */),
                new Promise((resolve) => { cutSync = resolve; timer = setTimeout(resolve, finishLimitMs, true); })
            ]);
            clearTimeout(timer);
            // 2. the request
            const { answer, error } = hung ? { error: new Error('state sync timed out') } : await queued('finish', { endingConfirmed });
            if (notice && (error || !answer) && (!error || unreached(error))) {
                // No answer: keep the ending committed and send it again (the server replays a repeat)
                unsavedFinish = { endingConfirmed };
                scheduleFinishRetry();
                return { ok: false, reason: 'request' };
            }
            unsavedFinish = null;
            notice?.clearUnsavedResult();
            if (error || !answer) {
                if (!over) { window.endingCheck?.uncommit?.('deduction-refused'); warnStopped(); reopenDebriefSoon(); }
                else if (!error || keepsEntry(error)) scheduleFinishRetry();
                else console.warn('[deduction] Finish refused; not retried', error.status);
                return { ok: false, reason: 'request' };
            }
            // 3. skipped tasks, then the effects (one flat list: the collected group, then onClose)
            for (const id of Array.isArray(answer.skippedTasks) ? answer.skippedTasks : []) {
                try { await window.objectivesManager?.skipTask?.(id); } catch (e) { console.warn('[deduction] skipTask failed', id, e); }
            }
            const list = Array.isArray(answer.effects) ? answer.effects
                : (isObj(answer.effects) ? [].concat(answer.effects.collected || [], answer.effects.onClose || []) : []);
            await runEffects(list);
            // 4. settled or not
            if (answer.settled !== true) {
                if (over) scheduleFinishRetry(); else { window.endingCheck?.uncommit?.('deduction-unsettled'); warnStopped(); reopenDebriefSoon(); }
                return { ok: false, reason: 'unsettled' };
            }
            const credits = creditsGlobals();
            holdForCredits = !over && player && Object.keys(isObj(answer.serverGlobals) ? answer.serverGlobals : {}).some((g) => credits.has(g));
            // "End the mission now" here also ends an ending held by an earlier "Keep going": its opener stood down
            endHeld = endingConfirmed;
            return { ok: true, settled: true };
        } finally {
            runtime.blockingInventory = false;
            finishing = false;
            if (holdForCredits) {
                const start = Date.now();
                const wait = () => {
                    let open = false;
                    try { open = window.BondVisualiser?.isOpen?.() === true; } catch (e) { open = false; }
                    if (open || !installed || Date.now() - start >= creditsWaitMs) giveBack(); else nextFrame(wait);
                };
                wait();
            } else {
                giveBack();
            }
            syncPoll();
            // last, so the debrief it opens keeps whatever it does to the player's movement
            if (endHeld && window.endingCheck?.hasHeld?.()) window.endingCheck.endHeld();
        }
    }

    /**
     * Finish pressed on a debrief that is already finished while an ending is held ("Keep going" to a question
     * that came after the board, when `finishEnds` is false): ask again, so the button never does nothing.
     */
    async function askHeldEnding() {
        const check = window.endingCheck;
        if (!installed || finishing || kase.finished !== true || missionConcluded() || check?.hasHeld?.() !== true) return false;
        if (!(await check.confirm({ reason: 'deduction' }, { noGate: true }))) return false;
        return check.hasHeld() ? check.endHeld() : true;
    }

    // ---- listeners (after the gate) ---------------------------------------------------------------
    const listeners = [];
    function on(event, fn) {
        if (!events || typeof events.on !== 'function') return;
        events.on(event, fn);
        listeners.push([event, fn]);
    }
    // loadSettled(): the game_loaded chain, then a sentinel on the ordered queue (so every claim already queued has
    // settled); never rejects; capped 10 s after game_loaded (request has no timeout). Created here, not on demand.
    let settleLoad = () => {};
    const loadSettledPromise = new Promise((resolve) => { settleLoad = () => { loadIsSettled = true; resolve(); }; });
    let loadCapTimer = null;
    on('game_loaded', () => {
        if (!loadCapTimer && installed) loadCapTimer = setTimeout(() => { loadCapTimer = null; settleLoad(); }, LOAD_SETTLED_CAP_MS);
        try {
            const effects = scenario.deductionEffects;
            reconcileEarned(); // before the effects, so a tamper never fades a cell the server has earned
            // A replayed fight verdict keeps the same walk-out deferral as the live path (d17, R1 m1)
            const replayDefer = { deferLeave: (npc) => suspects.includes(npc) && isFightVerdict(npc) && deferWalkOut(npc, npc, false) };
            const chain = Promise.resolve(runEffects(effects, replayDefer)).then(() => runWaitingTamper()).then(() => flushPending())
                .then(() => { if (installed && closedNotFinished()) openDebrief(); });
            chain.catch(() => {}).then(() => enqueue(() => null)).finally(() => { if (loadCapTimer) { clearTimeout(loadCapTimer); loadCapTimer = null; } settleLoad(); });
        } catch (e) {
            if (loadCapTimer) { clearTimeout(loadCapTimer); loadCapTimer = null; }
            settleLoad();
            throw e;
        }
    });
    on('mission_concluded', () => {
        concludedSeen = true;
        syncPoll();
        if (closedNotFinished()) onConcluded();
    });
    for (const g of holdGlobals) on(`global_variable_changed:${g}`, () => releaseHeldDebrief());
    const onSyncOk = () => { if (!installed) return; runWaitingTamper(); if (pendingCount() || readG(PREFIX.pc) === true) flushPending(); };
    if (typeof window.addEventListener === 'function') window.addEventListener(SYNC_OK_EVENT, onSyncOk);

    if (isObj(scenario.deductionReveal)) mergeReveal(scenario.deductionReveal);

    // ---- runtime events (P10-U2; §5.5 "Knockouts", "Tampering", "Favours", "The nudge") ------------
    const FADED = 'deduction_faded_';
    const DECIDABLE = 'deduction_decidable_';
    const bareId = (id) => (typeof id === 'string' && id.startsWith('se_intel_') ? id.slice('se_intel_'.length) : id);
    const attacksOn = () => (window.gameScenario || scenario)?.disableAttacks !== true;
    /** Whether a suspect's KO is a verdict: attacks on and the case has not opted out with `knockouts: "fight"`. */
    const koVerdicts = () => attacksOn() && !fightOptOut();
    const isChat = (m) => !!m && CHAT_SCENES.includes(m._sceneType);
    // A favour's removal waits for any open minigame except the chat it was asked in (F2: remove_item
    // with a chat open removes at once and the chat stays open)
    const minigameBlocks = () => { const m = currentMinigame(); return !!m && !isChat(m); };
    const koNow = (s) => { try { return window.npcHostileSystem?.isNPCKO?.(s) === true; } catch (e) { return false; } };
    const judged = (s) => !!kase.verdicts?.[s] || readG(`${PREFIX.pv}${s}`) !== undefined || (!fightOptOut() && koNow(s));
    const truthy = (name) => readG(name) === true;
    /** Several writes, one sync, so they travel in one delta (§4.5). */
    function writeTogether(pairs) {
        for (const [name, value, opts] of pairs) writeGlobal(name, value, { openChat: false, ...(opts || {}) });
        try { window.stateSync?.sync?.(); } catch (e) { /* a failed save retries on the timer */ }
    }

    // Knockouts: a suspect's KO is a `ko` verdict whatever `allowed` and `when` say, with attacks on.
    function onKO(data) {
        const s = data && data.npcId;
        if (!installed || !suspects.includes(s) || !koVerdicts()) return;
        if (Array.isArray(kase.quests)) { // a fight, not a verdict (S5)
            if (bodySearch) { placeSpot(s); tipSearch(s); } // searchBody: the search settles it, never the KO
            else settleAfterKo(s);
            return;
        }
        recordVerdict(s, 'guilty', 'ko', { source: 'ko' });
    }
    // One line a session, at the first knockout that leaves a body to search: nothing settles until it is searched.
    // The same for every suspect. Held back so the fight's own messages come first; memory only.
    let searchTipped = false;
    function tipSearch(s) {
        if (searchTipped || !openAccusations.has(s)) return;
        searchTipped = true;
        const stale = () => !installed || !openAccusations.has(s) || searchBusy.has(s);
        setTimeout(() => {
            if (!stale()) toast(fillString(S.searchTip, { name: nameOf(s) }), { options: { staleIf: stale } });
        }, searchTipMs);
    }
    /** The first punch on a calm suspect: one warning per suspect (`ded_kow:<s>`), alert node, 10 s. */
    // Suspects whose fight has started from an engine-worded confirm: that box already said it counts as naming
    // them, so the first punch's toast would say it twice (A2 item 4). A refused fight, or a mission's own confirm
    // text, leaves the toast. Memory only.
    const confirmedPunch = new Set();
    function onFirstPunch(s, data) {
        if (!installed || !data || data.wasFriendly !== true || !koVerdicts()) return;
        if (kase.closed || kase.verdicts?.[s]) return;
        const key = `${PREFIX.kow}${s}`;
        if (truthy(key)) return;
        writeState(key, true);
        if (confirmedPunch.delete(s)) return;
        warn(firstPunchNotice(S, deduction.stakes?.rigidity === 'strict', false));
    }


    // ---- a fight's deferred walk-out (EP1, d17) -------------------------------------------------------
    // A fight verdict's `lose_ally` must not walk the suspect out mid-fight. applyActions asks deferLeave; the
    // walk-out is saved as `ded_fl:<npc>` (it survives a reload) and runs when the fight is over without a
    // knockout (calmed, or the player left the room). A knockout drops it: she is down, not walking away.
    // `ded_fl:<npc>` is written only once the NPC is actually hostile (R1 m3): a live fight verdict is recorded before the
    // swing lands, so until then the walk-out waits in memory (flPending) and is promoted when she turns hostile.
    const flPending = new Set();
    const isFightVerdict = (s) => truthy(`${PREFIX.fight}${s}`) || kase.verdicts?.[s]?.kind === 'ko';
    function deferWalkOut(s, npc, live) {
        if (npc !== s || koNow(s)) return false;
        if (hostileNow(s)) { writeState(`${PREFIX.fl}${s}`, true); return true; }
        if (!live) return false; // a replay with nobody fighting: the fight is over, she walks out now
        flPending.add(s);
        return true;
    }
    function promoteWalkOut(s) {
        if (!flPending.has(s)) return;
        flPending.delete(s);
        if (installed && !koNow(s)) writeState(`${PREFIX.fl}${s}`, true);
    }
    /** Where the NPC is now (its runtime position), not its registry home room (R1 m2). */
    const npcRoomNow = (s) => window.npcBehaviorManager?.getBehavior?.(s)?.roomId ?? window.npcManager?.getNPC?.(s)?.roomId ?? null;
    function playerGone(s) {
        const here = npcRoomNow(s);
        const mine = window.currentPlayerRoom;
        return !!(here && mine && here !== mine);
    }
    function settleWalkOut(s, { keepWhileHostile = false } = {}) {
        const key = `${PREFIX.fl}${s}`;
        if (!installed || !truthy(key)) return;
        if (koNow(s)) { writeState(key, null); return; }
        if (keepWhileHostile && hostileNow(s)) return;
        writeState(key, null);
        runActions([{ type: 'lose_ally', npc: s }], { source: 'deduction_server' });
    }
    function settleWalkOuts(opts) { for (const s of suspects) settleWalkOut(s, opts); }

    // ---- the first-punch confirm (EP1, lodge plan §8.1, d17) -----------------------------------------
    // Starting a fight with a case suspect is a naming. player-combat.js asks fightGate before a punch
    // lands; on "confirm" it holds the whole swing and calls startFight, which asks the player ("Not yet"
    // first and focused, Esc safe) and, on "Fight", records the `ko` verdict through the server-graded
    // route. Only once the server answers recorded: true does combat land a fresh hit. Never queued: a
    // refusal or no answer means no fight. A scenario with no case has no runtime, so no gate (§4.10).
    const hostileNow = (s) => { try { return window.npcHostileSystem?.isNPCHostile?.(s) === true; } catch (e) { return false; } };
    let fightAsking = null;
    const fightPending = new Set(); // suspects whose fight request has not settled (EP1-R2-2)
    const holdToasted = new Set(); // suspects whose "Waiting for an answer." toast was shown for this pending fight (EP1-R3-2)
    /** "confirm" for a calm case suspect with no verdict while the case is open and attacks are on; "hold" while
     *  that suspect's fight request is still pending (combat drops them from the swing and lands the rest); else "pass". */
    function fightGate(s) {
        if (fightOptOut()) return 'pass';
        if (!installed || !suspects.includes(s) || !attacksOn() || kase.closed) return 'pass';
        if (isLocked(s) || hostileNow(s) || koNow(s)) return 'pass';
        return fightPending.has(s) ? 'hold' : 'confirm';
    }
    /** A punch at a held suspect: one short toast per pending fight, never a second confirm (EP1-R3-2). */
    function fightHeld(s) {
        if (holdToasted.has(s)) return;
        holdToasted.add(s);
        warn(S.fightWaiting);
    }
    /** A recorded answer that came after the time limit: the suspect is now hostile, with no hit (R2-2). */
    function lateFight(s, warned) {
        try {
            if (warned) confirmedPunch.add(s);
            if (!hostileNow(s) && !koNow(s)) {
                window.npcHostileSystem?.setNPCHostile?.(s, true);
                window.eventDispatcher?.emit?.(`npc_attacked:${s}`, { npcId: s, wasFriendly: true });
            }
            // The answer came after the limit: if the player has already gone, there is no later room change to settle it (R1 m3)
            promoteWalkOut(s);
            if (playerGone(s)) settleWalkOut(s);
        } catch (e) { /* the verdict stands either way */ }
    }
    // ---- ending a quests-case fight (S5): the member's KO settles it; the player's KO loses it -------------
    // openAccusations: member -> when the accusation was made (memory only; a reload is settled by the server's
    // case-read sweep). The calls ride the existing events: npc_ko and player_ko. Nothing here reads a role.
    const openAccusations = new Map();
    // Everyone accused so far, settled or not: their favour is closed for good (case view `accused`, plus this session's)
    const everAccused = new Set(Array.isArray(kase.accused) ? kase.accused : []);
    let bodySearch = null; // body-search.js handle while the case view has searchBody
    const settleBusy = new Set();
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const MIN_FIGHT_MS = 4000;
    /** The KO POSTs in flight, then a confirmed sync, so the server holds what the settle reads (a KO before a settle). */
    async function koSyncConfirmed() {
        try { await Promise.allSettled(window.npcHostileSystem?.pendingKoSyncs?.() || []); } catch (e) { /* ask anyway */ }
        try { await window.stateSync?.syncConfirmed?.(); } catch (e) { /* the retry below covers a late sync */ }
    }
    const settleDone = (s) => { openAccusations.delete(s); };
    // searchBody: a fight the player lost (member -> when accused). The server still settles that member when his body
    // is searched after a later KO, so the KO reopens the entry and lays the spot.
    const lostUnsearched = new Map();
    function placeSpot(s) {
        if (!bodySearch) return;
        if (!openAccusations.has(s) && lostUnsearched.has(s)) { openAccusations.set(s, lostUnsearched.get(s)); lostUnsearched.delete(s); }
        bodySearch.place(s);
    }
    /** A member was knocked out: settle once the server holds the KO and 4 s have passed; retry on too_soon. */
    async function settleAfterKo(s) {
        if (!installed || bodySearch || !openAccusations.has(s) || settleBusy.has(s)) return; // searchBody: only a search settles a KO
        settleBusy.add(s);
        try {
            await koSyncConfirmed();
            for (let attempt = 0; attempt < 5 && installed; attempt++) {
                const wait = MIN_FIGHT_MS - (Date.now() - (openAccusations.get(s) || 0));
                if (wait > 0) await sleep(wait + 100);
                const out = await doSettle(s);
                if (out.ok) { settleDone(s); return; }
                // a network blip ('request') is retried too; after the last try the entry stays and the next reload's sweep settles it
                if (out.error !== 'too_soon' && out.error !== 'not_defeated' && out.error !== 'request') { settleDone(s); return; }
                await sleep(1000);
            }
        } finally { settleBusy.delete(s); }
    }
    /** The player went down mid-fight: the sync of any member KO goes first, then `lost`; the member is calmed. */
    async function loseFights() {
        for (const s of [...openAccusations.keys()]) {
            if (!installed || settleBusy.has(s) || !hostileNow(s)) continue;
            if (koNow(s)) { if (!bodySearch) settleAfterKo(s); continue; }
            settleBusy.add(s);
            let koLanded = false;
            try {
                await koSyncConfirmed();
                const out = await doSettle(s, { lost: true });
                if (out.ok) {
                    const at = openAccusations.get(s);
                    settleDone(s);
                    if (bodySearch && out.lost) lostUnsearched.set(s, at || 0);
                    try { window.npcHostileSystem?.setNPCHostile?.(s, false); } catch (e) { /* calm is best effort */ }
                } else if (out.error === 'not_searched') {
                    // searchBody: the member's KO landed during the sync above; the body waits for the search
                    if (bodySearch && koNow(s)) bodySearch.place(s);
                } else if (out.error === 'too_soon') {
                    // The member's own KO landed during the sync above, so the server read this as a settle that came
                    // early. Keep the entry and let the KO settle it, after the 4 s.
                    koLanded = true;
                } else if (out.error !== 'request' && out.error !== 'busy') settleDone(s);
            } finally { settleBusy.delete(s); }
            if (koLanded && koNow(s)) settleAfterKo(s);
        }
    }
    /**
     * A reload mid-fight: the case view's `fighting` lists the members whose accusation is open (no role, time or count).
     * They go back into openAccusations so the member's KO, or the player's, settles them as in the same session; one whose
     * KO already stands settles at once (a settle too early answers too_soon and is retried).
     */
    let fightingSeeded = false;
    /** searchBody: this member's body still has its search to come, including just after a reload (combat-input.js). */
    const bodyPending = (s) => !!bodySearch && (openAccusations.has(s)
        || (!fightingSeeded && kase.finale !== true && Array.isArray(kase.fighting) && kase.fighting.includes(s)));
    function seedFightingAccusations() {
        fightingSeeded = true;
        if (!installed || kase.finale === true || !Array.isArray(kase.fighting)) return;
        for (const s of kase.fighting) {
            if (typeof s !== 'string' || !suspects.includes(s) || openAccusations.has(s)) continue;
            openAccusations.set(s, Date.now());
            if (koNow(s)) { if (bodySearch) bodySearch.restore(s); else settleAfterKo(s); }
            // Standing and calm with the accusation open: a shot answered behind a rite screen that the reload took away,
            // so the player plays on as after its X (releaseHeldShots). With the tide standing the screen comes back and
            // a member calmed at the fight ceiling stays calm.
            // A member away (hidden, gone, talk closed by a scene, out of their own room) stays calm until back (turnWhenBack),
            // and so does one calmed at this load for being hidden, even if the story has shown them since
            // A KO Respawn's load turns nobody: the fight was just lost, and its lost settle may not have reached the server
            else if (window.loadIsRespawn !== true && !tideStands() && !isLocked(s)) {
                if (memberAway(s) || calmedHidden.has(s)) { awayTurns.add(s); turnWhenBack(); } else loadTurn(s);
            }
        }
    }
    /**
     * Saved hostility is back before this runtime seeds anything (game.js restoreHostility). An accused member the story
     * has hidden is calmed at game_loaded: hidden, nobody is hostile, and the turn waits like any other away one
     * (seedFightingAccusations, turnWhenBack). Only the case view's `fighting`; nobody else's hostility is touched.
     */
    const calmedHidden = new Set();
    function calmHiddenAccused() {
        if (!installed || kase.finale === true || !Array.isArray(kase.fighting)) return;
        const nm = window.npcManager;
        for (const s of kase.fighting) {
            if (typeof s !== 'string' || !suspects.includes(s) || !hostileNow(s) || koNow(s)) continue;
            if (nm?.isHiddenByMapping?.(s) !== true && nm?.getNPC?.(s)?.isVisible !== false) continue;
            try {
                window.npcBehaviorManager?.getBehavior?.(s)?.setHostile?.(false);
                if (hostileNow(s)) window.npcHostileSystem?.setNPCHostile?.(s, false);
                calmedHidden.add(s);
            } catch (e) { /* they stay as saved */ }
        }
    }
    /**
     * Away from the fight, as the engine shows it for anyone: hidden by a mapping or not visible (walked out, fled from
     * something loose; saved hidden from the moment a walk-out starts), walking out or in, talk closed by a scene (talk-closed.js), or standing in a room other than their own. No record
     * (room not loaded) is not away. Twin of apply-actions.js quest_reveal memberAway, plus the scene and the room.
     */
    function memberAway(s) {
        try { if (window.talkClosed?.talkClosedByScene?.() === true) return true; } catch (e) { /* not closed */ }
        const nm = window.npcManager;
        const npc = nm?.getNPC?.(s);
        if (nm?.isHiddenByMapping?.(s) === true || npc?.isVisible === false) return true;
        const bm = window.npcBehaviorManager;
        // A walk under way, out or in (npc-walk.js): turned mid-walk-in, the walker stops where it stands and never
        // sends npc_arrived, which a mission may need; the turn waits for the arrival instead
        try { if (bm?.isWalkingOut?.(s) === true || bm?.walks?.has?.(s) === true) return true; } catch (e) { /* not walking */ }
        const b = bm?.getBehavior?.(s);
        const sprite = b?.sprite || npc?._sprite || npc?.sprite;
        if (sprite && (sprite.visible === false || ('scene' in sprite && !sprite.scene))) return true;
        return !!(b?.homeRoomId && b?.roomId && b.homeRoomId !== b.roomId);
    }
    // The tide stands: the rite's named mark, or the meter full (riteTideFull, the server's deduction_tide_full?)
    const tideStands = () => riteTideFull(globals(), (window.gameScenario || scenario)?.doom?.max ?? null);
    // Reload turns put off while the member was away. Each stays open as an accusation whatever happens here: one who
    // never comes back stays calm with it open, as before the reload turn existed.
    const awayTurns = new Set();
    let turnWaiting = false;
    /** Back, but the player is in a chat or a minigame, or busy: turnWhenBack runs again once they are free. */
    function turnWhenFree() {
        if (turnWaiting) return;
        turnWaiting = true;
        idleWait().then((why) => { turnWaiting = false; if (why === 'idle') turnWhenBack(); });
    }
    function turnWhenBack() {
        for (const s of [...awayTurns]) {
            if (!installed || kase.finale === true || !openAccusations.has(s) || isLocked(s) || koNow(s) || hostileNow(s)
                || tideStands()) { awayTurns.delete(s); continue; }
            if (riteUp() || memberAway(s)) continue;
            if (busy()) { turnWhenFree(); continue; } // nobody starts hitting mid-chat
            awayTurns.delete(s);
            loadTurn(s);
        }
    }
    /**
     * The reload turn: hostile again, quietly. npc_attacked:<id> is not announced a second time, so no scene mapped to it
     * replays; its runtime listeners need nothing here (the walk-out promote is per session, and the first-punch
     * warning is marked shown below, as shotAccused does).
     */
    function loadTurn(s) {
        const kow = `${PREFIX.kow}${s}`;
        if (!truthy(kow)) writeState(kow, true);
        turnOnPlayer(s, { announce: false });
    }
    // ---- searching the body (accusation.searchBody): the search is the settle ---------------------------
    const searchBusy = new Set();
    /**
     * POST deduction/settle { search: true } for a knocked-out member, by a tap on the spot or for the player (`auto`:
     * left the room, or a reload elsewhere). "Searching <name>..." is the same for both roles; too_soon is retried.
     */
    async function searchBody(s, { auto = false } = {}) {
        if (!installed || !openAccusations.has(s) || searchBusy.has(s)) return { ok: false, error: 'busy' };
        searchBusy.add(s);
        try {
            if (!auto) toast(fillString(S.searching, { name: nameOf(s) }), { ms: 3000 });
            await koSyncConfirmed();
            for (let attempt = 0; attempt < 8 && installed; attempt++) {
                const out = await doSettle(s, { search: true, auto });
                if (out.ok) { settleDone(s); bodySearch?.remove(s); return out; }
                if (out.error !== 'too_soon' && out.error !== 'not_defeated' && out.error !== 'request') {
                    if (out.error !== 'busy') { settleDone(s); bodySearch?.remove(s); }
                    return out;
                }
                await sleep(1000);
            }
            return { ok: false, error: 'retry' }; // the spot stays; a later tap, leave or reload tries again
        } finally { searchBusy.delete(s); }
    }
    /** Quests cases: confirm, then POST /deduction/accuse. { started: true } only when the server answered ok. */
    async function startAccusation(s, ask) {
        if (fightAsking || fightPending.has(s)) return { started: false, reason: 'asking' };
        // Below, the case is frozen: say so before a confirm the server would only refuse
        if (kase.finale === true) { warn(S.fightRefused); return { started: false, reason: 'finale' }; }
        // Somebody whose favour was done and who then showed their side: nothing is left to accuse them of, and the
        // server refuses. Say so before the question. Both values are public once their speech has run
        if (readG(`pq_${s}_handed`) === true && readG(`pq_${s}_revealed`) === true) {
            warn(fillString(S.accuseKnown, { name: nameOf(s) }));
            return { started: false, reason: 'revealed' };
        }
        fightAsking = s;
        try {
            let yes = false;
            // The corner X is the way out (one-X rule): one named button, no Cancel
            // the errand is mentioned only when one was taken, not handed over and not already closed by an accusation; a mission's own accuseConfirm covers both
            const errand = readG(`pq_${s}_taken`) === true && readG(`pq_${s}_handed`) !== true && !everAccused.has(s);
            const own = (k) => typeof deduction.strings?.[k] === 'string' && deduction.strings[k].trim() !== ''; // as the strings table
            const question = errand || (own('accuseConfirm') && !own('accuseConfirmNoErrand')) ? S.accuseConfirm : S.accuseConfirmNoErrand;
            try { yes = await ask(fillString(question, { name: nameOf(s) }), S.accuseConfirmYes, S.fightConfirmNotYet, { closeX: true }); } catch (e) { yes = false; }
            if (yes !== true) return { started: false, reason: 'not yet' };
            if (hostileNow(s)) return { started: false, reason: 'hostile' };
            if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) { warn(S.fightRefused); return { started: false, reason: 'offline' }; }
            fightPending.add(s);
            // searchBody: a beaten member not yet searched is settled first, so their verdict is heard before the next accusation
            if (bodySearch) for (const other of [...openAccusations.keys()]) if (other !== s && koNow(other)) await searchBody(other, { auto: true });
            let answer = null;
            try { answer = await request('accuse', { suspect: s }); } catch (e) { answer = null; } finally { fightPending.delete(s); }
            if (answer && answer.ok === true) {
                lostUnsearched.delete(s);
                everAccused.add(s);
                openAccusations.set(s, Date.now());
                // An answer so late that the rite is already up: the accusation stands, but no fight starts behind it
                if (riteHandle && riteHandle.isOpen()) return { started: false, reason: 'rite' };
                // The accuse text has no strict warning, so a strict case keeps the toast
                const engineText = !own(question === S.accuseConfirm ? 'accuseConfirm' : 'accuseConfirmNoErrand');
                if (engineText && deduction.stakes?.rigidity !== 'strict') confirmedPunch.add(s);
                return { started: true };
            }
            warn(S.fightRefused);
            return { started: false, reason: 'refused' };
        } finally {
            fightAsking = null;
        }
    }
    const saidNoProof = new Set(); // members already told "no proof" (a repeat settle answers the same)
    /** Settle a fight at the server: { lost: true } when the player was beaten. Role-blind: the answer's effects play. */
    function doSettle(s, opts = {}) {
        if (!installed || !s) return Promise.resolve({ ok: false, error: 'busy' });
        return (async () => {
            const body = { suspect: s };
            if (opts.lost) body.lost = true;
            if (opts.search) body.search = true;
            if (opts.search && opts.auto) body.auto = true;
            const { answer, error } = await queued('settle', body);
            if (error || !answer) return { ok: false, error: error && isObj(error.body) && typeof error.body.reason === 'string' ? error.body.reason : 'request' };
            // searchBody: the answer is the first thing that differs by role. Only a beaten member's answer carries
            // facts (all of his cells, held or not). A cultist's cards come with the pockets line when the search was
            // made for the player; after a tap, an innocent's empty answer says there was nothing, and a cultist whose
            // cells the player already held says so.
            const found = opts.search && isObj(answer.facts) ? Object.keys(answer.facts).length : 0;
            if (found > 0 && opts.auto) toast(fillString(S.searchPockets, { name: nameOf(s) }), { ms: 5000 });
            if (opts.search && found === 0 && !opts.auto) toast(fillString(S.searchNothing, { name: nameOf(s) }), { ms: 5000 });
            const saidBefore = confirmsSaid;
            // its own source key (clue confirm), so a search after a favour from the same person is another source
            const fresh = grantFavourFacts(s, answer.facts, 'placeFight', 'deduction_search');
            if (found > 0 && fresh === 0 && !opts.auto && confirmsSaid === saidBefore) toast(fillString(S.searchKnown, { name: nameOf(s) }), { ms: 5000 });
            // Where the proof case's tide fall speaks: the server marks a member beaten without proof. Once each.
            if (answer.noProof === true && isObj(deduction.topicClues) && !saidNoProof.has(s)) {
                saidNoProof.add(s);
                const label = String(scenario?.doom?.label || '').trim().replace(/^the\s+/i, '');
                toast(fillString(S.stayedNoProof, { name: nameOf(s), threat: `the ${label || 'threat'}` }),
                    { ms: 6000, ...(label ? { title: label } : {}) });
            }
            // stakes.solvedTaskLost "verdict": the server closed the solved task on a wrong knockout; mirror it here
            for (const id of Array.isArray(answer.skippedTasks) ? answer.skippedTasks : []) {
                try { await window.objectivesManager?.skipTask?.(id); } catch (e) { console.warn('[deduction] skipTask failed', id, e); }
            }
            await whenFree();
            // A search the player tapped marks its effects (emit_event's searchTapped), so a member's line at the settle
            // plays only then: a leave, a reload or another accusation settles with no mark, as does the load replay.
            if (installed) await runEffects(answer.effects, opts.search && !opts.auto ? { searchTapped: true } : undefined);
            return { ok: true, settled: answer.settled === true, lost: answer.lost === true };
        })();
    }
    /** Go below: the server checks a finale trigger. Resolves { ok, trigger? } or { ok: false, error }. */
    let goingBelow = false;      // a go_below call is in flight: a pq_finale write inside it must not close the rite out from under it
    let afterRiteClose = null;   // the stamp's effects, to run once the rite screen has closed (the scene is resumed by then)
    function runGoBelowEffects(list) {
        if (!installed || !Array.isArray(list) || !list.length) return Promise.resolve();
        return runEffects(list); // runEffects runs every action with source 'deduction_server'
    }
    /**
     * The solved task the server settled at the stamp. A completion shows its notice only after the stamp's effects, so
     * it does not cover the finale's opening; applyServerCompletedTask is a no-op for a task already completed here, so
     * a repeat answer or a reload shows nothing twice. A skip mirrors as the settle answer's does.
     */
    async function mirrorGoBelowTasks(answer) {
        // Cells a go-below settle earned, under the member's name as a settle answer's are
        for (const [id, entry] of Object.entries(isObj(answer.facts) ? answer.facts : {})) {
            try { grantFavourFacts(entry?.deduction?.suspect, { [id]: entry }, 'placeFight', 'deduction_search'); } catch (e) { console.warn('[deduction] go below fact failed', id, e); }
        }
        const manager = window.objectivesManager;
        for (const id of Array.isArray(answer.skippedTasks) ? answer.skippedTasks : []) {
            try { await manager?.skipTask?.(id); } catch (e) { console.warn('[deduction] skipTask failed', id, e); }
        }
        for (const id of Array.isArray(answer.completedTasks) ? answer.completedTasks : []) {
            try { manager?.applyServerCompletedTask?.(id); } catch (e) { console.warn('[deduction] completed task failed', id, e); }
        }
    }
    function runGoBelowTail(list, answer) {
        return runGoBelowEffects(list).catch((e) => console.warn('[deduction] go below effects failed', e))
            .then(() => (installed ? mirrorGoBelowTasks(answer) : undefined));
    }
    /**
     * After the stamp the finale room and its figures differ, so a copy of an unloaded room cached before it is dropped.
     * A room already in window.rooms is kept on purpose: the finale room is locked until the stamp, so it cannot be loaded
     * yet, and dropping a live room's data would pull it from under its sprites. It would show the new payload on a reload.
     */
    function evictFinaleRoomCache() {
        try {
            const cache = window.roomDataCache;
            if (!cache || typeof cache.keys !== 'function') return;
            for (const id of [...cache.keys()]) if (!window.rooms || !window.rooms[id]) cache.delete(id);
        } catch (e) { /* the next room load asks the server */ }
    }
    function doGoBelow() {
        if (!installed) return Promise.resolve({ ok: false, error: 'busy' });
        goingBelow = true;
        return (async () => {
            try {
                const { answer, error } = await queued('go_below', {});
                if (error || !answer) return { ok: false, error: error && isObj(error.body) && typeof error.body.reason === 'string' ? error.body.reason : 'request' };
                if (answer.ok === true) {
                    kase.finale = true; // the rite is entered: a late openRite must not reopen it (S6c R2 m2)
                    // The server settled every downed member and closed the rest: no open accusation, spot or search is left
                    for (const s of [...openAccusations.keys()]) { settleDone(s); bodySearch?.remove(s); }
                    lostUnsearched.clear();
                    for (const s of bodySearch?.members?.() || []) bodySearch.remove(s);
                    if (Array.isArray(answer.credits)) kase.credits = clone(answer.credits);
                    evictFinaleRoomCache();
                    const list = Array.isArray(answer.effects) ? answer.effects : [];
                    const tasks = { skippedTasks: answer.skippedTasks, completedTasks: answer.completedTasks, facts: answer.facts };
                    if (riteHandle && typeof riteHandle.isOpen === 'function' && riteHandle.isOpen()) afterRiteClose = () => runGoBelowTail(list, tasks);
                    else setTimeout(() => { runGoBelowTail(list, tasks); }, 0);
                }
                return { ok: answer.ok === true, trigger: answer.trigger };
            } finally {
                goingBelow = false;
            }
        })();
    }
    /** The confirm, then the verdict. Resolves { started: true } only when the server recorded it. */
    async function startFight(s) {
        if (fightGate(s) === 'hold') return { started: false, reason: 'asking' };
        if (fightGate(s) !== 'confirm') return { started: false, reason: 'pass' };
        if (fightAsking || fightPending.has(s)) return { started: false, reason: 'asking' };
        const ask = window.gameConfirm;
        if (typeof ask !== 'function') { console.warn('[deduction] gameConfirm missing; no fight'); return { started: false, reason: 'no confirm' }; }
        // Personal quests (S5): the first punch is an accusation, not a verdict. The server holds it open until
        // the fight is settled; nothing here names a role and no verdict is posted.
        if (Array.isArray(kase.quests)) return startAccusation(s, ask);
        fightAsking = s;
        // The default text has no strict warning; a mission's own fightConfirm is used as written (R1-4)
        const engineText = !(isObj(deduction.strings) && deduction.strings.fightConfirm);
        const strictFight = deduction.stakes?.rigidity === 'strict' && engineText;
        try {
            let yes = false;
            try {
                yes = await ask(fillString(S.fightConfirm, { name: nameOf(s) }) + (strictFight ? S.firstPunchStrict : ''), S.fightConfirmFight, S.fightConfirmNotYet, { safeFirst: true });
            } catch (e) { yes = false; }
            if (yes !== true) return { started: false, reason: 'not yet' };
            // The suspect turned hostile while the confirm was up: the fight is on, nothing to record (R1-6)
            if (hostileNow(s)) return { started: false, reason: 'hostile' };
            const refusal = fightGate(s) === 'confirm' ? localRefusal(s, 'guilty', 'ko') : 'changed';
            const offline = typeof navigator !== 'undefined' && navigator && navigator.onLine === false;
            if (refusal || offline) { warn(S.fightRefused); return { started: false, reason: refusal || 'offline' }; }
            const earlyOpen = !decidable(s);
            // The debrief's "Named by starting a fight" mark goes down first so a reload cannot lose it;
            // it is cleared when the answer is not a recorded verdict (R1-5)
            const fightKey = `${PREFIX.fight}${s}`;
            writeState(fightKey, true);
            // The mark stays while the answer may still arrive; it goes only when no verdict is held (R2-2, R2-3)
            const dropMark = () => { if (!kase.verdicts?.[s]) writeState(fightKey, null); };
            fightPending.add(s);
            const job = enqueue(async () => {
                const answer = await request('verdict', { suspect: s, value: 'guilty', kind: 'ko', source: 'fight' });
                if (!(answer && answer.recorded)) dropMark();
                return applyVerdictAnswer(s, 'guilty', 'ko', answer, earlyOpen, 'fight');
            });
            const settled = () => { fightPending.delete(s); holdToasted.delete(s); };
            job.then(settled, settled);
            // No time limit on the server is no fight (R1-2); a late recorded answer still updates the case
            let timer = null;
            const limit = new Promise((resolve) => { timer = setTimeout(() => resolve({ recorded: false, limit: true }), verdictLimitMs); });
            const out = await Promise.race([job, limit]);
            clearTimeout(timer);
            if (out && out.limit) {
                // A late recorded answer makes the toast true: the fight starts then (hostile, npc_attacked, no damage)
                job.then((late) => {
                    if (late && late.recorded) lateFight(s, engineText);
                    else if (!(late && late.error && keepsEntry(late.error))) dropMark();
                }, () => {});
                // Not "refused": the answer may still arrive as recorded (EP1-R3-1)
                warn(S.fightSlow);
                return { started: false, reason: 'limit' };
            }
            if (out && out.recorded === true) {
                if (engineText) confirmedPunch.add(s);
                return { started: true, outcome: out.outcome };
            }
            if (!(out && out.error && keepsEntry(out.error))) dropMark();
            warn(S.fightRefused);
            return { started: false, reason: out?.reason || (out?.error ? 'no answer' : 'refused') };
        } finally {
            fightAsking = null;
        }
    }

    /**
     * The revolver (player-gun.js, T4 4.3-4.4). The server's shot route opens the accusations itself (target and the
     * named members that are suspects, before the finale), so nothing here posts accuse. The ids the room confirm names:
     * calm, standing, unsettled suspects while the case is open and before the finale. Reads no role.
     */
    function shotMembers(ids) {
        if (!installed || kase.closed || kase.finale === true) return [];
        const out = [];
        for (const s of Array.isArray(ids) ? ids : []) {
            if (typeof s !== 'string' || out.includes(s) || !suspects.includes(s)) continue;
            if (isLocked(s) || hostileNow(s) || koNow(s)) continue;
            out.push(s);
        }
        return out;
    }
    /**
     * POST deduction/shot { target, members, shotId, runId }. Resolves the answer of a 2xx; throws ApiClient's error
     * otherwise (the gun retries a network failure with the same shotId). request() applies the server writes and the
     * doom view; a repeat's answer carries no serverGlobals, so the rounds are written from its count. On ok, before
     * the finale, the accusations the server opened are mirrored: the target's is backdated as the server's is, the
     * others turn hostile as a late fight does, with the first-punch warning marked shown.
     */
    async function shot(body) {
        // shot.accuses "target": the server checks the player's room, so it gets the latest first; no sync, no shot
        const targetOnly = isObj(deduction.shot) && deduction.shot.accuses === 'target';
        if (targetOnly) {
            let synced = false;
            try { synced = (await (window.stateSync?.syncConfirmed?.({ attempts: 2 }) ?? true)) === true; } catch (e) { synced = false; }
            // an unrelated unsaved section keeps syncConfirmed false: the server holding this room is enough
            const room = window.currentPlayerRoom;
            const roomHeld = typeof room === 'string' && room !== '' && window.stateSync?.confirmed?.currentRoom === room;
            if (!synced && !roomHeld) return { ok: false, reason: 'sync' };
        }
        let answer;
        try { answer = await request('shot', body); } catch (e) {
            // A failed topic deal: refused before anything was spent, with the line a refused accusation gives
            if (serverCode(e) === 'not_dealt') { warn(S.fightRefused); return { ok: false, reason: 'not_dealt' }; }
            throw e;
        }
        if (!answer || answer.ok !== true) return answer;
        const g = isObj(deduction.shot) ? deduction.shot.roundsGlobal : null;
        if (typeof g === 'string' && g && !isObj(answer.serverGlobals) && Number.isInteger(answer.rounds)) {
            try { window.stateSync?.applyServerWrites?.({ serverGlobals: { [g]: answer.rounds } }); } catch (e) { /* the next sync carries it */ }
        }
        // members: false: a failed deal, and the server left the members in the line out, so nobody here turns them
        const members = targetOnly || answer.members === false ? [] : body && body.members;
        // Gun fault B: answered while the rite screen is drawn (not while it only waits to open). The round is the server's, but nothing
        // lands behind the screen: the answer is marked so the gun stays silent, and the accusations the server opened
        // are held. Going below drops them (the finale counts an open accusation only for a member knocked out); the X
        // and playing on mirrors them then, with the target turned hostile too, as he took no hit (releaseHeldShots).
        if (riteUp()) {
            if (kase.finale !== true && !kase.closed) holdShot(body && body.target, members);
            return { ...answer, dropped: 'rite' };
        }
        if (kase.finale !== true && !kase.closed) shotAccused(body && body.target, members);
        return answer;
    }
    const heldShots = []; // { target, members } of shots answered behind the rite screen, until it closes
    // Only while the screen is drawn (riteDrawn, set just before openRiteScreen): a shot during the wait for it to open
    // (an idle wait, a fight holding the tide, a question) lands as an ordinary shot
    const riteUp = () => riteDrawn || !!(riteHandle && typeof riteHandle.isOpen === 'function' && riteHandle.isOpen());
    function holdShot(target, members) {
        heldShots.push({ target, members: Array.isArray(members) ? [...members] : [] });
    }
    /** The rite screen is gone and the player plays on: each held shot's accusations are mirrored, once. */
    function releaseHeldShots() {
        if (!heldShots.length || riteUp()) return;
        const list = heldShots.splice(0);
        if (!installed || kase.finale === true || kase.closed || readG('pq_finale') === true) return; // went below: dropped
        for (const { target, members } of list) {
            shotAccused(target, members);
            if (typeof target !== 'string' || !openAccusations.has(target)) continue;
            turnOnPlayer(target);
        }
    }
    /** A calm, standing accused turns hostile as a punched one does (the held shot's target; the reload seed, unannounced). */
    function turnOnPlayer(s, { announce = true } = {}) {
        try {
            if (!hostileNow(s) && !koNow(s)) {
                window.npcHostileSystem?.setNPCHostile?.(s, true);
                if (announce) window.eventDispatcher?.emit?.(`npc_attacked:${s}`, { npcId: s, wasFriendly: true });
            }
        } catch (e) { /* the accusation stands either way */ }
    }
    function shotAccused(target, members) {
        const named = [target, ...(Array.isArray(members) ? members : [])];
        const done = new Set();
        for (const s of named) {
            if (typeof s !== 'string' || done.has(s) || !suspects.includes(s) || isLocked(s)) continue;
            done.add(s);
            const kow = `${PREFIX.kow}${s}`;
            if (!truthy(kow)) writeState(kow, true); // the warning is for a punch that starts a fight
            lostUnsearched.delete(s);
            if (s === target) { openAccusations.set(s, Date.now() - MIN_FIGHT_MS); continue; } // the server backdated it
            if (!openAccusations.has(s)) openAccusations.set(s, Date.now());
            try {
                if (!hostileNow(s) && !koNow(s)) {
                    window.npcHostileSystem?.setNPCHostile?.(s, true);
                    window.eventDispatcher?.emit?.(`npc_attacked:${s}`, { npcId: s, wasFriendly: true });
                }
            } catch (e) { /* the accusation stands either way */ }
        }
    }

    // Tampering
    const isHeld = (f) => globals()[intelGlobal(f)] === true;
    const isFaded = (f) => truthy(`${PREFIX.faded}${f}`) || truthy(`${FADED}${f}`);
    const fadePairs = (f) => [[`${FADED}${f}`, true, { openChat: true }], [`${PREFIX.faded}${f}`, true]];
    function slotLabel(slot) {
        const y = (Array.isArray(deduction.slots) ? deduction.slots : []).find((x) => x && x.id === slot);
        return (y && y.label) || slot;
    }
    function tamperDefault(f) {
        const cell = D.cellsOf(deduction, intelFacts()).find((c) => c.fact === f);
        if (!cell) return null;
        return fillString(S.tamperDefault, { name: nameOf(cell.suspect), 'slot label': slotLabel(cell.slot) });
    }
    /** Fade the first fact of the list neither held nor faded; both fade globals in one delta. */
    function tamper(factIds, { text = null, emptyText = null } = {}) {
        if (!installed) return null;
        const ids = (Array.isArray(factIds) ? factIds : []).filter((x) => typeof x === 'string' && x).map(bareId);
        for (const f of ids) {
            const key = `${PREFIX.saved}${f}`;
            if (isHeld(f) && !truthy(key)) writeState(key, true);
        }
        const f = ids.find((x) => !isHeld(x) && !isFaded(x));
        if (!f) {
            console.log('[deduction] tamper: nothing left to fade', ids);
            if (!kase.closed && emptyText) toast(emptyText, { type: 'warning' });
            return null;
        }
        writeTogether(fadePairs(f));
        tamperedHere.add(f);
        // After close the fade is recorded for the debrief and nothing else shows
        if (!kase.closed) {
            const line = text || deduction.tamperText || tamperDefault(f);
            if (line) toast(line, { type: 'warning' }); else console.warn('[deduction] tamper: no cell for', f);
        }
        return f;
    }
    /** Install: either fade global true makes both true (a flush lost between the two). */
    function repairFades() {
        const ids = new Set();
        for (const k of Object.keys(globals())) {
            if (k.startsWith(PREFIX.faded) && truthy(k)) ids.add(k.slice(PREFIX.faded.length));
            else if (k.startsWith(FADED) && truthy(k)) ids.add(k.slice(FADED.length));
        }
        const pairs = [];
        for (const f of ids) for (const p of fadePairs(f)) if (!truthy(p[0])) pairs.push(p);
        if (pairs.length) writeTogether(pairs);
    }

    // Favours
    const favourOf = (s) => (isObj(deduction.favours) && isObj(deduction.favours[s]) ? deduction.favours[s] : null);
    const favourDone = (s) => Array.isArray(kase.favours) && kase.favours.includes(s);
    const favourRunning = new Set();
    const freeWaiters = [];
    /** Resolves once no minigame but a chat is open (checked again on each `minigame_ended`). */
    const whenFree = () => (minigameBlocks() ? new Promise((resolve) => freeWaiters.push(resolve)) : Promise.resolve());
    /**
     * `from` names the toast's source string: the favour unless the caller says otherwise (a settled fight). A
     * `{ place }` object names the place literally (a break-in's authored object name). `source` tags each grant.
     */
    function grantFavourFacts(s, facts, from = 'placeFavour', source = 'deduction_favour', shown = false) {
        const map = isObj(facts) ? facts : {};
        const live = window.gameScenario?.social || social;
        live.intelFacts = live.intelFacts || {};
        if (live !== social) social.intelFacts = live.intelFacts;
        let n = 0;
        let uncovered = 0;
        for (const [raw, entry] of Object.entries(map)) {
            const id = bareId(raw);
            if (isObj(entry) && !Object.prototype.hasOwnProperty.call(live.intelFacts, id)) live.intelFacts[id] = clone(entry);
            else if (adoptFindOrigin(id, live.intelFacts[id], entry) && pencilledBefore(id)) confirmsSaid += 1; // announced below
            const r = grantIntelFact(id, { scenario: window.gameScenario || scenario, source, npcId: s, via: `${source}:${s}` });
            if (r && r.granted) { n += 1; if (!cluePopupCovers(id)) uncovered += 1; }
        }
        scheduleStanding(true);
        // A case with the clue popup shows each clue as a card: no second batch toast for facts the cards cover
        const where = isObj(from) ? (typeof from.place === 'string' ? from.place : '') : fillString(S[from], { name: nameOf(s) });
        if (!shown && n > 0 && uncovered > 0) toast(grantNotice(S, uncovered, where), { ms: 4000 });
        return n;
    }
    /**
     * Clues by topic, readers: the facts a served log read earned on the server ({ id: entry } with origin), with one
     * batch toast naming the reader's place (scenario text). Already-held facts are skipped, but the server's origin
     * record replaces the page's: a location told first and then picked in a log reads as found there (F6). Returns how
     * many were new.
     */
    function grantReadFacts(facts, place) {
        if (!installed) return 0;
        const map = isObj(facts) ? facts : {};
        const live = window.gameScenario?.social || social;
        live.intelFacts = live.intelFacts || {};
        if (live !== social) social.intelFacts = live.intelFacts;
        let n = 0;
        let uncovered = 0;
        for (const [raw, entry] of Object.entries(map)) {
            const id = bareId(raw);
            if (isObj(entry) && !Object.prototype.hasOwnProperty.call(live.intelFacts, id)) live.intelFacts[id] = clone(entry);
            else if (isObj(entry) && isObj(entry.origin) && isObj(live.intelFacts[id])) live.intelFacts[id].origin = clone(entry.origin);
            const r = grantIntelFact(id, { scenario: window.gameScenario || scenario, source: 'deduction_read', via: `read:${typeof place === 'string' ? place : ''}` });
            if (r && r.granted) { n += 1; if (!cluePopupCovers(id)) uncovered += 1; }
        }
        scheduleStanding(true);
        if (n > 0 && uncovered > 0) toast(grantNotice(S, uncovered, typeof place === 'string' ? place : ''), { ms: 4000 });
        return n;
    }
    /** One deduction/favour; the facts with one batch toast, then the effects (the server puts remove_item first). */
    function doFavour(s) {
        // by kind, never by case type: an entry without `kind` is the old evidence-case errand
        if (favourOf(s)?.kind === 'favour' || (!favourOf(s) && Array.isArray(kase.quests))) return doSmallFavour(s);
        if (!installed || !favourOf(s) || favourDone(s) || favourRunning.has(s)) return Promise.resolve({ ok: false, reason: 'not offered' });
        favourRunning.add(s);
        return (async () => {
            try {
                const { answer, error } = await queued('favour', { suspect: s });
                if (error || !answer) { warn(S.reachFailed); return { ok: false, reason: 'request' }; }
                const granted = grantFavourFacts(s, answer.facts);
                await whenFree();
                if (installed) await runEffects(answer.effects);
                return { ok: true, granted };
            } finally {
                favourRunning.delete(s);
            }
        })();
    }
    // ---- favours and influence in a quests case (quests contract sections 3 to 5) ---------------------
    const smallFavours = new Map(); // suspect -> the running request
    /**
     * A quests case's favour: POST deduction/favour. Resolves { ok, granted? } or { ok: false, error } (the server's
     * 'no favour', 'not asked', 'steps', 'item not held', 'accused', 'finale', 'case closed', or 'request'). A favour
     * already done resolves ok and sends nothing.
     */
    function doSmallFavour(s) {
        if (!installed || !s) return Promise.resolve({ ok: false, error: 'busy' });
        if (!favourOf(s)) return Promise.resolve({ ok: false, error: 'no favour' });
        if (favourDone(s)) return Promise.resolve({ ok: true, granted: 0 });
        if (smallFavours.has(s)) return smallFavours.get(s);
        const run = (async () => {
            try {
                const { answer, error } = await queued('favour', { suspect: s });
                if (error || !answer) return { ok: false, error: refusalCode(error) };
                const granted = grantFavourFacts(s, answer.facts);
                await whenFree();
                if (installed) await runEffects(answer.effects);
                return { ok: true, granted };
            } finally {
                smallFavours.delete(s);
            }
        })();
        smallFavours.set(s, run); // run awaits first, so its finally cannot run before this
        return run;
    }
    /**
     * POST deduction/favour_ask { suspect } (the #favour_ask tag): they say what they want. Resolves { ok: true } or
     * { ok: false, reason } ('closed', 'out_of_reach', 'talk_closed', or 'request' when the call failed).
     */
    async function favourAsk(s) {
        if (!installed || typeof s !== 'string' || !s) return { ok: false, reason: 'request' };
        const { answer, error } = await queued('favour_ask', { suspect: s });
        if (error || !isObj(answer)) return { ok: false, reason: 'request' };
        if (answer.asked !== true) return { ok: false, reason: typeof answer.reason === 'string' ? answer.reason : 'request' };
        mergeHeard(answer.heard);
        return { ok: true };
    }
    /**
     * POST deduction/moment { id } (the #moment tag). Best effort: a failure says nothing to the player. Resolves
     * { ok: true, counted } or { ok: false }.
     */
    async function moment(id) {
        if (!installed || typeof id !== 'string' || !id) return { ok: false };
        const { answer, error } = await queued('moment', { id });
        if (error || !isObj(answer)) return { ok: false };
        return { ok: true, counted: answer.counted === true };
    }

    // The influence numbers. The server owns them: inf_<s> carries each value, and view.topicClues.influence is kept
    // up to date here for the screens.
    let holdInfluence = false; // true while request() applies an answer
    function influenceLive() {
        const tc = topicCluesLive();
        return tc && isObj(tc.influence) && isObj(tc.influence.people) ? tc.influence : null;
    }
    const lastInfluence = new Map(); // suspect -> the value last announced (or loaded)
    /**
     * A new value for one person; clue_influence_changed when it differs in play (`quiet`: a load catch-up). `why` is
     * the newest ledger id from the server's block, or null when the number arrived without one.
     */
    function noteInfluence(s, to, { quiet = false, why = null } = {}) {
        const person = influenceLive()?.people[s];
        if (!isObj(person) || !Number.isInteger(to)) return;
        const from = lastInfluence.get(s);
        lastInfluence.set(s, to);
        person.have = to;
        if (quiet || !Number.isInteger(from) || from === to) return;
        try { (window.eventDispatcher || events)?.emit('clue_influence_changed', { suspect: s, from, to, delta: to - from, why }); } catch (e) {
            console.warn('[deduction] a clue_influence_changed listener threw:', e?.message || e);
        }
    }
    /**
     * After an answer: numbers, `raised` and `last` come from its case.influence. Without one, the speaker's number
     * from an ask, else the server-written inf_<s>. The view is whole before any event goes out.
     */
    function refreshInfluence(answer) {
        const live = influenceLive();
        if (!live) return;
        const block = isObj(answer?.case?.influence?.people) ? answer.case.influence : null;
        if (isObj(block?.cost)) live.cost = clone(block.cost);
        if (block && block.favour !== undefined) live.favour = block.favour;
        const spoke = isObj(answer?.influence) ? answer.influence : null;
        const changes = [];
        for (const [s, person] of Object.entries(live.people)) {
            if (!isObj(person)) continue;
            const theirs = block && isObj(block.people[s]) ? block.people[s] : null;
            if (isObj(theirs?.raised)) person.raised = clone(theirs.raised);
            if (theirs && theirs.last !== undefined) person.last = theirs.last;
            if (favourDone(s) && isObj(person.raised)) person.raised.favour = 'done';
            const to = theirs ? theirs.have : spoke?.speaker === s ? spoke.have : readG(`inf_${s}`);
            if (!Number.isInteger(to)) continue;
            person.have = to;
            changes.push([s, to, typeof theirs?.last === 'string' ? theirs.last : null]);
        }
        for (const [s, to, why] of changes) noteInfluence(s, to, { why });
    }
    /**
     * The block from a state sync's answer (StateSync#applyServerWrites, after inf_* is written and before it is
     * announced). A person whose number differs from inf_<s> is from an older answer that landed late: left alone.
     */
    function applyInfluenceView(block) {
        const live = influenceLive();
        if (!installed || !live || !isObj(block?.people)) return;
        const changes = [];
        for (const [s, person] of Object.entries(live.people)) {
            const theirs = Object.prototype.hasOwnProperty.call(block.people, s) ? block.people[s] : null;
            if (!isObj(person) || !isObj(theirs) || !Number.isInteger(theirs.have)) continue;
            const held = readG(`inf_${s}`);
            if (Number.isInteger(held) && held !== theirs.have) continue;
            if (isObj(theirs.raised)) person.raised = clone(theirs.raised);
            if (theirs.last !== undefined) person.last = theirs.last;
            person.have = theirs.have; // every number and mark is in before any event goes out
            changes.push([s, theirs.have, typeof theirs.last === 'string' ? theirs.last : null]);
        }
        for (const [s, to, why] of changes) noteInfluence(s, to, { why });
    }
    /** { have, costSelf, costOther, raised } for one suspect, or null without influence. */
    function influenceOf(s) {
        const live = influenceLive();
        const person = live && Object.prototype.hasOwnProperty.call(live.people, s) ? live.people[s] : null;
        if (!isObj(person)) return null;
        const raised = { ...(isObj(person.raised) ? person.raised : {}) };
        if (favourDone(s)) raised.favour = 'done';
        return { have: person.have, costSelf: live.cost?.self, costOther: live.cost?.other, raised };
    }

    /**
     * Clues by topic: POST deduction/ask (ENGINE_PLAN_B.md 3.2). The server answers from its stored deal and replays
     * a stored answer for ever. The reply's `heard` entries are merged by `n` into the case view; on an answer the
     * key goes into the view's `asked` list and the speaker's `askCount` follows it, so a spent cap greys the choice
     * at once. Resolves { ok, line, repeat? } or { ok: false, reason } (a server reason such as 'cap_reached', or
     * 'request' when the call failed); never throws.
     */
    async function ask({ speaker, about, topic, channel } = {}) {
        if (!installed) return { ok: false, reason: 'request' };
        const { answer, error } = await queued('ask', { speaker, about, topic, channel });
        if (error || !isObj(answer)) return { ok: false, reason: failedReason(error) };
        if (answer.asked !== true) {
            // a stale menu offered a topic the player has for certain: drop it, whatever view it came from
            if (answer.reason === 'known') kase.known = [...new Set([...(kase.known || []), `${about}/${topic}`])];
            const short = answer.reason === 'influence' ? { need: answer.need, have: answer.have } : {};
            return { ok: false, reason: typeof answer.reason === 'string' ? answer.reason : 'request', ...short };
        }
        mergeHeard(answer.heard);
        noteAsked(`${speaker}/${about}/${topic}`);
        return { ok: true, line: typeof answer.line === 'string' ? answer.line : '', ...(answer.repeat === true ? { repeat: true } : {}) };
    }
    /**
     * Clues by topic: POST deduction/breakin (ENGINE_PLAN_B.md 3.3), the contract breakin-picker.js calls. The server
     * picks the lowest unheld cell of the topic, earns it and charges the cost once; a second call for the suspect
     * replays the stored cell. On a find the live view's breakIns[s].used is set and the facts are granted with one
     * toast naming the object. Resolves { ok: true, facts, repeat? } or { ok: false, reason } (the server's 'closed',
     * 'not_open' or 'nothing_new', 'busy' while one runs, 'request' when the call failed); never throws.
     */
    const breakInRunning = new Set();
    /** What a break-in turned up, one { text, icon } per fact with a named clue. */
    function findItems(s, facts) {
        return Object.values(facts).map((entry) => {
            const c = isObj(deduction.clues) ? deduction.clues[entry?.deduction?.clue] : null;
            if (!isObj(c) || typeof c.label !== 'string' || !c.label) return null;
            const icon = typeof c.icon === 'string' && /^[a-z0-9-]+(\/none)?$/.test(c.icon) ? c.icon.split('/')[0] : null;
            const text = fillString(S.breakinFoundLine, { name: nameOf(s), clue: c.label });
            return { text, icon: icon ? `/break_escape/assets/icons/deduction/${icon}.png` : null };
        }).filter(Boolean);
    }
    /** `show(heading, items)` puts the find in the window that asked; true only when it drew it, and then no toast. */
    async function breakIn(s, topic, { show } = {}) {
        if (!installed) return { ok: false, reason: 'request' };
        if (breakInRunning.has(s)) return { ok: false, reason: 'busy' };
        breakInRunning.add(s);
        try {
            const { answer, error } = await queued('breakin', { suspect: s, topic });
            if (error || !isObj(answer)) return { ok: false, reason: failedReason(error) };
            if (answer.found !== true) return { ok: false, reason: typeof answer.reason === 'string' ? answer.reason : 'request' };
            const tc = topicCluesLive();
            const entry = tc && isObj(tc.breakIns) && isObj(tc.breakIns[s]) ? tc.breakIns[s] : null;
            if (entry) entry.used = true;
            const facts = isObj(answer.facts) ? answer.facts : {};
            let shown = false;
            const items = typeof show === 'function' ? findItems(s, facts) : [];
            try { shown = items.length > 0 && show(S.breakinFound, items) === true; } catch (e) { shown = false; }
            grantFavourFacts(s, facts, { place: entry && typeof entry.name === 'string' ? entry.name : '' }, 'deduction_breakin', shown);
            return { ok: true, facts, ...(answer.repeat === true ? { repeat: true } : {}) };
        } finally {
            breakInRunning.delete(s);
        }
    }
    /**
     * The staff desk's one guest record (H7b R1, CONTRACT_PICK.md): POST deduction/records_pick
     * { pc, suspect, topic }. The facts are granted as a break-in's are; a clue the player had only been told
     * takes the server's "found there" origin. Resolves { ok: true, line, items, repeat? } or
     * { ok: false, reason, line? } (the server's reason, 'busy' while one is out, 'request' or 'not_dealt'
     * when the call failed); never throws. `items` is one { text, icon } per clue, for the asking window.
     */
    let recordsRunning = false;
    async function recordsPick({ pc, suspect, topic, place } = {}) {
        if (!installed) return { ok: false, reason: 'request' };
        if (recordsRunning) return { ok: false, reason: 'busy' };
        recordsRunning = true;
        try {
            const { answer, error } = await queued('records_pick', { pc, suspect, topic });
            if (error || !isObj(answer)) return { ok: false, reason: failedReason(error) };
            const line = typeof answer.line === 'string' ? answer.line : '';
            if (answer.found !== true) return { ok: false, reason: typeof answer.reason === 'string' ? answer.reason : 'request', line };
            const facts = isObj(answer.facts) ? answer.facts : {};
            const live = window.gameScenario?.social || social;
            const items = [];
            for (const [raw, entry] of Object.entries(facts)) {
                const id = bareId(raw);
                // a repeat names the stored cell, whoever this call asked about
                const who = entry?.deduction?.suspect || suspect;
                if (isObj(entry?.origin) && isObj(live.intelFacts?.[id])) live.intelFacts[id].origin = clone(entry.origin);
                items.push(...findItems(who, { [id]: entry }));
                grantFavourFacts(who, { [id]: entry }, { place: typeof place === 'string' ? place : '' }, 'deduction_records');
            }
            return { ok: true, line, items, ...(answer.repeat === true ? { repeat: true } : {}) };
        } finally {
            recordsRunning = false;
        }
    }
    /**
     * A location log that opens one name (RULES_V63_SPEC.md section 1): POST deduction/log_pick { reader, suspect } plus
     * the route the log was reached by. The server records the one pick per log source, earns that person's cell and
     * replays a stored pick for ever. The reply's case goes through request() like every route, and the facts are
     * granted here (casebook, Quests page and Ask choices follow the grant), named after `place`. Resolves
     * { ok: true, log, repeat? } (log: the new log_rows answer) or { ok: false, reason } (the server's 'known',
     * 'closed', 'not_served', 'nothing_new', 'busy' while one runs, 'request' when the call failed, so nothing was
     * used up); never throws.
     */
    let logPickRunning = false;
    async function logPick({ reader, suspect, route, place } = {}) {
        if (!installed) return { ok: false, reason: 'request' };
        if (logPickRunning) return { ok: false, reason: 'busy' };
        logPickRunning = true;
        try {
            const body = { reader, suspect };
            if (isObj(route)) {
                if (route.foothold !== undefined && route.foothold !== null && route.foothold !== '') body.foothold = route.foothold;
                else if (typeof route.from === 'string' && route.from) body.from = route.from;
                else if (route.relay === true) body.relay = 1;
            }
            const { answer, error } = await queued('log_pick', body);
            if (error || !isObj(answer)) return { ok: false, reason: failedReason(error) };
            if (answer.found !== true) return { ok: false, reason: typeof answer.reason === 'string' ? answer.reason : 'request' };
            if (isObj(answer.facts)) grantReadFacts(answer.facts, typeof place === 'string' ? place : '');
            return { ok: true, log: isObj(answer.log) ? answer.log : null, ...(answer.repeat === true ? { repeat: true } : {}) };
        } finally {
            logPickRunning = false;
        }
    }
    function mergeHeard(list) {
        if (!Array.isArray(list)) return;
        const heard = Array.isArray(kase.heard) ? kase.heard : [];
        for (const e of list) {
            if (!isObj(e) || !Number.isInteger(e.n)) continue;
            const i = heard.findIndex((h) => isObj(h) && h.n === e.n);
            if (i >= 0) heard[i] = clone(e); else heard.push(clone(e));
        }
        heard.sort((a, b) => (a?.n || 0) - (b?.n || 0));
        kase.heard = heard;
        scheduleStanding(true);
    }
    /** The live view's asked list and counts, as the server's next view will have them. */
    function noteAsked(key) {
        const tc = topicCluesLive();
        if (!tc) return;
        const asked = Array.isArray(tc.asked) ? tc.asked : (tc.asked = []);
        if (asked.includes(key)) return;
        asked.push(key);
        if (Number.isFinite(Number(tc.askCap))) {
            const counts = isObj(tc.askCount) ? tc.askCount : (tc.askCount = {});
            const s = key.split('/', 1)[0];
            counts[s] = asked.filter((k) => k.startsWith(`${s}/`)).length;
        }
    }
    function topicCluesLive() {
        const live = window.gameScenario?.social?.deduction?.topicClues;
        if (isObj(live)) return live;
        return isObj(deduction.topicClues) ? deduction.topicClues : null;
    }
    /**
     * One deduction/quest (personal quests, S4). Same shape as doFavour but keyed by the quest map: the
     * server checks the steps, earns the cells and, for the guilty only, answers with the reveal effects.
     * Resolves { ok, error? }; an `error` string is the server's refusal ('steps', 'item not held', 'cap', ...).
     */
    const questRunning = new Map(); // suspect -> { run, owner (the newest chat's close signal), yes (request sent) }
    /**
     * True when the browser knows the server will refuse the hand-over: already handed, the item not held, or a step
     * open. A cached tick that is not yet met is asked again, since a stale one would skip the warning on a hand-over
     * the server takes; an answer that fails counts as not known. The server stays the judge.
     */
    async function knownRefusal(s, q) {
        if (readG(`pq_${s}_handed`) === true) return true;
        const items = window.inventory?.items;
        // a relic quest's item is the server's pick among the copies, so only the server can say it is not held
        if (q.relic !== true && typeof q.item === 'string' && q.item && Array.isArray(items) && !heldItemIds(items).includes(q.item)) return true;
        const met = (steps) => Array.isArray(steps) && steps.every((t) => t === true);
        if (met(questStepsCache?.[s])) return false;
        const { answer } = await queued('quest_steps', {});
        const steps = answer?.steps?.[s];
        return Array.isArray(steps) && !met(steps);
    }
    /** The relic the suspect asked for, by name, from their request in the case view; '' before the request. */
    function requestedRelic(s) {
        const heard = Array.isArray(kase.heard) ? kase.heard : [];
        const e = heard.find((h) => isObj(h) && h.how === 'request' && h.from === s);
        return e && typeof e.item === 'string' ? e.item : '';
    }
    /**
     * The hand-over popup for this quest, or null when none is shown: no questConfirm setting (or no gameConfirm), a
     * quest with no item (a staff errand handed in by word, so there is nothing to keep), or a relic not yet asked for
     * (the server answers "not asked"). A relic quest names the relic the suspect asked for.
     */
    function questPrompt(s) {
        const q = isObj(deduction.quests) && isObj(deduction.quests[s]) ? deduction.quests[s] : {};
        let item = '';
        // 'it' when the page has not heard the request (another tab, a lost merge): the warning still comes first
        if (q.relic === true) item = requestedRelic(s) || 'it';
        else if (typeof q.item === 'string' && q.item) item = heldItemName(window.inventory?.items, q.item) || 'it';
        if (!item) return null;
        const give = typeof q.handOver === 'string' ? q.handOver : '';
        const prompt = questConfirmPrompt(deduction.questConfirm, { item, name: nameOf(s), give, named: !!topicCluesLive() });
        return prompt && typeof window.gameConfirm === 'function' ? { q, prompt } : null;
    }
    /** The popup itself: true when the player chose to hand it over. */
    async function askHandOver(prompt, signal = null) {
        if (!installed) return false;
        const a = await window.gameConfirm(prompt.message, prompt.confirm, prompt.cancel, { safeFirst: true, dismissable: true, armMs: 500, ...(signal ? { signal } : {}) });
        // null: the chat closed under the popup, which is no answer at all (not "keep it")
        return a === null ? null : a === true;
    }
    /** A refusal's code from a failed request: the server's own word, else 'request' (with the reach warning). */
    function refusalCode(error, { quiet = false } = {}) {
        const code = error && isObj(error.body) && typeof error.body.error === 'string' ? error.body.error : 'request';
        if (quiet) return code;
        if (code === 'request') warn(S.reachFailed);
        if (code === 'not_dealt') warn(S.caseNotReady);
        return code;
    }
    /**
     * options.signal: the asking chat's close signal. The newest caller owns the run (a reopened chat takes over the
     * same run), so closed() reads the latest chat's signal. Closed before the yes: the popup shuts (or never opens),
     * nothing is sent and the run resolves { ok: false, error: 'closed' }; the quest tag then writes no refusal and
     * the chat goes back to the rest before the hand-in choice. After the yes (entry.yes) the request always goes on;
     * an answer that lands with no chat open for this suspect says so in one toast (the thanks come at the next talk).
     */
    function doQuest(s, { signal = null } = {}) {
        if (!installed || !s) return Promise.resolve({ ok: false, error: 'busy' });
        // a second tag while the first (its popup included) is still running gets the first one's result
        const running = questRunning.get(s);
        if (running) {
            if (signal) running.owner = signal;
            return running.run;
        }
        const entry = { run: null, owner: signal, yes: false };
        const closed = () => entry.owner?.aborted === true;
        const CLOSED = { ok: false, error: 'closed' };
        const away = () => closed() && window.currentConversationNPCId !== s;
        const run = (async () => {
            try {
                const fresh = readG(`pq_${s}_handed`) !== true;
                // roleSets.rules.questConfirm (B2): one popup before every hand-over, the same words for every suspect.
                // Keep it (the safe button, X, Escape or a tap outside) sends nothing; the quest tag then writes
                // pq_<s>_refused = "kept". questRunning already holds, so a double tap asks once and sends once.
                const ask = questPrompt(s);
                if (ask && topicCluesLive()) {
                    // Clues by topic: show the thing first (POST quest { show: true }), a check only, so a refusal
                    // comes back before the popup. The errand's clue comes with the hand-in, never with the show
                    // (LIVEFIX8 G): "Keep it for now" gives and costs nothing, so any facts a show sends are ignored.
                    const shown = await queued('quest', { suspect: s, show: true });
                    const replay = !shown.error && !!shown.answer && shown.answer.shown !== true; // already handed
                    if (closed() && !replay) return CLOSED; // a failed show after the close says nothing either
                    if (shown.error || !shown.answer) return { ok: false, error: refusalCode(shown.error) };
                    if (shown.answer.shown !== true) return await finishQuest(s, shown.answer); // already handed: the replay
                    if (closed()) return CLOSED;
                    const yes = await askHandOver(ask.prompt, entry.owner);
                    if (yes === null || closed()) return CLOSED;
                    if (!yes) return { ok: false, error: 'kept' };
                } else if (ask && !(await knownRefusal(s, ask.q))) {
                    // no warning before a known refusal: send, and the refusal path answers
                    if (closed()) return CLOSED;
                    const yes = await askHandOver(ask.prompt, entry.owner);
                    if (yes === null || closed()) return CLOSED;
                    if (!yes) return { ok: false, error: 'kept' };
                }
                if (!installed) return { ok: false, error: 'busy' };
                if (closed()) return CLOSED; // no popup on this path, and the chat went before the send
                entry.yes = true;
                const { answer, error } = await queued('quest', { suspect: s });
                if (error || !answer) {
                    const quiet = away();
                    const code = refusalCode(error, { quiet });
                    if (quiet) warn(fillString(QUEST_AWAY_STRINGS.failed, { name: nameOf(s) }));
                    return { ok: false, error: code };
                }
                const out = await finishQuest(s, answer, fresh);
                // the gift's own toast names the item; this says only that it landed and where the thanks are
                if (away()) toast(fillString(QUEST_AWAY_STRINGS.landed, { name: nameOf(s) }));
                return out;
            } finally {
                questRunning.delete(s);
            }
        })();
        // every path through run awaits first, so its finally cannot run before this set
        entry.run = run;
        questRunning.set(s, entry);
        return run;
    }
    /** True once this suspect's hand-in request has gone (the yes given, or no popup): its answer may still be on the way. */
    const questHandInSent = (s) => questRunning.get(s)?.yes === true;
    /** A hand-in's answer: its facts granted, then its effects (reward or reveal) once the chat is free. */
    async function finishQuest(s, answer, fresh = false) {
        const granted = grantFavourFacts(s, answer.facts);
        // a topicClues errand handed in just now whose clue was already held says so (a replay says nothing)
        if (fresh && !granted && topicCluesLive()) {
            const names = Object.entries(isObj(answer.facts) ? answer.facts : {})
                .map(([id, e]) => (e && e.label) || social.intelFacts?.[bareId(id)]?.label || deduction.clues?.[e?.deduction?.clue]?.label)
                .filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().replace(/\.$/, ''));
            if (names.length) toast(fillString(S.errandKnew, { clue: names.join(', ') }), { ms: 4000 });
        }
        await whenFree();
        if (installed) await runEffects(answer.effects);
        return { ok: true, granted };
    }
    /**
     * Relic quests: POST deduction/quest_ask { suspect } (the #quest_ask tag). The suspect names the relic they want; the
     * server stores the request, writes pq_<s>_wants (through request()'s applyServerWrites) and replays it for ever.
     * The reply's heard entry is merged into the case view by `n`. Resolves { ok: true, repeat? } or { ok: false, reason }
     * (the server's 'closed', 'out_of_reach' or 'talk_closed', or 'request' when the call failed); never throws.
     */
    async function questAsk(s) {
        if (!installed || typeof s !== 'string' || !s) return { ok: false, reason: 'request' };
        const { answer, error } = await queued('quest_ask', { suspect: s });
        if (error || !isObj(answer)) return { ok: false, reason: 'request' };
        if (answer.asked !== true) return { ok: false, reason: typeof answer.reason === 'string' ? answer.reason : 'request' };
        mergeHeard(answer.heard);
        return { ok: true, ...(answer.repeat === true ? { repeat: true } : {}) };
    }
    /**
     * Report in (PQ S7a): the player's opt-in call. The server answers { ok: true } in every deal and writes
     * pq_all_revealed only when every cultist is already public; nothing here reads a role. On a failed call the client
     * global pq_report_failed is set (and cleared again on the next try) for the ink to read.
     */
    let reporting = null;
    function reportIn() {
        if (!installed) return Promise.resolve({ ok: false, error: 'busy' });
        if (reporting) return reporting;
        writeState('pq_report_failed', false);
        reporting = (async () => {
            try {
                const { answer, error } = await queued('report_in', {});
                if (error || !answer || answer.ok !== true) {
                    writeState('pq_report_failed', true);
                    return { ok: false, error: 'request' };
                }
                return { ok: true };
            } finally {
                reporting = null;
            }
        })();
        return reporting;
    }
    /** Re-removal: a pickup of a done favour's item (a restore after a lost flush, or a later pickup). */
    function onPickup(data) {
        const itemId = data && data.itemId;
        if (!installed || typeof itemId !== 'string' || !itemId) return;
        for (const s of Array.isArray(kase.favours) ? kase.favours : []) {
            if (favourOf(s)?.item === itemId) { runActions([{ type: 'remove_item', item: itemId }], { source: 'deduction_favour' }); return; }
        }
    }

    // The nudge
    const nudgedKey = (s) => `${PREFIX.nudged}${s}`;
    const nudgedRaw = (s) => globals()[nudgedKey(s)];
    function nudgeText(s) {
        let ev = null;
        try { ev = D.evaluateSuspect(s, heldIds(), deduction, intelFacts()); } catch (e) { ev = null; }
        const parts = [fillString(S.nudge, { name: nameOf(s) }), nudgeHowLine(S, ev, deduction.clues, builtBoardView(S, deduction)) || S.nudgeHowCount];
        return parts.join(' ');
    }
    // A2 item 2: a suspect already handed their thing (vouched for) is as settled as a judged one: no nudge
    const nudgeSettled = (s) => judged(s) || readG(`pq_${s}_handed`) === true ||
        (Array.isArray(kase.quests) && kase.quests.includes(s));
    // Decided, or the case closed, while the toast stood aside behind a panel: it is dropped, not shown again
    const toastNudge = (s) => toast(nudgeText(s), { options: { staleIf: () => kase.closed === true || nudgeSettled(s) } });
    function showNudge(s) {
        writeState(nudgedKey(s), true);
        if (kase.closed || nudgeSettled(s)) return; // judged, handed or closed while it waited: never nudged
        toastNudge(s);
    }
    /**
     * MCI L: whenever a cell is learned (an `se_intel_` grant, an earned cell) or a game loads, a held hearsay entry that the
     * held cells now contradict writes `ded_hs_struck` once, whether or not the casebook is ever opened. A no-op without hearsay.
     */
    function checkHearsayStruck() {
        if (!installed || readG(PREFIX.hsStruck) === true) return false;
        try {
            const intel = intelFacts();
            const items = D.hearsayOf(deduction, intel);
            if (!items.length) return false;
            const held = new Set(D.heldFromGlobals(globals(), intel));
            const ctx = D.buildContext(held, deduction, intel);
            if (!items.some((item) => held.has(item.fact) && !D.mythosUnchecked(item, held) && D.hearsayState(item, ctx) === 'F')) return false;
        } catch (e) { return false; }
        return markHearsayStruck();
    }
    function onIntel(data) {
        checkHearsayStruck();
        if (confirmOn() && isObj(data)) {
            const restore = data.source === 'deduction_restore';
            noteFirstSource(data); // a restore too: silent, and the next source is then known to be another
            if (!restore) {
                const id = bareId(data.id);
                const c = D.cellsOf(deduction, intelFacts()).find((x) => x.fact === id) || D.hearsayOf(deduction, intelFacts()).find((x) => x.fact === id);
                if (c) collectedSlots.add(`${c.suspect}|${c.slot}`);
            }
            scheduleStanding(!restore);
        }
        if (!installed || deduction.nudge !== true || kase.closed) return;
        const id = bareId(data && data.id);
        const cell = D.cellsOf(deduction, intelFacts()).find((c) => c.fact === id);
        if (!cell || !cell.clue) return;
        const held = heldIds();
        const hold = isChat(currentMinigame());
        for (const s of suspects) {
            if (nudgedRaw(s) !== undefined || nudgeSettled(s) || !decidable(s, held)) continue;
            // The public global at once (an open chat reads it); only the toast waits for the chat
            writeTogether([[`${DECIDABLE}${s}`, true, { openChat: true }], [nudgedKey(s), hold ? 'pending' : true]]);
            if (!hold) toastNudge(s);
        }
    }
    function showHeldNudges() {
        if (!installed || isChat(currentMinigame())) return;
        for (const s of suspects) if (nudgedRaw(s) === 'pending') showNudge(s);
    }

    // The key goes first so an exception in onKO cannot leave a walk-out behind (R1 m5)
    on('npc_ko', (data) => {
        const id = data && data.npcId;
        flPending.delete(id);
        if (truthy(`${PREFIX.fl}${id}`)) writeState(`${PREFIX.fl}${id}`, null);
        onKO(data);
    });
    // Only a quests case listens: the lodge's listener set stays as it was
    if (Array.isArray(kase.quests)) on('player_ko', () => { if (installed && openAccusations.size) loseFights(); });
    on('npc_hostile_state_changed', (data) => {
        if (!data || !suspects.includes(data.npcId)) return;
        if (data.isHostile === true) promoteWalkOut(data.npcId);
        else if (data.isHostile === false) { flPending.delete(data.npcId); settleWalkOut(data.npcId); } // a calm or a respawn reset ends the fight
    });
    for (const s of suspects) on(`npc_attacked:${s}`, (data) => { promoteWalkOut(s); onFirstPunch(s, data); });
    on('game_loaded', () => { if (!installed) return; rebaseStanding(); scheduleStanding(false); calmHiddenAccused(); checkHearsayStruck(); reconcileKOs(); showHeldNudges(); standDownHostiles(); settleWalkOuts({ keepWhileHostile: true }); });
    // A member back from being away (walked in, the scene that closed talk over, the player came to them): the reload turn
    on('room_entered', () => { if (awayTurns.size) turnWhenBack(); });
    // npc_arrived is sent before the walk ends and before the mission's own mappings on it have run: the turn comes after
    on('npc_arrived:*', () => { if (awayTurns.size) setTimeout(() => { if (installed) turnWhenBack(); }, 0); });
    on('global_variable_changed:*', () => { if (awayTurns.size) turnWhenBack(); });
    on('room_entered', (data) => {
        if (!installed) return;
        reconcileKOs();
        // the player left a fight: the deferred walk-out runs (d17)
        for (const s of suspects) {
            if (!truthy(`${PREFIX.fl}${s}`)) continue;
            const here = npcRoomNow(s);
            if (data && data.roomId && here && data.roomId !== here) settleWalkOut(s);
        }
    });
    if (influenceLive()) { // other cases add no listener
        for (const [who, person] of Object.entries(influenceLive().people)) {
            const held = readG(`inf_${who}`);
            noteInfluence(who, Number.isInteger(person?.have) ? person.have : held, { quiet: true });
        }
        // every change in play, whichever way it arrived (an answer or a state sync)
        on('global_variable_changed:*', (data) => {
            const name = data?.name;
            if (installed && !holdInfluence && typeof name === 'string' && name.startsWith('inf_')) noteInfluence(name.slice(4), data.value, { quiet: data._reconcile === true });
        });
    }
    on('item_picked_up:*', onPickup);
    on('intel_collected', onIntel);
    on('intel_met_again', onMetAgain);
    on('minigame_ended', () => {
        if (!installed) return;
        showHeldNudges();
        if (!minigameBlocks()) for (const resolve of freeWaiters.splice(0)) resolve();
    });
    repairFades();


    // ---- the Quests page: step ticks (read-only, role-neutral) and the "Below now" line ------------
    let questStepsCache = null;
    let questItemInCache = null; // T4 1b: { quest id: name of the opened container still holding its item }
    /** Ask the server for the two ticks per quest; cached for the board. Resolves to the cache (null when there is nothing to show). */
    function refreshQuestSteps() {
        if (!isObj(deduction.quests) || !Object.keys(deduction.quests).length) return Promise.resolve(null);
        return enqueue(async () => {
            try {
                const a = await request('quest_steps', {});
                if (a && isObj(a.steps)) {
                    questStepsCache = clone(a.steps);
                    questItemInCache = isObj(a.itemIn) ? clone(a.itemIn) : null;
                }
            } catch (e) { /* keep the last ticks */ }
            return questStepsCache;
        });
    }
    // ---- "gone quiet" (EH1): the cells that have lost a route, as the server reads them -------------------------------
    /**
     * Flush the pending sync (so a refusal or trick global written in the chat just closed is on the server first), then
     * ask which cells have gone quiet. Keeps only strings that are skeleton cell ids; on a failure or a timeout (questReadyMs)
     * the old list stays. The browser computes nothing itself: it stores the server's list. Resolves the list.
     */
    function refreshReach() {
        return enqueue(async () => {
            let timer = null;
            try {
                const a = await Promise.race([
                    (async () => { try { await window.stateSync?.sync?.(); } catch (e) { /* the timer retries it */ } return request('reach', {}); })(),
                    new Promise((resolve) => { timer = setTimeout(() => resolve(null), questReadyMs); })
                ]);
                if (a && Array.isArray(a.quiet)) {
                    const skeleton = isObj(deduction.skeleton) ? deduction.skeleton : null;
                    const known = (f) => typeof f === 'string' && (!skeleton || Object.prototype.hasOwnProperty.call(skeleton, f));
                    kase.quiet = a.quiet.filter(known);
                    // `closed` (every route shut, the NPC claim closure included) is left out when empty: absent clears it
                    kase.closedCells = Array.isArray(a.closed) ? a.closed.filter(known) : [];
                    // the closed routes' words for a quiet cell (case view `quietText`): strings on known cells only; absent clears it
                    const qt = isObj(a.case) && isObj(a.case.quietText) ? a.case.quietText : {};
                    kase.quietText = Object.fromEntries(Object.entries(qt).filter(([f, t]) => known(f) && typeof t === 'string'));
                }
            } catch (e) { /* keep the last list */ }
            clearTimeout(timer);
            return [...(Array.isArray(kase.quiet) ? kase.quiet : [])];
        });
    }

    /**
     * Writes pq_<npc>_ready (a scenario global the ink reads) for one quest giver: true only when the server says every step
     * (one or two) is ticked and the quest item (if any) is in the inventory. It also writes pq_<npc>_early (item held, a step still open) for a quest that has an item. Role-neutral. Resolves the value, or null for a non-quest NPC.
     * The chat calls it before the story loads, so the hand-in choice is hidden until it can land. It waits at most questReadyMs (about 2.5 s)
     * for the server; on a timeout or a failed request the flag stays as it was.
     */
    async function syncQuestReady(npcId) {
        if (!isObj(deduction.quests) || !isObj(deduction.quests[npcId])) return null;
        // vish R1 m2: a quest the story closed (its closedBy global is true) never offers the hand-in, which the server would
        // refuse as 'quest closed'; no request is needed to know that. The early flag goes too: there is nothing left to do.
        // The raw value must be strictly true (no string parse), as the server (== true) and the casebook row read it.
        const closedBy = deduction.quests[npcId].closedBy;
        if (typeof closedBy === 'string' && closedBy && globals()[closedBy] === true) {
            if (readG(`pq_${npcId}_ready`) !== false) writeState(`pq_${npcId}_ready`, false);
            const closedItem = typeof deduction.quests[npcId].item === 'string' ? deduction.quests[npcId].item : '';
            if (closedItem && readG(`pq_${npcId}_early`) !== false) writeState(`pq_${npcId}_early`, false);
            return false;
        }
        // A hung or failed request must not stop the chat or hide the hand-in: wait a short while, then leave the flag as it was.
        let timer = null;
        const steps = await Promise.race([
            // Flush the client's unsaved sync_state first: the steps that ride on it (talked, and the other global-backed kinds) are
            // only known to the server after a sync. `unlocked` and `held` are already server-side by request time (their own
            // /unlock and /inventory calls). A failed or slow sync never blocks the chat: the cap below still opens it (PQ S8 U3).
            (async () => { try { await window.stateSync?.sync?.(); } catch (e) { /* the timer retries it */ } return refreshQuestSteps(); })(),
            new Promise((resolve) => { timer = setTimeout(() => resolve(null), questReadyMs); })
        ]);
        clearTimeout(timer);
        if (!steps) {
            // PQ S8 R1 M2: stale data must never put up "a step is still open": the early flag is cleared on a timeout or failure
            // (the hand-in, if it was ready, still shows on the old flag).
            const staleItem = typeof deduction.quests[npcId].item === 'string' ? deduction.quests[npcId].item : '';
            if (staleItem && readG(`pq_${npcId}_early`) === true) writeState(`pq_${npcId}_early`, false);
            return readG(`pq_${npcId}_ready`) === true;
        }
        // A relic errand's pq_<npc>_ready belongs to the server (RelicQuests#sync_relic_ready_globals!: asked, not handed,
        // the wanted relic held; it rides the answer of every inventory change). The page cannot know which relic is
        // wanted, and the server answers its steps as [] when none are authored, so a recount here wrote false over the
        // server's true each time the chat opened ("I found it." never offered). Read it, never write it.
        if (deduction.quests[npcId].relic === true) return readG(`pq_${npcId}_ready`) === true;
        const t = steps[npcId];
        const item = typeof deduction.quests[npcId].item === 'string' ? deduction.quests[npcId].item : '';
        const held = heldItemIds(window.inventory?.items).includes(item);
        const ready = Array.isArray(t) && t.length > 0 && t.every((x) => x === true) && (!item || held);
        const name = `pq_${npcId}_ready`;
        if (readG(name) !== ready) writeState(name, ready);
        // PQ S8 m2: the item is in hand but a step is open: pq_<npc>_early lets the member say so (no word of guilt)
        if (item) {
            const early = held && !ready;
            const earlyName = `pq_${npcId}_early`;
            if (readG(earlyName) !== early) writeState(earlyName, early);
        }
        return ready;
    }
    /** "Below now" for the gauge popover: { tierLine, because } or null (not a quests case, or no tide marks). */
    function belowNow() {
        try {
            if (!isObj(deduction.quests) || !Object.keys(deduction.quests).length) return null;
            const bar = window.doomBar;
            if (!bar || typeof bar.getView !== 'function') return null;
            const v = bar.getView();
            if (v.shown !== true) return null;
            const g = {};
            for (const s of Object.keys(deduction.quests)) for (const k of ['wronged', 'handed', 'revealed']) g[`pq_${s}_${k}`] = readG(`pq_${s}_${k}`);
            return belowNowView({ level: v.level, tiers: deduction.tiers, lost: kase.lostFights, ...questActCounts(deduction, g) });
        } catch (e) { return null; }
    }

    /** Default restart for the rite screen: a fresh game with new suspects (POST new_session), then the new game's page. */
    async function defaultRestart() {
        const cfg = window.breakEscapeConfig || {};
        const res = await fetch(`${cfg.apiBasePath || ''}/new_session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': cfg.csrfToken || '' },
            credentials: 'same-origin'
        });
        const body = await res.json();
        if (!res.ok || !body || body.success === false || typeof body.redirect_url !== 'string') throw new Error('new_session failed');
        window.location.href = body.redirect_url;
    }

    /** Open the rite screen (personal quests S6c). `trigger` decides whether it has an X (rite-screen.js). Resolves the handle or null. */
    let riteHandle = null;   // the open screen, so a second call returns it instead of stacking another
    let riteOpening = null;  // the open in flight, same reason
    let riteDrawn = false;   // the screen is being drawn or is up: set just before openRiteScreen, cleared on every close path
    // Every trigger asked for while one open is in flight. A trigger with no X (the tide, all unmasked) outranks one with an X,
    // so a wrong-KO open waiting its turn is upgraded when the tide crosses before it shows, and the player cannot close it
    let riteWants = [];
    let riteNoXFn = null; // set once rite-screen.js has loaded (the first openRiteOnce); a handle exists only after that
    const riteNoX = (t) => (typeof riteNoXFn === 'function' ? riteNoXFn(t) === false : false);
    function openRite(opts = {}) {
        if (kase.finale === true) return Promise.resolve(null);
        if ((opts.trigger || 'tide') === 'tide') noteTideFull();
        if (riteHandle && riteHandle.isOpen()) {
            // A screen already up with an X loses it when a no-X trigger (the tide, all unmasked) arrives
            if (typeof riteHandle.hasX === 'function' && riteHandle.hasX() && riteNoX(opts.trigger || 'tide')) riteHandle.dropX();
            return Promise.resolve(riteHandle);
        }
        if (riteOpening) { riteWants.push(opts.trigger || 'tide'); return riteOpening; }
        riteWants = [opts.trigger || 'tide'];
        riteOpening = openRiteOnce(opts).then((h) => { riteHandle = h; return h; }).finally(() => { riteOpening = null; riteWants = []; });
        return riteOpening;
    }
    /** The tide standing opened the screen (a no-X trigger) and it did not come up: let a reload offer the effect again. */
    function unmarkTideEffect(trigger) {
        if (trigger === 'tide' && readG('doom_ran:doom:rite') === true) writeState('doom_ran:doom:rite', null);
    }
    const RITE_WAIT_CAP_MS = 30000;
    const RITE_HUD_WAIT_MS = 10000;
    const RITE_SETTLE_MS = 300;
    const RITE_RETRY_MS = 250;
    const RITE_REFETCH_MS = 2000; // a wait longer than this after the fetch means the tide level may be stale
    const holdSize = () => { try { return typeof window.questLeaveHoldSize === 'function' ? window.questLeaveHoldSize() : 0; } catch (e) { return 0; } };
    // Never dropped, cap or no cap: a no-X modal over a brief, an overlay, the game menu or a half-played chat is the failure to avoid
    const riteBlockedForGood = () => !!currentMinigame() || window.missionBriefPending === true
        || window.breakEscapeSessionOverlayShowing === true || window.gameMenuOpen === true;
    // E4, the full-meter (tide) open only: a live fight (player-damage-interrupt.js playerInFight) holds it, cap or no cap,
    // and so does a settle of a fight's result that has started and not answered (every doSettle caller is in settleBusy or
    // searchBusy while it runs), so a win in the fight's last second is counted before the screen. An accusation left open
    // (the player ran, the member left the room) is not a hold. A settle holds for RITE_SETTLE_CAP_MS at most: the request
    // has no timeout of its own. An accusation being answered counts as one of those, and an open confirm box holds it
    // until the player answers it.
    const RITE_SETTLE_CAP_MS = 20000;
    // A live fight holds the full meter's screen only until this long after the meter filled (after a reload with it
    // full, after that load): one total, so no chain of fights puts the finale off. In short, a live fight holds it for two
    // minutes at most; what follows (a result being saved, an accusation or confirm box, a reveal on screen) is let finish.
    const RITE_FIGHT_CEILING_MS = 120000;
    let tideFullAt = null;
    const noteTideFull = () => { if (tideFullAt === null) tideFullAt = Date.now(); };
    const fightCeilingOut = () => {
        const ms = Number.isFinite(riteTimings?.fightCeilingMs) ? riteTimings.fightCeilingMs : RITE_FIGHT_CEILING_MS;
        return tideFullAt !== null && Date.now() - tideFullAt >= ms;
    };
    const confirmOpen = () => { try { return window.gameConfirmOpen?.() === true; } catch (e) { return false; } };
    const savingInFlight = () => settlesInFlight() > 0 || !!fightAsking || fightPending.size > 0;
    const speechOnScreen = () => !!document.querySelector?.('#npc-speech-container .npc-bark--speech');
    /**
     * The ceiling ran out mid-fight: the hostile suspects and accused, and anyone hostile in the player's room, are calmed;
     * a hostile elsewhere who is no part of the case is left alone. Nothing is posted, so nobody counts as beaten.
     */
    function calmFight() {
        let recorded = [];
        try { recorded = Object.keys(window.npcHostileSystem?.exportHostility?.() || {}); } catch (e) { /* the rest still calm */ }
        const ids = new Set([...suspects, ...openAccusations.keys(), ...(window.npcManager?.npcs?.keys?.() || []), ...recorded]);
        for (const id of ids) {
            if (!hostileNow(id) || koNow(id)) continue;
            if (!suspects.includes(id) && !openAccusations.has(id) && npcRoomNow(id) !== window.currentPlayerRoom) continue;
            try { window.npcHostileSystem.setNPCHostile(id, false); } catch (e) { /* the scene is paused under the screen */ }
        }
        // Saved now, not at the next sync, so a reload straight after does not bring the fight back
        try { Promise.resolve(window.stateSync?.syncConfirmed?.()).catch(() => {}); } catch (e) { /* the next sync carries it */ }
    }
    const inLiveFight = () => playerBusy({ combat: true, ignoreDelayed: true });
    const settlesInFlight = () => settleBusy.size + searchBusy.size;
    /**
     * Resolves true when the rite may open: the load has settled, the player has been idle, no reveal effects run, no reveal
     * chat is held and nothing else is up (checked twice, RITE_SETTLE_MS apart). The 30 s cap drops only the effects, hold
     * and pending delayed mapping checks, and every trigger then opens late, X or no X: the player asked for it (Go below,
     * Start the rite) or the story did (seal, last bell), and an X screen over a held reveal chat can be closed to hear it.
     * `x` is still accepted and ignored. Never over a minigame, brief, overlay, menu, ending check or a knocked-out player.
     * Resolves false when the runtime goes or the mission has concluded.
     * `fight` (true, or a function read on every check; openRite sets it while a tide is asked for): also wait out a live
     * fight and a settle in flight (E4), past the cap too. The cap then counts from the last such hold, so what that fight
     * reveals is heard; a live fight stops holding at RITE_FIGHT_CEILING_MS.
     * @param {{ x?: boolean|Function, fight?: boolean|Function, capMs?: number, settleMs?: number, retryMs?: number, hudWaitMs?: number, settleCapMs?: number }} [o]
     */
    async function whenRiteMayOpen(o = {}) {
        const T = { ...(isObj(riteTimings) ? riteTimings : {}), ...o };
        const capMs = Number.isFinite(T.capMs) ? T.capMs : RITE_WAIT_CAP_MS;
        const settleMs = Number.isFinite(T.settleMs) ? T.settleMs : RITE_SETTLE_MS;
        const retryMs = Number.isFinite(T.retryMs) ? T.retryMs : RITE_RETRY_MS;
        const hudWaitMs = Number.isFinite(T.hudWaitMs) ? T.hudWaitMs : RITE_HUD_WAIT_MS;
        await loadSettledPromise;
        if (!installed) return false;
        let capFrom = Date.now();
        const capped = () => Date.now() - capFrom >= capMs;
        const settleCapMs = Number.isFinite(T.settleCapMs) ? T.settleCapMs : RITE_SETTLE_CAP_MS;
        const fightWait = () => (typeof T.fight === 'function' ? T.fight() === true : T.fight === true);
        let settleSince = null;
        const fightHolds = () => {
            if (!fightWait()) return false;
            // the player's own unanswered question: no cap (the request cap below starts once it is answered)
            if (confirmOpen()) { settleSince = null; return true; }
            if (!fightCeilingOut() && inLiveFight()) return true;
            if (!savingInFlight()) { settleSince = null; return false; }
            if (settleSince === null) settleSince = Date.now();
            return Date.now() - settleSince < settleCapMs;
        };
        const holdForFight = () => { const held = fightHolds(); if (held) capFrom = Date.now(); return held; };
        // A line a member is still speaking is let finish, before the ceiling and after (the 30 s cap bounds it)
        const lineUp = () => fightWait() && speechOnScreen();
        const quiet = () => {
            if (riteBlockedForGood() || pendingCount() !== 0 || holdForFight()) return false;
            return capped() || (effectsInFlight === 0 && holdSize() === 0 && !lineUp());
        };
        for (;;) {
            // Past the cap, pending delayed NPC mappings stop holding it too (a slow chain of them could hold it for good).
            // Everything else playerBusy checks (an ending check, a knock-out) still does, and riteBlockedForGood stays.
            const why = await idleWait({ ignoreDelayed: capped });
            if (why !== 'idle' || !installed) return false;
            if (quiet()) {
                await sleep(settleMs);
                if (!installed) return false;
                if (quiet()) break;
            } else {
                await sleep(retryMs);
            }
        }
        // The HUD's scene must exist for the pause to take; wait a little for it, then open anyway
        const hudPending = () => !!(window.game || window.playerHUD) && !window.playerHUD?.scene;
        const hudStart = Date.now();
        while (installed && hudPending() && Date.now() - hudStart < hudWaitMs) await sleep(100);
        return installed;
    }
    /**
     * On install: a reload lands back on the rite when the tide stands and nothing is stamped, never over a reveal or its walk-out.
     * All unmasked alone does not reopen it: the player says when (the handler asks), and this screen has no X, so a reload
     * would end the evening of a player who had said "Not yet" and still had errands to finish.
     */
    function reopenRiteIfDue() {
        if (!isObj(deduction.quests) || !Object.keys(deduction.quests).length) return;
        if (kase.finale === true) return;
        if (readG('doom_threshold_rite') !== true) return;
        openRite({ trigger: readG('pq_all_revealed') === true ? 'all_revealed' : 'tide' });
    }
    async function openRiteOnce({ trigger = 'tide', ask, restart = defaultRestart, doc } = {}) {
        if (!installed || !isObj(deduction.quests) || !Object.keys(deduction.quests).length) return null;
        try {
            const riteMod = await import('../ui/rite-screen.js');
            const { openRiteScreen, riteView } = riteMod;
            riteNoXFn = (t) => (typeof riteMod.triggerHasX === 'function' ? riteMod.triggerHasX(t) === true : false);
            const xOf = (t) => (typeof riteMod.triggerHasX === 'function' ? riteMod.triggerHasX(t) === true : false);
            // The strongest trigger asked for so far: the first one with no X, else the one that started the open
            const strongest = () => riteWants.find((t) => !xOf(t)) || trigger;
            const giveUp = () => { for (const t of new Set([trigger, ...riteWants])) unmarkTideEffect(t); };
            // E4: while a tide is asked for (it started this open or joined it), a live fight and its settle hold it too
            const tideWanted = () => trigger === 'tide' || riteWants.includes('tide') || readG('doom_threshold_rite') === true;
            const mayOpen = () => whenRiteMayOpen({ fight: tideWanted });
            if (!(await mayOpen())) { giveUp(); return null; }
            if (kase.finale === true) return null; // stamped while it waited
            // open_rite `ask`: a screen with an X can be offered first. "Not yet" opens and writes nothing. A trigger with no X
            // that joins while the question is up opens it whatever the answer. Later calls join this one, so none asks twice.
            const question = typeof ask === 'string' && ask.trim().length <= 200 ? ask.trim() : '';
            if (question && xOf(strongest()) && typeof window.gameConfirm === 'function') {
                const yes = await window.gameConfirm(question, 'Look now', 'Not yet');
                if (!installed || kase.finale === true) return null;
                if (!yes && xOf(strongest())) return null;
                if (!(await mayOpen())) { giveUp(); return null; }
                if (kase.finale === true) return null;
            }
            let { answer } = await queued('rite', {});
            // The fetch is a round trip: a minigame, brief or overlay opened during it blocks the open again, and so does
            // a fight begun during it, for a tide (E4), or a result of one still being saved. Each fetch after such a wait
            // is a round trip too, so it is checked again, a few times at most
            const heldNow = () => tideWanted() && ((!fightCeilingOut() && inLiveFight()) || confirmOpen() || savingInFlight());
            for (let i = 0; i < 5; i++) {
                const held = heldNow();
                if (!held && !riteBlockedForGood()) break;
                const waitFrom = Date.now();
                if (!(await mayOpen())) { giveUp(); return null; }
                if (kase.finale === true) return null;
                // A long wait leaves the tide level fetched before it out of date: ask again
                if (held || Date.now() - waitFrom > (isObj(riteTimings) && Number.isFinite(riteTimings.refetchMs) ? riteTimings.refetchMs : RITE_REFETCH_MS)) {
                    // queued answers {error} rather than throwing: only a good answer replaces the earlier one
                    try { const again = await queued('rite', {}); if (again && again.answer && again.answer.ok === true) answer = again.answer; } catch (e) { /* keep the earlier answer */ }
                    if (kase.finale === true) return null;
                }
            }
            trigger = strongest();
            const g = {};
            for (const s of new Set([...Object.keys(deduction.quests), ...suspects])) for (const k of ['beaten', 'wronged', 'handed', 'revealed']) g[`pq_${s}_${k}`] = readG(`pq_${s}_${k}`);
            const atRite = Object.keys(deduction.quests).filter((s) => g[`pq_${s}_handed`] === true && g[`pq_${s}_revealed`] === true).map(nameOf);
            const view = riteView({ trigger, data: answer && answer.ok === true ? answer : {}, unavailable: !(answer && answer.ok === true), tiers: deduction.tiers, display: window.doomBar?.config?.display ?? scenario?.doom?.display, atRite, everyone: readG('pq_all_revealed') === true, allJudged: everyoneJudged(deduction, g), goNote: deduction.strings?.goBelowNote, ends: deductionStrings(deduction.strings).lastMistakeEnds, lost: kase.lostFights, strings: scenario?.doom?.riteStrings, ...questActCounts(deduction, g) });
            // An accused still hostile counts as a fight left running even when none is reported (a capped or distant chaser)
            if (tideWanted() && fightCeilingOut() && (inLiveFight() || [...openAccusations.keys()].some((s) => hostileNow(s) && !koNow(s)))) calmFight();
            riteDrawn = true;
            return openRiteScreen({
                doc: doc || document,
                view,
                onGoBelow: async () => {
                    await koSyncConfirmed(); // a knock-out just made must reach the server before it settles
                    const res = await doGoBelow();
                    // A member's line held behind the screen (hud-lanes DIALOG_SELECTORS) would be heard below, from
                    // someone left upstairs: dropped before the screen closes and the hold releases
                    if (res && res.ok === true) { try { window.barkSystem?.dropHeldSpeech?.('went below'); } catch (e) { /* never block the descent */ } }
                    return res;
                },
                onRestart: restart,
                confirm: window.gameConfirm,
                // The go-below effects wait for the screen to close, so the scene is already running when doors open
                onClose: () => {
                    riteDrawn = false;
                    const tail = afterRiteClose; afterRiteClose = null;
                    if (tail) tail();
                    releaseHeldShots(); // a shot held behind the screen: dropped below, a fight on the X
                    turnWhenBack();
                }
            });
        } catch (e) {
            console.warn('[deduction] rite screen failed:', e);
            if (riteDrawn) { riteDrawn = false; Promise.resolve().then(() => releaseHeldShots()); } // nothing is up: a held shot plays on
            for (const t of new Set([trigger, ...riteWants])) unmarkTideEffect(t);
            return null;
        }
    }

    // searchBody: the spot module, only when the case view says so (else window.bodySearch stays undefined)
    bodySearch = (kase.searchBody === true && Array.isArray(kase.quests)) ? installBodySearch({
        isSearchable: (s) => installed && openAccusations.has(s) && koNow(s),
        search: (s, opts) => searchBody(s, opts),
        label: (s) => fillString(S.searchLabel, { name: nameOf(s) }),
        bodyRoom: (s) => npcRoomNow(s),
        events
    }) : null;

    const runtime = {
        openRite,
        bodyPending,
        whenRiteMayOpen,
        reportIn,
        refreshQuestSteps,
        syncQuestReady,
        questSteps: () => questStepsCache,
        questItemIn: () => questItemInCache,
        refreshReach,
        quietCells: () => [...(Array.isArray(kase.quiet) ? kase.quiet : [])],
        closedCells: () => [...(Array.isArray(kase.closedCells) ? kase.closedCells : [])],
        belowNow,
        recordVerdict,
        fightGate,
        fightHeld,
        startFight,
        shot,
        shotMembers,
        /** The rite is entered: a calm member is no shot target (player-gun.js refuses before asking the server). */
        inFinale: () => kase.finale === true,
        claimCell,
        claimRoute,
        routeHeld,
        claimFor,
        close,
        submitFinal,
        reconcileKOs,
        tamper,
        doFavour,
        favourAsk,
        moment,
        influenceOf,
        applyInfluenceView,
        ask,
        breakIn,
        recordsPick,
        logPick,
        /** The live topic-clues view (asked keys and counts kept up to date by `ask`), or null. */
        topicClues: () => {
            const tc = topicCluesLive();
            if (tc) tc.known = Array.isArray(kase.known) ? kase.known : [];
            return tc;
        },
        doQuest,
        questHandInSent,
        questAsk,
        grantReadFacts,
        doSettle,
        searchBody,
        doGoBelow,
        grantFact,
        setMark,
        markSeen,
        unseenCount,
        markTipSeen,
        markDeducedSeen,
        markHearsayStruck,
        lastVerdict,
        clueCard,
        cluePopupCovers,
        /** Clue confirm: announce what the held clues now settle (a caller that changed an origin, #1484 recordsPick). */
        checkStanding: () => checkStanding(true),
        noteClue,
        clueIcon: (factId) => clueToastOptions(factId).icon || null,
        getState,
        /** True while a first-punch confirm or its verdict request is unsettled: a doom threshold's confirm waits (doom/CONTRACT.md section 8). */
        fightBusy: () => !!fightAsking || fightPending.size > 0,
        runEffects,
        reconcileEarned,
        /** Resolves (never rejects) once the game_loaded chain and every claim queued before it have settled, or 10 s after game_loaded. */
        loadSettled: () => loadSettledPromise,
        flushPending,
        announce,
        isLocked,
        strings: S,
        retryCall,
        declineRetry,
        finishDebrief,
        askHeldEnding,
        openDebrief,
        /** True until every `holdDebriefUntil` global is true: the debrief does not launch by itself. */
        debriefHeld: () => debriefHeld(),
        /** True while the hold keeps a debrief launch waiting. */
        debriefWaitingOnHold: () => heldView !== null,
        /** True while Finish runs (steps 0 to 4): forced-minigame-guard.js blocks inventory clicks. */
        blockingInventory: false,
        uninstall() {
            installed = false;
            if (bodySearch) { try { bodySearch.uninstall(); } catch (e) { /* gone */ } bodySearch = null; }
            window.endingCheck?.clearGate?.(endingGate);
            if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
            if (watchTimer) { clearInterval(watchTimer); watchTimer = null; }
            if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
            if (loadCapTimer) { clearTimeout(loadCapTimer); loadCapTimer = null; }
            settleLoad();
            if (typeof window.removeEventListener === 'function') window.removeEventListener('online', onOnline);
            for (const [event, fn] of listeners) { try { events.off?.(event, fn); } catch (e) { /* gone */ } }
            listeners.length = 0;
            if (typeof window.removeEventListener === 'function') window.removeEventListener(SYNC_OK_EVENT, onSyncOk);
            for (const n of nodes) { try { n.remove ? n.remove() : n.parentNode?.removeChild(n); } catch (e) { /* gone */ } }
            nodes.length = 0;
            if (window.deductionRuntime === runtime) delete window.deductionRuntime;
            if (window.deductionStrings === publishedStrings) delete window.deductionStrings;
            if (window.routeHeldIds === routeHeldSet) delete window.routeHeldIds;
            if (window.routeFadedIds === routeFadedSet) delete window.routeFadedIds;
        }
    };
    Object.defineProperty(runtime, 'case', { get: () => clone(kase) });
    window.deductionRuntime = runtime;
    if (isObj(deduction.quests)) on('global_variable_changed:doom_threshold_rite', () => { if (readG('doom_threshold_rite') === true) noteTideFull(); });
    try { Promise.resolve(loadSettledPromise).then(() => { if (installed) { if (readG('doom_threshold_rite') === true) noteTideFull(); seedFightingAccusations(); reopenRiteIfDue(); } }); } catch (e) { /* no reopen */ }
    // The stamp landed (here or from another tab): drop stale copies of unloaded rooms, and close a rite that is not
    // the one a go_below call is closing itself
    on('global_variable_changed:pq_finale', () => {
        if (!installed || readG('pq_finale') !== true) return;
        evictFinaleRoomCache();
        if (!goingBelow && riteHandle && riteHandle.isOpen()) riteHandle.close();
    });
    // Wrong KO with the flag on: the server publishes pq_wrong_ko_finale; the screen opens with an X
    if (isObj(deduction.quests) && Object.keys(deduction.quests).length) {
        on('global_variable_changed:pq_wrong_ko_finale', () => { if (installed && readG('pq_wrong_ko_finale') === true) openRite({ trigger: 'wrong_ko' }); });
    }
    // topicClues: the first time the final call is open (a finale trigger stands) the player is told. The global keeps
    // it from being said again after a reload, and the office phone's ink reads it.
    function announceCallOpen() {
        if (!installed || !isObj(deduction.quests) || !topicCluesLive()) return;
        if (readG('case_call_open') === true || readG('pq_finale') === true || kase.finale === true) return;
        if (!riteTriggerNow(globals(), (window.gameScenario || scenario)?.doom?.max ?? null)) return;
        writeState('case_call_open', true);
        toast(S.callOpen, { ms: 6000 });
    }
    if (isObj(deduction.quests) && topicCluesLive()) { // other cases add no listeners
        for (const g of [...RITE_AUTO_ORDER.map(([name]) => name), 'doom_level']) on(`global_variable_changed:${g}`, announceCallOpen);
        Promise.resolve(loadSettledPromise).then(announceCallOpen).catch(() => {});
    }
    if (isObj(scenario.deductionCase)) clearDeducedSeen(); // the bootstrap adopts a case too (a retry done elsewhere); no case at all adopts nothing, so no mark goes
    syncPoll();
    return runtime;
}

export default installDeductionRuntime;
