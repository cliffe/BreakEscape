// lab_physical_pentest: dropped fridge food has takers. Staff only come to a dropped magnet
// (npc-needs.js onItemDropped / _magnetsFor) when they have a need it satisfies. Before this the
// open-plan staff had only work and caffeine, so the drop logged magnet_unreachable and nobody ate.
// Timing intent (stage 4a): staff get hungry 10-15 minutes in and walk to the kitchen when the machine is off.
// Live proof: tmp/handover/eatdrop/live (hampshire and lord eat the dropped pizza).
// Run with: node --test test/js/lab-fridge-food-hunger.test.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scen = readFileSync(join(root, 'scenarios/lab_physical_pentest/scenario.json.erb'), 'utf8');
const disp = readFileSync(join(root, 'lib/break_escape/dispensers.rb'), 'utf8');

// The text of one NPC's block: from its "id" line to the next NPC's "id" line.
function npcBlock(id) {
    const i = scen.indexOf(`"id": "${id}",\n          "displayName"`);
    const start = i >= 0 ? i : scen.indexOf(`"id": "${id}",`);
    assert.ok(start >= 0, `npc ${id} present`);
    const needs = scen.indexOf('"needs": {', start);
    return scen.slice(needs, scen.indexOf('}\n          }', needs) + 1 || needs + 400);
}

test('the fridge food magnets satisfy hunger', () => {
    const magnets = disp.match(/'satisfies' => %w\[([^\]]*)\]/g) || [];
    assert.ok(magnets.length >= 2, 'cake and pizza affordances found');
    for (const m of magnets) assert.match(m, /hunger/);
});

// First urgent after open_plan loads: (initial - urgentAt) / decayPerMin. Staggered so the three
// do not go together; with the snack machine off they open P2 (needsKnownRooms) and use p2_fridge.
// Plan: NPC_UNLOADED_ROOM_PLAN.md 7.2.
const expected = { hampshire: { initial: 40, min: 10 }, pierce: { initial: 45, min: 12.5 }, lord: { initial: 50, min: 15 } };

// m4 (4a review): the stagger test used to read times filled in by the per-NPC tests above, so
// running only the stagger test failed, and anyone re-running it after an `initial` change got a
// false result. Both tests now read the scenario through this helper, so each stands on its own.
function hungerParams(id) {
    const block = npcBlock(id);
    const m = block.match(/"hunger":\s*\{\s*"decayPerMin":\s*([\d.]+),\s*"urgentAt":\s*(\d+),\s*"initial":\s*(\d+)/);
    assert.ok(m, `${id} needs include hunger`);
    const initial = Number(m[3]);
    return { block, decayPerMin: Number(m[1]), urgentAt: Number(m[2]), initial, minutesToUrgent: (initial - Number(m[2])) / Number(m[1]) };
}

for (const id of ['hampshire', 'lord', 'pierce']) {
    test(`${id} gets hungry at the authored time, and knows P2 holds food`, () => {
        const { block, initial, minutesToUrgent } = hungerParams(id);
        // The exact value is the bound (the old 8-20 range could never fail on its own while this
        // equality pinned the value). 10 / 12.5 / 15 min all sit inside that intended window.
        assert.equal(minutesToUrgent, expected[id].min);
        assert.equal(initial, expected[id].initial);
        // No jitterPct on the hunger need: a jitter would shift the first-urgent time out of the
        // authored value without failing the equality above, so pin its absence.
        assert.doesNotMatch(block, /jitterPct/, `${id} hunger has no jitterPct`);
        // needsKnownRooms sits beside needs in the NPC's block, before "needs".
        const start = scen.indexOf(`"id": "${id}",`);
        const from = scen.lastIndexOf('"needsHome"', scen.indexOf('"needs": {', start));
        const seg = scen.slice(from, scen.indexOf('"needs": {', start));
        assert.match(seg, /"needsKnownRooms":\s*\{\s*"P2":\s*\[\s*"hunger"\s*\]\s*\}/, `${id} lists P2 for hunger`);
    });
}

test('the three first-urgent times are staggered', () => {
    const t = ['hampshire', 'lord', 'pierce'].map((id) => hungerParams(id).minutesToUrgent);
    assert.equal(new Set(t).size, 3, `distinct first-urgent times: ${t}`);
    assert.ok(Math.max(...t) - Math.min(...t) >= 4, 'at least 4 minutes between first and last');
});

test('P2 holds a hunger source for the known-room trip', () => {
    assert.match(scen, /"id": "p2_fridge"[\s\S]{0,2500}"satisfies": "hunger"/);
});

test('a hunger source exists in open_plan so the needs validator accepts the need', () => {
    assert.match(scen, /"id": "snack_machine"[\s\S]{0,600}"satisfies": "hunger"/);
});

// 4b review M1: with the machine off the staff must be away from their desks for MORE time, not less.
// Away fraction ~ (trip seconds) / (minutes between trips); the gap is restores / decayPerMin.
test('the fridge gives more desk-empty time than the snack machine (restores no higher, longer use)', () => {
    const aff = (id) => {
        const i = scen.indexOf(`"id": "${id}"`);
        const m = scen.slice(i, i + 4000).match(/"affordance":\s*\{[^}]*"restores":\s*(\d+),\s*"useSeconds":\s*(\d+)/);
        assert.ok(m, `${id} affordance`);
        return { restores: Number(m[1]), useSeconds: Number(m[2]) };
    };
    const fridge = aff('p2_fridge'), machine = aff('snack_machine');
    assert.ok(fridge.restores <= machine.restores, `fridge restores ${fridge.restores} <= machine ${machine.restores}`);
    assert.ok(fridge.useSeconds >= machine.useSeconds + 30, `fridge use ${fridge.useSeconds}s at least 30 s longer than machine ${machine.useSeconds}s`);
});
