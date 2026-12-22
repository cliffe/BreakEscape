// tools/run-ink-routes.sh: --only (TO1) runs a route that names a key or no mission; --folder runs a whole folder; --list runs none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, realpathSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

// Queueing: a stand-in heavy-slot.sh beside the copied runner notes its arguments and runs the command.
test('a route run queues through heavy-slot.sh beside the runner, with arguments and exit code unchanged', () => {
    const base = mkdtempSync(join(tmpdir(), 'ink queue '));
    const add = (p, s) => { mkdirSync(dirname(join(base, p)), { recursive: true }); writeFileSync(join(base, p), s); };
    mkdirSync(join(base, 'tools'));
    copyFileSync(join(REPO, 'tools/run-ink-routes.sh'), join(base, 'tools/run-ink-routes.sh'));
    add('tools/heavy-slot.sh', `printf '%s\\n' "$@" >> "$(dirname "$0")/../queued"; shift 2; HEAVY_SLOT_HELD=1 exec "$@"\n`);
    // The root is another checkout, with no heavy-slot.sh of its own.
    add('other tree/scripts/ink_runtime_check/a_routes/route.js', ROUTE);
    add('other tree/scripts/ink_runtime_check/a_routes/r 1.json', '{ "fail": true }\n');
    const runner = join(base, 'tools/run-ink-routes.sh');
    const tree = join(base, 'other tree');
    const clean = { ...process.env };
    for (const k of ['CI', 'HEAVY_SLOT_HELD', 'HEAVY_SLOT_SKIP', 'RUN_INK_ROUTES_QUEUED']) delete clean[k];
    const call = (args, extra = {}) => spawnSync('bash', [runner, tree, ...args], { env: { ...clean, ...extra }, encoding: 'utf8' });
    const queued = () => (existsSync(join(base, 'queued')) ? readFileSync(join(base, 'queued'), 'utf8') : '');

    const r = call(['--only', 'two words']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^ink-routes exit 1: 1 routes, 1 failed \(0 skipped\)$/m);
    assert.equal(queued(), ['--label', 'run-ink-routes', 'bash', runner, tree, '--only', 'two words', ''].join('\n'));

    rmSync(join(base, 'queued'));
    for (const extra of [{ HEAVY_SLOT_HELD: '1' }, { HEAVY_SLOT_HELD: 'gave-up' }, { HEAVY_SLOT_SKIP: '1' }, { CI: 'true' }]) {
        const b = call([], extra);
        assert.equal(b.status, 1, b.stdout + b.stderr);
        assert.equal(queued(), '', JSON.stringify(extra));
    }
    for (const args of [['--list'], ['--deps'], ['--only'], ['stray']]) {
        call(args);
        assert.equal(queued(), '', args.join(' '));
    }
    rmSync(join(base, 'tools/heavy-slot.sh'));
    assert.equal(call([]).status, 1);
    assert.equal(queued(), '');
});

// The real heavy-slot.sh with a lock folder it cannot make: the runner must run once, not queue itself for ever.
// Bounded: a scope with a task limit where one can be made, and a timeout.
test('with no queue to be had, a route run happens once', () => {
    const base = mkdtempSync(join(tmpdir(), 'ink noqueue '));
    const add = (p, s) => { mkdirSync(dirname(join(base, p)), { recursive: true }); writeFileSync(join(base, p), s); };
    mkdirSync(join(base, 'tools'));
    for (const f of ['run-ink-routes.sh', 'heavy-slot.sh']) copyFileSync(join(REPO, 'tools', f), join(base, 'tools', f));
    add('scripts/ink_runtime_check/a_routes/route.js', ROUTE);
    add('scripts/ink_runtime_check/a_routes/r.json', '{}\n');
    const clean = { ...process.env, HEAVY_SLOT_DIR: '/proc/nonexistent/x', HEAVY_SLOT_MEM_CAP: 'off' };
    for (const k of ['CI', 'HEAVY_SLOT_HELD', 'HEAVY_SLOT_SKIP', 'RUN_INK_ROUTES_QUEUED']) delete clean[k];
    const limit = ['--user', '--scope', '--quiet', '--collect', '-p', 'TasksMax=60', '--'];
    const scoped = spawnSync('systemd-run', [...limit, 'true']).status === 0;
    const cmd = ['bash', join(base, 'tools/run-ink-routes.sh'), base];
    const [exe, ...args] = scoped ? ['systemd-run', ...limit, ...cmd] : cmd;
    // Without a task limit the timeout alone bounds a regression, so make it short.
    const r = spawnSync('timeout', ['-s', 'KILL', scoped ? '30' : '5', exe, ...args], { env: clean, encoding: 'utf8', cwd: base });
    assert.equal(r.status, 0, r.stdout + r.stderr.slice(0, 2000));
    assert.match(r.stdout, /^ink-routes exit 0: 1 routes, 0 failed/m);
    assert.equal((r.stderr.match(/no queue here/g) ?? []).length, 1, r.stderr.slice(0, 2000));
});

// The runner's own guard, against a heavy-slot.sh that marks nothing.
test('the runner queues itself at most once, whatever heavy-slot.sh sets', () => {
    const base = mkdtempSync(join(tmpdir(), 'ink once '));
    const add = (p, s) => { mkdirSync(dirname(join(base, p)), { recursive: true }); writeFileSync(join(base, p), s); };
    mkdirSync(join(base, 'tools'));
    copyFileSync(join(REPO, 'tools/run-ink-routes.sh'), join(base, 'tools/run-ink-routes.sh'));
    add('tools/heavy-slot.sh', `q="$(dirname "$0")/../queued"; echo x >> "$q"; [ "$(wc -l < "$q")" -lt 3 ] || exit 9; shift 2; exec "$@"\n`);
    add('scripts/ink_runtime_check/a_routes/route.js', ROUTE);
    add('scripts/ink_runtime_check/a_routes/r.json', '{}\n');
    const clean = { ...process.env };
    for (const k of ['CI', 'HEAVY_SLOT_HELD', 'HEAVY_SLOT_SKIP', 'RUN_INK_ROUTES_QUEUED']) delete clean[k];
    const r = spawnSync('bash', [join(base, 'tools/run-ink-routes.sh'), base], { env: clean, encoding: 'utf8', timeout: 20000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(readFileSync(join(base, 'queued'), 'utf8'), 'x\n');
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

const lines = (r) => r.stdout.trim().split('\n').map((l) => l.split('\t'));

test('--deps follows path.join(REPO, ...) paths and their load-time imports all the way down, and runs nothing', () => {
    const r = depsRepo(`${HEAD}require(path.join(REPO, 'public/js/a.js'));
x(path.join(REPO, 'lib', 'b.rb'), path.join(REPO, MISSION, 'ink'), path.join(REPO, 'scenarios', d, 'ink'));
require('../helper');\n`, {
        'public/js/a.js': "import {\n    b,\n} from './sub/b.js?v=2';\n",
        'public/js/sub/b.js': "export * from '../c.js';\nconst d = () => import('./d.js');\nconst e = () => import(name);\n",
        'public/js/c.js': "import './gone.js';\n",
        'lib/b.rb': "require 'json'\nrequire_relative 'e'\n",
        'scripts/ink_runtime_check/helper': '',
    });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(lines(r).map(([f]) => f), ['tools/run-ink-routes.sh', 'lib/b.rb', 'lib/e.rb', 'public/js/a.js',
        'public/js/c.js', 'public/js/gone.js', 'public/js/sub/b.js'], 'not the lazy d.js');
    assert.ok(lines(r).every(([, users]) => users === '*'), r.stdout);
});

test('--deps names the folders that load each file, through a helper too, and * when all do', () => {
    const load = (f) => `${HEAD}require(path.join(REPO, 'public/all.js'));\n${f}`;
    const r = depsRepo(load("require('../helper.js');\n"), {
        'scripts/ink_runtime_check/b_routes/route.js': load("require('../helper.js');\n"),
        'scripts/ink_runtime_check/c_routes/route.js': load("import('../../../public/own.js');\n"),
        'scripts/ink_runtime_check/helper.js': `${HEAD}require(path.join(REPO, 'public/shared.js'));\n`,
        'public/all.js': '', 'public/shared.js': '', 'public/own.js': '',
    });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(lines(r), [['tools/run-ink-routes.sh', '*'], ['public/all.js', '*'],
        ['public/own.js', 'c_routes'], ['public/shared.js', 'a_routes b_routes']]);
});

for (const [what, route, files] of [
    ['a computed path under REPO', `${HEAD}require(path.join(REPO, WHERE));\n`],
    ['a path under REPO joined by +', `${HEAD}require(path.join(REPO, 'public/' + x));\n`],
    ['REPO used another way', `${HEAD}require(REPO + '/x.js');\n`],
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
    const users = new Map(lines(r));
    const deps = [...users.keys()];
    const js = 'public/break_escape/js';
    for (const p of ['tools/run-ink-routes.sh', 'public/break_escape/assets/vendor/ink.js', 'lib/break_escape/scenario_binding.rb',
        `${js}/systems/npc-needs-chatter.js`, `${js}/systems/room-hearing.js`, `${js}/systems/npc-needs.js`,
        `${js}/minigames/person-chat/dialogue-pacing.js`, `${js}/systems/compass8.js`, `${js}/utils/phaser-alive.js`]) {
        assert.ok(deps.includes(p), p);
    }
    for (const p of [`${js}/core/game.js`, `${js}/core/player.js`, `${js}/systems/tts-manager.js`, `${js}/systems/apply-actions.js`]) {
        assert.ok(!deps.includes(p), p);
    }
    for (const p of ['tools/run-ink-routes.sh', 'public/break_escape/assets/vendor/ink.js']) assert.equal(users.get(p), '*', p);
    const chatter = users.get(`${js}/systems/npc-needs-chatter.js`);
    assert.notEqual(chatter, '*');
    assert.equal(users.get(`${js}/systems/npc-needs.js`), chatter);
});

// What really loads: import each module in plain node with a resolve hook that logs every file resolved, then
// call use (source text, m = the last module). A top-level lazy import() would show here.
function reallyLoads(base, modules, use = '') {
    const log = join(mkdtempSync(join(tmpdir(), 'ink-hook-')), 'log');
    writeFileSync(log, '');
    const hooks = `import { appendFileSync } from 'node:fs';
let log;
export function initialize(d) { log = d; }
export async function resolve(s, c, next) { const r = await next(s, c); appendFileSync(log, r.url + '\\n'); return r; }`;
    const main = `import { register } from 'node:module';
import { readFileSync } from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(${JSON.stringify(hooks)}), { data: ${JSON.stringify(log)} });
let m;
for (const u of ${JSON.stringify(modules.map((p) => pathToFileURL(join(base, p)).href))}) m = await import(u);
await new Promise((r) => setTimeout(r, 100));
const atLoad = readFileSync(${JSON.stringify(log)}, 'utf8');
${use}
await new Promise((r) => setTimeout(r, 100));
console.log(JSON.stringify({ atLoad, after: readFileSync(${JSON.stringify(log)}, 'utf8') }));`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', main], { encoding: 'utf8', timeout: 60000 });
    assert.equal(r.status, 0, r.stderr);
    const { atLoad, after } = JSON.parse(r.stdout.trim().split('\n').pop());
    const prefix = pathToFileURL(base).href + '/';
    const files = (s) => [...new Set(s.split('\n').filter((u) => u.startsWith(prefix)).map((u) => u.slice(prefix.length).replace(/[?#].*$/, '')))];
    return { atLoad: files(atLoad), after: files(after) };
}

test('the load hook sees a top-level lazy import', () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'ink-lazy-')));
    writeFileSync(join(dir, 'a.mjs'), "await import('./b.mjs');\nexport const f = () => import('./c.mjs');\n");
    writeFileSync(join(dir, 'b.mjs'), '');
    writeFileSync(join(dir, 'c.mjs'), '');
    assert.deepEqual(reallyLoads(dir, ['a.mjs']).atLoad, ['a.mjs', 'b.mjs']);
});

test('on this tree, everything the route-loaded engine modules load is in --deps, and the routes\' call loads nothing more', () => {
    const r = spawnSync('bash', [join(REPO, 'tools/run-ink-routes.sh'), REPO, '--deps'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const deps = lines(r).map(([f]) => f);
    const chatter = 'public/break_escape/js/systems/npc-needs-chatter.js';
    const engine = deps.filter((p) => p.startsWith('public/') && !p.includes('/vendor/') && /\.m?js$/.test(p));
    // The chatter module last: the call below is on it.
    const got = reallyLoads(realpathSync(REPO), [...engine.filter((p) => p !== chatter), chatter], `
let n = 0;
const story = { ChoosePathString() {}, get canContinue() { return n++ < 2; }, currentTags: ['speaker:npc:b'],
    Continue: () => (n === 1 ? 'Craig: hello' : 'untagged') };
if (m.exchangeLinesFromStory(story, 'k', 'a', [{ id: 'craig', displayName: 'Craig' }]).length !== 2) process.exit(3);`);
    assert.ok(got.atLoad.includes(chatter), got.atLoad.join(' '));
    assert.deepEqual(got.atLoad.filter((p) => !deps.includes(p)), []);
    assert.deepEqual(got.after, got.atLoad);
});
