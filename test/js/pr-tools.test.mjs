// tools/pr-verdicts.sh, tools/pr-sweep.sh and tools/closes-tally.sh against a
// stub gh and throwaway git repos: verdicts and landing notices per stream,
// the quiet sweep's ACTION file, and the per-mission Closes: tally.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync, realpathSync, utimesSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

for (const [k, v] of Object.entries({
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t',
  GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t',
})) process.env[k] ??= v;

const tools = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools');
const tmp = (p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} -> ${r.status}\n${r.stdout}\n${r.stderr}`);
  return r.stdout.trim();
}
const git = (cwd, ...a) => sh('git', ['-C', cwd, ...a]);

// fx: { all, open, merged, issues, feed, view: {n: pr} }
function stubGh(fx) {
  const d = tmp('pr-tools-gh-');
  const data = join(d, 'fx.json');
  writeFileSync(data, JSON.stringify(fx));
  const gh = join(d, 'gh');
  writeFileSync(gh, `#!/usr/bin/env node
const fx = require(${JSON.stringify(data)});
const a = process.argv.slice(2);
require('fs').appendFileSync(${JSON.stringify(join(d, 'args'))}, a.join(' ') + '\\n');
const arg = (k) => a[a.indexOf(k) + 1];
const out = (v) => process.stdout.write(JSON.stringify(v));
if (a[0] === 'pr' && a[1] === 'list') {
  let prs = fx[arg('--state')] || [];
  if (fx.likeGitHub) { // newest first unless asked otherwise, cut at --limit
    const byUpdate = a.includes('--search') && arg('--search').includes('sort:updated-desc');
    const key = (p) => (byUpdate ? Date.parse(p.updatedAt) : p.number);
    prs = [...prs].sort((x, y) => key(y) - key(x)).slice(0, Number(arg('--limit')));
  }
  out(prs);
}
else if (a[0] === 'pr' && a[1] === 'view') { const p = (fx.view || {})[a[2]]; if (!p) process.exit(1); out(p); }
else if (a[0] === 'issue' && a[1] === 'list') out(fx.issues || []);
else if (a[0] === 'api') out(fx.feed || []);
else { process.stderr.write('unexpected gh ' + a.join(' ')); process.exit(1); }
`);
  chmodSync(gh, 0o755);
  return { gh, args: () => readFileSync(join(d, 'args'), 'utf8') };
}

// A main checkout with a bare origin: main, a landed branch and an open one.
function repo() {
  const T = tmp('pr-tools-repo-');
  const origin = join(T, 'origin.git');
  const root = join(T, 'root');
  sh('git', ['init', '-q', '--bare', origin]);
  sh('git', ['init', '-q', root]);
  git(root, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  writeFileSync(join(root, 'a.txt'), 'a\n');
  git(root, 'add', 'a.txt');
  git(root, 'commit', '-q', '-m', 'base');
  const base = git(root, 'rev-parse', 'HEAD');
  git(root, 'checkout', '-q', '-b', 'feat-landed');
  writeFileSync(join(root, 'b.txt'), 'b\n');
  git(root, 'add', 'b.txt');
  git(root, 'commit', '-q', '-m', 'landed work');
  git(root, 'checkout', '-q', '-b', 'feat-open', 'main');
  writeFileSync(join(root, 'c.txt'), 'c\n');
  git(root, 'add', 'c.txt');
  git(root, 'commit', '-q', '-m', 'open work');
  git(root, 'checkout', '-q', 'main');
  git(root, 'merge', '-q', '--no-ff', '-m', 'Train B1: merge #410 feat', 'feat-landed');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'Squashed fix (#412)');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'Unrelated commit');
  git(root, 'remote', 'add', 'origin', origin);
  git(root, 'push', '-q', 'origin', 'main', 'feat-landed', 'feat-open');
  git(root, 'fetch', '-q', 'origin');
  const dir = join(root, 'tmp', 'handover', 'ac0');
  mkdirSync(dir, { recursive: true });
  return { root, origin, dir, base };
}

const run = (script, args, { gh, root, cwd = root, env = {} }) => spawnSync('bash', [join(tools, script), ...args], {
  cwd, encoding: 'utf8', timeout: 60000,
  env: { ...process.env, PR_GH: gh, PR_TOOLS_ROOT: root, GIT_CEILING_DIRECTORIES: dirname(root), ...env },
});

const ago = (min) => new Date(Date.now() - min * 60000).toISOString().replace(/\.\d+Z$/, 'Z');
const pr = (number, o = {}) => ({
  number, state: 'OPEN', title: `PR ${number}`, labels: [], body: '', comments: [], mergedAt: null,
  createdAt: ago(180), updatedAt: ago(1), isDraft: false, headRefOid: `${number}`.padEnd(40, 'a'), headRefName: `b${number}`,
  author: { login: 'cliffe' }, files: [], statusCheckRollup: [], ...o,
});
const lbl = (...names) => names.map((name) => ({ name }));

// ---------- pr-verdicts.sh ----------

test('pr-verdicts: shell syntax of all three scripts', () => {
  for (const s of ['pr-verdicts.sh', 'pr-sweep.sh', 'closes-tally.sh']) sh('bash', ['-n', join(tools, s)]);
});

test('pr-verdicts all: prints a new verdict once, then "no new verdicts"', () => {
  const { root } = repo();
  const { gh } = stubGh({
    all: [
      pr(1, { body: 'Stream: MI1', labels: lbl('bot:red'), comments: [{ body: 'bot-verdict: RED at abc\nmore' }] }),
      pr(2, { body: 'Stream: PX' }),
    ],
  });
  const r1 = run('pr-verdicts.sh', ['all'], { gh, root });
  assert.equal(r1.status, 0, r1.stderr);
  assert.match(r1.stdout, /#1\s+MI1\s+OPEN\s+\[bot:red\]/);
  assert.match(r1.stdout, /bot-verdict: RED at abc/);
  assert.doesNotMatch(r1.stdout, /#2 /);
  const r2 = run('pr-verdicts.sh', ['all'], { gh, root });
  assert.equal(r2.stdout.trim(), 'no new verdicts');
});

test('pr-verdicts: a verdict on an old PR still shows after 120 newer ones', () => {
  const { root } = repo();
  const { gh } = stubGh({
    likeGitHub: true,
    all: [
      pr(1, { state: 'MERGED', body: 'Stream: MI1', updatedAt: ago(1), comments: [{ body: 'bot-verdict: GREEN B1 abc' }] }),
      ...Array.from({ length: 120 }, (_, i) => pr(100 + i, { body: 'Stream: PX', updatedAt: ago(60 + i) })),
    ],
  });
  const r = run('pr-verdicts.sh', ['MI1'], { gh, root });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /#1\s+MI1\s+MERGED/);
});

test('pr-verdicts stream: landing notices from the feed name the asking PR, once', () => {
  const { root } = repo();
  const { gh, args } = stubGh({
    all: [
      pr(410, { state: 'MERGED', body: 'Stream: MI1\nNotify: PX, PI1', mergedAt: ago(30) }),
      pr(411, { state: 'MERGED', body: 'Stream: EH1', mergedAt: ago(30) }),
    ],
    issues: [{ number: 77, title: 'Merge bot landings feed' }],
    feed: [
      { author_association: 'NONE', body: `bot-landed: B9 sha=${'e'.repeat(40)} prs=411 notify=PI1 engine= tier=full at=x` },
      { author_association: 'OWNER', body: `bot-landed: B195 sha=${'d'.repeat(40)} prs=410,411 notify=PX,PI1 engine=410 tier=full at=x\nPlain words.` },
      { author_association: 'OWNER', body: 'A human comment' },
    ],
  });
  const r1 = run('pr-verdicts.sh', ['pi1'], { gh, root });
  assert.equal(r1.status, 0, r1.stderr);
  assert.match(r1.stdout, /#410\s+landed in B195 dddddddddd engine\s+PR 410\n\s+you were notified \(Notify: PX, PI1\)/);
  assert.doesNotMatch(r1.stdout, /#411/);
  assert.match(args(), /api repos\/cliffe\/BreakEscape\/issues\/77\/comments\?since=/);
  assert.equal(run('pr-verdicts.sh', ['pi1'], { gh, root }).stdout.trim(), 'no new verdicts');
  // a stream not named hears nothing; the feed issue number was cached
  assert.equal(run('pr-verdicts.sh', ['MI2'], { gh, root }).stdout.trim(), 'no new verdicts');
  assert.equal(readFileSync(join(root, 'tmp/handover/ac0/landings-feed.issue'), 'utf8').trim(), '77');
});

test('pr-verdicts stream: without a feed, merged PRs with a Notify line are the fallback', () => {
  const { root } = repo();
  const { gh } = stubGh({
    all: [
      pr(500, { state: 'MERGED', body: 'Stream: MI1\nNotify: pi1', mergedAt: ago(5), title: 'Engine fix' }),
      pr(501, { body: 'Stream: MI1\nNotify: PI1' }),
    ],
    issues: [],
  });
  const r = run('pr-verdicts.sh', ['PI1'], { gh, root });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /#500\s+landed \S+\s+Engine fix\n\s+you were notified \(Notify: pi1\)/);
  assert.doesNotMatch(r.stdout, /#501/);
  assert.equal(run('pr-verdicts.sh', ['PI1'], { gh, root }).stdout.trim(), 'no new verdicts');
});

test('pr-verdicts: refuses a stream id with odd characters', () => {
  const { root } = repo();
  const { gh } = stubGh({ all: [] });
  assert.equal(run('pr-verdicts.sh', ['../x'], { gh, root }).status, 2);
});

// ---------- pr-sweep.sh ----------

function sweepFixture() {
  const r = repo();
  const fresh = join(r.dir, 'pr-verdicts.state.ON');
  writeFileSync(fresh, 'N#8\tB1\n');
  const stale = join(r.dir, 'pr-verdicts.state.SLEEPY');
  writeFileSync(stale, '');
  const old = new Date(Date.now() - 3 * 3600 * 1000);
  utimesSync(stale, old, old);
  const engine = [{ path: 'public/break_escape/js/systems/x.js' }];
  const fx = {
    all: [],
    open: [
      pr(1, { body: 'Stream: ON', labels: lbl('bot:red') }),                       // online: no item
      pr(2, { body: 'Stream: OFF', labels: lbl('bot:conflict') }),                  // no state file
      pr(3, { body: 'no stream here' }),
      pr(4, { author: { login: 'app/dependabot' }, headRefName: 'dependabot/npm/x' }),
      pr(5, { body: 'Stream: ON', labels: lbl('needs-owner'), files: [{ path: 'scenarios/m01/mission.json' }] }),
      pr(6, { body: 'Stream: ON', labels: lbl('needs-owner'), files: [{ path: 'db/migrate/1_x.rb' }] }),
      pr(7, { body: 'Stream: sleepy', statusCheckRollup: [{ name: 'node-tests', conclusion: 'FAILURE' }] }),
      pr(11, { body: 'Stream: ON', headRefName: 'feat-open' }),
    ],
    merged: [
      pr(8, { state: 'MERGED', mergedAt: ago(120), headRefName: 'feat-landed', body: 'Stream: X\nNotify: ON, SLEEPY', files: engine }),
      pr(9, { state: 'MERGED', mergedAt: ago(10), body: 'Notify: SLEEPY', files: engine }),
      pr(10, { state: 'MERGED', mergedAt: ago(120), body: 'Notify: SLEEPY', files: [{ path: 'docs/x.md' }] }),
    ],
  };
  return { ...r, fx };
}

test('pr-sweep --quiet: new items go to stdout and sweep.ACTION once; landed branch deleted', () => {
  const f = sweepFixture();
  const { gh } = stubGh(f.fx);
  const r1 = run('pr-sweep.sh', ['--quiet'], { gh, root: f.root });
  assert.equal(r1.status, 0, r1.stderr);
  const lines = r1.stdout.trim().split('\n');
  assert.match(lines[0], /^sweep: new items in .*sweep\.ACTION$/);
  const items = lines.slice(1).join('\n');
  assert.match(items, /#2 bot:conflict; stream OFF looks offline/);
  assert.match(items, /#3 has no Stream: line/);
  assert.match(items, /#5 needs-owner may be clearable: check the lines in scenarios\/m01\/mission\.json/);
  assert.match(items, /#7 CI failed \(node-tests\); stream sleepy looks offline/);
  assert.match(items, /#8 engine landing: Notify stream SLEEPY has not seen it/);
  for (const n of [1, 4, 6, 9, 10, 11]) assert.doesNotMatch(items, new RegExp(`#${n} `));
  assert.doesNotMatch(items, /Notify stream ON/);
  assert.equal(lines.length, 6);
  const action = readFileSync(join(f.dir, 'sweep.ACTION'), 'utf8');
  assert.match(action, /^## sweep \d{4}-\d\d-\d\d \d\d:\d\d\n- #2 /);
  assert.ok(existsSync(join(f.dir, 'sweep.last.out')));
  assert.match(readFileSync(join(f.dir, 'HANDOVER_2026-11-27.md'), 'utf8'), /PR sweep \d\d:\d\d \(sweep\.sh\): main \w{10}; new verdicts .*deleted: #8 feat-landed/);
  const heads = git(f.root, 'ls-remote', '--heads', 'origin');
  assert.doesNotMatch(heads, /feat-landed/);
  assert.match(heads, /feat-open/);

  // second run: same items, already reported: silent, ACTION unchanged
  const r2 = run('pr-sweep.sh', ['--quiet'], { gh, root: f.root });
  assert.equal(r2.status, 0, r2.stderr);
  assert.equal(r2.stdout, '');
  assert.equal(readFileSync(join(f.dir, 'sweep.ACTION'), 'utf8'), action);
});

test('pr-sweep --quiet: nothing to judge means no output and no ACTION file', () => {
  const f = sweepFixture();
  const { gh } = stubGh({ all: [], open: [pr(1, { body: 'Stream: ON' })], merged: [] });
  const r = run('pr-sweep.sh', ['--quiet'], { gh, root: f.root });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '');
  assert.equal(existsSync(join(f.dir, 'sweep.ACTION')), false);
  assert.match(readFileSync(join(f.dir, 'HANDOVER_2026-11-27.md'), 'utf8'), /no new verdicts, no landings/);
});

test('pr-sweep: a cleared item is forgotten, so it is reported again if it comes back', () => {
  const f = sweepFixture();
  const three = { all: [], open: [pr(3, { body: 'x' })], merged: [] };
  run('pr-sweep.sh', ['--quiet'], { gh: stubGh(three).gh, root: f.root });
  run('pr-sweep.sh', ['--quiet'], { gh: stubGh({ all: [], open: [], merged: [] }).gh, root: f.root });
  const r = run('pr-sweep.sh', ['--quiet'], { gh: stubGh(three).gh, root: f.root });
  assert.match(r.stdout, /#3 has no Stream: line/);
});

test('pr-sweep --quiet: gh down keeps branches and the seen list; main and bot branches never deleted', () => {
  const f = sweepFixture();
  f.fx.merged.push(
    pr(12, { state: 'MERGED', mergedAt: ago(120), headRefName: 'main' }),
    pr(13, { state: 'MERGED', mergedAt: ago(120), headRefName: 'dependabot/npm/y' }),
  );
  git(f.root, 'push', '-q', 'origin', 'main:refs/heads/dependabot/npm/y');
  const down = stubGh({}).gh.replace(/gh$/, 'gh-down');
  writeFileSync(down, '#!/bin/sh\nexit 1\n');
  chmodSync(down, 0o755);
  const r0 = run('pr-sweep.sh', ['--quiet'], { gh: down, root: f.root });
  assert.equal(r0.status, 0, r0.stderr);
  assert.equal(r0.stdout, '');
  assert.match(git(f.root, 'ls-remote', '--heads', 'origin'), /feat-landed/);
  const { gh } = stubGh(f.fx);
  assert.match(run('pr-sweep.sh', ['--quiet'], { gh, root: f.root }).stdout, /#2 /);
  run('pr-sweep.sh', ['--quiet'], { gh: down, root: f.root });
  assert.equal(run('pr-sweep.sh', ['--quiet'], { gh, root: f.root }).stdout, '');
  const heads = git(f.root, 'ls-remote', '--heads', 'origin');
  assert.doesNotMatch(heads, /feat-landed/);
  assert.match(heads, /refs\/heads\/main\n|refs\/heads\/main$/);
  assert.match(heads, /dependabot\/npm\/y/);
});

test('pr-sweep: keeps a landed branch that an open PR is based on (stacked PR)', () => {
  const f = sweepFixture();
  f.fx.open.push(
    pr(14, { body: 'Stream: ON', headRefName: 'feat-stacked', baseRefName: 'feat-landed' }),
    pr(15, { body: 'Stream: ON', headRefName: 'feat-stacked2', baseRefName: 'feat-landed' }),
    pr(16, { body: 'Stream: ON', headRefName: 'feat-other', baseRefName: 'feat-landed-not' }),
  );
  const r = run('pr-sweep.sh', [], { gh: stubGh(f.fx).gh, root: f.root });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /kept #8 feat-landed: base of open PR #14 #15 \(retarget to main first\)/);
  assert.match(git(f.root, 'ls-remote', '--heads', 'origin'), /feat-landed/);
});

test('pr-sweep: a two-PR engine train flags the landing with no Notify line', () => {
  // #448/#483 in Train B234/B235 had no Notify: line and were never flagged.
  const f = sweepFixture();
  const engine = (p) => [{ path: p }];
  const train = ago(90); // one train lands both PRs at the same moment
  f.fx.merged.push(
    pr(20, { state: 'MERGED', mergedAt: train, body: 'Stream: EH1\nNotify: SLEEPY', files: engine('public/break_escape/js/systems/keyring.js') }),
    pr(21, { state: 'MERGED', mergedAt: train, body: 'Stream: EH2', files: engine('public/break_escape/js/systems/scenario-timer.js') }),
    pr(22, { state: 'MERGED', mergedAt: train, body: 'Stream: EH2', files: [{ path: 'scenarios/m01/x.ink' }] }),
    pr(23, { state: 'MERGED', mergedAt: ago(10), body: 'Stream: EH2', files: engine('app/models/x.rb') }),       // inside the grace
    pr(24, { state: 'MERGED', mergedAt: ago(25 * 60), body: 'Stream: EH2', files: engine('lib/x.rb') }),      // over 24 h
    pr(25, { state: 'MERGED', mergedAt: train, createdAt: '2026-12-01T09:00:00Z', body: 'Stream: EH2', files: engine('config/x.yml') }), // opened before the Notify rule
    pr(26, { state: 'MERGED', mergedAt: train, body: 'Stream: EH2\nNotify: none.', files: engine('app/x.rb') }), // nobody, on purpose
    pr(27, { state: 'MERGED', mergedAt: train, body: 'Stream: EH2\r\nNotify: -\r\n', files: engine('app/y.rb') }),
    pr(28, { state: 'MERGED', mergedAt: train, body: 'Stream: EH2\nNotify:\n', files: engine('app/z.rb') }), // left blank: flagged
    pr(29, { state: 'MERGED', mergedAt: train, body: 'Stream: EH2\nNotify: none, SLEEPY', files: engine('app/w.rb') }),
  );
  const { gh, args } = stubGh(f.fx);
  const r = run('pr-sweep.sh', ['--quiet'], { gh, root: f.root });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /#20 engine landing: Notify stream SLEEPY has not seen it/);
  assert.match(r.stdout, /#21 engine landing with no Notify: line: decide who to tell/);
  for (const n of [22, 23, 24, 25, 26, 27]) assert.doesNotMatch(r.stdout, new RegExp(`#${n} `));
  assert.doesNotMatch(r.stdout, /#20 engine landing with no Notify/);
  assert.match(r.stdout, /#28 engine landing with no Notify: line/);
  assert.match(r.stdout, /#29 engine landing: Notify stream SLEEPY has not seen it/);
  assert.doesNotMatch(r.stdout, /stream NONE|stream -/);
  // the merged list is asked for by date, not capped at the newest 30
  assert.match(args(), /pr list .*--state merged --limit 300 --search merged:>=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/);
  // reported once
  assert.equal(run('pr-sweep.sh', ['--quiet'], { gh, root: f.root }).stdout, '');
  // an unreadable rule date turns the no-Notify check off rather than flagging everything
  const g = sweepFixture();
  g.fx.merged.push(f.fx.merged.find((p) => p.number === 21));
  const r3 = run('pr-sweep.sh', ['--quiet'], { gh: stubGh(g.fx).gh, root: g.root, env: { SWEEP_NOTIFY_RULE_SINCE: 'soon' } });
  assert.equal(r3.status, 0, r3.stderr);
  assert.doesNotMatch(r3.stdout, /#21 /);
});

test('pr-sweep (loud): prints every step and the needs judgement list', () => {
  const f = sweepFixture();
  const { gh } = stubGh(f.fx);
  const r = run('pr-sweep.sh', [], { gh, root: f.root });
  assert.equal(r.status, 0, r.stderr);
  for (const h of ['=== verdicts', '=== landed branches', '=== cleanup', '=== open PRs', '=== needs judgement']) {
    assert.ok(r.stdout.includes(h), h);
  }
  assert.match(r.stdout, /#3 NO-STREAM/);
  assert.equal(run('pr-sweep.sh', ['--bogus'], { gh, root: f.root }).status, 2);
});

// ---------- Notify: line parsing ----------

const NOTIFY_539 = 'Notify: EH1 (the lodge scenario can now use the five ambience loops and the eh and eh_threat playlists)';

// Landed engine PRs, one per [number, body]; `states` are streams that have polled.
function notifyRun(prs, { states = [], open = [], args = ['--quiet'] } = {}) {
  const r = repo();
  for (const s of states) writeFileSync(join(r.dir, `pr-verdicts.state.${s}`), '');
  const files = [{ path: 'public/break_escape/js/systems/x.js' }];
  const { gh } = stubGh({
    all: [], open,
    merged: prs.map(([n, body]) => pr(n, { state: 'MERGED', mergedAt: ago(120), body, files })),
  });
  const sweep = () => {
    const out = run('pr-sweep.sh', args, { gh, root: r.root });
    assert.equal(out.status, 0, out.stderr);
    return out.stdout;
  };
  return { ...r, sweep, items: (s) => s.split('\n').filter((l) => /^- #/.test(l)).map((l) => l.slice(2)) };
}

const unseen = (n, s) => `#${n} engine landing: Notify stream ${s} has not seen it`;
const typo = (n, s) => `#${n} Notify names ${s}, not a known stream (typo?)`;

test('pr-sweep Notify: bracketed words are not streams (#539)', () => {
  const f = notifyRun([[539, `Stream: MI1\n${NOTIFY_539}`]], { states: ['EH1'] });
  assert.deepEqual(f.items(f.sweep()), [unseen(539, 'EH1')]);
});

test('pr-sweep Notify: [ ], nesting and an unclosed bracket are dropped', () => {
  const f = notifyRun([
    [40, 'Notify: ON [for the lodge], (a (nested) note) SLEEPY'],
    [41, 'Notify: ON (the lodge and the rest'],
    [42, 'Notify: ON, [eh and eh_threat'],
  ], { states: ['ON', 'SLEEPY'] });
  assert.deepEqual(f.items(f.sweep()), [unseen(40, 'ON'), unseen(40, 'SLEEPY'), unseen(41, 'ON'), unseen(42, 'ON')]);
});

test('pr-sweep Notify: a typo shows once over two sweeps, with no other note', () => {
  const f = notifyRun([[43, 'Notify: lodge, LODGE']]);
  assert.deepEqual(f.items(f.sweep()), [typo(43, 'LODGE')]);
  assert.equal(f.sweep(), '');
  const action = readFileSync(join(f.dir, 'sweep.ACTION'), 'utf8');
  assert.equal(action.split('(typo?)').length, 2);
  assert.doesNotMatch(action, /no Notify: line|has not seen it/);
});

test('pr-sweep Notify: "all" is not a stream, though the sweep keeps state.all', () => {
  const f = notifyRun([[44, 'Notify: all']]);
  assert.deepEqual(f.items(f.sweep()), [typo(44, 'ALL')]);
});

test('pr-sweep Notify: a stream is known by a Stream: line alone or a state file alone', () => {
  const f = notifyRun(
    [[45, 'Stream: MERGEDONE\nNotify: openone, mergedone, FILEONE, ghost']],
    { states: ['FileOne'], open: [pr(46, { body: 'Stream: OpenOne' })] },
  );
  assert.deepEqual(f.items(f.sweep()), [unseen(45, 'openone'), unseen(45, 'mergedone'), unseen(45, 'FILEONE'), typo(45, 'GHOST')]);
});

test('pr-sweep Notify: none, with or without a bracketed reason, and "-" mean nobody', () => {
  const f = notifyRun([
    [47, 'Notify: none (docs only)'], [48, 'Notify: none'], [49, 'Notify: -'], [50, 'Notify: None [tools only'],
  ]);
  assert.equal(f.sweep(), '');
});

test('pr-verdicts: reads the #539 Notify line as EH1 only', () => {
  const { root } = repo();
  const { gh } = stubGh({ all: [pr(539, { state: 'MERGED', body: `Stream: MI1\n${NOTIFY_539}`, mergedAt: ago(5) })], issues: [] });
  for (const word of ['lodge', 'eh', 'eh_threat', 'playlists']) {
    assert.equal(run('pr-verdicts.sh', [word], { gh, root }).stdout.trim(), 'no new verdicts', word);
  }
  const r = run('pr-verdicts.sh', ['EH1'], { gh, root });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /#539\s+landed [\s\S]*you were notified \(Notify: EH1\)/);
});

// ---------- closes-tally.sh ----------

test('closes-tally: per mission ids from landed PRs only, with the closing PR', () => {
  const { root, base } = repo();
  const { gh } = stubGh({
    merged: [
      pr(410, { body: 'Stream: MI2\r\nCloses: m09 m2, t4; M10 b1; #77 fixed\r\nNotify: PX' }),
      pr(999, { body: 'Closes: m01 x9' }),                   // not in the range
    ],
    view: { 412: { number: 412, body: 'Closes: m09 m10 m1' } },
  });
  const r = run('closes-tally.sh', [base, 'main'], { gh, root });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, 'm09  m1 #412, m2 #410, m10 #412, t4 #410\nm10  b1 #410\n');
  assert.equal(run('closes-tally.sh', [], { gh, root }).status, 2);
  assert.match(run('closes-tally.sh', ['main', 'main'], { gh, root }).stdout, /no landed PRs/);
});
