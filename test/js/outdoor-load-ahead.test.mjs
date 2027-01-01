// Outdoor load-ahead (scenario outdoorLoadAhead): the real join functions of core/rooms.js, sliced out
// of the source and run with stubbed collaborators (rooms.js needs Phaser). openOutdoorJoin is a stub
// that takes time: each load stays in progress until the test lands (or fails) it. Retries run on a
// fake clock. The chain, cap, distance check and timer holds are the real code, with the real NPCManager.
// Run with: node test/js/outdoor-load-ahead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as lib from '../../public/break_escape/js/systems/outdoor-rooms.js';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = {};
const NPCManager = (await import('../../public/break_escape/js/systems/npc-manager.js')).default;

const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/core/rooms.js');
const src = readFileSync(file, 'utf8');
const start = src.indexOf('// ===== Outdoor rooms');
const end = src.indexOf('export function createRoom(');
assert.ok(start > 0 && end > start, 'outdoor section found in core/rooms.js');
const body = src.slice(start, end);

const SIZE = 320;
const SIDES = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const id = (x, y) => `r${x}_${y}`;
const xy = (r) => r.slice(1).split('_').map(Number);

// A w x h block of outdoor rooms, every pair of neighbours openly joined, so open-join steps = manhattan
function grid(w, h = 1) {
    const scenarioRooms = {}, positions = {};
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
        const connections = {};
        for (const [side, [dx, dy]] of Object.entries(SIDES)) {
            if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h) connections[side] = id(x + dx, y + dy);
        }
        scenarioRooms[id(x, y)] = { connections, outdoor: { openSides: Object.keys(connections) } };
        positions[id(x, y)] = { x: x * SIZE, y: y * SIZE };
    }
    return { scenarioRooms, positions };
}

const steps = (a, b) => Math.abs(xy(a)[0] - xy(b)[0]) + Math.abs(xy(a)[1] - xy(b)[1]);
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };

function harness(map, { ahead = true, people = {} } = {}) {
    const { scenarioRooms, positions } = map;
    const scenario = { rooms: scenarioRooms, outdoorLoadAhead: ahead };
    const dims = Object.fromEntries(Object.keys(positions).map(r => [r, { widthPx: SIZE, heightPx: SIZE, stackingHeightPx: SIZE }]));
    const handlers = {};
    const emitted = [];
    const dispatcher = {
        on: (name, fn) => { (handlers[name] ||= []).push(fn); },
        off() {},
        emit: (name, data) => { emitted.push(name); (handlers[name] || []).forEach(fn => fn(data)); }
    };
    const window = globalThis.window = { gameScenario: scenario, roomPositions: positions, roomDimensions: dims,
        gameState: { globalVariables: {} }, eventDispatcher: dispatcher };
    const manager = window.npcManager = new NPCManager(dispatcher);
    const rooms = {};
    const discoveredRooms = new Set();
    const pending = [];          // loads in progress: { to, isAhead, done(ok) }
    const asked = [];
    const stats = { maxAhead: 0 };
    const timers = [];           // the fake clock's queue
    const setTimeoutFake = (fn) => { timers.push(fn); return timers.length; };
    const clearTimeoutFake = (n) => { timers[n - 1] = null; };
    let api;
    const build = (r) => {
        rooms[r] = { buildComplete: false };
        if (people[r]) manager.registerNPC({ ...people[r], roomId: r });
        api.initOutdoorRoom(r, scenarioRooms[r], positions[r], null);
        rooms[r].buildComplete = true;
    };
    const openOutdoorJoin = (from, j) => new Promise(resolve => {
        const here = window.currentPlayerRoom || scenario.startRoom;
        const load = { to: j.to, isAhead: steps(here, j.to) > 1, away: steps(here, j.to) };
        load.done = (ok) => {
            pending.splice(pending.indexOf(load), 1);
            if (ok && !rooms[j.to]) build(j.to);
            resolve(ok);
        };
        pending.push(load);
        asked.push(`${from}>${j.to}`);
        load.asked = { ...load };
        stats.maxAhead = Math.max(stats.maxAhead, pending.filter(p => p.isAhead).length);
    });
    api = new Function('window', 'TILE_SIZE', 'outdoorRoomsLib', 'rooms', 'discoveredRooms', 'openOutdoorJoin', 'gameRef', 'console',
        'setTimeout', 'clearTimeout',
        `${body}; return { initOutdoorRoom, openOutdoorJoinsFor, checkOutdoorJoinBump };`)(
        window, 32, lib, rooms, discoveredRooms, openOutdoorJoin, null, console, setTimeoutFake, clearTimeoutFake);

    const h = { api, window, rooms, discoveredRooms, asked, emitted, manager, pending, stats, build, timers, distances: [] };
    const targetsOf = () => pending.map(p => p.to);
    h.loading = targetsOf;
    h.land = async (to, ok = true) => {
        const load = pending.find(p => p.to === to);
        assert.ok(load, `${to} is loading (loading: ${targetsOf()})`);
        load.done(ok);
        await settle();
    };
    h.landAll = async () => { while (pending.length) await h.land(pending[0].to); };
    // What createRoom does for the start room, the player not yet placed
    h.start = async (r) => {
        scenario.startRoom = r;
        discoveredRooms.add(r);
        build(r);
        api.openOutdoorJoinsFor(r);
        await settle();
    };
    h.enter = async (r) => {
        window.currentPlayerRoom = r;
        discoveredRooms.add(r);
        dispatcher.emit('room_entered', { roomId: r });
        await settle();
    };
    h.tick = async () => { for (const fn of timers.splice(0)) fn?.(); await settle(); };
    // Every room asked for was one or two steps from the player when it was asked for
    h.assertNoneFurther = () => asked.length && pending.forEach(p => assert.ok(p.asked.away <= 2, `${p.to} asked ${p.asked.away} away`));
    return h;
}

const built = (h) => Object.keys(h.rooms).sort();

test('setting off: only direct neighbours are loaded, at the start and on entry', async () => {
    const h = harness(grid(4), { ahead: false });
    await h.start(id(0, 0));
    await h.landAll();
    assert.deepEqual(h.asked, ['r0_0>r1_0']);
    await h.enter(id(1, 0));
    await h.landAll();
    assert.deepEqual(h.asked, ['r0_0>r1_0', 'r1_0>r2_0']);
});

test('setting on: one step beyond the neighbour and no further; entering carries it on', async () => {
    const h = harness(grid(5));
    await h.start(id(0, 0));
    await h.landAll();
    assert.deepEqual(h.asked, ['r0_0>r1_0', 'r1_0>r2_0']);
    await h.enter(id(1, 0));
    await h.landAll();
    assert.deepEqual(h.asked, ['r0_0>r1_0', 'r1_0>r2_0', 'r2_0>r3_0']);
});

test('a locked outdoor neighbour is never asked for', async () => {
    const map = grid(3, 2);
    map.scenarioRooms[id(1, 1)].locked = true;
    map.scenarioRooms[id(2, 1)].locked = true;
    const h = harness(map);
    await h.start(id(0, 0));
    await h.landAll();
    assert.deepEqual(built(h), ['r0_0', 'r0_1', 'r1_0', 'r2_0']);
});

test('the ahead load emits no room_entered and marks nothing discovered', async () => {
    const h = harness(grid(3));
    await h.start(id(0, 0));
    await h.landAll();
    assert.ok(h.rooms[id(2, 0)], 'the ahead room was built');
    assert.equal(h.emitted.includes('room_entered'), false);
    assert.deepEqual([...h.discoveredRooms], ['r0_0']);
});

test('open 5x5 grid: never more than 3 ahead loads in progress, and every room two steps out loads once', async () => {
    const h = harness(grid(5, 5));
    const centre = id(2, 2);
    await h.start(centre);
    while (h.pending.length) {
        h.assertNoneFurther();
        await h.land(h.pending[0].to);
    }
    assert.equal(lib.LOAD_AHEAD_CAP, 3);
    assert.equal(h.stats.maxAhead, 3);
    const within2 = Object.keys(h.window.gameScenario.rooms).filter(r => steps(centre, r) <= 2).sort();
    assert.deepEqual(built(h), within2);
    assert.equal(h.asked.length, within2.length - 1, `one request per room: ${h.asked}`);
    for (const r of [id(3, 2), id(3, 3), id(2, 3), id(1, 3), id(1, 2), id(2, 2), id(2, 1), id(1, 1)]) {
        await h.enter(r);
        await h.landAll();
        for (const other of Object.keys(h.window.gameScenario.rooms)) {
            if (steps(r, other) <= 2) assert.ok(h.rooms[other], `${other} is built with the player in ${r}`);
        }
    }
    assert.equal(h.stats.maxAhead, 3);
});

test('long strip: every room two steps ahead still loads after ten moves', async () => {
    const h = harness(grid(14, 3));
    await h.start(id(0, 1));
    await h.landAll();
    for (let x = 1; x <= 10; x++) {
        await h.enter(id(x, 1));
        await h.landAll();
        for (const r of [id(x + 2, 1), id(x + 1, 0), id(x + 1, 2)]) {
            assert.ok(h.rooms[r], `move ${x}: ${r}, two steps ahead, is built`);
        }
        assert.equal(h.rooms[id(x + 3, 1)], undefined, `move ${x}: nothing three steps ahead`);
    }
});

test('a waiting ahead load is dropped when the player is no longer two steps from it', async () => {
    const h = harness(grid(9, 5));
    await h.start(id(2, 2));
    // Land the four direct neighbours: their neighbours fill the three slots and the rest wait
    for (const r of [id(1, 2), id(3, 2), id(2, 1), id(2, 3)]) await h.land(r);
    assert.equal(h.pending.length, 3);
    const before = h.asked.length;
    h.window.currentPlayerRoom = id(8, 2);
    await h.landAll();
    assert.equal(h.asked.length, before, `nothing more asked for: ${h.asked.slice(before)}`);
});

test('a bump on a join guard retries the neighbour at once and load-ahead follows', async () => {
    const h = harness(grid(3));
    h.window.gameScenario.startRoom = id(0, 0);
    h.build(id(0, 0));
    h.rooms[id(0, 0)].outdoor.joinGuards = [{
        join: h.rooms[id(0, 0)].outdoor.joins[0],
        box: { body: { enable: true, x: 310, y: 100, width: 8, height: 100 }, destroy() {} }
    }];
    h.window.player = { body: { x: 295, y: 120, width: 10, height: 10 } };
    h.api.checkOutdoorJoinBump();
    await settle();
    await h.landAll();
    assert.deepEqual(h.asked, ['r0_0>r1_0', 'r1_0>r2_0']);
});

test('a neighbour that fails then loads on its retry still leads to load-ahead', async () => {
    const h = harness(grid(4));
    await h.start(id(0, 0));
    await h.land(id(1, 0), false);
    assert.deepEqual(h.loading(), []);
    await h.tick();
    await h.landAll();
    assert.deepEqual(built(h), ['r0_0', 'r1_0', 'r2_0']);
});

// The neighbour was first asked for ahead, and the player moved up to it before it arrived
test('an ahead load still in progress when it becomes a neighbour carries load-ahead on when it lands', async () => {
    const h = harness(grid(5));
    await h.start(id(0, 0));
    await h.land(id(1, 0));
    await h.enter(id(1, 0));
    assert.deepEqual(h.loading(), ['r2_0']);
    await h.land(id(2, 0));
    assert.deepEqual(h.loading(), ['r3_0']);
});

test('a retry that fires after the player has moved on loads nothing three steps away', async () => {
    const h = harness(grid(6, 2));
    await h.start(id(1, 0));
    await h.land(id(2, 0), false);
    await h.landAll();
    h.window.currentPlayerRoom = id(0, 0);
    await h.tick();
    await h.landAll();
    assert.equal(h.rooms[id(3, 0)], undefined, 'r3_0 is three steps from the player');
});

test('a failed ahead load sets no timer, and is asked for again at the next room change', async () => {
    const h = harness(grid(3, 3));
    await h.start(id(1, 1));
    for (const r of [id(0, 1), id(2, 1), id(1, 0), id(1, 2)]) await h.land(r);
    const failed = h.pending[0].to;
    await h.land(failed, false);
    while (h.pending.some(p => p.to !== failed)) await h.land(h.pending.find(p => p.to !== failed).to);
    h.pending.filter(p => p.to === failed).forEach(p => p.done(false));
    await settle();
    assert.equal(h.timers.filter(Boolean).length, 0);
    assert.equal(h.rooms[failed], undefined);
    await h.enter(id(1, 1));
    await h.landAll();
    assert.ok(h.rooms[failed]);
});

test('the start room built while the player is elsewhere loads no further than its neighbours', async () => {
    const h = harness(grid(8));
    h.window.currentPlayerRoom = id(7, 0);
    await h.start(id(0, 0));
    await h.landAll();
    assert.deepEqual(h.asked, ['r0_0>r1_0']);
});

const person = (npcId) => ({
    id: npcId, npcType: 'person', displayName: npcId,
    timedMessages: [{ message: 'Over here.', delay: 60000 }],
    timedConversation: { targetKnot: 'hello', delay: 60000 }
});
const started = (h, npcId) => [
    h.manager.timedMessages.filter(m => m.npcId === npcId).length,
    h.manager.timedConversations.filter(c => c.npcId === npcId).length
];

test('timers: held two steps away, started once when one step away, never twice', async () => {
    const h = harness(grid(4), { people: { r1_0: person('near'), r2_0: person('far') } });
    await h.start(id(0, 0));
    await h.landAll();
    assert.ok(h.manager.getNPC('far'), 'the person two steps away is registered');
    assert.deepEqual(started(h, 'near'), [1, 1]);
    assert.deepEqual(started(h, 'far'), [0, 0]);
    h.manager.onRoomWoken(id(2, 0));   // a preview room woken by the ahead load stays held
    assert.deepEqual(started(h, 'far'), [0, 0]);
    await h.enter(id(1, 0));
    await h.landAll();
    assert.deepEqual(started(h, 'far'), [1, 1]);
    for (const r of [id(2, 0), id(1, 0), id(0, 0), id(1, 0)]) await h.enter(r);
    await h.landAll();
    assert.deepEqual(started(h, 'far'), [1, 1]);
    assert.deepEqual(started(h, 'near'), [1, 1]);
});

test('timers: a room the player reaches while it is still loading ahead starts as it registers', async () => {
    const h = harness(grid(3), { people: { r2_0: person('far') } });
    await h.start(id(0, 0));
    await h.land(id(1, 0));
    await h.enter(id(1, 0));
    await h.landAll();
    assert.deepEqual(started(h, 'far'), [1, 1]);
});

test('timers: opening a door onto a room loaded ahead starts them', async () => {
    const h = harness(grid(3), { people: { r2_0: person('far') } });
    await h.start(id(0, 0));
    await h.landAll();
    h.window.eventDispatcher.emit('door_opened', { roomId: id(0, 0), connectedRoom: id(2, 0) });
    assert.deepEqual(started(h, 'far'), [1, 1]);
});

test('timers: a person opening the door from the player\'s room starts them, once', async () => {
    const h = harness(grid(3), { people: { r2_0: person('far') } });
    await h.start(id(0, 0));
    await h.landAll();
    h.window.currentPlayerRoom = id(0, 0);
    const open = () => h.window.eventDispatcher.emit('door_opened_by_npc',
        { roomId: id(0, 0), connectedRoom: id(2, 0), npcId: 'far' });
    open();
    assert.deepEqual(started(h, 'far'), [1, 1]);
    open();
    assert.deepEqual(started(h, 'far'), [1, 1]);
});

test('timers: a person opening a door away from the player keeps them held', async () => {
    const h = harness(grid(5), { people: { r2_0: person('far') } });
    await h.start(id(0, 0));
    await h.landAll();
    h.window.currentPlayerRoom = id(0, 0);
    h.window.eventDispatcher.emit('door_opened_by_npc', { roomId: id(2, 0), connectedRoom: id(3, 0), npcId: 'far' });
    assert.deepEqual(started(h, 'far'), [0, 0]);
});

test('timers with the setting off: started when the room is built', async () => {
    const h = harness(grid(3), { ahead: false, people: { r1_0: person('near') } });
    await h.start(id(0, 0));
    await h.landAll();
    assert.deepEqual(started(h, 'near'), [1, 1]);
});
