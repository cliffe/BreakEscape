// test/js/helpers/ruby-preload.mjs runs `ruby -e` validator scripts in a fork of a warm ruby. These checks hold
// it to what a fresh `spawnSync('ruby', ['-e', script])` gives: the same status, signal, stdout and stderr, each
// case in its own process, and a real spawn for anything outside its pattern or when the server is gone.
// Run with: node test/js/ruby-preload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { rubySync, serverPids, stats } from './helpers/ruby-preload.mjs';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const REQ = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}\n`;
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
if (skip && process.env.CI) test('ruby is available (required under CI)', () => assert.fail('ruby not found'));

const base = () => ({ encoding: 'utf8', env: plainRubyEnv() });
const view = (r) => ({ status: r.status, signal: r.signal, stdout: r.stdout, stderr: r.stderr, error: r.error?.code });

// Runs the script both ways and returns the warm result; fails if the warm path was not taken.
function same(script, extra = {}, { warm = true } = {}) {
  const opts = { ...base(), ...extra };
  const real = spawnSync('ruby', ['-e', script], opts);
  const before = stats.warm;
  const got = rubySync(['-e', script], opts);
  assert.deepEqual(view(got), view(real));
  assert.equal(stats.warm - before, warm ? 1 : 0, warm ? 'expected the warm path' : 'expected a real spawn');
  return got;
}

test('output, exit status and stdin match a real ruby -e', { skip }, () => {
  same(`${REQ}puts JSON.generate(ok: 1)`);
  same(`${REQ}j = JSON.parse($stdin.read); puts j['a'] * 2`, { input: '{"a":21}' });
  same(`${REQ}p $stdin.read`);
  same(`${REQ}warn 'w'; $stderr.write 'x'; exit 3`);
  same(`${REQ}abort 'nope'`);
  same(`${REQ}print 'x'; exit!(4)`);
  same(`${REQ}system('echo from-subprocess'); $stdout.flush; puts 'after'`);
  same(`${REQ}puts __FILE__, $0, ARGV.inspect`);
  same(`${REQ}print "\\xff\\x00"`, { encoding: 'buffer' });
});

test('an uncaught exception reads as it does from ruby -e, backtrace included', { skip }, () => {
  same(`${REQ}raise ArgumentError, 'bad thing'`);
  same(`${REQ}def f\n  raise 'deep'\nend\nf`);
  same(`${REQ}[1].each { |x| raise "in block #{x}" }`);
});

test('a script that does not compile reports the syntax error as ruby -e does', { skip }, () => {
  same(`${REQ}puts (1`);
});

test('env and cwd are the call\'s own', { skip }, () => {
  same(`${REQ}puts ENV['P8_PROBE'].inspect, ENV.key?('RUBYOPT')`, { env: { ...plainRubyEnv(), P8_PROBE: 'yes' } });
  same(`${REQ}puts ENV['P8_PROBE'].inspect`);
  same(`${REQ}puts Dir.pwd`, { cwd: tmpdir() });
});

test('each case is its own process: globals, ENV and constants do not carry over', { skip }, () => {
  for (let i = 0; i < 2; i++) {
    const r = same(`${REQ}$p8 ||= 0; $p8 += 1; ENV['P8_LEAK'] ||= 'set'; P8_CONST = 1 unless defined?(P8_CONST); puts $p8`);
    assert.equal(r.stdout.trim(), '1');
  }
  same(`${REQ}puts ENV['P8_LEAK'].inspect`);
});

test('a failing case does not hide the next one', { skip }, () => {
  const bad = same(`${REQ}raise 'case one broke'`);
  assert.match(bad.stderr, /case one broke/);
  const good = same(`${REQ}puts 'case two ran'`);
  assert.equal(good.stdout, 'case two ran\n');
});

test('output over maxBuffer fails as spawnSync does (ENOBUFS)', { skip }, () => {
  // Whether spawnSync also kills the child (status null, SIGTERM) depends on timing; the error is what tests see.
  const opts = { ...base(), maxBuffer: 1024 };
  const real = spawnSync('ruby', ['-e', `${REQ}print 'a' * 5000`], opts);
  const got = rubySync(['-e', `${REQ}print 'a' * 5000`], opts);
  for (const r of [real, got]) assert.equal(r.error?.code, 'ENOBUFS');
});

test('calls outside the pattern are real spawns', { skip }, () => {
  same('puts 1', {}, { warm: false }); // no validator require
  same(`${REQ}puts 1`, { timeout: 30_000 }, { warm: false }); // an option the warm path does not take
  const before = stats.warm;
  assert.equal(rubySync(['--version'], base()).status, 0);
  assert.equal(rubySync(['-rerb', '-e', `${REQ}puts 1`], base()).stdout, '1\n');
  assert.equal(stats.warm, before);
});

test('RUBY_PRELOAD=0 turns it off', { skip }, () => {
  process.env.RUBY_PRELOAD = '0';
  try { same(`${REQ}puts 1`, {}, { warm: false }); } finally { delete process.env.RUBY_PRELOAD; }
});

test('a server that dies is replaced by real spawns, with the right result', { skip }, () => {
  same(`${REQ}puts 1`); // make sure one is running
  const pids = serverPids();
  assert.ok(pids.length > 0);
  for (const pid of pids) process.kill(pid, 'SIGKILL');
  spawnSync('sleep', ['0.2']);
  const r = same(`${REQ}puts 'still right'`, {}, { warm: false });
  assert.equal(r.stdout, 'still right\n');
});

test('a server that dies during a call gives a real spawn\'s result, not a hang', { skip }, () => {
  // A dead server is not restarted, so this test takes its own (an extra LC_ variable is a new start-up key).
  const opts = { encoding: 'utf8', env: { ...plainRubyEnv(), LC_P8_PROBE: '1' } };
  const before = new Set(serverPids());
  assert.equal(rubySync(['-e', `${REQ}puts 1`], opts).stdout, '1\n');
  const pid = serverPids().find((p) => !before.has(p));
  assert.ok(pid, 'a new server for the new key');
  // Kill it while the next call is waiting on it; spawn returns at once and the kill runs while this call blocks.
  spawn('sh', ['-c', `sleep 0.5; kill -9 ${pid}`], { detached: true, stdio: 'ignore' }).unref();
  const coldBefore = stats.cold;
  const r = rubySync(['-e', `${REQ}sleep 2; puts 'finished'`], opts);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, 'finished\n');
  assert.equal(stats.cold - coldBefore, 1, 'the case was re-run as a real spawn');
});
