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
import { readFileSync } from 'node:fs';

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
        roomPreload: { enabled: () => true, plans: () => true, clearDormant() {}, bumpReach() {}, isUnpromoted: () => false, clearUnpromoted() {} },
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
        roomPreload: { enabled: () => true, isUnpromoted: (id) => id === 'x' && unpromoted, clearUnpromoted: (id) => cleared.push(id), noteHandshake() {} }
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

// ---- S3b R1 fixes ----------------------------------------------------------

test('M1: the three gate open events wake the dormant room behind the gate, inert or not', () => {
    for (const ev of ['door_gate_opened', 'door_gate_player_opened', 'door_gate_exit_opened']) {
        for (const extra of [{}, { inert: true }]) {
            const { win, d, wake } = world();
            wake.install();
            win.eventDispatcher.emit(ev, { roomId: 'a', connectedRoom: 'b', direction: 'north', ...extra });
            assert.equal(d.isAwake('b'), true, `${ev} ${JSON.stringify(extra)} wakes b`);
            assert.equal(d.isDormant('c'), true, 'and only the room behind this gate');
        }
    }
});

test('M1: a gate event from a dormant side wakes nothing, and with preload off nothing is subscribed', () => {
    const { win, d, wake } = world();
    wake.install();
    win.eventDispatcher.emit('door_gate_player_opened', { roomId: 'b', connectedRoom: 'c' });
    assert.equal(d.isDormant('b') && d.isDormant('c'), true);
    const off = world();
    off.win.roomPreload.enabled = () => false;
    assert.equal(off.wake.install(), false);
    off.win.eventDispatcher.emit('door_gate_opened', { roomId: 'a', connectedRoom: 'b' });
    assert.equal(off.d.isDormant('b'), true);
});

test('m1: interactions in a room wait for the answer; the fast path is never blocked', async () => {
    let resolve;
    const { fe, win } = entryWorld({ send: () => new Promise((r) => { resolve = r; }) });
    win.currentPlayerRoom = 'x';   // standing in it (an unentered, unpromoted room is blocked on its own)
    assert.equal(fe.blocksInteraction('x'), false, 'nothing pending: not blocked');
    fe.holdEntry('x');
    await flush();
    assert.equal(fe.blocksInteraction('x'), true, 'blocked while the handshake is in flight');
    assert.equal(fe.blocksInteraction('y'), false, 'another room is not');
    assert.equal(fe.blocksSprite({ roomId: 'x' }), true);
    assert.equal(fe.blocksSprite({ roomId: 'y' }), false);
    assert.equal(fe.blocksSprite({ npcId: 'n1' }), false, 'no behaviour found: not blocked');
    win.npcBehaviorManager = { getBehavior: () => ({ roomId: 'x' }) };
    assert.equal(fe.blocksSprite({ npcId: 'n1' }), true, 'an NPC sprite is placed by its behaviour room');
    resolve({ success: true });
    await flush();
    assert.equal(fe.blocksInteraction('x'), false, 'released once confirmed');
});

test('m1: preload off blocks nothing', async () => {
    const { fe, win } = entryWorld({ send: () => new Promise(() => {}) });
    fe.holdEntry('x');
    await flush();
    win.roomPreload.enabled = () => false;
    assert.equal(fe.blocksInteraction('x'), false);
});

test('m1: after a total failure the room stays blocked, and the next click retries once, not three times a tick', async () => {
    const calls = [];
    let ok = false;
    const { fe, m, win } = entryWorld({ send: (id) => { calls.push(id); return ok ? Promise.resolve({ success: true }) : new Promise(() => {}); } });
    win.currentPlayerRoom = 'x';   // let in after the failure
    fe.holdEntry('x');
    await flush();
    for (let i = 0; i < 3; i++) { m.fire(i); await flush(); }
    assert.equal(calls.length, 3);
    assert.deepEqual(fe.failedRooms(), ['x']);
    assert.equal(fe.holdEntry('x'), false, 'the player is let in');
    // The first blocked click starts one fresh handshake; clicks while it runs add no attempts
    assert.equal(fe.blocksInteraction('x'), true);
    await flush();
    assert.equal(calls.length, 4);
    for (let i = 0; i < 5; i++) assert.equal(fe.blocksInteraction('x'), true);
    await flush();
    assert.equal(calls.length, 4, 'single-flight: no extra attempts per tick');
    ok = true;
    m.fire(3); await flush();   // the fourth attempt times out, the retry within the same handshake answers
    assert.equal(calls.length, 5);
    assert.deepEqual(fe.failedRooms(), []);
    assert.equal(fe.blocksInteraction('x'), false, 'confirmed: interactions come back');
    assert.equal(win.firstEntryFailed, 1);
});

test('m1: a failed room is also retried by the next crossing (onLeave clears the failed mark)', async () => {
    const { fe, m } = entryWorld({ send: () => new Promise(() => {}) });
    fe.holdEntry('x'); await flush();
    for (let i = 0; i < 3; i++) { m.fire(i); await flush(); }
    fe.onLeave('x');
    assert.equal(fe.holdEntry('x'), true, 'the next crossing asks again');
});

test('R3 m1: a hard run cancelled by moving on does not mark the room failed when its last attempt fails late', async () => {
    const { fe, m, win } = entryWorld({ send: () => new Promise(() => {}) });
    fe.holdEntry('x'); await flush();
    fe.onLeave('x');   // the player moves on: the record is cancelled while attempt 1 is in flight
    for (let i = 0; i < 3; i++) { m.fire(i); await flush(); }
    assert.equal(fe.stats().failed, 0, 'not counted as a failed first entry');
    assert.equal(fe.stats().cancelledFailed, 1);
    assert.deepEqual(fe.failedRooms(), [], 'no failed mark after the player has left');
    assert.equal(win.firstEntryFailed, undefined);
    assert.equal(fe.isAwaiting('x'), false);
    assert.equal(fe.holdEntry('x'), true, 'the next entry gets a fresh handshake, not a free pass');
});

test('m1: a 403 on an update re-runs the handshake once per stay, and never blocks the room', async () => {
    const calls = [];
    const { fe, win } = entryWorld({ unpromoted: false, send: async (id) => { calls.push(id); return { success: false }; } });
    win.rooms.x.unpromoted = undefined;
    win.currentPlayerRoom = 'x';   // M1: only the room the player is in re-runs
    assert.equal(fe.onRefused('x'), true);
    assert.equal(fe.blocksInteraction('x'), false, 'a 403-triggered re-run is soft: the player keeps using the room');
    await flush();
    assert.equal(calls.length, 3);
    assert.equal(fe.stats().softFailed, 1);
    assert.deepEqual(fe.failedRooms(), [], 'a soft failure does not mark the room failed');
    assert.equal(win.firstEntryFailed, undefined);
    assert.equal(fe.onRefused('x'), false, 'once per stay');
    fe.onLeave('x');
    assert.equal(fe.onRefused('x'), true, 'a new stay may re-run it');
    win.roomPreload.enabled = () => false;
    fe.onLeave('x');
    assert.equal(fe.onRefused('x'), false, 'preload off: never');
});

test('m1: a 403 re-run that is confirmed clears unpromoted', async () => {
    const { fe, win, cleared } = entryWorld({ send: async () => ({ success: true }) });
    win.currentPlayerRoom = 'x';
    fe.onRefused('x');
    await flush();
    assert.deepEqual(cleared, ['x']);
    assert.equal(win.rooms.x.unpromoted, undefined);
});

test('m3: a confirmed first entry does the client unlock bookkeeping the door path does', async () => {
    const refusals = [];
    const open = { doorProperties: { roomId: 'a', connectedRoom: 'x', locked: true } };
    const gate = { doorProperties: { roomId: 'a', connectedRoom: 'x', locked: true } };
    const other = { doorProperties: { roomId: 'a', connectedRoom: 'y', locked: true } };
    const { fe, win } = entryWorld({ send: async () => ({ success: true }) });
    win.rooms.a = { doorSprites: [open, gate, other] };
    win.doorGates = { isGate: (s) => s === gate };
    win.ApiClient = { clearRoomRefusal: (id) => refusals.push(id) };
    fe.holdEntry('x');
    await flush();
    assert.equal(open.doorProperties.locked, false, 'the door into the room is unlocked client-side');
    assert.equal(gate.doorProperties.locked, true, 'a gate is left to door-gates');
    assert.equal(other.doorProperties.locked, true, 'other rooms are untouched');
    assert.deepEqual(refusals, ['x'], 'the refusal memo for the room is cleared');
});

test('m7: with preload off holdEntry does nothing at all, not even the safety-net wake', () => {
    const woken = [];
    const { fe, win } = entryWorld({ unpromoted: false, send: async () => ({}) });
    win.roomDormancy = { isDormant: () => true, wake: (id) => woken.push(id) };
    win.roomPreload.enabled = () => false;
    assert.equal(fe.holdEntry('x'), false);
    assert.deepEqual(woken, []);
});

// A room the player (or an NPC) loaded the normal way is awake without ever having been dormant, so
// afterWake never ran for it and the plan stopped growing (eh_lodge: the gated foyer was refused as a
// preview, the player then opened it normally, and the hall behind it was never previewed).
test('afterLoad grows the preview plan from a room loaded the normal way', () => {
    const { win, wake } = world();
    const calls = [];
    win.roomPreload.previewFrom = (from, opts) => { calls.push({ from, hasLoad: typeof opts.load === 'function' }); return Promise.resolve(); };
    win.loadRoom = () => {};
    wake.afterLoad('a');
    assert.deepEqual(calls, [{ from: ['a'], hasLoad: true }]);
});

test('afterLoad plans nothing while preload is off or for a dormant room', () => {
    const { win, wake } = world();
    let n = 0;
    win.roomPreload.previewFrom = () => { n += 1; return Promise.resolve(); };
    win.loadRoom = () => {};
    wake.afterLoad('b');                       // b is dormant
    win.roomPreload.enabled = () => false;
    wake.afterLoad('a');
    assert.equal(n, 0);
});

test('planFrom skips without plans (a mission that only previews outdoor doorways)', () => {
    const { win, wake } = world();
    let n = 0;
    win.roomPreload.previewFrom = () => { n += 1; return Promise.resolve(); };
    win.roomPreload.plans = () => false;
    win.loadRoom = () => {};
    wake.afterLoad('a');
    wake.afterWake('a');
    assert.equal(n, 0);
});

// The fix lives in the call site: rooms.js must call afterLoad once a room built the normal way is
// revealed (outside the preview branch), or the tests above pass while the plan never grows (AFTERLOAD_R6 m3).
test('loadRoomOnce calls roomWake.afterLoad for a room built the normal way', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/core/rooms.js', import.meta.url), 'utf8');
    const start = src.indexOf('async function loadRoomOnce(');
    assert.ok(start >= 0, 'loadRoomOnce not found');
    const body = src.slice(start, src.indexOf('\nasync function ', start + 1) > 0 ? src.indexOf('\nasync function ', start + 1) : undefined);
    const call = body.indexOf('window.roomWake?.afterLoad?.(roomId)');
    assert.ok(call > 0, 'loadRoomOnce no longer calls roomWake.afterLoad');
    const unpromoted = body.indexOf('window.rooms[roomId].unpromoted = true');
    assert.ok(unpromoted > 0 && call > unpromoted, 'afterLoad must run after the normal-load reveal, not inside the preview branch');
});

test('an awake room the server has not opened, seen through a doorway, is not usable until he steps in', () => {
    const { win } = world();
    const fe = createFirstEntry({ win });
    win.rooms.b.unpromoted = true;
    win.currentPlayerRoom = 'a';
    assert.equal(fe.blocksInteraction('b'), true);
    assert.equal(fe.blocksSprite({ roomId: 'b' }), true, 'an object there');
    assert.equal(fe.blocksInteraction('a'), false);
    win.currentPlayerRoom = 'b';
    assert.equal(fe.blocksInteraction('b'), false, 'in it with nothing pending: the handshake path decides');
    win.currentPlayerRoom = 'a';
    delete win.rooms.b.unpromoted;
    win.roomPreload.isUnpromoted = (id) => id === 'b';
    assert.equal(fe.blocksInteraction('b'), true, 'the preload flag counts too');
    win.rooms.b.routeRoom = true;
    assert.equal(fe.blocksInteraction('b'), false, 'a route room is never blocked');
});

test('somebody who has walked over to the player can be talked to', () => {
    const { win } = world();
    const fe = createFirstEntry({ win });
    win.rooms.b.unpromoted = true;
    win.currentPlayerRoom = 'a';
    // The real NPCBehavior.updateCurrentRoom: the recorded room follows the walker
    const src = readFileSync(new URL('../../public/break_escape/js/systems/npc-behavior.js', import.meta.url), 'utf8');
    const start = src.indexOf('\n    updateCurrentRoom() {');
    const method = src.slice(start, src.indexOf('\n    }\n', start) + 6);
    const { updateCurrentRoom } = new Function('window', `return { ${method} };`)(win);
    let at = { x: 150, y: 10 };
    const behavior = {
        npcId: 'n', roomId: 'b', updateCurrentRoom, npcBodyPos: () => at,
        pathfindingManager: { roomBounds: new Map(['a', 'b'].map((id, i) => [id, { worldX: i * 100, worldY: 0, mapWidth: 3, mapHeight: 3 }])) }
    };
    win.roomOwnsPoint = null;
    win.npcBehaviorManager = { getBehavior: () => behavior };
    behavior.updateCurrentRoom();
    assert.equal(fe.blocksSprite({ npcId: 'n' }), true, 'still beyond the doorway');
    at = { x: 20, y: 10 };
    behavior.updateCurrentRoom();
    assert.equal(behavior.roomId, 'a');
    assert.equal(fe.blocksSprite({ npcId: 'n' }), false);
});

// Somebody from `x` (not opened) standing with the player in `y`
function meetWorld(opts) {
    const w = entryWorld(opts);
    const at = { home: 'x', here: 'y' };
    const was = w.win.roomPreload.isUnpromoted;
    w.win.roomPreload.isUnpromoted = (id) => !w.cleared.includes(id) && was(id);
    w.win.currentPlayerRoom = 'y';
    w.win.npcManager = { getNPC: () => ({ roomId: at.home }) };
    w.win.npcBehaviorManager = { scenarioRoomOf: () => at.home, getBehavior: () => ({ roomId: at.here }) };
    return { ...w, at };
}

test('needsMeet: only somebody from an unopened area who is in the player\'s area', () => {
    const w = meetWorld({});
    assert.equal(w.fe.needsMeet('n'), true);
    w.at.here = 'x';
    assert.equal(w.fe.needsMeet('n'), false, 'in their own area');
    w.at.here = 'z';
    assert.equal(w.fe.needsMeet('n'), false, 'not in the player\'s area');
    w.win.currentPlayerRoom = 'x'; w.at.here = 'x';
    assert.equal(w.fe.needsMeet('n'), false, 'player and person both at home');
    assert.equal(meetWorld({ unpromoted: false }).fe.needsMeet('n'), false, 'home already opened');
    assert.equal(meetWorld({ routeRoom: true }).fe.needsMeet('n'), false, 'route room');
    const off = meetWorld({});
    off.win.roomPreload.enabled = () => false;
    assert.equal(off.fe.needsMeet('n'), false, 'setting off');
});

test('meet: one request for many callers; met opens the home and nothing is entered or revealed', async () => {
    const calls = [], seen = [];
    let resolve;
    const w = meetWorld({ send: (id) => { calls.push(id); return new Promise((r) => { resolve = r; }); } });
    w.win.eventDispatcher = { emit: (n) => seen.push(n) };
    w.win.revealRoom = () => seen.push('revealRoom');
    const a = w.fe.meet('n'), b = w.fe.meet('n');
    assert.equal(a, b);
    await flush();
    assert.equal(w.fe.blocksInteraction('x'), true, 'the far room stays blocked during the wait');
    resolve({ success: true });
    assert.equal(await a, 'met');
    assert.deepEqual(calls, ['x']);
    assert.deepEqual(w.cleared, ['x']);
    assert.equal(w.win.rooms.x.unpromoted, undefined);
    assert.equal(w.win.currentPlayerRoom, 'y');
    assert.deepEqual(seen, [], 'no room_entered, no revealRoom');
});

test('meet: a refusal is not asked again until the player changes area', async () => {
    for (const send of [async () => { throw Object.assign(new Error('no'), { status: 422 }); }, async () => ({ success: false })]) {
        const w = meetWorld({ send });
        assert.equal(await w.fe.meet('n'), 'refused');
        assert.equal(w.fe.needsMeet('n'), false);
        assert.equal(w.win.rooms.x.unpromoted, true);
        w.fe.onLeave('z');
        assert.equal(w.fe.needsMeet('n'), true);
    }
});

test('meet: a network error or no answer fails, one attempt, and the next call tries again', async () => {
    let n = 0;
    const w = meetWorld({ send: () => { n += 1; if (n === 1) return Promise.reject(new TypeError('net')); if (n === 2) return new Promise(() => {}); return Promise.resolve({ success: true }); } });
    assert.equal(await w.fe.meet('n'), 'failed');
    const second = w.fe.meet('n');
    await flush();
    w.m.fire(w.m.timers.length - 1);
    assert.equal(await second, 'failed');
    assert.equal(n, 2);
    assert.deepEqual(w.fe.failedRooms(), []);
    assert.equal(await w.fe.meet('n'), 'met');
});

test('meet: walking into the home area during the wait holds on the same request', async () => {
    let resolve; const calls = [];
    const w = meetWorld({ send: (id) => { calls.push(id); return new Promise((r) => { resolve = r; }); } });
    const p = w.fe.meet('n');
    await flush();
    assert.equal(w.fe.holdEntry('x'), true);
    assert.equal(w.fe.blocksInteraction('x'), true);
    resolve({ success: true });
    assert.equal(await p, 'met');
    assert.equal(w.fe.holdEntry('x'), false, 'released');
    assert.deepEqual(calls, ['x']);
});

test('meet: if it fails after the player walked in, the normal entry runs', async () => {
    let n = 0;
    const w = meetWorld({ send: () => { n += 1; return n === 1 ? new Promise(() => {}) : Promise.resolve({ success: true }); } });
    const p = w.fe.meet('n');
    await flush();
    assert.equal(w.fe.holdEntry('x'), true);
    w.m.fire(0);
    assert.equal(await p, 'failed');
    assert.equal(w.fe.holdEntry('x'), true);
    await flush();
    assert.equal(n, 2);
    assert.equal(w.fe.holdEntry('x'), false);
});

test('meet: joins an entry already being asked for', async () => {
    let resolve; const calls = [];
    const w = meetWorld({ send: (id) => { calls.push(id); return new Promise((r) => { resolve = r; }); } });
    w.fe.holdEntry('x');
    const p = w.fe.meet('n');
    await flush();
    resolve({ success: true });
    assert.equal(await p, 'met');
    assert.deepEqual(calls, ['x']);
});

test('meet: never met while the home area is shut, wherever the player stands', async () => {
    const calls = [], noted = [];
    const w = meetWorld({ send: (id) => { calls.push(id); return Promise.resolve({ success: true }); } });
    w.win.roomPreload.noteHandshake = (id) => noted.push(id);
    w.win.currentPlayerRoom = 'z';
    assert.equal(w.fe.needsMeet('n'), false);
    assert.equal(w.fe.needsMeet('n', { anywhere: true }), true);
    assert.equal(await w.fe.meet('n'), 'met');
    assert.deepEqual(calls, ['x'], 'asked, not assumed');
    assert.deepEqual(noted, ['x']);
    assert.equal(w.fe.needsMeet('n', { anywhere: true }), false);
});

test('needsMeet: after a refusal a talk is not asked about again, but a knock-out still is', async () => {
    const w = meetWorld({ send: () => Promise.resolve({ success: false, status: 403 }) });
    assert.equal(await w.fe.meet('n'), 'refused');
    assert.equal(w.fe.needsMeet('n'), false, 'the talk opens as it would without loading ahead');
    assert.equal(w.fe.needsMeet('n', { anywhere: true }), true, 'the knock-out is kept until their home opens');
});
