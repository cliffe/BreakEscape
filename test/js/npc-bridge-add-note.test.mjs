// A note an NPC gives (NPCGameBridge.addNote) has the text and id the viewer and the save need.
// Run with: node test/js/npc-bridge-add-note.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
await import(pathToFileURL(join(js, 'minigames/notes/notes-minigame.js')).href);
const { NPCGameBridge } = await import(pathToFileURL(join(js, 'systems/npc-game-bridge.js')).href);
const { pickNote } = await import(pathToFileURL(join(js, 'state-sync.js')).href);
const { notebookPageLook } = await import(pathToFileURL(join(js, 'systems/notice-style.js')).href);

test('an NPC note carries text and a unique id, and saves whole', () => {
    window.gameState = { notes: [] };
    const bridge = new NPCGameBridge();
    assert.equal(bridge.addNote('Plan', 'Meet at six.').success, true);
    assert.equal(bridge.addNote('Route', 'Use the stairs.').success, true);
    const [a, b] = window.gameState.notes;
    assert.equal(a.text, 'Meet at six.');
    assert.notEqual(a.id, b.id);
    assert.equal(pickNote(a).text, 'Meet at six.');
    assert.equal(notebookPageLook(a, {}), 'written');
    // window.addNote's de-duplication reads every note's text
    assert.doesNotThrow(() => window.addNote('Plan', 'Another.'));
});

test('a note with no content is refused, and a number is saved as text', () => {
    window.gameState = { notes: [] };
    const bridge = new NPCGameBridge();
    assert.equal(bridge.addNote('x').success, false);
    assert.equal(window.gameState.notes.length, 0);
    bridge.addNote('Bay', 42);
    assert.equal(window.gameState.notes[0].text, '42');
});
