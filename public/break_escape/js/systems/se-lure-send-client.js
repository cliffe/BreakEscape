// The lure send client (lure judge port, packet LJ-C; plan LURE_JUDGE_PORT.md decision 6, review LJ-04).
// Kept in systems/, imported dynamically by the mail client, so no mail-client test harness has to
// carry a network module. It has no static imports.
//
// A phish target that sets `serverJudge: true` is judged by the server, not by the client. The mail
// client still judges and shows the send exactly as before (the red-flag meter, the checklist and
// the auto-reply are client-side), but for such a target it no longer writes the landed global
// itself: the server does, through the answer's `serverGlobals`. This module posts the send and
// reads the answer.
//
// Route:    POST <apiBasePath>/se/lure_send        (JSON, X-CSRF-Token)
// Request:  the composed message bounded to LURE_MESSAGE_KEYS, plus `targetId`. No verdict, no
//           global name, no fact list: the server judges from what it holds.
// Answer (HTTP 200 for a judged send, a replay returns the stored verdict):
//   { success: true, landed: boolean,
//     serverGlobals?: { <name>: <value> },   // the landed global and any outcome.serverGrant rows
//     hint?: string }                        // a miss's one-line nudge (optional)
// Refusal (HTTP 4xx, or a 200 with refused: true):
//   { success: false, refused: true, reason: <code>, message?: string }
//   reasons the client words itself: unknown_target, intel_missing,
//   attempt_cap, case_closed, member_ko, bad_message. Any other code falls back to a generic line.
//
// Never throws. A network failure answers { ok: false, offline: true }; nothing is queued (the
// server holds the first landing, and the player can simply send again).

const LURE_MESSAGE_KEYS = Object.freeze([
    'fromAccount', 'to', 'targetId', 'subject', 'headerFrom',
    'templates', 'slots', 'attachment', 'attachmentKind',
    'link', 'linkText', 'linkInfo', 'inReplyTo',
]);

const REFUSAL_LINES = Object.freeze({
    intel_missing: 'You do not know enough about this person yet to write to them.',
    attempt_cap: 'You have sent this person too many messages. Leave it for now.',
    case_closed: 'The case is closed. That mailbox can no longer be reached.',
    unknown_target: 'That message could not be sent.',
    member_ko: 'That person is not at their desk to answer. Try again once things have settled.',
    bad_message: 'That message could not be sent. Check it and try again.',
});
const GENERIC_REFUSAL = 'That message could not be sent right now.';

/** The request body: the message bounded to the known keys, plus the target. Pure. */
export function lureSendBody({ message, targetId }) {
    const out = {};
    const m = (message && typeof message === 'object') ? message : {};
    for (const k of LURE_MESSAGE_KEYS) {
        if (m[k] !== undefined) out[k] = m[k];
    }
    out.targetId = targetId;
    return out;
}

/** A player-facing line for a refusal answer. Pure. */
export function refusalLine(answer) {
    if (answer && typeof answer.message === 'string' && answer.message.trim()) return answer.message.trim();
    const code = answer && answer.reason;
    return (typeof code === 'string' && REFUSAL_LINES[code]) || GENERIC_REFUSAL;
}

function windowOf(deps) {
    return deps.window ?? (typeof window !== 'undefined' ? window : null);
}

/**
 * Post one lure send. Resolves to a normalised answer:
 *   { ok: true,  landed, serverGlobals, hint, compromised? }  judged (landed or a miss)
 *   { ok: false, refused: true, reason, message }    the server declined to judge it
 *   { ok: false, offline: true }                     no server reached
 * `deps` ({ fetch, window }) is for tests.
 */
export async function postLureSend({ message, targetId }, deps = {}) {
    const w = windowOf(deps);
    const cfg = (w && w.breakEscapeConfig) || null;
    const fetchFn = typeof deps.fetch === 'function' ? deps.fetch : (typeof fetch === 'function' ? fetch : null);
    if (!cfg || !cfg.apiBasePath || typeof fetchFn !== 'function') return { ok: false, offline: true };
    const token = cfg.csrfToken ||
        ((w && w.document) ? w.document.querySelector('meta[name="csrf-token"]')?.content : '') || '';
    let resp;
    try {
        resp = await fetchFn(`${cfg.apiBasePath}/se/lure_send`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': token },
            body: JSON.stringify(lureSendBody({ message, targetId })),
        });
    } catch (e) {
        return { ok: false, offline: true };
    }
    let json = null;
    try { json = (resp && typeof resp.json === 'function') ? await resp.json() : null; } catch (e) { json = null; }
    if (!json || typeof json !== 'object') return { ok: false, offline: true };
    if (json.refused === true || json.success === false || (resp && resp.ok === false)) {
        return { ok: false, refused: true, reason: typeof json.reason === 'string' ? json.reason : (typeof json.error === 'string' ? json.error : ''),
                 message: typeof json.message === 'string' ? json.message : '' };
    }
    const sg = json.serverGlobals;
    const out = {
        ok: true,
        landed: json.landed === true,
        serverGlobals: (sg && typeof sg === 'object' && !Array.isArray(sg)) ? sg : {},
        hint: typeof json.hint === 'string' ? json.hint : '',
    };
    const taken = compromisedOf(json);
    if (taken) out.compromised = taken;
    return out;
}

/**
 * The machine a landed attachment took, from the server's answer: { pcId, host, line, already } with
 * `session`, `endedPcIds` and `capture` when the server sent them, or null. The server decides it; the
 * network map learns it from its own next view fetch. Pure.
 */
export function compromisedOf(json) {
    const c = json && json.landed === true ? json.compromised : null;
    if (!c || typeof c !== 'object' || typeof c.pcId !== 'string' || !c.pcId) return null;
    const out = {
        pcId: c.pcId,
        host: typeof c.host === 'string' ? c.host : '',
        line: typeof c.line === 'string' ? c.line : '',
        already: c.already === true,
    };
    const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
    if (isObject(c.session) && typeof c.session.npcId === 'string' && c.session.npcId) out.session = c.session;
    if (Array.isArray(c.endedPcIds)) out.endedPcIds = c.endedPcIds.filter(id => typeof id === 'string' && id);
    if (isObject(c.capture)) out.capture = c.capture;
    return out;
}

/**
 * Apply the answer's serverGlobals at once (the server wrote them; the client only mirrors). Uses
 * the state sync's applyServerWrites when present (shared writer, marks the value confirmed so the
 * next sync does not echo it), else sets gameState's globals directly. Returns the names applied.
 */
export function applyLureGlobals(answer, deps = {}) {
    const globals = answer && answer.serverGlobals;
    if (!globals || typeof globals !== 'object' || !Object.keys(globals).length) return [];
    const w = windowOf(deps);
    const sync = deps.stateSync ?? (w && w.stateSync);
    if (sync && typeof sync.applyServerWrites === 'function') {
        sync.applyServerWrites({ serverGlobals: globals });
    } else {
        const target = deps.globals ?? (w && w.gameState && w.gameState.globalVariables);
        if (target) for (const [name, value] of Object.entries(globals)) target[name] = value;
    }
    return Object.keys(globals);
}
