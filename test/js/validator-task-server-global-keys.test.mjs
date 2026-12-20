// Cult penalty plan E-A1, validator side: the server-written-global check (DL33) extends to a task's
// requireServerGlobal and refuseWhenServerGlobal (each must name a global a server list writes: the case's own
// globals and the set_global actions in its stakes lists and onClose), and every skipsOnComplete id must be a task
// in the scenario. The clean fixture (test/js/fixtures/social_deduction/good) is mutated one task at a time.
// Run with: bin/test-js test/js/validator-task-server-global-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = 'test/js/fixtures/social_deduction';
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lintAll(jsons) {
  const temps = jsons.map(() => {
    const tmp = mkdtempSync(join(tmpdir(), 'ded-keys-'));
    const dir = join(tmp, FIX, 'good');
    mkdirSync(dirname(dir), { recursive: true });
    cpSync(join(root, FIX, 'good'), dir, { recursive: true });
    return [tmp, dir];
  });
  try {
    const input = jsons.map((json, i) => ({ json, root: temps[i][0], dir: temps[i][1] }));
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
const withTask = (extra) => {
  const j = base();
  j.objectives[0].tasks.push({ taskId: 'b_lost', title: 'Lost', type: 'manual', status: 'locked', optional: true, ...extra });
  return j;
};
const GATED = 'b_insider_named'; // a stakes set_global in the fixture: server-written
const dl33 = (issues) => issues.filter((s) => s.includes('DL33'));

test('requireServerGlobal and refuseWhenServerGlobal: a global a server list writes is clean; others are DL33 errors', { skip }, () => {
  const r = lintAll([
    base(),
    // b_insider_named is a stakes set_global: a server list writes it
    withTask({ requireServerGlobal: 'b_insider_named' }),
    withTask({ refuseWhenServerGlobal: 'deduction_closed' }),
    withTask({ requireServerGlobal: 'b_not_written_by_a_server' }),
    withTask({ refuseWhenServerGlobal: 'b_briefed' }),
    withTask({ requireServerGlobal: 7 }),
  ]);
  assert.deepEqual(r[0], [], 'the clean fixture is clean');
  assert.deepEqual(dl33(r[1]), []);
  assert.deepEqual(dl33(r[2]), []);
  assert.equal(dl33(r[3]).length, 1);
  assert.match(dl33(r[3])[0], /task 'b_lost' requireServerGlobal 'b_not_written_by_a_server' is not a global a server list writes/);
  assert.match(dl33(r[4]).join('\n'), /task 'b_lost' refuseWhenServerGlobal 'b_briefed' is not a global a server list writes/);
  assert.equal(dl33(r[5]).length, 1);
});

test('skipsOnComplete: every id must be a task in the scenario, and not the task itself', { skip }, () => {
  const r = lintAll([
    withTask({ requireServerGlobal: GATED, skipsOnComplete: ['b_case_solved', 'b_case_closed'] }),
    withTask({ requireServerGlobal: GATED, skipsOnComplete: ['b_case_solved', 'b_nope'] }),
    withTask({ requireServerGlobal: GATED, skipsOnComplete: ['b_lost'] }),
    withTask({ requireServerGlobal: GATED, skipsOnComplete: 'b_case_solved' }),
    withTask({ skipsOnComplete: ['b_case_solved'] }),
  ]);
  assert.deepEqual(dl33(r[0]), []);
  assert.match(dl33(r[1]).join('\n'), /skipsOnComplete names 'b_nope', which is not a task in the scenario/);
  assert.equal(dl33(r[1]).length, 1);
  assert.match(dl33(r[2]).join('\n'), /skipsOnComplete names itself/);
  assert.match(dl33(r[3]).join('\n'), /skipsOnComplete must be a list of task ids/);
  assert.match(dl33(r[4]).join('\n'), /has skipsOnComplete but no requireServerGlobal/);
});

test('a scenario with none of the keys raises no DL33 from them', { skip }, () => {
  const [issues] = lintAll([base()]);
  assert.deepEqual(dl33(issues), []);
});

// A scenario with no social.deduction still has the task keys checked (the check used to run only under a case).
// The server-owned set is gathered as the engine does: creditOnPass.<route>.setGlobal, top-level doom, lure outcomes.
test('task keys are checked in a scenario with no social.deduction, with the engine shapes', { skip }, () => {
  const noCase = (extra, more = {}) => ({
    scenario_brief: 'x',
    startRoom: 'r',
    rooms: { r: { doors: [{ gate: { creditOnPass: {
      viaPass: { setGlobal: { gate_passed: true }, completeTask: 'credited' },
      viaCredential: { setGlobal: { gate_cred: true } },
    } } }] } },
    doom: { thresholds: [{ id: 'high', at: 5, actions: [{ type: 'set_global', key: 'rite_fed', value: true }] }] },
    social: { phishTargets: [{ id: 'lure1', serverJudge: true, outcome: { setGlobal: { lure_landed: true } } }] },
    objectives: [{ aimId: 'a', title: 'A', tasks: [
      { taskId: 'credited', title: 'C', type: 'manual', status: 'active' },
      { taskId: 't1', title: 'T1', type: 'manual', status: 'active', ...extra },
    ] }],
    ...more,
  });
  const ok = ['gate_passed', 'gate_cred', 'doom_level', 'doom_threshold_high', 'rite_fed', 'lure_landed', 'se_captures'];
  const r = lintAll([
    noCase({}),
    noCase({ requireServerGlobal: 'never_written' }),
    ...ok.map((g) => noCase({ requireServerGlobal: g })),
    noCase({ refuseWhenServerGlobal: 'doom_level' }),
    noCase({ skipsOnComplete: ['nope'], requireServerGlobal: 'gate_passed' }),
    noCase({ skipsOnComplete: ['credited'], requireServerGlobal: 'gate_passed' }),
    noCase({ skipsOnComplete: ['credited'] }),
  ]);
  assert.deepEqual(dl33(r[0]), []);
  assert.match(dl33(r[1]).join('\n'), /task 't1' requireServerGlobal 'never_written' is not a global the engine marks server-owned/);
  ok.forEach((g, i) => assert.deepEqual(dl33(r[2 + i]), [], g));
  const n = 2 + ok.length;
  assert.deepEqual(dl33(r[n]), []);
  assert.match(dl33(r[n + 1]).join('\n'), /skipsOnComplete names 'nope'/);
  assert.match(dl33(r[n + 2]).join('\n'), /names 'credited', a task a door's creditOnPass completes/);
  assert.match(dl33(r[n + 3]).join('\n'), /has skipsOnComplete but no requireServerGlobal/);
});
