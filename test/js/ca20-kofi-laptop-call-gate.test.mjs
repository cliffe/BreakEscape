// ca20: Kofi's laptop-left chat mapping must not fire while Lorna's call is pending (ca20_call_due and not
// ca20_call_ended). A person-chat opening over the ring sends it back to the queue (row 23) and the
// banner vanishes. Before the call is due, and once it has ended, they fire as before.
// Run with: node test/js/ca20-kofi-laptop-call-gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const GATE = '(!globalVars.ca20_call_due || globalVars.ca20_call_ended)';

const kofi = () => npcsOf(scenario).find((n) => n.id === 'cafe_barista');
const laptopLeft = () => (kofi()?.eventMappings || []).filter((m) => m.eventPattern === 'workstation_owner_left:player_laptop');
const evalCond = (cond, globalVars, data) => new Function('globalVars', 'data', `return !!(${cond});`)(globalVars, data);

test('Kofi opens laptop_open from two mappings that together mean "not while the call is pending"', { skip }, () => {
    const ms = laptopLeft();
    assert.equal(ms.length, 2);
    assert.ok(ms.every((m) => m.targetKnot === 'laptop_open' && m.onceOnly === true));
    assert.ok(ms[0].condition.includes('!globalVars.ca20_call_due'), 'the original mapping stays in place and is gated to before the call');
    assert.ok(ms[1].condition.includes('globalVars.ca20_call_due === true') && ms[1].condition.includes('globalVars.ca20_call_ended === true'), 'the twin is for after it');
    assert.equal(kofi().eventMappings.indexOf(ms[1]), kofi().eventMappings.length - 1, 'appended last');
});

test('the laptop_open chat does not fire while the call is pending, and does before and after', { skip }, () => {
    const base = { ca20_cafe_open: true, ca20_cafe_done: false, ca20_laptop_pick: '' };
    const data = { screenLocked: false };
    const fires = (g) => laptopLeft().filter((m) => evalCond(m.condition, { ...base, ...g }, data)).length;
    assert.equal(fires({ ca20_call_due: false, ca20_call_ended: false }), 1, 'before the call');
    assert.equal(fires({ ca20_call_due: true, ca20_call_ended: false }), 0, 'while it rings or waits');
    assert.equal(fires({ ca20_call_due: true, ca20_call_ended: true }), 1, 'after it ends: once, not twice');
    assert.equal(fires({ ca20_call_due: true, ca20_call_ended: true, ca20_laptop_pick: 'leave_it' }), 0, 'already answered');
});
