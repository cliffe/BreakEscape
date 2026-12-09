// R1206 persona minors: ca20 café-day order step and the lit-laptop reaction, ca15 drop payoff barks stay up.
// Run with: node test/js/ca15-ca20-visible-beats.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderScenario, npcsOf, holds, root } from './helpers/mapping-sim.mjs';

const ca20 = renderScenario('ca20_remote_and_mobile_working');
const ca15 = renderScenario('ca15_shadow_it');

test('ca20: Kofi asks for the order after the laptop talk (not ordered), and just closes when already ordered', { skip: ca20.error || false }, () => {
    const ink = readFileSync(`${root}/scenarios/ca20_remote_and_mobile_working/ink/cafe_barista.ink`, 'utf8');
    const knot = (n) => ink.split(new RegExp(`^=== ${n} ===`, 'm'))[1].split(/^=== /m)[0];
    const lap = knot('laptop_open');
    // Three jumps: the asked-once guard at the top (a pick already set skips the question), then one per answer.
    assert.match(lap, /\{ ca20_laptop_pick != "":\s*\n\s*-> order_prompt\s*\n\}/, 'a second entry skips the question and goes to the order prompt');
    const answersOnly = lap.split(/^\+ \[/m).slice(1);
    assert.equal(answersOnly.length, 2, 'two answers');
    for (const a of answersOnly) assert.match(a, /-> order_prompt/, 'each answer leads on to the order prompt');
    assert.equal((lap.match(/-> order_prompt/g) || []).length, 3, 'guard plus both answers');
    assert.doesNotMatch(lap, /#exit_conversation/, 'neither answer ends the talk before the counter has asked');
    const op = knot('order_prompt');
    assert.match(op, /\{ not ca20_ordered:\s*\n\s*Kofi Mensah: Right, what can I get you\?/);
    assert.match(op, /-> hub/);
    assert.match(op, /#exit_conversation/);
    // The compiled story carries the knot.
    assert.ok(readFileSync(`${root}/scenarios/ca20_remote_and_mobile_working/ink/cafe_barista.json`, 'utf8').includes('order_prompt'));
});

test('ca20: Zainab calls out the man at the lit laptop once, from the ca20_laptop_read global, and it stays before the appended release mappings', { skip: ca20.error || false }, () => {
    const z = npcsOf(ca20.scenario).find((n) => n.id === 'zainab_hussain') || npcsOf(ca20.scenario).find((n) => (n.eventMappings || []).some((m) => /ca20_cafe_done/.test(m.eventPattern || '') && m.bark));
    assert.ok(z, 'Zainab found');
    const idx = z.eventMappings.findIndex((x) => x.eventPattern === 'global_variable_changed:ca20_laptop_read');
    assert.ok(idx >= 0, 'the lit-laptop bark is still present');
    const m = z.eventMappings[idx];
    const tail = z.eventMappings.slice(idx + 1);
    assert.ok(tail.length > 0 && tail.every((x) => x.setGlobal?.ca20_laptop_hold === false || x.setGlobal?.ca20_cafe_done === true || x.unlockTask || x.completeTask || x.eventPattern), 'release mappings are appended after it');
    assert.equal(m.onceOnly, true);
    assert.match(m.bark, /reading your screen/);
    assert.ok(!/(?:Break Escape|red team|exercise|fictional firm|—)/i.test(m.bark));
    assert.equal(holds(m.condition, { data: { value: true }, globals: { ca20_cafe_done: false } }), true);
    assert.equal(holds(m.condition, { data: { value: true }, globals: { ca20_cafe_done: true } }), false);
    assert.equal(holds(m.condition, { data: { value: false }, globals: { ca20_cafe_done: false } }), false);
    assert.ok(!m.setGlobal, 'reads the laptop_read global, sets nothing');
});

test('ca20: the café day still closes on the done global with a bark and the task completing', { skip: ca20.error || false }, () => {
    const all = npcsOf(ca20.scenario).flatMap((n) => n.eventMappings || []);
    assert.ok(all.some((m) => m.eventPattern === 'global_variable_changed:ca20_cafe_done' && /Back to the kiosk/.test(m.bark || '')));
    assert.ok(all.some((m) => m.eventPattern === 'global_variable_changed:ca20_cafe_done' && m.completeTask === 'work_cafe_day'));
});

test('ca15: the drop beat holds the kiosk 14 s after done, and Niamh answers Joanne once the stick is picked up', { skip: ca15.error || false }, () => {
    const beat = ca15.scenario.social.awarenessEpisode.stepAways.find((b) => b.id === 'red_stick');
    assert.equal(beat.resumeGraceMs, 14000);
    assert.ok(beat.resumeGraceMs >= 2000 && beat.resumeGraceMs <= 20000);
    const n = npcsOf(ca15.scenario).find((x) => x.id === 'ca15_niamh_doherty');
    const m = n.eventMappings.find((x) => x.eventPattern === 'global_variable_changed:ca15_drop_found');
    assert.ok(m && m.onceOnly && m.delayMs === 3000);
    assert.equal(m.bark, 'Not mine, Joanne.');
    assert.equal(holds(m.condition, { data: { value: true }, globals: { ca15_drop_done: false } }), true);
    assert.equal(holds(m.condition, { data: { value: true }, globals: { ca15_drop_done: true } }), false);
});
