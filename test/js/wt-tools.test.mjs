// tools/wt-new.sh and tools/wt-done.sh against throwaway repos under this test's
// own temp folder: where a worktree is made, each refusal, the keeper copy, the
// secret-file stop, and that removal is never forced.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync, symlinkSync, existsSync,
  rmSync, realpathSync, lstatSync, readFileSync, readlinkSync, readdirSync,
} from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const tools = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools');

function build(ctx) {
  const T = realpathSync(mkdtempSync(join(tmpdir(), 'wt-tools-test-')));
  ctx.after(() => rmSync(T, { recursive: true, force: true }));
  const repo = join(T, 'repo');
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  for (const k of Object.keys(env)) if (/^(CLEAN_|WT_)/.test(k)) delete env[k];
  Object.assign(env, { HOME: join(T, 'home'), XDG_CONFIG_HOME: join(T, 'xdg'), TMPDIR: T, WT_MIN_FREE_GB: '0' });
  mkdirSync(env.HOME);
  mkdirSync(join(repo, 'tools'), { recursive: true });
  for (const f of ['clean-lib.sh', 'wt-new.sh', 'wt-done.sh']) {
    copyFileSync(join(tools, f), join(repo, 'tools', f));
    chmodSync(join(repo, 'tools', f), 0o755);
  }
  const t = { T, repo, env, wts: join(repo, '.claude', 'worktrees') };
  t.git = (cwd, ...a) => {
    const r = spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8', env });
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  t.run = (script, args, extra = {}, cwd = repo, from = repo) => {
    const r = spawnSync(join(from, 'tools', script), args, { encoding: 'utf8', cwd, env: { ...env, ...extra } });
    return { status: r.status, out: r.stdout + r.stderr };
  };
  t.git(T, 'init', '-q', repo);
  t.git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  writeFileSync(join(repo, '.gitignore'), 'tools/\n.claude/\nnode_modules/\n.bundle/\n/tmp/\n*.log\nkeep/\n');
  writeFileSync(join(repo, 'README'), 'r\n');
  t.git(repo, 'add', '.gitignore', 'README');
  t.git(repo, 'commit', '-q', '-m', 'init');
  t.git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  mkdirSync(join(repo, 'node_modules'));
  writeFileSync(join(repo, 'node_modules', 'pkg'), 'p');
  mkdirSync(join(repo, '.bundle'));
  writeFileSync(join(repo, '.bundle', 'config'), 'BUNDLE_PATH: x\n');
  return t;
}
function make(t, name = 'one') {
  const r = t.run('wt-new.sh', ['s', name]);
  assert.equal(r.status, 0, r.out);
  return join(t.wts, `s-${name}`);
}
function put(wt, rel, content = 'data\n') {
  mkdirSync(dirname(join(wt, rel)), { recursive: true });
  writeFileSync(join(wt, rel), content);
}
// Dry run and --apply must both refuse and leave the worktree as it was.
function refused(t, wt, name, pattern, extra = []) {
  for (const args of [[name, ...extra], [name, '--apply', ...extra]]) {
    const r = t.run('wt-done.sh', args);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, pattern);
    assert.ok(existsSync(wt), r.out);
  }
}

test('wt-new makes the worktree in .claude/worktrees, from any worktree', (ctx) => {
  const t = build(ctx);
  const r = t.run('wt-new.sh', ['--why', 'a test', 's', 'one']);
  assert.equal(r.status, 0, r.out);
  const wt = join(t.wts, 's-one');
  assert.match(r.out, new RegExp(`Worktree: ${wt} \\(branch s/one\\)`));
  assert.match(r.out, /Finish with: .*wt-done\.sh s-one/);
  assert.equal(t.git(wt, 'symbolic-ref', '--short', 'HEAD'), 's/one');
  assert.equal(readlinkSync(join(wt, 'node_modules')), join(t.repo, 'node_modules'));
  assert.ok(!lstatSync(join(wt, '.bundle')).isSymbolicLink());
  assert.equal(readFileSync(join(wt, '.bundle', 'config'), 'utf8'), `BUNDLE_PATH: "${t.repo}/x"\n`);
  assert.match(readFileSync(join(wt, 'tmp', 'wt-info'), 'utf8'), /stream=s\nwho=\S+\nwhy=a test\nwhen=\d{4}-\d\d-\d\dT/);
  // A copy of the tools inside a worktree still finds the main checkout.
  mkdirSync(join(wt, 'tools'));
  for (const f of ['clean-lib.sh', 'wt-new.sh']) {
    copyFileSync(join(tools, f), join(wt, 'tools', f));
    chmodSync(join(wt, 'tools', f), 0o755);
  }
  const second = t.run('wt-new.sh', ['s', 'two'], {}, wt, wt);
  assert.equal(second.status, 0, second.out);
  assert.ok(existsSync(join(t.wts, 's-two', 'README')));
});

test('wt-new points a relative BUNDLE_PATH at the main checkout, and wt-done still accepts the copy', (ctx) => {
  const t = build(ctx);
  const main = join(t.repo, '.bundle', 'config');
  const cases = [
    ['quoted', '---\nBUNDLE_PATH: "vendor/bundle"\nBUNDLE_JOBS: "4"\n', `---\nBUNDLE_PATH: "${t.repo}/vendor/bundle"\nBUNDLE_JOBS: "4"\n`],
    ['absolute', 'BUNDLE_PATH: "/srv/gems"\n', 'BUNDLE_PATH: "/srv/gems"\n'],
    ['nopath', 'BUNDLE_JOBS: "4"\n', 'BUNDLE_JOBS: "4"\n'],
  ];
  for (const [name, before, after] of cases) {
    writeFileSync(main, before);
    const wt = make(t, name);
    assert.equal(readFileSync(join(wt, '.bundle', 'config'), 'utf8'), after);
    assert.equal(readFileSync(main, 'utf8'), before);
    const r = t.run('wt-done.sh', [`s-${name}`, '--apply']);
    assert.equal(r.status, 0, r.out);
    assert.ok(!existsSync(wt));
  }
});

test('wt-new refuses bad names, existing branch or folder, and low space', (ctx) => {
  const t = build(ctx);
  const no = (args, pattern, extra) => {
    const r = t.run('wt-new.sh', args, extra);
    assert.notEqual(r.status, 0, r.out);
    assert.match(r.out, pattern);
  };
  for (const bad of ['Up', 'a_b', 'a/b', '..', 'a b', 'end-']) no(['s', bad], /bad name/);
  no(['S', 'x'], /bad name/);
  t.git(t.repo, 'branch', 's/taken');
  no(['s', 'taken'], /branch s\/taken already exists/);
  mkdirSync(join(t.wts, 's-dir'), { recursive: true });
  no(['s', 'dir'], /folder already exists/);
  no(['s', 'full'], /GB free, need 999999999/, { WT_MIN_FREE_GB: '999999999' });
  no(['s', 'full'], /whole number/, { WT_MIN_FREE_GB: 'lots' });
  no(['s', 'nobase', 'nowhere'], /no such base/);
  no(['--branch', 'nope', 's', 'x'], /no local branch/);
  assert.ok(!existsSync(join(t.wts, 's-full')));
});

test('wt-new --branch checks out an existing branch', (ctx) => {
  const t = build(ctx);
  t.git(t.repo, 'branch', 'old/work');
  const r = t.run('wt-new.sh', ['--branch', 'old/work', 's', 'again']);
  assert.equal(r.status, 0, r.out);
  assert.equal(t.git(join(t.wts, 's-again'), 'symbolic-ref', '--short', 'HEAD'), 'old/work');
});

test('wt-done: dry run changes nothing; --apply removes, keeps the branch and the targets', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  const dry = t.run('wt-done.sh', ['s-one']);
  assert.equal(dry.status, 0, dry.out);
  assert.match(dry.out, /WOULD remove s-one/);
  assert.ok(lstatSync(join(wt, 'node_modules')).isSymbolicLink());
  const r = t.run('wt-done.sh', ['s-one', '--apply']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /REMOVED s-one/);
  assert.ok(!existsSync(wt));
  assert.ok(t.git(t.repo, 'rev-parse', 's/one'));
  assert.equal(readFileSync(join(t.repo, 'node_modules', 'pkg'), 'utf8'), 'p');
  assert.equal(readFileSync(join(t.repo, '.bundle', 'config'), 'utf8'), 'BUNDLE_PATH: x\n');
});

test('wt-done refuses unknown names and the main checkout', (ctx) => {
  const t = build(ctx);
  for (const n of ['nope', 'repo']) {
    const r = t.run('wt-done.sh', [n, '--apply']);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /no worktree of that name/);
  }
  assert.equal(t.run('wt-done.sh', ['../x']).status, 2);
  assert.equal(t.run('wt-done.sh', ['a', '--force']).status, 2);
});

test('wt-done refuses uncommitted changes', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  put(wt, 'notes.txt');
  refused(t, wt, 's-one', /uncommitted changes/);
});

test('wt-done refuses a worktree a process is using', async (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  const child = spawn('sleep', ['60'], { cwd: wt, stdio: 'ignore' });
  ctx.after(() => child.kill());
  await new Promise((res) => child.once('spawn', res));
  refused(t, wt, 's-one', /a process is working in it/);
});

test('wt-done refuses a fresh in-use marker, the keep list, a server pid file and a lock', (ctx) => {
  const t = build(ctx);
  const marked = make(t, 'marked');
  put(marked, 'tmp/in-use');
  refused(t, marked, 's-marked', /in-use marker/);
  const kept = make(t, 'kept');
  put(t.repo, 'tools/clean.local.conf', 'CLEAN_KEEP="s-kept"\n');
  refused(t, kept, 's-kept', /keep list/);
  const served = make(t, 'served');
  put(served, 'tmp/pids/server.pid', '1\n');
  refused(t, served, 's-served', /server pid file/);
  const locked = make(t, 'locked');
  t.git(t.repo, 'worktree', 'lock', locked);
  refused(t, locked, 's-locked', /locked/);
});

test('wt-done refuses work not in origin/main unless --abandoned, which keeps the branch', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  t.git(wt, 'commit', '-q', '--allow-empty', '-m', 'ahead');
  const hash = t.git(wt, 'rev-parse', 'HEAD');
  // Local main having it is not enough.
  t.git(t.repo, 'merge', '-q', '--no-edit', 's/one');
  refused(t, wt, 's-one', /not in origin\/main/);
  const r = t.run('wt-done.sh', ['s-one', '--apply', '--abandoned']);
  assert.equal(r.status, 0, r.out);
  assert.ok(r.out.includes(`branch s/one is kept at ${hash}`), r.out);
  assert.ok(!existsSync(wt));
  assert.equal(t.git(t.repo, 'rev-parse', 's/one'), hash);
});

test('wt-done --abandoned still refuses a detached HEAD no branch holds', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  t.git(wt, 'checkout', '-q', '--detach');
  t.git(wt, 'commit', '-q', '--allow-empty', '-m', 'loose');
  refused(t, wt, 's-one', /no branch would keep it/, ['--abandoned']);
});

test('wt-done copies ignored files worth keeping, not clutter, and prints no contents', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  put(wt, 'keep/art/a b.png', 'SECRETCONTENT');
  put(wt, 'tmp/notes.md', 'SECRETCONTENT');
  put(wt, 'tmp/cache/junk', 'junk');
  const dest = join(t.repo, 'tmp', 'handover', 's', 'wt_keep', 's-one');
  const dry = t.run('wt-done.sh', ['s-one']);
  assert.match(dry.out, /WOULD copy keep\/art\/a b\.png/);
  assert.ok(!existsSync(dest));
  const r = t.run('wt-done.sh', ['s-one', '--apply']);
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(dry.out + r.out, /SECRETCONTENT/);
  assert.equal(readFileSync(join(dest, 'keep', 'art', 'a b.png'), 'utf8'), 'SECRETCONTENT');
  assert.ok(existsSync(join(dest, 'tmp', 'notes.md')));
  assert.ok(!existsSync(join(dest, 'tmp', 'cache')));
  assert.ok(!existsSync(join(dest, 'tmp', 'wt-info')));
  // A second worktree of the same name does not write over the first's keepers.
  t.git(t.repo, 'branch', '-m', 's/one', 's/first');
  const again = make(t);
  put(again, 'tmp/notes.md', 'second');
  assert.equal(t.run('wt-done.sh', ['s-one', '--apply']).status, 0);
  assert.equal(readFileSync(join(dest, 'tmp', 'notes.md'), 'utf8'), 'SECRETCONTENT');
  assert.equal(readdirSync(dirname(dest)).length, 2);
});

test('wt-done stops at anything named like a secret, names it and copies nothing', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  put(wt, 'keep/first.png');
  for (const rel of ['keep/api.token', 'keep/.env.local', 'keep/aws-Credentials.json', 'keep/master.KEY', 'keep/credentials/x']) {
    put(wt, rel, 'SECRETCONTENT');
    chmodSync(join(wt, rel), 0o000); // unreadable: a read or copy would fail differently
    const r = t.run('wt-done.sh', ['s-one', '--apply']);
    assert.equal(r.status, 1, r.out);
    assert.ok(r.out.includes(`not read or copied: ${rel}`), r.out);
    assert.doesNotMatch(r.out, /SECRETCONTENT/);
    assert.ok(existsSync(join(wt, rel)));
    assert.ok(!existsSync(join(t.repo, 'tmp', 'handover')));
    rmSync(join(wt, rel));
  }
});

test('wt-done refuses a real node_modules folder, a changed .bundle and a nested checkout', (ctx) => {
  const t = build(ctx);
  const nm = make(t, 'nm');
  rmSync(join(nm, 'node_modules'));
  put(nm, 'node_modules/own');
  refused(t, nm, 's-nm', /real node_modules folder/);
  const bundle = make(t, 'bundle');
  put(bundle, '.bundle/config', 'changed\n');
  refused(t, bundle, 's-bundle', /real \.bundle folder/);
  const nested = make(t, 'nested');
  t.git(t.T, 'init', '-q', join(nested, 'keep', 'inner'));
  refused(t, nested, 's-nested', /nested checkout/);
});

test('a refused removal fails, puts the links back, and is never forced', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  const real = spawnSync('which', ['git'], { encoding: 'utf8' }).stdout.trim();
  const bin = join(t.T, 'bin');
  mkdirSync(bin);
  const calls = join(t.T, 'calls');
  writeFileSync(join(bin, 'git'), `#!/bin/bash\necho "$*" >> ${calls}\n[[ " $* " == *" worktree remove "* ]] && { echo "fatal: refusing (test)" >&2; exit 128; }\nexec ${real} "$@"\n`);
  chmodSync(join(bin, 'git'), 0o755);
  const r = t.run('wt-done.sh', ['s-one', '--apply'], { PATH: `${bin}:${process.env.PATH}` });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /FAIL  s-one \(fatal: refusing/);
  assert.equal(readlinkSync(join(wt, 'node_modules')), join(t.repo, 'node_modules'));
  const removes = readFileSync(calls, 'utf8').split('\n').filter((l) => l.includes('worktree remove'));
  assert.equal(removes.length, 1);
  assert.doesNotMatch(removes[0], /(^| )(--force|-f)( |$)/);
  assert.doesNotMatch(readFileSync(join(tools, 'wt-done.sh'), 'utf8'), /worktree\s+remove\s+(--force|-f)\b|branch\s+-[dD]\b/);
});

test('links into the link dirs are dropped once dangling', (ctx) => {
  const t = build(ctx);
  const wt = make(t);
  mkdirSync(join(t.T, 'links'));
  symlinkSync(wt, join(t.T, 'links', 'l'));
  const r = t.run('wt-done.sh', ['s-one', '--apply'], { CLEAN_SYMLINK_DIRS: join(t.T, 'links') });
  assert.equal(r.status, 0, r.out);
  assert.throws(() => lstatSync(join(t.T, 'links', 'l')));
});
