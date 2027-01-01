/**
 * MSF TABLES
 * ==========
 * The framework console's table layout: blank line, title, `=` rule, blank line, indented head with a `-` rule
 * under each column name, rows padded to the widest cell (or cut to the column's `max`), blank line. Pure: no DOM, storage, clock
 * or random source. A line is an array of spans `{ text, cls?, w? }`, as in scanner-output.js; a
 * cell's text is padded and carries `w`, so it lines up both as plain text and in the log. `breakAt` puts an empty span
 * of class BREAK_CLASS before a column on every line: a narrow log starts a new line there (network-console.css), and
 * as text it adds nothing.
 */

import { cleanText as clean } from './clean-text.js';

/** Every fixed string this module can print: none of its own, all text comes from the caller. */
export const TEMPLATES = Object.freeze([]);

/** The class of the empty span a narrow log breaks a row at. */
export const BREAK_CLASS = 'network-term-break';

const GAP = 2;
const MAX_W = 80; // the widest cell the log accepts (terminal-format.js)

const ELLIPSIS = '...';
/** A cell cut to `max` characters, ending `...`; no `max` (or not a positive whole number), as it is. */
function cut(text, max) {
    if (!Number.isInteger(max) || max < 1 || text.length <= max) return text;
    const chars = Array.from(text.slice(0, max * 2 + 2));
    return max > ELLIPSIS.length ? `${chars.slice(0, max - ELLIPSIS.length).join('')}${ELLIPSIS}` : chars.slice(0, max).join('');
}
const span = (text, cls) => (cls ? { text, cls } : { text });
const blank = () => [span('')];

/**
 * @param {string} title  '' or null for a table without a title
 * @param {string[]} columns  column names
 * @param {Array<Array<string|number>>} rows  one array of cells per row; anything else is ignored
 * @param {{ indent?: number, empty?: string, underline?: boolean, max?: number[], breakAt?: number }} [options]
 *   `max` is the widest a column's cells may be, by column (a gap leaves that column free).
 *   `empty` is printed (cls note) in place of the table when there are no rows; with no `empty`
 *   the head and rule still print. `underline: false` leaves out the `=` rule under the title. `breakAt`: the column a
 *   narrow log starts a row's second line at (head and rule too, so they keep the rows' shape).
 * @returns {Array<Array<{ text: string, cls?: string, w?: number }>>}
 */
export function table(title, columns, rows, { indent = 3, empty, underline = true, max = [], breakAt = null } = {}) {
    const out = [];
    const name = clean(title);
    if (name) {
        out.push(blank(), [span(name, 'head')]);
        if (underline) out.push([span('='.repeat(name.length), 'head')]);
        out.push(blank());
    }
    const body = (Array.isArray(rows) ? rows : []).filter(Array.isArray).map(r => columns.map((c, i) => cut(clean(r[i]), max?.[i])));
    if (!body.length && empty) {
        out.push([span(clean(empty), 'note')], blank());
        return out;
    }
    const heads = columns.map(clean);
    const all = [heads, heads.map(h => '-'.repeat(h.length)), ...body];
    const widths = heads.map((h, i) => Math.max(...all.map(r => r[i].length)));
    all.forEach((cells, n) => {
        const cls = n === 0 ? 'head' : undefined;
        const line = indent > 0 ? [{ text: ' '.repeat(indent), w: indent }] : [];
        cells.forEach((text, i) => {
            if (i === breakAt && i > 0) line.push(span('', BREAK_CLASS));
            if (i === cells.length - 1) { line.push(span(text, cls)); return; }
            const w = widths[i] + GAP;
            line.push({ ...span(text.padEnd(w), cls), w: Math.min(MAX_W, w) });
        });
        out.push(line);
    });
    out.push(blank());
    return out;
}
