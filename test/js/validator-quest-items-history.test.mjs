// DL53: every social.deduction.quests `item` must be obtainable by the player (the hand-in checks the inventory).
// A quest with the item key dropped (a talk quest), and the commit before the lodge items existed (8146d5b575).
// Run with: node test/js/validator-quest-items-history.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { current, makeValidate, root, skip, withItemQuest } from './validator-quest-items-common.mjs';

const validate = makeValidate('dl53_probe_history');

test('a quest with no item is a talk quest (no DL53)', { skip }, () => {
    assert.deepEqual(validate(withItemQuest(current).replace(/ "item": "relic_concertina",/, '')), []);
});

test('the commit before the fix (8146d5b575) is caught: five member items had no source', { skip }, () => {
    const g = spawnSync('git', ['show', '8146d5b575:scenarios/eh_lodge/scenario.json.erb'], { encoding: 'utf8', cwd: root, maxBuffer: 1 << 26 });
    if (g.status !== 0) return; // a clone without that commit
    const hits = validate(g.stdout);
    for (const item of ['lodge_q_slides', 'lodge_q_stick', 'lodge_q_trace', 'lodge_q_tide', 'lodge_q_phone']) {
        assert.ok(hits.some((h) => h.includes(item)), `no DL53 for ${item}`);
    }
});

