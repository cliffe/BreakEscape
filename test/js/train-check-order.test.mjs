// train-check.sh's full tier runs the Rails suite and smoke beside the JS step (TO1). Every tool is a stub that
// logs its start and end, so these tests check the order and that a failure in either suite still fails the train:
// the opened-state scan waits for Rails, each suite keeps its own line and RED, and the switches bring back the
// old order.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { trainEnv } from './helpers/train-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, '..', '..', 'tools', 'playtest');
const cleanEnv = trainEnv();
let root, repo, stubs, n = 0;

function git(cwd, ...args) {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
}
function put(dir, rel, body = 'x', exec = false) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
    if (exec) chmodSync(join(dir, rel), 0o755);
}
// Appends "<ms> <event>" to $ORDER_LOG.
const log = (ev) => `printf '%s %s\\n' "$(date +%s%3N)" "${ev}" >> "$ORDER_LOG"`;

before(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'train-order-')));
    repo = join(root, 'repo');
    stubs = join(root, 'stubs');
    mkdirSync(repo);
    git(repo, 'init', '-q');
    git(repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    for (const s of ['train-tier.sh', 'train-check.sh', 'rails-timings.sh', 'lib/validator-errors.sh']) put(repo, `tools/playtest/${s}`, readFileSync(join(tools, s), 'utf8'), true);
    // The keyless server: `bundle exec rails server ... -p PORT` answers HTTP until killed.
    put(stubs, 'bundle', `#!/usr/bin/env bash
while [ "$#" -gt 0 ]; do [ "$1" = -p ] && port="$2"; shift; done
exec node -e 'require("http").createServer((q, s) => s.end("ok")).listen(+process.argv[1], "127.0.0.1")' "$port"
`, true);
    put(repo, 'bin/rails', `#!/usr/bin/env bash
case "$1 $2" in
  "runner tools/playtest/new-game.rb") echo "GAME_ID=1"; exit 0 ;;
  "runner "*) exit 0 ;;
  "test -v")
    ${log('rails-start')}
    sleep "\${RAILS_SECS:-2}"
    [ "\${RAILS_DIE:-0}" = 1 ] && kill -9 "$PPID"
    ${log('rails-end')}
    [ "\${RAILS_NORUNS:-0}" = 1 ] || echo "3 runs, 3 assertions, \${RAILS_RC:-0} failures, 0 errors, 0 skips"
    exit "\${RAILS_RC:-0}" ;;
  "test test/models/break_escape/payload_scan_opened_state_test.rb")
    ${log('opened-start')}
    sleep 1
    [ "\${OPENED_DIE:-0}" = 1 ] && kill -9 "$PPID"
    ${log('opened-end')}
    echo "1 runs, 1 assertions, \${OPENED_RC:-0} failures, 0 errors, 0 skips"; exit "\${OPENED_RC:-0}" ;;
esac
echo "unexpected bin/rails $*" >&2; exit 64
`, true);
    put(repo, 'bin/rubocop', '#!/usr/bin/env bash\necho "1 file inspected, no offenses detected"\n', true);
    put(repo, 'bin/test-js', `#!/usr/bin/env bash
${log('js-start')}
sleep "\${JS_SECS:-2}"
${log('js-end')}
if [ "\${JS_RC:-0}" = 0 ]; then echo "Files: 1 passed, 0 failed, 1 total"; else echo "Files: 0 passed, 1 failed, 1 total"; echo "Failed: broken.test.mjs"; fi
exit "\${JS_RC:-0}"
`, true);
    put(repo, 'tools/playtest/train-smoke.mjs', `import { appendFileSync } from 'node:fs';
const log = (e) => appendFileSync(process.env.ORDER_LOG, \`\${Date.now()} \${e}\\n\`);
log('smoke-start');
await new Promise((r) => setTimeout(r, 1000));
log('smoke-end');
const fail = process.env.SMOKE_RC === '1';
console.log('TRAIN-SMOKE 3 games, ' + (fail ? 1 : 0) + ' failed');
process.exit(fail ? 1 : 0);
`);
    // The validator corpus, mapdrift (both through $RUBY), ink routes and kit tests: quick passes.
    put(stubs, 'ruby-stub', '#!/usr/bin/env bash\ncase "$1" in *check_mapping_index_drift.rb) echo "MAPDRIFT-CHECK 0 scenarios, 0 failures";; *validate_scenario.rb) echo "Result: 0 errors (0 known), 0 warnings";; esac\nexit 0\n', true);
    put(repo, 'tools/run-ink-routes.sh', '#!/usr/bin/env bash\necho "ink-routes exit 0: 0 routes, 0 failed skip=${HEAVY_SLOT_SKIP:-}"\n', true);
    // The shell-x check (SHELL_X=always): drives the m01 game, as smoke does.
    put(repo, 'tools/playtest/shell-x-check.mjs', `import { appendFileSync } from 'node:fs';
const log = (e) => appendFileSync(process.env.ORDER_LOG, \`\${Date.now()} \${e}\\n\`);
log('shellx-start');
await new Promise((r) => setTimeout(r, 1500));
log('shellx-end');
console.log('SHELL-X-CHECK ok');
`);
    put(repo, 'scenarios/s1/scenario.json.erb', '{}');
    for (const t of ['test_kit_ledger', 'test_office_kit', 'test_proof5']) put(repo, `planning_notes/phishing_and_social_engineering/awareness/${t}.py`, '');
    put(repo, 'test/models/break_escape/payload_scan_opened_state_test.rb', '# stub');
    put(repo, '.gitignore', 'tmp/\n');
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'base');
    git(repo, 'checkout', '-q', '-b', 'train/1');
    put(repo, 'lib/thing.rb', '# a full-tier change');
    git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'change');
});
after(() => { rmSync(root, { recursive: true, force: true }); });

// A free port per run, never one a stream's proof server uses.
const RESERVED_PORTS = new Set([3000, 3001, 3085, 3086, 3098, 3995, 3997]);
async function freePort() {
    for (;;) {
        const port = await new Promise((res, rej) => {
            const srv = createServer();
            srv.on('error', rej);
            srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => res(p)); });
        });
        if (!RESERVED_PORTS.has(port)) return port;
    }
}

// Runs the full tier with the stubs; returns the exit code, summary, and each event's time.
async function train(env = {}) {
    n += 1;
    const out = join(root, `out${n}`);
    const orderLog = join(root, `order${n}.log`);
    writeFileSync(orderLog, '');
    const port = String(await freePort());
    const child = spawn('bash', [join(repo, 'tools/playtest/train-check.sh'), repo, out, port], {
        stdio: ['ignore', 'ignore', 'pipe'],
        env: {
            ...cleanEnv, PATH: `${stubs}:${process.env.PATH}`, RUBY: join(stubs, 'ruby-stub'), BUNDLE_PATH: join(root, 'gems'),
            TESTS_LOCK: join(root, `tests${n}.lock`), TRAIN_CHECK_TIER: 'full', SHELL_X: 'never', TRAIN_CHECK_OVERLAP_MIN_MB: '0', TRAIN_CHECK_RAILS_BESIDE_MIN_MB: '0',
            ORDER_LOG: orderLog, ...env,
        },
    });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    const status = await new Promise((res) => child.on('close', res));
    const sum = existsSync(join(out, 'summary.txt')) ? readFileSync(join(out, 'summary.txt'), 'utf8') : '';
    const at = {};
    // Every step runs once: a second start (a step launched twice, or early and again) is an error.
    for (const l of readFileSync(orderLog, 'utf8').split('\n').filter(Boolean)) {
        const [t, e] = l.split(' ');
        assert.ok(!(e in at), `${e} logged twice:\n${readFileSync(orderLog, 'utf8')}`);
        at[e] = Number(t);
    }
    return { status, sum, at, stderr };
}
// The summary lines in order, from "tier" to the verdict, with timings blanked.
const lines = (sum) => sum.split('\n').filter((l) => /^(order|rails|js exit|Failed|smoke|opened-scan|RED|GREEN)/.test(l)).map((l) => l.replace(/\(\d+s\)/, '(Ns)'));

// Each run has its own free repo port, out dir and log, so the runs go side by side (they mostly sleep).
describe('train-check order', { concurrency: true }, () => {
test('by default Rails and smoke run beside JS, and the opened-state scan waits for Rails', async () => {
    const { status, sum, at } = await train();
    assert.equal(status, 0, sum);
    assert.ok(at['rails-start'] < at['js-end'] && at['js-start'] < at['rails-end'], `rails and js overlap: ${JSON.stringify(at)}`);
    assert.ok(at['smoke-start'] < at['js-end'], `smoke starts before js ends: ${JSON.stringify(at)}`);
    assert.ok(at['opened-start'] >= at['rails-end'], `opened-scan starts after rails ends: ${JSON.stringify(at)}`);
    assert.deepEqual(lines(sum), [
        'order: rails beside js, opened-scan after rails; smoke beside js (MemAvailable ' + sum.match(/MemAvailable (\d+) MB/)[1] + ' MB, floor 0 MB)',
        'rails exit 0: 3 runs, 3 assertions, 0 failures, 0 errors, 0 skips (Ns)',
        'js exit 0: Files: 1 passed, 0 failed, 1 total (Ns)',
        'smoke exit 0: TRAIN-SMOKE 3 games, 0 failed (Ns)',
        'opened-scan exit 0: 1 runs, 1 assertions, 0 failures, 0 errors, 0 skips (Ns)',
        'GREEN',
    ]);
    // The overlapped chain's ink routes must not queue on the workstation's slots.
    assert.match(sum, /^overlap: corpus, mapdrift and ink-routes run beside js/m);
    assert.match(sum, /^ink-routes exit 0: .* skip=1/m);
});

test('a Rails failure beside JS fails the train, and JS still reports', async () => {
    const { status, sum } = await train({ RAILS_RC: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^rails exit 1: 3 runs, 3 assertions, 1 failures/m);
    assert.match(sum, /^js exit 0: /m);
    assert.match(sum, /^RED: rails exit 1$/m);
});

test('a JS failure fails the train, and Rails still reports', async () => {
    const { status, sum } = await train({ JS_RC: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^rails exit 0: /m);
    assert.match(sum, /^js exit 1: Files: 0 passed, 1 failed, 1 total \(\d+s\)\nFailed: broken.test.mjs$/m);
    assert.match(sum, /^RED: js exit 1$/m);
});

test('a smoke failure beside JS fails the train', async () => {
    const { status, sum } = await train({ SMOKE_RC: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^smoke exit 1: TRAIN-SMOKE 3 games, 1 failed \(\d+s\)$/m);
    assert.match(sum, /^RED: smoke exit 1$/m);
});

test('both suites failing give both REDs, Rails first', async () => {
    const { status, sum } = await train({ RAILS_RC: '1', JS_RC: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^RED: rails exit 1; js exit 1$/m);
});

test('a background Rails job that dies fails closed: rails exit 99 and the scan that never ran is RED', async () => {
    const { status, sum } = await train({ RAILS_DIE: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^rails exit 99: /m);
    assert.match(sum, /^opened-scan FAILED: did not start/m);
    assert.match(sum, /^RED: rails exit 99; opened-scan did not start$/m);
});

test('an opened-state scan failure beside JS is RED', async () => {
    const { status, sum } = await train({ OPENED_RC: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^opened-scan exit 1: 1 runs, 1 assertions, 1 failures/m);
    assert.match(sum, /^RED: opened-scan exit 1$/m);
});

test('a background job that dies during the opened-state scan fails closed: opened-scan exit 99', async () => {
    const { status, sum } = await train({ OPENED_DIE: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^rails exit 0: /m);
    assert.match(sum, /^RED: opened-scan exit 99$/m);
});

test('a Rails exit 0 with no runs line is RED', async () => {
    const { status, sum } = await train({ RAILS_NORUNS: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^RED: rails exit 0 with no runs line$/m);
});

test('with shell-x running, smoke still runs beside JS but only after shell-x ends (both drive m01)', async () => {
    const { status, sum, at } = await train({ SHELL_X: 'always', JS_SECS: '4' });
    assert.equal(status, 0, sum);
    assert.match(sum, /^order: rails beside js, opened-scan after rails; smoke beside js, after shell-x /m);
    assert.ok(at['smoke-start'] >= at['shellx-end'], `smoke starts after shell-x ends: ${JSON.stringify(at)}`);
    assert.ok(at['smoke-start'] < at['js-end'], `smoke still beside js: ${JSON.stringify(at)}`);
    assert.match(sum, /^shell-x exit 0 \(SHELL_X=always\): SHELL-X-CHECK ok/m);
});

test('under the Rails memory floor Rails runs before JS, and smoke stays beside it', async () => {
    const { status, sum, at } = await train({ TRAIN_CHECK_RAILS_BESIDE_MIN_MB: '99999999' });
    assert.equal(status, 0, sum);
    assert.match(sum, /^order: rails before js; smoke beside js \(MemAvailable \d+ MB, floor 0 MB; Rails beside JS needs 99999999 MB\)$/m);
    assert.ok(at['rails-end'] <= at['js-start'], JSON.stringify(at));
});

test('Rails still runs and reports when it outlasts JS', async () => {
    const { status, sum, at } = await train({ RAILS_SECS: '4', JS_SECS: '1' });
    assert.equal(status, 0, sum);
    assert.ok(at['rails-end'] > at['js-end'], JSON.stringify(at));
    assert.match(sum, /^rails exit 0: [^\n]*\n(?:[^\n]*\n)*?js exit 0: /m);
});

for (const [name, env, why] of [
    ['TRAIN_CHECK_RAILS_BESIDE_JS=0 and TRAIN_CHECK_SMOKE_BESIDE_JS=0', { TRAIN_CHECK_RAILS_BESIDE_JS: '0', TRAIN_CHECK_SMOKE_BESIDE_JS: '0' }, /MemAvailable \d+ MB, floor 0 MB/],
    ['TRAIN_CHECK_OVERLAP=0', { TRAIN_CHECK_OVERLAP: '0' }, /TRAIN_CHECK_OVERLAP=0/],
    ['low memory', { TRAIN_CHECK_OVERLAP_MIN_MB: '99999999' }, /MemAvailable \d+ MB is under 99999999 MB/],
]) {
    test(`${name} brings back the old order: Rails, then JS, then smoke`, async () => {
        const { status, sum, at } = await train(env);
        assert.equal(status, 0, sum);
        assert.ok(at['rails-end'] <= at['js-start'], JSON.stringify(at));
        assert.ok(at['smoke-start'] >= at['js-end'], JSON.stringify(at));
        assert.ok(at['opened-start'] >= at['rails-end'], JSON.stringify(at));
        const order = sum.match(/^order: (.*)$/m)[1];
        assert.match(order, /^rails before js; smoke after js \(/);
        assert.match(order, why);
    });
}

test('each switch alone moves only its own step', async () => {
    let r = await train({ TRAIN_CHECK_RAILS_BESIDE_JS: '0' });
    assert.equal(r.status, 0, r.sum);
    assert.match(r.sum, /^order: rails before js; smoke beside js /m);
    assert.ok(r.at['rails-end'] <= r.at['js-start'] && r.at['smoke-start'] < r.at['js-end'], JSON.stringify(r.at));
    r = await train({ TRAIN_CHECK_SMOKE_BESIDE_JS: '0' });
    assert.equal(r.status, 0, r.sum);
    assert.match(r.sum, /^order: rails beside js, opened-scan after rails; smoke after js /m);
    assert.ok(r.at['rails-start'] < r.at['js-end'] && r.at['smoke-start'] >= r.at['js-end'], JSON.stringify(r.at));
});

test('a Rails failure in the old order still fails the train', async () => {
    const { status, sum } = await train({ TRAIN_CHECK_RAILS_BESIDE_JS: '0', RAILS_RC: '1' });
    assert.equal(status, 1, sum);
    assert.match(sum, /^RED: rails exit 1$/m);
});
});
