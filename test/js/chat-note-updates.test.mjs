// Saving a phone thread to the Notepad again updates that person's note instead of adding a near-copy.
// The real addReadNoteToNotepad, and the real saveConversationToNotepad, each pulled out of its file.
// Run with: node test/js/chat-note-updates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../public/break_escape/js/${p}`, import.meta.url), 'utf8');
console.log = () => {};
const addSrc = read('minigames/notes/notes-minigame.js').match(/export function addReadNoteToNotepad[\s\S]*?\n}\n/)[0].replace('export ', '');
const add = new Function('keepMentions', `${addSrc}; return addReadNoteToNotepad;`)(() => {});
const saveSrc = read('minigames/phone-chat/phone-chat-minigame.js').match(/\n    (saveConversationToNotepad\(\) \{[\s\S]*?\n    \})\n/)[1];
const save = new Function('displayPhoneLine', `return { ${saveSrc} }.saveConversationToNotepad;`)((type, text) => ({ type, text }));

const line = (type, text) => ({ type, text });
function setup() {
    const notes = [];
    globalThis.window = {
        gameState: { notes },
        addNote: (title, text) => { const n = { id: notes.length + 1, title, text }; notes.push(n); return n; },
        startNotesMinigame: (item, content, observation) => add(item.scenarioData, content, observation)
    };
    return (rows, name = 'Nadia') => save.call({
        currentNPCId: 'x', params: {}, npcManager: { getNPC: () => ({}) }, _shownName: () => name,
        history: { loadHistory: () => rows }, noteFooter: () => `\nSaved ${rows.length}`
    });
}
const first = [line('npc', 'Stores, hello.'), line('player', 'Hi.')];
const grown = [...first, line('npc', 'Bye then.')];

test('the same thread saved three times is one note holding the latest', () => {
    const go = setup();
    go(first); go(grown); go([...grown, line('npc', 'Stores again.')]);
    const { notes } = window.gameState;
    assert.equal(notes.length, 1);
    assert.match(notes[0].text, /Stores again\.[\s\S]*Saved 4/);
    assert.equal(notes[0].text.split('Observation:').length, 2);
});

test('what the player wrote on the note is kept', () => {
    const go = setup();
    go(first);
    const note = window.gameState.notes[0];
    note.text = `${note.text.split('\n\nObservation:')[0]}\n\nObservation: ask about the rota`;
    go(grown);
    assert.equal(window.gameState.notes.length, 1);
    assert.match(note.text, /Bye then\.[\s\S]*\n\nObservation: ask about the rota$/);
});

test('another person, and another thread under the same shown name, get notes of their own', () => {
    const go = setup();
    go(first, 'Unknown');
    go([line('npc', 'You do not know me.')], 'Unknown');
    go(first, 'Tom');
    assert.equal(window.gameState.notes.length, 3);
});

test('an ordinary note with the same title never overwrites another', () => {
    setup();
    add({ name: 'Sign' }, 'One');
    add({ name: 'Sign' }, 'Two');
    assert.equal(window.gameState.notes.length, 2);
});
