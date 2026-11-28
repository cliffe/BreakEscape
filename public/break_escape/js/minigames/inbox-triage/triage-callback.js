// Ring-back inside a call card (ca03 caepfix part B).
//
// A call message may carry an optional `callback` block. After the player's verdict is Ring back,
// the review card asks which number to ring, shows each number with where it came from, plays the
// ring-back tone and then shows (and voices) who answered. Pure helpers here; the card draws them.
//
//   callback: {
//     prompt?:   "Which number do you ring?",
//     ringMs?:   2600,                       // how long the tone runs before the answer (default 2600)
//     options: [{
//       id, label, number, source,           // what the button shows (number large, source small)
//       onFile: true|false,                  // the directory number, or the one the caller gave
//       summary: string,                     // optional: the result-card ring-back line (replaces the default)
//       ringOut?: "The desk line rings out.", // shown first, before the answer (an unanswered ring)
//       answer?: { speaker?, text },         // one line; a speaker id gets it voiced
//       amber?: "text",                      // card turns amber with this note (the number the caller gave)
//       firstGlobal?: "name"                 // set true when this option is the first one rung
//     }]
//   }
//
// No imports, so node tests load it on its own.

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

export const DEFAULT_RING_MS = 2600;
export const CALLBACK_PROMPT = 'Which number do you ring?';

/** The authored block as a clean record, or null when it does not hold two usable options. */
export function normaliseCallback(raw) {
    if (!isObj(raw) || !Array.isArray(raw.options)) return null;
    const seen = new Set();
    const options = [];
    for (const o of raw.options) {
        if (!isObj(o) || !isStr(o.id) || !isStr(o.number) || seen.has(o.id)) continue;
        seen.add(o.id);
        const opt = {
            id: o.id,
            label: isStr(o.label) ? o.label : o.id,
            number: o.number,
            source: isStr(o.source) ? o.source : '',
            onFile: o.onFile === true
        };
        if (isStr(o.ringOut)) opt.ringOut = o.ringOut;
        if (isStr(o.summary)) opt.summary = o.summary;
        if (isObj(o.answer) && isStr(o.answer.text)) {
            opt.answer = { text: o.answer.text };
            if (isStr(o.answer.speaker)) opt.answer.speaker = o.answer.speaker;
        }
        if (isStr(o.amber)) opt.amber = o.amber;
        if (isStr(o.firstGlobal)) opt.firstGlobal = o.firstGlobal;
        options.push(opt);
    }
    if (options.length < 1) return null;
    return {
        prompt: isStr(raw.prompt) ? raw.prompt : CALLBACK_PROMPT,
        ringMs: Number.isFinite(raw.ringMs) && raw.ringMs >= 0 ? raw.ringMs : DEFAULT_RING_MS,
        options
    };
}

/** The ids rung so far, in order, from an answer record. */
export function rungIds(ans) {
    return Array.isArray(ans?.rang) ? ans.rang.filter(isStr) : [];
}

/**
 * The options still offered. All of them before any ring; after a ring to a number that is not on
 * file, the directory number straight away; once the number on file has been rung, none.
 */
export function offeredOptions(cb, ans) {
    if (!cb) return [];
    const rung = rungIds(ans);
    if (!rung.length) return cb.options;
    if (cb.options.some((o) => rung.includes(o.id) && o.onFile)) return [];
    return cb.options.filter((o) => o.onFile && !rung.includes(o.id));
}

/** The first number rung, as an option, or null. */
export function firstRung(cb, ans) {
    const id = rungIds(ans)[0];
    return (cb && id && cb.options.find((o) => o.id === id)) || null;
}

/** The ring-back result in words for the result card ("Rang back on the number the caller gave"). */
export function ringSummary(cb, ans) {
    const first = firstRung(cb, ans);
    if (!first) return '';
    if (isStr(first.summary)) return first.summary;
    return first.onFile ? 'Rang back on the number on file' : 'Rang back on the number the caller gave';
}
