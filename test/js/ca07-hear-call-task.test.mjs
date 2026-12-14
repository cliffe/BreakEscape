// ca07: the optional task hear_ca07_call completes only when the call was heard (kit_ca07_call_choice
// is not ''), never just because the backstop timers or "I'm done out there" set kit_ca07_done.
// A learner who skipped the call gets the task skipped when the debrief is seen.
// Run with: node --test test/js/ca07-hear-call-task.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sc = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8'));
const host = sc.rooms.training_room.npcs.find((n) => n.id === 'kit_host') || sc.rooms.training_room.npcs[0];
const maps = (sc.eventMappings || host.eventMappings || []);
const complete = maps.find((m) => m.completeTask === 'hear_ca07_call');
const skips = maps.filter((m) => m.skipTask === 'hear_ca07_call');
const skipFires = (ctx) => skips.some((m) => holds(m, ctx));
const holds = (m, ctx) => new Function('value', 'data', 'globalVars', `return (${m.condition});`)(ctx.value, ctx.data, ctx.g);

test('both task mappings exist', () => {
    assert.ok(complete, 'completeTask mapping');
    assert.equal(skips.length, 2, 'two skipTask mappings (the engine allows only && terms)');
    for (const m of skips) assert.ok(!/[()|]/.test(m.condition), 'no parentheses or ||: ' + m.condition);
});

const doneEvt = (g) => ({ value: true, data: { value: true }, g: { kit_ca07_out: true, ...g } });
const stateEvt = (g) => ({ value: undefined, data: { value: { debriefSeen: true } }, g });

test('done after the call was heard completes the task and does not skip it', () => {
    for (const choice of ['pay', 'silent', 'asked', 'ringback']) {
        const g = { kit_ca07_done: true, kit_ca07_call_choice: choice };
        assert.equal(holds(complete, doneEvt(g)), true, `complete on ${choice}`);
        assert.equal(skipFires(stateEvt(g)), false, `no skip on ${choice}`);
    }
});

test('done with no call heard (I am done out there, or a backstop timer) does not complete, and the debrief skips it', () => {
    const g = { kit_ca07_done: true, kit_ca07_call_choice: '' };
    assert.equal(holds(complete, doneEvt(g)), false);
    assert.equal(skipFires(stateEvt(g)), true);
});

test('debrief seen before done skips the task, as before', () => {
    assert.equal(skipFires(stateEvt({ kit_ca07_done: false, kit_ca07_call_choice: '' })), true);
});

test('hold text says plainly that leaving ends the call', () => {
    const find = (o) => (o && typeof o === 'object')
        ? (typeof o.stepAwayWaiting === 'string' ? o.stepAwayWaiting : Object.values(o).map(find).find(Boolean))
        : undefined;
    const t = find(sc);
    assert.match(t, /I'm done out there/);
    assert.match(t, /ends the call/);
    assert.ok(t.length < 200, 'short');
});

test('task title is free of the stale "kiosk sends you out" lead-in and does not echo the aim title', () => {
    const aim = sc.objectives.find((a) => a.aimId === 'hear_the_call_aim');
    const task = aim.tasks.find((t) => t.taskId === 'hear_ca07_call');
    assert.ok(!/sends you out/i.test(task.title), task.title);
    assert.ok(!task.title.toLowerCase().includes(aim.title.toLowerCase()), 'task title repeats the aim title');
});

// R2 m1/m2: a player who X-closed the question and walked off. done turns true while the choice is still '', so the
// host's complete-on-done and its closing bark (both read choice !== '') see '' and do nothing. Graham's done mapping
// then writes "silent"; the host's follow-up mappings on that choice change complete the task and speak the closing
// bark, as they do when the lapse timer wrote "silent" before done. Real mappings, real ObjectivesManager, NPC order as
// shipped (the host's list is evaluated before Graham's).
import { renderScenario, makeSim } from './helpers/mapping-sim.mjs';
const { scenario: rendered, error: renderError } = renderScenario('ca07_voice_ceo');
const BARK = /^That was the bank\./;
const barkIds = (s) => s.fired.filter((id) => {
    const [npc, i] = id.split('#');
    const n = Object.values(rendered.rooms).flatMap((r) => r.npcs || []).find((x) => x.id === npc);
    return BARK.test(n.eventMappings[Number(i)].bark || '');
});
const walkedOff = async (extra = {}) => {
    const sim = await makeSim(rendered, { delays: true });
    await sim.fire('episode_step_away', {});
    sim.globals.kit_defend_done = true;
    await sim.fire('episode_step_away', {});
    sim.globals.kit_ca07_vm_trusted = true;
    sim.globals.kit_ca07_call_talked = true;
    Object.assign(sim.globals, extra);
    await sim.set('kit_ca07_out', true);
    return sim;
};

test('X-close then done (slip): the task completes and the closing bark plays, after the choice becomes silent', { skip: renderError || false }, async () => {
    const sim = await walkedOff();
    assert.equal(sim.status('hear_ca07_call'), 'active', 'the task was unlocked at the step-away');
    await sim.set('kit_ca07_done', true);
    assert.equal(sim.globals.kit_ca07_call_choice, 'silent', 'Graham wrote silent');
    assert.equal(sim.status('hear_ca07_call'), 'completed', 'completed, as on the path where the lapse timer wrote silent first');
    assert.equal(barkIds(sim).length, 0, 'the bark waits its 2.5 s (delay is pending, nothing spoken yet)');
    await sim.tick();
    assert.equal(barkIds(sim).length, 1, 'the closing bark is spoken once after the delay');
    // the debrief then neither skips nor re-completes it
    await sim.fire('global_variable_changed:episode_e7_voice_ceo_state', { value: { debriefSeen: true } });
    assert.equal(sim.status('hear_ca07_call'), 'completed');
});

test('the existing silent path is unchanged: silent written before done completes once and speaks the bark once', { skip: renderError || false }, async () => {
    const sim = await walkedOff({ kit_ca07_call_choice: 'asked' });
    await sim.set('kit_ca07_call_choice', 'silent');
    await sim.set('kit_ca07_done', true);
    assert.equal(sim.status('hear_ca07_call'), 'completed');
    await sim.tick();
    assert.equal(barkIds(sim).length, 1, 'one closing bark, not two');
});

// R3 m1: choice 'asked' when done turns true, talked already true (X-closed once, reopened, left it open). The host's
// done mappings complete and bark on 'asked'; Graham's asked->silent rule then writes silent. That change has
// oldValue 'asked', so the two follow-up mappings must not complete the task or bark a second time.
test("choice 'asked' at done with talked true: exactly one completeTask and one closing bark", { skip: renderError || false }, async () => {
    const sim = await walkedOff({ kit_ca07_call_choice: 'asked' });
    const completes = [];
    const orig = sim.mgr.completeTask.bind(sim.mgr);
    sim.mgr.completeTask = async (id) => { if (id === 'hear_ca07_call') completes.push(id); return orig(id); };
    await sim.set('kit_ca07_done', true);
    assert.equal(sim.globals.kit_ca07_call_choice, 'silent', 'Graham wrote silent after done');
    await sim.tick();
    assert.equal(sim.status('hear_ca07_call'), 'completed');
    assert.equal(completes.length, 1, 'completeTask fires once');
    assert.equal(barkIds(sim).length, 1, 'the closing bark is spoken once');
});

test('no new completion or bark for a clean run, a made choice, or a player who never talked', { skip: renderError || false }, async () => {
    const clean = await walkedOff({ kit_ca07_vm_trusted: false });
    await clean.set('kit_ca07_done', true);
    assert.equal(clean.globals.kit_ca07_call_choice, '', 'a clean run is left alone');
    assert.equal(clean.status('hear_ca07_call'), 'active');
    assert.equal(barkIds(clean).length, 0);
    const never = await walkedOff({ kit_ca07_call_talked: false });
    await never.set('kit_ca07_done', true);
    assert.equal(never.status('hear_ca07_call'), 'active', 'never talked: the debrief skips it, as before');
    const made = await walkedOff({ kit_ca07_call_choice: 'pay' });
    await made.set('kit_ca07_done', true);
    assert.equal(made.status('hear_ca07_call'), 'completed');
    await made.tick();
    assert.equal(barkIds(made).length, 1);
});

test('the two new host mappings are the last two in the host list (new mappings go last)', { skip: renderError || false }, () => {
    const host = Object.values(rendered.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'agnieszka_duda');
    const tail = host.eventMappings.slice(-2);
    assert.equal(tail[0].completeTask, 'hear_ca07_call');
    assert.match(tail[1].bark, BARK);
    for (const m of tail) assert.equal(m.eventPattern, 'global_variable_changed:kit_ca07_call_choice');
});
