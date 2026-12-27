// The ending's line for a cultist who joined the rite: it says they were put down when the player did so in the finale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memberCreditLines } from '../../public/break_escape/js/music/closing-sequence.js';

const entry = { npc: 'm_a', line: 'A was still in the circle.', figure: 'rite_a', downedLine: 'A joined the rite, and you put them down.' };
const texts = (list, down) => memberCreditLines(list, down).map((l) => l.text);

test('the downed line shows only when that figure is down', () => {
    assert.deepEqual(texts([entry], () => false), [entry.line]);
    assert.deepEqual(texts([entry], (id) => id === 'rite_a'), [entry.downedLine]);
    assert.deepEqual(texts([entry], (id) => id === 'm_a'), [entry.line]);
});

test('entries without a figure or a downed line, and plain strings, keep their line', () => {
    const list = [{ npc: 'm_b', line: 'B went home.' }, { npc: 'm_c', line: 'C.', figure: 'rite_c' }, 'Plain.'];
    assert.deepEqual(texts(list, () => true), ['B went home.', 'C.', 'Plain.']);
});

test('by default it asks the fight system, and copes when there is none', () => {
    assert.deepEqual(texts([entry]), [entry.line]);
    globalThis.window = { npcHostileSystem: { isNPCKO: (id) => id === 'rite_a' } };
    try { assert.deepEqual(texts([entry]), [entry.downedLine]); } finally { delete globalThis.window; }
});
