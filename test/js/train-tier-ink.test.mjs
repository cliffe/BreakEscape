// The ink tier's test pick (TO1): an ink train runs the tests tools/playtest/scenario-tests.rb picks for the
// touched ids, plus any test that names a changed ink file, not every test that mentions ink. An id that
// runtime code, a Rails fixture or the dummy app names keeps the broad pick (every test that mentions ink
// or names the id), since a test can read its ink without naming it. Runs the real scripts against a
// throwaway git repo with stub Rails, validator, mapdrift and ink-route tools.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const top = join(here, '..', '..');
// Outer-train settings (tier, bases, the lock-only modes, and the bot's TRAIN_CHECK_SKIP_* rerun flags, which would
// make the inner train-check skip steps and exit PARTIAL) and node --test's NODE_TEST_CONTEXT (which switches the
// nested runner to binary output) stay out, and so do the ruby-tier gate settings.
const { TRAIN_CHECK_TIER: _t, TRAIN_TIER_BASE: _b, MAPDRIFT_BASE: _m, SHELL_X: _s, NODE_TEST_CONTEXT: _c,
    TRAIN_CHECK_LOCK_ONLY: _lo, TRAIN_CHECK_PRINT_LOCK: _pl, TRAIN_TIER_GATE: _g,
    TRAIN_TIER_GATE_MAX_AGE: _ga, ...outerEnv } = process.env;
const cleanEnv = Object.fromEntries(Object.entries(outerEnv).filter(([k]) => !k.startsWith('TRAIN_CHECK_SKIP_')));
const env = { ...cleanEnv, PATH: `${dirname(process.execPath)}:${process.env.PATH}` };
let root, repo;

function git(cwd, ...args) {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}
function put(rel, body = 'x', mode) {
    mkdirSync(dirname(join(repo, rel)), { recursive: true });
    writeFileSync(join(repo, rel), body);
    if (mode) chmodSync(join(repo, rel), mode);
}
function commit(msg) { git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', msg); }
const PASSING = "import test from 'node:test';\ntest('ok', () => {});\n";
const FAILING = "import test from 'node:test';\nimport assert from 'node:assert';\ntest('broken', () => assert.fail('deliberately broken'));\n";

before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'train-tier-ink-')));
    repo = join(root, 'repo');
    mkdirSync(repo);
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    for (const s of ['train-tier.sh', 'train-check.sh', 'scenario-tests.rb']) put(`tools/playtest/${s}`, readFileSync(join(top, 'tools/playtest', s), 'utf8'));
    put('bin/test-js', readFileSync(join(top, 'bin/test-js'), 'utf8'), 0o755);
    put('.gitignore', 'node_modules\n.bundle\n');
    put('scripts/validate_scenario.rb', 'puts "validated #{ARGV[0]}"\n');
    put('scripts/validate_realism_skin.rb', '# validate(data, scenarios_dir: nil)\n');
    put('tools/check_mapping_index_drift.rb', 'puts "mapdrift: 0 drifted"\n');
    put('tools/run-ink-routes.sh', '#!/usr/bin/env bash\necho "ink-routes exit 0: 0 routes, 0 failed (args: ${*:2})"\n', 0o755);
    put('bin/rails', '#!/usr/bin/env bash\nshift\nprintf "%s\\n" "$@" >> "$RAILS_LOG"\n' +
        'echo "$# runs, $# assertions, 0 failures, 0 errors, 0 skips"\n', 0o755);
    put('test/models/break_escape/payload_scan_opened_state_test.rb', "# Dir.glob('scenarios/*/scenario.json.erb')\n");
    // alpha_one: only tests name it. engine_used: the engine names it, so its ink keeps the broad pick.
    for (const id of ['alpha_one', 'engine_used']) {
        put(`scenarios/${id}/scenario.json.erb`, `{ "scenario_brief": "${id}" }\n`);
        put(`scenarios/${id}/ink/${id}_hub.ink`, '== start ==\nHello.\n-> END\n');
    }
    put('app/models/game.rb', "DEFAULT = 'engine_used'\n");
    put('test/js/alpha.test.mjs', "// scenarios/alpha_one/ink\n" + PASSING);
    put('test/js/all-scenarios.test.mjs', "// readdirSync('scenarios')\n" + PASSING);
    put('test/js/hub-file.test.mjs', "// loads alpha_one_hub.json by file name\n" + PASSING);
    put('test/js/ink-engine.test.mjs', "// the ink runtime, on its own fixtures\n" + PASSING);
    put('test/models/alpha_rails_test.rb', "# scenarios/alpha_one\n");
    put('test/models/ink_engine_test.rb', "# ink runtime only\n");
    // A route folder: the test runs join(dir, 'route.js') with dir = the folder, and route.js names the id.
    // A second route.js keeps the file name from being a key on its own, so only the folder can link them.
    put('scripts/ink_check/alpha_routes/route.js', "const MISSION = 'scenarios/alpha_one';\n");
    put('scripts/ink_check/other_routes/route.js', "// another mission's routes\n");
    put('test/js/alpha-routes.test.mjs', "// const dir = join(root, 'scripts/ink_check/alpha_routes')\n" + PASSING);
    // borrower's source loads alpha_one's ink; _kit is an ink folder with no scenario of its own.
    put('scenarios/borrower/scenario.json.erb', '{ "storyPath": "scenarios/alpha_one/ink/alpha_one_hub.json" }\n');
    put('test/js/borrower.test.mjs', "// scenarios/borrower\n" + PASSING);
    put('scenarios/_kit/ink/kit_bark.ink', '== bark ==\nHm.\n-> END\n');
    commit('base');
});
after(() => { rmSync(root, { recursive: true, force: true }); });

test('train-tier.sh --runtime-ids prints the ids runtime code names', () => {
    const r = spawnSync('bash', ['tools/playtest/train-tier.sh', '--runtime-ids', 'alpha_one', 'engine_used'], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, 'engine_used\n');
    assert.equal(spawnSync('bash', ['tools/playtest/train-tier.sh', '--runtime-ids'], { cwd: repo, input: '' }).status, 0);
    assert.equal(spawnSync('bash', ['tools/playtest/train-tier.sh', 'stray'], { cwd: repo }).status, 2);
});

test('the runtime-id check fails closed when git grep cannot run', () => {
    // Outside a git repo: --runtime-ids exits 3, and the scenario tier goes full rather than narrow.
    const nogit = join(root, 'nogit');
    mkdirSync(join(nogit, 'scenarios/alpha_one'), { recursive: true });
    writeFileSync(join(nogit, 'scenarios/alpha_one/scenario.json.erb'), '{}\n');
    const script = join(repo, 'tools/playtest/train-tier.sh');
    const rt = spawnSync('bash', [script, '--runtime-ids', 'engine_used'], { cwd: nogit, encoding: 'utf8' });
    assert.equal(rt.status, 3, rt.stdout + rt.stderr);
    const t = spawnSync('bash', [script], { cwd: nogit, input: 'scenarios/alpha_one/scenario.json.erb\n', encoding: 'utf8' });
    assert.match(t.stdout, /^full .*could not check whether runtime code names alpha_one/);
});

function train(branch, edit) {
    git(repo, 'checkout', '-q', 'main');
    git(repo, 'checkout', '-q', '-b', branch);
    edit();
    commit(branch);
    const out = join(root, `out-${branch.replace(/\W/g, '_')}`);
    const log = join(root, `rails-${branch.replace(/\W/g, '_')}.log`);
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-check.sh'), repo, out, '3996'],
        { encoding: 'utf8', env: { ...env, TESTS_LOCK: join(root, 'tests.lock'), RAILS_LOG: log } });
    return { r, sum: readFileSync(join(out, 'summary.txt'), 'utf8'), rails: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}

test('an ink train runs the tests that can read that ink, not every test that mentions ink', () => {
    const { r, sum, rails } = train('train/ink-pick', () => put('scenarios/alpha_one/ink/alpha_one_hub.ink', '== start ==\nHello again.\n-> END\n'));
    assert.match(sum, /^ink-routes exit 0: .*\(args: --only alpha_one borrower alpha_one_hub\) /m);
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /^tier ink: /m);
    // borrower joins the ids (its source loads alpha_one's ink); alpha-routes comes in through its route folder.
    assert.match(sum, /^ink-validator fails 0 of 2 /m);
    assert.match(sum, /^ink-tests for alpha_one borrower: 1 Rails, 5 JS, plus opened-scan; broad pick: no \(\d+s\)$/m);
    assert.match(sum, /^ink-js exit 0: Files: 5 passed, 0 failed, 5 total/m);
    assert.equal(rails, 'test/models/alpha_rails_test.rb\ntest/models/break_escape/payload_scan_opened_state_test.rb\n');
    assert.match(sum, /\nGREEN\n$/);
});

test('ink for an id runtime code names keeps the broad pick', () => {
    const { r, sum, rails } = train('train/ink-runtime', () => put('scenarios/engine_used/ink/engine_used_hub.ink', '== start ==\nHi.\n-> END\n'));
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /^ink-tests for engine_used: 1 Rails, 4 JS, plus opened-scan; broad pick: runtime ids engine_used /m);
    assert.match(rails, /^test\/models\/ink_engine_test\.rb$/m);
    assert.match(sum, /^ink-js exit 0: Files: 4 passed, 0 failed, 4 total/m);
    assert.match(sum, /\nGREEN\n$/);
});

test('a broken test that names only the ink file turns the ink train RED', () => {
    // Broken on purpose on main: only running it in the ink train can catch it.
    git(repo, 'checkout', '-q', 'main');
    put('test/js/hub-file.test.mjs', "// loads alpha_one_hub.json by file name\n" + FAILING);
    commit('break the hub-file test');
    const { r, sum } = train('train/ink-red', () => put('scenarios/alpha_one/ink/alpha_one_hub.ink', '== start ==\nChanged.\n-> END\n'));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^Failed: hub-file\.test\.mjs$/m);
    assert.match(sum, /RED: .*ink-js exit 1/);
});

test('ink in a kit folder with no scenario of its own takes the broad pick and is RED', () => {
    const { r, sum } = train('train/ink-kit', () => put('scenarios/_kit/ink/kit_bark.ink', '== bark ==\nHmm.\n-> END\n'));
    assert.match(sum, /^ink-routes: all routes \(no scenario of its own: _kit\)$/m);
    assert.match(sum, /^ink-routes exit 0: .*\(args: \) /m);
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^ink-tests for _kit: .*broad pick: no scenario of their own: _kit /m);
    assert.match(sum, /RED: .*ink-validator fails 1/);
});
