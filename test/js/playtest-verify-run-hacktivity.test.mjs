// tools/playtest/verify-run.rb --hacktivity DIR: the script hands itself to the Hacktivity
// app's bin/rails with read-only Postgres sessions. A fake app stands in for Hacktivity and
// prints what it was given, so no Rails or database is needed.
// Run with: bin/test-js test/js/playtest-verify-run-hacktivity.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(root, 'tools/playtest/verify-run.rb');
const PLAIN_RUBY_ENV = { ...process.env, RUBYOPT: (process.env.RUBYOPT || '').replace(/-r\S*bundler\/setup\S*/g, '').trim() };

const app = realpathSync(mkdtempSync(join(tmpdir(), 'fake-hacktivity-')));
mkdirSync(join(app, 'bin'));
writeFileSync(join(app, 'bin/rails'), `#!/bin/sh
pwd
echo "PGOPTIONS=$PGOPTIONS"
echo "RBENV_VERSION=\${RBENV_VERSION-unset}"
echo "STANDALONE=\${BREAK_ESCAPE_STANDALONE-unset}"
for a in "$@"; do echo "arg=$a"; done
exit 3
`);
chmodSync(join(app, 'bin/rails'), 0o755);

function verify(args) {
  const r = rubySync([script, ...args], { env: { ...PLAIN_RUBY_ENV, BREAK_ESCAPE_STANDALONE: 'true', PGOPTIONS: '', RBENV_VERSION: '2.7.8' }, encoding: 'utf8' });
  return { status: r.status, lines: r.stdout.trim().split('\n'), err: r.stderr };
}

test('--hacktivity runs the script in the Hacktivity app, read-only', () => {
  const { status, lines, err } = verify(['--access', '--hacktivity', app, '--log', 'some/session.jsonl', '126']);
  assert.equal(status, 3, err);
  assert.equal(lines[0], app);
  assert.match(lines[1], /^PGOPTIONS=.*-c default_transaction_read_only=on$/);
  assert.equal(lines[2], 'RBENV_VERSION=unset');
  assert.equal(lines[3], 'STANDALONE=unset');
  assert.deepEqual(lines.slice(4), ['runner', script, '--access', '--log', resolve('some/session.jsonl'), '126'].map((a) => `arg=${a}`));
});

test('--hacktivity refuses a folder that is not a Rails app', () => {
  const { status, err } = verify(['--hacktivity', join(app, 'bin'), '126']);
  assert.equal(status, 1);
  assert.match(err, /no Hacktivity app at/);
});

// Tested on the function, since an rbenv shim resets RBENV_ROOT for the script above.
test('the running Ruby\'s rbenv bin folder is taken off PATH', () => {
  const r = rubySync(['-e', 'require ARGV[0]; e = HacktivityStore.child_env("RBENV_ROOT" => "/r", "PATH" => "/r/versions/2.7.8/bin:/r/shims:/usr/bin"); puts e["PATH"]',
    join(root, 'tools/playtest/lib/hacktivity_store.rb')], { env: PLAIN_RUBY_ENV, encoding: 'utf8' });
  assert.equal(r.stdout.trim(), '/r/shims:/usr/bin', r.stderr);
});
