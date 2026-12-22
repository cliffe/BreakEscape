/**
 * Writers type " -- " for a dash in ink and scenario text. Shown as typed it
 * reads as two hyphens, so at display time only it becomes a spaced en dash.
 * Stored text (history, saves) and TTS input keep the original, so cached
 * audio, which is keyed on the text, stays valid.
 *
 *   "isolated -- no network"  -> "isolated – no network"
 *   "isolated--no network"    -> "isolated – no network"
 *   "I was--"                 -> "I was –"
 *
 * Runs of three or more hyphens ("---") are left alone. So is a command, where "--" is
 * typed as it stands: anything in `backticks`, a ``` fence or <code>, and "--" straight before a path
 * ("cat -- /etc/hosts").
 */
const EN_DASH = '–';

export function displayDashes(text) {
    if (typeof text !== 'string' || !text.includes('--')) return text;
    // Odd parts are the quoted commands; an unpaired backtick quotes nothing
    return text.split(/(```[\s\S]*?```|<code\b[^>]*>[\s\S]*?<\/code>|`[^`\n]*`)/i).map((part, i) => (i % 2 ? part : proseDashes(part))).join('');
}

function proseDashes(text) {
    return text
        // spaced: " -- " (any run of whitespace either side, not part of "---", not before a path)
        .replace(/(^|[^-])[ \t]+--[ \t]+(?!~?\/|\.{1,2}\/)(?=[^-]|$)/g, `$1 ${EN_DASH} `)
        // trailing, a broken-off line: "I was--" or "I was --" (end of line or before a closing quote)
        .replace(/([\p{L}\p{N}])[ \t]*--(?![ \t]+(?:~?\/|\.{1,2}\/))(?=$|[\s'"’”)])/gmu, `$1 ${EN_DASH}`)
        // bare, between words: "word--word"
        .replace(/([\p{L}\p{N}.,!?'"’”)])--(?=[\p{L}\p{N}‘“(])/gu, `$1 ${EN_DASH} `);
}
