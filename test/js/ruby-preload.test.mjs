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
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { rubySync, serverPids, startFailures, stats } from './helpers/ruby-preload.mjs';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const REQ = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}\n`;
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
if (skip && process.env.CI) test('ruby is available (required under CI)', () => assert.fail('ruby not found'));

const base = () => ({ encoding: 'utf8', env: plainRubyEnv() });

// GitHub CI's node job (no database, its own gem setup) may not be able to start the warm server. There, and
// only there, these tests skip and the reason shows what the server printed; anywhere else (trains, a local
// run) a server that cannot start fails them, because every rubySync call would then be a slow real spawn.
let warmSkip = skip;
if (!skip && process.env.CI) {
  const before = stats.warm;
  rubySync(['-e', `${REQ}nil`], base());
  if (stats.warm === before) {
    warmSkip = `the warm ruby server did not start under CI: ${JSON.stringify(startFailures.at(-1) ?? 'no reason recorded')}`;
    console.error(`::warning file=test/js/ruby-preload.test.mjs::${warmSkip.replace(/\n/g, '%0A')}`); // a GitHub annotation
  }
}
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

test('output, exit status and stdin match a real ruby -e', { skip: warmSkip }, () => {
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

test('an uncaught exception reads as it does from ruby -e, backtrace included', { skip: warmSkip }, () => {
  same(`${REQ}raise ArgumentError, 'bad thing'`);
  same(`${REQ}def f\n  raise 'deep'\nend\nf`);
  same(`${REQ}[1].each { |x| raise "in block #{x}" }`);
});

test('a script that does not compile reports the syntax error as ruby -e does', { skip: warmSkip }, () => {
  same(`${REQ}puts (1`);
});

test('env and cwd are the call\'s own', { skip: warmSkip }, () => {
  same(`${REQ}puts ENV['P8_PROBE'].inspect, ENV.key?('RUBYOPT')`, { env: { ...plainRubyEnv(), P8_PROBE: 'yes' } });
  same(`${REQ}puts ENV['P8_PROBE'].inspect`);
  same(`${REQ}puts Dir.pwd`, { cwd: tmpdir() });
});

test('each case is its own process: globals, ENV and constants do not carry over', { skip: warmSkip }, () => {
  for (let i = 0; i < 2; i++) {
    const r = same(`${REQ}$p8 ||= 0; $p8 += 1; ENV['P8_LEAK'] ||= 'set'; P8_CONST = 1 unless defined?(P8_CONST); puts $p8`);
    assert.equal(r.stdout.trim(), '1');
  }
  same(`${REQ}puts ENV['P8_LEAK'].inspect`);
});

test('a failing case does not hide the next one', { skip: warmSkip }, () => {
  const bad = same(`${REQ}raise 'case one broke'`);
  assert.match(bad.stderr, /case one broke/);
  const good = same(`${REQ}puts 'case two ran'`);
  assert.equal(good.stdout, 'case two ran\n');
});

test('an exception ends the case as ruby -e does: output flushed, at_exit run, signals kept', { skip: warmSkip }, () => {
  same(`${REQ}puts 'printed first'; raise 'boom'`);
  same(`${REQ}at_exit { puts 'at_exit ran' }; raise ArgumentError, 'x'`);
  same(`${REQ}raise Interrupt`);
  same(`${REQ}Process.kill(:TERM, $$); sleep 1`);
  same(`${REQ}def f; raise 'first'; end\nbegin; f; rescue; raise ArgumentError, 'second'; end`);
});

// Known differences, which no converted test relies on (each would also fail with RUBY_PRELOAD=0): __dir__ is
// "." rather than nil, so require_relative works from the working directory, and a backtrace the script reads itself says <compiled> and has the server's frames.
test('the script is read in the locale encoding, as ruby -e reads it', { skip: warmSkip }, () => {
  same(`${REQ}p 'é'.encoding`);
  same(`${REQ}p 'é'`, { env: { ...plainRubyEnv(), LANG: 'C', LC_ALL: 'C' } });
});

test('the suite\'s own environment (bin/test-js RUBYOPT, bundler) still goes warm', { skip: warmSkip }, () => {
  same(`${REQ}puts ENV['RUBYOPT'].to_s.length >= 0`, { env: process.env });
  same(`${REQ}raise 'under the suite env'`, { env: process.env });
});

test('anything printed while the validator loads sends the calls to real spawns', { skip: warmSkip }, () => {
  const noisy = join(mkdtempSync(join(tmpdir(), 'p8-noise-')), 'noise.rb');
  writeFileSync(noisy, "warn 'printed at load time'\n");
  const env = { ...plainRubyEnv(), RUBYOPT: `-r${noisy}` };
  const r = same(`${REQ}puts 'ran'`, { env }, { warm: false });
  assert.match(r.stderr, /printed at load time/);
  same(`${REQ}puts 'ran again'`, { env }, { warm: false });
});

test('a script that loads a validator part first, or a ruby that cannot start, gets a real spawn', { skip: warmSkip }, async () => {
  same(`require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}\n${REQ}puts 'order'`, {}, { warm: false });
  same(`${REQ}puts 'no ruby'`, { env: { ...plainRubyEnv(), PATH: '/nonexistent' } }, { warm: false });
  const other = mkdtempSync(join(tmpdir(), 'p8-other-checkout-'));
  mkdirSync(join(other, 'scripts'));
  writeFileSync(join(other, 'scripts/validate_scenario.rb'), "puts 'the other copy'\n");
  same(`require ${JSON.stringify(join(other, 'scripts/validate_scenario.rb'))}\nputs 1`, {}, { warm: false });
  await new Promise((r) => setTimeout(r, 100)); // the failed server spawn reports its error after the call returns
});

test('output over maxBuffer fails as spawnSync does (ENOBUFS)', { skip: warmSkip }, () => {
  // Whether spawnSync also kills the child (status null, SIGTERM) depends on timing; the error is what tests see.
  const opts = { ...base(), maxBuffer: 1024 };
  const real = spawnSync('ruby', ['-e', `${REQ}print 'a' * 5000`], opts);
  const got = rubySync(['-e', `${REQ}print 'a' * 5000`], opts);
  for (const r of [real, got]) assert.equal(r.error?.code, 'ENOBUFS');
});

test('calls outside the pattern are real spawns', { skip: warmSkip }, () => {
  same('puts 1', {}, { warm: false }); // no validator require
  same(`${REQ}puts 1`, { timeout: 30_000 }, { warm: false }); // an option the warm path does not take
  const before = stats.warm;
  assert.equal(rubySync(['--version'], base()).status, 0);
  assert.equal(rubySync(['-rerb', '-e', `${REQ}puts 1`], base()).stdout, '1\n');
  assert.equal(stats.warm, before);
});

test('RUBY_PRELOAD=0 turns it off', { skip: warmSkip }, () => {
  process.env.RUBY_PRELOAD = '0';
  try { same(`${REQ}puts 1`, {}, { warm: false }); } finally { delete process.env.RUBY_PRELOAD; }
});

test('a server that dies is replaced by real spawns, with the right result', { skip: warmSkip }, () => {
  same(`${REQ}puts 1`); // make sure one is running
  const pids = serverPids();
  assert.ok(pids.length > 0);
  for (const pid of pids) process.kill(pid, 'SIGKILL');
  spawnSync('sleep', ['0.2']);
  const r = same(`${REQ}puts 'still right'`, {}, { warm: false });
  assert.equal(r.stdout, 'still right\n');
});

test('a server that dies during a call gives a real spawn\'s result, not a hang', { skip: warmSkip }, async () => {
  // A dead server is not restarted, so this test takes its own (an extra LC_ variable is a new start-up key).
  const opts = { encoding: 'utf8', env: { ...plainRubyEnv(), LC_P8_PROBE: '1' } };
  const before = new Set(serverPids());
  assert.equal(rubySync(['-e', `${REQ}puts 1`], opts).stdout, '1\n');
  const pid = serverPids().find((p) => !before.has(p));
  assert.ok(pid, 'a new server for the new key');
  // Kill it while the next call is waiting on it; spawn returns at once and the kill runs while this call blocks.
  spawn('sh', ['-c', `sleep 0.5; kill -9 ${pid}`], { detached: true, stdio: 'ignore' }).unref();
  const coldBefore = stats.cold;
  const ran = join(mkdtempSync(join(tmpdir(), 'p8-ran-')), 'ran');
  const r = rubySync(['-e', `${REQ}sleep 2; File.write(${JSON.stringify(ran)}, 'x', mode: 'a'); puts 'finished'`], opts);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, 'finished\n');
  assert.equal(stats.cold - coldBefore, 1, 'the case was re-run as a real spawn');
  // The fork that was running the case goes with its server, so the case ran once, not twice at the same time.
  await new Promise((res) => setTimeout(res, 500));
  assert.equal(readFileSync(ran, 'utf8'), 'x');
});

test('the warm ruby goes away with its test process: normal exit, a crash, SIGTERM, SIGKILL, killed mid-case', { skip: warmSkip }, async () => {
  const { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } = await import('node:fs');
  const T = mkdtempSync(join(tmpdir(), 'ruby-preload-orphan-'));
  const helper = new URL('./helpers/ruby-preload.mjs', import.meta.url).href;
  const gone = (pid) => {
    try { process.kill(pid, 0); } catch { return true; }
    try { return /^\S+ \(.*\) Z/s.test(readFileSync(`/proc/${pid}/stat`, 'utf8')); } catch { return true; }
  };
  try {
    for (const end of ['exit', 'throw', 'SIGTERM', 'SIGKILL', 'mid-case']) {
      const script = join(T, `${end}.mjs`);
      writeFileSync(script, `import { rubySync, serverPids } from ${JSON.stringify(helper)};
const r = rubySync(['-e', ${JSON.stringify(`${REQ}puts 1`)}], { encoding: 'utf8' });
if (r.stdout !== '1\\n') process.exit(9);
console.log(JSON.stringify(serverPids()));
if (${JSON.stringify(end)} === 'throw') throw new Error('crash on purpose');
if (${JSON.stringify(end)} === 'mid-case') rubySync(['-e', ${JSON.stringify(`${REQ}sleep 60`)}]); // killed during this
if (${JSON.stringify(end)}.startsWith('SIG')) setInterval(() => {}, 1000); // wait to be killed
`);
      const child = spawn(process.execPath, [script], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      const pids = await new Promise((resolveP, reject) => {
        child.stdout.on('data', (d) => {
          out += d;
          if (out.includes('\n')) resolveP(JSON.parse(out.split('\n')[0]));
        });
        child.on('exit', () => setTimeout(() => (out.includes('\n') ? null : reject(new Error(`${end}: no pid line`))), 50));
      });
      assert.equal(pids.length, 1, `${end}: one server`);
      // ruby server.rb DIR PARENT PRELOAD; after 'exit' or 'throw' the server may already be gone.
      let dir = null;
      try { dir = readFileSync(`/proc/${pids[0]}/cmdline`, 'utf8').split('\0')[2]; } catch { /* gone */ }
      if (end === 'mid-case') await new Promise((r) => setTimeout(r, 500));
      if (end.startsWith('SIG') || end === 'mid-case') child.kill(end === 'mid-case' ? 'SIGKILL' : end);
      if (end.startsWith('SIG')) assert.ok(dir, `${end}: the server's dir`);
      await new Promise((r) => (child.exitCode !== null || child.signalCode !== null ? r() : child.on('exit', r)));
      const until = Date.now() + 5000;
      while (!gone(pids[0]) && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
      assert.ok(gone(pids[0]), `${end}: warm ruby ${pids[0]} still running after its test process ended`);
      const groupGone = () => { try { process.kill(-pids[0], 0); return false; } catch { return true; } };
      while (!groupGone() && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
      assert.ok(groupGone(), `${end}: a case of warm ruby ${pids[0]} still running`);
      while (dir && existsSync(dir) && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
      assert.ok(!dir || !existsSync(dir), `${end}: ${dir} left behind`);
    }
  } finally {
    rmSync(T, { recursive: true, force: true });
  }
});
