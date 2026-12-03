/**
 * The doom bar's engine-owned strings (DOOM_BAR_DESIGN.md section 1.5).
 *
 * Pure: no imports, no DOM, no side effects at load. A mission overrides any of the nine rows through
 * `doom.strings`; a key that is not one of them is ignored. Placeholders are `{name}`.
 */

export const DOOM_STRING_KEYS = ['riseTitle', 'fallTitle', 'passedTitle', 'cardNext', 'cardPassed', 'cardRecent', 'collapsed', 'buttonName', 'summedTitle'];

const TABLE = {
    riseTitle: '{label} rises',
    fallTitle: '{label} falls',
    passedTitle: '{threshold}',
    cardNext: 'Next: {threshold} at {at}',
    cardPassed: 'Passed',
    cardRecent: 'Recent',
    collapsed: '{label}: {readout}',
    buttonName: '{label}: {readout}, details',
    summedTitle: '{title} by {amount}' // a toast that folds several entries
};

/** The table with the mission's overrides (non-empty strings on the nine known keys only). */
export function doomStrings(overrides) {
    const out = { ...TABLE };
    if (overrides && typeof overrides === 'object' && !Array.isArray(overrides)) {
        for (const k of DOOM_STRING_KEYS) {
            if (typeof overrides[k] === 'string' && overrides[k] !== '') out[k] = overrides[k];
        }
    }
    return out;
}

/** Replace `{name}` placeholders from vars; an unknown placeholder is left as written. */
export function fillDoom(template, vars = {}) {
    return String(template).replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m));
}
