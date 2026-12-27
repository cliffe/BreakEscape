// Phone held sideways: the casebook board shows the suspects before the quests, in DOM order too.
// Run with: node test/js/deduction-short-landscape.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const root = new URL('../../public/break_escape/', import.meta.url);
const { fitBoard, SHORT_BOARD_QUERY } = await import(new URL('js/minigames/intel-board/deduction-icon-view.js', root));

test('quests move after the board on a short landscape screen and back', () => {
    let short = true;
    window.matchMedia = (q) => ({ matches: short && q === SHORT_BOARD_QUERY });
    document.body.className = 'hud-compact';
    document.body.innerHTML = '<div><div class="ded-icons"><section class="ded-quests"></section><div class="ded-board"></div><footer></footer></div></div>';
    const wrap = document.querySelector('.ded-icons');
    const order = () => [...wrap.children].map((c) => c.className || c.tagName).join();
    fitBoard(wrap); fitBoard(wrap);
    assert.equal(order(), 'ded-board,ded-quests,FOOTER');
    short = false;
    fitBoard(wrap); fitBoard(wrap);
    assert.equal(order(), 'ded-quests,ded-board,FOOTER');
});

test('the layout rules are all inside the short landscape query, with no font or height change', () => {
    const css = readFileSync(new URL('css/intel-board-deduction-icons.css', root), 'utf8');
    const block = css.slice(css.indexOf(`@media ${SHORT_BOARD_QUERY}`));
    assert.match(block, /flex-direction: row; flex-wrap: wrap/); // the base board is a column: without this no line is shared
    assert.match(block, /\.ded-card-head \{ flex: 0 0 176px/);
    assert.doesNotMatch(block, /font-size|[^-]height\s*:\s*\d|order\s*:/);
});

test('sideways, the key bar is not sticky: it scrolls away with the toolbar it shares a line with, so no text is ever under it', () => {
    const css = readFileSync(new URL('css/intel-board-deduction-icons.css', root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const block = css.slice(css.indexOf(`@media ${SHORT_BOARD_QUERY}`));
    assert.match(block, /\.ded-root \.ded-icons\.ded-narrow > \.ded-key \{[^}]*position: static;/);
    // the upright phone keeps its full-width sticky bar
    const before = css.slice(0, css.indexOf(`@media ${SHORT_BOARD_QUERY}`));
    assert.match(before, /\.ded-root \.ded-key \{\s*position: sticky;/);
});
