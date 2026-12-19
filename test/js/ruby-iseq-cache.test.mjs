// tools/ruby-iseq-cache.rb: bin/test-js loads it into every child `ruby` (RUBYOPT=-r) so the validator's
// ~60 source files are parsed once per run, not once per test case. These tests pin the reasons it
// cannot change a result: an edited file is recompiled (the key is its full contents), a bad entry or
// an unwritable directory falls back to Ruby's own loader, __FILE__/__dir__/line numbers and magic
// comments are unchanged, nothing is printed, BE_ISEQ_CACHE=0 turns it off, and the full validator's
// output on a real scenario is byte-identical with and without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, writeFileSync, readdirSync, readFileSync, rmSync, chmodSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const HOOK = join(root, 'tools/ruby-iseq-cache.rb');
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';

// A child env with only this test's hook settings (bin/test-js's own RUBYOPT and cache dir removed).
function envFor(cacheDir, extra = {}) {
  const env = plainRubyEnv();
  delete env.BE_ISEQ_CACHE_DIR; delete env.BE_ISEQ_CACHE;
  if (cacheDir) { env.BE_ISEQ_CACHE_DIR = cacheDir; env.RUBYOPT = `-r${HOOK}`; }
  return { ...env, LANG: 'C.UTF-8', ...extra };
}
function rb(args, env, opts = {}) {
  const r = spawnSync('ruby', args, { encoding: 'utf8', env, maxBuffer: 64 << 20, ...opts });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}
const entries = (d) => (existsSync(d) ? readdirSync(d).filter((n) => !n.endsWith('.tmp')) : []);

function sandbox() {
  const T = mkdtempSync(join(tmpdir(), 'iseq-cache-test-'));
  return { T, cache: join(T, 'cache'), lib: join(T, 'lib.rb'), done: () => rmSync(T, { recursive: true, force: true }) };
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
    mkdirSync(s.cache); chmodSync(s.cache, 0o500);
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

test('bin/test-js loads the hook after any RUBYOPT it was given, under the OS temp dir, and BE_ISEQ_CACHE=0 skips it', () => {
  const src = readFileSync(join(root, 'bin/test-js'), 'utf8');
  assert.match(src, /export BE_ISEQ_CACHE_DIR="\$\{BE_ISEQ_CACHE_DIR:-\$tmp\/be-iseq-cache-\$\(id -u\)\}"/);
  assert.match(src, /export RUBYOPT="\$\{RUBYOPT:\+\$RUBYOPT \}-r\$PWD\/tools\/ruby-iseq-cache\.rb"/);
  assert.match(src, /"\$\{BE_ISEQ_CACHE:-1\}" != 0/);
});
