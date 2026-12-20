// PQ slice 7e, validator side. (1) DL12: a quests case with accusation.finaleRoom closes at the rite (Go below), so
// the absence of a #verdict_close is not "no close route". (2) DL33: accusation.finaleGlobals keys count as
// server-written globals (a task may require one; a client route that sets one is an error).
// The clean fixture (test/js/fixtures/social_deduction/good) is copied and mutated, as in
// validator-task-server-global-keys.test.mjs. Run with: node test/js/validator-rite-close-finale-globals.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = 'test/js/fixtures/social_deduction';
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

// cases: [{ json, noClose }]; noClose strips every #verdict_close tag from the copied ink
function lintAll(cases) {
  const temps = cases.map(() => {
    const tmp = mkdtempSync(join(tmpdir(), 'ded-rite-'));
    const dir = join(tmp, FIX, 'good');
    mkdirSync(dirname(dir), { recursive: true });
    cpSync(join(root, FIX, 'good'), dir, { recursive: true });
    return [tmp, dir];
  });
  try {
    cases.forEach((c, i) => {
      if (!c.noClose) return;
      const inkDir = join(temps[i][1], 'ink');
      for (const f of readdirSync(inkDir).filter((n) => n.endsWith('.ink'))) {
        const p = join(inkDir, f);
        writeFileSync(p, readFileSync(p, 'utf8').replace(/#verdict_close/g, ''));
      }
    });
    const input = cases.map((c, i) => ({ json: c.json, root: temps[i][0], dir: temps[i][1] }));
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      out = JSON.parse($stdin.read).map { |c| ValidateSocial.check(c['json'], repo_root: c['root'], valid_item_types: nil, scenario_dir: c['dir']) }
      puts JSON.generate(out)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(input), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  } finally {
    temps.forEach(([tmp]) => rmSync(tmp, { recursive: true, force: true }));
  }
}

const base = () => JSON.parse(readFileSync(join(root, FIX, 'good/scenario.json'), 'utf8'));
const withQuests = (extra = {}) => {
  const j = base();
  const ded = j.social.deduction;
  ded.quests = { ded_b_okoro: { title: 'A favour' } };
  ded.accusation = { finaleRoom: 'b_office', ...extra };
  return j;
};
const only = (issues, code, text) => issues.filter((s) => s.includes(code) && s.includes(text));

test('DL12: the rite counts as the close route of a quests case with a finale room', { skip }, () => {
  const NONE = 'the case has no close route';
  const r = lintAll([
    { json: base(), noClose: true },
    { json: withQuests(), noClose: true },
    { json: withQuests({ finaleRoom: '' }), noClose: true },
    { json: withQuests(), noClose: false },
  ]);
  assert.equal(only(r[0], 'DL12', NONE).length, 1, 'no verdict_close and no quests: no close route');
  assert.deepEqual(only(r[1], 'DL12', NONE), [], 'quests plus accusation.finaleRoom: the rite closes the case');
  assert.equal(only(r[2], 'DL12', NONE).length, 1, 'a blank finaleRoom is not a rite');
  assert.deepEqual(only(r[3], 'DL12', NONE), [], 'an ordinary close route stays one');
});

test('DL33: accusation.finaleGlobals keys are server-written globals', { skip }, () => {
  const KEY = 'b_rite_opened';
  const withTask = (j, extra) => {
    j.objectives[0].tasks.push({ taskId: 'b_rite_task', title: 'Rite', type: 'manual', status: 'locked', optional: true, ...extra });
    return j;
  };
  const r = lintAll([
    { json: withTask(withQuests({ finaleGlobals: { [KEY]: true } }), { requireServerGlobal: KEY }) },
    { json: withTask(withQuests(), { requireServerGlobal: KEY }) },
    { json: (() => {
      const j = withQuests({ finaleGlobals: { [KEY]: true } });
      j.triggers[0].actions.push({ type: 'set_global', key: KEY, value: true });
      return j;
    })() },
  ]);
  assert.deepEqual(only(r[0], 'DL33', KEY), [], 'a task may require a finaleGlobals key');
  assert.equal(only(r[1], 'DL33', KEY).length, 1, 'the same key is not a server global without finaleGlobals');
  assert.equal(only(r[2], 'DL33', `global '${KEY}' is written by the server`).length, 1, 'a client set_global of a finaleGlobals key is an error');
});
