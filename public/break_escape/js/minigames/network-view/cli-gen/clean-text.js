/**
 * CLEAN TEXT
 * ==========
 * The one cleaning function: control characters (line breaks and bidi controls included) in any
 * scenario-authored, server-sent or typed string become U+FFFD. A leaf module that imports
 * nothing, so any generator can use it without an import cycle. Pure.
 */
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/g;
const REPLACEMENT = '\uFFFD';

export function cleanText(v) {
    return String(v ?? '').replace(CONTROL_CHARS, REPLACEMENT);
}

/** Most characters a scenario's product, label or version prints with in a listing. */
export const FIELD_MAX = 60;

/** A scenario-authored listing field (product, label, version): cut at FIELD_MAX characters with an ellipsis. */
export function clipField(v) {
    if (v === null || v === undefined) return v;
    const text = String(v);
    return text.length > FIELD_MAX ? `${text.slice(0, FIELD_MAX - 3)}...` : text;
}
