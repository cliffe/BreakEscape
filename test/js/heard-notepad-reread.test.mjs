// Reading a note again from the Notepad counts as reading it: the saved note keeps what it names.
// Run with: node test/js/heard-notepad-reread.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../public/break_escape/js/${p}`, import.meta.url), 'utf8');
const notes = read('minigames/notes/notes-minigame.js');

test('the saved note keeps the list, however it was added', () => {
    const src = notes.match(/export function keepMentions[\s\S]*?\n}\n/)[0].replace('export ', '');
    const keep = new Function(`${src}; return keepMentions;`)();
    const note = {};
    keep(note, { mentionsTechniques: ['default_password'] });
    assert.deepEqual(note.mentionsTechniques, ['default_password']);
    const plain = {};
    keep(plain, {});
    keep(null, { mentionsTechniques: ['x'] });
    assert.deepEqual(plain, {});
    assert.equal(read('systems/interactions.js').split('window.keepNoteMentions?.(addedNote, data)').length, 3);
    assert.equal(notes.split('keepMentions(').length, 4, 'defined, and called for a new and a re-read note');
});

test('every page the Notepad shows reports what it names', () => {
    assert.match(notes, /fireNoteReadOnOpen\(currentNote\);\n[^\n]*\n\s*window\.heardTechniques\?\.mentioned\(currentNote\);/);
});
