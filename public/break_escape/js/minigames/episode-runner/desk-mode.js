// The reception desk (ca12 walk-in, E1c/E1d): pure helpers for an episode whose defend stage is
// played in the scenario's own conversations (episode.defend.deskMode, see episode-model.js
// deskModeOf). No DOM, no globals of its own: the runner passes the live globals in.
import { chipIdsFor } from '../inbox-triage/triage-flags.js';
import { CALL_ACTIONS, kindOf } from '../inbox-triage/triage-kinds.js';

const VERDICTS = Object.freeze(['trust', 'verify', 'delete', 'report']);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

/** The panel's default text; `strings.desk.heading`, `.status` ({n}, {total}), `.next` and `.unscored` replace each. */
export const DESK_COPY = Object.freeze({
    heading: 'Reception desk',
    status: 'Visitors seen: {n} of {total}',
    next: 'Close this window and meet the visitors as they arrive.',
    unscored: 'The desk round could not be scored. Tell your facilitator.'
});

/** How many items are done, of how many: `{ done, total, complete }`. */
export function deskProgress(cfg, globals) {
    const g = isObj(globals) ? globals : {};
    const items = Object.values(cfg?.items || {});
    const done = items.filter((it) => g[it.done] === true).length;
    return { done, total: items.length, complete: items.length > 0 && done === items.length };
}

/** The status line, from `strings.desk.status` or the default; text only. */
export function deskStatusText(strings, progress) {
    const own = isObj(strings?.desk) && isStr(strings.desk.status) ? strings.desk.status : DESK_COPY.status;
    return own.split('{n}').join(String(progress.done)).split('{total}').join(String(progress.total));
}

/** What to do now, shown under the status while visitors are still to come. */
export function deskNextText(strings) {
    return isObj(strings?.desk) && isStr(strings.desk.next) ? strings.desk.next : DESK_COPY.next;
}

/** The line shown when every item is done but the round cannot be scored. */
export function deskUnscoredText(strings) {
    return isObj(strings?.desk) && isStr(strings.desk.unscored) ? strings.desk.unscored : DESK_COPY.unscored;
}

export function deskHeading(strings) {
    return isObj(strings?.desk) && isStr(strings.desk.heading) ? strings.desk.heading : DESK_COPY.heading;
}

/**
 * The answers the desk's globals stand for, in the live round's shape (one per item whose verdict
 * is set):
 *   trust            { verdict: 'trust', flags: [], sheetless: true }          (D227 A3: no sheet after a Trust)
 *   flags "-"        { flags: [], unflagged: true }                             (the log was skipped)
 *   flags ""         { flags: [], unflagged: true }, or sheetless under scoring.choiceBands (never answered)
 *   flags "none"     { flags: [], none: true }                                  ("nothing looks wrong")
 *   flags "a,b"      { flags: ['a','b'] }                                       (ids the message does not offer are dropped)
 * A call item also carries `action`, as a live call answer does. `messages` are the built triage
 * messages (their kind and chips decide `action` and which flag ids are kept).
 * A verdict may be written as a call action id (comply, escalate, refuse, verify_callback): it maps
 * to its verdict and the action is kept. Any other non-empty value is skipped and passed to
 * `onUnknown(messageId, value)`, if given (an empty value is an item not yet answered).
 */
export function deskAnswers(cfg, globals, set, messages, onUnknown = null) {
    const g = isObj(globals) ? globals : {};
    const byId = new Map((Array.isArray(messages) ? messages : []).map((m) => [m.id, m]));
    const out = [];
    for (const [id, it] of Object.entries(cfg?.items || {})) {
        const raw = g[it.verdict];
        const named = CALL_ACTIONS.find((a) => a.id === raw) || null;
        const verdict = named ? named.verdict : raw;
        if (!VERDICTS.includes(verdict)) {
            if (raw !== undefined && raw !== null && raw !== '' && typeof onUnknown === 'function') onUnknown(id, raw);
            continue;
        }
        const msg = byId.get(id) || null;
        const answer = { id, verdict, flags: [], ms: 0 };
        if (msg && kindOf(msg) === 'call') {
            const action = named ? named.id : CALL_ACTIONS.find((a) => a.verdict === verdict)?.id;
            if (action && action !== verdict) answer.action = action;
        }
        if (verdict === 'trust') {
            answer.sheetless = true;
        } else {
            const raw = typeof g[it.flags] === 'string' ? g[it.flags] : '';
            // Under scoring.choiceBands an item whose sign question was never answered ('') counts
            // as not asked (sheetless), so the debrief's skill counts leave it out. Marks unchanged.
            if (raw === '' && set?.scoring?.choiceBands === true) answer.sheetless = true;
            else if (raw === '-' || raw === '') answer.unflagged = true;
            else if (raw === 'none') answer.none = true;
            else {
                const offered = new Set(msg ? chipIdsFor(set, kindOf(msg), msg) : []);
                const picked = [...new Set(raw.split(',').map((x) => x.trim()).filter((x) => x && x !== 'none' && x !== '-'))]
                    .filter((x) => offered.has(x));
                answer.flags = picked;
                if (!picked.length) answer.unflagged = true; // every id was unknown: nothing was named
            }
        }
        out.push(answer);
    }
    return out;
}
