// The closing card's lines are separate rows, and the card's text reads with a space between
// them. Before the fix the rows were bare blocks, so a reader of textContent (screen reader,
// a headless agent) got "could get.A keylogger" run together.
// Run with: node test/js/credits-card-lines-separated.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape/js/music');
const js = readFileSync(join(root, 'bond-visualiser.js'), 'utf8');
const { buildEndSequence } = await import(join(root, 'closing-sequence.js'));

test('buildEndSequence keeps the card as separate lines', () => {
    const seq = buildEndSequence({ closingCard: { lines: ['Asked how far a visitor could get.', 'A keylogger got in.'] } }, {}, () => true);
    assert.deepEqual(seq[0].lines, ['Asked how far a visitor could get.', 'A keylogger got in.']);
});

test('the card loop in _drawCreditItem puts whitespace between rows (extracted and run in jsdom)', () => {
    // The roll and a skip both draw through _drawCreditItem
    const fn = js.slice(js.indexOf('function _drawCreditItem'), js.indexOf('function _finishCredits'));
    const start = fn.indexOf("label.textContent = '';\n        for (const line of item.lines)");
    assert.ok(start >= 0, 'card loop found');
    const end = fn.indexOf('\n    } else {', start);   // the loop ends where the single-line branch starts
    const body = fn.slice(start, end).replace(/if \(_themeDef\.logCredits[^\n]*\n/, '');
    const dom = new JSDOM('<div id="l"></div>');
    const document = dom.window.document;
    const label = document.getElementById('l');
    const displayDashes = (t) => t;
    const item = { lines: ['Ledgerwell Ltd asked how far a visitor could get.', 'A keylogger, dropped devices and a held door.'] };
    new Function('document', 'label', 'item', 'displayDashes', body)(document, label, item, displayDashes);
    assert.equal(label.querySelectorAll('.bv-cr-card-line').length, 2);
    assert.match(label.textContent, /could get\. A keylogger/);
    assert.doesNotMatch(label.textContent, /get\.A/);
});
