// log_row (systems/apply-actions.js, PLAN_V): an authored ops-log row is written by the server; the action
// names it. It posts exactly { log_source, row } through ApiClient.logRow, retries once on a network error
// or a 5xx only, warns without a retry on a 4xx, and tells an open reader to refetch only when stored is true.
// Run with: node test/js/apply-actions-log-row.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
// global-condition.js imports ./parse-literal.js; inline the real one as a data URL.
const globalConditionSrc = () => readFileSync(join(js, 'utils/global-condition.js'), 'utf8')
    .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);

const emitted = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    lockRef: (item) => item?.opens_lock,
    eventDispatcher: { on() {}, off() {}, emit: (n, d) => emitted.push([n, d]) }
};
const { applyActions } = await import(dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));


const settle = () => new Promise(r => setTimeout(r, 5));
const realSetTimeout = globalThis.setTimeout;
const delays = [];
// The 1500 ms retry runs at once here; the delay it asked for is kept
function fastRetry() { globalThis.setTimeout = (fn, ms, ...a) => { if (ms === 1500) { delays.push(ms); return realSetTimeout(fn, 0, ...a); } return realSetTimeout(fn, ms, ...a); }; }
const warned = [];
const realWarn = console.warn;
function run(api, actions) {
    emitted.length = 0; warned.length = 0; delays.length = 0;
    const posts = [];
    window.ApiClient = { logRow: (s, r) => { posts.push([s, r]); return api(posts.length); } };
    console.warn = (...a) => warned.push(a.join(' '));
    fastRetry();
    applyActions(actions);
    return posts;
}
const done = async () => { await settle(); await settle(); console.warn = realWarn; globalThis.setTimeout = realSetTimeout; };
const act = { type: 'log_row', logSource: 'closet_door', row: 'e1' };

test('posts the two ids and nothing else; stored true tells an open reader to refetch', async () => {
    const posts = run(async () => ({ success: true, stored: true }), [act]);
    await done();
    assert.deepEqual(posts, [['closet_door', 'e1']]);
    assert.deepEqual(emitted, [['ops_log_rows_changed', {}]]);
});

test('stored false does not emit', async () => {
    run(async () => ({ success: true, stored: false }), [act]);
    await done();
    assert.deepEqual(emitted, []);
});

test('a missing or non-string key posts nothing and warns once', async () => {
    const bad = [{ type: 'log_row', row: 'e1' }, { type: 'log_row', logSource: 'closet_door' }, { type: 'log_row', logSource: 4, row: 'e1' },
        { type: 'log_row', logSource: 'closet_door', row: ['e1'] }, { type: 'log_row', logSource: '', row: 'e1' }];
    const posts = run(async () => ({ stored: true }), bad);
    await done();
    assert.deepEqual(posts, []);
    assert.equal(warned.length, bad.length);
    assert.deepEqual(emitted, []);
});

test('a false condition posts nothing', async () => {
    await import(dataUrl(globalConditionSrc())); // publishes window.evaluateActionCondition
    window.gameState.globalVariables.armed = false;
    const posts = run(async () => ({ stored: true }), [{ ...act, condition: 'globalVars.armed' }]);
    await done();
    assert.deepEqual(posts, []);
    const again = run(async () => ({ stored: false }), [{ ...act, condition: '!globalVars.armed' }]);
    await done();
    assert.equal(again.length, 1);
});

test('a 4xx warns once and is not retried', async () => {
    for (const status of [400, 404, 422]) {
        const posts = run(async () => { throw Object.assign(new Error('no'), { status }); }, [act]);
        await done();
        assert.equal(posts.length, 1, `status ${status}`);
        assert.equal(warned.length, 1);
        assert.deepEqual(delays, []);
        assert.deepEqual(emitted, []);
    }
});

test('a network error is retried once, then warned; a retry that lands emits', async () => {
    let posts = run(async () => { throw new TypeError('Failed to fetch'); }, [act]);
    await done();
    assert.equal(posts.length, 2);
    assert.deepEqual(delays, [1500]);
    assert.equal(warned.length, 1);
    assert.deepEqual(emitted, []);

    posts = run(async (n) => { if (n === 1) throw new TypeError('Failed to fetch'); return { success: true, stored: true }; }, [act]);
    await done();
    assert.equal(posts.length, 2);
    assert.deepEqual(warned, []);
    assert.deepEqual(emitted, [['ops_log_rows_changed', {}]]);
});

test('a 5xx is retried once', async () => {
    const posts = run(async () => { throw Object.assign(new Error('boom'), { status: 503 }); }, [act]);
    await done();
    assert.equal(posts.length, 2);
    assert.equal(warned.length, 1);
});
