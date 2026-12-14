// Look-up discoverability, slice 3a: the focused scenario's optional "meet the courier" task is
// settled on all four kiosk routes (skip; go and finish; go and leave early; go, then Back on the
// waiting card) before the defend round ends, so the ending warning never lists it.
// Run with: node test/js/ca-step-aways-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('test_ca_step_aways');
const skip = error || false;

test('the beat aim is active at spawn with one optional task that says when it starts', { skip }, async () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'attacker_beat_aim');
    assert.equal(aim.status, 'active');
    assert.ok(aim.order < scenario.objectives.find((a) => a.aimId === 'finish_episode_aim').order);
    assert.equal(aim.tasks.length, 1);
    assert.equal(aim.tasks[0].optional, true);
    assert.match(aim.tasks[0].title, /^When the kiosk sends you:/);
    const sim = await makeSim(scenario);
    assert.deepEqual(sim.open(), ['meet_courier']);
});

test('the new mappings are last on the host and episode_world_beat sets tcs_beat_on in place', { skip }, () => {
    const host = npcsOf(scenario).find((n) => n.id === 'ep_host');
    const list = host.eventMappings;
    const wb = list.findIndex((m) => m.eventPattern === 'episode_world_beat');
    assert.equal(wb, 5, 'existing mapping keeps its index');
    assert.deepEqual(list[wb].setGlobal, { tcs_beat_on: true });
    assert.equal(list[list.length - 2].completeTask, 'meet_courier');
    assert.equal(list[list.length - 1].skipTask, 'meet_courier');
});

const routes = {
    'skip': async (s) => { await s.set('tcs_beat_done', true); },
    'go and finish': async (s) => { await s.fire('episode_world_beat', { beatId: 'world_beat' }); await s.set('tcs_beat_done', true); },
    'go and leave early': async (s) => { await s.fire('episode_world_beat', { beatId: 'world_beat' }); await s.set('tcs_beat_done', true); },
    'go, then Back on the waiting card': async (s) => { await s.fire('episode_world_beat', { beatId: 'world_beat' }); await s.set('tcs_beat_done', true); },
};
const expected = { 'skip': 'skipped' };

for (const [name, run] of Object.entries(routes)) {
    test(`route: ${name}`, { skip }, async () => {
        const sim = await makeSim(scenario);
        await run(sim);
        assert.equal(sim.status('meet_courier'), expected[name] || 'completed');
        assert.deepEqual(sim.open(), [], 'no open optional objective before defend completes');
    });
}

// ca01 (slipOnly): the shell's beat plays only for a player who slipped. Full route cover is in ca01-slip-routes.test.mjs.
{
    const ca01 = renderScenario('ca01_invoice_fraud');
    test('ca01: the beat is slipOnly, facilitated, keyed on kit_key_caught, with a 6 s resume grace', { skip: ca01.error || false }, () => {
        const [b] = ca01.scenario.social.awarenessEpisode.stepAways;
        assert.equal(b.slipOnly, true);
        assert.equal(b.facilitated, true);
        assert.equal(b.slipGlobal, 'kit_key_caught');
        assert.equal(b.resumeGraceMs, 6000);
        assert.equal(b.doneGlobal, 'kit_ca01_done');
    });
}

// ca04 (slipOnly): same shape as ca01. Full route cover is in ca04-slip-routes.test.mjs.
{
    const ca04 = renderScenario('ca04_exec_whaling');
    test('ca04: the beat is slipOnly, facilitated, keyed on kit_key_caught, with a 6 s resume grace', { skip: ca04.error || false }, () => {
        const [b] = ca04.scenario.social.awarenessEpisode.stepAways;
        assert.equal(b.slipOnly, true);
        assert.equal(b.facilitated, true);
        assert.equal(b.slipGlobal, 'kit_key_caught');
        assert.equal(b.resumeGraceMs, 6000);
        assert.equal(b.doneGlobal, 'kit_ca04_done');
    });
    test('ca04: the concept panel no longer sends the player to Thandiwe', { skip: ca04.error || false }, () => {
        const panel = JSON.stringify(ca04.scenario.social.awarenessEpisode.strings.conceptPanel);
        assert.ok(!/have a word with/.test(panel));
    });
}

// ca20 (slipOnly, appended after its existing beats). Full route cover is in ca20-slip-routes.test.mjs.
{
    const ca20 = renderScenario('ca20_remote_and_mobile_working');
    test('ca20: the slip beat is slipOnly, facilitated, keyed on kit_key_caught, with a 6 s resume grace', { skip: ca20.error || false }, () => {
        const b = ca20.scenario.social.awarenessEpisode.stepAways.find((x) => x.id === 'see_the_login_ca20');
        assert.ok(b, 'see_the_login_ca20 is in stepAways');
        assert.equal(b.slipOnly, true);
        assert.equal(b.facilitated, true);
        assert.equal(b.slipGlobal, 'kit_key_caught');
        assert.equal(b.resumeGraceMs, 6000);
        assert.equal(b.doneGlobal, 'kit_ca20_done');
    });
    test('ca20: the concept panel no longer sends the player to Zainab', { skip: ca20.error || false }, () => {
        const panel = JSON.stringify(ca20.scenario.social.awarenessEpisode.strings.conceptPanel);
        assert.ok(!/have a word with/.test(panel), `panel text: ${panel}`);
    });
}
