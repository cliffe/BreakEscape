// Room preload S3b R1 fix tests: opener edge cases through the real notifyServerUnlock and a real
// createRoomPreload, and openOutdoorJoin's order (handshake, wake by 'join', then the emit) with a
// dormant neighbour, with the skipLoad branch and the preload-off path.
// Run with: node --test test/js/npc-opener-edge-s3b.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = function () { return anything(); };
globalThis.Audio = function () { return anything(); };
globalThis.document = { querySelector: () => null };

const { createRoomPreload } = await import(pathToFileURL(join(js, 'systems/room-preload.js')).href);

const posts = [];
const order = [];
let answer = { success: true, roomData: { id: 'far' } };
globalThis.window = {
    rooms: { far: { map: {} } },
    gameScenario: { roomPreload: true, rooms: { far: {} } },
    breakEscapeConfig: { gameId: 1 },
    eventDispatcher: { emit(n) { order.push(`emit:${n}`); }, on() {} },
    ApiClient: { unlock: async (...a) => { posts.push(a); order.push('unlock'); return answer; } }
};
globalThis.window.APIClient = globalThis.window.ApiClient;
globalThis.window.roomPreload = createRoomPreload({ win: globalThis.window });

const doors = await import(pathToFileURL(join(js, 'systems/doors.js')).href);
const door = () => ({ doorProperties: { roomId: 'near', connectedRoom: 'far', direction: 'north', locked: false, open: false, worldX: 0, worldY: 0 }, active: true, scene: {} });

test('the preload object is really on for these tests', () => {
    assert.equal(window.roomPreload.enabled(), true);
});

test('an NPC with no npcId sends no opener, and the answer is a real unlock', async () => {
    posts.length = 0; answer = { success: true, roomData: { id: 'far' } };
    await doors.openRoomForNpc(door(), undefined, { loadOnly: true });
    assert.equal(posts.length, 1);
    assert.equal(posts[0][4], undefined, 'no opener without an npcId');
});

test('a preview answer to a real opener marks the room unpromoted in the real createRoomPreload', async () => {
    posts.length = 0;
    answer = { success: true, preview: true, promoted: false, roomData: { id: 'far' } };
    const r = await doors.openRoomForNpc(door(), 'guard1', { loadOnly: true });
    assert.equal(r.ok, true);
    assert.deepEqual(posts[0][4], { opener: 'npc', npcId: 'guard1' });
    assert.equal(window.roomPreload.isUnpromoted('far'), true);
    // The player's own handshake then confirms it: the real answer clears the mark
    window.roomPreload.noteHandshake('far', { success: true, roomData: {} });
    assert.equal(window.roomPreload.isUnpromoted('far'), false);
    answer = { success: true, roomData: { id: 'far' } };
});

// ---- openOutdoorJoin -------------------------------------------------------

function joinWorld({ dormant, built = true }) {
    order.length = 0; posts.length = 0;
    answer = { success: true, roomData: { id: 'far' } };
    window.rooms = { far: built ? { map: {}, buildComplete: true } : { map: {} } };
    window.loadRoom = async (id) => { order.push(`load:${id}`); window.rooms[id] = { map: {}, buildComplete: true }; };
    window.roomDormancy = {
        isDormant: (id) => dormant && id === 'far' && order.indexOf('wake') < 0,
        wake: (id, o) => { order.push('wake'); order.push(`by:${o.by}`); }
    };
}

test('openOutdoorJoin with a dormant, built neighbour: handshake, wake by join, then the emit (skipLoad)', async () => {
    joinWorld({ dormant: true, built: true });
    const ok = await doors.openOutdoorJoin('near', { to: 'far', side: 'north' });
    assert.equal(ok, true);
    assert.deepEqual(order, ['unlock', 'wake', 'by:join', 'emit:outdoor_join_opened'], 'in that order, and no loadRoom');
});

test('openOutdoorJoin with a dormant neighbour that is not built: handshake, load, wake, emit', async () => {
    joinWorld({ dormant: true, built: false });
    const ok = await doors.openOutdoorJoin('near', { to: 'far', side: 'north' });
    assert.equal(ok, true);
    assert.deepEqual(order, ['unlock', 'load:far', 'wake', 'by:join', 'emit:outdoor_join_opened']);
});

test('openOutdoorJoin: a refused handshake wakes nothing and emits nothing', async () => {
    joinWorld({ dormant: true, built: true });
    answer = { success: false };
    window.ApiClient.unlock = async (...a) => { posts.push(a); order.push('unlock'); return { success: false }; };
    const ok = await doors.openOutdoorJoin('near', { to: 'far', side: 'north' });
    assert.equal(ok, false);
    assert.deepEqual(order, ['unlock']);
    window.ApiClient.unlock = async (...a) => { posts.push(a); order.push('unlock'); return answer; };
});

test('openOutdoorJoin with an awake, built neighbour sends no handshake and wakes nothing', async () => {
    joinWorld({ dormant: false, built: true });
    const ok = await doors.openOutdoorJoin('near', { to: 'far', side: 'north' });
    assert.equal(ok, true);
    assert.deepEqual(order, ['emit:outdoor_join_opened']);
});
