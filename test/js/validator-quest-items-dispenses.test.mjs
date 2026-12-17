// DL53: every social.deduction.quests `item` must be obtainable by the player (the hand-in checks the inventory).
// A `dispenses` container's contents count as a source.
// Run with: node test/js/validator-quest-items-dispenses.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { current, makeValidate, root, skip } from './validator-quest-items-common.mjs';

const validate = makeValidate('dl53_probe_dispenses');

test('a dispenses container makes its contents a source', { skip }, () => {
    const marker = '"requires": "1951",';
    const tideItem = '"id": "lodge_q_tide",\n              "name": "Tide table",\n              "takeable": true,';
    assert.ok(current.includes(marker) && current.includes(tideItem));
    const notTakeable = current.replace(tideItem, tideItem.replace('"takeable": true', '"takeable": false'));
    assert.equal(validate(notTakeable).length, 1, 'untakeable and not dispensed: no source');
    assert.deepEqual(validate(notTakeable.replace(marker, `${marker} "dispenses": true,`)), []);
});
