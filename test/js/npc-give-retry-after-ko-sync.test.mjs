// Server trust S8: a give gated on a KO (giveRequires) can reach the server before the KO record,
// because damageNPC emits npc_ko without awaiting its KO POST. NPCGameBridge.giveItem asks quietly
// the first time (no alert), and on a refusal awaits every KO POST in flight (npc-hostile.js
// trackKoSync / pendingKoSyncs) and one state sync, then asks once more. A give that is refused
// twice fails as before and the item stays with the NPC.
// Run with: node test/js/npc-give-retry-after-ko-sync.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = async (fn) => {
    const saved = [console.log, console.warn, console.error];
    console.log = console.warn = console.error = () => {};
    try { return await fn(); } finally { [console.log, console.warn, console.error] = saved; }
};

globalThis.window = { rooms: {} };

const swap = (src) => src
    .split("'../config/combat-config.js'").join(`'${dataUrl(read('config/combat-config.js'))}'`)
    .split("'./interaction-walls.js'").join(`'${dataUrl(read('systems/interaction-walls.js'))}'`)
    .split("'../events/combat-events.js'").join(`'${dataUrl(read('events/combat-events.js'))}'`)
    .split("'../utils/global-condition.js'").join(`'${dataUrl(read('utils/global-condition.js').replace("'./parse-literal.js'", `'${new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href}'`))}'`)
    .split("'./hostile-config.js'").join(`'${dataUrl(read('systems/hostile-config.js'))}'`)
    .split("'./glancing-hits.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/glancing-hits.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./hostile-phases.js'").join(`'data:text/javascript;base64,${Buffer.from(process.getBuiltinModule('fs').readFileSync(new URL('../../public/break_escape/js/systems/hostile-phases.js', import.meta.url), 'utf8')).toString('base64')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`);
const hostile = await import(dataUrl(swap(read('systems/npc-hostile.js'))));
const { NPCGameBridge } = await import('../../public/break_escape/js/systems/npc-game-bridge.js');

const tick = () => new Promise((r) => setTimeout(r, 5));
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

// ---- trackKoSync ------------------------------------------------------------------------------

test('trackKoSync lists a KO POST while it is in flight and clears it when it settles', async () => {
    const d = deferred();
    const returned = hostile.trackKoSync('relay', d.promise);
    assert.equal(returned, d.promise, 'the caller still gets its own promise');
    assert.equal(hostile.pendingKoSyncPromises().length, 1);
    d.resolve('ok');
    await tick();
    assert.equal(hostile.pendingKoSyncPromises().length, 0);
});

test('trackKoSync clears a rejected POST too, and the tracked promise never rejects', async () => {
    const d = deferred();
    const returned = hostile.trackKoSync('relay', d.promise);
    const [tracked] = hostile.pendingKoSyncPromises();
    d.reject(new Error('network'));
    await assert.doesNotReject(tracked);
    await returned.catch(() => {});
    await tick();
    assert.equal(hostile.pendingKoSyncPromises().length, 0);
});

test('a later KO POST for the same NPC replaces the earlier one and only its own settling clears it', async () => {
    const a = deferred();
    const b = deferred();
    hostile.trackKoSync('relay', a.promise);
    hostile.trackKoSync('relay', b.promise);
    assert.equal(hostile.pendingKoSyncPromises().length, 1);
    a.resolve();
    await tick();
    assert.equal(hostile.pendingKoSyncPromises().length, 1, 'the first settling leaves the second tracked');
    b.resolve();
    await tick();
    assert.equal(hostile.pendingKoSyncPromises().length, 0);
});

test('trackKoSync ignores a value that is not a promise', () => {
    assert.equal(hostile.trackKoSync('relay', undefined), undefined);
    assert.equal(hostile.pendingKoSyncPromises().length, 0);
});

test('the hostile system exposes pendingKoSyncs to the bridge', async () => {
    const sys = await quiet(() => hostile.initNPCHostileSystem());
    const d = deferred();
    hostile.trackKoSync('colin', d.promise);
    assert.equal(sys.pendingKoSyncs().length, 1);
    d.resolve();
    await tick();
    assert.equal(sys.pendingKoSyncs().length, 0);
});

// ---- NPCGameBridge.giveItem -------------------------------------------------------------------

function setup({ answers, pending = [], gated = true }) {
    const calls = { add: [], alerts: [], syncs: 0, order: [] };
    const npc = { id: 'relay', itemsHeld: [{ type: 'keycard', id: 'relay_card', name: 'Relay card', ...(gated ? { giveRequires: { unlocked: 'vault' } } : {}) }] };
    window.npcManager = { getNPC: () => npc };
    window.eventDispatcher = { emit() {} };
    window.gameAlert = (msg) => calls.alerts.push(msg);
    window.npcHostileSystem = { pendingKoSyncs: () => pending };
    window.stateSync = { sync: async () => { calls.syncs++; calls.order.push('sync'); } };
    window.addToInventory = async (sprite) => {
        calls.add.push({ quiet: sprite._quietRefusal === true });
        calls.order.push('add');
        const next = answers.shift();
        return typeof next === 'function' ? next() : next;
    };
    return { npc, calls, bridge: new NPCGameBridge() };
}

test('an accepted first ask gives at once: no retry, no sync, the item leaves the NPC', async () => {
    const { npc, calls, bridge } = setup({ answers: [{ ok: true, reason: 'added' }] });
    const r = await quiet(() => bridge.giveItem('relay', 'keycard'));
    assert.equal(r.success, true);
    assert.equal(calls.add.length, 1);
    assert.equal(calls.syncs, 0);
    assert.equal(npc.itemsHeld.length, 0);
});

test('the first ask and the retry are both quiet (_quietRefusal): the bridge alerts once', async () => {
    const { calls, bridge } = setup({ answers: [{ ok: false, reason: 'rejected' }, { ok: true, reason: 'added' }] });
    await quiet(() => bridge.giveItem('relay', 'keycard'));
    assert.deepEqual(calls.add.map((c) => c.quiet), [true, true]);
    assert.deepEqual(calls.alerts, []);
});

test('a refusal awaits the KO POST in flight and a state sync, then asks once more and succeeds', async () => {
    const ko = deferred();
    const settled = ko.promise.then(() => calls.order.push('ko-settled'));
    const { npc, calls, bridge } = setup({ answers: [{ ok: false, reason: 'rejected' }, { ok: true, reason: 'added' }], pending: [settled] });
    const run = quiet(() => bridge.giveItem('relay', 'keycard'));
    await tick();
    assert.deepEqual(calls.order, ['add'], 'the retry waits for the KO POST');
    ko.resolve();
    const r = await run;
    assert.deepEqual(calls.order, ['add', 'ko-settled', 'sync', 'add']);
    assert.equal(r.success, true);
    assert.equal(npc.itemsHeld.length, 0);
    assert.deepEqual(calls.alerts, [], 'no alert for a give that went through on the retry');
});

test('a KO POST that fails does not stop the retry', async () => {
    const ko = Promise.reject(new Error('network'));
    ko.catch(() => {});
    const { calls, bridge } = setup({ answers: [{ ok: false, reason: 'rejected' }, { ok: true, reason: 'added' }], pending: [ko] });
    const r = await quiet(() => bridge.giveItem('relay', 'keycard'));
    assert.equal(r.success, true);
    assert.equal(calls.add.length, 2);
});

test('a give refused twice asks exactly twice, fails, and the item stays with the NPC', async () => {
    const { npc, calls, bridge } = setup({ answers: [{ ok: false, reason: 'rejected' }, { ok: false, reason: 'rejected' }] });
    const r = await quiet(() => bridge.giveItem('relay', 'keycard'));
    assert.equal(r.success, false);
    assert.equal(calls.add.length, 2, 'one retry only');
    assert.equal(calls.syncs, 1);
    assert.equal(npc.itemsHeld.length, 1);
    assert.equal(calls.alerts.length, 1, 'the player is told once, by the bridge');
});

test('a refusal with no hostile system or state sync present still retries once', async () => {
    const { calls, bridge } = setup({ answers: [{ ok: false, reason: 'rejected' }, { ok: true, reason: 'added' }] });
    delete window.npcHostileSystem;
    delete window.stateSync;
    const r = await quiet(() => bridge.giveItem('relay', 'keycard'));
    assert.equal(r.success, true);
    assert.equal(calls.add.length, 2);
});

// Review R1 m2: only a server refusal of a gated entry is retried.
for (const reason of ['error', 'no-ui']) {
    test(`a ${reason} result is not retried (the server may already have accepted)`, async () => {
        const { npc, calls, bridge } = setup({ answers: [{ ok: false, reason }, { ok: true, reason: 'added' }] });
        const r = await quiet(() => bridge.giveItem('relay', 'keycard'));
        assert.equal(r.success, false);
        assert.equal(calls.add.length, 1);
        assert.equal(calls.syncs, 0);
        assert.equal(npc.itemsHeld.length, 1);
    });
}

test('a refused give of an ungated item is not retried and waits for no sync', async () => {
    const { calls, bridge } = setup({ answers: [{ ok: false, reason: 'rejected' }, { ok: true, reason: 'added' }], gated: false });
    const r = await quiet(() => bridge.giveItem('relay', 'keycard'));
    assert.equal(r.success, false);
    assert.equal(calls.add.length, 1);
    assert.equal(calls.syncs, 0);
});

// Review R1 m3: the real add path honours _quietRefusal at its alert, so a quiet retry is silent.
test('inventory.js suppresses the refusal alert for a _quietRefusal sprite', () => {
    assert.match(read('systems/inventory.js'), /window\.gameAlert && !sprite\._quietRefusal/);
});
