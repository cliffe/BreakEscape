// train-check.sh's opened-state scan: a crash of Ruby itself (exit 134 or 139 with no "N runs," line, or exit 1
// where every error is the one in ActiveRecord's rollback) is run again, three times at most. A finding is never
// run again. Runs the real run_opened_scan, lifted from the script, over a stand-in bin/rails.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { copyFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from 'node:fs';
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
    mkdirSync(join(dir, 'tools/playtest/lib'), { recursive: true });
    copyFileSync(join(here, '../../tools/playtest/lib/opened_scan_crash.rb'), join(dir, 'tools/playtest/lib/opened_scan_crash.rb'));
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
    assert.match(r.summary, new RegExp(`Ruby crashed \\(exit ${code}\\), run 1 of 4`));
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

test('four crashes stay a failure', () => {
    const r = run('always', [[134, 'a'], [134, 'b'], [134, 'c'], [134, 'd'], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs], [134, 4]);
    assert.equal(r.crash(4), true);
});

// The crash inside ActiveRecord's rollback: an ordinary exit 1 with one error, and gem frames down to the scan's test
const GEM = (name, path) => `    ${name} (7.0.8) lib/${path}`;
const CRASH = (over = {}) => ['Error:', 'BreakEscape::PayloadScanOpenedStateTest#test_x:',
    over.message || "NoMethodError: undefined method `value' for \"abc\":String",
    over.first || GEM('activemodel', "active_model/attribute_set.rb:46:in `fetch_value'"),
    GEM('activerecord', "active_record/attribute_methods/read.rb:38:in `_read_attribute'"),
    ...(over.middle ? [over.middle] : []),
    GEM('activerecord', "active_record/connection_adapters/abstract/transaction.rb:133:in `rollback_records'"),
    over.ours || "    test/models/break_escape/payload_scan_opened_state_test.rb:137:in `block in <class:PayloadScanOpenedStateTest>'",
    '', 'rails test test/models/break_escape/payload_scan_opened_state_test.rb:126', ''].join('\n');
const LOG = (blocks, failures = 0, errors = blocks.length) => [...blocks, `13 runs, 9 assertions, ${failures} failures, ${errors} errors, 0 skips`].join('\n');

test('the rollback crash is run again, and the good run is the result', () => {
    const r = run('rollback', [[1, LOG([CRASH()])], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs], [0, 2]);
    assert.match(r.summary, /Ruby crash \(attribute_set\.rb:46\), run 1 of 4; running it again/);
    assert.equal(r.crash(1), true);
    assert.doesNotMatch(r.summary, /abc/, 'no value from the log');
});

test('the rollback crash in uncleaned frames, with an Array receiver, is the same crash', () => {
    // As the merge bot's VM prints it: absolute paths, and Ruby's suggestion under the message
    const full = (s) => s.replace(/^ {4}(\w+) \(7\.0\.8\) /gm, '    /var/lib/gems/2.7.0/gems/$1-7.0.4/')
        .replace('    test/models/', '    /data/work/B1/test/models/')
        .replace(/:String$/m, ':Array\nDid you mean?  values_at');
    assert.equal(run('rollback-full', [[1, LOG([full(CRASH())])], [0, RUNS]]).runs, 2);
});

test('the rollback crash four times over stays a failure', () => {
    const bad = [1, LOG([CRASH()])];
    assert.deepEqual((({ rc, runs }) => [rc, runs])(run('rollback-always', [bad, bad, bad, bad, [0, RUNS]])), [1, 4]);
});

test('a finding after the rollback crash stands', () => {
    const r = run('rollback-finding', [[1, LOG([CRASH()])], [1, '4 runs, 9 assertions, 1 failures, 0 errors, 0 skips'], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs], [1, 2]);
});

for (const [name, log] of [
    ['a finding beside it', LOG([CRASH(), 'Failure:\nX#test_y:\nExpected [] to equal [1]'], 1, 1)],
    ['a count of failures', LOG([CRASH()], 1, 1)],
    ['another error beside it', LOG([CRASH(), CRASH({ message: 'RuntimeError: boom' })])],
    ['an error that is not in the blocks', LOG([CRASH()], 0, 2)],
    ['another message', LOG([CRASH({ message: "NoMethodError: undefined method `name' for nil:NilClass" })])],
    ['another first frame', LOG([CRASH({ first: GEM('activemodel', "active_model/attribute.rb:46:in `value'") })])],
    ['a frame of ours above the test', LOG([CRASH({ middle: "    app/models/break_escape/game.rb:10:in `save'" })])],
    ['another test file', LOG([CRASH({ ours: "    test/models/break_escape/other_test.rb:3:in `x'" })])],
    ['no runs line', CRASH()]
]) test(`not run again: ${name}`, () => {
    const r = run(`narrow-${name.replace(/\W+/g, '-')}`, [[1, log], [0, RUNS]]);
    assert.deepEqual([r.rc, r.runs, r.summary], [1, 1, '']);
});
