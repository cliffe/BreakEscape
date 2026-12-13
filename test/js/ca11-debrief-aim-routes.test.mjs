// ca11 (m7): after the defend stage finishes, the objectives pill keeps pointing at the training kiosk
// ("Go through the debrief at the training kiosk") until the debrief is finished.
// Run with: node test/js/ca11-debrief-aim-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca11_misdirected_data');
const skip = error || false;

test('debrief aim exists, locked at spawn, one custom task', { skip }, () => {
    const aim = scenario.objectives.find((a) => a.aimId === 'debrief_aim');
    assert.equal(aim.status, 'locked');
    assert.deepEqual(aim.tasks.map((t) => [t.taskId, t.type, t.status, t.title]),
        [['go_through_debrief', 'custom', 'locked', 'Go through the debrief at the training kiosk']]);
});

test('the debrief mappings are the last two before the skip backstop on Tomasz and use no ||', { skip }, () => {
    let m = npcsOf(scenario).find((x) => x.id === 'tomasz_wisniewski').eventMappings;
    // The room-beat fix appended a debrief-done skip of see_printer_tray as the very last mapping (new mappings go last,
    // the server keys them by index), so the two debrief mappings now sit just before it.
    // A3d appended Tomasz's slip-only step-aside (patrolOverride) after it; ignore that trailing mapping here.
    if (m[m.length - 1].patrolOverride) m = m.slice(0, -1);
    const last = m[m.length - 1];
    assert.equal(last.skipTask, 'see_printer_tray');
    // The skip is guarded on kit_ca11_out so a learner who finished the debrief without ever
    // entering the step-away beat (Carry-on) is not shown "Aim closed" for an aim they never saw.
    assert.match(last.condition, /done\.includes\('debrief'\) && globalVars\.kit_ca11_out === true && globalVars\.kit_ca11_done !== true/);
    const [unlock, done] = m.slice(-3, -1);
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

test('both see_printer_tray skips are guarded on kit_ca11_out (Carry-on never saw the beat)', { skip }, () => {
    const m = npcsOf(scenario).find((x) => x.id === 'tomasz_wisniewski').eventMappings;
    const skips = m.filter((x) => x.skipTask === 'see_printer_tray');
    assert.equal(skips.length, 2, 'the debriefSeen-keyed skip and the done-keyed backstop');
    for (const s of skips) assert.match(s.condition, /globalVars\.kit_ca11_out === true/, s.condition);
});

test('the debrief finishing skips see_printer_tray only when the beat was entered', { skip }, async () => {
    // Carry-on: debrief finished, step-away beat never entered (kit_ca11_out stays false).
    const carryOn = await makeSim(scenario);
    await carryOn.set('episode_e11_misdirected_data_state', { stage: 'debrief', debriefSeen: true, done: ['defend', 'debrief'] });
    assert.notEqual(carryOn.status('see_printer_tray'), 'skipped', 'an aim they never saw is not closed');

    // Entered the beat (kit_ca11_out true) but left it undone before the debrief finished: it is skipped.
    const entered = await makeSim(scenario);
    await entered.set('kit_defend_done', true);
    await entered.fire('episode_step_away', {});
    assert.equal(entered.status('see_printer_tray'), 'active', 'the step-away unlocked the task');
    await entered.set('kit_ca11_out', true);
    await entered.set('episode_e11_misdirected_data_state', { stage: 'debrief', debriefSeen: true, done: ['defend', 'debrief'] });
    assert.equal(entered.status('see_printer_tray'), 'skipped');
});

test('the debrief cards are keyed to the values Yusuf\'s ink sets, and need the beat to be finished', { skip }, () => {
    const ink = readFileSync(new URL('../../scenarios/ca11_misdirected_data/ink/yusuf_demir.ink', import.meta.url), 'utf8');
    const tagged = [...ink.matchAll(/#set_global:kit_ca11_room_choice:(\w+)/g)].map((x) => x[1]).sort();
    assert.deepEqual(tagged, ['check', 'send'], 'the ink sets exactly these two room choices');
    const cards = JSON.stringify(scenario).match(/globalVars\.kit_ca11_room_choice === '(\w+)'/g) || [];
    const cond = [];
    const walk = (o) => { if (o && typeof o === 'object') { if (typeof o.condition === 'string' && /kit_ca11_room_choice === '/.test(o.condition) && o.heading) cond.push(o.condition); Object.values(o).forEach(walk); } };
    walk(scenario);
    assert.equal(cond.length, 2, 'one card per choice');
    assert.ok(cards.length >= 2);
    for (const v of tagged) {
        const c = cond.find((x) => x.includes(`=== '${v}'`));
        assert.ok(c, `a card is keyed to '${v}'`);
        assert.match(c, /globalVars\.kit_ca11_done === true/, 'a card shows only once the outcome was seen in the room');
    }
});
