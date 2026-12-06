// ca03: the call-outcome mapping that completes place_vishing_call raises no "Task Complete" toast,
// so nothing lands on top of the "The call ended" panel. The win mapping keeps its own behaviour.
// Run with: node --test test/js/ca03-call-ended-toast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca03_helpdesk_reset');
assert.ok(scenario, error);
const maps = Object.values(scenario.rooms).flatMap((r) => r.npcs || []).flatMap((n) => n.eventMappings || []);
const OUT = 'global_variable_changed:pretext_quayholt_helpdesk_reset_outcome';

test('the call-ended mapping completes place_vishing_call silently', () => {
    const m = maps.filter((x) => x.eventPattern === OUT && x.completeTask === 'place_vishing_call');
    assert.equal(m.length, 1);
    assert.equal(m[0].toast, false);
});

test('the win mapping still toasts', () => {
    const m = maps.filter((x) => x.eventPattern === OUT && x.completeTask === 'win_password_reset');
    assert.equal(m.length, 1);
    assert.notEqual(m[0].toast, false);
});
