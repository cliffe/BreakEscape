// m01 launch wiring (review R1, m9): the scenario rows, timers, device keys and globals the
// launch countdown depends on, read from the rendered scenario, so deleting one fails here.
// Run with: node test/js/m01-launch-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, holds } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m01_first_contact');
assert.ok(scenario, `m01 renders: ${error}`);
const rowsOf = (id) => npcsOf(scenario).find((n) => n.id === id)?.eventMappings || [];
const hax = rowsOf('agent_0x99');
const derek = rowsOf('derek_lawson');
const changed = (g) => `global_variable_changed:${g}`;
const only = (rows, what, pred) => {
    const found = rows.filter(pred);
    assert.equal(found.length, 1, `${what}: ${found.length} rows`);
    assert.ok(found[0].onceOnly, `${what}: onceOnly`);
    return found[0];
};

test('A1: the fight choice starts the send', () => {
    const m = only(hax, 'A1', (r) => r.eventPattern === changed('derek_fight_triggered') && r.setGlobal?.m01_derek_sending === true);
    const at = (g) => holds(m.condition, { data: { value: true }, globals: g });
    assert.ok(at({}));
    assert.ok(!at({ derek_confronted: true }) && !at({ m01_derek_sending: true }));
});

test('A2: an unprovoked hit after the archive starts the send, with its text', () => {
    const m = only(hax, 'A2', (r) => r.eventPattern === 'npc_attacked:derek_lawson' && r.setGlobal?.m01_derek_sending === true);
    assert.equal(m.sendTimedMessage?.message, "He's typing in the launch code. Hit him and he has to stop.");
    const at = (g) => holds(m.condition, { data: {}, globals: g });
    assert.ok(at({ entropy_reveal_read: true }));
    assert.ok(!at({}) && !at({ entropy_reveal_read: true, derek_fight_triggered: true }));
    assert.ok(!at({ entropy_reveal_read: true, derek_confronted: true }) && !at({ entropy_reveal_read: true, m01_derek_sending: true }));
});

test('A4: the code-in text, dropped if Derek is down before it arrives', () => {
    const m = only(hax, 'A4', (r) => r.eventPattern === changed('m01_derek_code_in') && !!r.sendTimedMessage);
    assert.equal(m.sendTimedMessage.message, "You've got five minutes. That device can still stop it. Get it off him.");
    assert.equal(m.sendTimedMessage.skipIfGlobal, 'derek_confronted');
    assert.ok(!holds(m.condition, { data: { value: true }, globals: { derek_confronted: true } }));
});

test('A8: zero skips the deactivate task', () => {
    const m = only(hax, 'A8', (r) => r.eventPattern === changed('launch_timed_out') && !!r.skipTask);
    assert.equal(m.skipTask, 'deactivate_launch');
    assert.ok(holds(m.condition, { data: { value: true }, globals: {} }));
});

for (const [name, global, bark] of [
    ['D1', 'm01_derek_sending', "Right. I'm sending it now."],
    ['D2', 'm01_derek_send_paused', 'Get off. You made me lose my place.'],
    ['D3', 'm01_derek_code_in', 'Done. Nothing you can do now.'],
    ['D4', 'launch_timed_out', 'There it goes.'],
]) {
    test(`${name}: Derek says "${bark}" when ${global} is set`, () => {
        const m = only(derek, name, (r) => r.eventPattern === changed(global) && !!r.bark);
        assert.equal(m.bark, bark);
        assert.ok(holds(m.condition, { data: { value: true }, globals: {} }), 'fires with Derek up');
    });
}

const summons = npcsOf(scenario).flatMap((n) => n.eventMappings || [])
    .filter((r) => r.setGlobal?.m01_derek_summoned === true && r.sendTimedMessage);

test("Derek's two summon texts stay unsent while he is sending the code", () => {
    assert.deepEqual(summons.map((r) => r.eventPattern).sort(), ['conversation_closed:agent_0x99', changed('m01_derek_walk_done')]);
    for (const r of summons) {
        const ready = { ...scenario.globalVariables, m01_derek_walk_done: true, operation_shatter_reported: true };
        const at = (g) => holds(r.condition, { data: { value: true, oldValue: false }, globals: { ...ready, ...g } });
        assert.ok(at({}), `${r.eventPattern}: fires before the send`);
        assert.ok(!at({ m01_derek_sending: true }), `${r.eventPattern}: fired mid-send`);
    }
});

const timer = (id) => (scenario.timers || []).find((t) => t.id === id);

test("the bar: starts on the send, stops on Derek dealt with, puts the code in", () => {
    const t = timer('m01_derek_launch');
    assert.ok(t, 'bar timer');
    assert.equal(t.startOnGlobal, 'm01_derek_sending');
    assert.equal(t.cancelOnGlobal, 'derek_confronted');
    assert.deepEqual(t.setGlobal, { m01_derek_code_in: true });
    assert.equal(t.progressBar?.npc, 'derek_lawson');
    assert.ok(t.progressBar.pauseOnHitMs > 0, 'a hit pauses it');
    assert.equal(t.progressBar.firstPauseGlobal, 'm01_derek_send_paused');
});

test('the countdown: five minutes from the code going in', () => {
    const t = timer('m01_launch_countdown');
    assert.ok(t, 'countdown timer');
    assert.equal(t.startOnGlobal, 'm01_derek_code_in');
    assert.equal(t.delayMs, 300000);
    assert.equal(t.cancelOnGlobal, 'ready_for_debrief');
    assert.deepEqual(t.setGlobal, { launch_timed_out: true, player_launched_attack: true });
    assert.equal(t.showCountdown, true);
    assert.equal(t.holdInVmContext, true);
    const at = (g) => holds(t.condition, { data: {}, globals: g });
    assert.ok(t.condition && at({}));
    assert.ok(!at({ player_aborted_attack: true }) && !at({ player_launched_attack: true }));
});

const devices = [];
(function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (o.type === 'launch-device') devices.push(o);
    Object.values(o).forEach(walk);
})(scenario.rooms);

test('the launch device knows the clock is running and that it has run out', () => {
    assert.ok(devices.length > 0, 'a launch device');
    for (const d of devices) {
        assert.equal(d.launchedByGlobal, 'launch_timed_out');
        assert.equal(d.launchedPromptText, 'The launch has gone out. Enter the authorisation code to unlock the device logs.');
        assert.deepEqual(d.armedTextWhenGlobal, { global: 'm01_derek_code_in', text: 'ARMED: LAUNCH SEQUENCE RUNNING' });
    }
});

test('every global the launch wiring names is declared', () => {
    const wiring = [...hax, ...derek, ...summons, ...(scenario.timers || []), ...devices].filter((r) =>
        /m01_derek_(sending|code_in|send_paused|summoned)|launch_timed_out/.test(JSON.stringify(r)));
    const names = new Set();
    for (const r of wiring) {
        const event = r.eventPattern?.match(/^global_variable_changed:(\w+)$/);
        if (event) names.add(event[1]);
        for (const m of (r.condition || '').matchAll(/globalVars\.(\w+)/g)) names.add(m[1]);
        Object.keys(r.setGlobal || {}).forEach((k) => names.add(k));
        for (const n of [r.startOnGlobal, r.cancelOnGlobal, r.launchedByGlobal, r.armedTextWhenGlobal?.global,
            r.progressBar?.firstPauseGlobal, r.sendTimedMessage?.skipIfGlobal]) if (n) names.add(n);
    }
    for (const must of ['m01_derek_sending', 'm01_derek_send_paused', 'm01_derek_code_in', 'launch_timed_out']) assert.ok(names.has(must), must);
    assert.deepEqual([...names].filter((n) => !(n in scenario.globalVariables)), []);
});
