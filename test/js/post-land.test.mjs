// tools/post-land.sh against a throwaway git repo: dry run changes nothing,
// --apply fast-forwards main and removes a landed branch, and each refusal
// (dirty overlap, keeper files, protected names, unlanded work) is covered.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync, existsSync,
  realpathSync, readFileSync, symlinkSync, readlinkSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

// CI runners have no global git identity; the fixture repos commit via git().
for (const [k, v] of Object.entries({
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t',
  GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t',
})) process.env[k] ??= v;

const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, '..', '..', 'tools');

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (opts.check !== false && r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} -> ${r.status}\n${r.stdout}\n${r.stderr}`);
  }
  return r;
}
const git = (cwd, ...a) => sh('git', ['-C', cwd, ...a]).stdout.trim();

function stubGh(dir, { auth = true, merged = [] } = {}) {
  const gh = join(dir, 'gh');
  const mergedFile = join(dir, 'merged-heads');
  writeFileSync(mergedFile, merged.join('\n') + (merged.length ? '\n' : ''));
  writeFileSync(gh, `#!/usr/bin/env bash
if [ "$1" = auth ]; then
  ${auth ? 'exit 0' : 'echo "not logged in" >&2; exit 1'}
fi
if [ "$1" = pr ] && [ "$2" = list ]; then
  base=
  for ((i = 1; i < $#; i++)); do [ "\${!i}" = --base ] && { j=$((i + 1)); base=\${!j}; }; done
  if [ -n "$base" ]; then
    ${auth ? '' : 'exit 1'}
    [ -n "$STUB_BASE_FAIL" ] && exit 1
    f="${dir}/open-on-\${base//\//_}"
    [ -f "$f" ] && cat "$f"
    exit 0
  fi
  cat "${mergedFile}"
  exit 0
fi
echo "unexpected gh $*" >&2
exit 1
`);
  chmodSync(gh, 0o755);
  return gh;
}

function build({ merged = ['feat'], ghAuth = true } = {}) {
  const T = realpathSync(mkdtempSync(join(tmpdir(), 'post-land-test-')));
  const origin = join(T, 'origin.git');
  const repo = join(T, 'repo');
  mkdirSync(join(repo, 'tools'), { recursive: true });
  for (const f of ['clean-lib.sh', 'wt-clean.sh', 'empty-tmp-delete.sh', 'post-land.sh']) {
    copyFileSync(join(tools, f), join(repo, 'tools', f));
    chmodSync(join(repo, 'tools', f), 0o755);
  }
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t',
    GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t',
    HOME: join(T, 'home'),
    XDG_CONFIG_HOME: join(T, 'xdg'),
    TMPDIR: T,
  };
  mkdirSync(env.HOME);
  for (const k of Object.keys(env)) if (k.startsWith('CLEAN_')) delete env[k];
  env.CLEAN_CONF = join(T, 'clean.conf');
  writeFileSync(env.CLEAN_CONF, [
    `CLEAN_WORKTREE_GLOBS="${repo}/.claude/worktrees/*"`,
    'CLEAN_KEEP=""',
    'CLEAN_WT_MIN_AGE_HOURS=1',
    '',
  ].join('\n'));
  env.POST_LAND_GH = stubGh(T, { auth: ghAuth, merged });
  env.POST_LAND_REPO = 'example/BreakEscape';

  sh('git', ['init', '-q', '--bare', origin]);
  sh('git', ['init', '-q', repo]);
  git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  writeFileSync(join(repo, 'README'), 'r\n');
  writeFileSync(join(repo, 'shared.txt'), 'base\n');
  writeFileSync(join(repo, '.gitignore'), '/tmp/*\n!/tmp/.keep\nnode_modules/\n');
  mkdirSync(join(repo, 'tmp'));
  writeFileSync(join(repo, 'tmp', '.keep'), '');
  git(repo, 'add', 'README', 'shared.txt', '.gitignore', 'tmp/.keep');
  git(repo, 'commit', '-q', '-m', 'init');
  git(repo, 'remote', 'add', 'origin', origin);
  git(repo, 'push', '-q', '-u', 'origin', 'main');

  git(repo, 'checkout', '-q', '-b', 'feat');
  writeFileSync(join(repo, 'feat.txt'), 'f\n');
  git(repo, 'add', 'feat.txt');
  git(repo, 'commit', '-q', '-m', 'feat');
  git(repo, 'push', '-q', '-u', 'origin', 'feat');
  git(repo, 'checkout', '-q', 'main');

  const lander = join(T, 'lander');
  sh('git', ['clone', '-q', origin, lander]);
  git(lander, 'checkout', '-q', 'main');
  git(lander, 'merge', '-q', '--no-ff', 'origin/feat', '-m', 'land feat');
  git(lander, 'push', '-q', 'origin', 'main');

  mkdirSync(join(repo, '.claude', 'worktrees'), { recursive: true });
  const wt = join(repo, '.claude', 'worktrees', 'feat');
  git(repo, 'worktree', 'add', '-q', wt, 'feat');

  return { T, origin, repo, wt, env, lander };
}

function run(t, args, extraEnv = {}) {
  return sh(join(t.repo, 'tools', 'post-land.sh'), args, {
    env: { ...t.env, ...extraEnv },
    cwd: t.repo,
    check: false,
  });
}

function branches(repo) {
  return git(repo, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean);
}
function remoteHas(repo, name) {
  const r = sh('git', ['-C', repo, 'rev-parse', '-q', '--verify', `refs/remotes/origin/${name}`], { check: false });
  return r.status === 0;
}

test('usage errors exit 2', () => {
  const t = build();
  assert.equal(run(t, ['--bogus']).status, 2);
  assert.equal(run(t, ['--only']).status, 2);
});

test('dry run prints actions and changes nothing', () => {
  const t = build();
  const before = git(t.repo, 'rev-parse', 'HEAD');
  const r = run(t, []);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /DRY RUN/);
  assert.match(r.stdout, /WOULD fast-forward main tree/);
  assert.match(r.stdout, /WOULD remove worktree/);
  assert.match(r.stdout, /WOULD delete local branch feat/);
  assert.match(r.stdout, /WOULD delete remote branch feat/);
  assert.match(r.stdout, /disk:/);
  assert.equal(git(t.repo, 'rev-parse', 'HEAD'), before);
  assert.ok(existsSync(t.wt));
  assert.ok(branches(t.repo).includes('feat'));
  git(t.repo, 'fetch', '-q', 'origin');
  assert.ok(remoteHas(t.repo, 'feat'));
});

test('happy path --apply fast-forwards, removes worktree and landed branches', () => {
  const t = build();
  const r = run(t, ['--apply']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  git(t.repo, 'fetch', '-q', 'origin');
  assert.equal(git(t.repo, 'rev-parse', 'HEAD'), git(t.repo, 'rev-parse', 'origin/main'));
  assert.equal(existsSync(t.wt), false);
  assert.equal(branches(t.repo).includes('feat'), false);
  git(t.repo, 'fetch', '-q', '--prune', 'origin');
  assert.equal(remoteHas(t.repo, 'feat'), false);
  assert.match(r.stdout, /REMOVED worktree/);
  assert.match(r.stdout, /REMOVED local branch feat/);
  assert.match(r.stdout, /REMOVED remote branch feat/);
});

test('skips fast-forward when main has tracked changes to files origin/main updates', () => {
  const t = build();
  writeFileSync(join(t.repo, 'shared.txt'), 'local edit\n');
  // origin/main must change shared.txt for an overlap
  writeFileSync(join(t.lander, 'shared.txt'), 'from origin\n');
  git(t.lander, 'add', 'shared.txt');
  git(t.lander, 'commit', '-q', '-m', 'origin shared');
  git(t.lander, 'push', '-q', 'origin', 'main');
  const before = git(t.repo, 'rev-parse', 'HEAD');
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.match(r.stdout + r.stderr, /skip fast-forward/);
  assert.equal(git(t.repo, 'rev-parse', 'HEAD'), before);
  assert.equal(readFileSync(join(t.repo, 'shared.txt'), 'utf8'), 'local edit\n');
});

test('skips fast-forward when the main tree is not on main', () => {
  const t = build();
  git(t.repo, 'checkout', '-q', '-b', 'side');
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.match(r.stdout + r.stderr, /not main/);
  assert.equal(git(t.repo, 'symbolic-ref', '--short', 'HEAD'), 'side');
});

test('refuses to remove a worktree that holds files worth keeping', () => {
  const t = build();
  writeFileSync(join(t.wt, 'proof-script.sh'), 'echo proof\n');
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /files worth keeping/);
  assert.match(r.stdout, /proof-script\.sh/);
  assert.ok(existsSync(t.wt));
  assert.ok(branches(t.repo).includes('feat'));
});

test('git refuses a worktree with an untracked file: REFUSED, links put back, other branches still cleaned', () => {
  const t = build({ merged: ['feat', 'other'] });
  // coverage/ counts as regenerable, so the keeper check passes and git is the one to refuse.
  mkdirSync(join(t.wt, 'coverage'));
  writeFileSync(join(t.wt, 'coverage', 'index.html'), 'c\n');
  const mods = join(t.T, 'shared-modules');
  mkdirSync(mods);
  symlinkSync(mods, join(t.wt, 'node_modules'));
  const other = join(t.repo, '.claude', 'worktrees', 'other');
  git(t.repo, 'worktree', 'add', '-q', '-b', 'other', other, 'feat');
  git(t.repo, 'push', '-q', 'origin', 'other');
  const r = run(t, ['--apply']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /REFUSED worktree \S*\/feat of feat \(.*untracked files/);
  assert.doesNotMatch(r.stdout, /FAIL {2}/);
  assert.equal(readFileSync(join(t.wt, 'coverage', 'index.html'), 'utf8'), 'c\n');
  assert.equal(readlinkSync(join(t.wt, 'node_modules')), mods);
  assert.ok(branches(t.repo).includes('feat'));
  assert.ok(remoteHas(t.repo, 'feat'));
  assert.equal(existsSync(other), false);
  assert.equal(branches(t.repo).includes('other'), false);
});

test('a locked worktree is REFUSED, keeps its link and its branches', () => {
  const t = build();
  const mods = join(t.T, 'shared-modules');
  mkdirSync(mods);
  symlinkSync(mods, join(t.wt, 'node_modules'));
  git(t.repo, 'worktree', 'lock', t.wt);
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /REFUSED worktree .*locked/);
  assert.equal(readlinkSync(join(t.wt, 'node_modules')), mods);
  assert.ok(branches(t.repo).includes('feat'));
  assert.ok(remoteHas(t.repo, 'feat'));
});

test('a landed branch already deleted on origin is GONE, not a failure, and its tracking ref stays', () => {
  const t = build();
  // feat goes on origin behind this clone's back; pr379 is a hand-fetched pull request head
  git(t.origin, 'update-ref', '-d', 'refs/heads/feat');
  git(t.repo, 'update-ref', 'refs/remotes/origin/pr379', git(t.repo, 'rev-parse', 'feat'));
  // live, unlanded branches whose names only contain a gone name don't count as it
  const unlanded = git(t.origin, 'commit-tree', '-p', 'main', '-m', 'unlanded', 'main^{tree}');
  for (const b of ['feat-2', 'x/feat']) git(t.origin, 'update-ref', `refs/heads/${b}`, unlanded);
  for (const args of [[], ['--apply']]) {
    const r = run(t, args);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /FAIL {2}|delete remote branch/);
    assert.match(r.stdout, /GONE .*: feat pr379\n/);
  }
  assert.ok(remoteHas(t.repo, 'feat'));
  assert.ok(remoteHas(t.repo, 'pr379'));
});

test('a remote branch origin refuses to delete is still a failure', () => {
  const t = build();
  git(t.origin, 'config', 'receive.denyDeletes', 'true');
  const r = run(t, ['--apply']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL {2}git push origin --delete feat/);
  assert.doesNotMatch(r.stdout, /GONE/);
});

test('a branch deleted by someone else mid-run is GONE, not a failure', () => {
  const t = build();
  // the open-PR check runs between reading origin's branches and the push
  const gh = t.env.POST_LAND_GH;
  writeFileSync(gh, readFileSync(gh, 'utf8').replace('if [ -n "$base" ]; then',
    `if [ -n "$base" ]; then\n    git -C "${t.origin}" update-ref -d "refs/heads/$base"`));
  const r = run(t, ['--apply']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /GONE .*: feat\n/);
});

for (const [what, answer] of [['fails', 'exit 1'], ['lists nothing', 'exit 0']]) {
  test(`when git ls-remote ${what}, the run warns, lists nothing as GONE and still deletes`, () => {
    const t = build();
    const bin = join(t.T, 'bin');
    mkdirSync(bin);
    const real = sh('bash', ['-c', 'command -v git']).stdout.trim();
    writeFileSync(join(bin, 'git'), `#!/usr/bin/env bash
for a in "$@"; do [ "$a" = ls-remote ] && ${answer}; done
exec "${real}" "$@"
`);
    chmodSync(join(bin, 'git'), 0o755);
    t.env.PATH = `${bin}:${t.env.PATH}`;
    const r = run(t, ['--apply']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /WARN {2}git ls-remote origin/);
    assert.doesNotMatch(r.stdout, /GONE/);
    assert.ok(!git(t.origin, 'branch', '--list', 'feat'));
  });
}

test('--help prints the whole header down to the exit codes', () => {
  const r = sh('bash', [join(tools, 'post-land.sh'), '--help'], { check: false });
  assert.match(r.stdout + r.stderr, /Exit: 0 ok, 1 refused or a check failed, 2 usage/);
  assert.match(r.stdout, /POST_LAND_GH/);
  assert.doesNotMatch(r.stdout, /set -u/);
});

test('removes a worktree whose only untracked file is a node_modules link, not its target', () => {
  const t = build();
  const mods = join(t.T, 'shared-modules');
  mkdirSync(mods);
  writeFileSync(join(mods, 'keep.js'), '1\n');
  symlinkSync(mods, join(t.wt, 'node_modules'));
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(existsSync(t.wt), false);
  assert.ok(existsSync(join(mods, 'keep.js')));
});

test('refuses to remove a worktree with a fresh tmp/in-use marker', () => {
  const t = build();
  mkdirSync(join(t.wt, 'tmp'), { recursive: true });
  writeFileSync(join(t.wt, 'tmp', 'in-use'), 'session\n');
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /in-use marker/);
  assert.ok(existsSync(t.wt));
  assert.ok(branches(t.repo).includes('feat'));
});

test('does not delete an unlanded branch', () => {
  const t = build({ merged: [] });
  git(t.repo, 'checkout', '-q', '-b', 'wip');
  writeFileSync(join(t.repo, 'wip.txt'), 'w\n');
  git(t.repo, 'add', 'wip.txt');
  git(t.repo, 'commit', '-q', '-m', 'wip');
  git(t.repo, 'checkout', '-q', 'main');
  const r = run(t, ['--apply', '--only', 'wip']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /SKIP  wip \(not landed\)/);
  assert.ok(branches(t.repo).includes('wip'));
});

test('a worktree set up today with nothing committed yet is left alone once main has moved on; an old one is cleaned', () => {
  const t = build({ merged: [] });
  const fresh = join(t.repo, '.claude', 'worktrees', 'fresh');
  const old = join(t.repo, '.claude', 'worktrees', 'old');
  git(t.repo, 'worktree', 'add', '-q', '-b', 'fresh', fresh, 'main');
  const day = `${Math.floor(Date.now() / 1000) - 2 * 86400} +0000`;
  sh('git', ['-C', t.repo, 'worktree', 'add', '-q', '-b', 'old', old, 'main'], { env: { ...t.env, GIT_COMMITTER_DATE: day } });
  for (const b of ['fresh', 'old']) {
    const r = run(t, ['--apply', '--only', b]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  }
  assert.ok(existsSync(fresh));
  assert.ok(branches(t.repo).includes('fresh'));
  assert.equal(existsSync(old), false);
  assert.equal(branches(t.repo).includes('old'), false);
});

test('--only leaves other landed branches alone', () => {
  const t = build({ merged: ['feat', 'other'] });
  git(t.repo, 'branch', 'other', 'feat');
  git(t.repo, 'push', '-q', 'origin', 'other');
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(branches(t.repo).includes('feat'), false);
  assert.ok(branches(t.repo).includes('other'));
});

test('skips protected and bot/train branches', () => {
  const t = build({ merged: ['bot/merge', 'train/1'] });
  git(t.repo, 'branch', 'bot/merge', 'feat');
  git(t.repo, 'branch', 'train/1', 'feat');
  git(t.repo, 'branch', 'production-current', 'feat');
  const r = run(t, ['--apply']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const local = branches(t.repo);
  assert.ok(local.includes('bot/merge'));
  assert.ok(local.includes('train/1'));
  assert.ok(local.includes('production-current'));
  assert.ok(local.includes('main'));
});

test('gh unauthenticated still deletes local branches whose tip is on origin/main, keeps the remote', () => {
  const t = build({ ghAuth: false, merged: [] });
  const r = run(t, ['--apply', '--only', 'feat']);
  assert.match(r.stdout + r.stderr, /gh is not authenticated/);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(branches(t.repo).includes('feat'), false);
  assert.match(r.stdout, /SKIP  remote feat: could not check for open PRs based on it \(gh failed\)/);
  git(t.repo, 'fetch', '-q', '--prune', 'origin');
  assert.ok(remoteHas(t.repo, 'feat'));
});

test('keeps a landed remote branch that open PRs are based on (stacked PRs)', () => {
  const t = build();
  writeFileSync(join(t.T, 'open-on-feat'), '443\n447\n');
  for (const args of [[], ['--apply']]) {
    const r = run(t, args);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /SKIP  remote feat: base of open PR #443 #447 \(retarget to main first\)/);
    assert.doesNotMatch(r.stdout, /(WOULD delete|REMOVED) remote branch feat/);
  }
  git(t.repo, 'fetch', '-q', '--prune', 'origin');
  assert.ok(remoteHas(t.repo, 'feat'));
  assert.equal(branches(t.repo).includes('feat'), false);
});

test('keeps the remote branch when the open-PR check fails', () => {
  const t = build();
  const r = run(t, ['--apply'], { STUB_BASE_FAIL: '1' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /SKIP  remote feat: could not check for open PRs based on it \(gh failed\)/);
  git(t.repo, 'fetch', '-q', '--prune', 'origin');
  assert.ok(remoteHas(t.repo, 'feat'));
});

test('empty-tmp-delete resolves the throwaway main tree, not a hard-coded path', () => {
  const t = build();
  mkdirSync(join(t.repo, 'tmp', 'delete'), { recursive: true });
  writeFileSync(join(t.repo, 'tmp', 'delete', 'parked'), 'x');
  const r = run(t, []);
  assert.match(r.stdout, new RegExp(t.repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(r.stdout, /\/home\/cliffe\/Files\/Projects\/Code\/BreakEscape\/BreakEscape\/tmp\/delete/);
});
