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
        // R1205 (2026-12-05): the "When the kiosk sends you:" prefix was removed on purpose (48d3ff38e6);
        // the aim description now carries the "when", and each title starts with its action.
        assert.match(t.title, t.taskId === 'drop_the_stick' ? /^Leave the unlabelled USB stick/ : /^Wait for the tracker to report/);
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

test('the skip mapping keeps its place; the debrief_aim mappings and the debrief skip come after it on Nilesh', { skip }, () => {
    const n = npcsOf(scenario).find((x) => x.id === 'nilesh_solanki').eventMappings;
    const [unlock, done, debriefSkip, finishSkip] = n.slice(-4);
    assert.equal(unlock.eventPattern, 'global_variable_changed:episode_e15_shadow_it_defend_complete');
    assert.equal(unlock.unlockAim, 'debrief_aim');
    assert.equal(done.completeTask, 'go_through_debrief');
    // appended last (the server keys eventMappings by index): skips the drop tasks once the debrief stage is reached
    assert.equal(debriefSkip.eventPattern, 'global_variable_changed:episode_e15_shadow_it_state');
    assert.equal(debriefSkip.condition, "data.value.stage === 'debrief'");
    // the engine evaluates only &&-joined terms, so the Finish/reload route is its own row
    assert.equal(finishSkip.condition, "data.value.done.includes('debrief')");
    assert.equal(finishSkip.onceOnly, true);
    assert.deepEqual(finishSkip.skipTask, tasks);
    assert.equal(debriefSkip.onceOnly, true);
    assert.deepEqual(debriefSkip.skipTask, tasks);
    const skipMap = n[n.length - 5];
    assert.equal(skipMap.eventPattern, 'global_variable_changed:ca15_drop_done');
    assert.deepEqual(skipMap.skipTask, tasks);
    assert.match(skipMap.condition, /!globalVars\.ca15_drop_given/);
});

test('drop-skipped path: entering the debrief stage (before Finish) skips both drop tasks, so debrief_aim is the only open aim', { skip }, async () => {
    const sim = await makeSim(scenario);
    // the player never went to Nilesh: both drop tasks are still open when the debrief stage is reached
    assert.deepEqual(sim.open().sort(), [...tasks].sort());
    await sim.set('episode_e15_shadow_it_state', { stage: 'debrief', done: ['defend'] });
    assert.deepEqual(tasks.map((t) => sim.status(t)), ['skipped', 'skipped']);
    assert.deepEqual(sim.open(), [], 'no drop task left to out-rank the debrief aim');
    const late = await makeSim(scenario);
    await late.set('episode_e15_shadow_it_state', { done: ['debrief'] });
    assert.deepEqual(tasks.map((t) => late.status(t)), ['skipped', 'skipped'], 'Finish or reload without the stage still skips');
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

// Drop payoff and signposting (readiness 15-p1/p2): every drop outcome shows something, the debrief
// cites only what the learner saw, and the spot and the how are named.
test('every drop outcome has a shown beat and the nudge is a visible toast', { skip }, () => {
    const timer = (id) => scenario.timers.find((t) => t.id === id);
    const hint = (t) => (t.actions || []).find((a) => a.type === 'hint');
    assert.ok(hint(timer('ca15_drop_t_nudge')).message.includes('Drop here'));
    for (const id of ['ca15_drop_t_end_quiet', 'ca15_drop_t_end_found', 'ca15_drop_t_end_kept']) {
        const t = timer(id);
        assert.equal(t.startOnGlobal, 'ca15_drop_done');
        assert.ok(hint(t).message.length > 20, id);
    }
    assert.ok(timer('ca15_drop_t_found').delayMs <= 60000);
});

test('the debrief cites the drop only for the outcome the learner saw', { skip }, () => {
    const panels = ep.strings.conceptPanel.filter((p) => /Nilesh's USB drop/.test(p.heading));
    assert.equal(panels.length, 4);
    for (const p of panels) assert.match(p.condition, /ca15_drop_given === true/);
    const generic = ep.strings.conceptPanel.find((p) => /^Shadow IT, and those USB sticks/.test(p.heading));
    assert.doesNotMatch(generic.text, /drop test/);
});

test('the spot and how to drop are signposted', { skip }, () => {
    const objs = Object.values(scenario.rooms).flatMap((r) => r.objects || []);
    const box = objs.find((o) => o.id === 'kit_ca15_lost_property');
    assert.ok(box.observationVariants.some((v) => /open-plan office/.test(v.value) && /Drop here/.test(v.value)));
    const nil = npcsOf(scenario).find((x) => x.id === 'nilesh_solanki');
    assert.match(nil.itemsHeld[0].observations, /Drop here/);
});
