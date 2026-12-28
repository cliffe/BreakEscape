// DL53: every social.deduction.quests `item` must be obtainable by the player (the hand-in checks the inventory).
// Ink comments grant nothing (PQ S8 m5).
// Run with: node test/js/validator-quest-items-ink-comments.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { current, makeValidate, PROBE_ITEM, root, skip, withItemQuest } from './validator-quest-items-common.mjs';

const validate = makeValidate('dl53_probe_ink-comments');

// PQ S8 m5: ink comments grant nothing, and a `dispenses` container's contents count as a source.
test('a #give_item inside an ink comment is not a source (DL53 still fires)', { skip }, () => {
    const swapped = withItemQuest(current).replace(`"item": "${PROBE_ITEM}"`, '"item": "lodge_q_inkonly"');
    assert.equal(validate(swapped, '\n// #give_item:lamp:lodge_q_inkonly\n/* #give_item:lamp:lodge_q_inkonly */\n').length, 1);
    assert.deepEqual(validate(swapped, '\n=== s8_probe ===\nA line. #give_item:lamp:lodge_q_inkonly\n-> DONE\n'), []);
});
