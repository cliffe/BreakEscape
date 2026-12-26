// Look-up discoverability, slice 3a, ca20: the "attacker's morning" aim shows from spawn and its
// optional task is settled (done or skipped) on every trap route before defend completes.
// Run with: node test/js/ca20-attacker-morning-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;

test('aim is active first, one optional task; the aim says when it starts and that it can be skipped, the task title is plain', { skip }, async () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'attacker_morning_aim');
    assert.equal(aim.status, 'active');
    assert.equal(aim.title, "The attacker's morning");
    assert.ok(aim.order < scenario.objectives.find((a) => a.missionConclusion).order);
    assert.equal(aim.tasks.length, 1);
    assert.equal(aim.tasks[0].optional, true);
    assert.match(aim.tasks[0].title, /^Plant the box/);
    assert.match(aim.description, /kiosk sends you in/);
    assert.match(aim.description, /skip/i);
    const sim = await makeSim(scenario);
    assert.deepEqual(sim.open(), ['plant_the_box']);
});

test('cafe day task is its own locked aim until the cafe beat, then completes on ca20_cafe_done', { skip }, async () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'cafe_day_aim');
    assert.equal(aim.status, 'locked');
    assert.equal(aim.tasks.length, 1);
    assert.equal(aim.tasks[0].taskId, 'work_cafe_day');
    assert.equal(aim.tasks[0].status, 'locked');
    const sim = await makeSim(scenario);
    assert.equal(sim.status('work_cafe_day'), 'locked');
    // The sim applies only setGlobal/completeTask/skipTask; apply the beat mapping's unlocks by hand.
    sim.mgr.unlockAim('cafe_day_aim');
    sim.mgr.unlockTask('work_cafe_day');
    assert.equal(sim.status('work_cafe_day'), 'active');
    await sim.set('ca20_cafe_open', true);
    await sim.set('ca20_cafe_done', true);
    assert.equal(sim.status('work_cafe_day'), 'completed');
});

test('beat data: trap is attack, cafe is scene, labels and the skip label are set', { skip }, () => {
    const trap = ep.stepAways.find((b) => b.id === 'set_trap');
    const cafe = ep.stepAways.find((b) => b.id === 'cafe_day');
    assert.equal(trap.role, 'attack');
    assert.equal(cafe.role, 'scene');
    assert.equal(ep.strings.worldBeatTrapGo, 'Plant the box');
    assert.equal(ep.strings.worldBeatTrapSkip, "Skip the attacker's side");
    assert.equal(ep.strings.worldBeatCafeGo, 'Go to the café');
    assert.match(ep.strings.worldBeatTrap, /What will Jun's laptop give up\?$/);
    for (const k of ['Time', 'Back']) {
        assert.ok(ep.strings[`worldBeatTrap${k}`] && ep.strings[`worldBeatCafe${k}`]);
    }
});

test('conclusion body is true on every route', { skip }, () => {
    const aim = scenario.objectives.find((a) => a.missionConclusion);
    // R1205 n3: the "debrief goes through each choice" sentence was dropped (CA success screen, no credits)
    assert.equal(aim.conclusionScreen.body, "That's this episode finished.");
});

test('mappings: set_trap sets ca20_trap_on in place; new mappings are last on Zainab', { skip }, () => {
    const z = npcsOf(scenario).find((n) => n.id === 'zainab_hussain').eventMappings;
    const st = z.find((m) => m.targetKnot === 'set_trap');
    assert.deepEqual(st.setGlobal, { ca20_trap_on: true });
    const n = 31;
    assert.equal(z[n].completeTask, 'plant_the_box');
    assert.equal(z[n + 1].skipTask, 'plant_the_box');
    assert.equal(z[n + 2].unlockTask, 'plant_the_box', 'the trap beat re-opens the task');
    assert.match(z[n + 2].condition, /set_trap/);
    // unlockAim opens cafe_day_aim's first task (work_cafe_day) itself, so no separate unlockTask rides along
    assert.equal(z[n + 3].unlockAim, 'cafe_day_aim');
    assert.equal(z[n + 3].unlockTask, undefined);
    assert.equal(scenario.objectives.find((a) => a.aimId === 'cafe_day_aim').tasks[0].taskId, 'work_cafe_day');
    assert.match(z[n + 3].condition, /cafe_day/);
    assert.equal(z[n + 4].completeTask, 'work_cafe_day');
    assert.match(z[n + 4].eventPattern, /ca20_cafe_done$/);
    assert.equal(z[36].eventPattern, 'device_hidden:ca20_kit_rogue_ap');
    assert.match(z[36].bark, /tucked in/);
    // regate2: the planted-copy wifi pick mapping is appended last
    assert.equal(z[37].setGlobal.ca20_wifi_pick, 'sign_in_planted');
    assert.match(z[37].condition, /ca20_twin_guest/);
    // R1205 M1: four cap-with-call-pending mappings appended last (end the day only once the call is settled)
    assert.equal(z[38].setGlobal.ca20_cafe_done, true);
    assert.equal(z[38].eventPattern, 'global_variable_changed:ca20_cap_hit');
    assert.match(z[38].condition, /!globalVars\.ca20_call_due/);
    assert.equal(z[39].setGlobal.ca20_cafe_done, true);
    assert.equal(z[39].eventPattern, 'global_variable_changed:ca20_cap_hit');
    assert.match(z[39].condition, /ca20_call_ended/);
    assert.equal(z[40].setGlobal.ca20_cafe_done, true);
    assert.equal(z[40].eventPattern, 'global_variable_changed:ca20_call_ended');
    assert.match(z[41].bark, /ring her back/);
    assert.equal(z.length, 59, 'five C7 mappings, the C12 plant-hide bark, the regate2 planted-pick mapping, the four R1205 cap mappings, the two joined-copy-moved picks, the venue-rejoin pick, then the held Wi-Fi nudge pair, then the lit-laptop bark, then the five release mappings moved from Kofi, then the four kit slip-scene mappings (quiet release, step-away out, aim unlock, task complete), then the two after-close laptop records');
});

async function go(s) { await s.fire('episode_world_beat', { beatId: 'set_trap' }); }
const routes = {
    'skip': [async (s) => { await s.set('ca20_trap_done', true); }, 'skipped'],
    'go and catch (clone joins, then done)': [async (s) => { await go(s); await s.set('ca20_twin_guest', true); await s.set('ca20_trap_caught', true); await s.set('ca20_trap_done', true); }, 'completed'],
    'go and leave early (done, no clone)': [async (s) => { await go(s); await s.set('ca20_trap_done', true); }, 'skipped'],
    'go, dud page (no clone), Back on the waiting card': [async (s) => { await go(s); await s.set('ca20_trap_dud', true); await s.set('ca20_trap_done', true); }, 'skipped'],
    'go, clone planted then Back before anyone joins': [async (s) => { await go(s); await s.set('ca20_twin_guest', true); await s.set('ca20_trap_done', true); }, 'completed'],
};
for (const [name, [run, want]] of Object.entries(routes)) {
    test(`route: ${name}`, { skip }, async () => {
        const sim = await makeSim(scenario);
        await run(sim);
        assert.equal(sim.status('plant_the_box'), want);
        assert.deepEqual(sim.open(), [], 'nothing open before defend completes');
    });
}

// R1205 M1 behaviour: the cafe-day cap (ca20_cap_hit) ends the day only once Lorna's call is
// settled, and never strands the player. Drives the real Zainab host eventMappings (909-912)
// through makeSim. These would fail on main, where ca20_t_cap set ca20_cafe_done directly and
// there was no ca20_cap_hit global.
test('M1 cap: call pending when the cap fires keeps the day open until the call is settled', { skip }, async () => {
    const sim = await makeSim(scenario);
    await sim.set('ca20_cafe_open', true);
    await sim.set('ca20_call_due', true);     // Lorna rings; the player defers and owes a call back
    await sim.set('ca20_cap_hit', true);      // the day cap fires with the call still pending
    assert.equal(sim.globals.ca20_cafe_done, false, 'the cap alone must not end the day while the call is pending');
    await sim.set('ca20_call_ended', true);   // the player rings back and reads the code out
    assert.equal(sim.globals.ca20_cafe_done, true, 'settling the call then ends the day');
});

test('M1 cap: a call already settled before the cap ends the day at once', { skip }, async () => {
    const sim = await makeSim(scenario);
    await sim.set('ca20_cafe_open', true);
    await sim.set('ca20_call_due', true);
    await sim.set('ca20_call_ended', true);
    assert.equal(sim.globals.ca20_cafe_done, false, 'settling the call before the cap does not end the day on its own');
    await sim.set('ca20_cap_hit', true);
    assert.equal(sim.globals.ca20_cafe_done, true, 'the cap then ends the day');
});

test('M1 cap: a call that never became due lets the cap end the day', { skip }, async () => {
    const sim = await makeSim(scenario);
    await sim.set('ca20_cafe_open', true);
    assert.equal(sim.globals.ca20_call_due, false);
    await sim.set('ca20_cap_hit', true);
    assert.equal(sim.globals.ca20_cafe_done, true, 'no call owed, so the cap ends the day');
});

test('the plant task title names the corner plant and warns off the fig by the door', { skip }, () => {
    const t = scenario.objectives.find((a) => a.tasks?.some((k) => k.taskId === 'plant_the_box')).tasks.find((k) => k.taskId === 'plant_the_box').title;
    assert.match(t, /big leafy plant in the far corner/);
    assert.match(t, /not the fig by the door/);
});
