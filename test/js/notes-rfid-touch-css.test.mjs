// Touch screens: the note reader's pencil and MORE cue, and the card cloner's buttons, take a
// 44px tap; a note heading is not cut to one line on a short screen with room for two.
// Run with: node test/js/notes-rfid-touch-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const read = (f) => readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const notes = read('notes.css');
const rfid = read('rfid-minigame.css');

test('pencil and MORE cue: 44px unseen reach on touch', () => {
    assert.match(notes, /\.notes-minigame-edit-btn::before \{[^}]*width: 44px;[^}]*height: 44px;/);
    assert.match(notes, /\.notes-minigame-more::before \{[^}]*top: -2px;[^}]*height: 44px;/);
});

test('cloner rows, footer buttons and "More below" are 44px on touch', () => {
    assert.match(rfid, /\.flipper-menu-item,\s*\.flipper-button,\s*\.flipper-button-back,\s*\.flipper-zero-frame button\.flipper-more \{\s*min-height: 44px;/);
});

test('short landscape heading: two lines, one under 360px high', () => {
    assert.match(notes, /max-height: 640px\) \{\s*\.notes-minigame-title \{[^}]*-webkit-line-clamp: 2;/);
    assert.match(notes, /max-height: 359px\) \{\s*\.notes-minigame-title \{ -webkit-line-clamp: 1;/);
});
