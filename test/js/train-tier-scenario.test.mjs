// The scenario tier (TO1 item 4): a train that changes only scenarios/<id>/scenario.json.erb (with light or
// tts files) validates those scenarios and runs the tests tools/playtest/scenario-tests.rb picks, instead of
// the full check. Ids that runtime code, a Rails fixture or the dummy app names stay full. Runs the real
// scripts against a throwaway git repo with stub Rails, validator, mapdrift and ink-route tools.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const top = join(here, '..', '..');
// The outer train's settings stay out of the nested train-check (helpers/train-env.mjs says which and why).
const cleanEnv = trainEnv();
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
function tier(...files) {
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-tier.sh')], { cwd: repo, input: files.join('\n') + '\n', encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}
function pick(...args) {
    const r = rubySync(['tools/playtest/scenario-tests.rb', ...args], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim().split('\n').filter(Boolean);
}
const PASSING = "import test from 'node:test';\ntest('ok', () => {});\n";
const erb = (id, extra = '') => `{ "scenario_brief": "${id}"${extra} }\n`;

before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'train-tier-scenario-')));
    repo = join(root, 'repo');
    mkdirSync(repo);
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    for (const s of ['train-tier.sh', 'train-check.sh', 'scenario-tests.rb', 'lib/validator-errors.sh']) put(`tools/playtest/${s}`, readFileSync(join(top, 'tools/playtest', s), 'utf8'));
    put('bin/test-js', readFileSync(join(top, 'bin/test-js'), 'utf8'), 0o755);
    put('.gitignore', 'node_modules\n.bundle\n');
    // Stub tools. The validator fails a scenario whose source says BROKEN; bin/rails fails when a test it is
    // given says FAIL_ME, and logs what it ran.
    put('scripts/validate_scenario.rb', 'src = File.read(ARGV[0]); puts "validated #{ARGV[0]}"; puts "  ERROR ink/a.ink:3 lint" if src.include?("LINT_ME"); exit(src.include?("BROKEN") ? 1 : 0)\n');
    put('scripts/validate_realism_skin.rb', '# validate(data, scenarios_dir: nil)\n');
    put('tools/check_mapping_index_drift.rb', `text = Dir['scenarios/*/scenario.json.erb'].map { |f| File.read(f) }.join
puts 'mapdrift: 0 drifted'
exit(text.include?('NO_RENDER') ? 1 : text.include?('SHIFTED') ? 3 : 0)
`);
    put('tools/run-ink-routes.sh', '#!/usr/bin/env bash\necho "ink-routes exit 0: 0 routes, 0 failed (args: ${*:2}) skip=${HEAVY_SLOT_SKIP:-}"\n', 0o755);
    put('bin/rails', '#!/usr/bin/env bash\nshift\nprintf "%s\\n" "$@" >> "$RAILS_LOG"\n' +
        'if grep -l FAIL_ME "$@" >/dev/null 2>&1; then echo "1 runs, 1 assertions, 1 failures, 0 errors, 0 skips"; exit 1; fi\n' +
        'echo "$# runs, $# assertions, 0 failures, 0 errors, 0 skips"\n', 0o755);
    put('test/models/break_escape/payload_scan_opened_state_test.rb', "# Dir.glob('scenarios/*/scenario.json.erb')\n");
    // Scenarios: plain ones, one the engine names, one a Rails fixture names, one only fixture JSON names.
    for (const id of ['alpha_one', 'beta_two', 'engine_used', 'fixture_used', 'golden_only']) put(`scenarios/${id}/scenario.json.erb`, erb(id));
    put('scenarios/alpha_one/dungeon_graph.md', 'graph');
    put('app/models/game.rb', "DEFAULT = 'engine_used'\n");
    put('test/fixtures/games.yml', 'one:\n  scenario: fixture_used\n');
    put('test/fixtures/golden.json', '{"golden_only": 1}\n');
    // Tests: one names alpha_one, one walks scenarios/, one reaches a helper that names beta_two, one names
    // a different scenario and does not walk.
    put('test/js/alpha.test.mjs', "// scenarios/alpha_one/scenario.json.erb\n" + PASSING);
    put('test/js/all-scenarios.test.mjs', "// readdirSync('scenarios')\n" + PASSING);
    put('test/js/helpers/beta-helper.mjs', "export const id = 'beta_two';\n");
    put('test/js/beta.test.mjs', "// import { id } from './helpers/beta-helper.mjs'\n" + PASSING);
    put('test/js/other.test.mjs', "// scenarios/golden_only only\n" + PASSING);
    put('test/models/alpha_rails_test.rb', "# scenarios/alpha_one\n");
    commit('base');
});
after(() => { rmSync(root, { recursive: true, force: true }); });

test('a scenario source, alone or with light and tts files, is the scenario tier', () => {
    assert.equal(tier('scenarios/alpha_one/scenario.json.erb'),
        'scenario 1 files: 1 scenario, 0 voice audio, 0 video tool, 0 handover, 0 markdown; ids: alpha_one');
    assert.equal(tier('scenarios/beta_two/scenario.json.erb', 'scenarios/alpha_one/scenario.json.erb', 'docs/notes.md', 'tts_cache/x/a.mp3'),
        'scenario 4 files: 2 scenario, 1 voice audio, 0 video tool, 0 handover, 1 markdown; ids: alpha_one beta_two');
    // Fixture JSON is data a test loads; the selector picks that test, so the id stays in the tier.
    assert.match(tier('scenarios/golden_only/scenario.json.erb'), /^scenario .*; ids: golden_only$/);
});

test('ids that runtime code or a Rails fixture names, and other scenario files, are full', () => {
    assert.match(tier('scenarios/engine_used/scenario.json.erb'), /^full .*names engine_used$/);
    assert.match(tier('scenarios/fixture_used/scenario.json.erb'), /^full .*names fixture_used$/);
    assert.match(tier('scenarios/alpha_one/scenario.json.erb', 'scenarios/alpha_one/dungeon_graph.md'), /^full scenarios\/alpha_one\/dungeon_graph\.md is markdown in a code folder$/);
    assert.match(tier('scenarios/alpha_one/scenario.json.erb', 'scenarios/alpha_one/mission.json'), /^full scenarios\/alpha_one\/mission\.json needs the full check$/);
    assert.match(tier('scenarios/gone_away/scenario.json.erb'), /^full .*deleted or renamed$/);
    assert.match(tier('scenarios/alpha_one/scenario.json.erb', 'app/models/game.rb'), /^full app\/models\/game\.rb/);
    assert.match(tier('scenarios/alpha_one/scenario.json.erb', 'scenarios/alpha_one/ink/a.ink'), /^full scenario source and ink in one train$/);
});

test('scenario-tests.rb picks tests that name the id, walk scenarios/, or reach a helper that names it', () => {
    assert.deepEqual(pick('alpha_one'), ['test/js/all-scenarios.test.mjs', 'test/js/alpha.test.mjs',
        'test/models/alpha_rails_test.rb', 'test/models/break_escape/payload_scan_opened_state_test.rb']);
    assert.deepEqual(pick('beta_two'), ['test/js/all-scenarios.test.mjs', 'test/js/beta.test.mjs',
        'test/models/break_escape/payload_scan_opened_state_test.rb']);
    const why = pick('--why', 'beta_two').join('\n');
    assert.match(why, /^via test\/js\/helpers\/beta-helper\.mjs\ttest\/js\/beta\.test\.mjs$/m);
    assert.match(why, /^walk\ttest\/js\/all-scenarios\.test\.mjs$/m);
    // A test that names some other scenario and does not walk is left out.
    assert.ok(!pick('alpha_one').includes('test/js/other.test.mjs'));
    assert.equal(rubySync(['tools/playtest/scenario-tests.rb'], { cwd: repo }).status, 2);
});

test('scenario-tests.rb --pins holds on this checkout', () => {
    // A stale pin only costs time (the file counts as a walker again), but it should be re-read and updated.
    const r = rubySync(['tools/playtest/scenario-tests.rb', '--pins'], { cwd: top, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
});

function train(branch, edit) {
    git(repo, 'checkout', '-q', 'main');
    git(repo, 'checkout', '-q', '-b', branch);
    edit();
    commit(branch);
    const out = join(root, `out-${branch.replace(/\W/g, '_')}`);
    const log = join(root, `rails-${branch.replace(/\W/g, '_')}.log`);
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-check.sh'), repo, out, '3997'],
        { encoding: 'utf8', env: { ...env, TESTS_LOCK: join(root, 'tests.lock'), RAILS_LOG: log } });
    return { r, sum: readFileSync(join(out, 'summary.txt'), 'utf8'), rails: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}

test('train-check.sh: a scenario train validates it and runs only the picked tests, under the lock', () => {
    const { r, sum, rails } = train('train/scenario-ok', () => put('scenarios/alpha_one/scenario.json.erb', erb('alpha_one', ', "edited": 1')));
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /^tier scenario: 1 files: .*; ids: alpha_one$/m);
    assert.match(sum, /^scenario-validator fails 0 of 1 \(\d+s\)$/m);
    assert.match(sum, /^mapdrift exit 0: mapdrift: 0 drifted/m);
    assert.match(sum, /^scenario-tests for alpha_one: 1 Rails, 2 JS, plus opened-scan/m);
    assert.match(sum, /^scenario-js exit 0: Files: 2 passed, 0 failed, 2 total/m);
    assert.match(sum, /^opened-scan exit 0: /m);
    // Only the routes that name alpha_one run (TO1).
    assert.match(sum, /^ink-routes: routes naming alpha_one$/m);
    assert.match(sum, /^ink-routes exit 0: .*\(args: --only alpha_one\) skip=1 /m);
    assert.equal(rails, 'test/models/alpha_rails_test.rb\ntest/models/break_escape/payload_scan_opened_state_test.rb\n');
    assert.doesNotMatch(sum, /server pid|^corpus|^smoke exit/m);
    assert.ok(existsSync(join(root, 'tests.lock')), 'a scenario train takes the test lock');
    assert.match(sum, /\nGREEN\n$/);
});

test('train-check.sh: shifted eventMappings warn, a scenario that will not render is RED', () => {
    let { r, sum } = train('train/scenario-shifted', () => put('scenarios/alpha_one/scenario.json.erb', erb('alpha_one', ', "SHIFTED": 1')));
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /^mapdrift exit 3: /m);
    assert.match(sum, /^WARNING mapdrift: eventMappings shifted/m);
    assert.match(sum, /\nGREEN\n$/);
    ({ r, sum } = train('train/scenario-no-render', () => put('scenarios/alpha_one/scenario.json.erb', erb('alpha_one', ', "NO_RENDER": 1'))));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /RED: .*mapdrift exit 1/);
});

test('train-check.sh: a broken looper test turns a scenario train RED', () => {
    // Broken on purpose: the walking test fails on main already, so only running it can catch it.
    git(repo, 'checkout', '-q', 'main');
    put('test/js/all-scenarios.test.mjs', "// readdirSync('scenarios')\nimport test from 'node:test';\nimport assert from 'node:assert';\ntest('broken', () => assert.fail('deliberately broken'));\n");
    commit('break the walking test');
    const { r, sum } = train('train/scenario-red-js', () => put('scenarios/beta_two/scenario.json.erb', erb('beta_two', ', "edited": 1')));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^Failed: all-scenarios\.test\.mjs$/m);
    assert.match(sum, /RED: .*scenario-js exit 1/);
    git(repo, 'checkout', '-q', 'main');
    put('test/js/all-scenarios.test.mjs', "// readdirSync('scenarios')\n" + PASSING);
    commit('mend the walking test');
});

test('train-check.sh: a scenario the validator rejects, or a failing Rails test, turns it RED', () => {
    let { r, sum } = train('train/scenario-red-validator', () => put('scenarios/alpha_one/scenario.json.erb', erb('alpha_one', ', "BROKEN": 1')));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^FAIL scenarios\/alpha_one\/scenario\.json\.erb$/m);
    assert.match(sum, /RED: .*scenario-validator fails 1/);
    // A dialogue-lint error does not show in the validator's exit code.
    git(repo, 'checkout', '-q', 'main');
    ({ r, sum } = train('train/scenario-red-lint', () => put('scenarios/alpha_one/scenario.json.erb', erb('alpha_one', ', "LINT_ME": 1'))));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^dialogue-lint ERROR lines: 1$/m);
    assert.match(sum, /RED: .*dialogue-lint ERROR lines 1/);
    // With an empty list of error lines nothing would be counted: RED, never a silent pass.
    git(repo, 'checkout', '-q', 'main');
    put('tools/playtest/lib/validator-errors.sh', '# nothing\n');
    commit('empty the list');
    ({ r, sum } = train('train/scenario-red-no-list', () => put('scenarios/alpha_one/scenario.json.erb', erb('alpha_one', ', "again": 2'))));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /RED: .*validator-errors\.sh did not load/);
    git(repo, 'checkout', '-q', 'main');
    put('test/models/alpha_rails_test.rb', '# scenarios/alpha_one FAIL_ME\n');
    commit('break the Rails test');
    ({ r, sum } = train('train/scenario-red-rails', () => put('scenarios/alpha_one/scenario.json.erb', erb('alpha_one', ', "again": 1'))));
    assert.equal(r.status, 1, sum);
    assert.match(sum, /RED: .*scenario-rails exit 1/);
});
