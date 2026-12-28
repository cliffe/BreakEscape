// DL53: every social.deduction.quests `item` must be obtainable by the player (the hand-in checks the inventory).
// A `dispenses` container's contents count as a source.
// Run with: node test/js/validator-quest-items-dispenses.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { current, makeValidate, PROBE_ITEM, root, skip, withItemQuest } from './validator-quest-items-common.mjs';

const validate = makeValidate('dl53_probe_dispenses');

test('a dispenses container makes its contents a source', { skip }, () => {
    const marker = '"contents": [';
    // Other keys (noticeStyle) may sit between the id and `takeable`
    const tideItem = current.match(/"id": "relic_concertina",[^{}]*?"takeable": true,/)?.[0];
    assert.ok(tideItem, 'the concertina is in the scenario');
    const notTakeable = withItemQuest(current).replace(tideItem, tideItem.replace('"takeable": true', '"takeable": false'));
    assert.equal(validate(notTakeable).length, 1, 'untakeable and not dispensed: no source');
    // The list the item sits in: the last one opened before it (never found by its lock code, which is dealt per game)
    const at = notTakeable.lastIndexOf(marker, notTakeable.indexOf('"id": "relic_concertina"'));
    assert.ok(at > 0, 'the item sits in a container');
    assert.deepEqual(validate(`${notTakeable.slice(0, at)}"dispenses": true, ${notTakeable.slice(at)}`), []);
});
