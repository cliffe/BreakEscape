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
// The fake app has what hacktivity_boot.rb loads: config/boot, a redis library with the two
// private methods the guard patches, and rails/commands, which reports what it was given.
for (const dir of ['bin', 'config', 'lib/rails']) mkdirSync(join(app, dir), { recursive: true });
writeFileSync(join(app, 'bin/rails'), '');
writeFileSync(join(app, 'config/boot.rb'), "$LOAD_PATH.unshift File.expand_path('../lib', __dir__)\n");
writeFileSync(join(app, 'lib/redis.rb'), `class RedisClient
  private
  def ensure_connected; end
  def connect; end
end
`);
writeFileSync(join(app, 'lib/rails/commands.rb'), `puts Dir.pwd
puts "PGOPTIONS=#{ENV['PGOPTIONS']}"
puts "-"
puts "STANDALONE=#{ENV.fetch('BREAK_ESCAPE_STANDALONE', 'unset')}"
puts "GUARDED=#{RedisClient.include?(RedisWriteGuard)}"
ARGV.each { |a| puts "arg=#{a}" }
exit 3
`);

function verify(args) {
  const r = rubySync([script, ...args], { env: { ...PLAIN_RUBY_ENV, BREAK_ESCAPE_STANDALONE: 'true', PGOPTIONS: '', RBENV_VERSION: '2.7.8' }, encoding: 'utf8' });
  return { status: r.status, lines: r.stdout.trim().split('\n'), err: r.stderr };
}

test('--hacktivity runs the script in the Hacktivity app, read-only', () => {
  const { status, lines, err } = verify(['--access', '--hacktivity', app, '--log', 'some/session.jsonl', '126']);
  assert.equal(status, 3, err);
  assert.equal(lines[0], app);
  assert.match(lines[1], /^PGOPTIONS=.*-c default_transaction_read_only=on$/);
  assert.equal(lines[3], 'STANDALONE=unset');
  assert.equal(lines[4], 'GUARDED=true');
  assert.deepEqual(lines.slice(5), ['runner', script, '--access', '--log', resolve('some/session.jsonl'), '126'].map((a) => `arg=${a}`));
});

test('--hacktivity refuses a folder that is not a Rails app', () => {
  const { status, err } = verify(['--hacktivity', join(app, 'bin'), '126']);
  assert.equal(status, 1);
  assert.match(err, /no Hacktivity app at/);
});

// Tested on the function, since an rbenv shim resets RBENV_ROOT for the script above.
test('the running Ruby\'s rbenv bin folder is taken off PATH', () => {
  const r = rubySync(['-e', 'require ARGV[0]; e = HacktivityStore.child_env("RBENV_VERSION" => "2.7.8", "RBENV_ROOT" => "/r", "PATH" => "/r/versions/2.7.8/bin:/r/shims:/usr/bin"); puts e["PATH"]; puts e.key?("RBENV_VERSION")',
    join(root, 'tools/playtest/lib/hacktivity_store.rb')], { env: PLAIN_RUBY_ENV, encoding: 'utf8' });
  assert.equal(r.stdout.trim(), '/r/shims:/usr/bin\nfalse', r.stderr);
});

test('the child\'s ruby is looked up on the child\'s PATH', () => {
  const rbenv = mkdtempSync(join(tmpdir(), 'fake-rbenv-'));
  for (const [dir, says] of [['versions/9.9.9/bin', 'the caller\'s ruby'], ['shims', 'the app\'s ruby']]) {
    mkdirSync(join(rbenv, dir), { recursive: true });
    writeFileSync(join(rbenv, dir, 'ruby'), `#!/bin/sh\necho "${says.replace("'", '')} $1"\n`);
    chmodSync(join(rbenv, dir, 'ruby'), 0o755);
  }
  const code = 'require ARGV[0]; ENV["RBENV_ROOT"] = ARGV[2]; ENV["PATH"] = "#{ARGV[2]}/versions/9.9.9/bin:#{ARGV[2]}/shims:/usr/bin:/bin"; ' +
    'HacktivityStore.exec!(ARGV[1], "script.rb", [])';
  const r = rubySync(['-e', code, join(root, 'tools/playtest/lib/hacktivity_store.rb'), app, rbenv], { env: PLAIN_RUBY_ENV, encoding: 'utf8' });
  // `--` first: an rbenv shim would otherwise take the version from the boot file's folder.
  assert.equal(r.stdout.trim(), 'the apps ruby --', r.stderr);
});

// The real gems, so this needs the Ruby Hacktivity runs on; skipped where they are missing (CI).
function probe(mode) {
  return rubySync([join(root, 'test/js/fixtures/redis-guard-probe.rb'), join(root, 'tools/playtest/lib/redis_write_guard.rb'), mode],
    { env: { ...PLAIN_RUBY_ENV, RBENV_VERSION: process.env.HACKTIVITY_RUBY || '2.7.0' }, encoding: 'utf8', timeout: 60000 });
}

test('the guard keeps the Resque writes made at boot away from Redis', (t) => {
  const control = probe('control');
  if (control.status === 77 || /rbenv: version .* is not installed/.test(control.stderr)) return t.skip('no Redis and Resque gems');
  const before = JSON.parse(control.stdout);
  for (const command of ['srem', 'del', 'set']) assert.ok(before.received.includes(command), `control sends ${command}: ${control.stdout}`);
  const guarded = probe('guarded');
  assert.equal(guarded.status, 0, guarded.stderr);
  assert.deepEqual(JSON.parse(guarded.stdout), { connections: 0, received: [], errors: [] });
});
