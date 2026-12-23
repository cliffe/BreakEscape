// m09 texts that landed after they stopped being true (PX m09, owner's yes 23 Dec). A timed text is checked against its
// skipIfGlobal when it is delivered, so each one names the global that makes it stale:
//  - the notice reminder: notice_settled, set when the notice is sent or held and when the player asks to be brought in;
//  - the cabinet hint: stamp_print_lifted, which comes true before the cabinet opens.
// Run with: node test/js/m09-late-texts.test.mjs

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
  join(mission, 'scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 }));
const npcs = [];
const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n.npcType && n.eventMappings) npcs.push(n); Object.values(n).forEach(walk); } };
walk(scenario);
const maps = npcs.find(n => n.id === 'agent_0x99').eventMappings;
const ink = readFileSync(join(mission, 'ink/m09_phone_agent0x99.ink'), 'utf8');
const saying = (re) => maps.filter(m => re.test(m.sendTimedMessage?.message ?? ''));

test('every notice reminder is dropped once the notice is settled', () => {
  const rows = saying(/^His notice is in our thread too/);
  assert.equal(rows.length, 3);
  for (const r of rows) {
    assert.equal(r.sendTimedMessage.skipIfGlobal, 'notice_settled');
    assert.equal(r.sendTimedMessage.delay, 26000);
  }
  assert.equal(scenario.globalVariables.notice_settled, false);
});

test('sending, holding and asking to be brought in each settle it', () => {
  const after = (choice) => ink.split(choice)[1].split(/\n\+ /)[0];
  const ask = ink.split('=== notice_ask ===')[1].split('\n=== ')[0];
  assert.match(ask.split('+ [Send it.]')[1].split('+ [Hold')[0], /#set_global:notice_settled:true/);
  assert.match(ask.split('+ [Hold it for now.]')[1], /#set_global:notice_settled:true/);
  assert.match(after('#set_global:start_debrief:true'), /#set_global:notice_settled:true/);
});

test('the cabinet hint is dropped once the print is lifted', () => {
  const rows = saying(/^That cabinet takes a print/);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sendTimedMessage.skipIfGlobal, 'stamp_print_lifted');
  assert.equal(rows[0].sendTimedMessage.delay, 8000);
});
