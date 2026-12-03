// Look-up discoverability, slice 3a, ca15: the USB-drop aim is active from spawn, its two optional
// tasks say when they start, and both are settled on every route before defend completes.
// Run with: node test/js/ca15-drop-aim-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca15_shadow_it');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;
const tasks = ['drop_the_stick', 'watch_who_finds_it'];

test('aim is active at spawn; both tasks optional, active and say when they start', { skip }, async () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'red_team_drop_aim');
    assert.equal(aim.status, 'active');
    assert.match(aim.description, /Partway through the kiosk/);
    assert.deepEqual(aim.tasks.map((t) => t.taskId), tasks);
    for (const t of aim.tasks) {
        assert.equal(t.status, 'active');
        assert.equal(t.optional, true);
        assert.match(t.title, /^When the kiosk sends you:/);
    }
    const sim = await makeSim(scenario);
    assert.deepEqual(sim.open().sort(), [...tasks].sort());
});

test('red_stick beat is attack with the attacker labels', { skip }, () => {
    const b = ep.stepAways.find((x) => x.id === 'red_stick');
    assert.equal(b.role, 'attack');
    assert.equal(ep.strings.worldBeatHeading, "Nilesh's USB drop");
    assert.match(ep.strings.worldBeat, /Who plugs in a stick they found\?$/);
    assert.equal(ep.strings.worldBeatGo, 'Drop the stick');
    assert.equal(ep.strings.worldBeatSkip, "Skip the attacker's side");
    assert.ok(ep.strings.worldBeatBack && ep.strings.worldBeatTime);
    assert.doesNotMatch(JSON.stringify(ep.strings), /red team/i);
});

test('the new skip mapping is last on Nilesh', { skip }, () => {
    const n = npcsOf(scenario).find((x) => x.id === 'nilesh_solanki').eventMappings;
    const last = n[n.length - 1];
    assert.equal(last.eventPattern, 'global_variable_changed:ca15_drop_done');
    assert.deepEqual(last.skipTask, tasks);
    assert.match(last.condition, /!globalVars\.ca15_drop_given/);
});

const dropEvent = (s) => s.fire('item_dropped:ca15_red_stick', { roomId: 'open_plan' });
const routes = {
    'skip': [async (s) => { await s.set('ca15_drop_done', true); }, ['skipped', 'skipped']],
    'go and finish (given, dropped, found, used)': [async (s) => {
        await s.fire('episode_world_beat', {}); await s.set('ca15_drop_given', true);
        await dropEvent(s); await s.set('ca15_drop_dropped', true);
        await s.set('ca15_drop_found', true);
        await s.fire('npc_used:ca15_ops_pc', { tag: 'tag_ca15_stick' });
    }, ['completed', 'completed']],
    'go and leave early (stick taken, nobody used it)': [async (s) => {
        await s.fire('episode_world_beat', {}); await s.set('ca15_drop_given', true);
        await s.set('ca15_drop_done', true);
    }, ['skipped', 'skipped']],
    'go, then Back on the waiting card (stick dropped, nobody used it)': [async (s) => {
        await s.fire('episode_world_beat', {}); await s.set('ca15_drop_given', true);
        await dropEvent(s); await s.set('ca15_drop_dropped', true);
        await s.set('ca15_drop_done', true);
    }, ['completed', 'skipped']],
    'went to Nilesh, took no stick': [async (s) => {
        await s.fire('episode_world_beat', {}); await s.set('ca15_drop_done', true);
    }, ['skipped', 'skipped']],
};
for (const [name, [run, want]] of Object.entries(routes)) {
    test(`route: ${name}`, { skip }, async () => {
        const sim = await makeSim(scenario);
        await run(sim);
        assert.deepEqual(tasks.map((t) => sim.status(t)), want);
        assert.deepEqual(sim.open(), [], 'nothing open before defend completes');
    });
}
