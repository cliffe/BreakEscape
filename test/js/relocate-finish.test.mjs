// tools/relocate-to-data-finish.sh against a throwaway tree. The tool only
// accepts copies under /data/, so these tests run only where /data is
// writable; elsewhere they skip.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, writeFileSync, symlinkSync, existsSync, rmSync, readFileSync, accessSync, constants,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools', 'relocate-to-data-finish.sh');
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
let dataOk = true;
try { accessSync('/data', constants.W_OK); } catch { dataOk = false; }

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', env, ...opts });
  if (opts.check !== false && r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} -> ${r.status}\n${r.stdout}\n${r.stderr}`);
  return r;
}
const git = (cwd, ...a) => sh('git', ['-C', cwd, ...a]).stdout.trim();
const run = (...a) => sh('bash', [tool, ...a], { check: false });

// home/<name> -> data/<name> (the live copy), home/<name>.moved-to-data (the
// leftover, cloned before the live copy moved on).
function build(ctx) {
  const T = mkdtempSync(join('/data', 'tmp-relocate-test-'));
  ctx.after(() => rmSync(T, { recursive: true, force: true }));
  const home = join(T, 'home'); const data = join(T, 'data');
  mkdirSync(home); mkdirSync(data);
  const live = join(data, 'repo');
  sh('git', ['init', '-q', live]);
  writeFileSync(join(live, '.gitignore'), 'log/\n');
  writeFileSync(join(live, 'a.txt'), 'one\n');
  git(live, 'add', '.'); git(live, 'commit', '-qm', 'first');
  const old = join(home, 'repo.moved-to-data');
  sh('git', ['clone', '-q', live, old]);
  symlinkSync(live, join(home, 'repo'));
  // The live copy moves on: a new commit and an edited tracked file.
  writeFileSync(join(live, 'a.txt'), 'two\n');
  git(live, 'commit', '-qam', 'second');
  writeFileSync(join(live, 'a.txt'), 'three\n');
  // Fetch the clone's objects back so its origin refs resolve in live.
  git(live, 'fetch', '-q', old, '+refs/heads/*:refs/remotes/old/*');
  return { T, home, data, live, old, rescue: join(T, 'data', 'rescue') };
}

test('plain mode refuses a leftover whose copy has moved on', { skip: !dataOk && 'no writable /data' }, (ctx) => {
  const { old } = build(ctx);
  const r = run('--apply', old);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /copy differs/);
  assert.ok(existsSync(old));
});

test('superseded mode: rescue then remove; refuses unpushed commits and edits', { skip: !dataOk && 'no writable /data' }, (ctx) => {
  const { old, rescue, live } = build(ctx);
  // Untracked and ignored files that exist only in the leftover.
  writeFileSync(join(old, 'notes.md'), 'mine\n');
  mkdirSync(join(old, 'log')); writeFileSync(join(old, 'log', 'x.log'), 'L\n');
  sh('mkfifo', [join(old, 'log', 'pipe')]);

  // A tracked edit blocks it.
  writeFileSync(join(old, 'a.txt'), 'edited\n');
  let r = run('--superseded', rescue, old);
  assert.equal(r.status, 1); assert.match(r.stdout, /changes to tracked files/);
  git(old, 'checkout', '--', 'a.txt');

  // A commit not in the live copy blocks it.
  writeFileSync(join(old, 'b.txt'), 'b\n'); git(old, 'add', 'b.txt'); git(old, 'commit', '-qm', 'local');
  r = run('--superseded', rescue, old);
  assert.equal(r.status, 1); assert.match(r.stdout, /1 commit\(s\) not in/);
  git(live, 'fetch', '-q', old, '+refs/heads/*:refs/remotes/old/*');

  // Without the rescue copy it refuses and deletes nothing.
  r = run('--apply', '--superseded', rescue, old);
  assert.equal(r.status, 1); assert.match(r.stdout, /missing \(add --rescue\)/);
  assert.ok(existsSync(old));

  // Dry run with --rescue copies but keeps the leftover.
  r = run('--superseded', rescue, '--rescue', old);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /COPIED 2 file/);
  assert.match(r.stdout, /WOULD remove/);
  assert.equal(readFileSync(join(rescue, 'notes.md'), 'utf8'), 'mine\n');
  assert.ok(existsSync(join(rescue, 'log', 'x.log')));
  assert.ok(existsSync(old));

  // A rescued file changed later in the leftover blocks it again.
  writeFileSync(join(old, 'notes.md'), 'changed\n');
  r = run('--apply', '--superseded', rescue, old);
  assert.equal(r.status, 1); assert.match(r.stdout, /not yet in/);
  writeFileSync(join(old, 'notes.md'), 'mine\n');

  r = run('--apply', '--superseded', rescue, old);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /REMOVED .* other file\(s\) kept in/);
  assert.ok(!existsSync(old));
});

test('superseded mode refuses a rescue folder outside /data', (ctx) => {
  const T = mkdtempSync(join(tmpdir(), 'relocate-arg-'));
  ctx.after(() => rmSync(T, { recursive: true, force: true }));
  const r = run('--superseded', join(T, 'r'), join(T, 'x.moved-to-data'));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /under \/data/);
});
