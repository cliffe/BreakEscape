// m02 implementation review R3 fixes: Gary's radio beat on every handover route, flag-4 staging cache wording,
// Ghost as they/them, HaX reacting to Bernie's knock-out.
// Run with: node --test test/js/m02-impl-r3-fixes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const inkjs = (await import(join(root, 'public/break_escape/assets/vendor/ink.js'))).default;

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const npc = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0];
const words = s => s.trim().split(/\s+/).length;

function play(file, knot, globals = {}, { pick = null } = {}) {
    const s = new inkjs.Story(readFileSync(join(DIR, 'ink', file + '.json'), 'utf8').replace(/^﻿/, ''));
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(globals)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [], tags = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); tags.push(...s.currentTags); }
    return { lines, text: lines.join('\n'), tags, choices: s.currentChoices.map(c => c.text), s };
}


const inkSrc = f => readFileSync(join(DIR, 'ink', f), 'utf8');
function playPick(file, knot, globals, label) {
    const s = new inkjs.Story(readFileSync(join(DIR, 'ink', file + '.json'), 'utf8').replace(/^\uFEFF/, ''));
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(globals)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    const run = () => { while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); } };
    run();
    const idx = s.currentChoices.findIndex(c => c.text.includes(label));
    assert.ok(idx >= 0, `choice "${label}" offered`);
    s.ChooseChoiceIndex(idx);
    run();
    return { text: lines.join('\n'), choices: s.currentChoices.map(c => c.text), s };
}
const RADIO = /radio crackles/;

// ---- 1: Gary's radio on the handover routes into the_ask, and never after the cover is restored
test('Gary: keycard_reluctant plays the radio beat before the_ask offers anything', () => {
    const r = play('m02_npc_gary_whitlock', 'keycard_reluctant', {});
    assert.match(r.text, RADIO);
    assert.match(r.text, /That'll be you, then\./);
    assert.ok(r.text.indexOf('radio crackles') > r.text.indexOf("Doesn't mean I've warmed"), 'after the handover lines');
    assert.ok(r.choices.some(c => /Nothing yet/.test(c)));
});
test('Gary: keycard_conditional "Understood." reaches the_ask with the radio beat', () => {
    const r = playPick('m02_npc_gary_whitlock', 'keycard_conditional', {}, 'Understood.');
    assert.match(r.text, RADIO);
});
test('Gary: the beat plays once across the_ask, then gary_waiting "Something else first." -> hub', () => {
    const r = play('m02_npc_gary_whitlock', 'keycard_reluctant', {});
    assert.equal(r.s.variablesState.radio_burn_heard, true);
    const g = { gave_keycard: true, cover_burned: true, radio_burn_heard: true };
    const w = playPick('m02_npc_gary_whitlock', 'gary_waiting', g, 'Something else first.');
    assert.ok(!RADIO.test(w.text), 'not replayed through gary_waiting -> hub');
    const again = play('m02_npc_gary_whitlock', 'the_ask', g);
    assert.ok(!RADIO.test(again.text), 'not replayed on a replay of the_ask');
});
test('Gary: gary_waiting "Something else first." on a fresh handover still plays the beat once', () => {
    const w = playPick('m02_npc_gary_whitlock', 'gary_waiting', { gave_keycard: true, cover_burned: true }, 'Something else first.');
    assert.match(w.text, RADIO);
});
for (const knot of ['the_ask', 'hub', 'defensive_hub']) {
    test(`Gary (${knot}): no radio beat once the cover is restored`, () => {
        const r = play('m02_npc_gary_whitlock', knot, { gave_keycard: true, cover_burned: true, cover_restored: true });
        assert.ok(!RADIO.test(r.text));
    });
}
test('Gary: every copy of the beat gate carries "not cover_restored"', () => {
    const gates = inkSrc('m02_npc_gary_whitlock.ink').split('\n').filter(l => /^\{gave_keycard and not radio_burn_heard/.test(l));
    assert.equal(gates.length, 3);
    for (const g of gates) assert.match(g, /and not cover_restored:$/);
});

// ---- 2: flag-4 text
test('flag 4 text names the badge and no longer the key drive (R4 M1), at most 30 words', () => {
    const m = npc('agent_0x99').eventMappings.find(x => x.eventPattern === 'objective_task_completed:submit_ghost_log_flag' && x.sendTimedMessage);
    assert.ok(!/key cache/.test(m.sendTimedMessage.message));
    assert.doesNotMatch(m.sendTimedMessage.message, /key drive/);
    assert.match(m.sendTimedMessage.message, /Ghost's operational log names the badge/);
    assert.ok(words(m.sendTimedMessage.message) <= 30);
});

// ---- 3: Ghost is they/them in this branch's texts
test('Ghost takes they/them in HaX ink, the debrief and the scenario texts', () => {
    const bad = /\b(?:he|his|him|he's|himself)\b/i;
    const ink = inkSrc('m02_phone_agent0x99.ink').split('\n');
    // Found by text, not line number: slice 6 moved the crisis_nudge block into `{ghost_clinical_cut:` arms and shifted every later line.
    const knotText = (name) => { const i = ink.findIndex(l => l.trim() === `=== ${name} ===`); assert.ok(i >= 0, name); let j = i + 1; while (j < ink.length && !/^===/.test(ink[j])) j++; return ink.slice(i, j); };
    const choiceLine = ink.find(l => /\[Ghost says one of the Ward 3 pumps is theirs\. Where do I look\?\]/.test(l));
    assert.ok(choiceLine && !bad.test(choiceLine), 'the Ward 3 pump choice line');
    const nudge = knotText('crisis_nudge');
    assert.ok(nudge.some(l => /which pump is still on the network/.test(l)));
    for (const l of nudge) assert.ok(!bad.test(l), `crisis_nudge: ${l}`);
    const advice = knotText('general_advice');
    const bed2 = advice.slice(0, advice.findIndex(l => /->\s*support_hub/.test(l)) + 1);
    assert.ok(bed2.some(l => /Ward 3 first\. Ghost/.test(l)));
    for (const l of bed2) assert.ok(!bad.test(l), `general_advice bed2 arm: ${l}`);
    const deb = inkSrc('m02_closing_debrief.ink').split('\n').filter(l => /Ghost turned Bed 2's noradrenaline/.test(l));
    assert.ok(deb.length >= 6);
    for (const l of deb) assert.ok(!bad.test(l), l);
    const texts = JSON.stringify(SC);
    for (const t of ['cut before he used it', "pump he's on", 'which pump he changed', 'He keeps a way in']) assert.ok(!texts.includes(t), t);
    const line320 = inkSrc('m02_phone_agent0x99.ink');
    assert.ok(!/friendly face/.test(line320));
    // R4 m8: the "somebody on the staff is helping them" recap is cut (told at the booking warning).
    assert.ok(!/somebody on the staff is helping them/.test(line320));
    assert.match(line320, /That call needed someone who knew you were here, knew your booking was informal, and knew the procedures\./);
});

// ---- 5: Bernie knock-out, last on HaX's list
test('HaX reacts to Bernie being knocked out with the IT route, appended last', () => {
    const ms = npc('agent_0x99').eventMappings;
    // the M2 Kim twin (coherence R2), the M1 device pointer and the two Bay B twins (slice 3) were appended after it, then slice 5's kit and port 17 texts
    const m = ms.find(x => x.eventPattern === 'global_variable_changed:receptionist_ko' && x.sendTimedMessage && /IT is off the handover room/.test(x.sendTimedMessage.message));
    assert.ok(m, 'the Bernie text exists');
    assert.equal(ms.indexOf(m), 111, 'index-pinned: the server keys mappings by index; later slices and part B appended after it');
    assert.equal(m.eventPattern, 'global_variable_changed:receptionist_ko');
    assert.equal(m.condition, 'value === true');
    assert.equal(m.onceOnly, true);
    assert.match(m.sendTimedMessage.message, /IT is off the handover room, through Ward 3\./);
    assert.ok(words(m.sendTimedMessage.message) <= 30);
    assert.ok(!m.setGlobal);
});
