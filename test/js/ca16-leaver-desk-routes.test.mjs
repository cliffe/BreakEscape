// Look-up discoverability, slice 3b, ca16: the "Out in the office" aim is active from spawn, its
// three optional tasks say when they start, and all are settled on every route of both world
// beats (Ross's desk, the corner) before defend completes.
// Run with: node test/js/ca16-leaver-desk-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca16_insider_risk');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;
const tasks = ['clear_ross_desk', 'answer_craig', 'deal_with_printout'];

test('aim is active at spawn; three optional active tasks say when they start', { skip }, async () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'leaver_desk_aim');
    assert.equal(aim.status, 'active');
    assert.deepEqual(aim.tasks.map((t) => t.taskId), tasks);
    for (const t of aim.tasks) {
        assert.equal(t.status, 'active');
        assert.equal(t.optional, true);
        assert.match(t.title, /^When the kiosk sends you:/);
    }
    const sim = await makeSim(scenario);
    assert.deepEqual(sim.open().sort(), [...tasks].sort());
});

test('beat data: both scene, labels and tag set, conclusion true on every route', { skip }, () => {
    const ross = ep.stepAways.find((b) => b.id === 'ross_desk');
    const corner = ep.stepAways.find((b) => b.id === 'corner');
    assert.equal(ross.role, 'scene');
    assert.equal(corner.role, 'scene');
    assert.equal(ep.strings.worldBeatTag, "In Ross's chair");
    assert.equal(ep.strings.worldBeatGo, 'Be Ross for a minute');
    assert.equal(ep.strings.worldBeatSkip, "Skip Ross's desk");
    assert.equal(ep.strings.worldBeatBack, "I'm done at the desk");
    assert.ok(ep.strings.worldBeatTime && ep.strings.worldBeatCornerTime);
    assert.equal(ep.strings.worldBeatCornerGo, 'Go out to the office');
    assert.equal(ep.strings.worldBeatCornerSkip, 'Skip this part');
    assert.match(ep.strings.worldBeatWaiting, /I'm done at the desk/);
    const aim = scenario.objectives.find((a) => a.missionConclusion);
    assert.doesNotMatch(aim.conclusionScreen.body, /played the week out/);
});

test('the two skip mappings sit just before the three see_colleague mappings and the desk-visited mapping, then the two appended R1211 mappings last on Anjali', { skip }, () => {
    const all = npcsOf(scenario).find((x) => x.id === 'anjali_rao').eventMappings;
    // R1211 appended a wrong-bin hint for the pass and an early clear_ross_desk completion (new mappings go last)
    const tail = all.slice(-2);
    assert.equal(tail[0].eventPattern, 'item_dropped:ca16_ross_pass');
    assert.equal(tail[1].eventPattern, 'global_variable_changed:ca16_w1_cleared');
    assert.equal(tail[1].completeTask, 'clear_ross_desk');
    const a = all.slice(0, -2);
    assert.ok(a.slice(-4, -1).every((m) => /see_colleague|colleague_visit_aim/.test(JSON.stringify(m))));
    // endAfter reads this global, which only the real desk visit sets (Straight to the debrief sets kit_ca16_done but not this)
    const last = a[a.length - 1];
    assert.equal(last.eventPattern, 'global_variable_changed:kit_ca16_done');
    assert.ok(last.condition.includes('kit_ca16_out === true'));
    assert.deepEqual(last.setGlobal, { kit_ca16_desk_visited: true });
    assert.equal(scenario.social.awarenessEpisode.endAfter[0].global, 'kit_ca16_desk_visited');
    const [m1, m2] = a.slice(-6, -4);
    assert.equal(m1.eventPattern, 'global_variable_changed:ca16_w1_done');
    assert.equal(m1.skipTask, 'clear_ross_desk');
    assert.equal(m2.eventPattern, 'global_variable_changed:ca16_w2_done');
    assert.deepEqual(m2.skipTask, ['answer_craig', 'deal_with_printout']);
});

const w1go = async (s) => { await s.fire('episode_world_beat', { beatId: 'ross_desk' }); };
const w2go = async (s) => { await s.fire('episode_world_beat', { beatId: 'corner' }); };
const routes = {
    'skip both': [async (s) => { await s.set('ca16_w1_done', true); await s.set('ca16_w2_done', true); }, ['skipped', 'skipped', 'skipped']],
    'skip Ross, go corner and finish': [async (s) => {
        await s.set('ca16_w1_done', true); await w2go(s);
        await s.set('ca16_craig_choice', 'route'); await s.set('ca16_list_to', 'folder');
    }, ['skipped', 'completed', 'completed']],
    'go Ross and clear, skip corner': [async (s) => {
        await w1go(s); await s.set('ca16_w1_cleared', true); await s.set('ca16_w1_done', true);
        await s.set('ca16_w2_done', true);
    }, ['completed', 'skipped', 'skipped']],
    'go Ross, leave early, skip corner': [async (s) => {
        await w1go(s); await s.set('ca16_w1_done', true); await s.set('ca16_w2_done', true);
    }, ['skipped', 'skipped', 'skipped']],
    'go both and finish': [async (s) => {
        await w1go(s); await s.set('ca16_w1_cleared', true); await s.set('ca16_w1_done', true);
        await w2go(s); await s.set('ca16_craig_choice', 'join'); await s.set('ca16_list_to', 'waste');
    }, ['completed', 'completed', 'completed']],
    'go corner, then Back with nothing done': [async (s) => {
        await s.set('ca16_w1_done', true); await w2go(s); await s.set('ca16_w2_done', true);
    }, ['skipped', 'skipped', 'skipped']],
};
for (const [name, [run, want]] of Object.entries(routes)) {
    test(`route: ${name}`, { skip }, async () => {
        const sim = await makeSim(scenario);
        await run(sim);
        assert.deepEqual(tasks.map((t) => sim.status(t)), want);
        assert.deepEqual(sim.open(), [], 'nothing open before defend completes');
    });
}

test('see_colleague has its own optional aim, locked until the defend steps hand over', { skip }, async () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'colleague_visit_aim');
    assert.ok(aim, 'colleague_visit_aim exists');
    assert.equal(aim.status, 'locked');
    assert.ok(!aim.missionConclusion && !aim.concludeRequires);
    assert.deepEqual(aim.tasks.map((t) => t.taskId), ['see_colleague']);
    assert.equal(aim.tasks[0].optional, true);
    const maps = npcsOf(scenario).find((x) => x.id === 'anjali_rao').eventMappings.filter((m) => /see_colleague|colleague_visit_aim/.test(JSON.stringify(m)));
    assert.equal(maps.length, 3);
    assert.equal(maps[0].unlockAim, 'colleague_visit_aim');
    // unlockAim opens the aim's first task (see_colleague) itself, so no separate unlockTask rides along
    assert.equal(maps[0].unlockTask, undefined);
    const sim = await makeSim(scenario);
    assert.ok(!sim.open().includes('see_colleague'), 'hidden until the step-away');
});

// R1211 R1 M1/m6: run Anjali's real mappings through the dispatcher simulation, five drops in two orders.
// Mapping 47 (pass_to changed) sets ca16_w1_placed in the same cascade, so the wrong-bin hint (mapping 89)
// must key on the result (pass_to === 'waste'), not on the guard, or it misses when the pass goes in last.
const HINT = 'anjali_rao#89', CLEAR = 'anjali_rao#90';
const drop = (s, item, into) => s.fire(`item_dropped:${item}`, { itemId: item, into });
const dropAll = async (s, order, passInto) => {
    const into = { ca16_ross_mug: 'ca16_ross_box', ca16_ross_photo: 'ca16_ross_box', ca16_ross_usb: 'ca16_handover_folder', ca16_ross_pass: passInto, ca16_ross_notes: 'ca16_handover_folder' };
    for (const id of order) await drop(s, id, into[id]);
};
const base = ['ca16_ross_mug', 'ca16_ross_photo', 'ca16_ross_usb', 'ca16_ross_notes'];
for (const [name, order] of [['pass last', [...base, 'ca16_ross_pass']], ['pass first', ['ca16_ross_pass', ...base]], ['pass in the middle', ['ca16_ross_mug', 'ca16_ross_pass', 'ca16_ross_photo', 'ca16_ross_usb', 'ca16_ross_notes']]]) {
    test(`pass in the waste, ${name}: one wrong-bin hint, desk clears once on the fifth item`, { skip }, async () => {
        const sim = await makeSim(scenario);
        await w1go(sim);
        await dropAll(sim, order, 'ca16_conf_waste');
        assert.equal(sim.fired.filter((x) => x === HINT).length, 1, 'the Wrong container hint fired once');
        assert.equal(sim.globals.ca16_ross_pass_to, 'waste');
        assert.equal(sim.globals.ca16_w1_cleared, true);
        assert.equal(sim.fired.filter((x) => x === CLEAR).length, 1, 'cleared fired once');
        assert.equal(sim.status('clear_ross_desk'), 'completed');
    });
    test(`pass in the returns, ${name}: no wrong-bin hint, desk still clears once`, { skip }, async () => {
        const sim = await makeSim(scenario);
        await w1go(sim);
        await dropAll(sim, order, 'ca16_it_returns');
        assert.equal(sim.fired.includes(HINT), false);
        assert.equal(sim.fired.filter((x) => x === CLEAR).length, 1);
        assert.equal(sim.status('clear_ross_desk'), 'completed');
    });
}
test('a pass dropped in the waste after the desk is closed gets no hint (skip and timeout routes keep their own completion)', { skip }, async () => {
    const sim = await makeSim(scenario);
    await w1go(sim);
    await sim.set('ca16_w1_placed', true);
    await drop(sim, 'ca16_ross_pass', 'ca16_conf_waste');
    assert.equal(sim.fired.includes(HINT), false);
    await sim.set('ca16_w1_done', true);
    assert.equal(sim.status('clear_ross_desk') === 'completed' || sim.status('clear_ross_desk') === 'skipped', true, 'the done route still settles the task');
});
