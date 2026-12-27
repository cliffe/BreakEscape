// tools/disk-clean.sh, tools/wt-clean.sh and tools/safe-rm.sh against a
// throwaway tree: a git repo with worktrees (one reached through a symlink),
// fake train, scratch and mktemp folders with ages set by utimes, test logs and
// playtest leftovers. Checks the dry run lists and changes nothing, --apply
// removes only what it should, and symlink and .. escapes are refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync, symlinkSync,
  existsSync, statSync, utimesSync, rmSync, realpathSync, readdirSync, lstatSync, readFileSync, appendFileSync, mkdtempSync as mkdt, readlinkSync,
} from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, '..', '..', 'tools');
const DAY = 86400;

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (opts.check !== false && r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} -> ${r.status}\n${r.stdout}\n${r.stderr}`);
  }
  return r;
}
const git = (cwd, ...a) => sh('git', ['-C', cwd, ...a]).stdout.trim();

// Age a path and everything in it.
function age(p, seconds) {
  const t = Date.now() / 1000 - seconds;
  const walk = (q) => {
    if (lstatSync(q).isDirectory()) for (const n of readdirSync(q)) walk(join(q, n));
    utimesSync(q, t, t);
  };
  walk(p);
}
const gitDir = (wt) => git(wt, 'rev-parse', '--absolute-git-dir');
const reflog = (wt) => join(gitDir(wt), 'logs', 'HEAD');
// Rewrite the time in every reflog entry: idle time comes from there, not mtime.
function stamp(wt, seconds) {
  const t = Math.floor(Date.now() / 1000 - seconds);
  const f = reflog(wt);
  writeFileSync(f, readFileSync(f, 'utf8').replace(/> \d+ ([+-]\d{4})/g, `> ${t} $1`));
}
function mk(p, seconds, content = 'x') {
  mkdirSync(p, { recursive: true });
  writeFileSync(join(p, 'f'), content);
  if (seconds) age(p, seconds);
}

function build() {
  const T = realpathSync(mkdtempSync(join(tmpdir(), 'disk-clean-test-')));
  const repo = join(T, 'repo');
  mkdirSync(join(repo, 'tools'), { recursive: true });
  for (const f of ['clean-lib.sh', 'wt-clean.sh', 'disk-clean.sh', 'safe-rm.sh']) {
    copyFileSync(join(tools, f), join(repo, 'tools', f));
    chmodSync(join(repo, 'tools', f), 0o755);
  }
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  for (const k of Object.keys(env)) if (k.startsWith('CLEAN_')) delete env[k];
  process.env.GIT_AUTHOR_NAME = 't'; process.env.GIT_AUTHOR_EMAIL = 't@t';
  process.env.GIT_COMMITTER_NAME = 't'; process.env.GIT_COMMITTER_EMAIL = 't@t';
  sh('git', ['init', '-q', repo]);
  git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  writeFileSync(join(repo, 'README'), 'r\n');
  writeFileSync(join(repo, '.gitignore'), 'tools/\ntest/dummy/log/\ntools/playtest/\nnode_modules/\n.bundle/\n');
  git(repo, 'add', 'README', '.gitignore');
  git(repo, 'commit', '-q', '-m', 'init');
  const ext = join(T, 'ext');
  mkdirSync(ext);
  for (const n of ['wt-landed', 'wt-kept', 'wt-ahead', 'wt-linked', 'wt-fresh']) {
    git(repo, 'worktree', 'add', '-q', join(ext, n), '-b', n);
  }
  writeFileSync(join(ext, 'wt-ahead', 'new'), 'n');
  git(join(ext, 'wt-ahead'), 'add', 'new');
  git(join(ext, 'wt-ahead'), 'commit', '-q', '-m', 'ahead');
  // The others stand for landed work: a commit of their own that is in main.
  for (const n of ['wt-landed', 'wt-kept', 'wt-linked', 'wt-fresh']) {
    git(join(ext, n), 'commit', '-q', '--allow-empty', '-m', n);
    git(repo, 'merge', '-q', '--no-edit', n);
  }
  // Only wt-linked is reached through a symlink; the link dir is also a link dir.
  mkdirSync(join(T, 'links'));
  symlinkSync(join(ext, 'wt-linked'), join(T, 'links', 'wt-linked'));
  for (const n of ['wt-landed', 'wt-kept', 'wt-ahead', 'wt-linked']) {
    stamp(join(ext, n), 5 * 3600);
  }
  // Test logs: one big and idle, one small, in the checkout.
  const log = join(repo, 'test', 'dummy', 'log');
  mkdirSync(log, { recursive: true });
  writeFileSync(join(log, 'test.log'), Buffer.alloc(2 * 1048576, 65));
  writeFileSync(join(log, 'development.log'), 'small');
  age(join(log, 'test.log'), 3600);
  // Playtest leftovers in wt-kept: a dead session and a live one.
  const pt = join(ext, 'wt-kept', 'tools', 'playtest');
  mkdirSync(join(pt, 'pipes-7'), { recursive: true });
  writeFileSync(join(pt, '7.pid'), '999999999\n');
  writeFileSync(join(pt, 'pipes-7', 'holder.pid'), '999999998\n');
  writeFileSync(join(pt, '8.pid'), `${process.pid}\n`);
  // Train output: four old, the newest two kept; one new.
  const trains = join(T, 'trains');
  for (const [n, d] of [['train1', 9], ['train2', 8], ['train3', 7], ['train4', 6]]) mk(join(trains, n), d * DAY);
  mk(join(trains, 'notatrain'), 9 * DAY);
  // Scratch: old, new, and an old symlink escaping to outside.
  const scratch = join(T, 'scratch');
  mk(join(scratch, 'old'), 5 * DAY);
  mk(join(scratch, 'new'));
  mk(join(T, 'outside'), 5 * DAY);
  symlinkSync(join(T, 'outside'), join(scratch, 'escape'));
  // mktemp-style folders.
  const tmpr = join(T, 'tmproot');
  mk(join(tmpr, 'foo-Ab3dE9'), 5 * DAY);
  mk(join(tmpr, 'foo-abcdef'), 5 * DAY);
  mk(join(tmpr, 'bar-Xy12Zz'));
  const conf = join(T, 'clean.conf');
  writeFileSync(conf, [
    `CLEAN_WORKTREE_GLOBS="${ext}/wt-landed ${ext}/wt-kept ${ext}/wt-ahead ${ext}/wt-fresh ${T}/links/*"`,
    'CLEAN_KEEP="wt-kept"',
    `CLEAN_SYMLINK_DIRS="${T}/links"`,
    'CLEAN_CATEGORIES="worktrees logs leftovers train scratch tmpdirs"',
    'CLEAN_LOG_MAX_MB=1', 'CLEAN_LOG_IDLE_MIN=1', 'CLEAN_LOG_KEEP_MB=0',
    `CLEAN_TRAIN_ROOTS="${trains}"`, 'CLEAN_TRAIN_DAYS=2', 'CLEAN_TRAIN_KEEP_NEWEST=2',
    `CLEAN_SCRATCH_ROOTS="${scratch}"`, 'CLEAN_SCRATCH_DAYS=2',
    `CLEAN_TMPDIR_ROOTS="${tmpr}"`, 'CLEAN_TMPDIR_DAYS=2',
    '',
  ].join('\n'));
  env.CLEAN_CONF = conf;
  env.TMPDIR = T;
  mkdirSync(join(T, 'home'));
  env.HOME = join(T, 'home');
  env.XDG_CONFIG_HOME = join(T, 'xdg');
  for (const n of ['foo-Ab3dE9', 'foo-abcdef', 'bar-Xy12Zz']) chmodSync(join(tmpr, n), 0o700);
  return { T, repo, ext, trains, scratch, tmpr, log, pt, env };
}

const run = (t, script, args, check = true) =>
  sh(join(t.repo, 'tools', script), args, { env: t.env, cwd: t.T, check });

test('disk-clean dry run lists, apply removes only what it should', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const { ext, trains, scratch, tmpr, log, pt } = t;

  const dry = run(t, 'disk-clean.sh', []).stdout;
  assert.match(dry, /DRY RUN/);
  assert.match(dry, new RegExp(`WOULD wt-landed .*${ext}/wt-landed`));
  assert.match(dry, new RegExp(`WOULD wt-linked .*${ext}/wt-linked`));
  assert.match(dry, new RegExp(`WOULD unlink ${t.T}/links/wt-linked`));
  assert.match(dry, /KEEP  wt-kept \(keep list\)/);
  assert.match(dry, /SKIP  wt-ahead \(not in main\)/);
  assert.match(dry, /SKIP  wt-fresh \(touched \d+ min ago\)/);
  assert.match(dry, new RegExp(`WOULD empty .*${log}/test.log`));
  assert.doesNotMatch(dry, /development\.log/);
  assert.match(dry, new RegExp(`WOULD rm .*${pt}/7\\.pid`));
  assert.match(dry, new RegExp(`WOULD rm .*${pt}/pipes-7`));
  assert.match(dry, new RegExp(`SKIP .*${pt}/8\\.pid \\(session running\\)`));
  assert.match(dry, new RegExp(`WOULD rm .*${trains}/train1 `));
  assert.match(dry, new RegExp(`WOULD rm .*${trains}/train2 `));
  assert.match(dry, new RegExp(`KEEP .*${trains}/train3`));
  assert.doesNotMatch(dry, /notatrain/);
  assert.match(dry, new RegExp(`WOULD rm .*${scratch}/old `));
  assert.doesNotMatch(dry, new RegExp(`WOULD rm .*${scratch}/new`));
  assert.match(dry, new RegExp(`REFUSED .*${scratch}/escape .*symlink`));
  assert.match(dry, new RegExp(`WOULD rm .*${tmpr}/foo-Ab3dE9`));
  assert.doesNotMatch(dry, /foo-abcdef|bar-Xy12Zz/);
  assert.match(dry, /would free \(du, by volume\):\n  \/\S* \S+B/);
  // Nothing changed.
  for (const p of [`${ext}/wt-landed`, `${t.T}/links/wt-linked`, `${pt}/7.pid`, `${trains}/train1`,
    `${scratch}/old`, `${tmpr}/foo-Ab3dE9`]) assert.ok(existsSync(p), p);
  assert.equal(statSync(join(log, 'test.log')).size, 2 * 1048576);

  // --category limits the run.
  const only = run(t, 'disk-clean.sh', ['--category', 'train']).stdout;
  assert.match(only, /== train/);
  assert.doesNotMatch(only, /== scratch|== worktrees/);

  // --if-low with a threshold no volume reaches does nothing.
  const low = run(t, 'disk-clean.sh', ['--apply', '--if-low', '101']).stdout;
  assert.match(low, /below 101% full; nothing to do/);
  assert.ok(existsSync(`${trains}/train1`));

  const out = run(t, 'disk-clean.sh', ['--apply']).stdout;
  assert.match(out, /REMOVED wt-landed/);
  assert.match(out, /UNLINKED/);
  assert.match(out, /volume \S+: \d+% -> \d+% full, freed/);
  for (const p of [`${ext}/wt-landed`, `${ext}/wt-linked`, `${pt}/7.pid`, `${pt}/pipes-7`, `${trains}/train1`,
    `${trains}/train2`, `${scratch}/old`, `${tmpr}/foo-Ab3dE9`]) assert.ok(!existsSync(p), `removed ${p}`);
  assert.throws(() => lstatSync(`${t.T}/links/wt-linked`), 'dangling link removed');
  for (const p of [`${ext}/wt-kept`, `${ext}/wt-ahead`, `${ext}/wt-fresh`, `${pt}/8.pid`, `${trains}/train3`,
    `${trains}/train4`, `${trains}/notatrain`, `${scratch}/new`, `${t.T}/outside/f`, `${tmpr}/foo-abcdef`,
    `${tmpr}/bar-Xy12Zz`, join(log, 'development.log')]) assert.ok(existsSync(p), `kept ${p}`);
  assert.ok(lstatSync(`${scratch}/escape`).isSymbolicLink(), 'escape link left alone');
  assert.equal(statSync(join(log, 'test.log')).size, 0, 'big log emptied, not deleted');
  // Branches are never deleted.
  assert.match(git(t.repo, 'branch', '--list', 'wt-landed'), /wt-landed/);
});

test('safe-rm refuses escapes and protected paths, removes inside a root', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const { scratch, trains } = t;
  const refused = (p, why) => {
    const r = run(t, 'safe-rm.sh', [p], false);
    assert.equal(r.status, 1, `${p} refused`);
    assert.match(r.stdout, new RegExp(`REFUSED .*${why}`), r.stdout);
  };
  refused(`${scratch}/../outside`, 'has a \\. or \\.\\. component');
  refused(`${scratch}/./old`, 'has a \\. or \\.\\. component');
  refused(`${scratch}/escape`, 'is a symlink');
  refused(`${t.T}/outside`, 'outside the allowed roots');
  refused(scratch, 'outside the allowed roots|protected');
  refused('scratch/old', 'not an absolute path');
  refused(t.repo, 'outside the allowed roots|protected');
  refused('/', 'outside the allowed roots|protected');
  // A root that contains a worktree cannot delete it, and a root of $HOME or / is ignored.
  const r1 = sh(join(t.repo, 'tools', 'safe-rm.sh'), [`${t.ext}/wt-kept`],
    { env: { ...t.env, CLEAN_RM_ROOTS: t.ext }, check: false });
  assert.equal(r1.status, 2);
  assert.match(r1.stderr, /protected/);
  assert.ok(existsSync(`${t.ext}/wt-kept`));
  const r2 = sh(join(t.repo, 'tools', 'safe-rm.sh'), [`${t.T}/outside`],
    { env: { ...t.env, CLEAN_RM_ROOTS: '/' }, check: false });
  assert.equal(r2.status, 2);
  assert.ok(existsSync(`${t.T}/outside/f`));
  // --dry-run changes nothing; a plain call removes.
  assert.match(run(t, 'safe-rm.sh', ['--dry-run', `${trains}/train1`]).stdout, /WOULD rm/);
  assert.ok(existsSync(`${trains}/train1`));
  assert.match(run(t, 'safe-rm.sh', [`${trains}/train1`, `${scratch}/new`]).stdout, /REMOVED[^\n]*train1[\s\S]*REMOVED[^\n]*new/);
  assert.ok(!existsSync(`${trains}/train1`) && !existsSync(`${scratch}/new`));
  // An env CLEAN_APPLY never turns a dry run into an apply.
  const r3 = sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--category', 'scratch'],
    { env: { ...t.env, CLEAN_APPLY: '1' } });
  assert.match(r3.stdout, /WOULD rm .*old/);
  assert.ok(existsSync(`${scratch}/old`));
});

test('with no settings file only <checkout>/.claude/worktrees and <checkout>-* are considered and nothing else goes', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const env = { ...t.env };
  delete env.CLEAN_CONF;
  const out = sh(join(t.repo, 'tools', 'disk-clean.sh'), [], { env }).stdout;
  assert.match(out, /settings none \(defaults\); categories: worktrees logs/);
  // Judge the listed items only: the header line names the checkout path, which may contain any word.
  const listed = out.split('\n').filter((l) => !/^(checkout|settings)\b/.test(l)).join('\n').split(t.T).join('');
  assert.doesNotMatch(listed, /wt-landed|train|scratch|foo-/);
  const r = sh(join(t.repo, 'tools', 'safe-rm.sh'), [`${t.scratch}/old`], { env, check: false });
  assert.equal(r.status, 1);
  assert.ok(existsSync(`${t.scratch}/old`));
});

test('numeric settings that are not whole numbers stop the run before anything is listed', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const keys = ['CLEAN_WT_MIN_AGE_HOURS', 'CLEAN_WT_NEW_MIN_AGE_HOURS', 'CLEAN_LOG_MAX_MB', 'CLEAN_LOG_IDLE_MIN', 'CLEAN_LOG_KEEP_MB', 'CLEAN_TRAIN_DAYS',
    'CLEAN_TRAIN_KEEP_NEWEST', 'CLEAN_SCRATCH_DAYS', 'CLEAN_TMPDIR_DAYS', 'CLEAN_LOW_PCT'];
  for (const k of keys) {
    for (const bad of ['x', '', '2d', 'a[$(touch ' + t.T + '/pwned)]']) {
      const r = sh(join(t.repo, 'tools', 'disk-clean.sh'), [], { env: { ...t.env, [k]: bad }, check: false });
      assert.equal(r.status, 2, `${k}=${JSON.stringify(bad)}\n${r.stdout}${r.stderr}`);
      assert.doesNotMatch(r.stdout, /WOULD|== /);
      assert.match(r.stderr, new RegExp(k));
    }
  }
  assert.ok(!existsSync(`${t.T}/pwned`));
  // Zero would switch an age guard off.
  for (const k of ['CLEAN_TRAIN_DAYS', 'CLEAN_SCRATCH_DAYS', 'CLEAN_WT_MIN_AGE_HOURS', 'CLEAN_TRAIN_KEEP_NEWEST']) {
    const r = sh(join(t.repo, 'tools', 'disk-clean.sh'), [], { env: { ...t.env, [k]: '0' }, check: false });
    assert.equal(r.status, 2, k);
  }
  const ok = sh(join(t.repo, 'tools', 'disk-clean.sh'), [], { env: { ...t.env, CLEAN_ALLOW_ZERO: '1', CLEAN_SCRATCH_DAYS: '0' } });
  assert.match(ok.stdout, /== scratch/);
});

test('roots that contain the checkout, a worktree or $HOME stop the run; a path inside a worktree is never removed through a root', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  for (const root of [t.ext, t.T, '/', `${t.ext}/wt-kept`, `${t.repo}/tools`]) {
    const r = sh(join(t.repo, 'tools', 'safe-rm.sh'), [`${t.repo}/tools/clean-lib.sh`],
      { env: { ...t.env, CLEAN_RM_ROOTS: root }, check: false });
    assert.equal(r.status, 2, root);
    assert.match(r.stderr, /protected|contains|inside/, root);
    assert.ok(existsSync(`${t.repo}/tools/clean-lib.sh`));
    assert.ok(existsSync(`${t.ext}/wt-kept`));
  }
  // Whitespace or glob characters in a root or the keep list are refused.
  for (const [k, v] of [['CLEAN_RM_ROOTS', `${t.T}/a\nb`], ['CLEAN_SCRATCH_ROOTS', `${t.T}/*`], ['CLEAN_KEEP', '*']]) {
    const r = sh(join(t.repo, 'tools', 'disk-clean.sh'), [], { env: { ...t.env, [k]: v }, check: false });
    assert.equal(r.status, 2, k);
  }
  // A root inside a worktree is not allowed to delete there either.
  mkdirSync(`${t.ext}/wt-kept/junk`);
  const r = sh(join(t.repo, 'tools', 'safe-rm.sh'), [`${t.ext}/wt-kept/junk`],
    { env: { ...t.env, CLEAN_RM_ROOTS: `${t.ext}/wt-kept/junk/..` }, check: false });
  assert.equal(r.status, 2);
  assert.ok(existsSync(`${t.ext}/wt-kept/junk`));
  const r2 = sh(join(t.repo, 'tools', 'safe-rm.sh'), [`${t.ext}/wt-kept/junk`],
    { env: { ...t.env, CLEAN_RM_ROOTS: `${t.ext}/wt-kept` }, check: false });
  assert.equal(r2.status, 2);
  assert.ok(existsSync(`${t.ext}/wt-kept/junk`));
});

test('settings are found in the user config dir, and --apply --if-low refuses without any', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const env = { ...t.env };
  delete env.CLEAN_CONF;
  mkdirSync(join(t.T, 'xdg', 'break-escape'), { recursive: true });
  const none = sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--apply', '--if-low'], { env, check: false });
  assert.equal(none.status, 1);
  assert.match(none.stdout + none.stderr, /WARNING: no settings file/);
  copyFileSync(join(t.T, 'clean.conf'), join(t.T, 'xdg', 'break-escape', 'clean.conf'));
  const out = sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--category', 'train'], { env }).stdout;
  assert.match(out, /settings \S*xdg\/break-escape\/clean\.conf/);
  assert.match(out, /WOULD rm .*train1/);
});

test('busy and in-use worktrees are kept, logs keep their tail, a failing git status skips, a stale server pid stays', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  // In-use marker (fresh) keeps wt-landed.
  appendFileSync(git(`${t.ext}/wt-landed`, 'rev-parse', '--git-path', 'info/exclude').replace(/^(?!\/)/, `${t.ext}/wt-landed/`), 'tmp/\n');
  mkdirSync(`${t.ext}/wt-landed/tmp`, { recursive: true });
  writeFileSync(`${t.ext}/wt-landed/tmp/in-use`, 'agent\n');
  const dry = run(t, 'wt-clean.sh', []).stdout;
  assert.match(dry, /SKIP  wt-landed \(in-use marker/);
  // Logs: only the tail is kept, and a busy worktree's logs are left alone.
  writeFileSync(`${t.ext}/wt-kept/tools/stale.txt`, '');
  const env = { ...t.env, CLEAN_LOG_KEEP_MB: '1' };
  const d2 = sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--category', 'logs'], { env }).stdout;
  assert.match(d2, /WOULD trim .*test\.log/);
  sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--apply', '--category', 'logs'], { env });
  assert.equal(statSync(join(t.log, 'test.log')).size, 1048576);
  // A dead tmp/pids pid file is not removed by leftovers (it keeps the worktree for wt-clean).
  mkdirSync(`${t.ext}/wt-kept/tmp/pids`, { recursive: true });
  writeFileSync(`${t.ext}/wt-kept/tmp/pids/server.pid`, '999999999\n');
  const d3 = run(t, 'disk-clean.sh', ['--category', 'leftovers']).stdout;
  assert.doesNotMatch(d3, /tmp\/pids\/server\.pid/);
});

test('CLEAN_TALLY_FILE from outside is ignored', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  writeFileSync(`${t.T}/victim`, 'keep\n');
  sh(join(t.repo, 'tools', 'disk-clean.sh'), [], { env: { ...t.env, CLEAN_TALLY_FILE: `${t.T}/victim` } });
  assert.equal(readFileSync(`${t.T}/victim`, 'utf8'), 'keep\n');
});

test('non-ASCII digits are refused as numbers, whatever the locale', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const keys = ['CLEAN_WT_MIN_AGE_HOURS', 'CLEAN_WT_NEW_MIN_AGE_HOURS', 'CLEAN_LOG_MAX_MB', 'CLEAN_LOG_IDLE_MIN', 'CLEAN_LOG_KEEP_MB', 'CLEAN_TRAIN_DAYS',
    'CLEAN_TRAIN_KEEP_NEWEST', 'CLEAN_SCRATCH_DAYS', 'CLEAN_TMPDIR_DAYS', 'CLEAN_LOW_PCT'];
  for (const k of keys) {
    for (const bad of ['１', '³', '٣', '1１']) {
      for (const script of ['disk-clean.sh', 'wt-clean.sh', 'safe-rm.sh']) {
        const r = sh(join(t.repo, 'tools', script), script === 'safe-rm.sh' ? [`${t.scratch}/old`] : [],
          { env: { ...t.env, LC_ALL: 'en_GB.UTF-8', [k]: bad }, check: false });
        assert.equal(r.status, 2, `${script} ${k}=${bad}\n${r.stdout}${r.stderr}`);
        assert.doesNotMatch(r.stdout, /WOULD|== /);
      }
    }
  }
  const r = sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--if-low', '１'], { env: { ...t.env, LC_ALL: 'en_GB.UTF-8' }, check: false });
  assert.equal(r.status, 2);
  assert.ok(existsSync(`${t.scratch}/old`));
});

test('roots in Claude scratch, other checkouts, home links and /tmp are refused; own scratchpad is allowed when named', (ctx) => {
  const t = build();
  const C = realpathSync(mkdt('/tmp/claude-clean-test-'));
  ctx.after(() => { rmSync(t.T, { recursive: true, force: true }); rmSync(C, { recursive: true, force: true }); });
  const mine = join(C, 'proj', 'mine', 'scratchpad');
  const other = join(C, 'proj', 'other', 'scratchpad');
  mkdirSync(mine, { recursive: true }); mkdirSync(other, { recursive: true });
  mk(join(other, 'work'), 5 * DAY);
  mk(join(mine, 'old'), 5 * DAY);
  // another repo, and a home link target
  const other_repo = join(t.T, 'SecGen'); mkdirSync(join(other_repo, '.git'), { recursive: true }); mkdirSync(join(other_repo, 'sub'));
  mkdirSync(join(t.T, 'videos')); symlinkSync(join(t.T, 'videos'), join(t.env.HOME, 'hv'));
  mkdirSync(join(t.T, 'holder', 'proj1', '.git'), { recursive: true });
  const refuse = (root, extra = {}) => {
    const r = sh(join(t.repo, 'tools', 'safe-rm.sh'), ['--dry-run', `${other}/work`],
      { env: { ...t.env, CLEAN_RM_ROOTS: root, ...extra }, check: false });
    assert.equal(r.status, 2, `${root}\n${r.stdout}${r.stderr}`);
    assert.doesNotMatch(r.stdout, /WOULD/);
  };
  for (const root of ['/tmp', '/tmp/', C, join(C, 'proj'), join(C, 'proj', 'other'), other, `${other}/work`, `${mine}/..`,
    other_repo, `${other_repo}/sub`, join(t.T, 'videos'), join(t.env.HOME, 'hv'), join(t.T, 'holder'), '/home', '/root', 'relative/dir']) refuse(root);
  refuse(join(C, 'proj', 'mine', 'scratchpad'));            // own scratchpad not named
  refuse(join(C, 'proj', 'mine', 'scratchpad'), { CLEAN_OWN_SCRATCH: other });
  refuse(`${mine}/..`, { CLEAN_OWN_SCRATCH: mine });
  refuse(t.scratch, { CLEAN_PROTECT_EXTRA: t.scratch });
  // named own scratchpad: allowed, and others stay out of reach
  const env = { ...t.env, CLEAN_OWN_SCRATCH: mine, CLEAN_RM_ROOTS: mine };
  const ok = sh(join(t.repo, 'tools', 'safe-rm.sh'), ['--dry-run', `${mine}/old`], { env });
  assert.match(ok.stdout, /WOULD rm/);
  const no = sh(join(t.repo, 'tools', 'safe-rm.sh'), ['--dry-run', `${other}/work`], { env, check: false });
  assert.equal(no.status, 1);
  assert.match(no.stdout, /REFUSED/);
  // a checkout is never deleted even when a root is its parent
  mkdirSync(join(t.T, 'plain', 'clone', '.git'), { recursive: true });
  const r2 = sh(join(t.repo, 'tools', 'safe-rm.sh'), ['--dry-run', `${t.T}/plain/clone`],
    { env: { ...t.env, CLEAN_RM_ROOTS: `${t.T}/plain` }, check: false });
  assert.notEqual(r2.status, 0);
  assert.ok(existsSync(`${t.T}/plain/clone/.git`));
});

test('busy check resolves symlinked roots and sees programs, and safe-rm uses it', async (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const real = join(t.T, 'realscratch');
  for (const n of ['old1', 'old2', 'old3', 'old4']) mk(join(real, n), 5 * DAY);
  mkdirSync(join(t.T, 'lk')); symlinkSync(real, join(t.T, 'lk', 'linkscratch'));
  const kids = [];
  ctx.after(() => kids.forEach((k) => k.kill('SIGKILL')));
  kids.push(spawn('sleep', ['300'], { cwd: join(real, 'old1') }));
  kids.push(spawn('tail', ['-f', join(real, 'old2', 'f')], { stdio: ['ignore', 'ignore', 'ignore'] }));
  copyFileSync('/bin/sleep', join(real, 'old3', 'prog')); chmodSync(join(real, 'old3', 'prog'), 0o755);
  age(join(real, 'old3'), 5 * DAY);
  kids.push(spawn(join(real, 'old3', 'prog'), ['300'], { cwd: t.T }));
  await new Promise((r) => setTimeout(r, 500));
  const env = { ...t.env, CLEAN_SCRATCH_ROOTS: join(t.T, 'lk', 'linkscratch'), CLEAN_CATEGORIES: 'scratch' };
  const out = sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--category', 'scratch'], { env }).stdout;
  for (const n of ['old1', 'old2', 'old3']) {
    assert.match(out, new RegExp(`SKIP .*${n} \\(a process is working in it\\)`), n);
    assert.doesNotMatch(out, new RegExp(`WOULD rm .*${n} `), n);
  }
  assert.match(out, /WOULD rm .*old4 /);
  // safe-rm refuses a busy folder, and dry-run says so too
  for (const args of [['--dry-run'], []]) {
    const r = sh(join(t.repo, 'tools', 'safe-rm.sh'), [...args, `${real}/old1`, `${real}/old3`, `${real}/old4`],
      { env: { ...t.env, CLEAN_RM_ROOTS: real }, check: false });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /REFUSED .*old1 .*process/);
    assert.match(r.stdout, /REFUSED .*old3 .*process/);
  }
  assert.ok(existsSync(`${real}/old1/f`) && existsSync(`${real}/old3/prog`));
  assert.ok(!existsSync(`${real}/old4`), 'idle folder removed by the second call');
});

test('minor fixes: nested worktree logs, stale in-use, relative roots, train glob, trim tmp beside log', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  // relative roots refused
  let r = sh(join(t.repo, 'tools', 'safe-rm.sh'), ['--dry-run', `${t.scratch}/old`], { env: { ...t.env, CLEAN_RM_ROOTS: 'scratch' }, cwd: t.T, check: false });
  assert.equal(r.status, 2);
  // train glob: bare * or short prefix refused
  for (const g of ['*', 't*', '*/x', '[0-9]*']) {
    r = sh(join(t.repo, 'tools', 'disk-clean.sh'), [], { env: { ...t.env, CLEAN_TRAIN_GLOB: g }, check: false });
    assert.equal(r.status, 2, g);
  }
  // nested worktree: its logs are trimmable with the worktree as the root
  const nested = join(t.repo, '.claude', 'worktrees', 'nw');
  git(t.repo, 'worktree', 'add', '-q', nested, '-b', 'nw');
  mkdirSync(join(nested, 'log'), { recursive: true });
  writeFileSync(join(nested, 'log', 'test.log'), Buffer.alloc(2 * 1048576, 65));
  age(join(nested, 'log', 'test.log'), 3600);
  const out = run(t, 'disk-clean.sh', ['--category', 'logs']).stdout;
  assert.match(out, new RegExp(`WOULD (empty|trim) .*${nested}/log/test.log`), out);
  // a stale in-use marker no longer keeps a landed worktree
  const gd = git(`${t.ext}/wt-landed`, 'rev-parse', '--git-path', 'info/exclude');
  appendFileSync(gd.startsWith('/') ? gd : `${t.ext}/wt-landed/${gd}`, 'tmp/\n');
  mkdirSync(`${t.ext}/wt-landed/tmp`, { recursive: true });
  writeFileSync(`${t.ext}/wt-landed/tmp/in-use`, 'x\n');
  age(`${t.ext}/wt-landed/tmp/in-use`, 3 * DAY);
  const wt = run(t, 'wt-clean.sh', []).stdout;
  assert.match(wt, /WOULD wt-landed/);
});

const safeRm = (t, args, env = {}) => sh(join(t.repo, 'tools', 'safe-rm.sh'), args, { env: { ...t.env, ...env }, cwd: t.T, check: false });
const run2 = (t, script, args, env = {}) => sh(join(t.repo, 'tools', script), args, { env: { ...t.env, ...env }, cwd: t.T, check: false });

test('R3 M1: a root inside HOME (or another home) is refused', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const home = t.env.HOME;
  for (const d of ['.claude', '.claude/projects', '.config', '.ssh', '.local/share', 'plain']) {
    mkdirSync(join(home, d), { recursive: true });
    const r = safeRm(t, ['--dry-run', join(home, d, 'x')], { CLEAN_RM_ROOTS: join(home, d) });
    assert.equal(r.status, 2, `${d}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /HOME/);
  }
  assert.equal(safeRm(t, ['--dry-run', `${home}/.claude/x`], { CLEAN_SCRATCH_ROOTS: join(home, '.claude') }).status, 2);
  mkdirSync(join(t.T, 'okroot', 'a'), { recursive: true });
  assert.match(safeRm(t, ['--dry-run', `${t.T}/okroot/a`], { CLEAN_RM_ROOTS: `${t.T}/okroot` }).stdout, /WOULD rm/);
});

test('R3 minor 1: settings cannot set LC_ALL or locale', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const conf = join(t.T, 'loc.conf');
  writeFileSync(conf, 'export LC_ALL=en_GB.UTF-8\nexport LANG=en_GB.UTF-8\nCLEAN_WT_MIN_AGE_HOURS=\uFF11\n');
  const r = run2(t, 'wt-clean.sh', [], { CLEAN_CONF: conf });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.doesNotMatch(r.stderr, /syntax error/);
  writeFileSync(conf, 'export LC_ALL=en_GB.UTF-8\n');
  const out = sh('bash', ['-c', `. ${t.repo}/tools/clean-lib.sh; echo "[$LC_ALL]"`], { env: { ...t.env, CLEAN_CONF: conf }, cwd: t.T }).stdout;
  assert.match(out, /\[C\]/);
});

test('R3 minor 2: internal variables are not read from the environment', async (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const real = join(t.T, 'busyroot');
  mk(join(real, 'u1'), 5 * DAY);
  const kid = spawn('sleep', ['300'], { cwd: join(real, 'u1') });
  ctx.after(() => kid.kill('SIGKILL'));
  await new Promise((r) => setTimeout(r, 300));
  const r = safeRm(t, ['--dry-run', `${real}/u1`], { CLEAN_RM_ROOTS: real, CLEAN_CWDS: '' });
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /REFUSED .*process/);
  const env = { ...t.env, CLEAN_CONF_USED: '/x' };
  delete env.CLEAN_CONF;
  const d = sh(join(t.repo, 'tools', 'disk-clean.sh'), ['--apply', '--if-low', '1', '--category', 'train'], { env, cwd: t.T, check: false });
  assert.match(d.stderr, /WARNING: no settings file/);
  assert.equal(d.status, 1);
  assert.match(d.stderr, /refusing --apply --if-low/);
});

test('R3 minor 3 and 4: trailing slash on a symlink; checkout deeper than a child', (ctx) => {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  const root = join(t.T, 'r3root');
  mk(join(root, 'real'), 5 * DAY);
  symlinkSync(join(root, 'real'), join(root, 'lnk'));
  let r = safeRm(t, ['--dry-run', `${root}/lnk/`], { CLEAN_RM_ROOTS: root });
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /symlink/);
  assert.doesNotMatch(r.stdout, /WOULD rm/);
  mkdirSync(join(root, 'c', 'd', 'e', '.git'), { recursive: true });
  r = safeRm(t, ['--dry-run', `${root}/c`], { CLEAN_RM_ROOTS: root });
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /git checkout/);
  assert.ok(existsSync(`${root}/c/d/e/.git`));
});

test('CLEAN_SYSTMP_ROOTS: only /tmp or /var/tmp; tmpdirs there takes own mktemp folders, never claude-*, fresh or non-700 ones; not a safe-rm root', (ctx) => {
  const t = build();
  const made = [];
  const mkv = (name, mode, seconds) => {
    const p = join('/var/tmp', name);
    mkdirSync(p); writeFileSync(join(p, 'f'), 'x'); chmodSync(p, mode);
    if (seconds) age(p, seconds);
    made.push(p);
    return p;
  };
  ctx.after(() => { rmSync(t.T, { recursive: true, force: true }); for (const p of made) rmSync(p, { recursive: true, force: true }); });
  const sfx = () => Math.random().toString(36).slice(2, 7).toUpperCase() + '9';
  const old = mkv(`dctest-${sfx()}`, 0o700, 5 * DAY);
  const claude = mkv(`claude-${sfx()}`, 0o700, 5 * DAY);
  const fresh = mkv(`dctest-${sfx()}`, 0o700, 0);
  const open = mkv(`dctest-${sfx()}`, 0o755, 5 * DAY);

  for (const bad of ['/data', '/', t.T, '/tmp/x', '/var', 'tmp']) {
    const r = run2(t, 'disk-clean.sh', ['--category', 'tmpdirs'], { CLEAN_SYSTMP_ROOTS: bad });
    assert.equal(r.status, 2, `${bad}\n${r.stdout}${r.stderr}`);
    assert.doesNotMatch(r.stdout, /WOULD|REMOVED/);
  }

  const dry = run2(t, 'disk-clean.sh', ['--category', 'tmpdirs'], { CLEAN_SYSTMP_ROOTS: '/var/tmp' });
  assert.equal(dry.status, 0, dry.stdout + dry.stderr);
  assert.ok(dry.stdout.includes(`WOULD rm`) && dry.stdout.includes(old), dry.stdout);
  for (const p of [claude, fresh, open]) assert.ok(!dry.stdout.includes(p), `${p} listed:\n${dry.stdout}`);
  for (const p of made) assert.ok(existsSync(p), `dry run removed ${p}`);

  // a system temp root is not a safe-rm root
  const rm = run2(t, 'safe-rm.sh', ['--dry-run', old], { CLEAN_SYSTMP_ROOTS: '/var/tmp' });
  assert.notEqual(rm.status, 0);
  assert.doesNotMatch(rm.stdout, /WOULD rm/);

  const ap = run2(t, 'disk-clean.sh', ['--apply', '--category', 'tmpdirs'], { CLEAN_SYSTMP_ROOTS: '/var/tmp' });
  assert.equal(ap.status, 0, ap.stdout + ap.stderr);
  assert.ok(!existsSync(old), ap.stdout);
  for (const p of [claude, fresh, open]) assert.ok(existsSync(p), `${p} removed:\n${ap.stdout}`);
});

test('CLEAN_SYSTMP_PY_PREFIXES: Python mkdtemp folders only for listed prefixes, old, own and 700', (ctx) => {
  const t = build();
  const made = [];
  const mkv = (name, mode, seconds) => {
    const p = join('/var/tmp', name);
    mkdirSync(p); writeFileSync(join(p, 'f'), 'x'); chmodSync(p, mode);
    if (seconds) age(p, seconds);
    made.push(p);
    return p;
  };
  ctx.after(() => { rmSync(t.T, { recursive: true, force: true }); for (const p of made) rmSync(p, { recursive: true, force: true }); });
  const sfx = () => Math.random().toString(36).slice(2, 9).padEnd(7, '0') + '_';   // 8 of [a-z0-9_]
  const old = mkv(`dcpytest-state-${sfx()}`, 0o700, 5 * DAY);
  const other = mkv(`dcpyother-${sfx()}`, 0o700, 5 * DAY);   // prefix not listed
  const fresh = mkv(`dcpytest-${sfx()}`, 0o700, 0);
  const open = mkv(`dcpytest-${sfx()}`, 0o755, 5 * DAY);
  const env = { CLEAN_SYSTMP_ROOTS: '/var/tmp', CLEAN_SYSTMP_PY_PREFIXES: 'dcpytest- claude-' };

  const none = run2(t, 'disk-clean.sh', ['--category', 'tmpdirs'], { CLEAN_SYSTMP_ROOTS: '/var/tmp' });
  assert.ok(!none.stdout.includes(old), `matched without a prefix list:\n${none.stdout}`);

  const dry = run2(t, 'disk-clean.sh', ['--category', 'tmpdirs'], env);
  assert.equal(dry.status, 0, dry.stdout + dry.stderr);
  assert.ok(dry.stdout.includes(old), dry.stdout);
  for (const p of [other, fresh, open]) assert.ok(!dry.stdout.includes(p), `${p} listed:\n${dry.stdout}`);
  for (const p of made) assert.ok(existsSync(p), `dry run removed ${p}`);

  // CLEAN_SYSTMP_MKTEMP=0: the listed prefixes only, no mktemp-style names in the system root
  const mk = mkv(`dcmktest-${Math.random().toString(36).slice(2, 7)}Z`, 0o700, 5 * DAY);
  const withMk = run2(t, 'disk-clean.sh', ['--category', 'tmpdirs'], env);
  assert.ok(withMk.stdout.includes(mk), `mktemp-style folder not matched by default:\n${withMk.stdout}`);
  const only = run2(t, 'disk-clean.sh', ['--category', 'tmpdirs'], { ...env, CLEAN_SYSTMP_MKTEMP: '0' });
  assert.ok(only.stdout.includes(old) && !only.stdout.includes(mk), only.stdout);

  const ap = run2(t, 'disk-clean.sh', ['--apply', '--category', 'tmpdirs'], { ...env, CLEAN_SYSTMP_MKTEMP: '0' });
  assert.equal(ap.status, 0, ap.stdout + ap.stderr);
  assert.ok(!existsSync(old), ap.stdout);
  for (const p of [other, fresh, open, mk]) assert.ok(existsSync(p), `${p} removed:\n${ap.stdout}`);
});

// A worktree of the fixture repo under ext/, idle for `hours`. `landed` gives it a
// commit of its own that is in main; `detach` makes a detached checkout.
function addWt(t, name, { hours = 5, landed = true, detach = false, dir = t.ext } = {}) {
  const p = join(dir, name);
  git(t.repo, 'worktree', 'add', '-q', ...(detach ? ['--detach', p] : [p, '-b', name]));
  if (landed) {
    git(p, 'commit', '-q', '--allow-empty', '-m', name);
    git(t.repo, 'merge', '-q', '--no-edit', git(p, 'rev-parse', 'HEAD'));
  }
  stamp(p, hours * 3600);
  return p;
}
function fixture(ctx) {
  const t = build();
  ctx.after(() => rmSync(t.T, { recursive: true, force: true }));
  t.env.CLEAN_WORKTREE_GLOBS = `${t.ext}/*`;
  return t;
}
const wtClean = (t, ...args) => run(t, 'wt-clean.sh', args).stdout;
// A git on PATH that runs `script` first (it may exit or fall through to the real git).
const realGit = sh('which', ['git']).stdout.trim();
function wrapGit(t, script, extra = {}) {
  const dir = mkdtempSync(join(t.T, 'gitwrap-'));
  writeFileSync(join(dir, 'git'), `#!/bin/bash\nREAL=${realGit}\n${script}\nexec "$REAL" "$@"\n`);
  chmodSync(join(dir, 'git'), 0o755);
  return { ...t.env, ...extra, PATH: `${dir}:${process.env.PATH}` };
}
// Replace a worktree's reflog with entries [hoursAgo, message], oldest first.
function setLog(wt, entries) {
  const h = git(wt, 'rev-parse', 'HEAD');
  const now = Date.now() / 1000;
  writeFileSync(reflog(wt), entries.map(([hrs, msg]) => `${h} ${h} t <t@t> ${Math.floor(now - hrs * 3600)} +0000\t${msg}\n`).join(''));
}

test('idle time is the time in the last reflog entry, not the file mtime', (ctx) => {
  const t = fixture(ctx);
  const oldEntry = addWt(t, 'old-entry');
  const newEntry = addWt(t, 'new-entry', { hours: 0.1 });
  const now = Date.now() / 1000;
  utimesSync(reflog(oldEntry), now, now);
  utimesSync(reflog(newEntry), now - 9 * DAY, now - 9 * DAY);
  const out = wtClean(t);
  assert.match(out, /WOULD old-entry /);
  assert.match(out, /SKIP  new-entry \(touched [5-7] min ago\)/);
  wtClean(t, '--apply');
  assert.ok(!existsSync(oldEntry));
  assert.ok(existsSync(newEntry));
});

test('no usable reflog time: missing, empty, unparsable and future-dated logs are skipped', (ctx) => {
  const t = fixture(ctx);
  const made = Object.fromEntries(['no-log', 'empty-log', 'bad-log', 'future-log'].map((n) => [n, addWt(t, n)]));
  rmSync(reflog(made['no-log']));
  writeFileSync(reflog(made['empty-log']), '');
  appendFileSync(reflog(made['bad-log']), 'garbage\n');
  stamp(made['future-log'], -3600);
  // An old mtime must not rescue any of them.
  for (const n of ['empty-log', 'bad-log', 'future-log']) utimesSync(reflog(made[n]), 1e9, 1e9);
  const out = wtClean(t, '--apply');
  for (const [n, p] of Object.entries(made)) {
    assert.match(out, new RegExp(`SKIP  ${n} \\(no usable reflog time\\)`), out);
    assert.ok(existsSync(p), n);
  }
});

test('a worktree with no commits of its own needs the longer idle time, detached or not', (ctx) => {
  const t = fixture(ctx);
  const young = [addWt(t, 'cut-2h', { landed: false, hours: 2 }), addWt(t, 'det-2h', { landed: false, detach: true, hours: 2 })];
  const old = [addWt(t, 'cut-25h', { landed: false, hours: 25 }), addWt(t, 'det-25h', { landed: false, detach: true, hours: 25 })];
  const worked = addWt(t, 'worked-2h', { hours: 2 });
  const out = wtClean(t, '--apply');
  for (const n of ['cut-2h', 'det-2h']) assert.match(out, new RegExp(`SKIP  ${n} \\(no commits of its own yet, touched 1[12]\\d min ago\\)`), out);
  for (const p of young) assert.ok(existsSync(p), p);
  for (const p of [...old, worked]) assert.ok(!existsSync(p), `${p}\n${out}`);
  // The setting is honoured.
  const env = { ...t.env, CLEAN_WT_NEW_MIN_AGE_HOURS: '1' };
  assert.match(sh(join(t.repo, 'tools', 'wt-clean.sh'), [], { env }).stdout, /WOULD cut-2h /);
});

test('node_modules and .bundle symlinks: the worktree goes, the targets survive', (ctx) => {
  const t = fixture(ctx);
  const wt = addWt(t, 'linked-deps');
  const shared = join(t.T, 'shared');
  mk(join(shared, 'nm', 'pkg'));
  mk(join(shared, 'bundle'));
  symlinkSync(join(shared, 'nm'), join(wt, 'node_modules'));
  symlinkSync(join(shared, 'bundle'), join(wt, '.bundle'));
  assert.match(wtClean(t), /WOULD linked-deps /);
  assert.ok(lstatSync(join(wt, 'node_modules')).isSymbolicLink(), 'dry run leaves the link');
  assert.match(wtClean(t, '--apply'), /REMOVED linked-deps /);
  assert.ok(!existsSync(wt));
  assert.equal(readFileSync(join(shared, 'nm', 'pkg', 'f'), 'utf8'), 'x');
  assert.equal(readFileSync(join(shared, 'bundle', 'f'), 'utf8'), 'x');
});

test('a real untracked node_modules or .bundle folder is skipped, dry run and apply', (ctx) => {
  const t = fixture(ctx);
  const made = { node_modules: addWt(t, 'real-nm'), '.bundle': addWt(t, 'real-bundle') };
  for (const [d, p] of Object.entries(made)) mk(join(p, d, 'pkg'));
  for (const args of [[], ['--apply']]) {
    const out = wtClean(t, ...args);
    assert.match(out, /SKIP  real-nm \(real node_modules folder, remove by hand\)/);
    assert.match(out, /SKIP  real-bundle \(real \.bundle folder, remove by hand\)/);
    for (const [d, p] of Object.entries(made)) assert.equal(readFileSync(join(p, d, 'pkg', 'f'), 'utf8'), 'x');
  }
});

test('plain remove refusing shows FAIL, keeps the worktree and its link, and carries on', (ctx) => {
  const t = fixture(ctx);
  const locked = addWt(t, 'a-locked');
  const later = addWt(t, 'z-later');
  mk(join(t.T, 'shared-nm'));
  symlinkSync(join(t.T, 'shared-nm'), join(locked, 'node_modules'));
  const env = wrapGit(t, '[[ " $* " == *" worktree remove $WT "* ]] && { echo "fatal: refusing (test)" >&2; exit 128; }', { WT: locked });
  const out = sh(join(t.repo, 'tools', 'wt-clean.sh'), ['--apply'], { env }).stdout;
  assert.match(out, /FAIL  a-locked \(fatal: refusing/);
  assert.ok(existsSync(locked));
  assert.ok(lstatSync(join(locked, 'node_modules')).isSymbolicLink(), 'link put back');
  assert.equal(readlinkSync(join(locked, 'node_modules')), join(t.T, 'shared-nm'));
  assert.ok(existsSync(join(t.T, 'shared-nm', 'f')));
  assert.ok(!existsSync(later), out);
  assert.ok(out.indexOf('FAIL  a-locked') < out.indexOf('REMOVED z-later'), 'z-later handled after the failure');
});

test('status.showUntrackedFiles=no does not hide untracked work', (ctx) => {
  const t = fixture(ctx);
  const wt = addWt(t, 'hidden-work');
  writeFileSync(join(wt, 'notes'), 'keep\n');
  git(t.repo, 'config', 'status.showUntrackedFiles', 'no');
  assert.match(wtClean(t, '--apply'), /SKIP  hidden-work \(uncommitted changes\)/);
  assert.ok(existsSync(join(wt, 'notes')));
});

test('by default <checkout>-* siblings are considered; others only when the globs name them', (ctx) => {
  const t = fixture(ctx);
  delete t.env.CLEAN_WORKTREE_GLOBS;
  delete t.env.CLEAN_CONF;
  const sibs = ['p-1', 'repo-x', 'other-y'].map((n) => addWt(t, n, { dir: t.T }));
  const plain = wtClean(t);
  assert.match(plain, /WOULD repo-x /);
  assert.doesNotMatch(plain, /p-1|other-y/);
  const line = readFileSync(join(tools, 'clean.conf.example'), 'utf8').split('\n')
    .find((l) => /^#CLEAN_WORKTREE_GLOBS=.*p-\*/.test(l));
  assert.ok(line, 'example line present');
  const conf = join(t.T, 'sib.conf');
  writeFileSync(conf, `${line.slice(1)}\n`);
  t.env.CLEAN_CONF = conf;
  const out = wtClean(t);
  assert.match(out, /WOULD p-1 /);
  assert.match(out, /WOULD repo-x /);
  assert.doesNotMatch(out, /other-y/);
  for (const p of sibs) assert.ok(existsSync(p));
});

test('CLEAN_WT_NEW_MIN_AGE_HOURS=0 is refused', (ctx) => {
  const t = fixture(ctx);
  const r = run2(t, 'wt-clean.sh', [], { CLEAN_WT_NEW_MIN_AGE_HOURS: '0' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /CLEAN_WT_NEW_MIN_AGE_HOURS=0/);
});

test('wt-clean never forces a worktree removal', () => {
  assert.doesNotMatch(readFileSync(join(tools, 'wt-clean.sh'), 'utf8'), /worktree\s+remove\s+(--force|-f)\b/);
});

// Reflog lines written directly, so the rule does not depend on the git version
// that made them. [name, entries]: each entry is [hoursAgo, message], oldest first.
function logCases(ctx, cases) {
  const t = fixture(ctx);
  for (const [name, entries] of cases) setLog(addWt(t, name, { landed: false }), entries);
  return { t, out: wtClean(t) };
}
const CREATED = [30, 'reset: moving to HEAD'];

test('commits, cherry-picks, replayed rebases and merge commits are work of its own', (ctx) => {
  const own = (m) => [CREATED, [2, m]];
  const lines = {
    plain: 'commit: own', amend: 'commit (amend): own', initial: 'commit (initial): own', 'merge-commit': 'commit (merge): own',
    pick: 'cherry-pick: main pick',
    ort: "merge main: Merge made by the 'ort' strategy.", recursive: "merge main: Merge made by the 'recursive' strategy.",
    pull: "pull --no-rebase . main: Merge made by the 'ort' strategy.",
    replay: 'rebase (pick): setup', 'replay-i': 'rebase -i (pick): setup', 'pull-replay': 'pull --rebase . main (pick): setup',
    squash: 'rebase (squash): setup', fixup: 'rebase (fixup): setup', edit: 'rebase (edit): setup', reword: 'rebase (reword): setup',
  };
  const { out } = logCases(ctx, Object.entries(lines).map(([n, m]) => [n, own(m)]));
  for (const n of Object.keys(lines)) assert.match(out, new RegExp(`WOULD ${n} `), `${n}\n${out}`);
});

test('fast-forwards, empty rebases and unrecognised entries are not work of its own', (ctx) => {
  const lines = {
    'ff-merge': ['merge main: Fast-forward'], 'ff-pull': ['pull -q . main: Fast-forward'],
    'ff-pull-rebase': ['pull -q --rebase . main: Fast-forward'], 'ff-pick': ['cherry-pick: fast-forward'],
    'empty-rebase': ['rebase (start): checkout main', 'rebase (finish): returning to refs/heads/empty-rebase'],
    'apply-rebase': ['rebase: fast-forward', 'rebase: some subject'],
    unknown: ['revert: Revert "x"'],
  };
  const { out } = logCases(ctx, Object.entries(lines).map(([n, ms]) => [n, [CREATED, ...ms.map((m) => [2, m])]]));
  for (const n of Object.keys(lines)) assert.match(out, new RegExp(`SKIP  ${n} \\(no commits of its own yet`), `${n}\n${out}`);
});

test('only work since the branch began counts: a reused worktree with a new branch waits', (ctx) => {
  const { out } = logCases(ctx, [
    ['reuse', [CREATED, [72, 'commit: old task'], [2, 'checkout: moving from old-task to next']]],
    ['reuse-detached', [CREATED, [72, 'commit: old task'], [2, 'checkout: moving from old-task to 0123abc']]],
    ['reset-back', [CREATED, [72, 'commit: old task'], [2, 'reset: moving to origin/main']]],
    ['work-after', [CREATED, [72, 'commit: old task'], [3, 'checkout: moving from old-task to next'], [2, 'commit: new work']]],
    ['same-branch', [CREATED, [72, 'commit: old task'], [2, 'merge main: Fast-forward']]],
  ]);
  for (const n of ['reuse', 'reuse-detached', 'reset-back']) assert.match(out, new RegExp(`SKIP  ${n} \\(no commits of its own yet, touched 1[12]\\d min ago\\)`), out);
  assert.match(out, /WOULD work-after /);
  assert.match(out, /WOULD same-branch /);
});

// One real git run per kind. Git older than 2.34 words merges and rebases differently
// (and the script then waits the longer time), so it is not asserted there.
const gitVer = sh('git', ['--version']).stdout.match(/(\d+)\.(\d+)/);
const gitOld = +gitVer[1] < 2 || (+gitVer[1] === 2 && +gitVer[2] < 34);
test('real git: commits, merge commits and replayed rebases are work of its own', { skip: gitOld && 'git older than 2.34' }, (ctx) => {
  const t = fixture(ctx);
  process.env.GIT_EDITOR = 'true';
  ctx.after(() => { delete process.env.GIT_EDITOR; });
  const commit = (cwd, file, msg = 'setup') => {
    appendFileSync(join(cwd, file), `${file}\n`);
    git(cwd, 'add', file);
    git(cwd, 'commit', '-q', '-m', msg);
  };
  const cases = [
    ['plain', ({ p, commit }) => commit(p, 'o1', 'own')],
    ['made-merge', ({ p, commit, mainMoves }) => { commit(p, 'o4'); mainMoves(); git(p, 'merge', '-q', '--no-edit', 'main'); }],
    ['replay', ({ p, commit, mainMoves }) => { commit(p, 'o6'); mainMoves(); git(p, 'rebase', '-q', 'main'); }],
  ];
  for (const [name, op] of cases) {
    const p = addWt(t, name, { landed: false });
    op({ p, commit, mainMoves: () => commit(t.repo, `m-${name}`, `main ${name}`) });
    const log = readFileSync(reflog(p), 'utf8').split('\n').filter((l) => !/\tcommit: setup$/.test(l)).join('\n');
    writeFileSync(reflog(p), log);
    git(t.repo, 'merge', '-q', '--no-edit', '--allow-unrelated-histories', git(p, 'rev-parse', 'HEAD'));
    stamp(p, 2 * 3600);
  }
  const out = wtClean(t);
  for (const [n] of cases) assert.match(out, new RegExp(`WOULD ${n} `), out);
});

test('a locked worktree is skipped, dry run and apply', (ctx) => {
  const t = fixture(ctx);
  const wt = addWt(t, 'held');
  git(t.repo, 'worktree', 'lock', wt);
  for (const args of [[], ['--apply']]) assert.match(wtClean(t, ...args), /SKIP  held \(locked\)/);
  assert.ok(existsSync(wt));
});

test('per-worktree refs and a paused rebase keep the worktree', (ctx) => {
  const t = fixture(ctx);
  const ok = addWt(t, 'fine');
  const withRef = addWt(t, 'with-ref');
  git(withRef, 'update-ref', 'refs/worktree/keep', 'HEAD');
  stamp(withRef, 5 * 3600);
  const paused = addWt(t, 'paused', { landed: false });
  appendFileSync(join(paused, 'o1'), 'o\n'); git(paused, 'add', 'o1'); git(paused, 'commit', '-q', '-m', 'own');
  appendFileSync(join(t.repo, 'm1'), 'm\n'); git(t.repo, 'add', 'm1'); git(t.repo, 'commit', '-q', '-m', 'main moves');
  sh('git', ['-C', paused, 'rebase', '-q', '-i', 'main'], { env: { ...process.env, GIT_SEQUENCE_EDITOR: 'sed -i s/^pick/edit/', GIT_EDITOR: 'true' } });
  assert.ok(existsSync(join(gitDir(paused), 'rebase-merge')), 'rebase paused');
  git(t.repo, 'merge', '-q', '--no-edit', git(paused, 'rev-parse', 'HEAD'));
  stamp(paused, 5 * 3600);
  for (const args of [[], ['--apply']]) {
    const out = wtClean(t, ...args);
    assert.match(out, /SKIP  with-ref \(per-worktree ref refs\/worktree\/keep\)/);
    assert.match(out, /SKIP  paused \(rebase, bisect or merge in progress\)/);
  }
  assert.ok(!existsSync(ok));
  assert.ok(existsSync(withRef) && existsSync(paused));
  assert.equal(git(withRef, 'rev-parse', 'refs/worktree/keep'), git(withRef, 'rev-parse', 'HEAD'));
});

test('a commit made while the checks run is not lost', (ctx) => {
  const t = fixture(ctx);
  const wt = addWt(t, 'busy-late');
  const mark = join(t.T, 'late-done');
  const env = wrapGit(t, `[[ " $* " == *" -C $WT "* && " $* " == *" --ignored "* && ! -e "$MARK" ]] && { "$REAL" "$@"; rc=$?; touch "$MARK"; "$REAL" -C "$WT" commit -q --allow-empty -m late; exit $rc; }`, { WT: wt, MARK: mark });
  const out = sh(join(t.repo, 'tools', 'wt-clean.sh'), ['--apply'], { env }).stdout;
  assert.match(out, /SKIP  busy-late \(HEAD or reflog changed while checking\)/);
  assert.ok(existsSync(wt));
  assert.equal(git(wt, 'log', '-1', '--format=%s'), 'late');
});

test('an interrupted --apply puts the node_modules link back', async (ctx) => {
  const t = fixture(ctx);
  const wt = addWt(t, 'zz-interrupted');
  mk(join(t.T, 'shared-nm'));
  symlinkSync(join(t.T, 'shared-nm'), join(wt, 'node_modules'));
  const pidf = join(t.T, 'remove.pid');
  const env = wrapGit(t, `[[ " $* " == *" worktree remove $WT "* ]] && { echo $$ > "$PIDF"; exec sleep 60; }`, { WT: wt, PIDF: pidf });
  const child = spawn(join(t.repo, 'tools', 'wt-clean.sh'), ['--apply'], { env, cwd: t.T, stdio: 'ignore' });
  const exited = new Promise((r) => child.on('exit', (code, signal) => r(signal ?? code)));
  for (let i = 0; i < 200 && !existsSync(pidf); i++) await new Promise((r) => setTimeout(r, 50));
  assert.ok(existsSync(pidf), 'reached the removal');
  const sleeper = Number(readFileSync(pidf, 'utf8'));
  assert.ok(!existsSync(join(wt, 'node_modules')) && !lstatSync(join(wt, 'node_modules'), { throwIfNoEntry: false }), 'link taken away before the removal');
  child.kill('SIGTERM');
  process.kill(sleeper, 'SIGTERM');
  assert.equal(await exited, 'SIGTERM', 'ends by the signal, so disk-clean.sh stops too');
  assert.ok(existsSync(wt));
  assert.equal(readlinkSync(join(wt, 'node_modules')), join(t.T, 'shared-nm'));
  assert.ok(existsSync(join(t.T, 'shared-nm', 'f')));
});

test('a branch with no work of its own waits for the larger of the two ages', (ctx) => {
  const t = fixture(ctx);
  addWt(t, 'cut-30h', { landed: false, hours: 30 });
  addWt(t, 'cut-49h', { landed: false, hours: 49 });
  const r = run2(t, 'wt-clean.sh', [], { CLEAN_WT_MIN_AGE_HOURS: '48', CLEAN_WT_NEW_MIN_AGE_HOURS: '24' });
  assert.match(r.stdout, /SKIP  cut-30h \(no commits of its own yet/);
  assert.match(r.stdout, /WOULD cut-49h /);
});
