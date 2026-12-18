// Room preload S3b R1 fix tests through core/rooms.js itself (sliced out of the source and run with stubbed
// collaborators, because rooms.js needs Phaser):
//   - updatePlayerRoom into an unpromoted room: held while the handshake runs, currentPlayerRoom unset
//     meanwhile, then room_entered fires exactly once;
//   - loadRoomOnce's early returns after beginBuild (the N6 path) leave nothing dormant or building.
// Run with: node --test test/js/rooms-first-entry-s3b.test.mjs
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createFirstEntry } from '../../public/break_escape/js/systems/room-wake.js';
import { createRoomDormancy } from '../../public/break_escape/js/systems/room-dormancy.js';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
// Put back globalThis.window and .fetch after each test (S3b R3 m3).
const saved = { window: globalThis.window, fetch: globalThis.fetch };
afterEach(() => {
    for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete globalThis[k]; else globalThis[k] = v;
    }
});
const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/core/rooms.js');
const src = readFileSync(file, 'utf8');
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

function slice(from, to) {
    const a = src.indexOf(from);
    const b = src.indexOf(to, a);
    assert.ok(a > 0 && b > a, `could not slice ${from}`);
    return src.slice(a, b);
}

// ---- updatePlayerRoom -------------------------------------------------------

const upr = slice('export function updatePlayerRoom()', '// --- Ambient sound: event-driven zone model').replace('export function', 'function');

function build() {
    const events = [];
    const revealed = [];
    const rooms = {
        hall: { map: { widthInPixels: 320, heightInPixels: 320 }, position: { x: 0, y: 0 } },
        lab: { map: { widthInPixels: 320, heightInPixels: 320 }, position: { x: 320, y: 0 } }
    };
    const player = { body: { x: 100, y: 100, width: 10, height: 10 } };
    globalThis.window = {
        player, rooms, roomDimensions: {}, rooms_: rooms,
        eventDispatcher: { emit: (n, d) => events.push([n, d]) },
        roomPreload: { enabled: () => true, isUnpromoted: (id) => id === 'lab', clearUnpromoted() {}, noteHandshake() {} }
    };
    window.roomDormancy = { isDormant: () => false, wake() {} };
    let answer;
    const sent = [];
    window.firstEntry = createFirstEntry({ win: window, send: (id) => { sent.push(id); return new Promise((r) => { answer = r; }); } });
    window.rooms.lab.unpromoted = true;
    const discoveredRooms = new Set();
    const mod = new Function('rooms', 'TILE_SIZE', 'ownsPoint', 'revealRoom', 'discoveredRooms', 'ensureAmbientListenersRegistered', 'recalculateAmbientVolume',
        `let currentPlayerRoom = null; ${upr}; return { updatePlayerRoom, cur: () => currentPlayerRoom };`)(
        rooms, 32, () => true, (id) => revealed.push(id), discoveredRooms, () => {}, () => {});
    const stand = (roomId) => { player.body.x = roomId === 'hall' ? 100 : 420; player.body.y = 100; };
    return { mod, events, revealed, stand, sent, answer: (v) => answer(v), win: window };
}

const entered = (events) => events.filter(([n]) => n === 'room_entered');

test('updatePlayerRoom into an unpromoted room: held, currentPlayerRoom unset, room_entered once after the answer', async () => {
    const w = build();
    w.stand('hall');
    w.mod.updatePlayerRoom();
    assert.equal(w.mod.cur(), 'hall');
    assert.equal(entered(w.events).length, 1, 'the promoted hall enters at once (fast path, no hold)');
    w.events.length = 0;
    w.revealed.length = 0;

    w.stand('lab');
    for (let i = 0; i < 5; i++) w.mod.updatePlayerRoom();   // five ticks while the server is asked
    await flush();
    assert.equal(w.mod.cur(), 'hall', 'currentPlayerRoom is not set while held');
    assert.equal(window.currentPlayerRoom, 'hall', 'the global still names the room the player came from');
    assert.equal(entered(w.events).length, 0, 'no room_entered yet');
    assert.deepEqual(w.revealed, [], 'no reveal yet');
    assert.deepEqual(w.sent, ['lab'], 'asked exactly once across the ticks');

    w.answer({ success: true });
    await flush();
    window.roomPreload.isUnpromoted = () => false;
    w.mod.updatePlayerRoom();
    w.mod.updatePlayerRoom();
    assert.equal(w.mod.cur(), 'lab');
    assert.equal(entered(w.events).length, 1, 'room_entered fires exactly once');
    assert.equal(entered(w.events)[0][1].roomId, 'lab');
    assert.equal(entered(w.events)[0][1].previousRoom, 'hall');
});

test('updatePlayerRoom with preload off enters at once, with nothing asked', () => {
    const w = build();
    w.win.roomPreload.enabled = () => false;
    w.stand('lab');
    w.mod.updatePlayerRoom();
    assert.equal(w.mod.cur(), 'lab');
    assert.equal(entered(w.events).length, 1);
    assert.deepEqual(w.sent, []);
});

// ---- loadRoomOnce early returns after beginBuild (the N6 path) --------------

const loadBody = slice('async function loadRoomOnce(', 'export function initializeRooms');

function buildLoad({ staleSlot = false, roomAppears = false }) {
    const calls = { abandon: [], create: [], slots: 0 };
    const dormWin = {
        game: { scene: { scenes: [{ cameras: { main: { id: 1 } }, children: { list: [] }, sys: { events: { on() {} } }, physics: { world: { colliders: { getActive: () => [], remove() {} } } } }] } },
        rooms: {}, roomOwnsPoint: () => true, npcManager: { npcs: new Map(), getNPC() {} }, gameScenario: {}, roomPreload: { enabled: () => true }
    };
    const dorm = createRoomDormancy({ win: dormWin });
    const rp = {
        enabled: () => true, forced: () => false, isRefused: () => false, reachGeneration: () => 0, notePayload() {}, noteFetchMs() {},
        isUrgent: () => false, beginPreview() {}, abandonPreview: (id) => calls.abandon.push(id), noteBuildMs() {}, markFailed() {},
        endPreview() {}, copyFlags() {},
        acquireBuildSlot: async () => {
            calls.slots += 1;
            if (calls.slots === 2) {
                if (roomAppears) window.rooms.far = { map: {} };
                return Object.assign(() => {}, { stale: staleSlot });
            }
            return Object.assign(() => {}, { stale: false });
        }
    };
    globalThis.window = {
        roomPositions: { far: { x: 0, y: 0 } }, rooms: {}, breakEscapeConfig: { gameId: 5 },
        roomPreload: rp, roomDormancy: dorm, npcLazyLoader: { prefetchForRoom: async () => {}, prefetchIncomplete: () => false, loadNPCsForRoom: async () => {} }
    };
    dormWin.rooms = window.rooms;
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ room: { type: 'room_office' }, promoted: false }) });
    globalThis.performance = globalThis.performance || { now: () => 0 };
    // A player load in flight makes the slot be handed back and asked for again (the second acquire)
    const inflight = new Map([['other', { load: Promise.resolve(), speculative: false, preview: false }]]);
    const loadRoomOnce = new Function('roomDataCache', 'createRoom', 'revealRoom', 'roomLoadsInFlight', 'roomRefusals', 'isKnownLocked',
        `${loadBody}; return loadRoomOnce;`)(new Map(), (id) => calls.create.push(id), () => {}, inflight, { has: () => false, generation: () => 0, note: () => true }, () => false);
    return { loadRoomOnce, calls, dorm };
}

for (const [name, opts] of [['a stale second slot (the game was reset)', { staleSlot: true }], ['the room appearing while the slot was handed back', { roomAppears: true }]]) {
    test(`N6: ${name} gives the preview up and leaves nothing dormant or building`, async () => {
        const { loadRoomOnce, calls, dorm } = buildLoad(opts);
        await loadRoomOnce('far', { speculative: true, preview: true });
        assert.equal(calls.slots, 2, 'the slot was handed back and asked for again');
        assert.deepEqual(calls.create, [], 'nothing was built');
        assert.deepEqual(calls.abandon, ['far'], 'the preview flags were dropped');
        assert.equal(dorm.isBuilding('far'), false, 'not left building');
        assert.equal(dorm.isDormant('far'), false, 'not left dormant');
    });
}
