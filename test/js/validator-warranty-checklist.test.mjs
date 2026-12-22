// validate_scenario.rb check_warranty_checklists: the checklist's opt-in row fields (verdictVar,
// feedback) fail silently when mistyped, so the validator reports them. Inline fixture.
// Run with: bin/test-js test/js/validator-warranty-checklist.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function check(warranties) {
  const scenario = {
    globalVariables: { a_verdict: '', b_verdict: '' },
    rooms: { hall: { objects: [{ type: 'bag1', contents: [
      { type: 'warranty_checklist', id: 'wc', minigameData: { warranties } }
    ] }] } }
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
