// tools/wait-pr.sh against a fake gh that reports OPEN for a few polls, then a final state.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, chmodSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SCRIPT = resolve('tools/wait-pr.sh');

function fakeGh(finalLine, openPolls) {
    const dir = mkdtempSync(join(tmpdir(), 'wait-pr-'));
    const counter = join(dir, 'n');
    writeFileSync(counter, '0');
    const gh = join(dir, 'gh');
    writeFileSync(gh, `#!/usr/bin/env bash
echo "$*" >> "${dir}/args"
n=$(cat "${counter}"); echo $((n+1)) > "${counter}"
if [ "$n" -lt ${openPolls} ]; then echo "OPEN "; else echo "${finalLine}"; fi
`);
    chmodSync(gh, 0o755);
    return { dir, gh, polls: () => Number(readFileSync(counter, 'utf8')) };
}

function run(args, gh, cwd, extraEnv = {}) {
    return spawnSync('bash', [SCRIPT, ...args], {
        cwd, encoding: 'utf8', timeout: 20000,
        env: { ...process.env, WAIT_PR_GH: gh, WAIT_PR_MIN_INTERVAL: '0', GIT_CEILING_DIRECTORIES: cwd, ...extraEnv },
    });
}

test('exits 0 with the merge commit once the PR merges', () => {
    const f = fakeGh('MERGED 0123456789abcdef', 2);
    const r = run(['128', '--interval', '0'], f.gh, f.dir);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /PR #128 MERGED as 0123456789/);
    assert.equal(f.polls(), 3);
    assert.match(readFileSync(join(f.dir, 'args'), 'utf8'), /pr view 128 --repo cliffe\/BreakEscape --json state,mergeCommit/);
});

test('exits 1 when the PR is closed without merging', () => {
    const f = fakeGh('CLOSED ', 1);
    const r = run(['7', '--interval', '0'], f.gh, f.dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /PR #7 CLOSED without merging/);
});

test('exits 124 when the timeout passes first', () => {
    const f = fakeGh('MERGED abc', 1000);
    const r = run(['9', '--interval', '1', '--timeout', '1'], f.gh, f.dir);
    assert.equal(r.status, 124);
    assert.match(r.stdout, /PR #9 still OPEN after 1s/);
});

test('keeps polling through gh errors', () => {
    const f = fakeGh('MERGED abc', 0);
    // a gh that fails on its first call, then defers to the fake
    const flaky = join(f.dir, 'flaky');
    writeFileSync(flaky, `#!/usr/bin/env bash
if [ ! -e "${f.dir}/failed" ]; then touch "${f.dir}/failed"; echo boom >&2; exit 1; fi
exec "${f.gh}" "$@"
`);
    chmodSync(flaky, 0o755);
    const r = run(['5', '--interval', '0'], flaky, f.dir);
    assert.equal(r.status, 0);
});

test('rejects bad arguments with exit 2', () => {
    const f = fakeGh('MERGED abc', 0);
    for (const args of [[], ['x'], ['5', '--interval', 'soon'], ['5', '--bogus']]) {
        assert.equal(run(args, f.gh, f.dir).status, 2, JSON.stringify(args));
    }
    assert.equal(f.polls(), 0);
});

test('gives up with exit 3 when gh fails 15 times in a row', () => {
    const f = fakeGh('MERGED abc', 0);
    const broken = join(f.dir, 'broken');
    writeFileSync(broken, '#!/usr/bin/env bash\necho "gh: not logged in" >&2; exit 4\n');
    chmodSync(broken, 0o755);
    const r = run(['5', '--interval', '0'], broken, f.dir);
    assert.equal(r.status, 3);
    assert.match(r.stdout, /gh failed 15 checks in a row, giving up: gh: not logged in/);
    assert.match(r.stderr, /gh failed 5 times in a row/);
});

test('raises a tiny interval to the 10 s floor', () => {
    const f = fakeGh('MERGED abc', 1000);
    const t0 = Date.now();
    const r = run(['5', '--interval', '0', '--timeout', '2'], f.gh, f.dir, { WAIT_PR_MIN_INTERVAL: '2' });
    assert.equal(r.status, 124);
    // Without the floor, interval 0 would poll many times. With it, one poll, a 2 s sleep, then a second
    // poll that times out (only one, if the first poll alone took over a second on a loaded runner).
    // wait-pr.sh counts the timeout in whole seconds (date +%s), so a 1 s timeout could pass in a few ms
    // when the first poll crossed a second boundary (B93); with 2 s, exit 124 means over a second has passed.
    assert.ok(f.polls() >= 1 && f.polls() <= 2, `polls ${f.polls()}`);
    assert.ok(Date.now() - t0 >= 1000, `elapsed ${Date.now() - t0} ms`);
});
