// tools/ruby-iseq-cache.rb: bin/test-js loads it into every child `ruby` (RUBYOPT=-r) so the validator's
// ~60 source files are parsed once per run, not once per test case. These tests pin the reasons it
// cannot change a result: an edited file is recompiled (the key is its full contents and real path), a
// damaged entry or an unusable directory falls back to Ruby's own loader without crashing, __FILE__,
// __dir__, line numbers, encodings, magic comments, compile flags, warnings, Coverage and a seeded rand
// sequence are unchanged, nothing is printed, BE_ISEQ_CACHE=0 turns it off, bin/test-js keeps the cache
// private to one run, and the full validator's output is byte-identical with and without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, writeFileSync, readdirSync, readFileSync, rmSync, chmodSync, mkdirSync, existsSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const HOOK = join(root, 'tools/ruby-iseq-cache.rb');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

// A child env with only this test's hook settings (bin/test-js's own RUBYOPT and cache dir removed).
function envFor(cacheDir, extra = {}) {
  const env = plainRubyEnv();
  delete env.BE_ISEQ_CACHE_DIR; delete env.BE_ISEQ_CACHE;
  if (cacheDir) { env.BE_ISEQ_CACHE_DIR = cacheDir; env.RUBYOPT = `-r${HOOK}`; }
  return { ...env, LANG: 'C.UTF-8', ...extra };
}
function rb(args, env, opts = {}) {
  const r = rubySync(args, { encoding: 'utf8', env, maxBuffer: 64 << 20, ...opts });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}
const entries = (d) => (existsSync(d) ? readdirSync(d).filter((n) => !n.endsWith('.tmp')) : []);

function sandbox() {
  const T = mkdtempSync(join(tmpdir(), 'iseq-cache-test-'));
  const cache = join(T, 'cache');
  mkdirSync(cache, { mode: 0o700 }); chmodSync(cache, 0o700);
  return { T, cache, lib: join(T, 'lib.rb'), done: () => rmSync(T, { recursive: true, force: true }) };
}

const LIB = `# frozen_string_literal: true
module L
  def self.where = [__FILE__, __dir__, __LINE__, __method__.to_s, caller_locations(0, 1)[0].lineno]
  def self.frozen? = 'x'.frozen?
  def self.enc = ['é'.encoding.to_s, 'é' == "\u00e9", '✓'.bytesize]
  def self.answer = 41
end
`.replace(/def self\.(\w+\??) = (.+)/g, 'def self.$1; $2; end');
const MAIN = (lib) => ['-e', `require ${JSON.stringify(lib)}; p L.where, L.frozen?, L.enc, L.answer`];

test('cached and uncached runs print the same __FILE__, __dir__, line numbers, string encodings and magic-comment behaviour', { skip }, () => {
  const s = sandbox();
  try {
    writeFileSync(s.lib, LIB);
    const plain = rb(MAIN(s.lib), envFor(null));
    const cold = rb(MAIN(s.lib), envFor(s.cache));
    const warm = rb(MAIN(s.lib), envFor(s.cache));
    assert.equal(plain.status, 0, plain.stderr);
    assert.ok(entries(s.cache).length > 0, 'the first run wrote cache entries');
    for (const r of [cold, warm]) {
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.stdout, plain.stdout);
      assert.equal(r.stderr, plain.stderr, 'the hook prints nothing');
    }
    assert.match(plain.stdout, /\btrue\n\["UTF-8", true, 3\]\n41\n$/);
  } finally { s.done(); }
});

test('an edited file is recompiled: the warm cache never serves the old code', { skip }, () => {
  const s = sandbox();
  try {
    writeFileSync(s.lib, LIB);
    assert.match(rb(MAIN(s.lib), envFor(s.cache)).stdout, /\n41\n$/);
    assert.match(rb(MAIN(s.lib), envFor(s.cache)).stdout, /\n41\n$/);
    // Same length, same path, same mtime second: only the contents differ.
    writeFileSync(s.lib, LIB.replace('41', '42'));
    const r = rb(MAIN(s.lib), envFor(s.cache));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /\n42\n$/);
  } finally { s.done(); }
});

test('a corrupt or truncated entry falls back to Ruby\'s own loader with the same output', { skip }, () => {
  const s = sandbox();
  try {
    writeFileSync(s.lib, LIB);
    const want = rb(MAIN(s.lib), envFor(null));
    rb(MAIN(s.lib), envFor(s.cache));
    const names = entries(s.cache);
    assert.ok(names.length > 0);
    names.forEach((n, i) => writeFileSync(join(s.cache, n), i % 2 ? '' : 'not an iseq binary'));
    const r = rb(MAIN(s.lib), envFor(s.cache));
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, want.stdout);
    assert.equal(r.stderr, want.stderr);
  } finally { s.done(); }
});

test('a syntax error is reported exactly as without the cache', { skip }, () => {
  const s = sandbox();
  try {
    writeFileSync(s.lib, 'module L\n  def broken(\nend\n');
    const want = rb(['-e', `require ${JSON.stringify(s.lib)}`], envFor(null));
    const got = rb(['-e', `require ${JSON.stringify(s.lib)}`], envFor(s.cache));
    assert.notEqual(want.status, 0);
    assert.equal(got.status, want.status);
    assert.equal(got.stderr, want.stderr);
  } finally { s.done(); }
});

test('an unwritable cache directory, or BE_ISEQ_CACHE=0, leaves Ruby loading files itself', { skip }, () => {
  const s = sandbox();
  try {
    writeFileSync(s.lib, LIB);
    const want = rb(MAIN(s.lib), envFor(null));
    chmodSync(s.cache, 0o500);
    try {
      const r = rb(MAIN(s.lib), envFor(s.cache));
      assert.equal(r.stdout, want.stdout); assert.equal(r.stderr, want.stderr); assert.equal(r.status, 0);
    } finally { chmodSync(s.cache, 0o700); }
    const off = join(s.T, 'off');
    const r = rb(MAIN(s.lib), envFor(off, { BE_ISEQ_CACHE: '0' }));
    assert.equal(r.stdout, want.stdout);
    assert.equal(existsSync(off), false, 'BE_ISEQ_CACHE=0 writes nothing');
  } finally { s.done(); }
});

test('the full validator prints the same report, byte for byte, with and without a warm cache', { skip }, () => {
  const s = sandbox();
  try {
    // A real scenario with no ink of its own, so the validator compiles nothing into the tree.
    const sc = join(root, 'scenarios/title-screen-demo/scenario.json.erb');
    assert.ok(existsSync(sc), 'fixture scenario is present');
    const args = [join(root, 'scripts/validate_scenario.rb'), sc];
    const want = rb(args, envFor(null), { cwd: root });
    rb(args, envFor(s.cache), { cwd: root });
    const got = rb(args, envFor(s.cache), { cwd: root });
    assert.ok(entries(s.cache).length > 50, `the validator's files were cached (${entries(s.cache).length})`);
    assert.equal(got.status, want.status);
    assert.equal(got.stdout, want.stdout);
    assert.equal(got.stderr, want.stderr);
  } finally { s.done(); }
});

test('a truncated or bit-flipped real entry is refused by its checksum: same output, no crash', { skip }, () => {
  const s = sandbox();
  try {
    writeFileSync(s.lib, LIB);
    const want = rb(MAIN(s.lib), envFor(null));
    rb(MAIN(s.lib), envFor(s.cache));
    const name = entries(s.cache).find((n) => readFileSync(join(s.cache, n)).length > 400);
    assert.ok(name, 'a real entry was written');
    const good = readFileSync(join(s.cache, name));
    const damaged = [good.subarray(0, Math.floor(good.length / 2)), good.subarray(0, good.length - 1)];
    for (let k = 0; k < 12; k++) {
      const b = Buffer.from(good);
      for (let j = 0; j < 3; j++) { const at = 64 + ((k * 7919 + j * 104729) % (b.length - 64)); b[at] ^= 0x5a; }
      damaged.push(b);
    }
    for (const bytes of damaged) {
      entries(s.cache).forEach((n) => writeFileSync(join(s.cache, n), bytes));
      const r = rb(MAIN(s.lib), envFor(s.cache));
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.stdout, want.stdout);
      assert.equal(r.stderr, want.stderr);
    }
  } finally { s.done(); }
});

test('a directory others can write is not used', { skip }, () => {
  const s = sandbox();
  try {
    writeFileSync(s.lib, LIB);
    chmodSync(s.cache, 0o777);
    const r = rb(MAIN(s.lib), envFor(s.cache));
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(entries(s.cache), []);
  } finally { s.done(); }
});

test('a symlink retargeted to another tree loads that tree\'s files, as Ruby does', { skip }, () => {
  const s = sandbox();
  try {
    for (const t of ['A', 'B']) {
      mkdirSync(join(s.T, t));
      writeFileSync(join(s.T, t, 'f.rb'), 'require_relative "g"\n');
      writeFileSync(join(s.T, t, 'g.rb'), `G = "from ${t}"\n`);
    }
    const link = join(s.T, 'L');
    const run = () => rb(['-e', `require ${JSON.stringify(join(link, 'f.rb'))}; puts G`], envFor(s.cache)).stdout;
    symlinkSync(join(s.T, 'A'), link);
    assert.equal(run(), 'from A\n');
    rmSync(link); symlinkSync(join(s.T, 'B'), link);
    assert.equal(run(), 'from B\n');
  } finally { s.done(); }
});

test('compile flags, warnings, Coverage and a seeded rand sequence match plain Ruby, cold and warm', { skip }, () => {
  const s = sandbox();
  try {
    // A clean file (cached) for the flag, rand and Coverage cases; a file with parse warnings for the last.
    writeFileSync(s.lib, 'S = "abc"\nT = [1, 2].map { |x| x * 2 }\n');
    const req = `require ${JSON.stringify(s.lib)}`;
    const cases = [
      [['-e', `${req}; p S.frozen?`]],
      [['--enable=frozen-string-literal', '-e', `${req}; p S.frozen?`]],
      [['-rcoverage', '-e', `Coverage.start; ${req}; p Coverage.result.select { |k, _| k.end_with?('lib.rb') }.values`]],
    ];
    for (const [args] of cases) {
      const want = rb(args, envFor(null));
      for (const label of ['cold', 'warm']) {
        const got = rb(args, envFor(s.cache));
        assert.equal(got.stdout, want.stdout, `${label} ${args.join(' ')}`);
        assert.equal(got.stderr, want.stderr, `${label} ${args.join(' ')}`);
      }
    }
    assert.ok(entries(s.cache).length > 0, 'the clean file was cached, so the warm runs above used the cache');
    // A cache miss (an entry written) must not draw from the seeded rand sequence: a file of its own, so the
    // first run below is a real miss.
    const rnd = join(s.T, 'rnd.rb');
    writeFileSync(rnd, 'R = 1\n');
    const seeded = ['-e', `srand(1); require ${JSON.stringify(rnd)}; p rand(1000)`];
    const swant = rb(seeded, envFor(null)).stdout;
    const before = entries(s.cache).length;
    assert.equal(rb(seeded, envFor(s.cache)).stdout, swant, 'cold: same rand value');
    assert.ok(entries(s.cache).length > before, 'the cold run wrote an entry');
    assert.equal(rb(seeded, envFor(s.cache)).stdout, swant, 'warm: same rand value');
    const warned = join(s.T, 'warned.rb');
    writeFileSync(warned, 'X = { a: 1, a: 2 }\nif (y = 1) then end\n');
    const wreq = ['-e', `require ${JSON.stringify(warned)}`];
    const wwant = rb(wreq, envFor(null));
    assert.match(wwant.stderr, /key :a is duplicated/);
    for (const label of ['cold', 'warm']) assert.equal(rb(wreq, envFor(s.cache)).stderr, wwant.stderr, `${label}: warnings print as without the cache`);
    // A -W0 run compiles silently, so it may cache; a later -w run must still print its warnings.
    const quiet = join(s.T, 'quiet.rb');
    writeFileSync(quiet, 'Q = { b: 1, b: 2 }\n');
    const qreq = (flag) => [flag, '-e', `require ${JSON.stringify(quiet)}`];
    assert.equal(rb(qreq('-W0'), envFor(s.cache)).stderr, '', '-W0 prints nothing');
    const qwant = rb(qreq('-w'), envFor(null));
    assert.match(qwant.stderr, /key :b is duplicated/);
    assert.equal(rb(qreq('-w'), envFor(s.cache)).stderr, qwant.stderr, '-w after a -W0 run: same warnings');
    // A non-UTF-8 source under a non-ASCII path is still cached and runs the same.
    const odd = join(s.T, 'café.rb');
    writeFileSync(odd, Buffer.concat([Buffer.from('# encoding: iso-8859-1\nL = "'), Buffer.from([0xe9]), Buffer.from('".bytesize\n')]));
    const oreq = ['-e', `require ${JSON.stringify(odd)}; p L`];
    const owant = rb(oreq, envFor(null)).stdout;
    const obefore = entries(s.cache).length;
    for (const label of ['cold', 'warm']) assert.equal(rb(oreq, envFor(s.cache)).stdout, owant, `${label}: latin-1 file under a non-ASCII path`);
    assert.ok(entries(s.cache).length > obefore, 'the latin-1 file was cached');
  } finally { s.done(); }
});

test('bin/test-js: child ruby gets the hook and a private 0700 cache inside the run, gone after; BE_ISEQ_CACHE=0 skips it', { skip }, () => {
  const s = sandbox();
  try {
    const probe = join(s.T, 'probe.test.mjs');
    const report = join(s.T, 'report.json');
    writeFileSync(probe, `import { spawnSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';
const r = spawnSync('ruby', ['-e', 'print defined?(BreakEscapeIseqCache) ? "on" : "off"'], { encoding: 'utf8' });
const d = process.env.BE_ISEQ_CACHE_DIR;
writeFileSync(${JSON.stringify(report)}, JSON.stringify({ hook: r.stdout, err: r.stderr, dir: d || null, mode: d ? (statSync(d).mode & 0o777) : null }));
`);
    const env = envFor(null);
    const run = (extra) => {
      const r = spawnSync(join(root, 'bin/test-js'), [probe], { encoding: 'utf8', cwd: root, env: { ...env, ...extra } });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      return JSON.parse(readFileSync(report, 'utf8'));
    };
    const on = run({});
    assert.equal(on.hook, 'on'); assert.equal(on.err, ''); assert.equal(on.mode, 0o700);
    assert.equal(existsSync(on.dir), false, 'the cache is removed when bin/test-js exits');
    const off = run({ BE_ISEQ_CACHE: '0' });
    assert.equal(off.hook, 'off'); assert.equal(off.dir, null);
  } finally { s.done(); }
});
