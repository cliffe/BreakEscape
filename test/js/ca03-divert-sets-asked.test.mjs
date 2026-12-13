// ca03: when Anjali's first talk diverts straight to ca03_ask, the ink writes 'asked' into
// kit_ca03_choice, so the 4 s mapping that sets kit_ca03_asked never passes. A host mapping on the
// choice becoming 'asked' sets kit_ca03_asked too, which starts the tail and done timers.
// Run with: node test/js/ca03-divert-sets-asked.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca03_helpdesk_reset');
const skip = error || false;

test('the choice becoming asked (divert path) sets kit_ca03_asked, once', { skip }, async () => {
    const sim = await makeSim(scenario);
    await sim.set('kit_ca03_out', true);
    assert.equal(sim.globals.kit_ca03_asked, false);
    await sim.set('kit_ca03_choice', 'asked');
    assert.equal(sim.globals.kit_ca03_asked, true);
});

test('not before the beat is out, and not when asked is already set', { skip }, async () => {
    const sim = await makeSim(scenario);
    await sim.set('kit_ca03_choice', 'asked');
    assert.equal(sim.globals.kit_ca03_asked, false, 'beat not out: nothing');
    const sim2 = await makeSim(scenario);
    await sim2.set('kit_ca03_out', true);
    await sim2.set('kit_ca03_asked', true);
    const before = sim2.fired.length;
    await sim2.set('kit_ca03_choice', 'asked');
    assert.equal(sim2.fired.length, before, 'asked already true: no mapping fires');
});

test('the asked setter sits after every original mapping; only the R1 slip-silent mapping follows it', { skip }, () => {
    const hits = npcsOf(scenario).filter((n) => (n.eventMappings || []).some((m) => m.eventPattern === 'global_variable_changed:kit_ca03_choice' && m.setGlobal?.kit_ca03_asked === true));
    assert.equal(hits.length, 1);
    const list = hits[0].eventMappings;
    const last = list[list.length - 2];
    assert.equal(list[list.length - 1].setGlobal?.kit_ca03_choice, 'silent', 'the R1 slip-silent mapping is appended after it');
    assert.equal(last.setGlobal?.kit_ca03_asked, true);
    assert.match(last.condition, /value === 'asked'/);
});
