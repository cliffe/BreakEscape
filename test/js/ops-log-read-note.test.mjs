// Personal quests slice 2 (R1 m8, m9, M1): the ops-log minigame's "rows were served" POST and the
// helpdesk-client globals mirror. Run with: bin/test-js test/js/ops-log-read-note.test.mjs
// Harness copy list: ops-log/ops-log-rows.js, ops-log/ops-log-minigame.js and systems/deduction-strings.js, base class and ApiClient stubbed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');

const posts = [];
let outcome = 'ok';
globalThis.__api = {
    logRows: async () => ({}),
    logRead: async (id, opts) => { posts.push({ id, opts }); if (outcome === 'fail') throw new Error('x'); return { success: true }; }
};
const dir = mkdtempSync(join(tmpdir(), 'ops-log-read-note-'));
writeFileSync(join(dir, 'ops-log-rows.js'), read('minigames/ops-log/ops-log-rows.js'));
writeFileSync(join(dir, 'deduction-strings.js'), read('systems/deduction-strings.js'));
writeFileSync(join(dir, 'base.mjs'), `export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } start() {} cleanup() {} }`);
writeFileSync(join(dir, 'api.mjs'), `export const ApiClient = globalThis.__api;`);
// the Casebook button (owner point 15) is tested in casebook-peek.test.mjs: no casebook here
writeFileSync(join(dir, 'casebook-peek.mjs'), 'export const makeCasebookPeekButton = () => null;\n');
writeFileSync(join(dir, 'ops-log-minigame.js'), read('minigames/ops-log/ops-log-minigame.js')
    .split(`'../framework/base-minigame.js'`).join(`'./base.mjs'`)
    .split(`'../../api-client.js'`).join(`'./api.mjs'`)
    .split(`'../../systems/deduction-strings.js'`).join(`'./deduction-strings.js'`)
    .split(`'../../ui/casebook-peek.js'`).join(`'./casebook-peek.mjs'`));
const { OpsLogMinigame } = await import(pathToFileURL(join(dir, 'ops-log-minigame.js')).href);

const stub = (key = 'door_log||||', route = { foothold: 'jack_hall_port' }) => ({ _objectId: 'door_log', _cacheKey: key, _route: route });
const note = (m) => OpsLogMinigame.prototype._noteRead.call(m);
const settle = () => new Promise(r => setTimeout(r, 0));

test('no trackLogReads flag: the terminal posts nothing (the live lodge is unchanged)', async () => {
    globalThis.window = { gameScenario: { social: {} } };
    posts.length = 0;
    note(stub('k1'));
    await settle();
    assert.equal(posts.length, 0);
});

test('with the flag: one POST after the first answer, none again once it succeeded, route carried', async () => {
    globalThis.window = { gameScenario: { social: { trackLogReads: true } } };
    posts.length = 0; outcome = 'ok';
    const m = stub('k2');
    note(m); note(m);
    await settle();
    assert.equal(posts.length, 1, 'a second call while in flight sends nothing');
    assert.deepEqual(posts[0], { id: 'door_log', opts: { foothold: 'jack_hall_port' } });
    note(stub('k2'));
    await settle();
    assert.equal(posts.length, 1, 'a reopen of the same reader after a success sends nothing');
});

test('a rejected POST is tried again on the next open and never throws', async () => {
    globalThis.window = { gameScenario: { social: { trackLogReads: true } } };
    posts.length = 0; outcome = 'fail';
    note(stub('k3'));
    await settle();
    assert.equal(posts.length, 1);
    outcome = 'ok';
    note(stub('k3'));
    await settle();
    assert.equal(posts.length, 2, 'the retry went out');
    note(stub('k3'));
    await settle();
    assert.equal(posts.length, 2, 'and then it stops');
});

test('a POST that throws at once is swallowed and tried again on the next open', async () => {
    globalThis.window = { gameScenario: { social: { trackLogReads: true } } };
    posts.length = 0; outcome = 'ok';
    const real = globalThis.__api.logRead;
    globalThis.__api.logRead = () => { throw new Error('sync'); };
    const m = stub('k4');
    try {
        assert.doesNotThrow(() => note(m));
        assert.equal(m._readInFlight, false, 'the reader is not left in flight');
    } finally { globalThis.__api.logRead = real; }
    note(m);
    await settle();
    assert.equal(posts.length, 1);
});

test('no reader id, or an ApiClient without logRead: nothing is sent and nothing throws', async () => {
    globalThis.window = { gameScenario: { social: { trackLogReads: true } } };
    posts.length = 0; outcome = 'ok';
    note({ ...stub('k5'), _objectId: undefined });
    const real = globalThis.__api.logRead;
    delete globalThis.__api.logRead;
    try { assert.doesNotThrow(() => note(stub('k5'))); } finally { globalThis.__api.logRead = real; }
    await settle();
    assert.equal(posts.length, 0);
});

test('a refused or failed row fetch posts no read', async () => {
    globalThis.window = { gameScenario: { social: { trackLogReads: true } } };
    posts.length = 0; outcome = 'ok';
    for (const status of [400, 403, 404, 500, undefined]) {
        globalThis.__api.logRows = async () => { throw Object.assign(new Error('x'), { status }); };
        const m = Object.assign(Object.create(OpsLogMinigame.prototype), stub(`k6-${status}`),
            { _epoch: 0, _deny() { this.denied = true; }, _render() {} });
        await m._load();
        await settle();
        assert.equal(!!m.denied, [400, 403, 404].includes(status), `status ${status}`);
    }
    globalThis.__api.logRows = async () => ({});
    assert.equal(posts.length, 0);
});

test('helpdesk-client mirrors a granted body\'s globals and a body without them sets none', () => {
    const src = read('systems/helpdesk-client.js');
    // The block now runs for a granted or a refused answer: `if ((result === 'granted' || ...) && body && body.globals ...`.
    const block = /if \(\(result === 'granted'[^\n]*body\.globals[\s\S]*?\n    \}\n/.exec(src);
    assert.ok(block, 'the mirror block exists in the granted branch');
    const run = new Function('result', 'body', 'setGlobal', 'console', block[0]);
    const set = [];
    run('granted', { granted: true, globals: { acct_hquayle_mail: true } }, (n, v) => set.push([n, v]), console);
    assert.deepEqual(set, [['acct_hquayle_mail', true]]);
    set.length = 0;
    run('granted', { granted: true }, (n, v) => set.push([n, v]), console);
    assert.deepEqual(set, []);
});
