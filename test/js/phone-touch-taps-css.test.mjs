// Phone sweep F3, F5 and F6: 40 px taps on touch for the objectives X and aim headers, the close X
// buttons, menu selects and edit observations; the sideways note pager in two lines. Desktop is
// unchanged: every tap rule sits under (pointer: coarse), the pager under short-screen queries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sheet = name => readFileSync(join(root, `public/break_escape/css/${name}.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// the text of every block of one @media query, joined
function media(css, query) {
    let out = '';
    const head = `@media ${query} {`;
    for (let at = css.indexOf(head); at >= 0; at = css.indexOf(head, at + 1)) {
        let depth = 1, i = at + head.length;
        for (; depth; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
        out += css.slice(at + head.length, i - 1);
    }
    return out;
}
const touch = name => media(sheet(name), '(pointer: coarse)');
// the body of the first rule whose selector list ends with exactly this selector
function rule(block, selector) {
    const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`(?:^|[{},])\\s*${esc}\\s*\\{([^}]*)\\}`).exec(block);
    assert.ok(m, `no rule for ${selector}`);
    return m[1];
}
const px = (body, prop) => Number(new RegExp(`(?:^|;|\\s)${prop}:\\s*(-?\\d+)px`).exec(body)?.[1]);

function tapsAtLeast40(sheetName, selector) {
    const block = touch(sheetName);
    const hit = rule(block, `${selector}::before`);
    assert.match(hit, /content:\s*''/);
    assert.match(hit, /position:\s*absolute/);
    assert.ok(px(hit, 'width') >= 40 && px(hit, 'height') >= 40, `${selector} tap area`);
}

test('F3: objectives X and aim headers', () => {
    // the X already has its pseudo-element at 32px; touch only grows it
    const base = rule(sheet('objectives'), '.objectives-toggle::before');
    assert.match(base, /content:\s*''/);
    assert.match(base, /position:\s*absolute/);
    const toggle = rule(touch('objectives'), '.objectives-toggle::before');
    assert.ok(px(toggle, 'width') >= 40 && px(toggle, 'height') >= 40, '.objectives-toggle tap area');
    const block = touch('objectives');
    assert.match(rule(block, '.aim-header'), /position:\s*relative/);
    const hit = rule(block, '.aim-header::before');
    // the header is 29px high: the overhang above and below makes up the rest
    assert.ok(29 - px(hit, 'top') - px(hit, 'bottom') >= 40);
});

test('F5: close X buttons take a 40 px tap and keep their art', () => {
    for (const [name, selector] of [['player_preferences', '.modal-close-button'], ['game-menu', '.game-menu-close']]) {
        tapsAtLeast40(name, selector);
        assert.match(rule(touch(name), selector), /position:\s*relative/);
        assert.doesNotMatch(rule(touch(name), selector), /width|height|padding/);
    }
});

test('F5: menu selects, the playlist included, are 40 px high on touch', () => {
    const block = touch('game-menu');
    assert.ok(px(rule(block, '.game-menu-page #music-widget-panel .mw-select'), 'min-height') >= 40);
    assert.match(block, /\.game-menu-field select,\s*\.game-menu-page #music-widget-panel \.mw-select\s*\{/);
});

test('F6: the edit-observations button takes a 40 px tap', () => {
    tapsAtLeast40('notes', '.notes-minigame-edit-btn');
});

test('F6: sideways, the counter has its own line and Prev and Next are as wide as their words', () => {
    const block = media(sheet('notes'), '(orientation: landscape) and (max-height: 500px)');
    const row = '.notes-minigame-nav-container--container:not(.notes-pager-row--file)';
    assert.match(rule(block, row), /grid-template-columns:\s*minmax\(max-content, 1fr\) minmax\(max-content, 1fr\);/);
    assert.match(rule(block, `${row} .notes-minigame-counter`), /grid-column:\s*1 \/ -1;\s*grid-row:\s*1;/);
});

test('F6: a long place name wraps under the count on short and narrow screens', () => {
    const block = media(sheet('notes'), '(max-height: 500px), (max-width: 480px)');
    assert.match(rule(block, '.notes-minigame-nav-container--container:not(.notes-pager-row--file) .notes-minigame-counter'), /flex-wrap:\s*wrap/);
});

test('F4: the "More below" cue is hidden except on touch or short screens', () => {
    const css = sheet('player_preferences');
    assert.match(css, /\.pp-more-below\s*\{\s*display:\s*none;\s*\}/);
    const block = media(css, '(max-height: 500px), (pointer: coarse)');
    assert.match(rule(block, '.player-preferences-modal-body.has-more-below .pp-more-below'), /display:\s*block/);
});
