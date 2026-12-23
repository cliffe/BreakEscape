// The ruby tier (TO1): a train that changes only *.rb under app/ (not views, assets or javascript) or config/
// (not config/break_escape) runs the full check without the whole JS suite, shell-x or the corpus chain, plus
// the JS tests tools/playtest/scenario-tests.rb --ruby picks at train time. It needs a fresh green safety-net
// gate (TRAIN_TIER_GATE); a red gate also sends the tts, docs, ink and scenario tiers to full. Runs the real
// scripts against a throwaway git repo, with stub Rails, server, rubocop, smoke and kit tests.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { trainEnv } from './helpers/train-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const top = join(here, '..', '..');
// The outer train's settings stay out (helpers/train-env.mjs says which and why); so does RUBY, which the stubs set.
const { RUBY: _r, ...cleanEnv } = trainEnv();
let root, repo, stubs, env, port;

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
    const r = spawnSync('ruby', ['tools/playtest/scenario-tests.rb', '--ruby', ...args], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim().split('\n').filter(Boolean);
}
// A branch off main with one commit; train-check.sh compares main...HEAD.
function branch(name, edit) {
    git(repo, 'checkout', '-q', 'main');
    git(repo, 'checkout', '-q', '-B', name);
    edit();
    commit(name);
}
const SHA = '0123456789abcdef0123456789abcdef01234567';
const now = () => Math.floor(Date.now() / 1000);
let gateN = 0;
function gateFile(body) {
    const p = join(root, `gate-${gateN++}`);
    writeFileSync(p, body);
    return p;
}
// The tier and gate lines train-check.sh would use (its dry mode: no lock, server or test).
function printTier(extra = {}) {
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-check.sh'), repo, join(root, 'out-print'), '3994'],
        { encoding: 'utf8', env: { ...env, TRAIN_CHECK_PRINT_TIER: '1', ...extra } });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return r.stdout;
}
function train(name, extra = {}) {
    const out = join(root, `out-${name.replace(/\W/g, '_')}`);
    const log = join(root, `rails-${name.replace(/\W/g, '_')}.log`);
    const r = spawnSync('bash', [join(repo, 'tools/playtest/train-check.sh'), repo, out, String(port)],
        { encoding: 'utf8', env: { ...env, TESTS_LOCK: join(root, 'tests.lock'), RAILS_LOG: log, ...extra } });
    return { r, sum: readFileSync(join(out, 'summary.txt'), 'utf8'), rails: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}
const PASSING = "import test from 'node:test';\ntest('ok', () => {});\n";
const GAME = 'module BreakEscape\n  class Game\n    def ready?\n      true\n    end\n  end\nend\n';

// A port nothing listens on now, so two trains running this file at once do not collide.
const freePort = () => new Promise((res) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

before(async () => {
    port = await freePort();
    root = realpathSync(mkdtempSync(join(tmpdir(), 'train-tier-ruby-')));
    repo = join(root, 'repo');
    stubs = join(root, 'stubs');
    mkdirSync(repo);
    mkdirSync(stubs);
    // `bundle exec rails server ... -p <port>` answers HTTP on the port until killed.
    writeFileSync(join(stubs, 'bundle'), '#!/usr/bin/env bash\nwhile [ "$#" -gt 0 ]; do [ "$1" = -p ] && p="$2"; shift; done\n' +
        'exec node -e "require(\'http\').createServer((q, s) => s.end(\'ok\')).listen(+process.argv[1], \'127.0.0.1\')" "$p"\n');
    chmodSync(join(stubs, 'bundle'), 0o755);
    env = { ...cleanEnv, PATH: `${stubs}:${dirname(process.execPath)}:${process.env.PATH}` };
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    for (const s of ['train-tier.sh', 'train-check.sh', 'scenario-tests.rb', 'lib/validator-errors.sh']) put(`tools/playtest/${s}`, readFileSync(join(top, 'tools/playtest', s), 'utf8'));
    put('bin/test-js', readFileSync(join(top, 'bin/test-js'), 'utf8'), 0o755);
    put('.gitignore', 'node_modules\n.bundle\n');
    // Stubs: bin/rails logs what it ran, makes a game for `runner new-game.rb`, and fails a test file that says
    // FAIL_ME; rubocop, smoke and the kit tests pass.
    put('bin/rails', '#!/usr/bin/env bash\nif [ "$1" = runner ]; then echo GAME_ID=7; exit 0; fi\nshift\necho "rails test $*" >> "$RAILS_LOG"\n' +
        'if grep -rl FAIL_ME test/models config >/dev/null 2>&1; then echo "1 runs, 1 assertions, 1 failures, 0 errors, 0 skips"; exit 1; fi\n' +
        'echo "3 runs, 3 assertions, 0 failures, 0 errors, 0 skips"\n', 0o755);
    put('bin/rubocop', '#!/usr/bin/env bash\necho "2 files inspected, no offenses detected"\n', 0o755);
    put('tools/playtest/train-smoke.mjs', "console.log('TRAIN-SMOKE 3 games ok');\n");
    for (const k of ['test_kit_ledger', 'test_office_kit', 'test_proof5']) put(`planning_notes/phishing_and_social_engineering/awareness/${k}.py`, 'pass\n');
    put('test/models/break_escape/payload_scan_opened_state_test.rb', "# Dir.glob('scenarios/*/scenario.json.erb')\n");
    // App and config Ruby, a view, the engine config and a scenario with ink.
    put('app/models/break_escape/game.rb', GAME);
    put('app/controllers/break_escape/games_controller.rb', 'module BreakEscape\n  class GamesController\n  end\nend\n');
    put('app/views/break_escape/games/show.html.erb', '<div></div>\n');
    put('config/routes.rb', 'BreakEscape::Engine.routes.draw do\nend\n');
    put('config/initializers/break_escape.rb', '# settings\n');
    put('config/break_escape/realism.yml', 'a: 1\n');
    put('public/break_escape/js/main.js', "import { c } from '../config/combat-config.js';\n");
    put('lib/break_escape.rb', "require 'break_escape/engine'\n");
    put('scenarios/alpha_one/scenario.json.erb', '{ "scenario_brief": "alpha_one" }\n');
    put('scenarios/alpha_one/ink/a.ink', 'Hello\n');
    // JS tests: one reads game.rb by path, one reaches a helper that names an app/ path, one starts Rails, one is unrelated.
    put('test/js/reads-game.test.mjs', "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { readFileSync } from 'node:fs';\n" +
        "test('game model', () => assert.match(readFileSync('app/models/break_escape/game.rb', 'utf8'), /class Game\\b/));\n");
    put('test/js/helpers/app-paths.mjs', "export const routes = 'config/routes.rb';\n");
    put('test/js/through-helper.test.mjs', "import { routes } from './helpers/app-paths.mjs';\n" + PASSING);
    put('test/js/runs-rails.test.mjs', "const cmd = ['bin/rails', 'runner', 'x.rb'];\n" + PASSING);
    put('test/js/unrelated.test.mjs', "// app/models/break_escape/game.rb is named only in this comment\n" + PASSING);
    commit('base');
});
after(() => { rmSync(root, { recursive: true, force: true }); });

test('app/ and config/ Ruby alone is the ruby tier; any other file, a view, config/break_escape or yml is full', () => {
    assert.equal(tier('app/models/break_escape/game.rb'), 'ruby 1 files: 1 app, 0 config');
    assert.equal(tier('app/models/break_escape/game.rb', 'config/routes.rb', 'config/initializers/break_escape.rb'), 'ruby 3 files: 1 app, 2 config');
    assert.equal(tier('app/models/break_escape/game.rb', 'docs/notes.md'), 'full ruby source with other files in one train');
    assert.match(tier('docs/notes.md', 'app/models/break_escape/game.rb'), /^full /);
    assert.match(tier('app/models/break_escape/game.rb', 'public/break_escape/js/main.js'), /^full public\/break_escape\/js\/main\.js needs the full check$/);
    assert.match(tier('app/models/break_escape/game.rb', 'tts_cache/a/b.mp3'), /^full /);
    assert.match(tier('app/views/break_escape/games/show.html.erb'), /^full .* needs the full check$/);
    assert.match(tier('app/views/x.rb'), /^full app\/views\/x\.rb needs the full check$/);
    assert.match(tier('app/assets/x.rb'), /^full /);
    assert.match(tier('app/javascript/x.rb'), /^full /);
    assert.match(tier('config/break_escape/x.rb'), /^full config\/break_escape\/x\.rb needs the full check$/);
    assert.match(tier('config/break_escape/realism.yml'), /^full /);
    assert.match(tier('config/locales/en.yml'), /^full config\/locales\/en\.yml needs the full check$/);
    assert.match(tier('lib/break_escape.rb'), /^full /);
    // M1: an app/ or config/ Ruby path gone from HEAD (deleted, or a rename's old side) is full.
    assert.equal(tier('app/models/break_escape/gone.rb'), 'full app/models/break_escape/gone.rb is deleted or renamed');
    assert.equal(tier('config/initializers/gone.rb'), 'full config/initializers/gone.rb is deleted or renamed');
    assert.match(tier('app/models/x.js'), /^full /);
});

test('a ruby file first in a long list still reads all input under pipefail', () => {
    const list = ['app/models/break_escape/game.rb', ...Array.from({ length: 3500 }, (_, i) => `docs/zz_example_${i}.md`)].join('\n');
    const r = spawnSync('bash', ['-c', 'set -o pipefail; printf "%s\\n" "$LIST" | bash tools/playtest/train-tier.sh'],
        { cwd: repo, encoding: 'utf8', env: { ...cleanEnv, LIST: list } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), 'full ruby source with other files in one train');
});

test('the --ruby pick: an app/ path, a helper, a Rails start; not an unrelated test or a comment', () => {
    const files = pick('--base', 'main', 'app/models/break_escape/game.rb');
    assert.deepEqual(files, ['test/js/reads-game.test.mjs', 'test/js/runs-rails.test.mjs', 'test/js/through-helper.test.mjs']);
    const why = pick('--why', '--base', 'main', 'app/models/break_escape/game.rb').join('\n');
    assert.match(why, /^path\ttest\/js\/reads-game\.test\.mjs$/m);
    assert.match(why, /^runs\ttest\/js\/runs-rails\.test\.mjs$/m);
    assert.match(why, /^via test\/js\/helpers\/app-paths\.mjs\ttest\/js\/through-helper\.test\.mjs$/m);
    // Only test files are printed, never helpers.
    assert.ok(files.every((f) => f.endsWith('.test.mjs')));
    // Not an app/ or config/ Ruby file, or a lib/ fact that fails: exit 3, so the train runs full.
    assert.equal(spawnSync('ruby', ['tools/playtest/scenario-tests.rb', '--ruby', 'lib/break_escape.rb'], { cwd: repo }).status, 3);
});

test('a new test file that names an app/ path is picked with no list edited', () => {
    branch('train/new-reader', () => put('test/js/new-reader.test.mjs', "const f = 'app/controllers/break_escape/games_controller.rb';\n" + PASSING));
    assert.ok(pick('--base', 'main', 'app/models/break_escape/game.rb').includes('test/js/new-reader.test.mjs'));
    git(repo, 'checkout', '-q', 'main');
    assert.ok(!pick('--base', 'main', 'app/models/break_escape/game.rb').includes('test/js/new-reader.test.mjs'));
});

test('the lib and engine facts: an app/ path in lib/ or the engine JS fails the pick (exit 3)', () => {
    branch('train/lib-reads-app', () => put('lib/break_escape/reader.rb', "File.read('app/models/break_escape/game.rb')\n"));
    let r = spawnSync('ruby', ['tools/playtest/scenario-tests.rb', '--ruby', 'app/models/break_escape/game.rb'], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 3);
    assert.match(r.stderr, /lib fact fails/);
    branch('train/engine-reads-app', () => put('public/break_escape/js/x.js', "fetch('app/models/break_escape/game.rb');\n"));
    r = spawnSync('ruby', ['tools/playtest/scenario-tests.rb', '--ruby', 'app/models/break_escape/game.rb'], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 3);
    assert.match(r.stderr, /engine fact fails/);
    git(repo, 'checkout', '-q', 'main');
});

test('the gate: green and fresh allows the ruby tier; stale, red, missing, unreadable or unset runs full', () => {
    branch('train/ruby-gate', () => put('app/models/break_escape/game.rb', GAME + '# edited\n'));
    let out = printTier({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 60} B57\n`) });
    assert.match(out, /^tier ruby: 1 files: 1 app, 0 config; js-tests: 3$/m);
    assert.match(out, /^gate: green \(green 0123456789 run B57, \d+s old\)$/m);
    // A run id of any form, and no trailing newline.
    assert.match(printTier({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} M3`) }), /^tier ruby: /m);
    const full = (extra, why) => {
        const o = printTier(extra);
        assert.match(o, /^tier full: gate \w+, was ruby 1 files: 1 app, 0 config$/m, o);
        assert.match(o, new RegExp(`^gate: ${why}.*the ruby tier needs a fresh green gate, so this train runs full$`, 'm'), o);
    };
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 93700} B50\n`) }, 'stale \\(green 0123456789 run B50, \\d+s old, over 93600s\\)');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 100} B50\n`), TRAIN_TIER_GATE_MAX_AGE: '50' }, 'stale ');
    full({ TRAIN_TIER_GATE: gateFile(`red ${SHA} ${now() - 60} B56\n`) }, 'red \\(red 0123456789 run B56');
    full({ TRAIN_TIER_GATE: join(root, 'no-such-gate') }, 'missing ');
    full({}, 'unset \\(TRAIN_TIER_GATE is not set\\)');
    full({ TRAIN_TIER_GATE: '' }, 'unset ');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()}\n`) }, 'unreadable \\(the gate line has 3 fields, not 4\\)');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B1 extra\n`) }, 'unreadable \\(the gate line has 5 fields');
    full({ TRAIN_TIER_GATE: gateFile(`GREEN ${SHA} ${now()} B1\n`) }, 'unreadable \\(the gate status is neither green nor red\\)');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} yesterday B1\n`) }, 'unreadable \\(the gate epoch is not a number\\)');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B1\ngreen ${SHA} ${now()} B2\n`) }, 'unreadable \\(the gate file is not exactly one line\\)');
    full({ TRAIN_TIER_GATE: gateFile('') }, 'unreadable ');
    // L2: the tested sha is 40 lower-case hex; CRLF and blank lines before or after the line are unreadable.
    full({ TRAIN_TIER_GATE: gateFile(`green abc123 ${now()} B1\n`) }, "unreadable \\(the gate's tested sha is not 40 hex characters\\)");
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA.toUpperCase()} ${now()} B1\n`) }, "unreadable \\(the gate's tested sha is not 40 hex");
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA}0 ${now()} B1\n`) }, "unreadable \\(the gate's tested sha is not 40 hex");
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B1\r\n`) }, 'unreadable \\(the gate file has a carriage return \\(CRLF\\)\\)');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B1\n\n`) }, 'unreadable \\(the gate file is not exactly one line\\)');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B1\n\n\n`) }, 'unreadable \\(the gate file is not exactly one line\\)');
    full({ TRAIN_TIER_GATE: gateFile(`\ngreen ${SHA} ${now()} B1\n`) }, 'unreadable \\(the gate file is not exactly one line\\)');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() + 86400} B1\n`) }, 'unreadable \\(the gate epoch is in the future');
    full({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B1\n`), TRAIN_TIER_GATE_MAX_AGE: '1d' }, 'unreadable ');
    // TRAIN_CHECK_TIER=full still wins, and the gate line is still written.
    out = printTier({ TRAIN_CHECK_TIER: 'full', TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B57\n`) });
    assert.match(out, /^tier full: TRAIN_CHECK_TIER=full$/m);
    assert.match(out, /^gate: green /m);
});

test('the gate: red sends the ink, scenario and tts tiers to full; unset, stale or unreadable leaves them as they were', () => {
    const cases = [
        ['train/ink-gate', () => put('scenarios/alpha_one/ink/a.ink', 'Hello again\n'), 'ink'],
        ['train/scenario-gate', () => put('scenarios/alpha_one/scenario.json.erb', '{ "scenario_brief": "alpha_one", "e": 1 }\n'), 'scenario'],
        ['train/tts-gate', () => put('tts_cache/alpha/a.mp3', 'mp3'), 'tts'],
    ];
    for (const [name, edit, t] of cases) {
        branch(name, edit);
        const red = printTier({ TRAIN_TIER_GATE: gateFile(`red ${SHA} ${now() - 60} B56\n`) });
        assert.match(red, new RegExp(`^tier full: gate red, was ${t} `, 'm'), red);
        assert.match(red, new RegExp(`^gate: red \\(.*\\); main's last full check failed, so this ${t} train runs full$`, 'm'));
        for (const extra of [{}, { TRAIN_TIER_GATE: join(root, 'no-such-gate') },
            { TRAIN_TIER_GATE: gateFile(`red ${SHA} ${now() - 99999} B40\n`) },
            { TRAIN_TIER_GATE: gateFile(`red ${SHA}\n`) },
            { TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now()} B57\n`) }]) {
            const o = printTier(extra);
            assert.match(o, new RegExp(`^tier ${t}: `, 'm'), o);
        }
    }
    // A light train is not gated.
    branch('train/light-gate', () => put('docs/notes.md', '# notes\n'));
    assert.match(printTier({ TRAIN_TIER_GATE: gateFile(`red ${SHA} ${now()} B56\n`) }), /^tier light: /m);
    git(repo, 'checkout', '-q', 'main');
});

// Both step orders: Rails and smoke beside the picked JS (the default; the floor is pinned so the host's memory
// does not decide), and the old order (both switches at 0).
for (const [label, order, orderEnv] of [
    ['beside js', /^order: rails beside js, opened-scan after rails; smoke beside js /m, { TRAIN_CHECK_RAILS_BESIDE_MIN_MB: '0', TRAIN_CHECK_OVERLAP_MIN_MB: '0' }],
    ['before js', /^order: rails before js; smoke after js /m, { TRAIN_CHECK_RAILS_BESIDE_JS: '0', TRAIN_CHECK_SMOKE_BESIDE_JS: '0' }],
]) test(`train-check.sh: a ruby train runs Rails, rubocop, server, smoke and kit tests plus only the picked JS (rails ${label})`, () => {
    const name = `ruby-ok-${label.replace(' ', '-')}`;
    branch(`train/${name}`, () => put('app/models/break_escape/game.rb', GAME + '# edited\n'));
    const { r, sum, rails } = train(name, { TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 60} B57\n`), ...orderEnv });
    assert.equal(r.status, 0, sum + r.stderr);
    assert.match(sum, /^tier ruby: 1 files: 1 app, 0 config; js-tests: 3$/m);
    assert.match(sum, /^gate: green /m);
    assert.match(sum, new RegExp(`^server pid \\d+ on :${port} `, 'm'));
    assert.match(sum, order);
    assert.match(sum, /^rails exit 0: 3 runs, /m);
    assert.ok(sum.indexOf('\nrails exit') < sum.indexOf('\njs exit'), 'the Rails line comes before the JS line');
    assert.match(sum, /^opened-scan exit 0: /m);
    assert.match(sum, /^js exit 0: Files: 3 passed, 0 failed, 3 total/m);
    // L1: the ruby JS step runs with the full step's env, so bin/test-js writes js_timings.tsv.
    assert.ok(existsSync(join(root, `out-${name.replace(/\W/g, '_')}`, 'js_timings.tsv')), 'js_timings.tsv written');
    assert.match(sum, /^shell-x not needed: ruby tier, no UI file in the train$/m);
    assert.match(sum, /^rubocop exit 0: /m);
    assert.match(sum, /^smoke exit 0: TRAIN-SMOKE 3 games ok/m);
    assert.match(sum, /^ruby tier skipped: /m);
    assert.match(sum, /^kit-tests failed: 0 of 3 /m);
    assert.doesNotMatch(sum, /^corpus |^mapdrift |^ink-routes |^overlap:|SKIPPED/m);
    // The whole Rails suite ran (no file list), then the opened-state scan.
    assert.match(rails, /^rails test -v$/m);
    assert.ok(existsSync(join(root, 'tests.lock')), 'a ruby train takes the test lock');
    assert.match(sum, /\nGREEN\n$/);
});

test('train-check.sh: a model break that a picked JS test catches turns a ruby train RED', () => {
    branch('train/ruby-red-js', () => put('app/models/break_escape/game.rb', GAME.replace('class Game', 'class Gaem')));
    const { r, sum } = train('ruby-red-js', { TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 60} B57\n`) });
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^tier ruby: /m);
    assert.match(sum, /^Failed: reads-game\.test\.mjs$/m);
    assert.match(sum, /RED: .*js exit 1/);
});

test('train-check.sh: a config break that a Rails test catches turns a ruby train RED', () => {
    branch('train/ruby-red-rails', () => put('config/initializers/break_escape.rb', '# FAIL_ME\n'));
    const { r, sum } = train('ruby-red-rails', { TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 60} B57\n`) });
    assert.equal(r.status, 1, sum);
    assert.match(sum, /^tier ruby: 1 files: 0 app, 1 config; js-tests: \d+$/m);
    assert.match(sum, /RED: .*rails exit 1/);
    git(repo, 'checkout', '-q', 'main');
});

test('M1: a lib/ file moved into app/ by git mv is full, not ruby (train-check.sh lists both sides of a rename)', () => {
    branch('train/lib-to-app', () => git(repo, 'mv', 'lib/break_escape.rb', 'app/models/break_escape/loader.rb'));
    const out = printTier({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 60} B57\n`) });
    assert.match(out, /^tier full: lib\/break_escape\.rb /m, out);
    git(repo, 'checkout', '-q', 'main');
});

test('M1: a deleted app/ Ruby file is full', () => {
    branch('train/app-delete', () => git(repo, 'rm', '-q', 'app/controllers/break_escape/games_controller.rb'));
    const out = printTier({ TRAIN_TIER_GATE: gateFile(`green ${SHA} ${now() - 60} B57\n`) });
    assert.match(out, /^tier full: app\/controllers\/break_escape\/games_controller\.rb is deleted or renamed$/m, out);
    git(repo, 'checkout', '-q', 'main');
});

// A ruby that runs everything as usual except the --ruby pick, which it fails (exit 3) or answers with nothing.
function pickStub(name, body) {
    const p = join(stubs, name);
    writeFileSync(p, `#!/usr/bin/env bash\nfor a in "$@"; do if [ "$a" = --ruby ]; then ${body}; fi; done\nexec ruby "$@"\n`);
    chmodSync(p, 0o755);
    return p;
}

test('M2: a failed or empty --ruby pick runs the train full (the summary says why)', () => {
    branch('train/ruby-pick-fails', () => put('app/models/break_escape/game.rb', GAME + '# edited again\n'));
    const gate = () => gateFile(`green ${SHA} ${now() - 60} B57\n`);
    for (const [name, body, why] of [
        ['ruby-pick-exit3', 'echo "pick broke" >&2; exit 3', /^tier full: the ruby tier's JS pick failed \(exit 3, ruby_tests\.err: pick broke\), was ruby 1 files: 1 app, 0 config$/m],
        ['ruby-pick-empty', 'exit 0', /^tier full: the ruby tier's JS pick failed \(it picked no JS test\), was ruby 1 files: 1 app, 0 config$/m],
    ]) {
        const RUBY = pickStub(name, body);
        assert.match(printTier({ TRAIN_TIER_GATE: gate(), RUBY }), why);
        // End to end: the train runs the whole JS suite, not an empty pick, and never says "js-tests:".
        const { sum } = train(name, { TRAIN_TIER_GATE: gate(), RUBY });
        assert.match(sum, why, sum);
        assert.doesNotMatch(sum, /js-tests:|picked no JS test$/m);
        assert.match(sum, /^js exit \d+: Files: \d+ passed/m, sum);
        assert.doesNotMatch(sum, /^js exit 0: Files: 0 passed/m, sum);
    }
    git(repo, 'checkout', '-q', 'main');
});
