// DL53: every social.deduction.quests `item` must be obtainable by the player (the hand-in checks the inventory).
// The eh_lodge scenario as it is, and with one quest item renamed to something nothing provides.
// Run with: node test/js/validator-quest-items-basic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { current, makeValidate, root, skip } from './validator-quest-items-common.mjs';

const validate = makeValidate('dl53_probe_basic');

test('eh_lodge: every quest item has a source (no DL53)', { skip }, () => {
    assert.deepEqual(validate(current), []);
});

test('a quest item nothing provides raises DL53', { skip }, () => {
    assert.ok(current.includes('"item": "lodge_q_tide"'));
    const hits = validate(current.replace('"item": "lodge_q_tide"', '"item": "lodge_q_nowhere"'));
    assert.equal(hits.length, 1);
    assert.match(hits[0], /ded_l_wrona.*lodge_q_nowhere/);
});
