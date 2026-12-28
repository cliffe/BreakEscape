// Casebook as a book: CSS rules the jsdom view tests cannot see. Run with: node test/js/casebook-book-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const book = readFileSync(join(css, 'intel-board-casebook-book.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const B = ':root .ded-root[data-casebook="book"]';
const rule = (sel) => {
    const at = book.indexOf(`${B} ${sel} {`);
    assert.ok(at >= 0, `a rule for ${sel}`);
    return book.slice(at, book.indexOf('}', at));
};
const SHORT = '@media (max-height: 560px), (max-width: 1000px) {';

test('names wrap on the ledger and the person page rather than clip', () => {
    assert.match(rule('.ded-book-phead .ded-name'), /white-space: normal/);
    assert.match(rule('.ded-book-row .ded-name'), /white-space: normal;[^}]*overflow-wrap: anywhere/);
});

test('every topic group is as wide as its widest row (--n tiles)', () => {
    assert.match(rule('.ded-tilegroup'), /min-width: calc\(var\(--bk-tile\) \* var\(--n, 1\)/);
});

test('the More below cue shows on the book page, and on a short screen sits mid-foot clear of the headshots', () => {
    assert.doesNotMatch(rule('.ded-more-cue'), /display: none|visibility: hidden/);
    const at = book.indexOf(SHORT);
    assert.ok(at >= 0, 'a short-screen block');
    const block = book.slice(at, book.indexOf('}\n}', at) + 3);
    assert.match(block, /\.ded-more-cue\[data-page\] \{[^}]*left: 50%;[^}]*right: auto/);
});

test('told clues are pencil at every size: pencil frame, faded colour, no found-tile fill, mark inside the box', () => {
    assert.match(rule('.ded-book-tile.ded-book-told::after'), /casebook_frame_pencil\.png/);
    assert.match(rule('.ded-book-tile.ded-book-told .ded-glyph-img'), /saturate\(0\.35\)/);
    assert.match(book, /\.ded-narrow \.ded-book-tile\.ded-book-told \{[^}]*background-image: none !important/);
    assert.match(rule('.ded-narrow .ded-book-tile.ded-book-told::after'), /border-width: 4px;[^}]*casebook_frame_pencil\.png/);
    assert.match(book, /\.ded-narrow \.ded-book-tile\.ded-book-told \.ded-glyph-img,[^{]*\{[^}]*saturate\(0\.35\)/);
    assert.match(rule('.ded-narrow .ded-book-pencil'), /right: 0; bottom: 0/);
});

test('fold: the mark buttons show their words, and "View the debrief" is at least 40px high at the page top', () => {
    const at = book.indexOf('@media (max-width: 1000px), (max-height: 560px) {');
    const block = book.slice(at, book.indexOf('}\n}', at) + 3);
    const word = block.match(/\.ded-narrow \.ded-book-marks \.ded-radio-word \{[^}]*\}/)[0];
    assert.match(word, /position: static/);
    assert.doesNotMatch(word, /clip: rect/);
    assert.match(block, /\.ded-narrow \.ded-book-act \.ded-btn \{[^}]*min-height: 40px/);
    assert.match(block, /\.ded-narrow \.ded-book-act \{[^}]*position: sticky/);
});

test('the outcome page scrolls on every screen, wide ones too, so Finish stays in reach', () => {
    const wide = book.slice(0, book.indexOf(`${B} .ded-body:has(> .ded-debrief) {`));
    assert.match(rule('.ded-body:has(> .ded-debrief)'), /overflow-y: auto/);
    assert.equal(wide.split('{').length, wide.split('}').length, 'the rule sits outside any media query');
});

test('clue words from many sources wrap and, past the screen height, scroll inside a box that stays on screen', () => {
    const tip = rule('.ded-cluetip');
    assert.match(tip, /max-width: min\(360px, calc\(100vw - 8px\)\)/, 'never wider than a 390px phone');
    assert.match(tip, /border: 2px solid/);
    assert.doesNotMatch(tip, /border-radius: [1-9]/);
    const all = book.slice(book.indexOf(`${B} .ded-cluetip {`), book.indexOf(`${B} .ded-cluetip-close {`));
    assert.match(all, /max-height: calc\(100d?vh - 8px\)/);
    const text = rule('.ded-cluetip-text');
    assert.match(text, /white-space: pre-line/, 'one source to a line');
    assert.match(text, /overflow-y: auto/);
    assert.match(text, /max-height: calc\(100d?vh - 30px\)/);
    const alone = rule('button.ded-book-moreheard.is-alone');
    assert.match(alone, /min-width: 40px; min-height: 40px/, 'a touch target');
    assert.match(alone, /border-radius: 0/);
});

test('the open row is marked in ink, never in red: red beside a face reads as guilty', () => {
    const rule = readFileSync(new URL('../../public/break_escape/css/intel-board-casebook-book.css', import.meta.url), 'utf8').match(/\.ded-book-row\.is-open \{([^}]*)\}/)[1];
    assert.match(rule, /inset 6px 0 0 var\(--bk-ink\)/);
    assert.doesNotMatch(rule, /--bk-accent/);
});
