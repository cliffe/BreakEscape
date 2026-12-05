// ca11 (m7): after the defend stage finishes, the objectives pill keeps pointing at the training kiosk
// ("Go through the debrief at the training kiosk") until the debrief is finished.
// Run with: node test/js/ca11-debrief-aim-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca11_misdirected_data');
const skip = error || false;

test('debrief aim exists, locked at spawn, one custom task', { skip }, () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'debrief_aim');
    assert.equal(aim.status, 'locked');
    assert.deepEqual(aim.tasks.map((t) => [t.taskId, t.type, t.status, t.title]),
        [['go_through_debrief', 'custom', 'locked', 'Go through the debrief at the training kiosk']]);
});

test('the debrief mappings are the last two on Tomasz and use no ||', { skip }, () => {
    const m = npcsOf(scenario).find((x) => x.id === 'tomasz_wisniewski').eventMappings;
    const [unlock, done] = m.slice(-2);
    assert.equal(unlock.eventPattern, 'global_variable_changed:episode_e11_misdirected_data_defend_complete');
    assert.equal(unlock.unlockAim, 'debrief_aim');
    assert.equal(unlock.unlockTask, undefined, 'unlockAim already activates the first task');
    assert.equal(done.completeTask, 'go_through_debrief');
    assert.equal(done.condition, "data.value.done.includes('debrief')");
    for (const x of m) assert.doesNotMatch(x.condition || '', /\|\|/);
});

test('defend complete opens the debrief task; the debrief finishing completes it', { skip }, async () => {
    const sim = await makeSim(scenario);
    assert.equal(sim.status('go_through_debrief'), 'locked');
    await sim.set('episode_e11_misdirected_data_defend_complete', true);
    assert.equal(sim.status('sort_desk_inbox'), 'completed');
    assert.equal(sim.status('go_through_debrief'), 'active');
    await sim.set('episode_e11_misdirected_data_state', { stage: 'debrief', done: ['defend'] });
    assert.equal(sim.status('go_through_debrief'), 'active', 'still pointing at the kiosk until Finish');
    await sim.set('episode_e11_misdirected_data_state', { stage: 'debrief', done: ['defend', 'debrief'] });
    assert.equal(sim.status('go_through_debrief'), 'completed');
});
