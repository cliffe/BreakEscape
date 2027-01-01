// A take-back waits for the captures still waiting to sync: the server cannot prove a claim that
// arrives after the device has left. Real StateSync, capture client, take-back and plant-hiding.
// Run with: node test/js/take-back-capture-flush.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'take-back-flush-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
mkdirSync(join(dir, 'systems'));
for (const f of ['config.js', 'api-client.js', 'state-sync.js', 'systems/captures.js', 'systems/capture-client.js',
    'systems/take-back.js', 'systems/plant-hiding.js']) {
    writeFileSync(join(dir, f), readFileSync(join(js, f), 'utf8'));
}
writeFileSync(join(dir, 'systems', 'global-writer.js'),
    'export function writeGlobal(name, value) { globalThis.gameState.globalVariables[name] = value; }\n');
globalThis.window = globalThis;
globalThis.breakEscapeConfig = { gameId: 7, apiBasePath: '/games/7', csrfToken: 't' };
globalThis.document = { querySelector: () => null };
const load = f => import(pathToFileURL(join(dir, f)).href);
const { ApiClient } = await load('api-client.js');
const { StateSync } = await load('state-sync.js');
const { installCaptureClient } = await load('systems/capture-client.js');
const { TakeBack } = await load('systems/take-back.js');
const { PlantHiding } = await load('systems/plant-hiding.js');

const LEAD = { id: 'lead', name: 'keyboard lead', takeBack: true };

// order: what reached the server, in turn. fail: how many sync requests fail first.
function world({ fail = 0 } = {}) {
    const order = [];
    Object.assign(globalThis, {
        gameState: { globalVariables: { se_captures: {} } },
        gameScenario: {}, gameAlert: () => {}, showServerItem: () => {},
        eventDispatcher: { emit: () => {}, on: () => {} },
        fetch: async (url, opts) => {
            order.push(JSON.parse(opts.body).action_type);
            return { status: 200, json: async () => ({ success: true }) };
        }
    });
    ApiClient.put = async (path, body) => {
        await new Promise(r => setTimeout(r, 5));
        if (fail > 0) { fail--; throw new Error('offline'); }
        const captures = Object.fromEntries((body.captures || []).map(c => [c.targetId, c]));
        order.push(...Object.keys(captures).map(id => `capture ${id}`));
        return { captures };
    };
    globalThis.stateSync = new StateSync();
    installCaptureClient(globalThis.stateSync);
    return order;
}
const capture = id => globalThis.submitSECapture({ targetId: id, kind: 'credential', address: 'a.b', roleLabel: 'PC' });

function fitted() {
    const tb = new TakeBack();
    tb.load([{ item: 'kit_logger', on: 'lead' }]);
    globalThis.plantHiding = new PlantHiding();
    return tb;
}

test('a capture behind a sync in flight reaches the server before the take-back', async () => {
    const order = world();
    const tb = fitted();
    capture('first');
    capture('second'); // queued behind the run in flight
    assert.equal((await tb.retrieve(LEAD)).action, 'retrieved');
    assert.deepEqual(order, ['capture first', 'capture second', 'retrieve']);
});

test('a capture that cannot be sent keeps the device fitted; the next try sends it first', async () => {
    const order = world({ fail: 2 });
    const tb = fitted();
    capture('first');
    assert.equal((await tb.retrieve(LEAD)).action, 'error');
    assert.deepEqual(order, []);
    assert.equal(tb.fittedItemFor('lead'), 'kit_logger');
    assert.equal((await tb.retrieve(LEAD)).action, 'retrieved');
    assert.deepEqual(order, ['capture first', 'retrieve']);
});

test('the hidden device take-back waits the same way', async () => {
    const order = world();
    const ph = new PlantHiding();
    ph.hideables.set('ap', { retrievable: true, device: null, roomGlobal: null });
    ph.hidden.set('ap', { item: 'ap', on: 'plant', room: 'office' });
    ph._afterRetrieve = () => {};
    capture('first');
    capture('second');
    assert.equal((await ph.retrieve('ap')).action, 'retrieved');
    assert.deepEqual(order, ['capture first', 'capture second', 'retrieve']);
});
