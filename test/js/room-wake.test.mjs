// Room preload S3b: wake triggers (door opened from an awake side, NPC walk-in, joined outdoor door),
// the first-entry handshake (timeout, retry, third attempt, single-flight, routeRoom skip, late answers),
// noteHandshake, and the ambient filter for dormant rooms.
// Run with: node --test test/js/room-wake.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomDormancy } from '../../public/break_escape/js/systems/room-dormancy.js';
import { createRoomPreload } from '../../public/break_escape/js/systems/room-preload.js';
import { createRoomWake, createFirstEntry } from '../../public/break_escape/js/systems/room-wake.js';
import { chooseAmbient } from '../../public/break_escape/js/systems/ambient-choice.js';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

function world() {
    const objs = [];
    const scene = {
        cameras: { main: { id: 1 } }, children: { list: objs },
        sys: { events: { on() {} } }, physics: { world: { colliders: { getActive: () => [], remove() {} } } }
    };
    const handlers = {};
    const win = {
        game: { scene: { scenes: [scene] } },
        rooms: {
            a: { map: {}, position: { x: 0, y: 0 }, layers: {}, objects: {}, doorSprites: [] },
            b: { map: {}, position: { x: 100, y: 0 }, layers: {}, objects: {}, doorSprites: [] },
            c: { map: {}, position: { x: 200, y: 0 }, layers: {}, objects: {}, doorSprites: [] }
        },
        roomOwnsPoint: () => true,
        npcManager: { npcs: new Map(), getNPC(id) { return this.npcs.get(id); } },
        gameScenario: {},
        roomPreload: { enabled: () => true, clearDormant() {}, bumpReach() {}, isUnpromoted: () => false, clearUnpromoted() {} },
        eventDispatcher: { on(n, f) { (handlers[n] ||= []).push(f); }, emit(n, d) { for (const f of handlers[n] || []) f(d); } }
    };
    const d = createRoomDormancy({ win });
    win.roomDormancy = d;
    const wake = createRoomWake({ win });
    win.roomWake = wake;
    for (const id of ['b', 'c']) { d.beginBuild(id); d.endBuild(id); }
    return { win, d, wake };
}

test('a door opened from an awake side wakes the dormant room; from a dormant side it does not', () => {
    const { win, d, wake } = world();
    assert.equal(wake.install(), true);
    win.eventDispatcher.emit('door_opened', { roomId: 'b', connectedRoom: 'c' });   // both dormant: nothing wakes
    assert.equal(d.isDormant('b') && d.isDormant('c'), true);
    win.eventDispatcher.emit('door_opened', { roomId: 'a', connectedRoom: 'b' });
    assert.equal(d.isAwake('b'), true);
    assert.equal(d.isDormant('c'), true, 'c stays asleep until a door to it opens from an awake room');
});

test('an NPC door opening wakes the room the same way (door_opened_by_npc)', () => {
    const { win, d, wake } = world();
    wake.install();
    win.eventDispatcher.emit('door_opened_by_npc', { roomId: 'b', connectedRoom: 'a' });
    assert.equal(d.isAwake('b'), true);
});

test('install does nothing while preload is off, and subscribes once per dispatcher', () => {
    const { win, wake } = world();
    win.roomPreload.enabled = () => false;
    assert.equal(wake.install(), false);
    win.roomPreload.enabled = () => true;
    assert.equal(wake.install(), true);
    assert.equal(wake.install(), false, 'second call on the same dispatcher is a no-op');
});

test('a walker wakes a dormant room only from an awake room', () => {
    const { d, wake } = world();
    assert.equal(wake.onWalkerEntered('c', 'b'), false, 'b is dormant: it cannot wake c');
    assert.equal(d.isDormant('c'), true);
    assert.equal(wake.onWalkerEntered('c', 'a'), true);
    assert.equal(d.isAwake('c'), true);
});

test('waking a room spreads through a door that was already open, to the next dormant room', () => {
    const { win, d, wake } = world();
    win.rooms.b.doorSprites.push({ doorProperties: { roomId: 'b', connectedRoom: 'c', open: true } });
    d.wake('b', { by: 'door' });
    assert.equal(d.isAwake('c'), true);
});

test('the dormant ambient bed does not bleed into the player room', () => {
    const rooms = [['a', {}], ['b', { ambientSound: 'hum', ambientVolume: 1 }]];
    const link = (id) => ({ adjacent: id === 'b', open: true });
    assert.equal(chooseAmbient({ rooms, playerRoom: 'a', link }).key, 'hum');
    assert.equal(chooseAmbient({ rooms, playerRoom: 'a', link, isDormant: (id) => id === 'b' }).key, null);
    assert.equal(chooseAmbient({ rooms, playerRoom: 'a', link, roomTone: true, isDormant: (id) => id === 'b' }).key, null);
});

// ---- first entry -----------------------------------------------------------

function manual() {
    const timers = [];
    return {
        timers,
        setT: (fn, ms) => { const t = { fn, ms, off: false }; timers.push(t); return t; },
        clearT: (t) => { t.off = true; },
        fire: (i) => { if (!timers[i].off) timers[i].fn(); }
    };
}
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

function entryWorld({ send, routeRoom = false, unpromoted = true } = {}) {
    const m = manual();
    const cleared = [];
    const win = {
        rooms: { x: { unpromoted, routeRoom, map: {} } },
        roomDormancy: { isDormant: () => false, wake() {} },
        roomPreload: { enabled: () => true, isUnpromoted: () => unpromoted, clearUnpromoted: (id) => cleared.push(id), noteHandshake() {} }
    };
    const fe = createFirstEntry({ win, send, setT: m.setT, clearT: m.clearT, timeoutMs: 4000 });
    return { fe, m, win, cleared };
}

test('first entry: holds, asks once, then releases on a real answer and clears unpromoted', async () => {
    const calls = [];
    const { fe, win, cleared } = entryWorld({ send: async (id) => { calls.push(id); return { success: true, roomData: {} }; } });
    assert.equal(fe.holdEntry('x'), true);
    assert.equal(fe.holdEntry('x'), true, 'single-flight: the repeat tick joins the same request');
    await flush();
    assert.deepEqual(calls, ['x']);
    assert.deepEqual(cleared, ['x']);
    assert.equal(win.rooms.x.unpromoted, undefined);
    win.roomPreload.isUnpromoted = () => false;
    assert.equal(fe.holdEntry('x'), false, 'released: the next tick lets room_entered fire');
});

test('first entry: a timeout retries, then a third attempt, each with its own 4 s abort', async () => {
    const calls = [];
    const { fe, m, win } = entryWorld({ send: (id) => { calls.push(id); return new Promise(() => {}); } });
    fe.holdEntry('x');
    await flush();
    assert.equal(calls.length, 1);
    assert.equal(m.timers[0].ms, 4000);
    m.fire(0); await flush();
    assert.equal(calls.length, 2, 'one retry');
    m.fire(1); await flush();
    assert.equal(calls.length, 3, 'third attempt');
    assert.equal(m.timers[2].ms, 4000);
    m.fire(2); await flush();
    assert.equal(win.firstEntryFailed, 1, 'all three failed: flagged');
    assert.equal(fe.holdEntry('x'), false, 'and the player is let in anyway');
    assert.deepEqual(fe.failedRooms(), ['x']);
    fe.onLeave('x');
    assert.deepEqual(fe.failedRooms(), [], 'the next crossing tries again');
});

test('first entry: a late answer after the timeout is ignored', async () => {
    let resolveFirst;
    let n = 0;
    const { fe, m } = entryWorld({ send: () => { n += 1; if (n === 1) return new Promise((r) => { resolveFirst = r; }); return Promise.resolve({ success: true }); } });
    fe.holdEntry('x');
    await flush();
    m.fire(0); await flush();   // attempt 1 times out, attempt 2 answers
    resolveFirst({ success: true });
    await flush();
    assert.equal(fe.stats().late, 1);
    assert.equal(fe.stats().ok, 1, 'one confirmation, not two');
});

test('first entry: a preview answer does not confirm; a thrown send is an attempt used up', async () => {
    const answers = [{ success: true, preview: true, promoted: false }, null, { success: true }];
    const { fe } = entryWorld({ send: async () => { const a = answers.shift(); if (!a) throw new Error('net'); return a; } });
    fe.holdEntry('x');
    await flush();
    assert.equal(fe.stats().attempts, 3);
    assert.equal(fe.stats().ok, 1, 'the third (normal player) attempt confirmed');
});

test('first entry: routeRoom is skipped, an already promoted room is not held, preload off holds nothing', () => {
    const r = entryWorld({ routeRoom: true, send: async () => { throw new Error('never'); } });
    assert.equal(r.fe.holdEntry('x'), false);
    assert.equal(r.fe.stats().skippedRoute, 1);
    const p = entryWorld({ unpromoted: false, send: async () => { throw new Error('never'); } });
    assert.equal(p.fe.holdEntry('x'), false);
    const off = entryWorld({ send: async () => { throw new Error('never'); } });
    off.win.roomPreload.enabled = () => false;
    assert.equal(off.fe.holdEntry('x'), false);
});

test('first entry: leaving before the answer drops the pending entry, and the answer still clears unpromoted', async () => {
    let resolve;
    const { fe, cleared } = entryWorld({ send: () => new Promise((r) => { resolve = r; }) });
    fe.holdEntry('x');
    await flush();
    fe.onLeave('x');   // the player moved away
    assert.equal(fe.isAwaiting('x'), false);
    resolve({ success: true });
    await flush();
    assert.deepEqual(cleared, ['x']);
});

test('first entry: a dormant room under the feet is woken before anything else', () => {
    const woken = [];
    const { fe, win } = entryWorld({ unpromoted: false, send: async () => ({}) });
    win.roomDormancy = { isDormant: () => true, wake: (id, o) => woken.push([id, o.by]) };
    fe.holdEntry('x');
    assert.deepEqual(woken, [['x', 'player']]);
});

test('noteHandshake: a real answer clears unpromoted and the cached unlock answer; a preview answer marks it', () => {
    const cache = new Map([['b', { id: 'b' }]]);
    const win = { rooms: { b: { unpromoted: true } }, roomDataCache: cache };
    const rp = createRoomPreload({ win });
    rp.noteHandshake('b', { success: true, preview: true, promoted: false });
    assert.equal(rp.isUnpromoted('b'), true);
    assert.equal(cache.has('b'), true, 'a preview answer keeps its payload for the load');
    rp.noteHandshake('b', { success: true, roomData: {} });
    assert.equal(rp.isUnpromoted('b'), false);
    assert.equal(win.rooms.b.unpromoted, undefined);
    assert.equal(cache.has('b'), false);
    rp.noteHandshake('b', { success: true, preview: true, promoted: true });
    assert.equal(rp.isUnpromoted('b'), false, 'a promoted preview does not mark it');
});
