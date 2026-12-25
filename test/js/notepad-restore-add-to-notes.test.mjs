import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveObjectField } from '../../public/break_escape/js/utils/conditional-text.js';
import { handedNoteWording } from '../../public/break_escape/js/utils/note-read-on-open.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/systems/inventory.js'), 'utf8');
const body = src.match(/export function restoreNoteFromSave\(item\) \{\n([\s\S]*?)\n\}\n/)[1];

function restore(notes, globalVariables = {}) {
    const win = { resolveObjectField, gameState: { notes, globalVariables }, addNote: (t, b) => { notes.push({ title: t, text: b }); } };
    globalThis.window = win; // resolveObjectField reads window.gameState.globalVariables
    return new Function('window', 'handedNoteWording', `return function (item) {\n${body}\n};`)(win, handedNoteWording);
}

test('a reload puts a taken note in the Notepad', () => {
    const notes = [];
    assert.equal(restore(notes)({ type: 'notes1', name: 'Note: records safe', text: 'PIN here' }), true);
    assert.equal(notes.length, 1);
});

test('a reload does not add a note that was never meant for the Notepad (addToNotes false)', () => {
    const notes = [];
    assert.equal(restore(notes)({ type: 'notes1', name: 'Case papers', text: 'Nothing', addToNotes: false }), false);
    assert.equal(notes.length, 0);
});

const holdall = {
    type: 'notes', name: 'Holdall', text: 'Full bag: passport, ticket.',
    textVariants: [
        { condition: 'globalVars.nightshade_tidied', value: 'Unzipped and empty.' },
        { condition: '!globalVars.mole_identified', value: 'Just a gym bag.' }
    ]
};

test('a restored note shows the textVariants wording that holds now, not the base text', () => {
    const notes = [];
    assert.equal(restore(notes, { nightshade_tidied: true })(holdall), true);
    assert.equal(notes[0].text, 'Unzipped and empty.');
});

test('a restored note falls back to the base text when no variant holds', () => {
    const notes = [];
    restore(notes, { mole_identified: true })(holdall);
    assert.equal(notes[0].text, 'Full bag: passport, ticket.');
});

test('a restored note resolves observationVariants too', () => {
    const notes = [];
    restore(notes, { tidy: true })({ type: 'notes', name: 'Bag', text: 'Body', observations: 'Packed.',
        observationVariants: [{ condition: 'globalVars.tidy', value: 'Empty.' }] });
    assert.equal(notes[0].text, 'Body\n\nObservation: Empty.');
});

test('a restored note never takes the searched-object line (held or faded)', () => {
    for (const flag of ['routeHeld', 'routeFaded']) {
        const notes = [];
        restore(notes)({ type: 'notes', name: 'Bag', text: 'Body', observations: 'Packed.', [flag]: true });
        assert.equal(notes[0].text, 'Body\n\nObservation: Packed.');
    }
});

test('a note already in the Notepad (saved text) is left as the player read it', () => {
    const notes = [{ title: 'Holdall', text: 'Full bag: passport, ticket.' }];
    assert.equal(restore(notes, { nightshade_tidied: true })(holdall), false);
    assert.equal(notes[0].text, 'Full bag: passport, ticket.');
});
