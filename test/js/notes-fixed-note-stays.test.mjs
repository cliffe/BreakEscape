// A fixed (takeable:false) world note, such as a wall calendar, is copied to the Notepad when
// read but stays in the room, so it can be read again. A takeable note is still removed.
// The real notes module runs against jsdom.
// Run with: node test/js/notes-fixed-note-stays.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { NotesMinigame } = await import(pathToFileURL(join(js, 'minigames/notes/notes-minigame.js')).href);

let persisted = [];
function sprite(takeable) {
    const s = {
        objectId: 'cal_' + takeable, roomId: 'break_room', visible: true, active: true,
        setVisible(v) { this.visible = v; },
        scenarioData: { name: 'Break Room Calendar', text: 'Friday the 14th is circled.', takeable }
    };
    return s;
}
function read(item) {
    document.body.innerHTML = '<div id="mg"></div>';
    window.RoomStateSync = { removeItemFromRoom: async (r, id) => { persisted.push([r, id]); } };
    const mg = new NotesMinigame(document.getElementById('mg'), {
        title: item.scenarioData.name, noteContent: item.scenarioData.text,
        originalNoteContent: item.scenarioData.text, autoAddToNotes: true, item
    });
    mg.init?.();
    mg.start();
    return mg;
}

test('fixed note: copied to the Notepad, stays visible and unrecorded, no duplicate on re-read', () => {
    persisted = [];
    window.gameState = { notes: [] };
    const item = sprite(false);
    read(item);
    assert.equal(window.gameState.notes.length, 1, 'added to the Notepad');
    assert.equal(item.visible, true, 'still visible');
    assert.equal(item.active, true, 'still interactive');
    assert.equal(persisted.length, 0, 'removal not persisted');
    read(item);
    assert.equal(window.gameState.notes.length, 1, 'second read adds no duplicate');
    assert.equal(item.active, true);
});

test('takeable note: removed from the room as before', () => {
    persisted = [];
    window.gameState = { notes: [] };
    const item = sprite(true);
    read(item);
    assert.equal(window.gameState.notes.length, 1);
    assert.equal(item.visible, false);
    assert.equal(item.active, false);
    assert.deepEqual(persisted, [['break_room', 'cal_true']]);
});
