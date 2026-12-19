// Guard on test/js/helpers/leftover-timers.mjs: a production setInterval still pending when the
// file's last test ends FAILS the file, naming its creation site; a site listed in allowIntervals
// passes; a one-shot setTimeout is cleared silently; LEFTOVER_TIMERS=report prints each cleared
// timer. Each case runs a fixture test file in a child `node --test` so its failure can be asserted.
// The "production" module is a temp file or a data: URL, i.e. outside test/js/, which is how the
// helper tells production code from test code.
// Run with: bin/test-js test/js/leftover-timers-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const helper = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'helpers/leftover-timers.mjs')).href;
const dir = mkdtempSync(join(tmpdir(), 'leftover-guard-'));
// Fixture test files live under <tmp>/test/js/ so the helper counts their own timers as test code;
// the planted "production" module sits outside it.
const testDir = join(dir, 'test', 'js');
mkdirSync(testDir, { recursive: true });

writeFileSync(join(dir, 'prod.mjs'), `
export function plantedLoop() { return setInterval(() => {}, 50); }
export function plantedOneShot() { return setTimeout(() => {}, 60000); }
`);
const fixture = (name, body) => {
    const f = join(testDir, `${name}.test.mjs`);
    writeFileSync(f, `import test from 'node:test';
import { reapAfterTests } from ${JSON.stringify(helper)};
import * as prod from '../../prod.mjs';
${body}
test('the fixture test itself passes', () => {});
`);
    return f;
};
const run = (file, env = {}) => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, ['--test', file], { encoding: 'utf8', env: { ...process.env, LEFTOVER_TIMERS: '', ...env }, timeout: 60000 });
    return { rc: r.status, out: `${r.stdout}\n${r.stderr}`, ms: Date.now() - t0 };
};

test('a production setInterval left pending fails the file and names its site', () => {
    const f = fixture('leak', 'reapAfterTests();\nprod.plantedLoop();');
    const r = run(f);
    assert.notEqual(r.rc, 0);
    assert.match(r.out, /production setInterval still pending/);
    assert.match(r.out, /prod\.mjs:(Module\.)?plantedLoop:\d+ every 50ms/);
});

test('a production setInterval from a data: URL module counts as production too', () => {
    const src = 'export function dataLoop() { return setInterval(() => {}, 70); }';
    const url = 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
    const f = fixture('data-leak', `reapAfterTests();\n(await import(${JSON.stringify(url)})).dataLoop();`);
    const r = run(f);
    assert.notEqual(r.rc, 0);
    assert.match(r.out, /data::(Module\.)?dataLoop:\d+ every 70ms/);
});

test('an interval listed in allowIntervals passes, by function name and by line', () => {
    const byName = run(fixture('allow-name', "reapAfterTests({ allowIntervals: ['prod.mjs:plantedLoop'] });\nprod.plantedLoop();"));
    assert.equal(byName.rc, 0, byName.out);
    const byLine = run(fixture('allow-line', "reapAfterTests({ allowIntervals: ['prod.mjs:2'] });\nprod.plantedLoop();"));
    assert.equal(byLine.rc, 0, byLine.out);
});

test('an allowlist entry for another site does not excuse the interval', () => {
    const r = run(fixture('allow-wrong', "reapAfterTests({ allowIntervals: ['prod.mjs:somethingElse'] });\nprod.plantedLoop();"));
    assert.notEqual(r.rc, 0);
});

test('a pending 60 s setTimeout is cleared silently and does not hold the process', () => {
    const r = run(fixture('oneshot', 'reapAfterTests();\nprod.plantedOneShot();'));
    assert.equal(r.rc, 0, r.out);
    assert.ok(r.ms < 20000, `the child ended in ${r.ms} ms, not after the 60 s timer`);
    assert.doesNotMatch(r.out, /leftover-timers:/);
});

test('a timer the test file starts itself is not reaped: it still holds the process', () => {
    const r = run(fixture('own', 'reapAfterTests();\nsetTimeout(() => {}, 1500);'));
    assert.equal(r.rc, 0, r.out);
    assert.ok(r.ms >= 1500, `the child ended in ${r.ms} ms, before its own 1.5 s timer`);
});

test('an interval started from node_modules (jsdom infrastructure) is cleared and reported but never fails', () => {
    const vdir = join(dir, 'node_modules', 'vendorlib');
    mkdirSync(vdir, { recursive: true });
    writeFileSync(join(vdir, 'index.mjs'), 'export function vendorLoop() { return setInterval(() => {}, 90); }\n');
    const f = fixture('vendor', `reapAfterTests();\n(await import(${JSON.stringify(pathToFileURL(join(vdir, "index.mjs")).href)})).vendorLoop();`);
    const r = run(f, { LEFTOVER_TIMERS: 'report' });
    assert.equal(r.rc, 0, r.out);
    assert.match(r.out, /leftover-timers: cleared setInterval index\.mjs:(Module\.)?vendorLoop:\d+ delay=90ms/);
});

test('LEFTOVER_TIMERS=report prints kind, site and delay of each cleared timer', () => {
    const r = run(fixture('report', "reapAfterTests({ allowIntervals: ['prod.mjs:plantedLoop'] });\nprod.plantedLoop(); prod.plantedOneShot();"), { LEFTOVER_TIMERS: 'report' });
    assert.equal(r.rc, 0, r.out);
    assert.match(r.out, /leftover-timers: cleared setInterval prod\.mjs:(Module\.)?plantedLoop:\d+ delay=50ms/);
    assert.match(r.out, /leftover-timers: cleared setTimeout prod\.mjs:(Module\.)?plantedOneShot:\d+ delay=60000ms/);
});
