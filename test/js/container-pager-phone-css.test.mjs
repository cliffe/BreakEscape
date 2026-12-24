// The container pager beside a note on a phone held sideways: its counter and notice lines take no
// width of their own (a long place name stretched the strip over the page), and beside a paper
// sheet the strip is sized from the sheet. Run with: node test/js/container-pager-phone-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/notes.css'), 'utf8');
const blocks = css.split('@media ').filter(b => b.startsWith('(orientation: landscape) and (max-height: 500px) {')).join('\n');
const strip = '.notes-minigame-nav-container--container:not(.notes-pager-row--file)';
const rule = (sel) => {
    const at = blocks.indexOf(`${sel} {`);
    assert.notEqual(at, -1, sel);
    return blocks.slice(at, blocks.indexOf('}', at));
};

test('the counter and the notice take the strip\'s width, never set it', () => {
    assert.match(rule(`${strip} :is(.notes-minigame-counter, .notes-pager-notice)`), /width: 0;\s*min-width: 100%;/);
});

test('the "Added ... to your notes" line wraps instead of being cut short', () => {
    assert.match(rule(`${strip} .notes-pager-notice`), /white-space: normal/);
});

test('beside a sheet the strip ends before the sheet starts', () => {
    const r = rule(`.minigame-container:is(.notice-paper, .notice-aged) ${strip}`);
    // left: 8px plus this width leaves 8px of gap
    assert.match(r, /width: calc\(50vw - var\(--notice-width\) \/ 2 - 16px\)/);
    assert.match(r, /max-width: none/);
});
