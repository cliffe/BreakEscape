// tools/pre-pr.sh against a throwaway git repo: happy path, --list changing nothing,
// --quick skipping test runs, and each refusal (trailers, foreign graphs, stale graphs,
// mapping drift, usage).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
    mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync, readFileSync,
    existsSync, rmSync, realpathSync, readdirSync, statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const SCRIPT_SRC = join(repoRoot, 'tools', 'pre-pr.sh');
const SLOT_SRC = join(repoRoot, 'tools', 'heavy-slot.sh');
const TIER_SRC = join(repoRoot, 'tools', 'playtest', 'train-tier.sh');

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
    stub(repo, 'tools/run-ink-routes.sh', `#!/usr/bin/env bash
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
        env: { ...trainEnv(), PRE_PR_BASE: 'origin/main', BUNDLE_PATH: join(repo, 'vendor/bundle'), ...extraEnv },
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

test('--quick skips node and Rails test runs', () => {
    const repo = makeRepo();
    put(repo, 'public/break_escape/js/systems/ending-check.js', 'export const x = 1;\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'engine');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /js-tests\s+SKIP/);
    assert.equal(existsSync(join(repo, 'test-js.ran')), false);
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

test('refuses mapping-index drift', () => {
    const repo = makeRepo();
    stub(repo, 'tools/check_mapping_index_drift.rb', `#!/usr/bin/env ruby
puts 'MAPDRIFT scenarios/alpha_one/scenario.json.erb npc base[0]=a head[0]=b'
puts 'MAPDRIFT-CHECK 1 scenarios, 1 failures'
exit 1
`);
    put(repo, 'scenarios/alpha_one/scenario.json.erb', '{ "id": "alpha_one", "npcs": [], "z": 3 }\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'scenario drift');
    const r = run(repo, ['--quick']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /mapping-drift\s+FAIL|FAIL mapping-drift/);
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
// setup adds files to the base (origin/main) first. anyStatus: the validator refuses a kit with no
// scenario.json.erb (a separate, older gap), so that case checks the route scope only.
function routeScope(files, setup, anyStatus = false) {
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
    if (!anyStatus) assert.equal(r.status, 0, r.stdout + r.stderr);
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
            ? `#!/usr/bin/env bash\ncase " $* " in *" --list "*) echo "ink-routes list: 9 of 9 routes"; exit 0 ;; esac\necho "ran $*" > "$(dirname "$0")/../ink-routes.ran"\necho "ink-routes exit 0: 9 routes, 0 failed"\n`
            : '// x\n';
        const { r, ran } = routeScope({ ...SCEN, [file]: extra }, null, file.includes('_office_kit'));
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
case " $* " in *" --list "*) exit 0 ;; esac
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
