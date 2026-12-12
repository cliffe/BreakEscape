// DL50 (personal quests slice 1): the dealer's rule checks run by the validator on a scenario with
// social.deduction.roleSets. test_pq_deal must enumerate its deals with zero failures; a broken rule set must error.
// Run with: bin/test-js test/js/validator-social-deduction-pq-deal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function validate(mutate) {
  const tmp = mkdtempSync(join(tmpdir(), 'pq-deal-'));
  const dir = join(tmp, 'scenarios', 'test_pq_deal');
  cpSync(join(root, 'scenarios', 'test_pq_deal'), dir, { recursive: true });
  const file = join(dir, 'scenario.json.erb');
  if (mutate) {
    const s = JSON.parse(readFileSync(file, 'utf8'));
    mutate(s);
    writeFileSync(file, JSON.stringify(s, null, 2));
  }
  const r = spawnSync('bundle', ['exec', 'ruby', join(root, 'scripts/validate_scenario.rb'), file], { cwd: root, env, encoding: 'utf8' });
  return (r.stdout || '') + (r.stderr || '');
}

test('test_pq_deal: DL50 counts the deals and reports no failure', { skip }, () => {
  const out = validate();
  assert.match(out, /DL50: 360 deals counted \(360 for 1\.\.1; per-member checks cover every deal\), 0 failure\(s\), 3 fixture\(s\) checked/);
  assert.doesNotMatch(out, /DL50.*ERROR|ERROR.*DL50/);
});

test('a range beyond maxRangeProven is an error', { skip }, () => {
  const out = validate((s) => { s.social.deduction.cultists = { min: 1, max: 2 }; });
  assert.match(out, /DL50/);
  assert.match(out, /ERROR[^\n]*DL50|DL50[^\n]*ERROR/);
});

test('a broken rule set (one route to a required lock) is an error', { skip }, () => {
  const out = validate((s) => { s.social.deduction.roleSets.requiredLocks.pq_vestry_cabinet = ['pq_brass_key']; });
  assert.match(out, /R12/);
});

test('a clue count is refused for a roleSets scenario', { skip }, () => {
  const out = validate((s) => { s.social.deduction.clues.w_mark.count = 1; });
  assert.match(out, /DL50[^\n]*count|count[^\n]*DL50/);
});
