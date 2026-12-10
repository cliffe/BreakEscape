// ca03 spare-desk step: Anjali's arrival bubble ("I came over to use the spare...") is voiced. If the
// player opens her conversation while it speaks, npc-barks _bubbleLeft holds the whole line and plays
// it again when the chat closes, after the ask line the chat already gave. The held bark is re-checked
// with the mapping's condition (_barkStillValid), so the condition must fail once the ask has begun
// (the ink writes kit_ca03_choice = 'asked'). The kit owns the mapping: office_kits/quayholt_insurance.json.
// Run with: node test/js/ca03-arrival-bark-not-replayed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, holds } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca03_helpdesk_reset');
const skip = error || false;

function arrival() {
    const anjali = npcsOf(scenario).find((n) => n.id === 'kit_anjali_rao');
    const hits = anjali.eventMappings.filter((m) => m.eventPattern === 'npc_arrived:kit_anjali_rao' && m.setGlobal?.kit_ca03_there === true);
    assert.equal(hits.length, 1);
    return hits[0];
}

const beat = { kit_ca03_out: true, kit_quiet: true, kit_ca03_choice: '' };
const data = { owner: 'patrol' };

test('the arrival bark plays when nobody has talked to her yet', { skip }, () => {
    assert.match(arrival().bark, /^I came over to use the spare/);
    assert.equal(holds(arrival().condition, { data, globals: beat }), true);
});

test('the held arrival bark is dropped on release once the ask has begun or been answered', { skip }, () => {
    for (const choice of ['asked', 'stop', 'read', 'silent']) {
        assert.equal(holds(arrival().condition, { data, globals: { ...beat, kit_ca03_choice: choice } }), false, choice);
    }
});

test('the other conditions are unchanged: not outside the beat, not for a needs walk', { skip }, () => {
    assert.equal(holds(arrival().condition, { data, globals: { ...beat, kit_ca03_out: false } }), false);
    assert.equal(holds(arrival().condition, { data, globals: { ...beat, kit_quiet: false } }), false);
    assert.equal(holds(arrival().condition, { data: { owner: 'needs' }, globals: beat }), false);
});

test('the mapping is not moved: onceOnly, and the ask mapping still follows it', { skip }, () => {
    const list = npcsOf(scenario).find((n) => n.id === 'kit_anjali_rao').eventMappings;
    assert.equal(arrival().onceOnly, true);
    assert.ok(list.indexOf(arrival()) < list.findIndex((m) => m.targetKnot === 'ca03_ask'));
});
