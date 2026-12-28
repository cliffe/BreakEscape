// Run with: node test/js/topic-clues-ask-cost.test.mjs
// A case where asking costs threat says so under the "Ask about..." list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { askContextFor } from '../../public/break_escape/js/minigames/helpers/ask-chat.js';

const line = (view, doom = { label: 'The Tide' }) => askContextFor('s1', {
    gameScenario: { doom, social: { deduction: { suspects: ['s1'], topicClues: view } } },
    npcManager: { getNPC: () => ({ displayName: 'Ash' }) }
}).leftLine;

test('the ask cost is said with the threat\'s own name, next to the count', () => {
    assert.equal(line({ askCost: true, askCap: 3 }), 'Each question raises the Tide a little. Ash will answer 3 more.');
    assert.equal(line({ askCost: true }), 'Each question raises the Tide a little.');
});

test('no cost, or no named threat: the line is as before', () => {
    assert.equal(line({ askCap: 3 }), 'Ash will answer 3 more.');
    assert.equal(line({ askCost: true, askCap: 3 }, {}), 'Ash will answer 3 more.');
});
