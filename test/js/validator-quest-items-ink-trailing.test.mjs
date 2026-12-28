// DL53: every social.deduction.quests `item` must be obtainable by the player (the hand-in checks the inventory).
// A trailing // and an ink TODO: line are comments too (PQ S8 R1 m5).
// Run with: node test/js/validator-quest-items-ink-trailing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { current, makeValidate, PROBE_ITEM, root, skip, withItemQuest } from './validator-quest-items-common.mjs';

const validate = makeValidate('dl53_probe_ink-trailing');

// PQ S8 R1 m5: a trailing `// ...` on a code line and an ink `TODO:` line are comments too.
test('a #give_item after a trailing // or on a TODO: line is not a source (DL53 still fires)', { skip }, () => {
    const swapped = withItemQuest(current).replace(`"item": "${PROBE_ITEM}"`, '"item": "lodge_q_inkonly"');
    assert.equal(validate(swapped, '\n=== s8_probe ===\nA line. // #give_item:lamp:lodge_q_inkonly\n-> DONE\n').length, 1);
    assert.equal(validate(swapped, '\n=== s8_probe2 ===\nTODO: #give_item:lamp:lodge_q_inkonly\nA line.\n-> DONE\n').length, 1);
});
