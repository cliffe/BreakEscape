// lab_physical_pentest: dropped fridge food has takers. Staff only come to a dropped magnet
// (npc-needs.js onItemDropped / _magnetsFor) when they have a need it satisfies. Before this the
// open-plan staff had only work and caffeine, so the drop logged magnet_unreachable and nobody ate.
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

for (const id of ['hampshire', 'lord', 'pierce']) {
    test(`${id} has a hunger need, slow enough not to send them out in a session`, () => {
        const block = npcBlock(id);
        const m = block.match(/"hunger":\s*\{\s*"decayPerMin":\s*([\d.]+),\s*"urgentAt":\s*(\d+),\s*"initial":\s*(\d+)/);
        assert.ok(m, `${id} needs include hunger`);
        const minutesToUrgent = (Number(m[3]) - Number(m[2])) / Number(m[1]);
        assert.ok(minutesToUrgent >= 60, `${id} first urgent hunger is ${minutesToUrgent} min away`);
    });
}

test('a hunger source exists in open_plan so the needs validator accepts the need', () => {
    assert.match(scen, /"id": "snack_machine"[\s\S]{0,600}"satisfies": "hunger"/);
});
