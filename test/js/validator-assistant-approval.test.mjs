// ca13: the assistant approval card, outcomeGlobals and closeGuard, as the validator and the schema
// see them (scripts/validate_social/awareness.rb assistant_approval_checks / assistant_guard_checks,
// reached through exercises.rb, and scripts/scenario-schema.json definitions.socialAssistant*).
// The clean case is the assistant_guard exercise in scenarios/test_exercise_station; each failing
// case mutates a copy of it.
// Run with: node --test test/js/validator-assistant-approval.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scenario = () => JSON.parse(readFileSync(join(root, 'scenarios/test_exercise_station/scenario.json.erb'), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function check(json) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    puts JSON.generate(ValidateSocial.check(json, repo_root: ${JSON.stringify(root)}))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
// The schema is checked by the full validator script; run it on a temp copy.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';
function schemaIssues(json) {
  const dir = mkdtempSync(join(tmpdir(), 'assist-approval-'));
  const file = join(dir, 'scenario.json');
  writeFileSync(file, JSON.stringify(json));
  const r = rubySync([join(root, 'scripts/validate_scenario.rb'), file, '--skip-ink', '--no-graph'],
    { encoding: 'utf8', env, cwd: root });
  return r.stdout + r.stderr;
}
const hits = (arr, re) => arr.filter((s) => re.test(s)).length;
const expectIn = (arr, re, n = 1) => assert.equal(hits(arr, re), n, `${re}: ${hits(arr, re)} hit(s)\n${arr.join('\n')}`);
const clone = (o) => JSON.parse(JSON.stringify(o));
const guard = (j) => j.social.exercises.find((e) => e.id === 'assistant_guard').config;
const mine = (issues) => issues.filter((m) => /assistant|outcomeGlobals|closeGuard|approval/i.test(m) && (m.startsWith('❌') || m.startsWith('⚠️')));

test('the S-shaped fixture config raises no lint error', { skip }, () => {
  assert.deepEqual(mine(check(scenario())), []);
});

test('the fixture config passes the schema', { skip }, () => {
  assert.doesNotMatch(schemaIssues(scenario()), /SOCIAL: schema/);
});

test('an unknown key under approval, closeGuard or outcomeGlobals is a schema error; so are a bad requires and mode', { skip }, () => {
  const cases = [
    (c) => { c.summarise.approval.bogus = 1; },
    (c) => { c.closeGuard.bogus = 1; },
    (c) => { c.outcomeGlobals.bogus = 'x'; },
    (c) => { c.closeGuard.requires = ['approval']; },
    (c) => { c.closeGuard.mode = 'later'; }
  ];
  for (const mutate of cases) {
    const j = scenario();
    mutate(guard(j));
    const out = schemaIssues(j);
    assert.match(out, /SOCIAL: schema/, `expected a schema error:\n${out.slice(-600)}`);
  }
});

test('lint errors: no right choice, empty action, undeclared or non-string outcome global, guard without a draft', { skip }, () => {
  let j = scenario();
  const ap = () => guard(j).summarise.approval;
  ap().choices.reject.right = false;
  expectIn(check(j), /no choice with right: true/);
  j = scenario();
  ap().action = '';
  expectIn(check(j), /\.action is empty/);
  j = scenario();
  delete j.globalVariables.ex_assist_draft;
  expectIn(check(j), /outcomeGlobals\.draft 'ex_assist_draft' is not declared/);
  j = scenario();
  j.globalVariables.ex_assist_approval = false;
  expectIn(check(j), /outcomeGlobals\.approval 'ex_assist_approval' must be declared with a string default/);
  j = scenario();
  delete guard(j).draft;
  expectIn(check(j), /closeGuard needs a draft block/);
  j = scenario();
  delete guard(j).draft.feedback.missed;
  expectIn(check(j), /closeGuard needs a draft block/);
  j = scenario();
  guard(j).closeGuard.notice = '';
  expectIn(check(j), /closeGuard\.notice is empty/);
});

test('a byChoice approval without a flat one warns', { skip }, () => {
  const j = scenario();
  const c = guard(j);
  c.summarise.byChoice = { some_template: { approval: clone(c.summarise.approval) } };
  delete c.summarise.approval;
  expectIn(check(j), /^⚠️.*approval on a byChoice entry but none on the flat summarise/);
});
