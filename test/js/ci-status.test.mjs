// tools/ci-status.sh against a stub gh: main green/red, first red commit,
// failing files, and PRs marked new vs already red on main.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, chmodSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools', 'ci-status.sh');

// fixtures: { mainRuns, prs, branchRuns: {branch: runs}, jobs: {id: jobs}, logs: {id: text} }
function stub(fx) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'ci-status-test-')));
  const data = join(d, 'fx.json');
  writeFileSync(data, JSON.stringify(fx));
  const gh = join(d, 'gh');
  writeFileSync(gh, `#!/usr/bin/env node
const fx = require(${JSON.stringify(data)});
const a = process.argv.slice(2);
const arg = (k) => a[a.indexOf(k) + 1];
const out = (v) => process.stdout.write(typeof v === 'string' ? v : JSON.stringify(v));
if (a[0] === 'run' && a[1] === 'list') {
  const b = arg('--branch');
  out(b === 'main' ? fx.mainRuns : (fx.branchRuns[b] || []));
} else if (a[0] === 'run' && a[1] === 'view') {
  const id = a[2];
  if (a.includes('--log-failed')) out(fx.logs[id] || '');
  else if (arg('--json') === 'url') out({ url: 'https://example/runs/' + id });
  else out({ jobs: fx.jobs[id] || [] });
} else if (a[0] === 'pr' && a[1] === 'list') {
  out(fx.prs);
} else { process.stderr.write('unexpected gh ' + a.join(' ')); process.exit(1); }
`);
  chmodSync(gh, 0o755);
  return gh;
}

// The script needs jq; hosts without it (some bot VMs) skip the jq-backed cases.
const noJq = spawnSync('jq', ['--version']).status !== 0 ? 'jq not installed' : false;

const run = (gh, args = []) =>
  spawnSync('bash', [script, ...args], { encoding: 'utf8', env: { ...process.env, CI_STATUS_GH: gh } });

const r = (id, conclusion, sha, at = '2026-12-19T10:00:00Z') =>
  ({ databaseId: id, status: 'completed', conclusion, headSha: sha.padEnd(40, '0'), createdAt: at });

test('green main and green PRs: exit 0, --quiet prints nothing', { skip: noJq }, () => {
  const gh = stub({ mainRuns: [r(3, 'success', 'aaa')], prs: [], branchRuns: {}, jobs: {}, logs: {} });
  const res = run(gh, ['--quiet']);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stdout, '');
  assert.match(run(gh).stdout, /main: green at aaa/);
});

test('red main: first red commit, run count, failing job and files', { skip: noJq }, () => {
  const gh = stub({
    mainRuns: [
      { databaseId: 9, status: 'in_progress', conclusion: '', headSha: 'f'.repeat(40), createdAt: 'x' },
      r(8, 'failure', 'ccc'), r(7, 'failure', 'bbb', 'T-first'), r(6, 'success', 'aaa'),
    ],
    prs: [], branchRuns: {},
    jobs: { 8: [{ name: 'node-tests', conclusion: 'failure' }, { name: 'lint', conclusion: 'success' }] },
    logs: { 8: 'x\t=== FAILED: post-land.test.mjs\nx\tFAIL  post-land.test.mjs (exit 1)\n' },
  });
  const res = run(gh);
  assert.equal(res.status, 1);
  assert.match(res.stdout, /main: RED \(failure\) at ccc.*red for 2 run\(s\) since first red bbb\S* T-first/);
  assert.match(res.stdout, /failing: node-tests \| post-land\.test\.mjs$/m);
  assert.match(res.stdout, /run: https:\/\/example\/runs\/8/);
});

test('PRs: skips green, marks failures new vs already red on main, notes drafts', { skip: noJq }, () => {
  const gh = stub({
    mainRuns: [r(8, 'failure', 'ccc')],
    prs: [
      { number: 1, headRefName: 'b1', isDraft: false, title: 't' },
      { number: 2, headRefName: 'b2', isDraft: true, title: 't' },
      { number: 3, headRefName: 'b3', isDraft: false, title: 't' },
    ],
    branchRuns: { b1: [r(11, 'failure', 'p1')], b2: [r(12, 'failure', 'p2')], b3: [r(13, 'success', 'p3')] },
    jobs: { 8: [{ name: 'node-tests', conclusion: 'failure' }],
      11: [{ name: 'node-tests', conclusion: 'failure' }], 12: [{ name: 'test', conclusion: 'failure' }] },
    logs: { 8: '=== FAILED: a.test.mjs\n', 11: '=== FAILED: a.test.mjs\n', 12: '=== FAILED: b.test.mjs\n' },
  });
  const out = run(gh).stdout;
  assert.match(out, /^#1 p1\S*: failure \(also red on main\): node-tests \| a\.test\.mjs$/m);
  assert.match(out, /^#2 draft p2\S*: failure \(NEW vs main\): test \| b\.test\.mjs$/m);
  assert.doesNotMatch(out, /^#3/m);
});

test('bad argument exits 2', () => {
  const gh = stub({ mainRuns: [], prs: [], branchRuns: {}, jobs: {}, logs: {} });
  assert.equal(run(gh, ['--nope']).status, 2);
});
