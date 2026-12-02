/**
 * The deduction runtime (deduction plan §5.5; P10-U1a: the route client, verdicts, cell and route
 * claims, close, the offline queue and persistence).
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
import { deductionStrings, fillString, kindWord, outcomeToast } from './deduction-strings.js';
import { writeGlobal } from './global-writer.js';
import { grantFact as grantIntelFact, intelGlobal } from './social-intel.js';

export const PREFIX = {
    hint: 'ded_hint', mark: 'ded_mark:', seen: 'ded_seen:', saved: 'ded_saved:', ran: 'ded_ran:',
    pv: 'ded_pv:', pf: 'ded_pf:', pr: 'ded_pr:', pc: 'ded_pc', nudged: 'ded_nudged:', kow: 'ded_kow:', faded: 'ded_faded:'
};
export const VERDICT_LIMIT_MS = 5000;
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
    return { verdicts: {}, closed: false, retry: 'none', disclosed: false, finished: false, favours: [], outcomes: {} };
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

/** A request that failed in a way the queue keeps (no answer, a 5xx, the format conflict). */
function keepsEntry(error) {
    const status = error && error.status;
    return !status || status >= 500 || status === 409;
}

/** The default transport: ApiClient.post, loaded with import() on the first request (after the gate). */
function defaultApi() {
    let mod = null;
    return {
        async post(endpoint, body) {
            if (!mod) mod = await import('../api-client.js');
            return mod.ApiClient.post(endpoint, body);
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
 * @param {Object} [opts.api]        transport `{ post(endpoint, body) }` shaped like ApiClient.post
 *                                   (resolves the JSON of a 2xx, throws an error with `.status`)
 * @returns {Object|null} the runtime handle, also set on window.deductionRuntime
 */
export function installDeductionRuntime({ scenario = null, dispatcher = null, api = null, verdictLimitMs = VERDICT_LIMIT_MS } = {}) {
    const deduction = scenario?.social?.deduction;
    if (!isObj(deduction)) return null;
    if (typeof window === 'undefined') return null;

    // Idempotent: a second install replaces the first, so no listener is ever doubled.
    if (window.deductionRuntime && typeof window.deductionRuntime.uninstall === 'function') {
        try { window.deductionRuntime.uninstall(); } catch (e) { /* the old handle is gone either way */ }
    }

    const events = dispatcher || window.eventDispatcher || null;
    const transport = api || defaultApi();
    const S = deductionStrings(deduction.strings);
    const social = scenario.social;
    const suspects = Array.isArray(deduction.suspects) ? deduction.suspects.slice() : [];
    const verdictsCfg = isObj(deduction.verdicts) ? deduction.verdicts : {};
    const allowed = Array.isArray(verdictsCfg.allowed) ? verdictsCfg.allowed : [];
    const when = verdictsCfg.when === 'final' ? 'final' : 'anytime';
    const revealMode = verdictsCfg.reveal === 'now' ? 'now' : 'end';

    let kase = Object.assign(emptyCaseView(), clone(isObj(scenario.deductionCase) ? scenario.deductionCase : {}));
    let finishEnds = null;
    let revealMerged = false;
    let installed = true;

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
    function toast(text, { type = 'info', title = S.toastTitle, ms = 5000, alert = false } = {}) {
        if (!text) return;
        try { window.gameAlert?.(text, type, title, ms); } catch (e) { /* a toast never stops the runtime */ }
        announce(text, { alert });
    }
    const warn = (text) => toast(text, { type: 'warning', ms: 10000, alert: true });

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
    const decidable = (s, held = heldIds()) => D.isDecidable(s, held, deduction, intelFacts());

    // ---- the route client and the one ordered queue -----------------------------------------------
    /** POST deduction/<route>: clientTs at dispatch; server writes applied on every 2xx before it resolves. */
    async function request(route, body) {
        const clientTs = window.stateSync?.nextClientTs?.();
        const answer = await transport.post(`/deduction/${route}`, body);
        if (answer && (answer.serverGlobals || answer.serverCompletedTasks || answer.serverMissionConcluded)) {
            window.stateSync?.applyServerWrites?.(answer, clientTs);
        }
        if (answer && isObj(answer.case)) kase = Object.assign(emptyCaseView(), clone(answer.case));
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
    const holdsTamper = (e) => Array.isArray(e?.actions) && e.actions.some((a) => a && a.type === 'deduction_tamper');
    async function runActions(actions, opts) {
        if (typeof window.applyActions !== 'function') { console.warn('[deduction] applyActions missing; effect not run'); return; }
        try { await window.applyActions(actions, opts); } catch (e) { console.warn('[deduction] effect failed', e); }
    }
    async function runEffects(list) {
        for (const e of Array.isArray(list) ? list : []) {
            if (!e || typeof e.token !== 'string' || !installed) continue;
            const key = `${PREFIX.ran}${e.token}`;
            if (readG(key) === true) continue;
            writeState(key, true);
            if (holdsTamper(e)) {
                // At most once: the mark must reach the server before the fade runs (§5.5, risk 26)
                const ok = await (window.stateSync?.syncConfirmed?.() ?? Promise.resolve(true));
                if (!ok) { waitingTamper.push(e); continue; }
            }
            await runActions(e.actions, { source: 'deduction_server' });
        }
    }
    async function runWaitingTamper() {
        while (waitingTamper.length && installed) {
            const ok = await (window.stateSync?.syncConfirmed?.() ?? Promise.resolve(true));
            if (!ok) return;
            const e = waitingTamper.shift();
            await runActions(e.actions, { source: 'deduction_server' });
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

    function verdictToast(s, kind, answer, earlyOpen) {
        if (revealMode === 'now') {
            const t = isObj(answer.truth) ? answer.truth : {};
            toast(outcomeToast(S, answer.outcome, { name: nameOf(s), profileLabel: profileLabel(t.profile), early: earlyOpen }));
        } else if (kind !== 'final' && kind !== 'none') {
            toast(fillString(S.verdictRecorded, { name: nameOf(s), 'kind word': kindWord(S, kind) }));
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
    async function applyVerdictAnswer(s, value, kind, answer, earlyOpen) {
        writeState(`${PREFIX.pv}${s}`, null);
        if (answer && answer.recorded) {
            matchMark(s, value);
            verdictToast(s, kind, answer, earlyOpen);
            await runEffects(answer.effects);
            maybeCloseHint();
            return { recorded: true, outcome: answer.outcome };
        }
        // A refusal: the mark follows the server's stored verdict, else it is unlocked (local path)
        const held = kase.verdicts?.[s];
        if (held) matchMark(s, held.value);
        return { recorded: false, reason: answer?.reason || 'refused' };
    }

    /** The queued verdict job, for a first call and for a saved `ded_pv` retry alike. */
    async function sendVerdict(s, value, kind, source, earlyOpen) {
        const key = `${PREFIX.pv}${s}`;
        try {
            if (readG(key) === undefined) return { recorded: false, reason: 'settled' };
            const answer = await request('verdict', { suspect: s, value, kind, source });
            return await applyVerdictAnswer(s, value, kind, answer, earlyOpen);
        } catch (error) {
            if (!keepsEntry(error)) writeState(key, null);
            return { recorded: false, pending: keepsEntry(error), error };
        }
    }
    function verdictJob(s, value, kind, source, earlyOpen) {
        const key = `${PREFIX.pv}${s}`;
        inFlight.add(key);
        return enqueue(() => sendVerdict(s, value, kind, source, earlyOpen).finally(() => inFlight.delete(key)));
    }

    async function recordVerdict(s, value, kind, { source = 'scenario', fromClose = false } = {}) {
        const reason = localRefusal(s, value, kind, { fromClose });
        if (reason) return { recorded: false, reason };
        writeState(`${PREFIX.pv}${s}`, { value, kind });
        const earlyOpen = !decidable(s);
        const job = verdictJob(s, value, kind, source, earlyOpen);
        let timer = null;
        const limit = new Promise((resolve) => { timer = setTimeout(() => resolve({ recorded: false, pending: true, limit: true }), verdictLimitMs); });
        const out = await Promise.race([job, limit]);
        clearTimeout(timer);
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
        if (!hostile || typeof hostile.isNPCKO !== 'function' || kase.closed) return [];
        const out = [];
        for (const s of suspects) {
            let ko = false;
            try { ko = hostile.isNPCKO(s) === true; } catch (e) { ko = false; }
            if (!ko || kase.verdicts?.[s]) continue;
            out.push(s);
            if (readG(`${PREFIX.pv}${s}`) === undefined) recordVerdict(s, 'guilty', 'ko', { source: 'ko' });
        }
        return out;
    }

    // ---- cell and route claims (§5.5 "Cells and the answer key") ----------------------------------
    async function grantEntries(facts, options) {
        const ids = Object.keys(isObj(facts) ? facts : {});
        for (const fact of ids) {
            await runActions([{ type: 'grant_fact', fact, entry: facts[fact] }], { ...(isObj(options) ? options : {}), source: options?.source || 'deduction_claim' });
        }
        return ids;
    }

    async function sendClaim(key, body, options) {
        try {
            if (readG(key) === undefined) return { granted: false, reason: 'settled' };
            const answer = await request('fact', body);
            writeState(key, null);
            if (!answer || !answer.granted) {
                console.warn('[deduction] claim refused', body);
                return { granted: false };
            }
            const facts = await grantEntries(answer.facts, options);
            return { granted: true, facts };
        } catch (error) {
            if (!keepsEntry(error)) writeState(key, null);
            return { granted: false, pending: keepsEntry(error), error };
        }
    }
    function claimJob(key, body, options) {
        inFlight.add(key);
        return enqueue(() => sendClaim(key, body, options).finally(() => inFlight.delete(key)));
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
        if (inFlight.has(key)) return Promise.resolve({ granted: false, pending: true });
        writeState(key, value);
        return claimJob(key, value, options);
    }

    /** grantFact for the board and `#grant_fact`: a cell goes through claimCell (social-intel's branch). */
    function grantFact(factId, options = {}) {
        const result = grantIntelFact(factId, { ...options, scenario: window.gameScenario || scenario });
        if (result.granted) window.gameAlert?.(result.label, 'info', 'Noted', 4000);
        return result;
    }

    // ---- close (§5.5 "Closing") -------------------------------------------------------------------
    /**
     * The saved entries in the fixed order (ded_pf, ded_pr, ded_pv), each request built from its stored
     * value, never from its key (an id may hold `:`).
     */
    function savedEntries() {
        const out = [];
        for (const { key, value } of entries(PREFIX.pf)) {
            if (isObj(value)) out.push({ key, send: () => sendClaim(key, { fact: key.slice(PREFIX.pf.length), ...value }, {}) });
        }
        for (const { key, value } of entries(PREFIX.pr)) {
            if (isObj(value)) out.push({ key, send: () => sendClaim(key, value, {}) });
        }
        for (const { key, value } of entries(PREFIX.pv)) {
            if (isObj(value)) out.push({ key, send: () => sendVerdict(key.slice(PREFIX.pv.length), value.value, value.kind, 'retry', false) });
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
        runtime.openDebrief({ view });
        return false;
    }

    function applyCloseAnswer(answer) {
        if (answer && answer.reveal) mergeReveal(answer.reveal);
        if (answer && answer.finishEnds !== undefined) finishEnds = answer.finishEnds;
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
        if (fc.requiresAll === true && open.some((s) => !isLocked(s) && !koNow(s) && markOf(s).mark === 'undecided')) return { ok: false, reason: 'requiresAll' };
        const ko = reconcileKOs();
        const verdicts = open.filter((s) => !ko.includes(s))
            .map((s) => ({ suspect: s, value: markOf(s).mark === 'guilty' ? 'guilty' : 'clear' }));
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
        const state = { marks: {}, seen: [], faded: [], saved: [], hint: readG(PREFIX.hint) || {} };
        for (const s of suspects) state.marks[s] = markOf(s);
        for (const { key } of entries(PREFIX.seen)) state.seen.push(key.slice(PREFIX.seen.length));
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

    // ---- listeners (after the gate) ---------------------------------------------------------------
    const listeners = [];
    function on(event, fn) {
        if (!events || typeof events.on !== 'function') return;
        events.on(event, fn);
        listeners.push([event, fn]);
    }
    on('game_loaded', () => {
        const effects = scenario.deductionEffects;
        Promise.resolve(runEffects(effects)).then(() => runWaitingTamper()).then(() => flushPending());
    });
    const onSyncOk = () => { if (!installed) return; runWaitingTamper(); if (pendingCount() || readG(PREFIX.pc) === true) flushPending(); };
    if (typeof window.addEventListener === 'function') window.addEventListener(SYNC_OK_EVENT, onSyncOk);

    if (isObj(scenario.deductionReveal)) mergeReveal(scenario.deductionReveal);

    const runtime = {
        recordVerdict,
        claimCell,
        claimRoute,
        claimFor,
        close,
        submitFinal,
        reconcileKOs,
        grantFact,
        setMark,
        markSeen,
        getState,
        runEffects,
        flushPending,
        announce,
        isLocked,
        strings: S,
        /** U1b replaces this with the idle-wait launch through the registry (S24). */
        openDebrief({ view = null } = {}) { runtime.pendingView = view; return false; },
        pendingView: null,
        uninstall() {
            installed = false;
            for (const [event, fn] of listeners) { try { events.off?.(event, fn); } catch (e) { /* gone */ } }
            listeners.length = 0;
            if (typeof window.removeEventListener === 'function') window.removeEventListener(SYNC_OK_EVENT, onSyncOk);
            for (const n of nodes) { try { n.remove ? n.remove() : n.parentNode?.removeChild(n); } catch (e) { /* gone */ } }
            nodes.length = 0;
            if (window.deductionRuntime === runtime) delete window.deductionRuntime;
        }
    };
    Object.defineProperty(runtime, 'case', { get: () => clone(kase) });
    window.deductionRuntime = runtime;
    return runtime;
}

export default installDeductionRuntime;
