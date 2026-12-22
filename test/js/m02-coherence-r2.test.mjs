// m02 story-coherence review round 2 fixes: M2 routing gate, M4 console line, trimmed repeats, plain HaX burn lines.
// Run with: node --test test/js/m02-coherence-r2.test.mjs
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
const RAW = JSON.stringify(SC);
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const npc = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0];
const ink = f => readFileSync(join(DIR, 'ink', f), 'utf8');
function play(file, knot, globals = {}) {
    const s = new inkjs.Story(ink(file + '.json').replace(/^﻿/, ''));
    s.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(globals)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); }
    return { text: lines.join('\n'), choices: s.currentChoices.map(c => c.text) };
}

test('M2: Kim only offers "my route is Gary" while the player has no keycard', () => {
    const without = play('m02_npc_sarah_kim', 'access_because', { keycard_held: false });
    assert.match(without.text, /That's Gary's card, not mine\./);
    assert.ok(without.choices.some(c => /So my route is Gary/.test(c)));
    const held = play('m02_npc_sarah_kim', 'access_because', { keycard_held: true });
    assert.doesNotMatch(held.text, /That's Gary's card/);
    assert.match(held.text, /You've got Gary's card already\?/);
    assert.ok(!held.choices.some(c => /route is Gary/.test(c)));
    assert.ok(held.choices.some(c => /what have you actually got/.test(c)), 'the other choice remains');
});

test('M2: HaX "Gary\'s next" is gated on the keycard; the twin sets dr_kim_met for the keycard holder', () => {
    const ms = npc('agent_0x99').eventMappings.filter(m => m.eventPattern === 'objective_task_completed:meet_dr_kim');
    assert.equal(ms.length, 2);
    const [msg, twin] = ms;
    assert.equal(msg.condition, '!globalVars.keycard_held');
    assert.deepEqual(msg.setGlobal, { dr_kim_met: true });
    assert.match(msg.sendTimedMessage.message, /Gary's next/);
    assert.equal(twin.condition, 'globalVars.keycard_held === true');
    assert.deepEqual(twin.setGlobal, { dr_kim_met: true });
    assert.ok(!twin.sendTimedMessage);
    const all = npc('agent_0x99').eventMappings;
    // mappings are append-only, so the twin keeps its index (112) however many are appended after it (slices 3 and 5 did)
    assert.equal(all.indexOf(twin), 112, 'the twin is appended just before the M1 device pointer');
    assert.equal(all[all.indexOf(twin) + 1].eventPattern, 'global_variable_changed:flag_proftpd_submitted', 'the M1 device pointer follows the twin');
    assert.equal(all.indexOf(msg), 29, 'the message mapping keeps its index');
});

test('M4: the recovery console shows Bed 2 on the save path', () => {
    const c = findAll(SC.rooms, n => n.minigameData && n.minigameData.headerLines && /RECOVERY CONSOLE/.test(n.minigameData.consoleTitle || ''))[0].minigameData;
    const line = c.headerLines.find(l => /BED 2: pump reset, patient stable/.test(l.text));
    assert.ok(line, 'save-path header line');
    assert.equal(line.condition, 'globalVars.bed2_crisis_over && !globalVars.bed2_back');
    // the saves set bed2_crisis_over without bed2_back, the arrest-and-return path sets both
    assert.equal(c.headerLines.length, 4);
});

test('trims: the forty-seven and the budget figures are not told in every room', () => {
    assert.doesNotMatch(ink('m02_npc_ward_nurse.ink'), /Forty-seven/);
    assert.doesNotMatch(ink('m02_npc_receptionist.ink'), /Forty-seven/);
    assert.doesNotMatch(ink('m02_npc_sarah_kim.ink'), /forty-seven lives/);
    assert.doesNotMatch(RAW, /Backup Generator: ACTIVE\\nFuel runs out: 14:47\\n\\nCritical Systems on Backup:\\n- 47/);
    assert.doesNotMatch(RAW, /£85K|£3\.2M -- /);
});

test('ECMO: only Bed 2 is on ECMO; Bed 3 heparin and chart agree', () => {
    assert.doesNotMatch(RAW, /heparin: stops the ECMO circuit/);
    assert.match(RAW, /Bed 3: pump dock 10\.20\.3\.47 \(heparin: thins the blood, stops clots\)/);
    const chart = RAW.match(/A\. Rahman[^"]*Bed 3[^"]*/g);
    assert.ok(chart.length >= 1);
    for (const c of chart) assert.doesNotMatch(c, /ECMO/);
});

test('HaX burn lines are plain, Ernesto answers the question, the debrief agrees with itself', () => {
    const hax = ink('m02_phone_agent0x99.ink');
    assert.doesNotMatch(hax, /which lever to pull|Work out what, and you will have worked out who|benefit of the doubt/);
    // S1-m1: the repeated opener was dropped (index 30's text already says it).
    assert.doesNotMatch(hax, /That call came from inside the building\./);
    assert.match(hax, /Get a member of staff to vouch for you, or a real hospital lanyard\./);
    assert.doesNotMatch(ink('m02_npc_ernesto_bautista.ink'), /Best seat in the house/);
    const deb = ink('m02_closing_debrief.ink');
    assert.doesNotMatch(deb, /No trace, no leads\./);
    assert.doesNotMatch(deb, /no leads to Ghost/);
    assert.match(deb, /Ghost is gone\. Nothing we hold leads back to them\./);
    assert.match(deb, /\[That's all I wanted to ask\.\]/);
    assert.doesNotMatch(ink('m02_npc_sarah_kim.ink'), /difference stops mattering/);
});
