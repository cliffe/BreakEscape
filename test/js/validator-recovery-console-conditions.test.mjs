// scripts/validate_scenario.rb check_recovery_console_conditions: the condition strings a
// backup_recovery console reads through global-condition.js (headerLines, variants,
// confirmBlockedWhen) and the setsGlobal keys. Inline fixtures only.
// Run with: node --test test/js/validator-recovery-console-conditions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
if (skip) console.error(`validator-recovery-console-conditions: skipped, ${skip}`);

const ruby = (expr, input) => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    input = JSON.parse(STDIN.read)
    puts JSON.generate(${expr})`;
  const r = rubySync(['-e', script], { input: JSON.stringify(input), encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

const scenario = (md, globals = { a: false, b: false, seen: false }) => ({
  globalVariables: globals,
  rooms: { r: { objects: [{ type: 'backup_recovery', id: 'con', minigameData: md }] } }
});
const console_ = (over = {}) => ({
  headerLines: [{ text: 'x', condition: 'globalVars.a || globalVars.b' }],
  confirmBlockedWhen: { condition: 'globalVars.a && !globalVars.b', message: 'm' },
  backupRecoverySources: [{ id: 's', variants: [{ condition: 'globalVars.a', setsGlobal: { seen: true } }] }],
  ...over
});

test('well-formed conditions, with || and declared globals, raise nothing', { skip }, () => {
  assert.deepEqual(ruby('check_recovery_console_conditions(input)', scenario(console_())), []);
  assert.deepEqual(ruby('check_or_in_global_conditions(input)', scenario(console_())), [], '|| is not flagged');
});

test('a malformed block condition is an error (confirm would never be held)', { skip }, () => {
  const out = ruby('check_recovery_console_conditions(input)', scenario(console_({
    confirmBlockedWhen: { condition: 'ward_busy', message: 'm' } })));
  assert.equal(out.length, 1);
  assert.match(out[0], /ERROR.*confirmBlockedWhen.*cannot read/);
});

test('malformed header and variant conditions are warnings; parentheses too', { skip }, () => {
  const md = console_({
    headerLines: [{ text: 'x', condition: 'globalVars.a &&' }],
    backupRecoverySources: [{ id: 's', variants: [{ condition: '(globalVars.a)' }] }] });
  const out = ruby('check_recovery_console_conditions(input)', scenario(md));
  assert.equal(out.length, 2);
  out.forEach((o) => assert.match(o, /WARNING/));
});

test('undeclared globals in conditions and setsGlobal keys are warned', { skip }, () => {
  const md = console_({
    headerLines: [{ text: 'x', condition: 'globalVars.nope' }],
    backupRecoverySources: [{ id: 's', variants: [{ condition: 'globalVars.a', setsGlobal: { ghost: true } }] }] });
  const out = ruby('check_recovery_console_conditions(input)', scenario(md));
  assert.equal(out.length, 2);
  assert.ok(out.some((o) => /globalVars\.nope.*not in globalVariables/.test(o)));
  assert.ok(out.some((o) => /setsGlobal writes 'ghost'/.test(o)));
});

test('a console with none of the new keys raises nothing', { skip }, () => {
  assert.deepEqual(ruby('check_recovery_console_conditions(input)', scenario({ backupRecoverySources: [{ id: 's' }] })), []);
});
