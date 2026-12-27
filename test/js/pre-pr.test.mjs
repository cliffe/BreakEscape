// tools/pre-pr.sh against a throwaway git repo: happy path, --list changing nothing,
// --quick skipping test runs, route scope and test picks, and each refusal (trailers, foreign graphs, stale graphs,
// mapping drift, usage).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
    mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync, readFileSync,
    existsSync, rmSync, realpathSync, readdirSync, statSync, renameSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';
import { plentyOfMemory } from './helpers/slot-memory.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const SCRIPT_SRC = join(repoRoot, 'tools', 'pre-pr.sh');
const SLOT_SRC = join(repoRoot, 'tools', 'heavy-slot.sh');
const TIER_SRC = join(repoRoot, 'tools', 'playtest', 'train-tier.sh');
const VALIDATOR_ERRORS_SRC = join(repoRoot, 'tools', 'playtest', 'lib', 'validator-errors.sh');
const RUNNER_SRC = join(repoRoot, 'tools', 'run-ink-routes.sh');

// The runner stubs hand --deps to a copy of the real runner, so pre-pr reads the fixture's route.js.
const DEPS = 'case " $* " in *" --deps "*) exec bash "$(dirname "$0")/run-ink-routes.real.sh" "$(dirname "$0")/.." --deps ;; esac';
const INK_JS = 'public/break_escape/assets/vendor/ink.js';
const BINDING = 'lib/break_escape/scenario_binding.rb';
const CHATTER = 'public/break_escape/js/systems/npc-needs-chatter.js';
const HEARING = 'public/break_escape/js/systems/room-hearing.js';
const PLAYER = 'public/break_escape/js/core/player.js';
const T5_LIST = 'test/support/deduction_t5.rb';
const FIXTURE_ROUTE = `const REPO = path.resolve(__dirname, '../../..');
require(path.join(REPO, '${INK_JS}'));
execFileSync('ruby', ['-r', path.join(REPO, '${BINDING}')]);
`;
const CHATTER_ROUTE = `${FIXTURE_ROUTE}import(path.join(REPO, '${CHATTER}'));\n`;
const CHATTER_FOLDERS = ['ca11_routes', 'ca16_routes', 'ca19_routes'];

let root;

function git(cwd, ...args) {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {
        cwd, encoding: 'utf8',
    });
    assert.equal(r.status, 0, `${args.join(' ')}\n${r.stderr}`);
    return r.stdout.trim();
}

function put(dir, rel, body = 'x') {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
}

function stub(dir, rel, body) {
    put(dir, rel, body);
    chmodSync(join(dir, rel), 0o755);
}

function snapshot(dir) {
    const out = [];
    const walk = (p, rel) => {
        for (const name of readdirSync(p).sort()) {
            if (name === '.git' || name === 'tmp') continue;
            const full = join(p, name);
            const r = rel ? `${rel}/${name}` : name;
            const st = statSync(full);
            if (st.isDirectory()) walk(full, r);
            else out.push(`${r}:${st.size}:${readFileSync(full, 'utf8')}`);
        }
    };
    walk(dir, '');
    return out.join('\n');
}

function makeRepo() {
    const repo = join(root, `r-${Math.random().toString(16).slice(2)}`);
    mkdirSync(repo);
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    mkdirSync(join(repo, 'vendor/bundle'), { recursive: true });
    put(repo, 'tools/pre-pr.sh', readFileSync(SCRIPT_SRC, 'utf8'));
    chmodSync(join(repo, 'tools/pre-pr.sh'), 0o755);
    put(repo, 'tools/heavy-slot.sh', readFileSync(SLOT_SRC, 'utf8'));
    put(repo, 'tools/playtest/train-tier.sh', readFileSync(TIER_SRC, 'utf8'));
    chmodSync(join(repo, 'tools/playtest/train-tier.sh'), 0o755);
    put(repo, 'tools/playtest/lib/validator-errors.sh', readFileSync(VALIDATOR_ERRORS_SRC, 'utf8'));
    put(repo, 'README.md', 'base\n');
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [] }\n');
    put(repo, 'scenarios/alpha_one/dungeon_graph.json', '{"ok":true}\n');
    put(repo, 'scenarios/alpha_one/dungeon_graph.md', 'graph\n');
    put(repo, 'scenarios/alpha_one/dungeon_graph.html', '<p>graph</p>\n');
    put(repo, 'scenarios/beta_two/scenario.json.erb', '{ "id": "beta_two" }\n');
    put(repo, 'scenarios/beta_two/dungeon_graph.json', '{"beta":true}\n');
    put(repo, 'scenarios/beta_two/dungeon_graph.md', 'beta\n');
    put(repo, 'scenarios/beta_two/dungeon_graph.html', '<p>beta</p>\n');
    put(repo, 'test/js/dummy.test.mjs', 'import test from "node:test";\ntest("ok", () => {});\n');
    put(repo, T5_LIST, 'module DeductionT5\n  SCENARIOS = %w[alpha_one gamma_three].freeze\nend\n');
    put(repo, 'tools/run-ink-routes.real.sh', readFileSync(RUNNER_SRC, 'utf8'));
    put(repo, 'scripts/ink_runtime_check/m02_routes/route.js', FIXTURE_ROUTE);
    put(repo, 'scripts/ink_runtime_check/m02_routes/r1.json', '{ "mission": "scenarios/alpha_one" }\n');
    put(repo, INK_JS, '// ink\n');
    put(repo, BINDING, '# binding\n');
    for (const d of CHATTER_FOLDERS) {
        put(repo, `scripts/ink_runtime_check/${d}/route.js`, CHATTER_ROUTE);
        put(repo, `scripts/ink_runtime_check/${d}/r1.json`, '{}\n');
    }
    put(repo, CHATTER, "import { near } from './room-hearing.js';\nconst p = () => import('../core/player.js');\n");
    put(repo, PLAYER, '// player\n');
    put(repo, HEARING, 'export const near = 1;\n');
    stub(repo, 'tools/run-ink-routes.sh', `#!/usr/bin/env bash
${DEPS}
case " $* " in *" --list "*) echo "ink-routes list: 3 of 9 routes"; exit 0 ;; esac
echo "ran $*" > "$(dirname "$0")/../ink-routes.ran"
echo "ink-routes exit 0: 0 routes, 0 failed"
exit 0
`);
    stub(repo, 'scripts/validate_scenario.rb', `#!/usr/bin/env ruby
File.write(File.expand_path('../validator.ran', __dir__), '1')
puts 'validator ok'
exit 0
`);
    stub(repo, 'scripts/generate_dungeon_graph.rb', `#!/usr/bin/env ruby
path = ARGV[0]
dir = File.dirname(path)
File.write(File.join(dir, 'dungeon_graph.json'), File.read(File.join(dir, 'dungeon_graph.json')))
File.write(File.join(dir, 'dungeon_graph.md'), File.read(File.join(dir, 'dungeon_graph.md')))
File.write(File.join(dir, 'dungeon_graph.html'), File.read(File.join(dir, 'dungeon_graph.html')))
exit 0
`);
    stub(repo, 'tools/check_mapping_index_drift.rb', `#!/usr/bin/env ruby
File.write(File.expand_path('../mapdrift.ran', __dir__), '1')
puts 'MAPDRIFT-CHECK 0 scenarios, 0 failures'
exit 0
`);
    stub(repo, 'tools/combat-stats-dump.mjs', `#!/usr/bin/env node
console.log('golden matches');
`);
    put(repo, 'test/fixtures/combat_stats_golden.json', '{}\n');
    stub(repo, 'bin/rubocop', `#!/usr/bin/env bash
echo ran > "$(dirname "$0")/../rubocop.ran"
echo "1 file inspected, no offenses detected"
exit 0
`);
    stub(repo, 'bin/test-js', `#!/usr/bin/env bash
echo ran > "$(dirname "$0")/../test-js.ran"
echo "Files: 1 passed"
exit 0
`);
    stub(repo, 'bin/rails', `#!/usr/bin/env bash
echo ran > "$(dirname "$0")/../rails.ran"
echo "1 runs, 1 assertions, 0 failures, 0 errors, 0 skips"
exit 0
`);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base');
    git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    git(repo, 'checkout', '-q', '-b', 'feature');
    return repo;
}

function run(repo, args, extraEnv = {}) {
    return spawnSync('bash', [join(repo, 'tools/pre-pr.sh'), ...args], {
        cwd: repo,
        encoding: 'utf8',
        timeout: 30000,
        env: { ...trainEnv(), ...plentyOfMemory(root), PRE_PR_BASE: 'origin/main', BUNDLE_PATH: join(repo, 'vendor/bundle'), ...extraEnv },
    });
}

before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'pre-pr-')));
});
after(() => {
    rmSync(root, { recursive: true, force: true });
});

test('usage errors exit 2', () => {
    const repo = makeRepo();
    assert.equal(run(repo, ['--bogus']).status, 2);
    assert.equal(run(repo, ['--base']).status, 2);
});

test('--list prints the plan and changes nothing', () => {
    const repo = makeRepo();
    put(repo, 'docs/notes.md', 'hello\n');
    git(repo, 'add', 'docs/notes.md');
    git(repo, 'commit', '-q', '-m', 'docs');
    const beforeSnap = snapshot(repo);
    const r = run(repo, ['--list']);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /^plan trailers$/m);
    assert.equal(snapshot(repo), beforeSnap);
    assert.equal(existsSync(join(repo, 'ink-routes.ran')), false);
    assert.equal(existsSync(join(repo, 'validator.ran')), false);
});

test('happy path: a docs-only branch passes', () => {
    const repo = makeRepo();
    put(repo, 'docs/notes.md', 'hello\n');
    git(repo, 'add', 'docs/notes.md');
    git(repo, 'commit', '-q', '-m', 'docs');
    const r = run(repo, []);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /PRE-PR PASS/);
    assert.match(r.stdout, /trailers\s+PASS/);
});

const ROW = '**Doors: the handle glints when nobody is near it** (seen in a review; S). It should stay dull until someone is.';
const backlogBranch = (body, { tool = true } = {}) => {
    const repo = makeRepo();
    if (tool) put(repo, 'tools/check-backlog-doubles.mjs', readFileSync(join(repoRoot, 'tools/check-backlog-doubles.mjs'), 'utf8'));
    put(repo, 'docs/IDEAS_BACKLOG.md', body);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'backlog');
    return run(repo, []);
};

test('refuses a backlog row that is open and struck, and names both lines', () => {
    const r = backlogBranch(`# Ideas\n\n- ${ROW}\n- ~~${ROW}~~ DONE on fix/x.\n`);
    assert.equal(r.status, 1, r.stderr + r.stdout);
    assert.match(r.stdout, /backlog-doubles\s+FAIL/);
    assert.match(r.stdout, /IDEAS_BACKLOG\.md:3 is open but already struck at line 4/);
});

test('a backlog with no doubled row passes, and an unchanged backlog is not checked', () => {
    const r = backlogBranch(`# Ideas\n\n- ${ROW}\n- ~~**Doors: the handle glints** (S).~~ DONE.\n`);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /backlog-doubles\s+PASS/);
    const repo = makeRepo();
    put(repo, 'docs/notes.md', 'hello\n');
    git(repo, 'add', 'docs/notes.md');
    git(repo, 'commit', '-q', '-m', 'docs');
    assert.doesNotMatch(run(repo, []).stdout, /backlog-doubles/);
});

test('a branch without the backlog tool skips the check', () => {
    const r = backlogBranch(`- ${ROW}\n- ~~${ROW}~~ DONE.\n`, { tool: false });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /backlog-doubles\s+SKIP/);
});

test('--quick skips node and Rails test runs for an engine change', () => {
    const repo = makeRepo();
    put(repo, 'public/break_escape/js/systems/ending-check.js', 'export const x = 1;\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'engine');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /js-tests\s+SKIP/);
    assert.equal(existsSync(join(repo, 'test-js.ran')), false);
});

// --quick runs the JS tests that name a changed scenario folder, one at a time.
const OPS_TEST = 'test/js/ops-unchanged-validator.test.mjs';
function quickBranch(change, args = ['--quick'], env = {}, stubBody = 'echo "Files: 9 passed"') {
    const repo = makeRepo();
    put(repo, OPS_TEST, '// ops\n');
    put(repo, 'tools/test-js-slow-first.txt', 'slow-one.test.mjs\n');
    put(repo, 'test/js/a-once.test.mjs', "// reads scenarios/alpha_one/ink/x.ink\n");
    put(repo, 'test/js/b-thrice.test.mjs', "// alpha_one\n// alpha_one\n// alpha_one\n");
    put(repo, 'test/js/slow-one.test.mjs', '// alpha_one\n'.repeat(9));
    put(repo, 'test/js/longer-name.test.mjs', '// alpha_one_more and my_alpha_one\n');
    put(repo, 'test/js/beta.test.mjs', '// beta_two\n');
    put(repo, 'test/js/shared.test.mjs', "// scenarios/ink/hub.ink\n");
    stub(repo, 'bin/test-js', `#!/usr/bin/env bash\necho "$*" > "$(dirname "$0")/../test-js.ran"\n${stubBody}\n`);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base extra');
    git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    change(repo);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'change');
    const r = run(repo, args, env);
    const ran = existsSync(join(repo, 'test-js.ran')) ? readFileSync(join(repo, 'test-js.ran'), 'utf8').trim() : null;
    return { r, ran };
}
const editInk = (repo) => put(repo, 'scenarios/alpha_one/ink/x.ink', 'New words.\n');
const PICKED = [OPS_TEST, 'test/js/b-thrice.test.mjs', 'test/js/a-once.test.mjs', 'test/js/slow-one.test.mjs'];

test('--quick runs the tests naming the changed scenario folder and the ops test, one at a time', () => {
    const { r, ran } = quickBranch(editInk);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(ran, `-j 1 ${PICKED.join(' ')}`, 'ops test first, then most mentions, slow files last');
    assert.match(r.stdout, /^quick js tests for alpha_one: 4 files$/m);
    for (const f of PICKED) assert.ok(r.stdout.includes(`\n  ${f}\n`), f);
    assert.match(r.stdout, /^js-tests\s+PASS\s+4 files, \d+ s .*Files: 9 passed$/m);
    assert.match(r.stdout, /^rails-tests\s+SKIP/m);
    assert.doesNotMatch(r.stdout, /STOPPED SHORT/);
});

test('--quick fails when one of those tests fails, and names it', () => {
    const { r } = quickBranch(editInk, ['--quick'], {}, 'echo "Files: 3 passed, 1 failed"; echo "Failed: a-once.test.mjs"; exit 1');
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /^js-tests\s+FAIL/m);
    assert.match(r.stdout, /^Failed: a-once\.test\.mjs$/m);
});

test('--quick stops at its cap and says which files it left out', () => {
    const { r, ran } = quickBranch(editInk, ['--quick'], { PRE_PR_QUICK_JS_CAP: '2' });
    assert.equal(ran, `-j 1 ${PICKED.slice(0, 2).join(' ')}`);
    assert.match(r.stdout, /^quick js tests STOPPED SHORT at 2 .*2 files not run:$/m);
    for (const f of PICKED.slice(2)) assert.ok(r.stdout.includes(`\n  not run: ${f}\n`), f);
    assert.match(r.stdout, /^js-tests\s+WARN\s.*; 2 more not run$/m, 'an incomplete run is not a PASS');
    assert.equal(r.status, 0, 'a warning does not fail the run');
});

test('--quick reads its cap as a plain number: 08 is eight, a word is the default, 0 runs nothing and warns', () => {
    for (const cap of ['08', 'lots']) {
        const { r, ran } = quickBranch(editInk, ['--quick'], { PRE_PR_QUICK_JS_CAP: cap });
        assert.equal(ran, `-j 1 ${PICKED.join(' ')}`, cap);
        assert.doesNotMatch(r.stderr, /value too great/, cap);
    }
    const { r, ran } = quickBranch(editInk, ['--quick'], { PRE_PR_QUICK_JS_CAP: '0' });
    assert.equal(ran, null);
    assert.match(r.stdout, /^js-tests\s+WARN\s+none run, 4 left out/m);
});

test('--quick runs the tests that read every scenario, right after the ops test', () => {
    const scan = 'test/js/gnf-scenario-glyphs.test.mjs';
    const { ran } = quickBranch((repo) => { put(repo, scan, '// alpha_one\n'); editInk(repo); });
    assert.equal(ran, `-j 1 ${[OPS_TEST, scan, ...PICKED.slice(1)].join(' ')}`, 'and once each');
});

test('--quick still picks when the changed scenario file was deleted', () => {
    const { ran } = quickBranch((repo) => { editInk(repo); git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'add');
        git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD'); git(repo, 'rm', '-q', 'scenarios/alpha_one/ink/x.ink'); });
    assert.equal(ran, `-j 1 ${PICKED.join(' ')}`);
});

test('--quick runs no JS test for a change to shared ink or outside scenarios/', () => {
    for (const file of ['scenarios/ink/hub.ink', 'scenarios/compiled/x.json', 'docs/notes.md']) {
        const { r, ran } = quickBranch((repo) => put(repo, file, 'x\n'));
        assert.equal(ran, null, file);
        assert.match(r.stdout, /^js-tests\s+SKIP/m, file);
    }
});

test('--quick with --list or --picks prints the files and runs nothing', () => {
    for (const flag of ['--list', '--picks']) {
        const { r, ran } = quickBranch(editInk, ['--quick', flag]);
        assert.equal(r.status, 0, r.stderr);
        assert.equal(ran, null, flag);
        assert.match(r.stdout, /^plan js-tests \(4 naming alpha_one\)$/m);
        assert.match(r.stdout, /^  test\/js\/b-thrice\.test\.mjs$/m);
    }
});

// --quick runs the saved T5 goldens of a changed mission that DeductionT5::SCENARIOS lists.
function t5Branch(files, { args = ['--quick'], rails = 'echo "2 runs, 2 assertions, 0 failures, 0 errors, 0 skips"', setup } = {}) {
    const repo = makeRepo();
    stub(repo, 'bin/rails', `#!/usr/bin/env bash\necho "\${RBENV_VERSION} \${HEAVY_SLOT_HELD:-none} $*" >> "$(dirname "$0")/../rails.ran"\n${rails}\n`);
    if (setup) setup(repo);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base extra');
    git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    for (const [rel, body] of Object.entries(files)) put(repo, rel, body);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'change');
    const r = run(repo, args, { RBENV_VERSION: '2.7.8' });
    const ran = existsSync(join(repo, 'rails.ran')) ? readFileSync(join(repo, 'rails.ran'), 'utf8').trim() : null;
    return { r, ran };
}
const ALPHA_DATA = { 'scenarios/alpha_one/data.json': '{}\n' };

test('--quick runs the T5 goldens of a changed listed mission, for that id only, in a heavy slot', () => {
    const { r, ran } = t5Branch({ ...ALPHA_DATA, 'scenarios/beta_two/data.json': '{}\n' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const dir = 'test/controllers/break_escape';
    assert.match(ran, /^2\.7\.8 [12] /);
    assert.ok(ran.endsWith(` test ${dir}/deduction_room_data_test.rb ${dir}/deduction_bootstrap_test.rb -n /^test_T5_(alpha_one):_/`), ran);
    assert.match(r.stdout, /^plan t5-goldens alpha_one$/m);
    assert.match(r.stdout, /^t5-goldens\s+PASS\s+alpha_one, \d+ s .*2 runs/m);
    assert.match(r.stdout, /^rails-tests\s+SKIP/m);
});

test('--quick runs no golden for a mission the list does not name, or for shared ink', () => {
    for (const file of ['scenarios/beta_two/data.json', 'scenarios/ink/hub.ink', 'docs/notes.md']) {
        const { r, ran } = t5Branch({ [file]: '{}\n' });
        assert.equal(ran, null, file);
        assert.doesNotMatch(r.stdout, /t5-goldens/, file);
    }
});

test('--quick runs no golden for a change to only mission.json or the generated graphs', () => {
    const names = ['mission.json', 'dungeon_graph.json', 'dungeon_graph.md', 'dungeon_graph.html'];
    const { r, ran } = t5Branch(Object.fromEntries(names.map((n) => [`scenarios/alpha_one/${n}`, '{"ok":true,"x":1}\n'])));
    assert.equal(ran, null);
    assert.doesNotMatch(r.stdout, /t5-goldens/);
});

test('--quick --list shows the golden step and runs nothing', () => {
    const { r, ran } = t5Branch(ALPHA_DATA, { args: ['--quick', '--list'] });
    assert.match(r.stdout, /^plan t5-goldens alpha_one$/m);
    assert.equal(ran, null);
});

for (const [what, body] of [
    ['is not Ruby', 'module DeductionT5\n'],
    ['has no SCENARIOS', 'module DeductionT5\nend\n'],
    ['is empty', 'module DeductionT5\n  SCENARIOS = [].freeze\nend\n'],
]) {
    test(`--quick warns, and does not pass quietly, when the golden list ${what}`, () => {
        const { r, ran } = t5Branch(ALPHA_DATA, { setup: (repo) => put(repo, T5_LIST, body) });
        assert.equal(ran, null);
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.match(r.stdout, /^t5-goldens\s+WARN\s+cannot read DeductionT5::SCENARIOS/m);
        assert.match(r.stdout, /PRE-PR PASS \(warnings\)/);
    });
}

test('--quick warns when the name filter ran no test', () => {
    const { r } = t5Branch(ALPHA_DATA, { rails: 'echo "0 runs, 0 assertions, 0 failures, 0 errors, 0 skips"' });
    assert.match(r.stdout, /^t5-goldens\s+WARN/m);
});

test('--quick fails on a golden that differs, names the scenario and says how to re-record it', () => {
    const { r } = t5Branch({ ...ALPHA_DATA, 'scenarios/gamma_three/data.json': '{}\n' }, {
        rails: 'echo "BreakEscape::DeductionRoomDataTest#test_T5_alpha_one:_every_room [x.rb:1]:"; echo "4 runs, 4 assertions, 1 failures, 0 errors, 0 skips"; exit 1',
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^t5-goldens\s+FAIL/m);
    assert.match(r.stdout, /^FAIL t5-goldens: the saved golden for alpha_one differs/m);
    assert.doesNotMatch(r.stdout, /golden for gamma_three/);
    assert.match(r.stdout, /DEDUCTION_T5_WRITE=1 bin\/rails test .* -n '\/\^test_T5_\(alpha_one\):_\/'$/m);
    assert.match(r.stdout, /dated note in test\/support\/deduction_t5\.rb/);
    assert.match(r.stdout, /PRE-PR FAIL/);
});

test('--quick fails when the golden tests cannot run, without blaming a golden', () => {
    const { r } = t5Branch(ALPHA_DATA, { rails: 'echo "could not connect to the database"; exit 1' });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /did not get as far as comparing a golden \(alpha_one\)/);
    assert.doesNotMatch(r.stdout, /golden for alpha_one differs/);
});

test('refuses a Co-authored-by trailer and lists the sha', () => {
    const repo = makeRepo();
    put(repo, 'docs/notes.md', 'hello\n');
    git(repo, 'add', 'docs/notes.md');
    git(repo, 'commit', '-q', '-m', 'docs\n\nCo-authored-by: Bot <bot@example.invalid>');
    const sha = git(repo, 'rev-parse', 'HEAD');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /FAIL trailers/);
    assert.match(r.stdout, new RegExp(sha));
});

test('refuses a Generated with trailer', () => {
    const repo = makeRepo();
    put(repo, 'docs/notes.md', 'hello\n');
    git(repo, 'add', 'docs/notes.md');
    git(repo, 'commit', '-q', '-m', 'docs\n\nGenerated with SomeTool');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /FAIL trailers/);
});

test('refuses another scenario\'s dungeon graph change', () => {
    const repo = makeRepo();
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "x": 1 }\n');
    put(repo, 'scenarios/beta_two/dungeon_graph.md', 'changed beta\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario plus foreign graph');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL foreign-graphs/);
});

test('refuses a stale dungeon graph after a scenario change', () => {
    const repo = makeRepo();
    stub(repo, 'scripts/generate_dungeon_graph.rb', `#!/usr/bin/env ruby
path = ARGV[0]
dir = File.dirname(path)
File.write(File.join(dir, 'dungeon_graph.json'), '{"fresh":true}\\n')
File.write(File.join(dir, 'dungeon_graph.md'), "fresh\\n")
File.write(File.join(dir, 'dungeon_graph.html'), "<p>fresh</p>\\n")
exit 0
`);
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "y": 2 }\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario without graph regen');
    const beforeGraph = readFileSync(join(repo, 'scenarios/alpha_one/dungeon_graph.json'), 'utf8');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL dungeon-graph|dungeon-graph\s+FAIL/);
    assert.equal(readFileSync(join(repo, 'scenarios/alpha_one/dungeon_graph.json'), 'utf8'), beforeGraph);
});

// A saved game keeps the scenario it was created with, so shifted mappings (exit 3) only warn.
for (const [title, line, code] of [
    ['warns on shifted eventMappings', 'npc base[0]=a head[0]=b', 3],
    ['refuses a scenario the drift check cannot render', 'render-error RuntimeError: always', 1],
]) test(title, () => {
    const repo = makeRepo();
    stub(repo, 'tools/check_mapping_index_drift.rb', `#!/usr/bin/env ruby
puts 'MAPDRIFT scenarios/alpha_one/scenario.json.erb ${line}'
puts 'MAPDRIFT-CHECK 1 scenarios, 0 failures'
exit ${code}
`);
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "z": 3 }\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario drift');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, code === 3 ? 0 : 1, r.stdout + r.stderr);
    assert.match(r.stdout, code === 3 ? /^mapping-drift\s+WARN[^]*PRE-PR PASS \(warnings\)/m : /^mapping-drift\s+FAIL/m);
    assert.ok(r.stdout.includes(line), 'the shifted mapping or the error is printed');
});

test('scenario change runs validator, routes and drift', () => {
    const repo = makeRepo();
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "ok": true }\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(existsSync(join(repo, 'ink-routes.ran')), true);
    assert.equal(existsSync(join(repo, 'validator.ran')), true);
    assert.equal(existsSync(join(repo, 'mapdrift.ran')), true);
    assert.match(r.stdout, /PRE-PR PASS/);
});

test('ink routes run --only the changed scenario when every change is under scenarios/', () => {
    const repo = makeRepo();
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "ok": true }\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(readFileSync(join(repo, 'ink-routes.ran'), 'utf8'), /--only alpha_one\b/);
});

// Route scope, file by file: commit the files, run --quick, return what run-ink-routes.sh was given.
// setup adds files to the base (origin/main) first.
function routeScope(files, setup) {
    const repo = makeRepo();
    if (setup) {
        setup(repo);
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'base extra');
        git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    }
    for (const [rel, body] of Object.entries(files)) put(repo, rel, body);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'change');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const ran = existsSync(join(repo, 'ink-routes.ran')) ? readFileSync(join(repo, 'ink-routes.ran'), 'utf8').trim() : null;
    return { r, ran };
}
const SCEN = { 'scenarios/alpha_one/scenario.json.erb': '{ "id": "alpha_one", "npcs": [], "ok": true }\n' };

test('ink routes: an unrecognised path runs every route and the plan says why', () => {
    const { r, ran } = routeScope({ ...SCEN, 'config/odd.yml': 'x: 1\n' });
    assert.doesNotMatch(ran, /--only|--folder/);
    assert.match(r.stdout, /^plan ink-routes 3 of 9 routes \(all \(config\/odd\.yml\)\)$/m);
    assert.match(r.stdout, /ink-routes\s+PASS\s+.*scope 3 of 9 routes \(all \(config\/odd\.yml\)\)/);
});

test('ink routes: tests, docs, markdown, tmp, tts_cache, media and node_modules add nothing to the scope', () => {
    const { r, ran } = routeScope({
        ...SCEN, 'docs/notes.md': 'n\n', 'test/js/alpha.test.mjs': '// t\n', 'NOTES.md': 'n\n',
        'tts_cache/ab.mp3': 'a', 'scenarios/alpha_one/portrait.png': 'p', 'node_modules': 'link',
    });
    assert.match(ran, /^ran \S+ --only alpha_one$/);
    assert.match(r.stdout, /^plan ink-routes 3 of 9 routes \(keys: alpha_one\)$/m);
});

test('ink routes: a changed ink file adds its stem; a scenario pointing into that folder is keyed too', () => {
    const { ran } = routeScope({ 'scenarios/alpha_one/ink/hub_talk.ink': '== start\n' }, (repo) => {
        put(repo, 'scenarios/gamma_three/scenario.json.erb', '{ "story": "scenarios/alpha_one/ink/hub_talk.json" }\n');
    });
    assert.match(ran, /--only alpha_one gamma_three hub_talk$/);
});

test('ink routes: a route-file-only branch runs that folder (it skipped ink routes before)', () => {
    const { r, ran } = routeScope({ 'scripts/ink_runtime_check/m02_routes/new_route.json': '{}\n' });
    assert.match(ran, /^ran \S+ --folder m02_routes$/);
    assert.match(r.stdout, /^plan ink-routes 3 of 9 routes \(keys: none; folders: m02_routes\)$/m);
});

test('ink routes: a route file with a scenario change runs the folder and the keys', () => {
    const { ran } = routeScope({ ...SCEN, 'scripts/ink_runtime_check/m02_routes/route.js': '//\n' });
    assert.match(ran, /--folder m02_routes --only alpha_one$/);
});

for (const [what, file] of [
    ['shared scenarios/ink', 'scenarios/ink/shared.ink'],
    ['a kit with no scenario of its own', 'scenarios/_office_kit/ink/chat.ink'],
    ['a route helper', 'scripts/ink_runtime_check/lib.js'],
    ['the engine', 'public/break_escape/js/systems/npc-needs-chatter.js'],
    ['the route runner', 'tools/run-ink-routes.sh'],
]) {
    test(`ink routes: ${what} runs every route`, () => {
        const extra = file === 'tools/run-ink-routes.sh'
            ? `#!/usr/bin/env bash\n${DEPS}\ncase " $* " in *" --list "*) echo "ink-routes list: 9 of 9 routes"; exit 0 ;; esac\necho "ran $*" > "$(dirname "$0")/../ink-routes.ran"\necho "ink-routes exit 0: 9 routes, 0 failed"\n`
            : '// x\n';
        const { r, ran } = routeScope({ ...SCEN, [file]: extra });
        assert.ok(ran, r.stdout);
        assert.doesNotMatch(ran, /--only|--folder/);
        assert.match(r.stdout, new RegExp(`^plan ink-routes \\d+ of 9 routes \\(all \\(.*${file.replace(/[./]/g, (c) => '\\' + c)}\\)\\)$`, 'm'));
    });
}

test('Ruby change runs rubocop', () => {
    const repo = makeRepo();
    put(repo, 'lib/foo.rb', "x = 1\n");
    git(repo, 'add', 'lib/foo.rb');
    git(repo, 'commit', '-q', '-m', 'ruby');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(existsSync(join(repo, 'rubocop.ran')), true);
    assert.match(r.stdout, /rubocop\s+PASS/);
});

test('pre-pr gives the queue its own process id, so a killed pre-pr leaves no waiter behind', () => {
    const repo = makeRepo();
    // A stand-in queue: note the arguments, and whether the process id given is the caller.
    stub(repo, 'tools/heavy-slot.sh', `#!/usr/bin/env bash
while [ "$1" != --while-pid ]; do shift; done
[ "$2" = "$PPID" ] && touch "$(dirname "$0")/../caller.ok"
exit 0
`);
    stub(repo, 'bin/test-js', '#!/usr/bin/env bash\nexit 0\n');
    put(repo, 'test/js/alpha.test.mjs', '// alpha\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'js test');
    run(repo, []);
    assert.equal(existsSync(join(repo, 'caller.ok')), true);
});

test('ink routes, JS tests and Rails tests each run inside a heavy-test slot; --no-queue skips it', () => {
    const repo = makeRepo();
    // Each stub notes the slot it runs in and fails with its own status, to show the status comes through.
    const note = (name, code) => `#!/usr/bin/env bash
case " $* " in *" --list "*|*" --deps "*) exit 0 ;; esac
echo "${name} \${HEAVY_SLOT_HELD:-none}" >> "$(dirname "$0")/../slots.ran"
echo "ink-routes exit ${code}: stub"
exit ${code}
`;
    stub(repo, 'tools/run-ink-routes.sh', note('ink', 0));
    stub(repo, 'bin/test-js', note('js', 1));
    stub(repo, 'bin/rails', note('rails', 0));
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "q": 1 }\n');
    put(repo, 'test/js/alpha.test.mjs', '// alpha_one\n');
    put(repo, 'test/alpha_test.rb', '# alpha_one\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario with tests');
    const r = run(repo, []);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /ink-routes\s+PASS/);
    assert.match(r.stdout, /js-tests\s+FAIL/);
    assert.match(r.stdout, /rails-tests\s+PASS/);
    assert.match(readFileSync(join(repo, 'slots.ran'), 'utf8'), /^ink [12]\njs [12]\nrails [12]\n$/);
    rmSync(join(repo, 'slots.ran'));
    const s = run(repo, ['--no-queue']);
    assert.equal(s.status, 1, s.stdout + s.stderr);
    assert.match(s.stderr, /queue skipped for pre-pr js-tests/);
    assert.equal(readFileSync(join(repo, 'slots.ran'), 'utf8'), 'ink none\njs none\nrails none\n');
});

test('pre-pr asks the queue for the full suites\' memory for its JS and Rails steps, and guesses nothing for routes', () => {
    const repo = makeRepo();
    // A stand-in queue: note the arguments, then run the command after them.
    stub(repo, 'tools/heavy-slot.sh', `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$(dirname "$0")/../queued"
while [ "$1" != --while-pid ]; do shift; done; shift 2
[ "$1" != --mem-need ] || shift 2
exec "$@"
`);
    const ok = '#!/usr/bin/env bash\ncase " $* " in *" --list "*|*" --deps "*) exit 0 ;; esac\necho "ink-routes exit 0: stub"\n';
    for (const f of ['tools/run-ink-routes.sh', 'bin/test-js', 'bin/rails']) stub(repo, f, ok);
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "q": 1 }\n');
    put(repo, 'test/js/alpha.test.mjs', '// alpha_one\n');
    put(repo, 'test/alpha_test.rb', '# alpha_one\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario with tests');
    run(repo, []);
    const lines = readFileSync(join(repo, 'queued'), 'utf8').trim().split('\n');
    const after = (label) => lines.find((l) => l.includes(`--label pre-pr ${label} `))?.replace(/^.* --while-pid \d+ /, '');
    assert.match(after('ink-routes') ?? '', /^bash \S+\/run-ink-routes\.sh /, lines.join('\n'));
    assert.match(after('js-tests') ?? '', /^--mem-need js-suite bin\/test-js /, lines.join('\n'));
    assert.match(after('rails-tests') ?? '', /^--mem-need rails-suite env RBENV_VERSION=\S+ bin\/rails test /, lines.join('\n'));
});

// ---- JS and Rails picks for scenario and ink changes (train-check.sh's selection) ----
// The selector stub logs each call and its ids, then prints what SEL_OUT says (or exits SEL_RC).
const SELECTOR = `#!/usr/bin/env ruby
File.open(File.expand_path('../../selector.calls', __dir__), 'a') { |f| f.puts ARGV.join(' ') }
exit Integer(ENV.fetch('SEL_RC', '0')) if ENV.fetch('SEL_RC', '0') != '0'
puts ENV.fetch('SEL_OUT', "test/js/alpha.test.mjs\\ntest/alpha_test.rb").split('\\n')
`;
function pickRepo(base = {}) {
    const repo = makeRepo();
    put(repo, 'tools/playtest/scenario-tests.rb', SELECTOR);
    put(repo, 'test/js/alpha.test.mjs', '// reads alpha_one\n');
    put(repo, 'test/alpha_test.rb', '# reads alpha_one\n');
    put(repo, 'test/js/inkish.test.mjs', '// compiles ink for every scenario\n');
    put(repo, 'test/inkish_test.rb', '# loads /ink/ files\n');
    for (const [rel, body] of Object.entries(base)) put(repo, rel, body);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base tests');
    git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    return repo;
}
function picks(repo, files, env = {}) {
    for (const [rel, body] of Object.entries(files)) put(repo, rel, body);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'change');
    const r = run(repo, ['--picks'], env);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const block = (name) => {
        const m = r.stdout.match(new RegExp(`^picks ${name} \\d+\\n((?:  .*\\n)*)`, 'm'));
        assert.ok(m, r.stdout);
        return m[1].split('\n').map((l) => l.trim()).filter(Boolean);
    };
    return { r, js: block('js'), rails: block('rails') };
}

test('picks: a scenario change runs the selector\'s tests, not every test that mentions ink', () => {
    const { r, js, rails } = picks(pickRepo(), SCEN);
    assert.deepEqual(js, ['test/js/alpha.test.mjs']);
    assert.deepEqual(rails, ['test/alpha_test.rb']);
    assert.match(r.stdout, /broad pick: no$/m);
});

test('picks: a runtime id (named by app/) keeps the broad pick, as the bot does', () => {
    const { r, js, rails } = picks(pickRepo({ 'app/models/thing.rb': "ID = 'alpha_one'\n" }), SCEN);
    assert.ok(js.includes('test/js/inkish.test.mjs'), r.stdout);
    assert.ok(rails.includes('test/inkish_test.rb'), r.stdout);
    assert.match(r.stdout, /broad pick: runtime ids alpha_one$/m);
});

test('picks: a failing or empty selector falls back to the broad pick', () => {
    const repo = pickRepo();
    const failed = picks(repo, SCEN, { SEL_RC: '3' });
    assert.ok(failed.js.includes('test/js/inkish.test.mjs'));
    assert.ok(failed.js.includes('test/js/alpha.test.mjs'), 'the id grep still finds the id test');
    assert.match(failed.r.stdout, /broad pick: scenario-tests\.rb exit 3$/m);
    const empty = picks(repo, { 'scenarios/alpha_one/scenario.json.erb': '{ "id": "alpha_one", "v": 2 }\n' }, { SEL_OUT: '' });
    assert.ok(empty.rails.includes('test/inkish_test.rb'));
    assert.match(empty.r.stdout, /broad pick: selector picked nothing$/m);
});

test('picks: a changed ink file adds tests naming it, and its includers go to the selector', () => {
    const repo = pickRepo({
        'scenarios/gamma_three/scenario.json.erb': '{ "story": "scenarios/alpha_one/ink/hub_talk.json" }\n',
        'test/js/hub.test.mjs': "// loads hub_talk.json\n",
    });
    const { js } = picks(repo, { 'scenarios/alpha_one/ink/hub_talk.ink': '== start\n' });
    assert.deepEqual(js, ['test/js/alpha.test.mjs', 'test/js/hub.test.mjs']);
    assert.equal(readFileSync(join(repo, 'selector.calls'), 'utf8'), 'alpha_one gamma_three\n');
});

test('picks: kit ink and shared scenarios/ink keep the broad pick', () => {
    const kit = picks(pickRepo(), { 'scenarios/_office_kit/ink/chat.ink': '== a\n' });
    assert.ok(kit.js.includes('test/js/inkish.test.mjs'));
    assert.match(kit.r.stdout, /broad pick: no scenario of their own: _office_kit$/m);
    const shared = picks(pickRepo(), { 'scenarios/ink/shared.ink': '== a\n' });
    assert.ok(shared.js.includes('test/js/inkish.test.mjs'));
    assert.match(shared.r.stdout, /^plan ink-routes .*all \(shared ink/m);
    assert.match(shared.r.stdout, /broad pick: shared scenarios\/ink changed$/m);
});

test('picks: engine JS and changed tests are picked as before, beside a narrow scenario pick', () => {
    const repo = pickRepo({ 'test/js/door.test.mjs': "import '../../public/break_escape/js/systems/doors.js';\n" });
    const { js } = picks(repo, { ...SCEN, 'public/break_escape/js/systems/doors.js': '//\n', 'test/js/new.test.mjs': '//\n' });
    for (const t of ['test/js/alpha.test.mjs', 'test/js/door.test.mjs', 'test/js/new.test.mjs']) assert.ok(js.includes(t), t);
    assert.ok(!js.includes('test/js/inkish.test.mjs'));
});

test('a full run calls scenario-tests.rb once and runs only the picked tests', () => {
    const repo = pickRepo();
    stub(repo, 'bin/test-js', '#!/usr/bin/env bash\necho "$*" > "$(dirname "$0")/../test-js.ran"\necho "Files: 1 passed"\n');
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "ok": true }\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario');
    const r = run(repo, []);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(readFileSync(join(repo, 'selector.calls'), 'utf8'), 'alpha_one\n');
    assert.equal(readFileSync(join(repo, 'test-js.ran'), 'utf8').trim(), 'test/js/alpha.test.mjs');
});

// ---- Fix 1: nothing may run fewer checks and pass because a file was a dependency, renamed, oddly named or missing ----
// A fresh repo per case. setup adds to the base; change edits the branch. Deletions move files out of the repo.
function branch(change, setup) {
    const repo = makeRepo();
    if (setup) {
        setup(repo);
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'base extra');
        git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    }
    change(repo);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'change');
    const r = run(repo, ['--quick']);
    const ran = existsSync(join(repo, 'ink-routes.ran')) ? readFileSync(join(repo, 'ink-routes.ran'), 'utf8').trim() : null;
    return { repo, r, ran };
}
function moveOut(repo, rel) {
    renameSync(join(repo, rel), join(mkdtempSync(join(root, 'out-')), 'moved'));
}
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const allRoutes = ({ r, ran }, why) => {
    assert.ok(ran, r.stdout);
    assert.doesNotMatch(ran, /--only|--folder/);
    assert.match(r.stdout, new RegExp(`^plan ink-routes 3 of 9 routes \\(all \\(${escaped(why)}\\)\\)$`, 'm'));
};

for (const [what, file] of [['ink.js', INK_JS], ['the scenario binding', BINDING]]) {
    test(`ink routes: ${what} alone runs every route`, () => {
        const res = branch((repo) => put(repo, file, '// changed\n' + readFileSync(join(repo, file), 'utf8')));
        allRoutes(res, `route runner dependency ${file}`);
    });
}

test('ink routes: the runner alone runs every route', () => {
    const res = branch((repo) => put(repo, 'tools/run-ink-routes.sh', readFileSync(join(repo, 'tools/run-ink-routes.sh'), 'utf8') + '# changed\n'));
    allRoutes(res, 'route runner dependency tools/run-ink-routes.sh');
});

const changed = (file) => (repo) => put(repo, file, '// changed\n' + readFileSync(join(repo, file), 'utf8'));
const folderArgs = (folders) => new RegExp(`^ran \\S+ ${folders.map((d) => `--folder ${d}`).join(' ')}$`);

for (const [what, file] of [['a route-loaded engine file', CHATTER], ['an import of a route-loaded file', HEARING]]) {
    test(`ink routes: ${what} alone runs only the folders that load it`, () => {
        const { r, ran } = branch(changed(file));
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.match(ran, folderArgs(CHATTER_FOLDERS));
        assert.match(r.stdout, new RegExp(`^plan ink-routes 3 of 9 routes \\(keys: none; folders: ${CHATTER_FOLDERS.join(' ')}; route dependency ${escaped(file)}\\)$`, 'm'));
    });
}

test('ink routes: a renamed route dependency still counts under its old name', () => {
    const { r, ran } = branch((repo) => renameSync(join(repo, HEARING), join(repo, 'public/break_escape/js/systems/hearing.js')));
    assert.ok(ran, r.stdout);
    assert.match(ran, folderArgs(CHATTER_FOLDERS));
});

test('ink routes: a folder that starts loading the module is picked up', () => {
    const { ran, r } = branch(changed(CHATTER), (repo) => {
        put(repo, 'scripts/ink_runtime_check/d_routes/route.js', CHATTER_ROUTE);
        put(repo, 'scripts/ink_runtime_check/d_routes/r1.json', '{}\n');
    });
    assert.ok(ran, r.stdout);
    assert.match(ran, folderArgs([...CHATTER_FOLDERS, 'd_routes']));
});

for (const [what, file] of [['an engine file no route loads', 'public/break_escape/js/core/game.js'], ['a lazily imported file', PLAYER]]) {
    test(`ink routes: ${what} plans no routes`, () => {
        const { r, ran } = branch((repo) => put(repo, file, '// changed\n'));
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.equal(ran, null);
        assert.doesNotMatch(r.stdout, /^plan ink-routes/m);
    });
}

test('ink routes: a partly used dependency with an unloaded engine file still runs only its folders', () => {
    const { ran, r } = branch((repo) => { changed(CHATTER)(repo); put(repo, 'public/break_escape/js/core/game.js', '//\n'); });
    assert.ok(ran, r.stdout);
    assert.match(ran, folderArgs(CHATTER_FOLDERS));
});

test('ink routes: a partly used dependency keeps the other rules: with a scenario change it runs every route', () => {
    const res = branch((repo) => { changed(CHATTER)(repo); put(repo, 'scenarios/alpha_one/scenario.json.erb', SCEN['scenarios/alpha_one/scenario.json.erb']); });
    allRoutes(res, CHATTER);
});


for (const file of ['public/break_escape/js/core/game.js', 'lib/other.rb', 'public/vendor/other.js']) {
    test(`ink routes: when dependencies cannot be derived, ${file} runs every route`, () => {
        const res = branch((repo) => put(repo, file, 'x = 1\n'), (repo) => put(repo, 'scripts/ink_runtime_check/m02_routes/route.js',
            "const REPO = path.resolve(__dirname, '../../..');\nrequire(path.join(REPO, WHERE));\n"));
        allRoutes(res, `cannot derive the route runner's dependencies: ${file}`);
    });
}

test('a moved ink file counts for the folder it left and the one it joined', () => {
    const body = '== start\nA line long enough for git to see the move as a rename.\n-> END\n';
    const { r, ran } = branch((repo) => {
        mkdirSync(join(repo, 'scenarios/beta_two/ink'), { recursive: true });
        renameSync(join(repo, 'scenarios/alpha_one/ink/moved.ink'), join(repo, 'scenarios/beta_two/ink/moved.ink'));
    }, (repo) => put(repo, 'scenarios/alpha_one/ink/moved.ink', body));
    assert.match(r.stdout, /^plan validator alpha_one beta_two$/m);
    assert.match(ran, /--only alpha_one beta_two moved$/);
});

test('non-ASCII and quoted file names are read as they are', () => {
    const { r, ran } = branch((repo) => put(repo, 'scenarios/alpha_one/ink/caf\u00e9"x.ink', '== a\n'));
    assert.match(r.stdout, /^plan validator alpha_one$/m);
    assert.ok(ran, r.stdout);
    assert.match(ran, /--only alpha_one caf\u00e9"x$/);
});

test('a file name with a newline runs every route', () => {
    const res = branch((repo) => put(repo, 'config/od\nd.yml', 'x: 1\n'));
    allRoutes(res, 'a file name with a newline');
});

const ROUTE_JS = 'scripts/ink_runtime_check/m02_routes/route.js';
for (const [what, gone] of [['route.js', ROUTE_JS], ['last route file', 'scripts/ink_runtime_check/m02_routes/r1.json']]) {
    test(`a folder whose ${what} was deleted fails while its scenario exists`, () => {
        const { repo, r } = branch((repo) => moveOut(repo, gone));
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stdout, /^FAIL route-folders: scripts\/ink_runtime_check\/m02_routes runs no route .*scenarios\/alpha_one still exists$/m);
        assert.match(r.stdout, /PRE-PR FAIL/);
        assert.match(run(repo, ['--list']).stdout, /^plan route-folders FAIL: scripts\/ink_runtime_check\/m02_routes /m);
    });
}

test('a folder deleted with its scenario says so and carries on', () => {
    const { r } = branch((repo) => {
        moveOut(repo, 'scripts/ink_runtime_check/old_routes');
        moveOut(repo, 'scenarios/old_one');
    }, (repo) => {
        put(repo, 'scenarios/old_one/scenario.json.erb', '{ "id": "old_one" }\n');
        put(repo, 'scripts/ink_runtime_check/old_routes/route.js', '// scenarios/old_one\n');
        put(repo, 'scripts/ink_runtime_check/old_routes/r1.json', '{}\n');
    });
    assert.match(r.stdout, /^plan route-folders note: scripts\/ink_runtime_check\/old_routes runs no route; its scenario is gone too/m);
    assert.doesNotMatch(r.stdout, /FAIL route-folders/);
    assert.match(r.stdout, /route-folders\s+PASS/);
});

for (const [what, ink, setup] of [
    ['a scenario\'s ink, named by another\'s source', 'scenarios/alpha_one/ink/hub.ink', (repo) => {
        put(repo, 'scenarios/beta_two/scenario.json.erb', '{ "story": "scenarios/alpha_one/ink/hub.json" }\n');
    }],
    ['a scenario\'s ink, INCLUDEd by another\'s', 'scenarios/alpha_one/ink/hub.ink', (repo) => {
        put(repo, 'scenarios/beta_two/ink/b.ink', 'INCLUDE ../../alpha_one/ink/hub.ink\n');
    }],
    ['scenarios/ink, named by two sources', 'scenarios/ink/hub.ink', (repo) => {
        for (const id of ['alpha_one', 'beta_two']) put(repo, `scenarios/${id}/scenario.json.erb`, `{ "story": "scenarios/ink/hub.json" }\n`);
    }],
]) {
    test(`a deleted shared ink file is validated by its includers: ${what}`, () => {
        const { r } = branch((repo) => moveOut(repo, ink), (repo) => { setup(repo); put(repo, ink, '== a\n'); });
        assert.match(r.stdout, /^plan validator alpha_one beta_two$/m);
        assert.match(r.stdout, /validator\s+PASS\s+2 scenario/);
    });
}

// A kit is shared ink with no scenario.json.erb: the scenarios that use it are validated, never the kit.
const KIT_INK = 'scenarios/_office_kit/ink/chat.ink';
for (const [what, change] of [
    ['changed', (repo) => put(repo, KIT_INK, '== a\nNew line.\n')],
    ['deleted', (repo) => moveOut(repo, KIT_INK)],
]) {
    test(`a ${what} kit ink file is validated by the scenarios that use it, not as a scenario`, () => {
        const { r } = branch(change, (repo) => {
            put(repo, KIT_INK, '== a\n');
            put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "story": "scenarios/_office_kit/ink/chat.json" }\n');
            put(repo, 'scenarios/beta_two/ink/b.ink', 'INCLUDE ../../_office_kit/ink/chat.ink\n');
            put(repo, 'scenarios/gamma_three/scenario.json.erb', '{ "story": "scenarios/_office_kit/ink/other.json" }\n');
        });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.match(r.stdout, /^plan validator alpha_one beta_two$/m);
        assert.match(r.stdout, /validator\s+PASS\s+2 scenario/);
        assert.doesNotMatch(r.stdout, /missing scenarios\/_office_kit/);
    });
}

test('kit ink that no scenario uses skips the validator and passes', () => {
    const { repo, r } = branch((repo) => put(repo, KIT_INK, '== a\n'));
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(existsSync(join(repo, 'validator.ran')), false);
});

test('a scenario whose scenario.json.erb was deleted is no kit: the validator still fails', () => {
    const { r } = branch((repo) => {
        moveOut(repo, 'scenarios/old_one/scenario.json.erb');
        put(repo, 'scenarios/old_one/ink/a.ink', '== b\n');
    }, (repo) => {
        put(repo, 'scenarios/old_one/scenario.json.erb', '{ "id": "old_one" }\n');
        put(repo, 'scenarios/old_one/ink/a.ink', '== a\n');
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL validator: missing scenarios\/old_one\/scenario\.json\.erb/);
});

test('a new mission folder with ink but no scenario.json.erb is no kit: the validator fails', () => {
    const { r } = branch((repo) => put(repo, 'scenarios/new_one/ink/a.ink', '== a\n'));
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL validator: missing scenarios\/new_one\/scenario\.json\.erb/);
});

test('a folder already on main with no scenario.json.erb is a kit whatever its name', () => {
    const { r } = branch((repo) => put(repo, 'scenarios/test_bits/ink/a.ink', '== b\n'),
        (repo) => put(repo, 'scenarios/test_bits/ink/a.ink', '== a\n'));
    assert.equal(r.status, 0, r.stdout + r.stderr);
});

// ---- scenario data files, and renamed route folders ----
const dataChange = (file) => branch((repo) => put(repo, file, '{ "changed": true }\n'));

test('ink routes: a scenario data file alone runs that scenario\'s routes', () => {
    const { r, ran } = dataChange('scenarios/alpha_one/credits_sections.json');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(ran, /^ran \S+ --only alpha_one$/);
});

test('ink routes: an unknown file type in a scenario folder runs that scenario\'s routes', () => {
    const { ran } = dataChange('scenarios/beta_two/table.xyz');
    assert.match(ran, /^ran \S+ --only beta_two$/);
});

test('ink routes: a data file in a shared folder runs every route', () => {
    allRoutes(dataChange('scenarios/_office_kit/people.yml'), 'shared ink or no scenario of its own: scenarios/_office_kit/people.yml');
});

test('ink routes: graph and mission.json changes plan no routes, a data file beside them does', () => {
    const none = ['dungeon_graph.json', 'dungeon_graph.html', 'dungeon_graph.md', 'mission.json'];
    const { repo } = branch((repo) => {
        for (const n of none) put(repo, `scenarios/alpha_one/${n}`, '{"ok":true,"x":1}\n');
    });
    assert.doesNotMatch(run(repo, ['--list']).stdout, /^plan ink-routes/m);
    put(repo, 'scenarios/alpha_one/data.json', '{}\n');
    assert.match(run(repo, ['--list']).stdout, /^plan ink-routes .*\(keys: alpha_one\)$/m);
});

test('ink routes: a scenario with no routes passes on a data file', () => {
    const { r } = branch((repo) => put(repo, 'scenarios/beta_two/data.json', '{}\n'), (repo) => {
        put(repo, 'tools/run-ink-routes.sh', readFileSync(RUNNER_SRC, 'utf8'));
        for (const d of CHATTER_FOLDERS) put(repo, `scripts/ink_runtime_check/${d}/r1.json`, '{ "mission": "scenarios/alpha_one" }\n');
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /ink-routes\s+PASS\s+.*0 routes, 0 failed.*scope 0 of 4 routes \(keys: beta_two\)/);
});

const OLD = 'scripts/ink_runtime_check/old_routes';
const NEW = 'scripts/ink_runtime_check/new_routes';
const withOld = (repo) => {
    put(repo, 'scenarios/old/scenario.json.erb', '{ "id": "old" }\n');
    put(repo, `${OLD}/route.js`, `${FIXTURE_ROUTE}// scenarios/old: long enough for git to pair the move\n`);
    put(repo, `${OLD}/r1.json`, '{ "mission": "scenarios/old", "n": 1 }\n');
    put(repo, `${OLD}/r2.json`, '{ "mission": "scenarios/old", "n": 2 }\n');
};
const move = (files, to = NEW) => (repo) => {
    mkdirSync(join(repo, to), { recursive: true });
    for (const n of files) renameSync(join(repo, OLD, n), join(repo, to, n));
};

test('a route folder renamed whole is a note and runs under its new name', () => {
    const { r, ran } = branch(move(['route.js', 'r1.json', 'r2.json']), withOld);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, new RegExp(`^plan route-folders note: ${OLD} moved to ${NEW}$`, 'm'));
    assert.match(ran, /^ran \S+ --folder new_routes$/);
});

for (const [what, change] of [
    ['with a route left behind', move(['route.js', 'r1.json'])],
    ['split between two folders', (repo) => { move(['route.js', 'r1.json'])(repo); move(['r2.json'], 'scripts/ink_runtime_check/two_routes')(repo); }],
    ['moved into a folder that runs nothing', move(['r1.json', 'r2.json'])],
    ['moved outside the route folders', move(['route.js', 'r1.json', 'r2.json'], 'scripts/ink_runtime_check/parked')],
]) {
    test(`a route folder ${what} still fails`, () => {
        const { r } = branch(change, withOld);
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stdout, new RegExp(`^FAIL route-folders: .*${OLD} runs no route`, 'm'));
    });
}

// The merge bot fails a train on a dialogue-lint line ("  ERROR ...") although the validator exits 0 (#837).
const validatorSays = (...lines) => (repo) => stub(repo, 'scripts/validate_scenario.rb',
    `#!/usr/bin/env ruby\nputs ${lines.map((l) => JSON.stringify(l)).join(', ')}\nexit 0\n`);
const LINT = '  ERROR ink/npc_a.ink:12 choice repeats the line before it';
const alphaInk = (repo) => put(repo, 'scenarios/alpha_one/ink/npc_a.ink', '== start\nHello.\n-> END\n');

test('a dialogue-lint ERROR with no validator error fails, and names the scenario and the line', () => {
    const { repo, r } = branch(alphaInk, validatorSays('validator ok', LINT, '  WARN ink/npc_a.ink:14 long line'));
    for (const res of [r, run(repo, [])]) {
        assert.equal(res.status, 1, res.stdout + res.stderr);
        assert.match(res.stdout, /^FAIL validator alpha_one \(exit 0, unknown ERROR lines 0, dialogue-lint ERROR lines 1\)$/m);
        assert.ok(res.stdout.includes(LINT), res.stdout);
        assert.doesNotMatch(res.stdout, /long line/);
        assert.match(res.stdout, /PRE-PR FAIL/);
    }
});

test('every offending line is printed, and known validator errors alone still pass', () => {
    const many = Array.from({ length: 25 }, (_, i) => `  ERROR ink/npc_a.ink:${i + 1} fault`);
    const bad = branch(alphaInk, validatorSays('❌ ERROR: a new one', '❌ ERROR: an old one (known: B12)', ...many)).r;
    assert.match(bad.stdout, /unknown ERROR lines 1, dialogue-lint ERROR lines 25\)/);
    for (const l of ['❌ ERROR: a new one', ...many]) assert.ok(bad.stdout.includes(l), l);
    const ok = branch(alphaInk, validatorSays('❌ ERROR: an old one (known: B12)', 'no ERROR lines here')).r;
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
});

test('without the shared list of error lines the validator check fails', () => {
    const { r } = branch(alphaInk, (repo) => moveOut(repo, 'tools/playtest/lib/validator-errors.sh'));
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL validator: tools\/playtest\/lib\/validator-errors\.sh did not load/);
    const empty = branch(alphaInk, (repo) => put(repo, 'tools/playtest/lib/validator-errors.sh', '# nothing\n')).r;
    assert.match(empty.stdout, /FAIL validator: tools\/playtest\/lib\/validator-errors\.sh did not load/);
});

test('pre-pr.sh and train-check.sh hold no error pattern of their own', () => {
    for (const f of [SCRIPT_SRC, join(repoRoot, 'tools', 'playtest', 'train-check.sh')]) {
        const src = readFileSync(f, 'utf8');
        assert.match(src, /tools\/playtest\/lib\/validator-errors\.sh/);
        assert.match(src, /dialogue_lint_error_lines/);
        assert.match(src, /validator_unknown_error_lines/);
        assert.doesNotMatch(src, /grep[^\n]*(❌ ERROR|\+ERROR)/, f);
    }
});
