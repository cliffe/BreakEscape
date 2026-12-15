// m09 S0 wiring: the beta wipe globals are declared, exported and in the ink VARs, and every timer
// names only declared globals (the validator does not check startOnGlobal / cancelOnGlobal / setGlobal).
// Run with: node test/js/m09-s0-wiring.test.mjs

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
const G = scenario.globalVariables;
const BETA = ['beta_wipe_started', 'beta_uplink_cut', 'beta_wiped'];

test('the three beta globals are declared false', () => {
  for (const n of BETA) assert.equal(G[n], false, n);
});

test('only beta_wiped is exported, by bare name', () => {
  assert.ok(scenario.exportGlobals.includes('beta_wiped'));
  assert.ok(!scenario.exportGlobals.includes('beta_wipe_started'));
  assert.ok(!scenario.exportGlobals.includes('beta_uplink_cut'));
  assert.ok(!scenario.exportGlobals.some(n => n.startsWith('m09_')));
});

test('timers is an array and every timer names declared globals', () => {
  assert.ok(Array.isArray(scenario.timers));
  scenario.timers.forEach((t, i) => {
    for (const k of ['startOnGlobal', 'cancelOnGlobal']) {
      if (t[k] !== undefined) assert.ok(t[k] in G, `timers[${i}].${k} "${t[k]}" is not a declared global`);
    }
    for (const k of Object.keys(t.setGlobal || {})) assert.ok(k in G, `timers[${i}].setGlobal "${k}" is not declared`);
    assert.ok(typeof t.id === 'string' && t.id, `timers[${i}] has an id`);
  });
});

test('ink VARs: HX declares all three, CD declares uplink_cut and wiped', () => {
  const hx = readFileSync(join(mission, 'ink/m09_phone_agent0x99.ink'), 'utf8');
  const cd = readFileSync(join(mission, 'ink/m09_closing_debrief.ink'), 'utf8');
  for (const n of BETA) assert.match(hx, new RegExp(`^VAR ${n} = false$`, 'm'), `HX ${n}`);
  for (const n of BETA.slice(1)) assert.match(cd, new RegExp(`^VAR ${n} = false$`, 'm'), `CD ${n}`);
});

test('CONTRACT.md lists all three', () => {
  const c = readFileSync(join(mission, 'CONTRACT.md'), 'utf8');
  for (const n of BETA) assert.ok(c.includes('`' + n + '`'), n);
});
