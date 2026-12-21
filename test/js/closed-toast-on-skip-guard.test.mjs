// Guard: every CA episode whose scenario can skip a task (skipTask in the erb, or a #skip_task ink tag)
// must set "closedToastOnSkip": true, or a skipped aim shows the trophy toast for work the learner never did.
// test_ca_step_aways is the CA showcase fixture, so it is held to the same rule. Other scenarios (m10, sis01,
// sis02, lab_social_engineering) keep the trophy toast and must NOT opt in, except those named in
// OPT_IN_ALLOWED: m02 opts in so paying the ransom closes the unused safe tasks with "Aim closed",
// not a trophy for a safe the player never opened (m02 S11 R1 M1, 19 Dec); m01 opts in so the launch,
// which skips the Deactivate the Launch task, closes the aim "Decide on the Launch" with "Objective Closed", not a trophy for an abort never done (m01 R4).
// Run with: node --test test/js/closed-toast-on-skip-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scenarios = join(root, 'scenarios');

function usesSkip(dir) {
  const erb = join(dir, 'scenario.json.erb');
  if (!existsSync(erb)) return false;
  if (/skipTask|skip_task|skipsOnComplete|solvedTask/.test(readFileSync(erb, 'utf8'))) return true;
  const ink = join(dir, 'ink');
  if (!existsSync(ink)) return false;
  return readdirSync(ink).filter((f) => f.endsWith('.ink'))
    .some((f) => /#\s*skip_task/.test(readFileSync(join(ink, f), 'utf8')));
}
function optedIn(dir) {
  return /"closedToastOnSkip"\s*:\s*true\s*,/.test(readFileSync(join(dir, 'scenario.json.erb'), 'utf8'));
}

const names = readdirSync(scenarios).filter((n) => existsSync(join(scenarios, n, 'scenario.json.erb')));
const mustOptIn = (n) => /^ca\d\d_/.test(n) || n === 'test_ca_step_aways';
const OPT_IN_ALLOWED = ['m02_ransomed_trust', 'm01_first_contact'];

test('every CA scenario that can skip a task opts in to closedToastOnSkip', () => {
  const bad = names.filter((n) => mustOptIn(n) && usesSkip(join(scenarios, n)) && !optedIn(join(scenarios, n)));
  assert.deepEqual(bad, [], `missing "closedToastOnSkip": true: ${bad.join(', ')}`);
});

test('the guard sees the known CA skip episodes', () => {
  const seen = names.filter((n) => /^ca\d\d_/.test(n) && usesSkip(join(scenarios, n)));
  for (const n of ['ca05_signin_pages', 'ca11_misdirected_data', 'ca14_social_media']) assert.ok(seen.includes(n), n);
});

test('non-CA scenarios do not opt in', () => {
  const bad = names.filter((n) => !mustOptIn(n) && !OPT_IN_ALLOWED.includes(n) && optedIn(join(scenarios, n)));
  assert.deepEqual(bad, []);
});

test('each allowed non-CA opt-in still opts in and can skip a task', () => {
  for (const n of OPT_IN_ALLOWED) {
    assert.ok(optedIn(join(scenarios, n)), `${n} no longer opts in: drop it from OPT_IN_ALLOWED`);
    assert.ok(usesSkip(join(scenarios, n)), `${n} has no skip path: drop it from OPT_IN_ALLOWED`);
  }
});
