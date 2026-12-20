// The docs tier (TO1 item 2): a doc that tests name but nothing reads (train-tier.sh NAMED_DOCS) is
// light plus the tests that name it, instead of full. Any mention outside a test file that is not
// pinned sends it back to full. Runs the real scripts against a throwaway git repo.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const top = join(here, '..', '..');
// The nested trains sort themselves against their own main: drop overrides exported for an outer train.
// node --test sets NODE_TEST_CONTEXT=child-v8 in its children; a nested bin/test-js that inherits it prints
// binary v8 output, so the summary gets no Files:/Failed: lines. Drop it too.
const { TRAIN_CHECK_TIER: _t, TRAIN_TIER_BASE: _b, MAPDRIFT_BASE: _m, SHELL_X: _s, NODE_TEST_CONTEXT: _c, TRAIN_CHECK_SKIP_RAILS: _sr, TRAIN_CHECK_SKIP_JS: _sj, TRAIN_CHECK_SKIP_CORPUS: _sc, TRAIN_TIER_GATE: _g, TRAIN_TIER_GATE_MAX_AGE: _ga, ...cleanEnv } = process.env;
const env = { ...cleanEnv, PATH: `${dirname(process.execPath)}:${process.env.PATH}` };
let root, repo;

function git(cwd, ...args) {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}
function put(rel, body = 'x') {
    mkdirSync(dirname(join(repo, rel)), { recursive: true });
    writeFileSync(join(repo, rel), body);
}
function commit(msg) { git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', msg); }
function tier(...files) {
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-tier.sh')], { cwd: repo, input: files.join('\n') + '\n', encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}
const PASSING = "import test from 'node:test';\ntest('ok', () => {});\n";

before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'train-tier-docs-')));
    repo = join(root, 'repo');
    mkdirSync(repo);
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    for (const s of ['train-tier.sh', 'train-check.sh']) put(`tools/playtest/${s}`, readFileSync(join(top, 'tools/playtest', s), 'utf8'));
    put('bin/test-js', readFileSync(join(top, 'bin/test-js'), 'utf8'));
    chmodSync(join(repo, 'bin/test-js'), 0o755);
    put('.gitignore', 'node_modules\n.bundle\n');
    put('AGENTS.md', 'rules');
    put('docs/IDEAS_BACKLOG.md', 'ideas');
    put('README_scenario_design.md', 'design');
    // The pinned mentions outside test files, as on main (comments and messages only).
    put('scripts/ink_runtime_check/dialoguelint.mjs', '// AGENTS.md rule\nconst note = "see AGENTS.md";\n');
    put('scripts/validate_scenario.rb', '# AGENTS.md "Playtest readiness"\n');
    put('tools/playtest/signin-fit.mjs', '// see AGENTS.md\n');
    put('test/js/names-agents.test.mjs', '// AGENTS.md: test against fixtures\n' + PASSING);
    put('test/js/names-backlog.test.mjs', '// docs/IDEAS_BACKLOG.md, "an idea"\n' + PASSING);
    put('test/js/reads-design.test.mjs', "// readFileSync('README_scenario_design.md')\n" + PASSING);
    put('test/js/other.test.mjs', PASSING);
    commit('base');
});
after(() => { rmSync(root, { recursive: true, force: true }); });

test('a named doc whose other mentions match the pin is docs', () => {
    assert.equal(tier('AGENTS.md'), 'docs 1 files: 0 voice audio, 0 video tool, 0 handover, 1 markdown; named docs: AGENTS.md');
    assert.equal(tier('docs/IDEAS_BACKLOG.md', 'docs/notes.md'), 'docs 2 files: 0 voice audio, 0 video tool, 0 handover, 2 markdown; named docs: docs/IDEAS_BACKLOG.md');
    assert.match(tier('AGENTS.md', 'tts_cache/m01/a.mp3'), /^docs 2 files: 1 voice audio, .*; named docs: AGENTS\.md$/);
});

test('a doc that is not in NAMED_DOCS stays full when a test names it', () => {
    assert.match(tier('README_scenario_design.md'), /^full README_scenario_design\.md is named by a test or script$/);
});

test('a named doc with a code file is full', () => {
    assert.match(tier('AGENTS.md', 'app/models/game.rb'), /^full app\/models\/game\.rb/);
});

test('a new mention outside a test file sends the named doc back to full', () => {
    put('scripts/reads_agents.rb', "File.read('AGENTS.md')\n");
    commit('reader');
    assert.match(tier('AGENTS.md'), /^full AGENTS\.md is named by a test or script$/);
    git(repo, 'rm', '-q', 'scripts/reads_agents.rb'); commit('drop reader');
    // An extra mention in a pinned file changes its count.
    put('scripts/validate_scenario.rb', '# AGENTS.md "Playtest readiness"\nREADME = File.read("AGENTS.md")\n');
    commit('second mention');
    assert.match(tier('AGENTS.md'), /^full AGENTS\.md is named by a test or script$/);
    put('scripts/validate_scenario.rb', '# AGENTS.md "Playtest readiness"\n');
    // A test helper (not a *.test.mjs) is not a test file, so it must be pinned too.
    put('test/js/lib/doc-helper.mjs', "export const t = 'docs/IDEAS_BACKLOG.md';\n");
    commit('helper');
    assert.match(tier('docs/IDEAS_BACKLOG.md'), /^full docs\/IDEAS_BACKLOG\.md is named by a test or script$/);
    git(repo, 'rm', '-q', 'test/js/lib/doc-helper.mjs'); commit('drop helper');
    assert.match(tier('AGENTS.md'), /^docs /);
    assert.match(tier('docs/IDEAS_BACKLOG.md'), /^docs /);
});

function train(branch, edit) {
    git(repo, 'checkout', '-q', 'main');
    git(repo, 'checkout', '-q', '-b', branch);
    edit();
    commit(branch);
    const out = join(root, `out-${branch.replace(/\W/g, '_')}`);
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-check.sh'), repo, out, '3998'],
        { encoding: 'utf8', env: { ...env, TESTS_LOCK: join(root, 'tests.lock') } });
    return { r, sum: readFileSync(join(out, 'summary.txt'), 'utf8') };
}

test('train-check.sh: a docs train runs only the tests that name the doc, under the lock', () => {
    const { r, sum } = train('train/docs-ok', () => put('AGENTS.md', 'rules, edited'));
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /^tier docs: 1 files: .*named docs: AGENTS\.md$/m);
    assert.match(sum, /^docs-tests for AGENTS\.md: 0 Rails, 1 JS$/m);
    assert.match(sum, /^docs-js exit 0: Files: 1 passed, 0 failed, 1 total \(\d+s\)$/m);
    assert.doesNotMatch(sum, /server pid|rails exit|^js exit|corpus/m);
    assert.ok(existsSync(join(root, 'tests.lock')), 'a docs train takes the test lock');
    assert.match(sum, /\nGREEN\n$/);
});

test('train-check.sh: a failing test that names the doc turns a docs train RED', () => {
    // Broken on purpose: the naming test fails on main already, so only running it can catch it.
    git(repo, 'checkout', '-q', 'main');
    put('test/js/names-backlog.test.mjs', "// docs/IDEAS_BACKLOG.md\nimport test from 'node:test';\nimport assert from 'node:assert';\ntest('broken', () => assert.fail('deliberately broken'));\n");
    commit('break the naming test');
    const { r, sum } = train('train/docs-red', () => put('docs/IDEAS_BACKLOG.md', 'ideas, edited'));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^Failed: names-backlog\.test\.mjs$/m);
    assert.match(sum, /RED: docs-js exit 1/);
});
