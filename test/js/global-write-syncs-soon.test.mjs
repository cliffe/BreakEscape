// A global written by a minigame or a world action reaches the server soon, as a delta, not only at the
// next 30 s timer or on pagehide (sis01: network_isolated set by SEVER was gone after a reload; sis02:
// jump_server_isolated). The real global writer and the real StateSync run; only fetch is faked.
// Run with: node test/js/global-write-syncs-soon.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'global-write-sync-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = (s) => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('systems/global-writer.js', 'global-writer.mjs');
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' }, currentRoom: { name: 'lobby' },
    addEventListener() {}, removeEventListener() {} };
globalThis.document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };
const { writeGlobal } = await import(pathToFileURL(join(dir, 'global-writer.mjs')).href);
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

function boot() {
    const requests = [];
    globalThis.fetch = async (_url, init) => {
        requests.push(JSON.parse(init.body));
        return { ok: true, status: 200, statusText: '', json: async () => ({ success: true }) };
    };
    window.gameState = { globalVariables: { network_isolated: false, other: 'same' } };
    const s = new StateSync();
    s.seedFromBootstrap({ savedGlobalVariables: { network_isolated: false, other: 'same' } });
    window.stateSync = s;
    return { s, requests };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sent = (requests, name) => requests.filter((r) => r.globalVariables && name in r.globalVariables);

test('a minigame write (writeGlobal) is sent within the debounce window, as a delta', async () => {
    const { s, requests } = boot();
    writeGlobal('network_isolated', true);   // the SEVER path
    await wait(2000);                          // well inside the 30 s timer
    const hits = sent(requests, 'network_isolated');
    assert.equal(hits.length, 1, 'one request carried it');
    assert.equal(hits[0].globalVariables.network_isolated, true);
    assert.ok(!('other' in hits[0].globalVariables), 'unchanged globals are not re-sent');
    s.stop();
});

test('a write that changes nothing asks for no sync', async () => {
    const { s, requests } = boot();
    writeGlobal('other', 'same');
    await wait(1800);
    assert.equal(requests.length, 0);
    s.stop();
});

test('a burst of writes shares one request', async () => {
    const { s, requests } = boot();
    writeGlobal('a1', true); writeGlobal('a2', true); writeGlobal('a3', true);
    await wait(2000);
    assert.equal(requests.length, 1);
    assert.deepEqual(Object.keys(requests[0].globalVariables).sort(), ['a1', 'a2', 'a3']);
    s.stop();
});

test('a deferEmit write leaves the sync to its caller', async () => {
    const { s, requests } = boot();
    writeGlobal('triage_complete', true, { deferEmit: true });
    await wait(1800);
    assert.equal(requests.length, 0);
    s.stop();
});

test('dual-auth fallback write (no npcManager) asks for a sync', async () => {
    const { s, requests } = boot();
    const src = readFileSync(join(js, 'minigames/dual-auth/dual-auth-minigame.js'), 'utf8');
    const body = src.slice(src.indexOf('    setGlobalAndNotify(name, value) {'));
    const fnSrc = body.slice(0, body.indexOf('\n    }\n') + 6).replace('setGlobalAndNotify(name, value)', 'function setGlobalAndNotify(name, value)');
    const fn = new Function('window', `${fnSrc}\nreturn setGlobalAndNotify;`)(window);
    fn.call({}, 'network_isolated', true);
    await wait(2000);
    assert.equal(sent(requests, 'network_isolated').length, 1);
    s.stop();
});
