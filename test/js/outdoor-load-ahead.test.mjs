// Outdoor load-ahead (scenario outdoorLoadAhead): the real join functions of core/rooms.js, sliced out
// of the source and run with stubbed collaborators (rooms.js needs Phaser). openOutdoorJoin is a stub
// that "builds" the neighbour; the chain, guards and cap are the real code.
// Run with: node test/js/outdoor-load-ahead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as lib from '../../public/break_escape/js/systems/outdoor-rooms.js';

const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/core/rooms.js');
const src = readFileSync(file, 'utf8');
const start = src.indexOf('// ===== Outdoor rooms');
const end = src.indexOf('export function createRoom(');
assert.ok(start > 0 && end > start, 'outdoor section found in core/rooms.js');
const body = src.slice(start, end);

const OPEN = (...sides) => ({ outdoor: { openSides: sides } });

// A row running east from a, plus a locked room l north of b:  a - b - c - d
const scenarioRooms = () => ({
    a: { connections: { east: 'b' }, ...OPEN('east') },
    b: { connections: { west: 'a', east: 'c', north: 'l' }, ...OPEN('west', 'east', 'north') },
    c: { connections: { west: 'b', east: 'd' }, ...OPEN('west', 'east') },
    d: { connections: { west: 'c' }, ...OPEN('west') },
    l: { connections: { south: 'b' }, locked: true, ...OPEN('south') }
});

function harness({ ahead = true } = {}) {
    const scenario = { rooms: scenarioRooms(), outdoorLoadAhead: ahead };
    const positions = { a: { x: 0, y: 0 }, b: { x: 320, y: 0 }, c: { x: 640, y: 0 }, d: { x: 960, y: 0 }, l: { x: 320, y: -256 } };
    const dims = Object.fromEntries(Object.keys(positions).map(id => [id, { widthPx: 320, heightPx: 320, stackingHeightPx: 256 }]));
    const handlers = {};
    const emitted = [];
    const window = {
        gameScenario: scenario,
        roomPositions: positions,
        roomDimensions: dims,
        eventDispatcher: {
            on: (name, fn) => { handlers[name] = fn; },
            emit: (name) => emitted.push(name)
        }
    };
    const rooms = {};
    const discoveredRooms = new Set(['a']);
    const asked = [];
    let init;
    const build = (id) => {
        rooms[id] = { buildComplete: false };
        init(id, scenario.rooms[id]);
        rooms[id].buildComplete = true;
    };
    const openOutdoorJoin = async (from, j) => {
        asked.push(`${from}>${j.to}`);
        build(j.to);
        return true;
    };
    const api = new Function('window', 'TILE_SIZE', 'outdoorRoomsLib', 'rooms', 'discoveredRooms', 'openOutdoorJoin', 'gameRef', 'console',
        `${body}; return { initOutdoorRoom, openOutdoorJoinsFor, checkOutdoorJoinBump };`)(
        window, 32, lib, rooms, discoveredRooms, openOutdoorJoin, null, { log() {}, warn() {}, error() {} });
    init = (id, data) => api.initOutdoorRoom(id, data, positions[id], null);
    return { api, window, rooms, discoveredRooms, asked, emitted, handlers, build };
}

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };

// What createRoom does for the start room
async function enterStart(h) {
    h.build('a');
    h.api.openOutdoorJoinsFor('a', { ahead: lib.loadAheadOn(h.window.gameScenario) ? 1 : 0 });
    await settle();
}

test('setting off: only the direct neighbour is loaded', async () => {
    const h = harness({ ahead: false });
    await enterStart(h);
    assert.deepEqual(h.asked, ['a>b']);
});

test('setting off: entering a room loads only its direct neighbours', async () => {
    const h = harness({ ahead: false });
    await enterStart(h);
    h.handlers.room_entered({ roomId: 'b' });
    await settle();
    assert.deepEqual(h.asked, ['a>b', 'b>c']);
});

test('setting on: the neighbour opens its joins once and the chain stops there', async () => {
    const h = harness();
    await enterStart(h);
    assert.deepEqual(h.asked, ['a>b', 'b>c']);
    assert.equal(h.rooms.d, undefined);
});

test('setting on: entering a room whose neighbour is already built carries the chain on', async () => {
    const h = harness();
    await enterStart(h);
    h.handlers.room_entered({ roomId: 'b' });
    await settle();
    assert.deepEqual(h.asked, ['a>b', 'b>c', 'c>d']);
});

test('a locked outdoor neighbour is never asked for', async () => {
    const h = harness();
    await enterStart(h);
    h.handlers.room_entered({ roomId: 'b' });
    await settle();
    assert.equal(h.asked.some(k => k.endsWith('>l')), false);
    assert.equal(h.rooms.l, undefined);
});

test('cap reached: no ahead load', async () => {
    const h = harness();
    for (let i = 0; i < lib.LOAD_AHEAD_CAP; i++) h.rooms[`far${i}`] = { buildComplete: true, outdoor: { joins: [], joinGuards: [] } };
    await enterStart(h);
    assert.deepEqual(h.asked, ['a>b']);
});

test('the ahead load emits no room_entered and marks nothing discovered', async () => {
    const h = harness();
    await enterStart(h);
    assert.ok(h.rooms.c, 'the ahead room was built');
    assert.equal(h.emitted.includes('room_entered'), false);
    assert.deepEqual([...h.discoveredRooms], ['a']);
});

test('a bump on a join guard starts no ahead chain', async () => {
    const h = harness();
    h.build('a');
    h.rooms.a.outdoor.joinGuards = [{
        join: h.rooms.a.outdoor.joins[0],
        box: { body: { enable: true, x: 310, y: 100, width: 8, height: 100 }, destroy() {} }
    }];
    h.window.player = { body: { x: 295, y: 120, width: 10, height: 10 } };
    h.api.checkOutdoorJoinBump();
    await settle();
    assert.deepEqual(h.asked, ['a>b']);
});
