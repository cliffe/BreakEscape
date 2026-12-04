// Server trust S9 R3 m2: asking an NPC for an item again while the first give is still awaiting the
// server must not add a second copy, and must not splice the NPC's list by a stale index (which
// dropped the next item: the RFID guide in m03, an owed relay in m05).
// Run with: node test/js/npc-give-double-ask.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCGameBridge } from '../../public/break_escape/js/systems/npc-game-bridge.js';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
globalThis.window = globalThis.window || {};

const deferred = () => { let resolve; const promise = new Promise((a) => { resolve = a; }); return { promise, resolve }; };
const tick = () => new Promise((r) => setTimeout(r, 5));

// Inventory stub standing in for addToInventory: it POSTs through a stubbed fetch whose answers the
// test resolves in any order, and pushes into the tray on success. No de-duplication, like the tray.
function setup() {
    const npc = { id: 'haxs', itemsHeld: [
        { type: 'phone', id: 'p1' }, { type: 'guide', id: 'g1' }, { type: 'relay', id: 'r1' },
    ] };
    const tray = [];
    const posts = [];
    window.fetch = (url, opts) => { const d = deferred(); posts.push(d); return d.promise; };
    window.npcManager = { getNPC: () => npc };
    window.eventDispatcher = { emit() {} };
    window.addToInventory = async (sprite) => {
        await window.fetch('/inventory', {});
        tray.push(sprite.scenarioData);
        return { ok: true, reason: 'added' };
    };
    return { npc, tray, posts, bridge: new NPCGameBridge() };
}

test('a second give of the same entry while the first is in flight adds nothing and touches nothing', async () => {
    const { npc, tray, posts, bridge } = setup();
    const first = bridge.giveItem('haxs', 'phone');
    await tick();
    const second = await bridge.giveItem('haxs', 'phone');
    assert.equal(second.success, false);
    assert.equal(posts.length, 1, 'no second server POST');
    posts[0].resolve();
    const r1 = await first;
    assert.equal(r1.success, true);
    assert.deepEqual(tray.map((i) => i.id), ['p1'], 'one copy in the tray');
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['g1', 'r1'], 'the other held items are untouched');
});

test('two concurrent gives with answers out of order: the right entries leave, none is lost', async () => {
    const { npc, tray, posts, bridge } = setup();
    const a = bridge.giveItem('haxs', 'phone');
    const b = bridge.giveItem('haxs', 'guide'); // a different entry, so allowed alongside the first
    const c = bridge.giveItem('haxs', 'phone'); // duplicate ask for the first entry
    await tick();
    assert.equal(posts.length, 2);
    posts[1].resolve(); // the later give answers first
    posts[0].resolve();
    const [ra, rb, rc] = await Promise.all([a, b, c]);
    assert.deepEqual([ra.success, rb.success, rc.success], [true, true, false]);
    assert.deepEqual(tray.map((i) => i.id).sort(), ['g1', 'p1']);
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['r1'], 'the relay is still owed');
});

test('a give with no type skips an entry already in flight and takes the next', async () => {
    const { npc, tray, posts, bridge } = setup();
    const a = bridge.giveItem('haxs');
    const b = bridge.giveItem('haxs');
    await tick();
    posts[1].resolve();
    posts[0].resolve();
    await Promise.all([a, b]);
    assert.deepEqual(tray.map((i) => i.id).sort(), ['g1', 'p1']);
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['r1']);
});

test('the entry can be given again after a failed first give', async () => {
    const { npc, tray, posts, bridge } = setup();
    window.addToInventory = async () => ({ ok: false, reason: 'rejected' });
    const r = await bridge.giveItem('haxs', 'phone');
    assert.equal(r.success, false);
    window.addToInventory = async (s) => { tray.push(s.scenarioData); return { ok: true, reason: 'added' }; };
    const r2 = await bridge.giveItem('haxs', 'phone');
    assert.equal(r2.success, true);
    assert.deepEqual(npc.itemsHeld.map((i) => i.id), ['g1', 'r1']);
});
