/**
 * The fictional advisory id of a finding (ATTACKS.md section 6), and its disclosure date. Missions and fixtures
 * write the placeholder `CVE-0000-NNNNN`; the screen shows `CVE-<year>-9NNNNN`, the year being the year of the day
 * the game started (the start day, passed in by the caller). Seeded from the finding id, so the same finding always
 * shows the same id in the scan report and in the console's module references. Only a software flaw (`unpatched`)
 * whose kind is shown has one on screen (cli-gen/defaults.js hasAdvisory): a setting mistake or a password problem
 * is no CVE, and a hidden kind shows none. Pure: no clock or random source; the start day comes in
 * as a `YYYY-MM-DD` string, and FALLBACK_DAY stands in when there is none.
 */

/** The digit put in front of every shown number, so a shown id reads as `CVE-2026-931416`. */
export const NUMBER_LEAD = '9';

/** The start day used when the caller has none (no game and no clock, as in the node tests). */
export const FALLBACK_DAY = '2026-12-31';

const DAY_RE = /^(\d{4})-(\d\d)-(\d\d)$/;
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
const pad = (n, w = 2) => String(n).padStart(w, '0');

/** Whether a string is a real calendar day `YYYY-MM-DD` (year 1000 or later). */
export function isDay(text) {
    const m = DAY_RE.exec(String(text ?? ''));
    if (!m) return false;
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return y >= 1000 && mo >= 1 && mo <= 12 && d >= 1 && d <= daysIn(y, mo);
}

/** The start day to use: the one given if it is a real day, else FALLBACK_DAY. */
export function dayOf(day) {
    return isDay(day) ? day : FALLBACK_DAY;
}

/** The year of the start day, as a number. */
export const yearOfDay = (day) => Number(dayOf(day).slice(0, 4));

/** A small stable hash of a string (FNV-1a, 32 bit). */
function hash(text) {
    let h = 0x811c9dc5;
    for (const ch of String(text ?? '')) {
        h ^= ch.codePointAt(0);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

/** The seeded five-digit number of a seed (a finding id): `31416`. Unchanged from the placeholder years. */
export function seedNumber(seed) {
    return String(10000 + (Math.floor(hash(seed) / 7) % 90000));
}

/** The five-digit number after `number`, 99999 going round to 10000 (used to step past a number already taken). */
export function nextNumber(number) {
    const n = Number(number);
    return String(Number.isInteger(n) && n >= 10000 && n < 99999 ? n + 1 : 10000);
}

/** The shown id for a placeholder number on a start day: `shownId('31416', '2026-05-01')` is `CVE-2026-931416`. */
export function shownId(number, day) {
    return `CVE-${yearOfDay(day)}-${NUMBER_LEAD}${number}`;
}

/** The advisory id for a seed (a finding id) on a start day: `CVE-2026-931416`. */
export function advisoryId(seed, day) {
    return shownId(seedNumber(seed), day);
}

/**
 * A month and day placed no later than the start day: in `year` (the start day's year when not given), else the
 * nearest earlier year that keeps it on or before the start day. 29 February becomes 28 February in a year without one.
 */
export function capDate(month, dayOfMonth, day, year = null) {
    const start = dayOf(day);
    const startYear = Number(start.slice(0, 4));
    let y = Number.isInteger(year) ? Math.min(year, startYear) : startYear;
    const mo = Math.min(12, Math.max(1, Number(month) || 1));
    const d = Math.max(1, Number(dayOfMonth) || 1);
    let text = `${pad(y, 4)}-${pad(mo)}-${pad(Math.min(d, daysIn(y, mo)))}`;
    if (text > start) {
        y -= 1;
        text = `${pad(y, 4)}-${pad(mo)}-${pad(Math.min(d, daysIn(y, mo)))}`;
    }
    return text;
}

/** The disclosure date that goes with the advisory of the same seed, never later than the start day: `2026-05-14`. */
export function disclosureDate(seed, day) {
    const h = hash(seed);
    return capDate(1 + (Math.floor(h / 631) % 12), 1 + (Math.floor(h / 7919) % 28), day);
}

/** The disclosure date for a written id with a year of its own (`VDB-2019-1234`): that year, or earlier if it would be later than the start day. */
export function datedInYear(seed, year, day) {
    const h = hash(seed);
    return capDate(1 + (Math.floor(h / 631) % 12), 1 + (Math.floor(h / 7919) % 28), day, year);
}

const PLACEHOLDER_ID = /(?<![A-Za-z0-9])(cve)([-_])0000\2(\d+)(?!\d)/gi;
// Any other short prefix with year 0000 (`TRN-0000-0101`): the year is filled in and nothing else changes
const OTHER_ID = /(?<![A-Za-z0-9])([a-z]{2,5})([-_])0000\2(\d+)(?!\d)/gi;
const PLACEHOLDER_DATE = /(^|[^\d-])0000-(\d\d)-(\d\d)(?![\d-])/g;

/** Whether an id is the placeholder form a mission writes (`CVE-0000-31416`). */
export const isPlaceholder = (id) => /^CVE-0000-\d+$/i.test(String(id ?? '').trim());

/** The number of a placeholder id (`31416`), else null. */
export function placeholderNumber(id) {
    const m = /^CVE-0000-(\d+)$/i.exec(String(id ?? '').trim());
    return m ? m[1] : null;
}

/**
 * Written text as the screen shows it: every placeholder id (`CVE-0000-31416`, `cve_0000_31416`) in the shown form of
 * the start day's year, and every placeholder date (`0000-07-04`) in the start day's year, or the year before when it
 * would be later. Another id of year 0000 (`TRN-0000-0101`) gets the year only (`TRN-2026-0101`). Anything else, a real-looking id a mission wrote in full included, is left alone.
 */
export function showText(text, day) {
    if (typeof text !== 'string') return text;
    const year = yearOfDay(day);
    return text
        .replace(PLACEHOLDER_ID, (all, cve, sep, n) => `${cve}${sep}${year}${sep}${NUMBER_LEAD}${n}`)
        .replace(OTHER_ID, (all, prefix, sep, n) => (/^cve$/i.test(prefix) ? all : `${prefix}${sep}${year}${sep}${n}`))
        .replace(PLACEHOLDER_DATE, (all, before, mo, d) => `${before}${capDate(Number(mo), Number(d), day)}`);
}

/**
 * `showText` for the words of one finding that has one shown id and disclosure date of its own: the first placeholder
 * id and the first placeholder date in the text, and their repeats, are that one. Any other placeholder in it is a
 * second id or date and is shown as `showText` shows it. The separators and the case of `cve` are kept.
 */
export function showOwnText(text, id, date, day) {
    if (typeof text !== 'string') return text;
    const [, year, number] = String(id).split('-');
    let firstNumber = null;
    let firstDate = null;
    return showText(text
        .replace(PLACEHOLDER_ID, (all, cve, sep, n) => {
            firstNumber ??= n;
            return n === firstNumber ? `${cve}${sep}${year}${sep}${number}` : all;
        })
        .replace(PLACEHOLDER_DATE, (all, before, mo, d) => {
            firstDate ??= `${mo}-${d}`;
            return `${mo}-${d}` === firstDate ? `${before}${date}` : all;
        }), day);
}

// What a finding with no number must not show: a CVE id of any year, another id of year 0000, a placeholder date
const NO_NUMBER = String.raw`(?:(?<![A-Za-z0-9])(?:cve[-_]\d{4}[-_]\d+|[a-z]{2,5}[-_]0000[-_]\d+)(?!\d)|(?<![\d-])0000-\d\d-\d\d(?![\d-]))`;
const LEAD_IN = String.raw`(?:see|ref(?:erence)?s?|tracked as|logged as|known as|advisory|id|disclosure date|disclosed(?: on)?|published(?: on)?|dated|as|under|on|in|since)`;
const NO_NUMBER_LIST = String.raw`${NO_NUMBER}(?:\s*(?:,|and|&)\s*(?:${LEAD_IN}\b[\s:]*)?${NO_NUMBER})*`;

/**
 * Written words for a finding with no number: every id and placeholder date is taken out, with the brackets and the
 * lead-in words ("see", "disclosed on") that held it, and the punctuation left behind is tidied. A path or script name
 * (no spaces) that loses a whole part gives '', so the caller uses its default. Words with no id come back as they are.
 */
export function dropIds(text) {
    if (typeof text !== 'string' || !new RegExp(NO_NUMBER, 'i').test(text)) return text;
    if (!/\s/.test(text.trim())) {
        const parts = text.trim().split('/').map(p => p
            .replace(new RegExp(NO_NUMBER, 'gi'), '')
            .replace(/([-_.])[-_.]+/g, '$1')
            .replace(/^[-_.:]+|[-_.:]+$/g, ''));
        return parts.every(Boolean) ? parts.join('/') : '';
    }
    const out = text
        .replace(new RegExp(String.raw`\s*[(\[]\s*(?:${LEAD_IN}\b[\s:]*)?${NO_NUMBER_LIST}\s*[)\]]`, 'gi'), '')
        .replace(new RegExp(String.raw`(?:\b${LEAD_IN}\b[\s:]*)?${NO_NUMBER_LIST}`, 'gi'), '')
        .replace(/[(\[]\s*[)\]]/g, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/ +(?=[.,;:!?)\]])/g, '')
        .replace(/([.!?])(?:\s*[,;:.])+(?=\s|$)/g, '$1')
        .replace(/[,;:]+(?=\s*[.!?])/g, '')
        .replace(/^[\s,;:.\-–]+|[\s,;:\-–]+$/g, '');
    return /^\s*[A-Z]/.test(text) ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}

/**
 * The number a typed id stands for, for matching: `CVE-2026-931416`, `cve-2025-931416`, `2026-931416`, `931416`,
 * the placeholder `CVE-0000-31416` and `31416` all give `31416`. Null when the word is no id.
 */
export function typedNumber(word) {
    const w = String(word ?? '').trim().toLowerCase().replace(/^cve[-_:]?/, '');
    const m = /^(?:(\d{4})[-_])?(\d{5,6})$/.exec(w);
    if (!m) return null;
    const n = m[2];
    if (n.length === 6) return n.startsWith(NUMBER_LEAD) ? n.slice(1) : null;
    return n;
}

/** The placeholder number of a shown id (`CVE-2026-931416` gives `31416`), else null. */
export function shownNumber(id) {
    const m = /^CVE-\d{4}-(\d+)$/i.exec(String(id ?? '').trim());
    if (!m) return null;
    return m[1].length === 6 && m[1].startsWith(NUMBER_LEAD) ? m[1].slice(1) : null;
}
