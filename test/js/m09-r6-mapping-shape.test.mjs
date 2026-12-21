// m09 R6 (code review R1 m2): the shape of the mappings the R6 fixes added or changed, read from the rendered scenario.
//  - M1a: send_the_notice unlocks on beta_uplink_cut or beta_wiped (appended after the retired slot), and from the hub row as a fallback;
//  - the retired m18 pointer keeps its slot with a condition nothing can meet;
//  - m4: tomb_beta_guide_offered is set only behind its gates, and the hub's Tomb Beta guide row reads it;
//  - B1: the exit debounce reads cage_reentered, and the helper mappings come after every earlier HaX mapping.
// Run with: node test/js/m09-r6-mapping-shape.test.mjs

import { readFileSync } from 'node:fs';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const mission = join(root, 'scenarios/m09_digital_archaeology');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
  join(mission, 'scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() }));
const npcs = [];
const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n.npcType && n.eventMappings) npcs.push(n); Object.values(n).forEach(walk); } };
walk(scenario);
const hax = npcs.find(n => n.id === 'agent_0x99');
const maps = hax.eventMappings;
const evalCond = (cond, data, globalVars) => new Function('data', 'globalVars', 'value', `return (${cond});`)(data, globalVars, data?.value);
const hubInk = readFileSync(join(mission, 'ink/m09_phone_agent0x99.ink'), 'utf8');

test('M1a: send_the_notice unlocks on the uplink cut and on the wipe, each once', () => {
  for (const ev of ['beta_uplink_cut', 'beta_wiped']) {
    const hits = maps.filter(m => m.eventPattern === `global_variable_changed:${ev}` && m.unlockTask === 'send_the_notice');
    assert.equal(hits.length, 1, ev);
    assert.equal(hits[0].onceOnly, true);
    assert.equal(evalCond(hits[0].condition, { value: true }, {}), true);
    assert.equal(evalCond(hits[0].condition, { value: false }, {}), false);
  }
});

test('M1a: the two unlocks sit after the retired slot, and the task is a locked optional one', () => {
  const retired = maps.findIndex(m => String(m.condition || '').includes('retired_2026_12_21'));
  const cut = maps.findIndex(m => m.eventPattern === 'global_variable_changed:beta_uplink_cut' && m.unlockTask === 'send_the_notice');
  const wiped = maps.findIndex(m => m.eventPattern === 'global_variable_changed:beta_wiped' && m.unlockTask === 'send_the_notice');
  assert.ok(retired >= 0 && cut > retired && wiped > cut, `retired ${retired}, cut ${cut}, wiped ${wiped}`);
  const task = JSON.stringify(scenario).match(/\{[^{}]*"taskId":\s*"send_the_notice"[^{}]*\}/)[0];
  const t = JSON.parse(task);
  assert.equal(t.status, 'locked');
  assert.equal(t.optional, true);
});

test('M1a: the hub row His notice unlocks the task as a fallback, and no old #unlock_task tag sits in the Tesseract knots', () => {
  const row = hubInk.indexOf('[His notice.]');
  assert.ok(row > 0);
  const after = hubInk.slice(row, row + 600);
  assert.ok(after.includes('#unlock_task:send_the_notice'), 'the row carries the unlock tag');
  const tess = hubInk.slice(hubInk.indexOf('=== tesseract_call ==='), hubInk.indexOf('=== support_hub ==='));
  assert.ok(!tess.includes('unlock_task:send_the_notice'));
});

test('the retired m18 pointer keeps its slot and can never fire', () => {
  const m = maps.find(x => String(x.condition || '').includes('retired_2026_12_21'));
  assert.ok(m, 'slot kept');
  assert.equal(m.eventPattern, 'global_variable_changed:deck_choice_made');
  assert.equal(evalCond(m.condition, { value: true }, {}), false);
  assert.equal(evalCond(m.condition, {}, {}), false);
});

test('m4: tomb_beta_guide_offered is set behind its gates and the hub row reads it', () => {
  const setters = maps.filter(m => (m.setGlobal || {}).tomb_beta_guide_offered === true || JSON.stringify(m).includes('"tomb_beta_guide_offered":true'));
  assert.ok(setters.length >= 3, `setters ${setters.length}`);
  const salvage = setters.find(m => m.eventPattern === 'room_entered:salvage_cage');
  assert.equal(salvage.condition, '!globalVars.tomb_beta_guide_offered', 'the salvage-cage nudge says its offer once');
  const keypad = setters.find(m => m.eventPattern === 'global_variable_changed:salvage_keypad_seen');
  const flag = setters.find(m => m.eventPattern === 'global_variable_changed:flag1_read_heard');
  assert.equal(evalCond(keypad.condition, { value: true }, { flag1_read_heard: false }), false, 'keypad first: waits for the coded line');
  assert.equal(evalCond(keypad.condition, { value: true }, { flag1_read_heard: true }), true);
  assert.equal(evalCond(flag.condition, { value: true }, { salvage_keypad_seen: false }), false, 'coded line first: waits for the keypad');
  assert.equal(evalCond(flag.condition, { value: true }, { salvage_keypad_seen: true }), true);
  assert.ok(hubInk.includes('tomb_beta_guide_offered and not tomb_beta_guide_hint_given] [Tomb Beta') || hubInk.includes('{tomb_beta_guide_offered and not tomb_beta_guide_hint_given} [Tomb Beta'));
});

test('B1: the exit debounce reads cage_reentered, and the re-entry helpers are appended after it', () => {
  const deb = maps.findIndex(m => m.eventPattern === 'room_exited' && m.delayMs === 1500 && m.setGlobal?.legacy_clock_run === true);
  assert.ok(deb >= 0);
  assert.ok(maps[deb].condition.includes('!globalVars.cage_reentered'));
  assert.ok(!maps[deb].condition.includes('in_cage'));
  const helpers = maps.map((m, i) => [m, i]).filter(([m]) => m.eventPattern === 'room_entered:restricted_cage' && ('cage_reentered' in (m.setGlobal || {}) || 'cage_visited' in (m.setGlobal || {})));
  assert.equal(helpers.length, 3);
  for (const [, i] of helpers) assert.ok(i > deb);
  const [set, mark, clear] = helpers.map(([m]) => m);
  assert.equal(set.setGlobal.cage_reentered, true);
  assert.equal(mark.setGlobal.cage_visited, true);
  assert.equal(clear.setGlobal.cage_reentered, false);
  assert.ok(clear.delayMs > maps[deb].delayMs, 'the window outlasts the debounce');
  for (const g of ['cage_reentered', 'cage_visited']) assert.equal(scenario.globalVariables[g], false);
});
