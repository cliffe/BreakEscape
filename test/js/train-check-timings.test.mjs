// train-check.sh ends every step's summary line with its wall time "(<n>s)" and writes a "wall" line
// for the whole run; tools/playtest/rails-timings.sh turns a verbose Rails run into per-file seconds.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, '..', '..', 'tools', 'playtest');
// The nested train sorts itself against its own main: drop overrides exported for an outer train.
// Outer-train settings and node --test's NODE_TEST_CONTEXT (which switches the nested runner to binary output) stay out.
const { TRAIN_CHECK_TIER: _t, TRAIN_TIER_BASE: _b, MAPDRIFT_BASE: _m, SHELL_X: _s, NODE_TEST_CONTEXT: _c, ...cleanEnv } = process.env;
let root;

function git(cwd, ...args) {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}
function put(dir, rel, body = 'x') {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
}

before(() => { root = realpathSync(mkdtempSync(join(tmpdir(), 'train-timings-'))); });
after(() => { rmSync(root, { recursive: true, force: true }); });

test('every step line in train-check.sh carries a timing', () => {
    const src = readFileSync(join(tools, 'train-check.sh'), 'utf8');
    // The lines that report a step that ran (not SKIPPED / not needed / FAILED-before-start lines).
    const reports = src.split('\n').filter((l) => />> "\$SUM"/.test(l) &&
        /echo "(\$label exit|tts-rails exit|docs-rails exit|scenario-rails exit|server pid|games m01|rails exit|js exit|shell-x exit|rubocop exit|smoke exit|opened-scan exit|corpus fails|mapdrift exit|kit-tests failed|\$\(grep -E '\^ink-routes exit)/.test(l));
    assert.equal(reports.length, 23, reports.join('\n'));
    // The ink and scenario tiers time their steps with bash's SECONDS: ($((SECONDS - t0))s).
    for (const l of reports) assert.match(l, /\$\((since|since_file|secs_of) |\(\$\(\(SECONDS - (t0|SC_ROUTES_T0)\)\)s[,)]/, l);
});

test('a light train ends with a wall line before DONE', () => {
    const repo = join(root, 'repo');
    mkdirSync(repo);
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    for (const s of ['train-tier.sh', 'train-check.sh']) put(repo, `tools/playtest/${s}`, readFileSync(join(tools, s), 'utf8'));
    put(repo, 'docs/notes.md');
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'base');
    git(repo, 'checkout', '-q', '-b', 'train/1');
    put(repo, 'docs/notes.md', 'changed');
    git(repo, 'commit', '-q', '-am', 'doc');
    const out = join(root, 'out');
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-check.sh'), repo, out, '3998'], { encoding: 'utf8', env: { ...cleanEnv, TESTS_LOCK: join(root, 'never.lock') } });
    const sum = readFileSync(join(out, 'summary.txt'), 'utf8');
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /\nwall \(\d+s\)\nDONE\nGREEN\n$/);
});

test('rails-timings.sh sums seconds per test file, slowest first', () => {
    const wt = join(root, 'rt');
    put(wt, 'test/controllers/break_escape/games_controller_test.rb', 'module BreakEscape\n  class GamesControllerTest < ActionDispatch::IntegrationTest\n  end\nend\n');
    put(wt, 'test/models/thing_test.rb', 'class BreakEscape::ThingTest < ActiveSupport::TestCase\nend\n');
    put(wt, 'rails.txt', [
        'Running 4 tests in parallel using 8 processes',
        'BreakEscape::GamesControllerTest#test_a = 1.50 s = .',
        'BreakEscape::ThingTest#test_b = 4.00 s = .',
        'BreakEscape::GamesControllerTest#test_c = 0.75 s = F',
        'OrphanTest#test_d = 0.25 s = E',
        '4 runs, 4 assertions, 1 failures, 1 errors, 0 skips',
    ].join('\n') + '\n');
    const r = spawnSync('bash', [join(tools, 'rails-timings.sh'), 'rails.txt'], { cwd: wt, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '4.00\ttest/models/thing_test.rb\n2.25\ttest/controllers/break_escape/games_controller_test.rb\n0.25\tOrphanTest\n');
});
