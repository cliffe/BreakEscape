// The notepad's MORE cue is a button that scrolls the page down one page.
// Run with: node --test test/js/notes-more-button.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const src = readFileSync(join(root, 'js/minigames/notes/notes-minigame.js'), 'utf8');
const css = readFileSync(join(root, 'css/notes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Pull the pure helpers out of the module (it imports the browser framework)
const grab = (name) => src.match(new RegExp(`export function ${name}[\\s\\S]*?\\n}\\n`))[0].replace('export ', '');
const { moreScrollStep, moreBelow } = new Function(`${grab('moreScrollStep')}\n${grab('moreBelow')}\nreturn { moreScrollStep, moreBelow };`)();

test('a step is one page less two lines of overlap', () => {
    assert.equal(moreScrollStep(400, 20), 360);
    assert.equal(moreScrollStep(400), 364);
});
test('a tiny box still moves at least half a page', () => {
    assert.equal(moreScrollStep(50, 20), 25);
});
test('after a step to the end the cue is hidden again', () => {
    assert.equal(moreBelow(900, 400), true);
    assert.equal(moreBelow(400, 400), false);
});
test('the cue is a focusable button handling click, Enter and Space', () => {
    assert.match(src, /moreCue\.tabIndex = 0/);
    assert.match(src, /setAttribute\('role', 'button'\)/);
    assert.match(src, /addEventListener\(moreCue, 'click'[^\n]*stopPropagation[^\n]*_scrollMore/);
    assert.match(src, /e\.key === 'Enter' \|\| e\.key === ' '/);
    assert.match(src, /scrollTo\(\{ top, behavior: 'smooth' \}\)/);
});
test('the cue is clickable, pixel-styled, no radius', () => {
    const m = css.match(/\.notes-minigame-more \{([^}]*)\}/)[1];
    assert.match(m, /cursor: pointer/);
    assert.match(m, /pointer-events: auto/);
    assert.match(m, /Press Start 2P/);
    assert.match(m, /border: 2px solid/);
    assert.doesNotMatch(m, /border-radius/);
});
