// helpers/train-env.mjs keeps the outer train's settings out of the train scripts a test runs against its own
// throwaway repo (B19 and B67: the bot's TRAIN_CHECK_SKIP_* rerun flags made nested trains exit PARTIAL). The guard
// below makes every test that runs train-check.sh, train-tier.sh or pre-pr.sh build that environment with it, so a
// new skip group or a new test can't leak again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trainEnv, OUTER_TRAIN_VARS } from './helpers/train-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));

test('trainEnv drops the outer train settings and every TRAIN_CHECK_SKIP_* group, and keeps the rest', () => {
    const outer = { PATH: '/bin', HOME: '/h', TEST_JS_JOBS: '2', TRAIN_CHECK_JS_JOBS: '4', TRAIN_CHECK_SKIPPY: 'x',
        TRAIN_CHECK_SKIP_RAILS: '1', TRAIN_CHECK_SKIP_JS: '1', TRAIN_CHECK_SKIP_CORPUS: '1', TRAIN_CHECK_SKIP_SOMETHING_NEW: '1',
        SHELL_X_PORT: '3100', SHELL_X_GAME: '7', SHELL_X_SEPARATE: '1' };
    for (const k of OUTER_TRAIN_VARS) outer[k] = 'outer';
    const before = { ...outer };
    assert.deepEqual(trainEnv(outer), { PATH: '/bin', HOME: '/h', TEST_JS_JOBS: '2', TRAIN_CHECK_JS_JOBS: '4', TRAIN_CHECK_SKIPPY: 'x' });
    assert.deepEqual(outer, before, 'the input is not changed');
    for (const k of ['TRAIN_CHECK_TIER', 'TRAIN_TIER_BASE', 'MAPDRIFT_BASE', 'SHELL_X', 'MERGE_BATCH', 'NODE_TEST_CONTEXT',
        'TRAIN_CHECK_LOCK_ONLY', 'TRAIN_CHECK_PRINT_LOCK', 'TESTS_LOCK', 'TEST_JS_TIMINGS', 'TRAIN_CHECK_OVERLAP',
        'TRAIN_CHECK_OVERLAP_MIN_MB', 'TRAIN_CHECK_RAILS_BESIDE_JS', 'TRAIN_CHECK_RAILS_BESIDE_MIN_MB',
        'TRAIN_CHECK_SMOKE_BESIDE_JS', 'TRAIN_TIER_GATE', 'TRAIN_TIER_GATE_MAX_AGE', 'TRAIN_CHECK_PRINT_TIER'])
        assert.ok(OUTER_TRAIN_VARS.includes(k), k);
});

test('trainEnv reads process.env by default', () => {
    process.env.TRAIN_CHECK_SKIP_GUARD_PROBE = '1';
    try {
        assert.equal(trainEnv().TRAIN_CHECK_SKIP_GUARD_PROBE, undefined);
        assert.equal(trainEnv().PATH, process.env.PATH);
    } finally { delete process.env.TRAIN_CHECK_SKIP_GUARD_PROBE; }
});

// A test "runs" a train script when it names one as a quoted path ('tools/pre-pr.sh', 'train-check.sh', ...).
const RUNS_TRAIN_SCRIPT = /['"`][^'"`\s]*(?:train-check|train-tier|pre-pr)\.sh['"`]/;
const RAW_ENV = /\.\.\.\s*process\.env\b|env:\s*process\.env\b/;

function envGuardProblems(files) {
    const problems = [];
    for (const [name, src] of files) {
        if (!RUNS_TRAIN_SCRIPT.test(src)) continue;
        if (!/from '\.\/helpers\/train-env\.mjs'/.test(src)) problems.push(`${name}: does not import ./helpers/train-env.mjs`);
        else if (!/\btrainEnv\(/.test(src.replace(/^import .*$/gm, ''))) problems.push(`${name}: imports trainEnv but never calls it`);
        if (RAW_ENV.test(src)) problems.push(`${name}: passes process.env on unfiltered`);
    }
    return problems;
}

test('every test that runs a train script builds its environment with trainEnv', () => {
    const files = readdirSync(here).filter((f) => f.endsWith('.test.mjs') && f !== 'train-env.test.mjs')
        .map((f) => [f, readFileSync(join(here, f), 'utf8')]);
    const runners = files.filter(([, src]) => RUNS_TRAIN_SCRIPT.test(src)).map(([f]) => f);
    assert.ok(runners.length >= 7, `found the train-script tests: ${runners.join(' ')}`);
    assert.deepEqual(envGuardProblems(files), []);
});

test('the guard catches a test that spreads process.env, or never imports the helper', () => {
    const imp = "import { trainEnv } from './helpers/train-env.mjs';\n";
    const run = "spawnSync('bash', [join(repo, 'tools/playtest/train-check.sh')], ";
    assert.deepEqual(envGuardProblems([['ok.test.mjs', `${imp}${run}{ env: { ...trainEnv(), X: 1 } });`]]), []);
    assert.deepEqual(envGuardProblems([['spread.test.mjs', `${imp}${run}{ env: { ...process.env, X: 1 } });`]]),
        ['spread.test.mjs: imports trainEnv but never calls it', 'spread.test.mjs: passes process.env on unfiltered']);
    assert.deepEqual(envGuardProblems([['bare.test.mjs', `${imp}${run}{ env: process.env });`]]),
        ['bare.test.mjs: imports trainEnv but never calls it', 'bare.test.mjs: passes process.env on unfiltered']);
    assert.deepEqual(envGuardProblems([['noimp.test.mjs', `const { TRAIN_CHECK_TIER: _t, ...cleanEnv } = process.env;\n${run}{ env: cleanEnv });`]]),
        ['noimp.test.mjs: does not import ./helpers/train-env.mjs']);
    assert.deepEqual(envGuardProblems([['unused.test.mjs', `${imp}${run}{ env: { X: 1 } });`]]),
        ['unused.test.mjs: imports trainEnv but never calls it']);
    // Prose that mentions a script is not a run.
    assert.deepEqual(envGuardProblems([['prose.test.mjs', "skip: 'train-check.sh runs the shell X check once', env: { ...process.env }"]]), []);
});
