// train-check.sh ends every step's summary line with its wall time "(<n>s)" and writes a "wall" line
// for the whole run; tools/playtest/rails-timings.sh turns a verbose Rails run into per-file seconds.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, '..', '..', 'tools', 'playtest');
// The nested train sorts itself against its own main: the outer train's settings stay out (helpers/train-env.mjs).
const cleanEnv = trainEnv();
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
    for (const l of reports) assert.match(l, /\$\((since|since_file|secs_of) /, l);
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

// test/test_helper.rb runs tests in parallel unless told otherwise, so every Rails test call in
// train-check.sh says how many workers it wants with BE_TEST_WORKERS.
// Every command line that runs Rails tests, with continued lines joined and comment lines left out.
function railsTestCalls(text) {
    return text.replace(/\\\n\s*/g, ' ').split('\n')
        .filter((line) => !/^\s*#/.test(line) && /\brails\s+(test|t)\b/.test(line));
}
const without = (text) => railsTestCalls(text)
    .filter((line) => !/\bBE_TEST_WORKERS=[^\s;&|]+[^;&|]*\brails\s+(test|t)\b/.test(line));

const trainCheck = () => readFileSync(join(tools, 'train-check.sh'), 'utf8');

test('every Rails test call in train-check.sh sets BE_TEST_WORKERS', () => {
    const script = trainCheck();
    assert.ok(railsTestCalls(script).length >= 10, 'the calls were not found: update this test');
    assert.deepEqual(without(script), []);
});

test('the scenario and full runs, and only those, take TRAIN_CHECK_RAILS_WORKERS', () => {
    const calls = railsTestCalls(trainCheck());
    const knob = calls.filter((line) => line.includes('BE_TEST_WORKERS="${TRAIN_CHECK_RAILS_WORKERS:-}"'));
    assert.deepEqual(knob.map((line) => /> "\$OUT\/(\w+)\.txt"/.exec(line)?.[1]), ['scenario_rails', 'rails']);
    assert.equal(calls.filter((line) => /BE_TEST_WORKERS=1 /.test(line)).length, calls.length - 2);
});

test('a call without it is found', () => {
    const script = trainCheck();
    const broken = script.replace('BE_TEST_WORKERS=1 bin/rails test', 'bin/rails test');
    assert.notEqual(broken, script);
    assert.equal(without(broken).length, 1);
});
