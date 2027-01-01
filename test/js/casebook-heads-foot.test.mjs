// Casebook ledger column headings (the row grows, two lines at most) and the fold's solid footer.
// Run with: node test/js/casebook-heads-foot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const css = readFileSync(join(root, 'css/intel-board-casebook-book.css'), 'utf8');
const view = readFileSync(join(root, 'js/minigames/intel-board/deduction-book-view.js'), 'utf8');
const headLines = new Function(`${view.match(/export function headLines[\s\S]*?\n}\n/)[0].replace('export ', '')}; return headLines;`)();

test('"This morning" is two lines in a one-clue column; a third line takes the small size', () => {
    assert.equal(headLines('This morning', 7), 2);
    assert.equal(headLines('Where', 7), 1);
    assert.equal(headLines('Early this morning', 7), 3);
    assert.match(view, /> 2\) head\.classList\.add\('is-small'\)/);
});

test('the heading is in the flow, under its cells', () => {
    const rule = css.match(/\.ded-book-head \.ded-slot-short \{ position: static;[^}]*\}/)?.[0] || '';
    assert.match(rule, /grid-row: 2/);
    assert.ok(!/margin-bottom: 28px/.test(css));
});

test('on the fold the footer has the casebook leather, edge to edge', () => {
    const rule = css.match(/\.ded-book\.ded-narrow \.ded-book-foot::before \{[^}]*\}/)[0];
    assert.match(rule, /inset: -6px -4px -2px/);
    assert.match(rule, /casebook_leather9\.png'\) 16 fill/);
});
