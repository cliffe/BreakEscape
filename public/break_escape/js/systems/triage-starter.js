/**
 * Inbox triage starter: result globals, sync then emit, reopen re-emit
 * (05 "Bridging", N6, N7; 00 S3 and section 11 "Sync, then emit").
 *
 * startInboxTriageMinigame(lockable, options) opens the `inbox-triage` overlay
 * for the set named by lockable.scenarioData.minigameData.triageSetId. The
 * shared-file block in systems/minigame-starters.js (P3-W) imports it from
 * here, re-exports it and puts it on window.
 *
 * A round's result is saved like this (persistTriageResult):
 *   1. write <prefix>percent, <prefix>reportRate, <prefix>complete (and
 *      <prefix>pass when the set's outcome.passPercent is above 0, and
 *      <prefix>band, "<percent>:<scoreTriage bandKey>", when this round's percent
 *      is the one kept: readStoredResult and the CA end card read the headline
 *      from it, with no event of its own)
 *      through the shared writer with deferEmit, so nothing is emitted yet;
 *   2. await stateSync.syncConfirmed() (back-off, capped attempts, a 403 is
 *      final; a section the server refused counts as unconfirmed);
 *   3. only on true: emit global_variable_changed:<name> for the names whose
 *      value changed (complete last), then the done event inbox_triage_completed.
 * On false nothing is emitted. The held names are remembered, so the next
 * confirmed save of the same prefix (a "Try again" round) emits them even
 * though writing the same value again is not a change.
 *
 * <prefix>percent and <prefix>reportRate keep the best round's values
 * (a lower later round does not overwrite them). <prefix>complete means a round
 * was completed at any score. <prefix>pass means percent >= the pass mark and is
 * never cleared by a lower round; it is written only when the mark is above 0
 * (awareness sets, passPercent 0, no longer write it). The pass mark is the
 * host's after-check mark (window.breakEscapeConfig.awareness.passPercent) when
 * set, else the set's outcome.passPercent. Saves from before the 2026-10-31
 * rename hold <prefix>done instead of <prefix>complete; they still open
 * read-only, but nothing is re-emitted for them.
 *
 * Reopen: when <prefix>complete is already true and the conclusion task
 * (conclusionTaskId) is not completed, the starter awaits syncConfirmed() and
 * re-emits the complete events (and <prefix>pass when true), because the 30 s
 * timer or the pagehide flush may have carried them to the server before the tab
 * closed with nothing emitted. A pre or post set already complete opens
 * read-only (params.storedResult).
 *
 * What the minigame (P3-B) gets in its params:
 *   triageSetId, set, stage (effective), prefix, conclusionTaskId
 *   persistResult(result) -> Promise<{ confirmed, emitted }>
 *       call it when the result screen appears, so the notice shows there;
 *       if it is never called, the starter saves on complete(true) instead.
 *       Calling it again with the same result object does nothing new.
 *   storedResult  { percent, reportRate, headline, readOnly: true } or
 *       null: a pre/post reopen; show the result from it, no replay
 *   savingNotice  'Saving your result...'
 * and the starter calls minigame.setSavingState(state), when the minigame has
 * it and is still the open one, with 'saving' (show the notice), 'saved'
 * (hide it) or 'failed' (keep a line saying it will save on the next open).
 * When the overlay has closed, 'saving' falls back to a gameAlert.
 */

import { writeGlobal, emitGlobalEvents } from './global-writer.js';
import { bandKeyGlobal, storedHeadline, bandsFor, isCaughtVerdict, caughtVerdictsFor } from '../minigames/inbox-triage/triage-scoring.js';

export const TRIAGE_DONE_EVENT = 'inbox_triage_completed';
export const SAVING_NOTICE = 'Saving your result...';
export const CHECK_STAGES = ['pre', 'post'];
// Result globals in emit order (complete last). pass is written only when the
// set's passPercent is above 0; percent, reportRate and complete are always written.
const EMIT_ORDER = ['percent', 'reportRate', 'pass', 'complete'];

// Per prefix: names whose change event an unconfirmed save is still holding
const held = new Map();
// Per prefix: the tail of the save queue, so rounds save in order
const queue = new Map();
// Per result object: its save, so persistResult and onComplete save once
const saved = new WeakMap();
// Per prefix: a reopen re-emit in progress
const reemits = new Map();

const win = () => (typeof window !== 'undefined' ? window : {});

/** The host's awareness settings (window.breakEscapeConfig.awareness), or {}. */
function hostAwareness() {
    const a = win().breakEscapeConfig?.awareness;
    return a && typeof a === 'object' ? a : {};
}

/** The host after-check pass mark (1-100), or null when none is set. */
export function hostPassPercent() {
    const v = hostAwareness().passPercent;
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

/** Whether the host wants the result percent shown. Default yes; only a host false hides it. */
export function showResultSetting() {
    return hostAwareness().showResult !== false;
}

/**
 * The pass mark that applies to a set: the host's after-check mark when it is set
 * (it wins over the set's own), else the set's outcome.passPercent, else 0.
 */
export function effectivePassPercent(set) {
    const host = hostPassPercent();
    if (host !== null) return host;
    const own = set?.outcome?.passPercent;
    return typeof own === 'number' && Number.isFinite(own) ? own : 0;
}

function defaults(deps = {}) {
    const w = win();
    return {
        stateSync: deps.stateSync !== undefined ? deps.stateSync : w.stateSync,
        globals: deps.globals || w.gameState?.globalVariables || null,
        objectives: deps.objectives !== undefined ? deps.objectives : w.objectivesManager,
        emit: deps.emit || ((event, data) => w.eventDispatcher?.emit(event, data)),
        write: deps.write || writeGlobal,
        emitGlobals: deps.emitGlobals || emitGlobalEvents,
        onSaving: deps.onSaving || null
    };
}

/** The effective stage: the launch parameter, else the set's own, else mission. */
export function effectiveStage(set, stage) {
    return stage || set?.stage || 'mission';
}

/** outcome.setGlobalPrefix with {stage} replaced, or null when the set has none. */
export function resolvePrefix(set, stage) {
    const raw = set?.outcome?.setGlobalPrefix;
    if (typeof raw !== 'string' || !raw) return null;
    return raw.split('{stage}').join(effectiveStage(set, stage));
}

/**
 * The result global names for a prefix: percent, reportRate, complete always,
 * pass for the sets whose passPercent is above 0, plus the pre-rename `done`
 * name read for old saves.
 */
export function triageGlobalNames(prefix) {
    return {
        percent: `${prefix}percent`,
        reportRate: `${prefix}reportRate`,
        complete: `${prefix}complete`,
        pass: `${prefix}pass`,
        band: bandKeyGlobal(prefix),
        legacyDone: `${prefix}done`
    };
}

/** True when a round is recorded: <prefix>complete, or the pre-rename <prefix>done in an old save. */
function isRoundComplete(globals, n) {
    return globals[n.complete] === true || globals[n.legacyDone] === true;
}

/**
 * outcome.messageGlobals as [messageId, globalName] pairs: only string-to-string entries, so a set
 * without the option (or with a malformed one) gives []. Names are never prefixed.
 */
export function messageGlobalPairs(set) {
    const m = set?.outcome?.messageGlobals;
    if (!m || typeof m !== 'object' || Array.isArray(m)) return [];
    return Object.entries(m).filter(([id, name]) => id && typeof name === 'string' && name);
}

/**
 * outcome.messageCaughtVerdicts[messageId]: the verdicts that count as caught for that one message,
 * or null for the default. Only 'report', 'delete' and 'verify' are kept (a Trust is never a catch);
 * a missing, malformed or empty-after-filtering entry gives null. A key message whose lesson is
 * "report it" (a genuine colleague's breach notice, a ransom screen) lists ['report'] or
 * ['report', 'verify'], so a Delete does not read as caught to the host (build review W2 M1).
 */
export function messageCaughtVerdicts(set, messageId) {
    return caughtVerdictsFor(set?.outcome?.messageCaughtVerdicts, messageId);
}

/**
 * Whether the learner's verdict on a listed message counts as caught: the message's own
 * outcome.messageCaughtVerdicts list when the set has one, else the scorer's own test
 * (isCaughtVerdict, a phish answered Report, Delete or Verify). A message with no answer is false.
 */
export function messageCaught(result, messageId, set = null) {
    const a = Array.isArray(result?.answers) ? result.answers.find(x => x && x.id === messageId) : null;
    if (!a) return false;
    const only = messageCaughtVerdicts(set, messageId);
    return isCaughtVerdict(a.verdict, only);
}

/** The set with this id from scenario.social.triageSets, or null. */
export function findTriageSet(setId, scenario = win().gameScenario) {
    const sets = scenario?.social?.triageSets;
    if (!Array.isArray(sets) || !setId) return null;
    return sets.find(s => s?.id === setId) || null;
}

/** Whether the task is completed in the objectives manager (00 section 11). */
export function isTaskCompleted(taskId, objectives = win().objectivesManager) {
    return objectives?.taskIndex?.[taskId]?.status === 'completed';
}

/** The stored result for a reopen, built from the globals, or null when not done. */
export function readStoredResult(set, prefix, globals = win().gameState?.globalVariables) {
    if (!prefix || !globals) return null;
    const n = triageGlobalNames(prefix);
    if (!isRoundComplete(globals, n)) return null;
    const percent = typeof globals[n.percent] === 'number' ? globals[n.percent] : 0;
    return {
        percent,
        reportRate: typeof globals[n.reportRate] === 'number' ? globals[n.reportRate] : 0,
        // The band key saved with the round (a trusted trap caps a high percent), else the band for the percent
        headline: storedHeadline(globals, prefix, percent, bandsFor(set?.bands, set?.scoringProfile)),
        readOnly: true
    };
}

function heldFor(prefix) {
    let names = held.get(prefix);
    if (!names) {
        names = new Set();
        held.set(prefix, names);
    }
    return names;
}

/**
 * Build the events to emit after a confirmed sync, in EMIT_ORDER, valued
 * from the globals as they are now. `extra` adds names regardless of a change
 * (a reopen, or a conclusion task still open).
 */
function eventsFor(prefix, globals, names, set = null) {
    const n = triageGlobalNames(prefix);
    const events = [];
    const push = (name) => events.push({ event: `global_variable_changed:${name}`, data: { name, value: globals[name] } });
    for (const f of EMIT_ORDER) {
        if (f === 'complete') {
            // outcome.messageGlobals: before complete, so a mapping on complete sees them
            for (const [, name] of messageGlobalPairs(set)) if (names.has(name)) push(name);
        }
        if (names.has(n[f])) push(n[f]);
    }
    return events;
}

/** The done globals a reopen re-emits: pass when it is true, then complete. */
function doneNames(prefix, globals, set = null) {
    const n = triageGlobalNames(prefix);
    const names = new Set();
    if (globals[n.pass] === true) names.add(n.pass);
    for (const [, name] of messageGlobalPairs(set)) if (globals[name] === true) names.add(name);
    if (globals[n.complete] === true) names.add(n.complete);
    return names;
}

function doneEventData(ctx, prefix, globals, extra = {}) {
    const n = triageGlobalNames(prefix);
    return {
        setId: ctx.set?.id ?? null,
        stage: effectiveStage(ctx.set, ctx.stage),
        prefix,
        percent: globals[n.percent],
        reportRate: globals[n.reportRate],
        ...extra
    };
}

async function confirm(d, onRetry) {
    if (!d.stateSync || typeof d.stateSync.syncConfirmed !== 'function') {
        // No server to wait for (no stateSync on this page): nothing to gate
        console.warn('[triage] stateSync.syncConfirmed is not available; emitting without a confirmed save');
        return true;
    }
    try {
        return (await d.stateSync.syncConfirmed({ onRetry })) === true;
    } catch (e) {
        console.error('[triage] syncConfirmed failed:', e);
        return false;
    }
}

async function saveRound(result, ctx, d) {
    const prefix = ctx.prefix;
    const globals = d.globals;
    const n = triageGlobalNames(prefix);
    // The host's after-check pass mark wins over the set's own (05, Phase 6).
    const passPercent = effectivePassPercent(ctx.set);
    let percent = typeof result.percent === 'number' ? result.percent : 0;
    let reportRate = typeof result.reportRate === 'number' ? result.reportRate : 0;
    // The scorer's band key (scoreTriage bandKey): this round's headline band, caps included.
    const bandKey = typeof result.bandKey === 'string' && /^[0-9.-]{1,8}z?$/.test(result.bandKey) ? result.bandKey : null;
    let roundKept = true;
    // A later round that scores lower keeps the best round's percent and reportRate
    // (a tie keeps the earlier round), as <prefix>pass is never cleared.
    if (isRoundComplete(globals, n) && typeof globals[n.percent] === 'number' && globals[n.percent] >= percent) {
        percent = globals[n.percent];
        if (typeof globals[n.reportRate] === 'number') reportRate = globals[n.reportRate];
        roundKept = false; // the kept round's key (or none, for an older save) stays with its percent
    }

    const names = heldFor(prefix);
    const writes = [[n.percent, percent], [n.reportRate, reportRate]];
    // <prefix>band: one short string ("90:60", the percent it was scored with and the band key),
    // written beside percent only by the round whose percent is kept, so it goes up once as a
    // one-key delta and never grows. The percent in it lets a reader skip a key that does not
    // belong to the saved percent. No event: nothing maps it.
    if (roundKept && bandKey !== null) d.write(n.band, `${percent}:${bandKey}`, { deferEmit: true });
    // <prefix>pass only when a pass mark applies (above 0): the host's after-check mark
    // when set, else the set's own. With no mark a check has no pass/fail. Never cleared.
    if (passPercent > 0) writes.push([n.pass, globals[n.pass] === true || percent >= passPercent]);
    // outcome.messageGlobals: one boolean per listed message, before complete in the same batch.
    // True once caught in any round and never cleared by a later, lower one (as pass is not).
    // Sticky is safe for ca03 (checked 28 Nov; other sets that name a global here were not): its triage
    // round runs once. nextStage() (episode-model.js) never offers a stage already in `done`, a triage with
    // passPercent 0 has result.pass true so no "Try again" button (inbox-triage-minigame.js, tri-again),
    // and a reload mid-round restores the verdicts already given (restoreAnswers), so a message that was
    // caught cannot be answered a second time. If a set ever allows a replay, the latest verdict must decide.
    for (const [messageId, name] of messageGlobalPairs(ctx.set)) {
        writes.push([name, globals[name] === true || messageCaught(result, messageId, ctx.set)]);
    }
    writes.push([n.complete, true]);
    for (const [name, value] of writes) {
        const r = d.write(name, value, { deferEmit: true });
        for (const ev of r?.events || []) names.add(ev.data?.name ?? name);
    }

    let notified = false;
    const onRetry = (i) => {
        if (!notified) d.onSaving?.('saving', i);
        notified = true;
    };
    const confirmed = await confirm(d, onRetry);
    if (!confirmed) {
        d.onSaving?.('failed');
        return { confirmed: false, emitted: [] };
    }

    // A conclusion task still open gets the done globals again, as a reopen would
    if (ctx.conclusionTaskId && !isTaskCompleted(ctx.conclusionTaskId, d.objectives)) {
        for (const name of doneNames(prefix, globals, ctx.set)) names.add(name);
    }
    const events = eventsFor(prefix, globals, names, ctx.set);
    names.clear();
    d.emitGlobals(events);
    d.emit(TRIAGE_DONE_EVENT, doneEventData(ctx, prefix, globals, { reemit: false }));
    if (notified) d.onSaving?.('saved');
    return { confirmed: true, emitted: events.map(e => e.data.name) };
}

/**
 * Save one completed round: write with deferEmit, await a confirmed sync, then
 * emit. Rounds of the same prefix save in order. The same result object saves
 * once, however many times this is called.
 *
 * @param {Object} result  The minigame's gameResult (percent, reportRate, ...)
 * @param {Object} ctx     { set, stage, prefix, conclusionTaskId }
 * @param {Object} [deps]  Test seams: stateSync, globals, objectives, emit,
 *                         write, emitGlobals, onSaving(state)
 * @returns {Promise<{confirmed:boolean, emitted:string[], skipped?:string}>}
 */
export function persistTriageResult(result, ctx = {}, deps = {}) {
    if (!result || typeof result !== 'object' || result.aborted) {
        return Promise.resolve({ confirmed: false, emitted: [], skipped: 'aborted' });
    }
    if (saved.has(result)) return saved.get(result);
    const d = defaults(deps);
    if (!ctx.prefix || !d.globals) {
        console.warn('[triage] No outcome.setGlobalPrefix or no gameState: the result is not saved');
        const none = Promise.resolve({ confirmed: false, emitted: [], skipped: 'no-prefix' });
        saved.set(result, none);
        return none;
    }
    const prev = queue.get(ctx.prefix) || Promise.resolve();
    const run = prev.catch(() => {}).then(() => saveRound(result, ctx, d));
    queue.set(ctx.prefix, run);
    run.finally(() => { if (queue.get(ctx.prefix) === run) queue.delete(ctx.prefix); }).catch(() => {});
    saved.set(result, run);
    return run;
}

/**
 * Reopen: when <prefix>complete is true and the conclusion task is not completed,
 * await a confirmed sync and re-emit the done globals (pass when true, then
 * complete) and the done event. One re-emit per prefix at a time.
 *
 * @returns {Promise<{confirmed:boolean, emitted:string[], skipped?:string}>}
 */
export function reemitTriageDone(ctx = {}, deps = {}) {
    const d = defaults(deps);
    const prefix = ctx.prefix;
    const globals = d.globals;
    if (!prefix || !globals) return Promise.resolve({ confirmed: false, emitted: [], skipped: 'no-prefix' });
    if (globals[triageGlobalNames(prefix).complete] !== true) {
        return Promise.resolve({ confirmed: false, emitted: [], skipped: 'not-done' });
    }
    if (!ctx.conclusionTaskId) return Promise.resolve({ confirmed: false, emitted: [], skipped: 'no-task' });
    if (isTaskCompleted(ctx.conclusionTaskId, d.objectives)) {
        return Promise.resolve({ confirmed: false, emitted: [], skipped: 'task-completed' });
    }
    if (reemits.has(prefix)) return reemits.get(prefix);

    const run = (async () => {
        let notified = false;
        const confirmed = await confirm(d, (i) => {
            if (!notified) d.onSaving?.('saving', i);
            notified = true;
        });
        if (!confirmed) {
            d.onSaving?.('failed');
            return { confirmed: false, emitted: [] };
        }
        // The task may have completed while the sync was retrying
        if (isTaskCompleted(ctx.conclusionTaskId, d.objectives)) {
            if (notified) d.onSaving?.('saved');
            return { confirmed: true, emitted: [], skipped: 'task-completed' };
        }
        const names = doneNames(prefix, globals, ctx.set);
        for (const name of names) heldFor(prefix).delete(name);
        const events = eventsFor(prefix, globals, names, ctx.set);
        d.emitGlobals(events);
        d.emit(TRIAGE_DONE_EVENT, doneEventData(ctx, prefix, globals, { reemit: true }));
        if (notified) d.onSaving?.('saved');
        return { confirmed: true, emitted: events.map(e => e.data.name) };
    })();
    reemits.set(prefix, run);
    run.finally(() => reemits.delete(prefix)).catch(() => {});
    return run;
}

/**
 * EC1 gate B D2: re-emit global_variable_changed:<prefix>complete for a round whose save reached
 * the server with no event (every confirmed-save retry failed, but the pagehide keepalive flush
 * landed). The caller decides the event never fired (the episode runner: kit_defend_done still
 * false). Awaits a confirmed sync first, as a save does. Does nothing when <prefix>complete is not
 * true, or while a save of the same prefix is queued (that save emits on its own confirm);
 * `ctx.stillNeeded()` is asked again after the sync, so an emit that happened meanwhile is not
 * doubled. Shares the reopen re-emit's in-flight slot, so the two never run together.
 *
 * @param {Object} ctx  { prefix, stillNeeded?(), set? } (set: for outcome.messageGlobals)
 * @returns {Promise<{confirmed:boolean, emitted:string[], skipped?:string}>}
 */
export function reemitTriageComplete(ctx = {}, deps = {}) {
    const d = defaults(deps);
    const prefix = ctx.prefix;
    const globals = d.globals;
    const none = (skipped, confirmed = false) => ({ confirmed, emitted: [], skipped });
    if (!prefix || !globals) return Promise.resolve(none('no-prefix'));
    const n = triageGlobalNames(prefix);
    if (globals[n.complete] !== true) return Promise.resolve(none('not-done'));
    if (queue.has(prefix)) return Promise.resolve(none('saving'));
    if (reemits.has(prefix)) return reemits.get(prefix);
    const needed = () => typeof ctx.stillNeeded !== 'function' || ctx.stillNeeded() === true;

    const run = (async () => {
        if (!(await confirm(d))) return none('unconfirmed');
        if (queue.has(prefix) || globals[n.complete] !== true || !needed()) return none('not-needed', true);
        // The message globals that are true go first (outcome.messageGlobals), then complete; the
        // runner passes ctx.set. Without it, or without the option, only complete is re-emitted.
        const names = new Set([n.complete]);
        for (const [, name] of messageGlobalPairs(ctx.set)) if (globals[name] === true) names.add(name);
        for (const name of names) heldFor(prefix).delete(name);
        const events = eventsFor(prefix, globals, names, ctx.set);
        d.emitGlobals(events);
        return { confirmed: true, emitted: events.map(e => e.data.name) };
    })();
    reemits.set(prefix, run);
    run.finally(() => reemits.delete(prefix)).catch(() => {});
    return run;
}

/** Whether a finished check's result can be shown again (the episode runner's "See your result"). */
export function hasStoredCheckResult(set, launchStage) {
    const { stage, prefix } = saveContextFor(set, launchStage);
    return CHECK_STAGES.includes(stage) && !!readStoredResult(set, prefix);
}

// The episode runner reaches this through window (as it reaches startInboxTriageMinigame), so it
// shares this module's save queue and in-flight slot without a static import of its own.
if (typeof window !== 'undefined') {
    window.reemitTriageComplete = reemitTriageComplete;
    window.saveTriageResultFor = saveTriageResultFor;   // E1b: the episode runner's desk finish
    window.effectivePassPercent = effectivePassPercent; // E1a: the pass mark the runner scores with
    window.hasStoredCheckResult = hasStoredCheckResult;
}

// ---------------------------------------------------------------------------------------------
// Mid-round resume at a workstation (backlog "Mid-round save for room triage workstations").
// Per-viewer localStorage only, as dusting's resume (dusting-model.js): never synced, no global.
// One entry per game + workstation + set + stage, holding only the player's own locked answers
// (the minigame's answer records: id, verdict, ticked flags, ms, action, rang...) and the message
// they had open. Never the truth, a score or anything about a message not yet answered. A changed
// set (its JSON hash) drops the entry; so does a Restart (Start over clears it through
// clearTriageRounds in ui/session-restart-confirm.js; a host Restart is caught by the globals
// count going down). Every storage call is wrapped: no storage, no resume.
// The episode runner keeps its own resume (defendProgress) and never uses this one.
// ---------------------------------------------------------------------------------------------
export const TRIAGE_PROGRESS_PREFIX = 'breakEscape.triage.';
export const TRIAGE_PROGRESS_INDEX = 'breakEscape.triage.index';
export const TRIAGE_PROGRESS_MAX_ENTRIES = 8;
export const TRIAGE_PROGRESS_MAX_CHARS = 12000;
export const RESUMED_NOTICE = 'Picked up where you left off.';
const ANSWER_KEYS = ['id', 'verdict', 'action', 'flags', 'ms', 'unflagged', 'none', 'sheetless', 'rang'];

const keyPart = (v) => encodeURIComponent(String(v ?? ''));

export function triageProgressKey(gameId, deskId, setId, stage) {
    return `${TRIAGE_PROGRESS_PREFIX}${keyPart(gameId == null ? 'local' : gameId)}.${keyPart(deskId || 'desk')}.${keyPart(setId)}.${keyPart(stage)}`;
}

/** FNV-1a over the set's JSON: a different set (an edited scenario) gives a different value. */
export function triageSetSignature(set) {
    let text = '';
    try { text = JSON.stringify(set) || ''; } catch (e) { text = String(set?.id || ''); }
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
}

function progressStorage() {
    try { return win().localStorage || null; } catch (e) { return null; }
}

function globalsCount(globals) {
    return globals && typeof globals === 'object' ? Object.keys(globals).length : 0;
}

/** The answer records cut down to the fields the minigame restores (the player's own choices only). */
export function cleanTriageAnswers(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const a of list) {
        if (!a || typeof a !== 'object' || typeof a.id !== 'string' || typeof a.verdict !== 'string') continue;
        const o = {};
        for (const k of ANSWER_KEYS) if (a[k] !== undefined) o[k] = a[k];
        if (Array.isArray(o.flags)) o.flags = o.flags.filter((x) => typeof x === 'string'); else o.flags = [];
        if (o.rang !== undefined) o.rang = Array.isArray(o.rang) ? o.rang.filter((x) => typeof x === 'string') : [];
        if (!Number.isFinite(o.ms)) o.ms = 0;
        out.push(o);
    }
    return out;
}

function validTriageEntry(o) {
    return !!o && typeof o === 'object' && o.v === 1 && typeof o.set === 'string' && typeof o.sig === 'string'
        && Array.isArray(o.a) && (o.at === null || typeof o.at === 'string') && Number.isInteger(o.gk);
}

/** Saves the entry; false when storage is missing, throws, or the entry is over the size bound. */
export function saveTriageProgress(key, entry, storage = progressStorage()) {
    if (!storage || !key || !validTriageEntry(entry)) return false;
    try {
        const text = JSON.stringify(entry);
        if (text.length > TRIAGE_PROGRESS_MAX_CHARS) return false;
        storage.setItem(key, text);
        let index = [];
        try { index = JSON.parse(storage.getItem(TRIAGE_PROGRESS_INDEX) || '[]'); } catch (e) { index = []; }
        if (!Array.isArray(index)) index = [];
        index = index.filter((k) => k !== key); index.push(key);
        while (index.length > TRIAGE_PROGRESS_MAX_ENTRIES) { try { storage.removeItem(index.shift()); } catch (e) { /* ignore */ } }
        storage.setItem(TRIAGE_PROGRESS_INDEX, JSON.stringify(index));
        return true;
    } catch (e) { return false; }
}

export function loadTriageProgress(key, storage = progressStorage()) {
    if (!storage || !key) return null;
    try {
        const raw = storage.getItem(key);
        if (!raw || raw.length > TRIAGE_PROGRESS_MAX_CHARS) return null;
        const o = JSON.parse(raw);
        return validTriageEntry(o) ? o : null;
    } catch (e) { return null; }
}

/** Removes one entry and its index record. Safe with storage missing or throwing. */
export function clearTriageProgress(key, storage = progressStorage()) {
    if (!storage || !key) return;
    try { storage.removeItem(key); } catch (e) { /* ignore */ }
    try {
        const index = JSON.parse(storage.getItem(TRIAGE_PROGRESS_INDEX) || '[]');
        if (Array.isArray(index)) storage.setItem(TRIAGE_PROGRESS_INDEX, JSON.stringify(index.filter((k) => k !== key)));
    } catch (e) { /* ignore */ }
}

/** Private browsing and blocked storage throw on write: no resume then, so nothing claims to save. */
function storageWritable(storage) {
    try { storage.setItem(`${TRIAGE_PROGRESS_PREFIX}probe`, '1'); storage.removeItem(`${TRIAGE_PROGRESS_PREFIX}probe`); return true; } catch (e) { return false; }
}

// ---------------------------------------------------------------------------------------------
// A finished check's choices, so a reopen can redraw the feedback on each message. Per-viewer
// localStorage only, the latest result per game, set and stage (a game record belongs to one player,
// so a second player on a shared PC has another key). It holds the learner's choices and ticks: no message text, no
// names, no score. The server's saved result is what the screen shows; these are only used when
// they score to the same result (inbox-triage-minigame.js _restoreChoices).
// ---------------------------------------------------------------------------------------------
export const TRIAGE_CHOICES_PREFIX = 'breakEscape.triageResult.';
export const TRIAGE_CHOICES_INDEX = 'breakEscape.triageResult.index';
const CHOICE_KEYS = ['id', 'verdict', 'action', 'flags', 'none', 'unflagged', 'sheetless', 'rang'];

export const triageChoicesKey = (gameId, setId, stage) =>
    `${TRIAGE_CHOICES_PREFIX}${keyPart(gameId)}.${keyPart(setId)}.${keyPart(stage)}`;

function cleanChoices(list) {
    return cleanTriageAnswers(list).map((a) => Object.fromEntries(CHOICE_KEYS.filter((k) => a[k] !== undefined).map((k) => [k, a[k]])));
}

export function clearTriageChoices(gameId, setId, stage, storage = progressStorage()) {
    if (gameId == null) return;
    try { storage?.removeItem(triageChoicesKey(gameId, setId, stage)); } catch (e) { /* blocked: nothing to clear */ }
}

/** Keeps the latest finished round of this set and stage. False when it could not be written. */
export function saveTriageChoices(gameId, { set, stage, answers } = {}, storage = progressStorage()) {
    if (gameId == null || !storage || !set?.id) return false;
    clearTriageChoices(gameId, set.id, stage, storage); // a failed write must not leave the earlier attempt behind
    try {
        const key = triageChoicesKey(gameId, set.id, stage);
        const text = JSON.stringify({ v: 1, set: set.id, sig: triageSetSignature(set), stage, a: cleanChoices(answers) });
        if (text.length > TRIAGE_PROGRESS_MAX_CHARS) return false;
        let index = [];
        try { index = JSON.parse(storage.getItem(TRIAGE_CHOICES_INDEX) || '[]'); } catch (e) { index = []; }
        if (!Array.isArray(index)) index = [];
        index = index.filter((k) => k !== key); index.push(key);
        while (index.length > TRIAGE_PROGRESS_MAX_ENTRIES) { try { storage.removeItem(index.shift()); } catch (e) { /* ignore */ } }
        storage.setItem(TRIAGE_CHOICES_INDEX, JSON.stringify(index));
        storage.setItem(key, text); // after the index, which a Restart reads to find every entry
        return true;
    } catch (e) { return false; }
}

/** This game's kept choices for this set and stage as they stand now, or null. */
export function loadTriageChoices(gameId, set, stage, storage = progressStorage()) {
    if (gameId == null || !storage || !set?.id) return null;
    try {
        const raw = storage.getItem(triageChoicesKey(gameId, set.id, stage));
        if (!raw || raw.length > TRIAGE_PROGRESS_MAX_CHARS) return null;
        const o = JSON.parse(raw);
        if (o?.v !== 1 || o.set !== set.id || o.stage !== stage || o.sig !== triageSetSignature(set)) return null;
        const answers = cleanChoices(o.a);
        return answers.length ? answers : null;
    } catch (e) { return null; }
}

/**
 * The resume wiring for one workstation round: { restoreAnswers, restoreSelectedId, onProgress,
 * onOpenMessage, clear }, or null when there is no usable storage. A saved entry is used only when it is for this set as it stands now and
 * the game has not been reset since (the globals count never drops within a run); otherwise it is
 * dropped and the round starts clean.
 */
export function triageResumeFor({ gameId, deskId, set, stage, globals, storage = progressStorage() } = {}) {
    if (!storage || !set || typeof set.id !== 'string' || !storageWritable(storage)) return null;
    const key = triageProgressKey(gameId, deskId, set?.id, stage);
    const sig = triageSetSignature(set);
    const g = () => (typeof globals === 'function' ? globals() : globals);
    let entry = loadTriageProgress(key, storage);
    if (entry && (entry.set !== set?.id || entry.sig !== sig || globalsCount(g()) < entry.gk)) {
        clearTriageProgress(key, storage);
        entry = null;
    }
    let answers = entry ? cleanTriageAnswers(entry.a) : [];
    let at = entry ? entry.at : null;
    const write = () => {
        if (!answers.length) { clearTriageProgress(key, storage); return; }
        saveTriageProgress(key, { v: 1, set: set.id, sig, gk: globalsCount(g()), at, a: answers, t: Date.now() }, storage);
    };
    return {
        key,
        restoreAnswers: answers.length ? answers : null,
        restoreSelectedId: answers.length ? at : null,
        // The minigame hands over every locked answer, and the set they belong to: a "Try the other
        // set" round is for another set and is not kept (reopening starts this desk's own set).
        onProgress: (list, setId) => {
            if (setId !== undefined && setId !== set.id) { answers = []; clearTriageProgress(key, storage); return; }
            answers = cleanTriageAnswers(list);
            write();
        },
        onOpenMessage: (id) => {
            if (typeof id !== 'string') return;
            at = id;
            if (answers.length) write();
        },
        // The round reached its result: the next round here (a Try again) starts clean and saves afresh.
        clear: () => { answers = []; at = null; clearTriageProgress(key, storage); }
    };
}

/**
 * Tell the open triage overlay about the save, or fall back to an alert when
 * it has closed (the save outlives the overlay).
 */
function savingNotifier(params) {
    return (state) => {
        const w = win();
        // A1: a card waiting on the save (the episode runner's saving card) falls back as soon as the save gives up
        if (state === 'failed') { try { w.eventDispatcher?.emit?.('triage_save_failed', {}); } catch (e) { /* no dispatcher */ } }
        const mg = w.MinigameFramework?.currentMinigame;
        if (mg && mg.params === params && typeof mg.setSavingState === 'function') {
            try { mg.setSavingState(state); } catch (e) { console.warn('[triage] setSavingState failed:', e); }
            return;
        }
        if (state === 'saving') w.gameAlert?.(SAVING_NOTICE, 'info', 'Inbox triage', 3000);
    };
}

/**
 * The context a round saves under: `{ set, stage, prefix, conclusionTaskId }`. The one place it is
 * built, for the overlay's own saves and for saveTriageResultFor (E1b).
 */
function saveContextFor(set, launchStage, conclusionTaskId = null) {
    const stage = effectiveStage(set, launchStage);
    return { set, stage, prefix: resolvePrefix(set, stage), conclusionTaskId: conclusionTaskId || null };
}

/**
 * Save a finished round that did not run in the triage overlay (E1b: the episode runner's desk
 * finish scores the round itself). The same save as the overlay's: percent, reportRate, band, the
 * message globals and complete go as one deferred batch, then a confirmed sync, then the events.
 * The runner reaches it through window (as it reaches startInboxTriageMinigame).
 *
 * @param {Object} spec    { set, stage?, conclusionTaskId? }: stage is the launch stage, as `options.stage`
 * @param {Object} result  the round's result (buildTriageResult)
 * @param {Object} [deps]  test seams, as persistTriageResult's
 */
export function saveTriageResultFor(spec = {}, result, deps = {}) {
    const ctx = saveContextFor(spec.set, spec.stage, spec.conclusionTaskId);
    // No overlay is open on a desk finish, so the default is savingNotifier's alert fallback (a fresh
    // params object never matches an open minigame).
    return persistTriageResult(result, ctx, { ...deps, onSaving: deps.onSaving || savingNotifier({}) });
}

/**
 * Open the inbox triage overlay (05 N7, modelled on startSiemMinigame).
 *
 * @param {Object} lockable  The triage-workstation sprite; its
 *                           scenarioData.minigameData holds triageSetId and,
 *                           for a shell, conclusionTaskId
 * @param {Object} [options] { stage, conclusionTaskId, triageSetId, set,
 *                           skin, debriefFollows, onComplete(success, result) }
 *                           set: a ready-made set object used in place of the lookup;
 *                           skin: 'awareness' gives the overlay the awareness skin
 *                           (the Report button's positive animation); a workstation can ask
 *                           for it with minigameData.skin, and options.skin wins
 */
export function startInboxTriageMinigame(lockable, options = {}) {
    const w = win();
    const callback = typeof options.onComplete === 'function' ? options.onComplete : null;
    if (!w.MinigameFramework) {
        console.error('MinigameFramework not available');
        w.gameAlert?.('Triage workstation unavailable.', 'error', 'Error', 3000);
        callback?.(false, { reason: 'framework_unavailable' });
        return null;
    }
    if (!w.MinigameFramework.mainGameScene) {
        w.MinigameFramework.init(w.game);
    }

    const data = lockable?.scenarioData?.minigameData || {};
    // options.set: a ready-made set (the episode runner's defend set with the role swap's
    // calls merged in, 11 N15). It is used as given; its id names the set.
    const given = options.set && typeof options.set === 'object' && !Array.isArray(options.set) ? options.set : null;
    const triageSetId = given?.id || options.triageSetId || data.triageSetId;
    const set = given || findTriageSet(triageSetId);
    if (!set) {
        console.error(`[triage] Unknown triageSetId "${triageSetId}"`);
        w.gameAlert?.('This workstation has no inbox to sort.', 'error', 'Error', 3000);
        callback?.(false, { reason: 'unknown_set' });
        return null;
    }
    const launchStage = options.stage || data.stage;
    const conclusionTaskId = options.conclusionTaskId || data.conclusionTaskId || null;
    const ctx = saveContextFor(set, launchStage, conclusionTaskId);
    const { stage, prefix } = ctx;
    // "Try the other set" (training) finishes a round of the paired set, which
    // has its own outcome: save under that set's prefix
    const ctxFor = (result) => {
        if (!result?.setId || result.setId === set.id) return ctx;
        const other = findTriageSet(result.setId);
        if (!other) return ctx;
        return saveContextFor(other, launchStage, conclusionTaskId);
    };

    const stored = readStoredResult(set, prefix);
    const readOnly = CHECK_STAGES.includes(stage) && !!stored; // first-attempt guard
    // reviewOnly (See your result): the stored result or nothing, never a new round
    if (options.reviewOnly && !readOnly) return null;
    // A workstation's own round resumes after a reload, a closed tab or a closed overlay (per-viewer
    // localStorage, triageResumeFor). Not when the launcher brings its own resume (the episode
    // runner's onProgress / restoreAnswers) or for a read-only reopen.
    const ownResume = typeof options.onProgress === 'function' || Array.isArray(options.restoreAnswers);
    // A finished check's choices: kept for its reopen, dropped when a new attempt starts
    const gameId = w.breakEscapeConfig?.gameId;
    if (!readOnly) clearTriageChoices(gameId, set.id, stage);
    const resume = !ownResume && !readOnly ? triageResumeFor({
        gameId,
        deskId: lockable?.scenarioData?.id || lockable?.objectId || lockable?.name || null,
        set,
        stage,
        globals: () => w.gameState?.globalVariables
    }) : null;

    const params = {
        title: lockable?.scenarioData?.name || set.title || 'Inbox triage',
        lockable,
        requiresKeyboardInput: true, // socialOverlayParams' two keys, without its import chain
        disableClose: true,
        triageSetId,
        set,
        stage,
        prefix,
        conclusionTaskId,
        readOnly,
        storedResult: readOnly ? stored : null,
        storedAnswers: readOnly ? loadTriageChoices(gameId, set, stage) : null,
        keepChoices: !readOnly && CHECK_STAGES.includes(stage) ? (answers, setId) => {
            if (setId === set.id) saveTriageChoices(gameId, { set, stage, answers });
        } : null,
        onNewAttempt: () => clearTriageChoices(gameId, set.id, stage),
        savingNotice: SAVING_NOTICE,
        // Host awareness settings (Phase 6): the after-check pass mark (null when none) and whether
        // to show the result percent. The debrief reads both; the save path prefers the pass mark.
        hostPassPercent: hostPassPercent(),
        showResult: showResultSetting(),
        // The launcher's skin wins; otherwise the workstation's minigameData.skin ('awareness' is the
        // only skin). Neither set: no skin, as before.
        skin: (options.skin !== undefined ? options.skin : data.skin) === 'awareness' ? 'awareness' : null,
        // The episode runner: a debrief follows this round (inbox-triage-minigame.js _genuineSummary).
        debriefFollows: options.debriefFollows === true,
        // D227: the episode runner's timing trims (compact tell rows, no sheet after a Trust) and
        // the folded result card. Only the episode runner passes them; every other caller is unchanged.
        episodeTrims: options.episodeTrims === true,
        foldResult: options.foldResult === true,
        // The episode runner opened a check without its launch card (the brief says what it said).
        answersRecorded: options.answersRecorded === true,
        // item 8: optional per-verdict save/restore so a reload mid-round resumes. Present only
        // when the launcher (the episode runner) supplies them; every other caller is unchanged.
        onProgress: typeof options.onProgress === 'function' ? options.onProgress : (resume ? resume.onProgress : null),
        restoreAnswers: Array.isArray(options.restoreAnswers) ? options.restoreAnswers : (resume ? resume.restoreAnswers : null),
        // The workstation resume only: the message that was open, and one plain line on the resumed round.
        restoreSelectedId: resume ? resume.restoreSelectedId : null,
        onOpenMessage: resume ? resume.onOpenMessage : null,
        resumeNotice: resume ? RESUMED_NOTICE : null,
        onComplete: (success, result) => {
            if (success && result && !result.aborted) resume?.clear();
            if (!success || !result || result.aborted) {
                callback?.(false, result);
                return;
            }
            if (readOnly) { // nothing replayed, nothing overwritten
                callback?.(success, result);
                return;
            }
            persistTriageResult(result, ctxFor(result), { onSaving: notify });
            callback?.(success, result);
        }
    };
    const notify = savingNotifier(params);
    params.persistResult = (result) => {
        resume?.clear(); // the round has its result: a reload now (or a Try again) starts clean
        return persistTriageResult(result, ctxFor(result), { onSaving: notify });
    };

    // Reopen re-emits: complete reached the server earlier, the task did not complete
    if (stored && !options.reviewOnly && conclusionTaskId && !isTaskCompleted(conclusionTaskId)) {
        reemitTriageDone(ctx, { onSaving: notify });
    }

    w.MinigameFramework.startMinigame('inbox-triage', null, params);
    return params;
}

/** Test seam: forget held names, queued saves and re-emits. */
export function _resetTriageStarterForTests() {
    held.clear();
    queue.clear();
    reemits.clear();
}

export default startInboxTriageMinigame;
