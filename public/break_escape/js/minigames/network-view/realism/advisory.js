/**
 * The fictional advisory id of a finding (ATTACKS.md section 6): one function, so the format is a
 * one-line change. Ids are fictional on purpose: the year is always 0000, which no real CVE id uses, so
 * none collides with a real, unrelated advisory. Seeded from the finding id, so the same finding always shows the same id in
 * the scan report and in the console's module references, and every finding gets one whatever its
 * kind (an id never hints at what the weak spot is). Pure: no clock or random source.
 */

// THE FORMAT. Change this one line to change every advisory id the game prints.
const format = (number) => `CVE-0000-${number}`;

/** A small stable hash of a string (FNV-1a, 32 bit). */
function hash(text) {
    let h = 0x811c9dc5;
    for (const ch of String(text ?? '')) {
        h ^= ch.codePointAt(0);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

const yearOf = (h) => 2018 + (h % 7);

/** The advisory id for a seed (a finding id): `CVE-0000-31416`. */
export function advisoryId(seed) {
    const h = hash(seed);
    return format(String(10000 + (Math.floor(h / 7) % 90000)));
}

/** The disclosure date that goes with the advisory of the same seed: `2023-05-14`. */
export function disclosureDate(seed) {
    const h = hash(seed);
    const month = 1 + (Math.floor(h / 631) % 12);
    const day = 1 + (Math.floor(h / 7919) % 28);
    return `${yearOf(h)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
