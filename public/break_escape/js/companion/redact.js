/**
 * companion/redact.js - masking in the page, before anything leaves it.
 *
 * ESM port of the scrub rules in .claude/skills/playtest-scenario/scripts/typed-redact.js
 * (test/js/companion-redact.test.mjs checks parity against that file's own fixtures). Two
 * differences, both from the play companion plan (review S1): the marker is `[masked]` and
 * never says how long the value was, and digit runs of 4 or more in minigame text and
 * console errors become `[code]`. The server masks scenario secrets again on arrival; only
 * the server knows them.
 *
 * Nothing in this file reads the DOM.
 */
export const MARK = '[masked]';
export const CODE_MARK = '[code]';
export const MIN_SECRET = 4;

const FLAG_SHAPE = /flag\{[^}]*\}/i;
const FLAG_SHAPE_ALL = /flag\{[^}]*\}/gi;
const STATION_HINT = /flag/i;
const DIGIT_RUN = /\d{4,}/g;

export function looksLikeFlagTarget(state) {
    if (!state) return false;
    return [state.id, state.type, state.title, state.text].some(v => typeof v === 'string' && STATION_HINT.test(v));
}

/** A real flag station (the flag-station minigame), as typed-redact.js decides it. */
export function isFlagStation(state) {
    if (!state) return false;
    return state.id === 'flag-station' || state.type === 'FlagStationMinigame'
        || typeof state.stationId === 'string';
}

export function isFlagTyped(state, text) {
    return typeof text === 'string' && text.length > 0 && (isFlagStation(state) || FLAG_SHAPE.test(text));
}

/** Returns the result with `typed` masked when it should be; the input is not mutated. */
export function redactTyped(result, { state, text, show } = {}) {
    if (show || !result || typeof result !== 'object' || result.typed === undefined) return result;
    const value = typeof text === 'string' ? text : String(result.typed);
    if (!(looksLikeFlagTarget(state) || FLAG_SHAPE.test(value))) return result;
    return { ...result, typed: MARK, typedRedacted: true };
}

/** The secret values a flag-station state exposes (same rule as typed-redact.js). */
export function stateSecrets(state) {
    if (!state) return [];
    const station = isFlagStation(state);
    const out = [];
    const add = (v) => { if (typeof v === 'string' && v.length >= MIN_SECRET && (station || FLAG_SHAPE.test(v))) out.push(v); };
    for (const f of Array.isArray(state.submittedFlags) ? state.submittedFlags : []) {
        if (f && typeof f === 'object') { add(f.flag); add(f.value); } else add(f);
    }
    for (const f of Array.isArray(state.fields) ? state.fields : []) if (f) add(f.value);
    return out;
}

/**
 * Mask one string. `secrets`: values to replace (4+ chars). `shape`: also mask flag{...}.
 * `codes`: also turn digit runs of 4 or more into [code].
 */
export function scrubString(str, secrets, { shape = false, codes = false } = {}) {
    if (typeof str !== 'string') return str;
    let out = str;
    for (const v of [...(secrets || [])].sort((a, b) => b.length - a.length)) {
        if (typeof v === 'string' && v.length >= MIN_SECRET && out.includes(v)) out = out.split(v).join(MARK);
    }
    if (shape) out = out.replace(FLAG_SHAPE_ALL, MARK);
    if (codes) out = out.replace(DIGIT_RUN, CODE_MARK);
    return out;
}

/**
 * A deep copy of `node` with secrets masked. Same signature as typed-redact.js scrub(),
 * plus an options object: { codes } for the digit-run rule.
 */
export function scrub(node, secrets, shape = false, { codes = false } = {}) {
    if ((!secrets || !secrets.size) && !shape && !codes) return node;
    const opts = { shape, codes };
    const walk = (n) => {
        if (typeof n === 'string') return scrubString(n, secrets, opts);
        if (Array.isArray(n)) return n.map(walk);
        if (n && typeof n === 'object') return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, walk(v)]));
        return n;
    };
    return walk(node);
}

/** URLs (absolute or from the root) lose their query and fragment: either may carry a token. */
export function stripUrlQueries(str) {
    return str.replace(/((?:\b[a-z][a-z0-9+.-]*:\/\/|\/)[^\s"'<>?#]*)[?#][^\s"'<>)]*/gi, '$1');
}

/** Chat and minigame text, and console errors: flag shapes and digit runs masked, then cut. */
export function maskText(str, max = 600) {
    if (typeof str !== 'string') return null;
    return scrubString(str, null, { shape: true, codes: true }).slice(0, max);
}

/** Flag shapes only. */
export function maskFlags(str) {
    return typeof str === 'string' ? str.replace(FLAG_SHAPE_ALL, MARK) : str;
}
