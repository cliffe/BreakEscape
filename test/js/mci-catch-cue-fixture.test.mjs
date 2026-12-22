// test_mistakes_cost_info is the tester's fixture for the engine's Seen cue (reason "caught" with a `doing` text): a lockpick
// catch by Ben and a machine catch by Ada, each with the mapping or object it needs, and no hint of its own.
// Run with: node test/js/mci-catch-cue-fixture.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scen = JSON.parse(readFileSync(join(root, 'scenarios/test_mistakes_cost_info/scenario.json.erb'), 'utf8').replace(/^<%#.*%>\n/, ''));
const hall = scen.rooms.mci_hall;
const trig = (id) => scen.triggers.find((t) => t.id === id);

test('both new catch triggers carry reason caught and a doing text, with the lodge catch shape', () => {
    for (const [id, npc] of [['t_mci_catch_ben_pick', 'mci_ben'], ['t_mci_catch_ada_machine', 'mci_ada']]) {
        const t = trig(id);
        assert.ok(t, id);
        assert.equal(t.once, false, id);
        assert.equal(t.actions.length, 1, id);
        const a = t.actions[0];
        assert.equal(a.type, 'influence', id);
        assert.equal(a.reason, 'caught', id);
        assert.equal(a.npc, npc, id);
        assert.ok(typeof a.doing === 'string' && a.doing.length > 0, id);
        assert.deepEqual({ ...a, doing: 'x' }, { type: 'influence', npc, delta: -20, reason: 'caught', window: 60, cap: 2, oneStage: true, doing: 'x' }, id);
    }
});

test('the pick catch has what it needs: Ben maps lockpick_used_in_view to person-chat for a key-locked case in the hall', () => {
    const ben = hall.npcs.find((n) => n.id === 'mci_ben');
    const m = ben.eventMappings.find((x) => x.eventPattern === 'lockpick_used_in_view');
    assert.equal(m.conversationMode, 'person-chat');
    const box = hall.objects.find((o) => o.id === 'mci_ben_cabinet');
    assert.equal(box.lockType, 'key');
    assert.ok(m.condition.includes(box.id));
    assert.equal(trig('t_mci_catch_ben_pick').where.npcId, 'mci_ben');
});

test('the machine catch watches a password-locked laptop that exists in the hall', () => {
    const laptop = hall.objects.find((o) => o.id === trig('t_mci_catch_ada_machine').where.itemId);
    assert.equal(laptop.lockType, 'password');
});
