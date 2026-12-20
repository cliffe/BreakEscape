/**
 * Container note paging: the container row's pixel-art rules (EH1 slice 1).
 * Run: node test/js/note-paging-css.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css/notes.css'), 'utf8');
const rule = (selector) => {
    const at = css.indexOf(`${selector} {`);
    assert.notEqual(at, -1, `rule for ${selector}`);
    return css.slice(at, css.indexOf('}', at));
};

test('container row buttons: no radius, 44px minimum, and no border shorthand to wipe a theme skin', () => {
    const r = rule('.notes-minigame-nav-container--container .minigame-button.notes-minigame-nav-button');
    assert.doesNotMatch(r, /border-radius/, 'notes.css may carry no radius (notepad-portrait-height)');
    assert.match(r, /min-height:\s*(4[4-9]|[5-9]\d)px/);
    assert.match(r, /min-width:\s*(4[4-9]|[5-9]\d)px/);
    // `border:` resets border-image, and the game always sets data-ui-theme (display-settings.js)
    assert.doesNotMatch(r, /(^|[\s;{])border\s*:/, 'the shorthand would drop the 9-slice');
    assert.doesNotMatch(r, /border-image\s*:\s*none/);
});

test('container row buttons with no UI theme: a 2px border', () => {
    const r = rule(':root:not([data-ui-theme]) .notes-minigame-nav-container--container .minigame-button.notes-minigame-nav-button');
    assert.match(r, /border:\s*2px solid/);
});

test('no other rule for the container row resets the button border', () => {
    const themed = css.split('}').filter(block => /notes-minigame-nav-container--container[^{]*notes-minigame-nav-button/.test(block)
        && !/:root:not\(\[data-ui-theme\]\)/.test(block));
    for (const block of themed) assert.doesNotMatch(block, /(^|[\s;{])border\s*:/, block);
});

test('container row counter: 2px border, no radius, long names clip with an ellipsis', () => {
    const r = rule('.notes-minigame-nav-container--container .notes-minigame-counter');
    assert.match(r, /border:\s*2px solid/);
    assert.doesNotMatch(r, /border-radius/, 'notes.css may carry no radius (notepad-portrait-height)');
    assert.match(r, /text-overflow:\s*ellipsis/);
    assert.match(r, /max-width:/);
});
