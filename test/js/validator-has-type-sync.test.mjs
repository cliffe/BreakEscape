// F-049: person-chat syncs every declared has_<type> VAR from the NPC's itemsHeld, so the validator's "VAR read but
// never set" warning must not fire for a has_<type> whose type the NPC holds (the lodge's Gwen and has_key).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const erb = join(root, 'scenarios/eh_lodge/scenario.json.erb');
const skip = rubySync(['-v']).status !== 0;
const WARN = /VAR has_key is read but never set/;

function run(path) {
  const r = rubySync([join(root, 'scripts/validate_scenario.rb'), path, '--no-graph'], { encoding: 'utf8', cwd: root, maxBuffer: 64 << 20 });
  return `${r.stdout}\n${r.stderr}`;
}

test('F-049: has_key is synced for an NPC holding a key; it still warns when the NPC holds none', { skip, timeout: 240000 }, () => {
  const src = readFileSync(erb, 'utf8');
  assert.match(src, /"type": "key",\s*"id": "lodge_gwen_keys"/);
  assert.doesNotMatch(run(erb), WARN, 'Gwen holds a key');
  const tmp = join(mkdtempSync(join(tmpdir(), 'has-type-')), 'scenario.json.erb');
  writeFileSync(tmp, src.replace(/"type": "key",(\s*)"id": "lodge_gwen_keys"/, '"type": "lockpick",$1"id": "lodge_gwen_keys"'));
  assert.match(run(tmp), WARN, 'no key held: still a dead VAR');
});
