// tools/run-ink-routes.sh --only (TO1): a route runs when it or its route.js names a key, or names no mission.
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
put('scripts/ink_runtime_check/b_routes/r1.json', '{ "steps": ["gamma_hub.json"] }\n');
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

test('a key in route.js picks every route in that folder; an ink file name picks too', () => {
    assert.match(run('--only', 'gamma_three').stdout, /^ink-routes exit 0: 2 routes, 0 failed \(2 skipped\)$/m);
    assert.match(run('--only', 'gamma_hub.json').stdout, /^ink-routes exit 0: 2 routes, 0 failed \(2 skipped\)$/m);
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
