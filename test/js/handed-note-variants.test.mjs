// A note an NPC hands over takes its wording from the globals of that moment (sis01's two sign-off
// forms, signed before or after the network cut). It used the raw text, whatever textVariants said.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { addEventListener() {}, getElementById: () => null, querySelector: () => null };
const { resolveObjectField } = await import('../../public/break_escape/js/utils/conditional-text.js');
const { NPCGameBridge } = await import('../../public/break_escape/js/systems/npc-game-bridge.js');
const { handedNoteWording } = await import('../../public/break_escape/js/utils/note-read-on-open.js');

const form = (over = {}) => ({
    type: 'notes', name: 'Form', text: 'Signed before.',
    textVariants: [{ condition: 'globalVars.after_cut', value: 'Signed after the cut.' }], ...over
});
function give(item, globals) {
    const notes = [];
    window.resolveObjectField = resolveObjectField;
    window.gameState = { globalVariables: globals };
    window.addNote = (title, text) => { const n = { title, text, read: false }; notes.push(n); return n; };
    new NPCGameBridge()._receiveNote(item);
    return notes.map(n => n.text);
}

assert.deepEqual(give(form(), { after_cut: false }), ['Signed before.']);
assert.deepEqual(give(form(), { after_cut: true }), ['Signed after the cut.']);
assert.deepEqual(give(form({ textVariants: undefined }), { after_cut: true }), ['Signed before.']);
assert.deepEqual(give(form({ observations: 'Blue ink.' }), { after_cut: true }), ['Signed after the cut.\n\nObservation: Blue ink.']);
// A gift whose facts are already held keeps its own observations, not the searched-object line
assert.deepEqual(give(form({ observations: 'Blue ink.', routeHeld: true }), { after_cut: false }), ['Signed before.\n\nObservation: Blue ink.']);
assert.equal(handedNoteWording(form(), {}).text, 'Signed before.', 'no resolver: the raw text');

// Handed over again after the global changed: the wording the Notepad holds is kept, so addNote finds that page
const held = (text, globals, item = form()) => handedNoteWording(item, {
    resolveObjectField: (d, f) => resolveObjectField(d, f, null, globals), gameState: { notes: [{ title: 'Form', text }] }
}).text;
assert.equal(held('Signed before.', { after_cut: true }), 'Signed before.');
assert.equal(held('Signed after the cut.\n\nObservation: mine', { after_cut: false }), 'Signed after the cut.');
assert.equal(held('Another form.', { after_cut: true }), 'Signed after the cut.', 'a different note with the same title is not this one');
assert.equal(held('Signed before.', { after_cut: true }, form({ name: 'Other' })), 'Signed after the cut.', 'another title');

// A note taken from a container with no reader words its page the same way
const container = readFileSync(new URL('../../public/break_escape/js/minigames/container/container-minigame.js', import.meta.url), 'utf8');
assert.match(container, /const wording = .*handedNoteWording\(item\)/);
assert.doesNotMatch(container, /const noteText = [^;]*item\.text/);

// The reward route (inventory.js receiveRewardNote) words its note the same way
const inventory = readFileSync(new URL('../../public/break_escape/js/systems/inventory.js', import.meta.url), 'utf8');
const reward = inventory.slice(inventory.indexOf('function receiveRewardNote('));
assert.match(reward.slice(0, 400), /const wording = handedNoteWording\(item\);/);

// sis01: the flag must be set before the give on the same line, because the give is awaited in tag order
for (const [file, flag] of [['npc_ravi', 'itsec_signed_after_cut'], ['npc_david', 'clinical_signed_after_cut']]) {
    const ink = readFileSync(new URL(`../../scenarios/sis01_healthcare/ink/${file}.ink`, import.meta.url), 'utf8');
    const set = ink.indexOf(`#set_global:${flag}:true`);
    assert.ok(set > 0, `${file} sets ${flag}`);
    assert.match(ink.slice(set).split('\n')[1], /#give_item:notes/, `${file}: the give follows the flag`);
    assert.doesNotMatch(ink.slice(0, set).split('\n').slice(-6).join('\n'), /#give_item:notes/, `${file}: no give before the flag`);
}
console.log('handed-note-variants: ok');
