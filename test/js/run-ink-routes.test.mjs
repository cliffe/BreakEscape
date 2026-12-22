// tools/run-ink-routes.sh: --only (TO1) runs a route that names a key or no mission; --folder runs a whole folder; --list runs none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');
const root = mkdtempSync(join(tmpdir(), 'ink-routes-'));
const put = (p, s) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), s); };
mkdirSync(join(root, 'tools'), { recursive: true });
copyFileSync(join(REPO, 'tools/run-ink-routes.sh'), join(root, 'tools/run-ink-routes.sh'));
// route.js fails the route when its JSON says so, and prints what it ran.
const ROUTE = "const r = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8')); console.log('ran', process.argv[2]); if (r.fail) { console.log('FAIL here'); process.exit(1); }\n";
put('scripts/ink_runtime_check/a_routes/route.js', "const MISSION = 'scenarios/' + 'x'; " + ROUTE);
put('scripts/ink_runtime_check/a_routes/r1.json', '{ "mission": "alpha_one" }\n');
put('scripts/ink_runtime_check/a_routes/r2.json', '{ "mission": "beta_two", "fail": true }\n');
put('scripts/ink_runtime_check/b_routes/route.js', "// plays scenarios/gamma_three\n" + ROUTE);
put('scripts/ink_runtime_check/b_routes/r1.json', '{ "steps": ["gamma_hub"] }\n');
put('scripts/ink_runtime_check/c_routes/route.js', ROUTE);
put('scripts/ink_runtime_check/c_routes/r1.json', '{ "steps": [] }\n');

const run = (...args) => spawnSync('bash', [join(root, 'tools/run-ink-routes.sh'), root, ...args], { encoding: 'utf8' });

test('without --only every route runs, and a failing one is RED', () => {
    const r = run();
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /^ink-routes exit 1: 4 routes, 1 failed$/m);
    assert.match(r.stdout, /^  failing: scripts\/ink_runtime_check\/a_routes\/r2\.json$/m);
});

test('--only runs the routes that name a key, plus any route that names no mission', () => {
    const r = run('--only', 'alpha_one');
    assert.equal(r.status, 0, r.stdout);
    // a_routes/r1 names alpha_one; c_routes/r1 names no mission so runs anyway; the other two are skipped.
    assert.match(r.stdout, /^ink-routes exit 0: 2 routes, 0 failed \(2 skipped\)$/m);
});

test('a key in route.js picks every route in that folder; an ink file stem picks too', () => {
    assert.match(run('--only', 'gamma_three').stdout, /^ink-routes exit 0: 2 routes, 0 failed \(2 skipped\)$/m);
    assert.match(run('--only', 'gamma_hub').stdout, /^ink-routes exit 0: 2 routes, 0 failed \(2 skipped\)$/m);
});

test('a broken route for a picked id is still RED', () => {
    const r = run('--only', 'beta_two');
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /^ink-routes exit 1: 2 routes, 1 failed \(2 skipped\)$/m);
});

test('--only with no key, or an empty key, is refused', () => {
    assert.equal(run('--only').status, 2);
    assert.equal(run('--only', '').status, 2);
    assert.equal(run('stray').status, 2);
});

test('--folder runs every route in the named folder and nothing else', () => {
    const r = run('--folder', 'a_routes');
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /^ink-routes exit 1: 2 routes, 1 failed \(2 skipped\)$/m);
    assert.doesNotMatch(r.stdout, /b_routes|c_routes/);
});

test('--folder with --only runs a route that either picks', () => {
    // b_routes by folder (1); alpha_one picks a_routes/r1, and c_routes/r1 names no mission (2).
    const r = run('--folder', 'b_routes', '--only', 'alpha_one');
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /^ink-routes exit 0: 3 routes, 0 failed \(1 skipped\)$/m);
});

test('--list prints the routes that would run and runs none', () => {
    const r = run('--list', '--only', 'alpha_one');
    assert.equal(r.status, 0, r.stdout);
    assert.doesNotMatch(r.stdout, /^ran /m);
    assert.match(r.stdout, /^scripts\/ink_runtime_check\/a_routes\/r1\.json$/m);
    assert.match(r.stdout, /^ink-routes list: 2 of 4 routes$/m);
    assert.match(run('--list').stdout, /^ink-routes list: 4 of 4 routes$/m);
    assert.match(spawnSync('bash', [join(root, 'tools/run-ink-routes.sh'), '--list'], { cwd: root, encoding: 'utf8' }).stdout,
        /^ink-routes list: 4 of 4 routes$/m, 'the repo root defaults to the script\'s parent');
});

test('--folder refuses a missing or odd folder name', () => {
    assert.equal(run('--folder').status, 2);
    assert.equal(run('--folder', '../x_routes').status, 2);
    assert.equal(run('--folder', 'a_route').status, 2);
});

// --deps: what the route.js files load from outside scenarios/ and the route folders.
const HEAD = "const REPO = path.resolve(__dirname, '../../..');\n";
function depsRepo(route, files = {}) {
    const repo = mkdtempSync(join(tmpdir(), 'ink-deps-'));
    const add = (p, s) => { mkdirSync(dirname(join(repo, p)), { recursive: true }); writeFileSync(join(repo, p), s); };
    add('tools/run-ink-routes.sh', '');
    copyFileSync(join(REPO, 'tools/run-ink-routes.sh'), join(repo, 'tools/run-ink-routes.sh'));
    add('scripts/ink_runtime_check/a_routes/route.js', route);
    for (const [p, s] of Object.entries(files)) add(p, s);
    return spawnSync('bash', [join(repo, 'tools/run-ink-routes.sh'), repo, '--deps'], { encoding: 'utf8' });
}

test('--deps follows path.join(REPO, ...) paths and their imports all the way down, and runs nothing', () => {
    const r = depsRepo(`${HEAD}require(path.join(REPO, 'public/js/a.js'));
x(path.join(REPO, 'lib', 'b.rb'), path.join(REPO, MISSION, 'ink'), path.join(REPO, 'scenarios', d, 'ink'));
require('../helper');\n`, {
        'public/js/a.js': "import {\n    b,\n} from './sub/b.js?v=2';\n",
        'public/js/sub/b.js': "export * from '../c.js';\nconst d = () => import('./d.js');\n",
        'public/js/c.js': "import './gone.js';\n",
        'lib/b.rb': "require 'json'\nrequire_relative 'e'\n",
        'scripts/ink_runtime_check/helper': '',
    });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split('\n'), ['tools/run-ink-routes.sh', 'lib/b.rb', 'lib/e.rb', 'public/js/a.js',
        'public/js/c.js', 'public/js/gone.js', 'public/js/sub/b.js', 'public/js/sub/d.js']);
});

for (const [what, route, files] of [
    ['a computed path under REPO', `${HEAD}require(path.join(REPO, WHERE));\n`],
    ['a path under REPO joined by +', `${HEAD}require(path.join(REPO, 'public/' + x));\n`],
    ['REPO used another way', `${HEAD}require(REPO + '/x.js');\n`],
    ['a computed import in an engine file', `${HEAD}require(path.join(REPO, 'public/a.js'));\n`, { 'public/a.js': 'import(name);\n' }],
    ['nothing found', 'console.log(1);\n'],
]) {
    test(`--deps exits 1 when it cannot tell: ${what}`, () => {
        const r = depsRepo(route, files);
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.equal(r.stdout, '');
    });
}

test('--deps on this tree has the known dependencies and not core/game.js', () => {
    const r = spawnSync('bash', [join(REPO, 'tools/run-ink-routes.sh'), REPO, '--deps'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const deps = r.stdout.trim().split('\n');
    const js = 'public/break_escape/js';
    for (const p of ['tools/run-ink-routes.sh', 'public/break_escape/assets/vendor/ink.js', 'lib/break_escape/scenario_binding.rb',
        `${js}/systems/npc-needs-chatter.js`, `${js}/systems/room-hearing.js`, `${js}/systems/npc-needs.js`,
        `${js}/minigames/person-chat/dialogue-pacing.js`, `${js}/systems/compass8.js`, `${js}/utils/phaser-alive.js`]) {
        assert.ok(deps.includes(p), p);
    }
    assert.ok(!deps.includes(`${js}/core/game.js`));
});
