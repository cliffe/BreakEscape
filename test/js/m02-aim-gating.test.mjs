// m02 S2 check: with meet_dr_kim optional, aim 0 completes without meeting Kim, and aim 1
// (access_it_systems) unlocks through Bernie's #unlock_aim without it.
// Run with: node test/js/m02-aim-gating.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, renderScenario } from './helpers/mapping-sim.mjs';
import { shimAim } from './helpers/aim-shim.mjs';

globalThis.window = { gameState: { globalVariables: {} }, breakEscapeConfig: { gameId: 1 } };
globalThis.document = { querySelector: () => null };
globalThis.fetch = async () => ({ status: 200, ok: true, json: async () => ({ success: true }) });
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(root, 'public/break_escape/js/systems/objectives-manager.js'), 'utf8'))));

const { scenario, error } = renderScenario('m02_ransomed_trust');
assert.ok(scenario, error);

function fresh() {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
    m.initialize(JSON.parse(JSON.stringify(scenario.objectives)));
    m.flushUnlockToasts = () => {};
    return m;
}

test("Bernie's offer_key still carries #unlock_aim:access_it_systems", () => {
    const j = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_npc_receptionist.json'), 'utf8');
    assert.ok(j.includes('unlock_aim:access_it_systems'));
});

test('meet_dr_kim is optional; aim 1 is locked at the start', () => {
    const m = fresh();
    assert.equal(m.taskIndex.meet_dr_kim.optional, true);
    assert.equal(m.aimIndex.access_it_systems.status, 'locked');
});

test("Bernie's unlock_aim opens aim 1 before aim 0 is done and without Kim", () => {
    const m = fresh();
    m.unlockAim('access_it_systems');
    assert.equal(m.aimIndex.access_it_systems.status, 'active');
    assert.notEqual(m.aimIndex.infiltrate_hospital.status, 'completed');
    assert.notEqual(m.taskIndex.meet_dr_kim.status, 'completed');
});

test('aim 0 completes on arrive + sign in + ward, never meeting Kim or Doyle', async () => {
    const m = fresh();
    await m.completeTask('arrive_at_hospital');
    await m.completeTask('sign_in_at_reception');
    assert.notEqual(m.aimIndex.infiltrate_hospital.status, 'completed', 'the ward is still required');
    await m.completeTask('assess_the_ward');
    assert.equal(m.aimIndex.infiltrate_hospital.status, 'completed');
    assert.notEqual(m.taskIndex.meet_dr_kim.status, 'completed');
    assert.equal(m.aimIndex.access_it_systems.status, 'active', 'aim 1 opens from the aimCompleted condition too');
});
