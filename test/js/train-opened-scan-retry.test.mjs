// train-check.sh's opened-state scan: a crash of Ruby itself (exit 134 or 139 with no "N runs," line) is
// run again, twice at most. A finding (exit 1), or any exit with a runs line, is never run again. Runs
// the real run_opened_scan, lifted from the script, over a stand-in bin/rails.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { trainEnv } from './helpers/train-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', '..', 'tools', 'playtest', 'train-check.sh'), 'utf8');
const scan = src.match(/^run_opened_scan\(\) \{\n[\s\S]*?^\}/m)?.[0];
const root = realpathSync(mkdtempSync(join(tmpdir(), 'opened-scan-retry-')));
after(() => { rmSync(root, { recursive: true, force: true }); });

const RUNS = '4 runs, 9 assertions, 0 failures, 0 errors, 0 skips';
/** Each entry of `plan` is one run of the stand-in: [exit code, what it prints]. */
function run(name, plan) {
    const dir = join(root, name);
    mkdirSync(join(dir, 'bin'), { recursive: true });
    mkdirSync(join(dir, 'out'));
    plan.forEach(([rc, text], i) => { writeFileSync(join(dir, `p${i + 1}.rc`), `${rc}`); writeFileSync(join(dir, `p${i + 1}.txt`), `${text}\n`); });
    writeFileSync(join(dir, 'bin', 'rails'), '#!/bin/bash\nn=$(( $(cat n 2>/dev/null || echo 0) + 1 )); echo $n > n\ncat p$n.txt; exit "$(cat p$n.rc)"\n', { mode: 0o755 });
    const r = spawnSync('bash', ['-c', `set -uo pipefail\nOUT="$PWD/out"; SUM="$OUT/summary.txt"; : > "$SUM"; OPENED_TEST=x_test.rb\n${scan}\nrun_opened_scan`],
        { cwd: dir, encoding: 'utf8', env: trainEnv() });
    return { rc: r.status, runs: Number(readFileSync(join(dir, 'n'), 'utf8')), summary: readFileSync(join(dir, 'out', 'summary.txt'), 'utf8'),
        log: readFileSync(join(dir, 'out', 'opened_scan.txt'), 'utf8'), crash: (i) => existsSync(join(dir, 'out', `opened_scan.crash${i}.txt`)) };
}

test('run_opened_scan is in train-check.sh, and every opened-state scan goes through it', () => {
    assert.ok(scan);
    assert.equal(src.match(/RUN_OPENED_SCAN=1 RBENV_VERSION/g).length, 1);
});

for (const code of [134, 139]) test(`a crash (${code}) is run again, and the good run is the result`, () => {
    const r = run(`crash${code}`, [[code, '[BUG] Segmentation fault'], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs], [0, 2]);
    assert.match(r.log, /4 runs, /);
    assert.match(r.summary, new RegExp(`Ruby crashed \\(exit ${code}\\), run 1 of 3`));
    assert.equal(r.crash(1), true, 'the crashed log is kept');
});

test('a crash, then a finding: the finding stands', () => {
    const r = run('crash-finding', [[134, 'dead'], [1, '4 runs, 9 assertions, 1 failures, 0 errors, 0 skips'], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs], [1, 2]);
});

test('a finding is never run again', () => {
    const r = run('finding', [[1, '4 runs, 9 assertions, 1 failures, 0 errors, 0 skips'], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs, r.summary], [1, 1, '']);
});

test('a crash after the runs line, or any other exit, is not run again', () => {
    assert.deepEqual((({ rc, runs }) => [rc, runs])(run('late', [[134, RUNS], [0, RUNS]])), [134, 1]);
    assert.deepEqual((({ rc, runs }) => [rc, runs])(run('killed', [[137, 'killed'], [0, RUNS]])), [137, 1]);
});

test('three crashes stay a failure', () => {
    const r = run('always', [[134, 'a'], [134, 'b'], [134, 'c'], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs], [134, 3]);
    assert.equal(r.crash(3), true);
});
