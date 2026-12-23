// validate_scenario.rb check_warranty_checklists: the checklist's opt-in row fields (verdictVar,
// feedback) fail silently when mistyped, so the validator reports them. Inline fixture.
// Run with: bin/test-js test/js/validator-warranty-checklist.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function check(warranties, extra = {}, top = {}) {
  const scenario = {
    globalVariables: { a_verdict: '', b_verdict: '', talked: false },
    rooms: { hall: { objects: [{ type: 'bag1', contents: [
      { type: 'warranty_checklist', id: 'wc', minigameData: { warranties, ...extra } }
    ] }] } },
    ...top
  };
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    puts JSON.generate(check_warranty_checklists(JSON.parse(STDIN.read)))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('rows without the fields, and well-formed rows, pass', { skip }, () => {
  assert.deepEqual(check([{ id: 'w1' }, { id: 'w2' }]), []);
  assert.deepEqual(check([
    { id: 'w1', verdictVar: 'a_verdict', feedback: { compliant: 'c', arguable: 'a', breached: 'b' } },
    { id: 'w2', verdictVar: 'b_verdict' }
  ]), []);
});

test('undeclared and shared verdictVar, and an unknown feedback key, are errors', { skip }, () => {
  const issues = check([
    { id: 'w1', verdictVar: 'a_verdict' },
    { id: 'w2', verdictVar: 'a_verdict' },
    { id: 'w3', verdictVar: 'a_verdit' },
    { id: 'w4', verdictVar: 'b_verdict', feedback: { breach: 'x' } }
  ]);
  assert.equal(issues.length, 3, issues.join('\n'));
  assert.ok(issues.every((s) => s.includes('ERROR')), issues.join('\n'));
  assert.match(issues[0], /\(w2\).*also used by row 0/);
  assert.match(issues[1], /\(w3\).*"a_verdit" is not declared/);
  assert.match(issues[2], /\(w4\).*unknown key 'breach'/);
});

test('feedback without verdictVar is a warning', { skip }, () => {
  const issues = check([{ id: 'w1', feedback: { breached: 'x' } }]);
  assert.equal(issues.length, 1, issues.join('\n'));
  assert.match(issues[0], /WARNING.*lost on a reload/);
});

const rows = [{ id: 'w1', verdictVar: 'a_verdict', feedback: { breached: 'x' } }];
const gate = { feedbackGateVar: 'talked' };
const setter = { eventMappings: [{ setGlobal: { talked: true } }] };

test('a declared gate that something sets passes (mapping or action)', { skip }, () => {
  assert.deepEqual(check(rows, gate, setter), []);
  assert.deepEqual(check(rows, gate, { actions: [{ type: 'set_global', key: 'talked', value: true }] }), []);
});

test('a gate set from an ink tag or assignment passes', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'wcc-ink-'));
  for (const [i, line] of ['#set_global:talked:true', '~ talked = true'].entries()) {
    writeFileSync(join(dir, `n${i}.ink`), `=== start\n${line}\n-> END\n`);
    const story = { storyPath: relative(root, join(dir, `n${i}.json`)) };
    assert.deepEqual(check(rows, gate, { story }), [], line);
  }
});

test('undeclared gate is an error', { skip }, () => {
  const issues = check(rows, { feedbackGateVar: 'talkd' }, setter);
  assert.equal(issues.length, 1, issues.join('\n'));
  assert.match(issues[0], /ERROR.*"talkd" is not declared/);
});

test('a gate nothing sets, or with no feedback to hold, is a warning', { skip }, () => {
  const unset = check(rows, gate);
  assert.equal(unset.length, 1, unset.join('\n'));
  assert.match(unset[0], /WARNING.*never set/);
  const empty = check([{ id: 'w1' }], gate, setter);
  assert.equal(empty.length, 1, empty.join('\n'));
  assert.match(empty[0], /WARNING.*no row has feedback/);
});

test('the two new keys are declared in the checklist schema', () => {
  const { optional } = JSON.parse(readFileSync(join(root, 'scripts/minigame-data-schemas.json'), 'utf8')).checklist;
  for (const k of ['feedbackGateVar', 'feedbackPendingText']) assert.ok(optional.includes(k), `${k} is declared`);
});
