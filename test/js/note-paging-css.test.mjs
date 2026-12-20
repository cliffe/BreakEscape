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

test('container row buttons: 2px border, no radius, 44px minimum', () => {
    const r = rule('.notes-minigame-nav-container--container .minigame-button.notes-minigame-nav-button');
    assert.match(r, /border:\s*2px solid/);
    assert.match(r, /border-radius:\s*0/);
    assert.match(r, /min-height:\s*(4[4-9]|[5-9]\d)px/);
    assert.match(r, /min-width:\s*(4[4-9]|[5-9]\d)px/);
});

test('container row counter: 2px border, no radius, long names clip with an ellipsis', () => {
    const r = rule('.notes-minigame-nav-container--container .notes-minigame-counter');
    assert.match(r, /border:\s*2px solid/);
    assert.match(r, /border-radius:\s*0/);
    assert.match(r, /text-overflow:\s*ellipsis/);
    assert.match(r, /max-width:/);
});
