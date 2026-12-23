/**
 * Pretext call driver (06 §6, N2, N3, N7–N9; 00 §8, S3, S5).
 *
 * Attaches to person-chat and phone-chat when the chat was opened with
 * `params.pretextCallId`. It is the engine half of a pretext call: it binds the
 * two ink externals the call uses (`pretext_say`, `pretext_ask`), reuses the
 * social-influence write path for every influence move, keeps a reload-safe
 * `PretextSession` at `gameState.globalVariables['pretext_<callId>_state']`,
 * fills the `pretext_*` choice VARs from the prepared card, and on the call's
 * close renders the debrief and completes the chat minigame with the outcome
 * payload and the per-call globals.
 *
 * It owns no scoring: the judge (systems/pretext-judge.js, P4-A) is pure and is
 * the only thing that turns a line into influence entries. This module applies
 * those entries through the service and records them on the session.
 *
 * The live bar and tells are the chat UI's (person-chat-ui.js / phone-chat-ui.js,
 * P4-E). This module tells that UI to mount them once the session exists, and
 * to refresh the tells after each line. It draws the end-of-call debrief (N7)
 * in its own element.
 *
 * A chat opened with no `pretextCallId` never reaches any of this, so person-chat
 * and phone-chat behave exactly as before for m01 to m08 (back-compat 2 to 8).
 *
 * ------------------------------------------------------------------ public API
 *
 *   PretextSession                       the per-call store (N2)
 *   makePretextExternals(opts)           -> { pretext_say, pretext_ask } (N3, N9)
 *   finalisePretext(opts)                -> payload; writes the per-call globals (N8)
 *   outcomeFor(session)                  -> 'got_it' | 'reported' | 'walked_away'
 *   fillPretextVars(story, blanks)       fills pretext_<fact>_name / _value
 *   attachPretext(minigame, opts)        the live integration (N3, N7, N8, N9)
 *   resolveJudge(injected?)              -> Promise<judge module>
 *
 * The judge contract this module relies on (P4-B ↔ P4-A, per 06 §4, §6 N1):
 *   judgeUtterance(spec, session, utteranceId, blanks, influence)
 *       -> { entries:[{delta, reason, line}], band, reported, reportReason,
 *            opens?:[factId], closes?:[factId] }
 *   judgeAsk(spec, session, askId, influence)
 *       -> { result:0|1|2, entries:[{delta, reason, line}], reported,
 *            reportReason, refused? }
 *   The judge READS session (openMismatches, refusals, grantedAsks) and never
 *   mutates it. This module applies entries, grants, reports and the session
 *   bookkeeping, inside one ledgered unit per call so a replay never doubles.
 */

import writeGlobalDefault, { emitHeldGlobalEvents } from '../../systems/global-writer.js';
import { getSocialInfluence } from '../../systems/social-influence.js';
import { grantFact as grantFactDefault } from '../../systems/social-intel.js';

const LOG_LIMIT = 40;               // 00 §11: the session holds the last 40 entries only
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const stateKey = (callId) => `pretext_${callId}_state`;

// -------------------------------------------------------------- the session (N2)

/**
 * The per-call store. Holds ids and the last 40 log entries only — never
 * influence (that is the character's global) and never a DOM node. It is a plain
 * object under `gameState.globalVariables['pretext_<callId>_state']` so it rides
 * the normal save and comes back after a reload.
 */
/** A clean copy of a rejected-values map: string fact ids to arrays of non-empty strings. */
function cloneRejected(raw) {
    const out = {};
    if (!isObject(raw)) return out;
    for (const [fact, list] of Object.entries(raw)) {
        if (!Array.isArray(list)) continue;
        const values = list.filter((v) => typeof v === 'string' && v);
        if (values.length) out[fact] = [...new Set(values)];
    }
    return out;
}

export class PretextSession {
    constructor({ callId, character, npcId, channel = null } = {}) {
        this.callId = callId;
        this.character = character;
        this.npcId = npcId || null;
        this.channel = channel;
        this.turn = 0;
        this.refusals = 0;
        this.lowestInfluence = null;        // filled on the first write
        this.openMismatches = [];           // fact ids caught wrong, not yet repaired (the judge reads this)
        this.pendingVerification = [];      // fact ids an ask is waiting on
        this.pendingVerificationAsk = null; // the ask those facts belong to
        this.verified = {};                 // { <askId>: true } once its verification matched
        this.provenFacts = [];              // fact ids a claim has checked out this call (judge reads this)
        this.grantedAsks = [];              // ask ids granted during THIS call
        this.reportedThisCall = false;
        this.reportReason = null;
        this.blanks = {};                   // factId -> { value, label } (the card)
        this.rejected = {};                 // factId -> [values] given and caught wrong (a new call inherits it; the judge never reads it)
        this.log = [];                      // [{ turn, kind, id, entries, band, result }]
        this.open = true;                   // false once the call has been finalised
    }

    /** Facts the player has an open, unrepaired mismatch on (judge reads this). */
    hasOpenMismatch(factId) {
        return this.openMismatches.includes(factId);
    }

    /** Apply the state changes the judge returns from one line (06 N1). */
    applyUtteranceChanges({ opens = [], repairs = [], proven = [], verificationCleared = [] } = {}) {
        for (const fact of opens) if (!this.openMismatches.includes(fact)) this.openMismatches.push(fact);
        for (const fact of opens) {
            const value = this.blanks?.[fact]?.value;
            if (typeof value !== 'string' || !value) continue;
            const list = this.rejected[fact] || (this.rejected[fact] = []);
            if (!list.includes(value)) list.push(value);
        }
        for (const fact of proven) if (!this.provenFacts.includes(fact)) this.provenFacts.push(fact);
        if (repairs.length) this.openMismatches = this.openMismatches.filter(f => !repairs.includes(f));
        if (verificationCleared.length) this.pendingVerification = this.pendingVerification.filter(f => !verificationCleared.includes(f));
        if (this.pendingVerificationAsk && this.pendingVerification.length === 0) {
            this.verified[this.pendingVerificationAsk] = true;
            this.pendingVerificationAsk = null;
        }
    }

    /**
     * Values for `fact` the open-book look-up must not fill in by itself (ca03 M1): ones given and
     * caught wrong, on this call or an earlier one, plus the card's current value when it is filled
     * and not yet accepted (accepted = proven and no open mismatch, as episode-model openBookBlanks).
     * The browser still lets the player pick any of them; it only stops the automatic carry.
     */
    notAcceptedValues(fact) {
        const out = Array.isArray(this.rejected[fact]) ? [...this.rejected[fact]] : [];
        const value = this.blanks?.[fact]?.value;
        const accepted = this.provenFacts.includes(fact) && !this.openMismatches.includes(fact);
        if (typeof value === 'string' && value && !accepted && !out.includes(value)) out.push(value);
        return out;
    }

    addLog(entry) {
        this.log.push(entry);
        if (this.log.length > LOG_LIMIT) this.log.splice(0, this.log.length - LOG_LIMIT);
    }

    noteInfluence(value) {
        if (typeof value !== 'number' || !Number.isFinite(value)) return;
        this.lowestInfluence = (this.lowestInfluence === null) ? value : Math.min(this.lowestInfluence, value);
    }

    /** A JSON-safe snapshot, ids only (00 §11). */
    toJSON() {
        return {
            callId: this.callId,
            character: this.character,
            npcId: this.npcId,
            channel: this.channel,
            turn: this.turn,
            refusals: this.refusals,
            lowestInfluence: this.lowestInfluence,
            openMismatches: [...this.openMismatches],
            pendingVerification: [...this.pendingVerification],
            pendingVerificationAsk: this.pendingVerificationAsk,
            verified: { ...this.verified },
            provenFacts: [...this.provenFacts],
            grantedAsks: [...this.grantedAsks],
            reportedThisCall: this.reportedThisCall,
            reportReason: this.reportReason,
            blanks: this.blanks,
            log: this.log.slice(-LOG_LIMIT),
            open: this.open,
            // Only once something was rejected, so a clean call saves the same snapshot as before
            ...(Object.keys(this.rejected).length ? { rejected: cloneRejected(this.rejected) } : {})
        };
    }

    static fromJSON(raw) {
        if (!isObject(raw)) return null;
        const s = new PretextSession({ callId: raw.callId, character: raw.character, npcId: raw.npcId, channel: raw.channel });
        s.turn = Number.isFinite(raw.turn) ? raw.turn : 0;
        s.refusals = Number.isFinite(raw.refusals) ? raw.refusals : 0;
        s.lowestInfluence = typeof raw.lowestInfluence === 'number' ? raw.lowestInfluence : null;
        s.openMismatches = Array.isArray(raw.openMismatches) ? [...raw.openMismatches] : [];
        s.pendingVerification = Array.isArray(raw.pendingVerification) ? [...raw.pendingVerification] : [];
        s.pendingVerificationAsk = raw.pendingVerificationAsk ?? null;
        s.verified = isObject(raw.verified) ? { ...raw.verified } : {};
        s.provenFacts = Array.isArray(raw.provenFacts) ? [...raw.provenFacts] : [];
        s.grantedAsks = Array.isArray(raw.grantedAsks) ? [...raw.grantedAsks] : [];
        s.reportedThisCall = raw.reportedThisCall === true;
        s.reportReason = raw.reportReason ?? null;
        s.blanks = isObject(raw.blanks) ? { ...raw.blanks } : {};
        s.log = Array.isArray(raw.log) ? raw.log.slice(-LOG_LIMIT) : [];
        s.open = raw.open !== false;
        s.rejected = cloneRejected(raw.rejected);
        return s;
    }
}

const globalsObj = () => (typeof window !== 'undefined' ? window.gameState?.globalVariables : null);

/** Write the session snapshot to its state key (object-valued global). */
export function persistSession(session) {
    const globals = globalsObj();
    if (!globals || !session?.callId) return;
    globals[stateKey(session.callId)] = session.toJSON();
    try { window.stateSync?.sync?.(); } catch (e) { /* the 30 s timer retries */ }
}

/** Read a persisted session for a callId, or null. */
export function loadSession(callId) {
    const globals = globalsObj();
    return globals ? PretextSession.fromJSON(globals[stateKey(callId)]) : null;
}

// -------------------------------------------------------------- the call spec

/** The social.pretextNpcs entry for a callId, or null. */
export function findCallSpec(scenario, callId) {
    const calls = scenario?.social?.pretextNpcs;
    return Array.isArray(calls) ? (calls.find(c => isObject(c) && c.callId === callId) || null) : null;
}

// -------------------------------------------------------------- the judge (N1 dep)

let injectedJudge = null;
/** Test seam: pin the judge module so no dynamic import runs. */
export function setJudge(judge) { injectedJudge = judge; }

/**
 * The pure judge (P4-A). Injected in tests; dynamically imported in the browser
 * so this module's static import graph never names the parallel packet's file.
 */
export async function resolveJudge(judge = injectedJudge) {
    if (judge) return judge;
    return import('../../systems/pretext-judge.js');
}

// -------------------------------------------------------------- grants

// Write a whole setGlobal map before announcing any of it: jsonb sorts the keys, so a
// row on one must already see the others.
function writeAll(map, opts, writeGlobal) {
    const events = [];
    for (const [name, value] of Object.entries(map)) {
        events.push(...(writeGlobal(name, value, { ...opts, deferEmit: true })?.events || []));
    }
    emitHeldGlobalEvents(events);
}

/**
 * Apply one ask's grants (00 §8 "Outputs are generic"): any number of `setGlobal`
 * flags and any number of `intel` facts, all through the shared writer so the open
 * conversation, the cached stories and the bar see them at once (S3).
 */
export function applyGrants(grants, ctx, { writeGlobal = writeGlobalDefault, grantFact = null } = {}) {
    if (!isObject(grants)) return;
    const w = { engine: ctx?.engine || null, npcId: ctx?.npcId || null };
    if (isObject(grants.setGlobal)) {
        writeAll(grants.setGlobal, w, writeGlobal);
    }
    const intel = Array.isArray(grants.intel) ? grants.intel : [];
    if (intel.length) {
        const grant = grantFact || grantFactDefault;
        for (const id of intel) grant(id, { engine: w.engine, npcId: w.npcId, source: 'pretext' });
    }
}

// -------------------------------------------------------------- the spec (P4-B ↔ P4-A)

/**
 * The judge reads the call data merged with the character's influence config: the
 * `social.pretextNpcs` entry, plus the `social.characters` entry's `thresholds[]`
 * and `influence` { min, max, start, rearmMargin }. The binding assembles it from
 * the service's normalised character config so the judge imports nothing.
 */
export function mergeSpec(pretextEntry, charConfig) {
    const spec = { ...(pretextEntry || {}) };
    if (charConfig) {
        spec.thresholds = charConfig.thresholds || [];
        spec.influence = { min: charConfig.min, max: charConfig.max, start: charConfig.start, rearmMargin: charConfig.rearmMargin };
    }
    return spec;
}

// -------------------------------------------------------------- the externals (N3, N9)

/**
 * Build the two ink externals for one call. Both are idempotent per run through
 * the service ledger (00 §8): the same id on the same turn returns its stored
 * result and applies nothing twice. The judge is pure (it never mutates the
 * session); this applies its returned entries through the influence write path,
 * the session bookkeeping it returns (opens, repairs, verificationCleared), the
 * forced report and an ask's authored grants.
 *
 * `pretext_say` returns the band (0..4) ink branches on; `pretext_ask` returns the
 * ink result (1 granted, 0 refused, 2 needs verification), per 06 §5.
 *
 * @param {Object} opts
 * @param {Object} opts.service  the social-influence service (getSocialInfluence())
 * @param {Object} opts.spec     the MERGED call spec (see mergeSpec)
 * @param {PretextSession} opts.session
 * @param {Object} opts.ctx      { engine, npcId, channel, runId } for the writes
 * @param {Object} opts.judge    the resolved judge module
 * @param {Function} [opts.writeGlobal]  injectable (default: the shared writer)
 * @param {Function} [opts.grantFact]    injectable (default: social-intel grantFact)
 * @param {Function} [opts.onChange]     called after each applied line (for the UI)
 * @returns {{ pretext_say: Function, pretext_ask: Function }}
 */
export function makePretextExternals({ service, spec, session, ctx, judge, writeGlobal = writeGlobalDefault, grantFact = null, onChange = null, openHelpdesk = null, watchHelpdesk = watchHelpdeskDefault } = {}) {
    const character = spec.character;
    const runId = ctx?.runId;

    const applyEntries = (entries, line) => {
        for (const e of (entries || [])) {
            if (!isObject(e) || typeof e.delta !== 'number' || e.delta === 0) continue;
            service.addInfluence(character, e.delta, e.reason ?? null, { ...ctx, line: e.line ?? line ?? null });
        }
        session.noteInfluence(service.getInfluence(character));
    };

    const fireReport = (judged, fallbackReason) => {
        if (!judged.reported) return;
        const reason = judged.reportReason || fallbackReason;
        service.report(character, reason, ctx);
        session.reportedThisCall = true;
        session.reportReason = reason;
    };

    const pretext_say = (utteranceId) => service.ledgerCall(runId, 'pretext_say', utteranceId, () => {
        const influence = service.getInfluence(character);
        session.noteInfluence(influence);
        const judged = judge.judgeUtterance(spec, session, utteranceId, session.blanks, influence) || {};
        applyEntries(judged.entries, utteranceId);
        session.applyUtteranceChanges(judged);
        fireReport(judged, 'threshold');
        const band = Number.isFinite(judged.band) ? judged.band : service.getBand(character);
        session.turn += 1;
        session.addLog({ turn: session.turn, kind: 'say', id: utteranceId, entries: judged.entries || [], band });
        persistSession(session);
        if (typeof onChange === 'function') onChange({ kind: 'say', id: utteranceId, judged, band });
        return band;
    });

    const pretext_ask = (askId) => service.ledgerCall(runId, 'pretext_ask', askId, () => {
        const askSpec = spec.asks?.[askId] || {};
        const influence = service.getInfluence(character);
        session.noteInfluence(influence);
        const judged = judge.judgeAsk(spec, session, askId, influence) || {};
        applyEntries(judged.entries, askId);
        const inkResult = (judged.inkResult === 0 || judged.inkResult === 1 || judged.inkResult === 2) ? judged.inkResult : 0;
        const deskId = isStr(askSpec.helpdesk) && typeof openHelpdesk === 'function' ? askSpec.helpdesk : null;
        let askRow = null;
        const grantAsk = () => {
            // Grants are authored on the ask, not decided by the judge (00 §8).
            // Synchronous, and before the session is saved, so a reload cannot
            // miss a fact the ask just gave (grantFact is loaded with this module).
            try {
                applyGrants(askSpec.grants, ctx, { writeGlobal, grantFact });
            } catch (err) {
                console.warn('⚠️ [pretext] grant failed:', err?.message);
            }
            if (!session.grantedAsks.includes(askId)) session.grantedAsks.push(askId);
        };
        if (inkResult === 1 && deskId) {
            // An ask that names a helpdesk opens that desk's request form (S8b unit 21) and is
            // done only when the desk answers that request "granted": a form closed unsent
            // grants nothing, so the call's outcome and the ask's line stay true (R2 beat 13).
            // The server decides; the verdict alone grants nothing. Once per ask, because the
            // ledger above returns the stored result on a replay.
            try { writeGlobal(`helpdesk_${deskId}_result`, '', { engine: ctx?.engine || null, npcId: ctx?.npcId || null }); }
            catch (err) { console.warn('⚠️ [pretext] helpdesk result not cleared:', err?.message); }
            try {
                watchHelpdesk(deskId, () => {
                    // The chat is re-attached with a session read back from the store when the form
                    // closes, so the stored copy says whether the call is still open
                    const stored = globalsObj()?.[stateKey(session.callId)];
                    if (!session.open || stored?.open === false) return 'stop';
                    grantAsk();
                    if (askRow) askRow.sent = true;
                    persistSession(session);
                    if (typeof onChange === 'function') onChange({ kind: 'ask', id: askId, judged, band: service.getBand(character), result: 1 });
                    return 'stop';
                });
                openHelpdesk(deskId);
            } catch (err) { console.warn('⚠️ [pretext] helpdesk form failed:', err?.message); }
        } else if (inkResult === 1) {
            grantAsk();
        } else if (inkResult === 2) {
            // Waiting on verification: record which facts, so the next line's matches
            // clear them and the re-ask then grants (06 §4.2, §4.4).
            session.pendingVerification = [...(judged.verificationNeeded || [])];
            session.pendingVerificationAsk = askId;
        } else {
            // A soft refusal counts toward maxRefusals (the judge read the count
            // before this increment and reported if the limit was already reached).
            session.refusals += 1;
        }
        fireReport(judged, 'maxRefusals');
        session.noteInfluence(service.getInfluence(character));
        const band = Number.isFinite(judged.band) ? judged.band : service.getBand(character);
        session.turn += 1;
        askRow = { turn: session.turn, kind: 'ask', id: askId, entries: judged.entries || [], band, result: inkResult };
        if (inkResult === 1 && deskId) { askRow.helpdesk = deskId; askRow.sent = false; }
        session.addLog(askRow);
        persistSession(session);
        if (typeof onChange === 'function') onChange({ kind: 'ask', id: askId, judged, band, result: inkResult });
        return inkResult;
    });

    return { pretext_say, pretext_ask };
}

// -------------------------------------------------------------- the helpdesk form (S8b unit 21)

/**
 * Call `onGranted()` once when the desk answers a request "granted" while the call is open.
 * The callback's own check of the call decides: it returns 'stop' to drop the listener.
 * A listener that sees the call closed drops itself on the next answer.
 */
// One listener per desk: an ask whose form ended in a refusal leaves its listener behind, so a
// later ask drops it before it listens, and only the newest ask is marked when the desk grants.
const helpdeskListeners = new Map();
function watchHelpdeskDefault(deskId, onGranted) {
    const d = typeof window !== 'undefined' ? window.eventDispatcher : null;
    if (typeof d?.on !== 'function') return;
    const name = `helpdesk_answered:${deskId}`;
    const previous = helpdeskListeners.get(name);
    if (previous && typeof previous.d.off === 'function') previous.d.off(name, previous.fn);
    const fn = (detail) => {
        if (detail?.result !== 'granted') return;
        if (onGranted() === 'stop') {
            if (typeof d.off === 'function') d.off(name, fn);
            if (helpdeskListeners.get(name)?.fn === fn) helpdeskListeners.delete(name);
        }
    };
    helpdeskListeners.set(name, { d, fn });
    d.on(name, fn);
}

/** How long the ask's reply stays on screen before the form opens over the chat. */
export const HELPDESK_OPEN_DELAY_MS = 1200;

/**
 * Open the request form for a desk from the call that is running now. The chat is paused, not
 * ended (the ink-tag launcher), so closing the form returns to the same call. Nothing opens if
 * the call was closed first. No `pcId`: a call is not a PC.
 */
export function openHelpdeskForm(chat, deskId, { launcher = null, delayMs = HELPDESK_OPEN_DELAY_MS, later = null } = {}) {
    const wait = later || ((fn, ms) => setTimeout(fn, ms));
    wait(() => {
        const l = launcher || (typeof window !== 'undefined' ? window.inkMinigameLaunch : null);
        if (typeof l?.launchFromChat === 'function') l.launchFromChat(chat, 'helpdesk_form', { deskId });
    }, delayMs);
}

// -------------------------------------------------------------- outcome and payload (N8)

/** 00 §13 "Call outcome": reported wins, then any grant, else walked away. */
export function outcomeFor(session) {
    if (session.reportedThisCall) return 'reported';
    if (session.grantedAsks.length > 0) return 'got_it';
    return 'walked_away';
}

/**
 * Finalise the call: compute the outcome and payload, write the two declared
 * per-call globals (`pretext_<callId>_outcome`, `pretext_<callId>_lowest`) and any
 * `outcomes.<outcome>.setGlobal`, mark the session closed and persist it.
 * Returns the payload for `minigame_completed` (N8). `pretext_call_done` is NOT
 * written here: it comes from a granting ask's own `grants` (00 §8).
 */
export function finalisePretext({ session, spec, service, ctx, writeGlobal = writeGlobalDefault } = {}) {
    const outcome = outcomeFor(session);
    const influenceEnd = service ? service.getInfluence(session.character) : null;
    const lowest = (session.lowestInfluence === null) ? influenceEnd : session.lowestInfluence;
    const w = { engine: ctx?.engine || null, npcId: ctx?.npcId || null };

    // P6 (lab): `got_it` is sticky across calls. Once the engagement has got what it
    // came for, a later check-in or walk-away on the same callId must not downgrade the
    // recorded outcome: the report row and Tomasz's debrief both read this global, and
    // "the call ended without a result" over an earlier success is a lie. A call that
    // upgrades the outcome (a reported first call, then a got_it) still writes got_it.
    const outcomeKey = `pretext_${session.callId}_outcome`;
    const prevOutcome = (typeof window !== 'undefined') ? window.gameState?.globalVariables?.[outcomeKey] : undefined;
    const alreadyGotIt = prevOutcome === 'got_it';
    writeGlobal(outcomeKey, alreadyGotIt ? 'got_it' : outcome, w);
    // The report's pretext row shows the worst the engagement reached, so `_lowest` is a
    // running minimum across every call, not just the latest one (R2 F6-F10: a clean
    // call-back must not erase the -60 of a reported first call).
    const lowestKey = `pretext_${session.callId}_lowest`;
    const prevLowest = (typeof window !== 'undefined') ? Number(window.gameState?.globalVariables?.[lowestKey]) : NaN;
    const thisLowest = Number.isFinite(lowest) ? lowest : 0;
    const runningLowest = Number.isFinite(prevLowest) ? Math.min(prevLowest, thisLowest) : thisLowest;
    writeGlobal(lowestKey, runningLowest, w);
    // 06 §4.5: the hint ladder advances on any failed call, not only a report. A call
    // that is reported, refused, or walked away from with nothing granted all count as
    // a failed attempt; only `got_it` (the player left with a grant) does not advance it.
    // Once the engagement has already reached got_it (sticky, above), a later failed
    // call is a pointless check-in, not a meaningful earlier attempt, so it must not
    // advance the ladder either: otherwise failedAttempts > 0 with a got_it outcome
    // makes the report read as "an earlier call got nothing" when the earlier call is
    // the one that succeeded (P6). A failed call before any success still advances it.
    if (outcome !== 'got_it' && !alreadyGotIt) {
        const key = `pretext_${session.callId}_reports`;
        const globals = (typeof window !== 'undefined') ? window.gameState?.globalVariables : null;
        const prev = Number(globals?.[key]);
        writeGlobal(key, (Number.isFinite(prev) ? prev : 0) + 1, w);
    }

    const outcomeSpec = spec?.outcomes?.[outcome];
    if (isObject(outcomeSpec?.setGlobal)) {
        writeAll(outcomeSpec.setGlobal, w, writeGlobal);
    }

    session.open = false;
    persistSession(session);

    return {
        callId: session.callId,
        character: session.character,
        npcId: session.npcId,
        outcome,
        asks: [...session.grantedAsks],
        influenceEnd,
        lowestInfluence: lowest,
        log: session.log.slice(-LOG_LIMIT)
    };
}

// -------------------------------------------------------------- the pretext VARs (N3)

/**
 * Fill the choice VARs from the prepared card. The VAR for a blank is named for
 * the FACT the blank feeds (06 §5): a line's `blanks: { name: manager }` reads
 * `pretext_manager_name` (the label, shown in the choice) and
 * `pretext_manager_value` (the value id, used to pick a fixed reaction). These
 * are story-local ink VARs, not scenario globals, so no sync touches them and the
 * fill order relative to the global sync does not matter. Only a declared VAR is
 * written; a missing one is skipped.
 *
 * @param {Object} story   the inkjs Story (engine.story)
 * @param {Object} blanks  { <factId>: { value, label } } from pretext-prep
 */
export function fillPretextVars(story, blanks) {
    const vs = story?.variablesState;
    if (!vs || !isObject(blanks)) return;
    const declares = (name) => !!vs._defaultGlobalVariables?.has?.(name);
    const set = (name, value) => { try { if (declares(name)) vs.$(name, value); } catch (e) { /* leave it */ } };
    for (const [factId, chosen] of Object.entries(blanks)) {
        if (!isObject(chosen)) continue;
        set(`pretext_${factId}_name`, String(chosen.label ?? ''));
        set(`pretext_${factId}_value`, String(chosen.value ?? ''));
    }
    // A slot with no blank is empty. The ink VARs live in the NPC's saved story state, so a second
    // call (Ring again) would otherwise keep the last call's refused answer in its choice menu.
    try {
        for (const name of vs._defaultGlobalVariables?.keys?.() ?? []) {
            const m = /^pretext_(.+)_(?:name|value)$/.exec(name);
            if (m && !(m[1] in blanks)) set(name, '');
        }
    } catch (e) { /* leave it */ }
}

// -------------------------------------------------------------- the debrief (N7)

/**
 * The debrief's wording by theme. The default is the call copy every existing scenario
 * shows. A DM app (theme 'social') says chat, not call. A pretext entry's own
 * `labels: { <theme>: { debriefTitle, got_it, reported, walked_away, partial } }` wins over
 * these, and `outcomeLabels` (older, per outcome, any theme) wins over both.
 */
export const DEBRIEF_LABELS = {
    default: {
        debriefTitle: 'Call debrief',
        got_it: 'You got what you came for.',
        partial: 'You got some of what you came for.',
        reported: 'The call was reported.',
        walked_away: 'You rang off.'
    },
    social: {
        debriefTitle: 'Chat debrief',
        got_it: 'You got what you came for.',
        partial: 'You got some of what you came for.',
        reported: 'The chat was reported.',
        walked_away: 'You left the chat.'
    }
};

// A terminal phone is a call: same copy as the default, but its own `labels.terminal` can override
DEBRIEF_LABELS.terminal = { ...DEBRIEF_LABELS.default };

/** The merged label set for a theme and a pretext spec. Always returns every key. */
export function debriefLabels(spec, theme) {
    const key = DEBRIEF_LABELS[theme] ? theme : 'default';
    const base = DEBRIEF_LABELS[key];
    const own = isObject(spec?.labels) && isObject(spec.labels[key]) ? spec.labels[key] : {};
    const out = { ...DEBRIEF_LABELS.default, ...base };
    for (const key of Object.keys(out)) {
        if (typeof own[key] === 'string' && own[key]) out[key] = own[key];
    }
    return out;
}

/** Technique/fact label from a log reason, kept plain (the panel is text). */
const reasonLabel = (reason, own) => {
    // spec.reasonLabels (optional, per pretext) names a debrief row in plain words; any id it does not
    // list falls back to the id with underscores as spaces, so other episodes are unchanged.
    if (isObject(own) && typeof reason === 'string' && typeof own[reason] === 'string' && own[reason]) return own[reason];
    return (typeof reason === 'string' && reason ? reason.replace(/_/g, ' ') : 'line');
};

/** What each debrief band word means, in plain words (ca03 m3). */
const BAND_MEANING = {
    CALM: 'at ease',
    WARY: 'starting to doubt you',
    REFUSING: 'would not help',
    REPORTED: 'reported you',
    LOCKED: 'would not talk to you'
};

/** "The word after each number is how they felt after that line. CALM: at ease. ..." or '' for none. */
export function bandKeyLine(bands) {
    const parts = (Array.isArray(bands) ? bands : []).filter((b) => BAND_MEANING[b]).map((b) => `${b}: ${BAND_MEANING[b]}.`);
    return parts.length ? `The word after each number is how they felt after that line. ${parts.join(' ')}` : '';
}

/**
 * Render the end-of-call debrief into the minigame's container. Reads the session
 * log (N7), one row per line with its delta, band and factor, then the defender
 * notes. Calls `onDone` when the player dismisses it. Pure DOM; no game state.
 */
export function renderDebrief(container, { session, spec, onDone, theme = null } = {}) {
    const words = debriefLabels(spec, theme);
    if (!container || typeof document === 'undefined') { if (typeof onDone === 'function') onDone(); return null; }
    const BANDS = ['CALM', 'WARY', 'REFUSING', 'REPORTED', 'LOCKED'];

    const panel = document.createElement('div');
    panel.className = 'pretext-debrief';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', words.debriefTitle);

    const heading = document.createElement('h2');
    heading.className = 'pretext-debrief-title';
    heading.textContent = words.debriefTitle;
    panel.appendChild(heading);

    const outcome = document.createElement('p');
    outcome.className = 'pretext-debrief-outcome';
    // E12 B2 finding 15: the outcome labels are overridable per pretext (spec.outcomeLabels), so
    // an in-person desk reads "You ended the conversation." rather than "You rang off." The phone
    // defaults are unchanged (an existing JS assertion and E3/lab voice depend on them), so a
    // pretext that sets nothing is exactly as before.
    const ownLabels = isObject(spec?.outcomeLabels) ? spec.outcomeLabels : {};
    const outcomeText = {
        got_it: typeof ownLabels.got_it === 'string' && ownLabels.got_it ? ownLabels.got_it : words.got_it,
        reported: typeof ownLabels.reported === 'string' && ownLabels.reported ? ownLabels.reported : words.reported,
        walked_away: typeof ownLabels.walked_away === 'string' && ownLabels.walked_away ? ownLabels.walked_away : words.walked_away
    };
    const outcomeKey = outcomeFor(session);
    // `got_it` means at least one ask was granted, but the call may also have had an
    // ask refused (an earlier grant, a later refusal). Saying "You got what you came
    // for." over a refused ask misleads (lab R5 F3). Word the partial case plainly.
    // The same goes for an ask that went pending and was never granted on this call
    // (lab R9 F3: the portal ask waited on the intern check, only the date was given).
    const askedIds = (Array.isArray(session.log) ? session.log : [])
        .filter((row) => row && row.kind === 'ask' && typeof row.id === 'string').map((row) => row.id);
    const ungranted = askedIds.some((id) => !(session.grantedAsks || []).includes(id));
    outcome.textContent = (outcomeKey === 'got_it' && (session.refusals > 0 || ungranted))
        ? words.partial
        : (outcomeText[outcomeKey] || '');
    panel.appendChild(outcome);

    const list = document.createElement('ol');
    list.className = 'pretext-debrief-lines';
    const bandsSeen = [];
    for (const row of session.log) {
        const li = document.createElement('li');
        const total = (row.entries || []).reduce((n, e) => n + (Number(e.delta) || 0), 0);
        const sign = total > 0 ? '+' : '';
        const band = BANDS[row.band] || '';
        const factor = (row.entries || []).map(e => reasonLabel(e.reason, spec?.reasonLabels)).join(', ') || reasonLabel(row.id, spec?.reasonLabels);
        li.textContent = `${sign}${total}  ${band}  ${factor}`;
        list.appendChild(li);
        if (band && !bandsSeen.includes(band)) bandsSeen.push(band);
    }
    panel.appendChild(list);
    // ca03 m3: CALM / WARY on the rows were never explained. One plain line, naming only the
    // words this call used, in the order they first appear.
    const bandKey = bandKeyLine(bandsSeen);
    if (bandKey) {
        const key = document.createElement('p');
        key.className = 'pretext-debrief-bands';
        key.textContent = bandKey;
        panel.appendChild(key);
    }

    const notes = spec?.defenderNotes;
    if (isObject(notes)) {
        const dl = document.createElement('ul');
        dl.className = 'pretext-debrief-defender';
        for (const text of Object.values(notes)) {
            if (typeof text !== 'string' || !text) continue;
            const li = document.createElement('li');
            li.textContent = text;
            dl.appendChild(li);
        }
        if (dl.childNodes.length) panel.appendChild(dl);
    }

    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'pretext-debrief-done minigame-button';
    done.textContent = 'Done';
    // The debrief is a centred modal over a full backdrop (batch-5 F-E12-3): the backdrop covers
    // the open chat so nothing of the debrief runs behind the chat's close X and the stale live bar
    // is not read beside the final outcome. The backdrop, not the panel, is removed on Done.
    const backdrop = document.createElement('div');
    backdrop.className = 'pretext-debrief-backdrop';
    // m1: the element to restore focus to when the modal closes (the control that ended the call).
    const opener = (typeof document !== 'undefined' && document.activeElement) || null;
    const restoreFocus = () => { try { if (opener && typeof opener.focus === 'function' && opener.isConnected !== false) opener.focus(); } catch (e) { /* headless */ } };
    done.addEventListener('click', () => { backdrop.remove(); restoreFocus(); if (typeof onDone === 'function') onDone(); });
    panel.appendChild(done);

    // m1: trap Tab within the panel while the modal is up, and stop keystrokes reaching the chat's
    // global keydown handler behind it. role="dialog" + aria-modal names it a modal to AT.
    panel.setAttribute('aria-modal', 'true');
    // The minigame focus trap steps aside for this panel: the backdrop handler below cycles Tab.
    panel.setAttribute('data-own-tab-cycle', '');
    const focusables = () => Array.from(panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter((node) => !node.disabled && node.getAttribute('aria-hidden') !== 'true');
    backdrop.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
            const items = focusables();
            if (!items.length) { e.preventDefault(); return; }
            const first = items[0];
            const last = items[items.length - 1];
            const active = (typeof document !== 'undefined' && document.activeElement) || null;
            if (e.shiftKey && (active === first || !panel.contains(active))) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && (active === last || !panel.contains(active))) { e.preventDefault(); first.focus(); }
        }
        // Keep every keystroke (Esc included) from reaching the chat's global keydown behind the modal.
        e.stopPropagation();
    });

    backdrop.appendChild(panel);
    container.appendChild(backdrop);
    try { done.focus(); } catch (e) { /* headless */ }
    return panel;
}

// -------------------------------------------------------------- live integration

/**
 * Attach the call to a live person-chat or phone-chat minigame. Called by the
 * loader right after the story is restored, synced and the engine VARs are set,
 * and before the first Continue, so the externals are bound in time and the
 * `pretext_*` VARs are read correctly.
 *
 * @param {Object} minigame  the chat minigame instance
 * @param {Object} opts
 * @param {'person'|'phone'} opts.chat   which chat opened the call
 * @param {Object} [opts.judge]          test seam (defaults to the real judge)
 * @returns {Promise<Object|null>} the attachment handle, or null when not a call
 */
/**
 * How the finish card waits for the last spoken line. Mutable so a test can shorten it.
 * The ceiling bounds a hung or never-ending clip.
 */
export const PRETEXT_VOICE_WAIT = { pollMs: 200, ceilingMs: 15000 };

/**
 * True while any of the chat's own voices is still playing: a person chat's own
 * `ttsManager`, a phone call's `_callVoice.tts`, or the phone UI's `ui.ttsManager`.
 * There is no `window.ttsManager`; the global is deliberately not consulted.
 */
export function voiceBusy(minigame) {
    const sources = [minigame?.ttsManager, minigame?._callVoice?.tts, minigame?.ui?.ttsManager];
    for (const tts of sources) {
        try { if (typeof tts?.isPlaying === 'function' && tts.isPlaying()) return true; } catch (e) { /* a dead player is not playing */ }
    }
    return false;
}

export async function attachPretext(minigame, { chat, judge: injected = null } = {}) {
    const params = minigame?.params || {};
    const callId = params.pretextCallId;
    if (!callId) return null;

    const service = (typeof window !== 'undefined') ? (window.socialInfluence || getSocialInfluence()) : getSocialInfluence();
    const scenario = (typeof window !== 'undefined') ? window.gameScenario : null;
    const spec = findCallSpec(scenario, callId);
    const engine = minigame.inkEngine;
    const story = engine?.story;
    if (!service || !spec || !story) {
        console.warn(`⚠️ [pretext] cannot attach ${callId}: missing ${!service ? 'service' : !spec ? 'spec' : 'story'}`);
        return null;
    }

    const npcId = minigame.npcId ?? minigame.currentNPCId ?? null;
    const runId = minigame._socialRunId || `pretext:${callId}:${Date.now()}`;
    const ctx = { engine, npcId, channel: chat, runId };

    // Reload mid-call keeps the open session; a fresh call (the previous one ended,
    // or none) starts clean and overwrites the key (06 §6 "Calling again").
    const saved = loadSession(callId);
    const resuming = !!(saved && saved.open && saved.callId === callId);
    const session = resuming ? saved : new PretextSession({ callId, character: spec.character, npcId, channel: chat });
    session.npcId = npcId;
    session.channel = chat;
    // Ringing again: the values caught wrong last time stay known, so the look-up does not hand
    // the same wrong note straight back (ca03 M1). Nothing else carries; the judge never reads it.
    if (!resuming && saved && saved.callId === callId) session.rejected = cloneRejected(saved.rejected);
    // A mid-call reload (resuming) must keep the saved blanks: the resumed card can
    // re-pick nothing when the held intel has not come back, and an empty re-pick
    // would otherwise wipe a filled opener. A partial re-pick (one fact back, the other
    // still missing) merges over the saved blanks rather than replacing them, so the
    // fact that did not come back is kept and the spoken label and the judge stay in
    // step (lab post-release m3). A fresh call still takes whatever it is handed,
    // empty included.
    if (isObject(params.blanks) && (!resuming || Object.keys(params.blanks).length)) {
        session.blanks = resuming ? { ...session.blanks, ...params.blanks } : { ...params.blanks };
    }
    persistSession(session);

    // Influence does NOT carry between calls: each new call (not a mid-call reload)
    // resets the character to its configured start, so a call-back is a fresh social
    // attempt (lab L4/L6 F4). The lesson "push too hard and you lose the line" is
    // carried by the report + channel lockout, which gate whether you may call back
    // at all, not by a quietly worse starting influence. A reload resumes unchanged.
    if (!resuming) {
        const cfg = service.getCharacterConfig?.(spec.character);
        if (cfg && Number.isFinite(cfg.start)) {
            try { service.setInfluence(spec.character, cfg.start, 'new_call', ctx); }
            catch (e) { console.warn('⚠️ [pretext] influence reset failed:', e?.message); }
        }
    }

    // Bind se_influence (the general write path) plus the two call externals, all
    // before the first Continue (00 S1, S5, N3). The loader has already begun the
    // run and wrapped ChooseChoiceIndex so the turn counter advances.
    service.bindInfluenceExternals?.(engine, { npcId, characterId: spec.character, channel: chat, runId });
    const resolved = await resolveJudge(injected);
    const mergedSpec = mergeSpec(spec, service.getCharacterConfig?.(spec.character));
    const { pretext_say, pretext_ask } = makePretextExternals({
        service, spec: mergedSpec, session, ctx, judge: resolved,
        onChange: () => {
            minigame.ui?.refreshPretext?.();
            // The tells row stamps each new row with where its bubble sits; save that once.
            if (minigame.ui?._chatInfluence?.anchored === true) persistSession(session);
        },
        openHelpdesk: (deskId) => openHelpdeskForm(minigame, deskId)
    });
    engine.bindExternalFunction('pretext_say', pretext_say);
    engine.bindExternalFunction('pretext_ask', pretext_ask);

    // The card VARs, after restore and sync (they are story-local, so order is
    // immaterial; see fillPretextVars).
    fillPretextVars(story, session.blanks);

    // Intercept the close: show the debrief, set the payload, then complete (N7, N8).
    // Closing the chat is the end of the call (06: walked away, unless a grant
    // already made it got_it, or the call was reported). Esc, the ×, End
    // Conversation and a story that reaches END all come through here.
    const originalComplete = minigame.complete.bind(minigame);
    let finished = false;
    let debriefUp = false;
    // The finish is waiting for the last spoken line to end before it draws the card
    let debriefPending = false;
    let cancelVoiceWait = () => {};
    const superseded = () => window.MinigameFramework && window.MinigameFramework.currentMinigame !== minigame;
    const handle = {
        session, spec, ctx, service,
        // True when this attach resumed an open session (a mid-call reload), false for a
        // fresh call. The phone loader reads it to decide whether to re-bake the opening
        // choices: a fresh call's opening was preloaded with the card VARs empty (M2 / F1).
        resuming,
        get finished() { return finished; },
        // Re-assert the card VARs after an ink restore (LoadJson overwrites story-local
        // VARs). Idempotent, last write wins; the loader calls it post-restore.
        fillVars: () => fillPretextVars(engine?.story, session.blanks),
        teardown: () => { /* set below */ },
        finish: () => {
            if (finished) {
                if (!debriefUp && !debriefPending) originalComplete(true);
                return;
            }
            finished = true;
            const payload = finalisePretext({ session, spec, service, ctx });
            let speaking = null;
            const prior = minigame.gameResult && minigame.gameResult.aborted ? {} : (minigame.gameResult || {});
            minigame.gameResult = { ...prior, ...payload };
            delete minigame.gameResult.aborted;
            // Speak the outcome's authored goodbye line (06 §13) before the debrief, so a
            // reported call's "I'll check this with my manager…" actually appears in the
            // chat rather than only in the debrief card (R2 F6-a). Only when authored.
            const outcomeLine = spec?.outcomes?.[payload.outcome]?.line;
            if (isStr(outcomeLine)) {
                try { minigame.ui?.addMessage?.('npc', outcomeLine); } catch (e) { /* headless */ }
                try { minigame.history?.addMessage?.('npc', outcomeLine, { read: true }); } catch (e) { /* no history */ }
                // A voiced call (phone) speaks it too; other chats have no such method
                try { speaking = minigame.speakOutcomeLine?.(outcomeLine); } catch (e) { /* no voice */ }
            }
            const container = minigame.container || minigame.messageContainer || null;
            const drawDebrief = () => {
                debriefPending = false;
                cancelVoiceWait = () => {};
                // Closed or replaced while waiting: nothing to draw into
                if (superseded() || minigame._cleanedUp) return;
                debriefUp = true;
                // The phone's skip hint must not sit over the debrief while a voiced clip plays
                try { minigame.ui?.setOverlayOpen?.(true); } catch (e) { /* not a phone */ }
                renderDebrief(container, {
                    session, spec,
                    theme: minigame.appTheme || minigame.params?.theme || null,
                    onDone: () => {
                        debriefUp = false;
                        try { minigame.ui?.setOverlayOpen?.(false); } catch (e) { /* not a phone */ }
                        originalComplete(true);
                    }
                });
            };
            // The card waits for the last line's audio (a clip still playing would sit under
            // it), bounded by a ceiling. The single onEnded slot of the players is never taken.
            debriefPending = true;
            const { pollMs, ceilingMs } = PRETEXT_VOICE_WAIT;
            const startedAt = Date.now();
            let timer = null;
            let cancelled = false;
            cancelVoiceWait = () => { cancelled = true; clearTimeout(timer); debriefPending = false; cancelVoiceWait = () => {}; };
            const done = (why) => {
                if (cancelled) return;
                // Drawn once: the ceiling timer and the outcome-line promise can both arrive here
                cancelled = true;
                clearTimeout(timer);
                console.log(`🎙️ [pretext] finish card after ${Date.now() - startedAt} ms wait (${why})`);
                drawDebrief();
            };
            const poll = () => {
                if (cancelled) return;
                if (!voiceBusy(minigame)) { done('voice idle'); return; }
                if (Date.now() - startedAt >= ceilingMs) { done('ceiling'); return; }
                timer = setTimeout(poll, pollMs);
            };
            if (speaking && typeof speaking.then === 'function') {
                // A phone resolves this when the clip has played out
                timer = setTimeout(() => done('ceiling'), ceilingMs);
                Promise.resolve(speaking).catch(() => {}).then(() => {
                    if (cancelled) return;
                    clearTimeout(timer);
                    poll();
                });
            } else {
                poll();
            }
        }
    };
    minigame.complete = (success) => {
        if (superseded()) { cancelVoiceWait(); originalComplete(success); return; }
        // The card is waiting for the last line's audio: an automatic close (the 2 s
        // disableClose timer, a story end) must not cut the call short. A player close
        // (Esc, the ×) comes as complete(false): stop waiting and close, drawing nothing.
        if (debriefPending) {
            // The outcome is already final, so the close is a normal end, not minigame_failed
            if (success === false) { cancelVoiceWait(); originalComplete(true); }
            return;
        }
        // The debrief is already up: Esc or the × dismisses it as a normal end.
        if (debriefUp) { debriefUp = false; originalComplete(true); return; }
        if (finished) { originalComplete(success); return; }
        // Defensive only: a SocialOverlayScene's abort() sets { aborted: true } before
        // complete(false), and that is not the player ending the call, so it records
        // nothing. A phone/person chat extends MinigameScene and never sets `aborted`,
        // so for a chat this branch is dead and every complete(false) is a normal call
        // end (superseded() above already covers the hand-off to another minigame).
        if (success === false && minigame.gameResult?.aborted === true) { originalComplete(false); return; }
        handle.finish();
    };
    handle.teardown = () => { cancelVoiceWait(); minigame.complete = originalComplete; };

    minigame._pretext = handle;
    minigame.ui?.mountPretext?.({ session, spec: mergedSpec, characterId: spec.character });
    return handle;
}

export default attachPretext;
