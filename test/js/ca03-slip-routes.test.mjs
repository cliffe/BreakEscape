// ca03_helpdesk_reset slip scene (A3 wiring): explicit step-away beat, slip strings, Anjali's visit knot,
// the slip-only bark, the clean-only ask bark and tail timer, and the shared ink routes.
// Run with: node test/js/ca03-slip-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderScenario, makeSim, npcsOf, holds } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const { scenario, error } = renderScenario('ca03_helpdesk_reset');
const skip = error || false;
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const inkJson = readFileSync(join(here, '../../scenarios/_office_kit/ink/anjali_rao_ambient.json'), 'utf8').replace(/^﻿/, '');

const SLIP_BARK = 'Over here. A colleague\'s account was broken into overnight.';
const anjali = () => npcsOf(scenario).find((n) => n.id === 'kit_anjali_rao');
const episode = () => (scenario.socialEpisodes || scenario.episodes || []).find?.((e) => e.id === 'ca03_helpdesk_reset' || e.stepAways) ?? scenario.episode;
const walk = (vars, knot) => {
    const st = new Story(inkJson);
    for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
    if (knot) st.ChoosePathString(knot); // a bark's targetKnot
    const lines = [];
    while (st.canContinue) lines.push(st.Continue().trim());
    return { st, lines, choices: st.currentChoices.map((c) => c.text) };
};
const slipVars = { kit_ca03_there: true, kit_ca03_out: true, kit_ca03_choice: '', kit_ca03_done: false, kit_key_caught: false, kit_defend_done: true, kit_ep: 'ca03' };

test('the beat is explicit with every slip field, and the legacy flag is gone from the shell', { skip }, () => {
    const raw = JSON.stringify(scenario);
    assert.ok(!/"stepAway":\s*true/.test(raw), 'no legacy stepAway: true');
    const beats = JSON.parse(raw.match(/"stepAways":\s*(\[[^\]]*\])/)[1]);
    assert.deepEqual(beats, [{ id: 'found_stick', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_defend_done',
        doneGlobal: 'kit_ca03_done', slipGlobal: 'kit_key_caught', pickedKey: 'stepAwayPicked', strings: 'stepAway', facilitated: true, resumeOnDone: true }]);
});

test('slip strings are word for word', { skip }, () => {
    const raw = JSON.stringify(scenario);
    for (const s of ['Trouble at the spare desk',
        'Someone at the spare desk is dealing with the fallout from overnight. Go across and see before you finish at the kiosk.',
        'Visit the spare desk', 'Saving your result. The next step opens in a moment.']) assert.ok(raw.includes(s), s);
    assert.ok(raw.includes('"stepAwaySlipHeading"') && raw.includes('"stepAwaySaving"'));
});

test('slip bark: last on Anjali, slip-gated, opens ca03_visit, 4 s, reload copy guarded by called', { skip }, () => {
    const list = anjali().eventMappings;
    const slip = list.filter((m) => m.bark === SLIP_BARK);
    assert.equal(slip.length, 2, 'live bark and game_loaded copy');
    assert.ok(slip.every((m) => m.targetKnot === 'ca03_visit' && m.delayMs === 4000));
    assert.ok(slip.every((m) => /kit_key_caught !== true/.test(m.condition)));
    const reload = slip.find((m) => m.eventPattern === 'game_loaded');
    assert.match(reload.condition, /kit_ca03_called !== true/);
    assert.match(reload.condition, /!globalVars\.kit_ca03_done/);
    // the original mappings keep their index: the slip bark and its copy come after them
    assert.ok(list.indexOf(slip[0]) > list.findIndex((m) => m.eventPattern === 'conversation_closed:kit_anjali_rao'));
});

test('clean ask bark and its reload copy need the key caught; slip bark needs it missed', { skip }, () => {
    const asks = anjali().eventMappings.filter((m) => m.targetKnot === 'ca03_ask');
    assert.ok(asks.length >= 2);
    for (const m of asks) assert.match(m.condition, /kit_key_caught === true/);
    const live = { kit_ca03_out: true, kit_quiet: true, kit_ca03_choice: '', kit_ca03_there: true, kit_ca03_done: false };
    const slipLive = anjali().eventMappings.find((m) => m.bark === SLIP_BARK && m.eventPattern.startsWith('global_variable_changed'));
    assert.equal(holds(slipLive.condition, { data: { value: true }, globals: { ...live, kit_key_caught: false } }), true);
    assert.equal(holds(slipLive.condition, { data: { value: true }, globals: { ...live, kit_key_caught: true } }), false);
    const cleanLive = asks.find((m) => m.eventPattern.startsWith('global_variable_changed'));
    assert.equal(holds(cleanLive.condition, { data: { value: true }, globals: { ...live, kit_key_caught: false } }), false);
    assert.equal(holds(cleanLive.condition, { data: { value: true }, globals: { ...live, kit_key_caught: true } }), true);
});

test('t_tail is clean-only, so it cannot cut a slip scene; no slip tail exists', { skip }, () => {
    const tails = (scenario.timers || []).filter((t) => /t_tail/.test(t.id));
    assert.equal(tails.length, 1, 'no t_tail_slip');
    assert.match(tails[0].condition, /kit_ca03_choice === ''/);
    assert.match(tails[0].condition, /kit_key_caught === true/);
});

test('backstops leave at least 60 s after out on a slip', { skip }, () => {
    const done = (scenario.timers || []).filter((t) => /kit_ca03_t_done/.test(t.id));
    assert.ok(done.length >= 1);
    const out = done.filter((t) => t.startOnGlobal === 'kit_ca03_out');
    const total = (t) => (t.delayMs || 0) + (t.idleForMs || 0);
    // the early done is raised from asked (arrival), not from out; the out-based ones are 125 s and 300 s
    for (const t of out) assert.ok(t.delayMs >= 60000 || t.startOnGlobal !== 'kit_ca03_out' || total(t) >= 60000, t.id);
    assert.ok(done.some((t) => t.startOnGlobal === 'kit_ca03_asked'), 'main done counts from asked');
});

test('slip run: bark order is arrival bark then slip bark; the clean ask bark never plays', { skip }, async () => {
    const sim = await makeSim(scenario, { delays: true });
    sim.globals.kit_quiet = true;
    sim.globals.kit_key_caught = false;
    await sim.set('kit_ca03_out', true);
    await sim.set('kit_ca03_there', true);
    await sim.tick();
    const fired = sim.fired.map((id) => { const [, i] = id.split('#'); return anjali().eventMappings[Number(i)]; }).filter(Boolean);
    assert.ok(!fired.some((m) => m.targetKnot === 'ca03_ask'), 'no clean ask bark on a slip');
    assert.ok(fired.some((m) => m.bark === SLIP_BARK && m.eventPattern.startsWith('global_variable_changed')), 'slip bark fired');
});

test('clean run: the ask bark plays and the slip bark does not', { skip }, async () => {
    const sim = await makeSim(scenario, { delays: true });
    sim.globals.kit_quiet = true;
    sim.globals.kit_key_caught = true;
    await sim.set('kit_ca03_out', true);
    await sim.set('kit_ca03_there', true);
    await sim.tick();
    const fired = sim.fired.map((id) => anjali().eventMappings[Number(id.split('#')[1])]).filter(Boolean);
    assert.ok(fired.some((m) => m.targetKnot === 'ca03_ask'));
    assert.ok(!fired.some((m) => m.bark === SLIP_BARK));
});

test('ink: slip visit plays three lines once, sets asked first, then the question', { skip }, () => {
    const { st, lines, choices } = walk(slipVars, 'ca03_visit');
    assert.equal(lines.filter((l) => l.startsWith('Anjali Rao:')).length >= 4, true);
    assert.match(lines[0], /far side of the world/);
    assert.match(lines[1], /read the claims and the mail/);
    assert.match(lines[2], /nobody warned the rest of us/);
    assert.match(lines[3], /There's a caller saying he's from IT/);
    assert.equal(st.variablesState.kit_ca03_choice, 'asked');
    assert.ok(choices.some((c) => /Don't read it out/.test(c)) && choices.length === 4);
});

test('ink: a mid-scene "silent" does not stop the practice; picking an answer records it', { skip }, () => {
    const { st, choices } = walk(slipVars, 'ca03_visit');
    const stop = choices.findIndex((c) => /Don't read it out/.test(c));
    st.ChooseChoiceIndex(stop);
    while (st.canContinue) st.Continue();
    assert.equal(st.variablesState.kit_ca03_choice, 'stop');
});

test('ink: a stale slip-bark click after done does not replay the scene or set asked', { skip }, () => {
    const { st, lines } = walk({ ...slipVars, kit_ca03_done: true, kit_ca03_choice: 'read' }, 'ca03_visit');
    assert.ok(!lines.some((l) => /far side of the world/.test(l)));
    assert.equal(st.variablesState.kit_ca03_choice, 'read');
});

test('ink: a clean visit goes straight to the question with no visit lines', { skip }, () => {
    const { lines, st } = walk({ ...slipVars, kit_key_caught: true }, 'ca03_visit');
    assert.ok(!lines.some((l) => /far side of the world/.test(l)));
    assert.match(lines[0], /There's a caller saying he's from IT/);
    assert.equal(st.variablesState.kit_ca03_choice, 'asked');
});

test('ink: start with the pending question goes through the visit knot, and a reopen after X replays it', { skip }, () => {
    const first = walk(slipVars, 'start');
    assert.match(first.lines[0], /far side of the world/);
    // X-close leaves the choice empty (mapping conversation_closed_anjali_rao_sets_ca03_choice); reopening replays.
    const again = walk(slipVars, 'start');
    assert.deepEqual(again.lines, first.lines);
});

test('X-close mapping resets asked to empty and never writes silent', { skip }, async () => {
    const closes = anjali().eventMappings.filter((m) => m.eventPattern === 'conversation_closed:kit_anjali_rao');
    assert.ok(closes.length >= 1);
    assert.ok(closes.every((m) => !JSON.stringify(m.setGlobal || {}).includes('silent')));
    assert.ok(closes.some((m) => m.setGlobal?.kit_ca03_choice === ''));
});

test('slipped player who never talks to Anjali: done is set and the choice stays empty', { skip }, async () => {
    const sim = await makeSim(scenario);
    sim.globals.kit_quiet = true;
    sim.globals.kit_key_caught = false;
    await sim.set('kit_ca03_out', true);
    await sim.set('kit_ca03_done', true);
    assert.equal(sim.globals.kit_ca03_choice, '');
});
