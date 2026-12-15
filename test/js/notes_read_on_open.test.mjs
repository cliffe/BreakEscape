// E4 (m05): a note with readOnOpen: true fires its onRead setVariable when the player first opens
// it in the notes minigame, not when an NPC (or a give_item action) hands it over. The pending
// action is saved with the note, so a reload between hand-over and open keeps it pending and a
// reload after the open does not fire it again. Notes without the field behave as before.
// Run with: node test/js/notes_read_on_open.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { querySelector: () => null, addEventListener() {} };
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const { NPCGameBridge } = await import('../../public/break_escape/js/systems/npc-game-bridge.js');
const { fireNoteReadOnOpen } = await import('../../public/break_escape/js/utils/note-read-on-open.js');
const { pickNote } = await import('../../public/break_escape/js/state-sync.js');

const memo = (extra = {}) => ({
    type: 'notes', id: 'memo', name: 'Memo', text: 'Body.', readable: true,
    onRead: { setVariable: { memo_read: true } }, ...extra
});

// A world with the real addNote de-duplication (title + text; a duplicate comes back read = true)
function world(savedNotes = [], globals = {}) {
    const events = [];
    const w = {
        gameState: { notes: savedNotes.map((n) => ({ ...n })), globalVariables: { memo_read: false, ...globals } },
        eventDispatcher: { emit: (name, data) => events.push([name, data]) },
        gameAlert() {},
    };
    w.addNote = (title, text, important = false) => {
        const found = w.gameState.notes.find((n) => n.title === title && n.text === text);
        if (found) { found.read = true; return found; }
        const note = { id: `n${w.gameState.notes.length + 1}`, title, text, timestamp: 'now', read: false, important };
        w.gameState.notes.push(note);
        return note;
    };
    Object.assign(globalThis.window, w);
    for (const k of Object.keys(globalThis.window)) if (!(k in w) && k !== 'fetch') delete globalThis.window[k];
    return { w, events };
}
// What a reload keeps: the notes the sync saved (pickNote), nothing else
const reload = (w) => JSON.parse(JSON.stringify(w.gameState.notes.map(pickNote)));
const globalEvents = (events) => events.filter(([n]) => n === 'global_variable_changed:memo_read');
const open = (w) => fireNoteReadOnOpen(w.gameState.notes[0], w);

test('hand-over without open sets no global', () => {
    const { w, events } = world();
    new NPCGameBridge()._receiveNote(memo({ readOnOpen: true }));
    assert.equal(w.gameState.globalVariables.memo_read, false);
    assert.equal(globalEvents(events).length, 0);
    assert.equal(w.gameState.notes.length, 1);
    assert.ok(w.gameState.notes[0].pendingRead, 'the note is marked pending');
    assert.ok(events.some(([n]) => n === 'item_picked_up:notes'), 'the pickup event still fires');
});

test('open fires the global once, however many times the note is shown', () => {
    const { w, events } = world();
    new NPCGameBridge()._receiveNote(memo({ readOnOpen: true }));
    assert.equal(open(w), true);
    assert.equal(w.gameState.globalVariables.memo_read, true);
    assert.equal(globalEvents(events).length, 1);
    assert.equal(w.gameState.notes[0].pendingRead, undefined);
    assert.equal(open(w), false);
    assert.equal(open(w), false);
    assert.equal(globalEvents(events).length, 1);
});

test('reload between hand-over and open: still pending, then fires once', () => {
    const first = world();
    new NPCGameBridge()._receiveNote(memo({ readOnOpen: true }));
    const saved = reload(first.w);
    const { w, events } = world(saved);
    assert.equal(w.gameState.globalVariables.memo_read, false);
    assert.ok(w.gameState.notes[0].pendingRead, 'pending survives the reload');
    open(w);
    assert.equal(w.gameState.globalVariables.memo_read, true);
    assert.equal(globalEvents(events).length, 1);
});

test('reload after open: nothing left to fire', () => {
    const first = world();
    new NPCGameBridge()._receiveNote(memo({ readOnOpen: true }));
    open(first.w);
    const { w, events } = world(reload(first.w), { memo_read: true });
    assert.equal(w.gameState.notes[0].pendingRead, undefined);
    assert.equal(open(w), false);
    assert.equal(globalEvents(events).length, 0);
});

test('a second hand-over of a note already in the notepad does not re-arm it', () => {
    const { w, events } = world();
    const bridge = new NPCGameBridge();
    bridge._receiveNote(memo({ readOnOpen: true }));
    open(w);
    bridge._receiveNote(memo({ readOnOpen: true }));
    assert.equal(w.gameState.notes.length, 1);
    assert.equal(w.gameState.notes[0].pendingRead, undefined);
    assert.equal(globalEvents(events).length, 1);
});

test('without readOnOpen the hand-over fires onRead at once, as before', () => {
    const { w, events } = world();
    new NPCGameBridge()._receiveNote(memo());
    assert.equal(w.gameState.globalVariables.memo_read, true);
    assert.equal(globalEvents(events).length, 1);
    assert.equal(w.gameState.notes[0].pendingRead, undefined);
});

test('pickNote leaves the key off ordinary notes so their sync diff is unchanged', () => {
    assert.equal('pendingRead' in pickNote({ id: 'a', title: 't', text: 'x', read: false }), false);
});

test('the inventory reward path (give_item action) defers the same way', () => {
    const src = readFileSync(join(js, 'systems/inventory.js'), 'utf8');
    const body = src.match(/function receiveRewardNote\(item(?:, \{[^}]*\} = \{\})?\) \{[\s\S]*?\n\}\n/)[0];
    assert.match(body, /deferredReadAction\(item\)/);
    assert.match(body, /markPendingRead\(added, deferredVars\)/);
    assert.match(body, /if \(!deferred && readAction\?\.setVariable/);
});

test('every notes minigame display path ends in updateDisplayedNote, which fires the pending read', () => {
    const src = readFileSync(join(js, 'minigames/notes/notes-minigame.js'), 'utf8');
    const upd = src.match(/updateDisplayedNote\(\) \{[\s\S]*?\n    \}\n/)[0];
    assert.ok(upd.indexOf('fireNoteReadOnOpen(currentNote)') > 0, 'updateDisplayedNote fires it');
    assert.ok(upd.indexOf('fireNoteReadOnOpen(currentNote)') < upd.indexOf('parseNoteText'), 'before the text is drawn');
    // each place that sets currentNoteIndex goes on to display the note
    const navTo = src.match(/navigateToNoteIndex\(index\) \{[\s\S]*?\n    \}\n/)[0];
    assert.match(navTo, /this\.currentNoteIndex = index;\s+this\.updateDisplayedNote\(\)/);
    const start = src.match(/\n    start\(\) \{[\s\S]*?\n    \}\n/)[0];
    assert.equal((start.match(/this\.updateDisplayedNote\(\)/g) || []).length, 2, 'start shows the added note and the current note');
    assert.match(start, /this\.currentNoteIndex = this\.params\.navigateToNote/);
    assert.match(start, /\/\/ Always update the UI to show the current note[\s\S]*this\.updateDisplayedNote\(\)/);
    const step = src.match(/navigateToNote\(direction\) \{[\s\S]*?\n    \}\n/)[0];
    assert.match(step, /this\.updateDisplayedNote\(\)/);
});
