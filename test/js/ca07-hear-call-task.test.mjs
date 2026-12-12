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
