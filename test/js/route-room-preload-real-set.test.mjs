// The suspected live failure on test_room_preload (EH1): wren (route office -> corridor) never got a corridor to walk
// into. (A live check on 17 Dec showed he does walk: the "stayed in the office" reading of run 8 came from a scan of
// rooms[*].npcSprites, which keeps listing him under his home room.) What this pins is who asks for the corridor.
// REAL here: the roomPreload planner, the sliced core/rooms.js loadRoom and NPCBehavior's route registration.
// STUBBED: createRoom, revealRoom, roomDormancy, npcLazyLoader and pathfinding; the NPC is an Object.create of
// NPCBehavior with hand-set fields; the room graph is a copy of scenarios/test_room_preload (office, kitchen,
// corridor, annexe_open, locked store, gated vault_gated), not read from the scenario file.
// Every window.loadRoom call is recorded with whether the planner made it, so each test can tell wren's own route
// ask apart from the planner's.
// Run with: node test/js/route-room-preload-real-set.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRefusalMemo, isKnownLocked } from '../../public/break_escape/js/systems/room-load-refusals.js';
import { createRoomPreload } from '../../public/break_escape/js/systems/room-preload.js';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'route-room-real-set-'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
for (const [out, src] of [['combat-config.mjs', 'config/combat-config.js'], ['npc-chase-leash.mjs', 'systems/npc-chase-leash.js'], ['hostile-config.mjs', 'systems/hostile-config.js'], ['fight-styles.mjs', 'systems/fight-styles.js']]) writeFileSync(join(dir, out), readFileSync(join(js, src), 'utf8'));
writeFileSync(join(dir, 'npc-behavior.mjs'), readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'").replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'").replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'").replace("'./fight-styles.js'", "'./fight-styles.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const quiet = { log: console.log, warn: console.warn, error: console.error };
console.log = () => {};
const { default: behaviorModule } = await import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href);
Object.assign(console, quiet);
const { NPCBehavior } = behaviorModule;
const silently = async fn => { console.log = () => {}; console.warn = () => {}; console.error = () => {}; try { return await fn(); } finally { Object.assign(console, quiet); } };

const roomsSrc = readFileSync(join(js, 'core/rooms.js'), 'utf8');
const body = roomsSrc.slice(roomsSrc.indexOf('async function loadRoom(roomId, opts = {})'), roomsSrc.indexOf('export function initializeRooms'));

const GRAPH = {
    office: { connections: { north: 'kitchen', east: 'corridor', south: 'vault_gated' } },
    kitchen: { connections: { south: 'office' } },
    corridor: { connections: { west: 'office', east: 'annexe_open', north: 'store' } },
    annexe_open: { connections: { west: 'corridor' } },
    store: { connections: { south: 'corridor' }, locked: true },
    vault_gated: { connections: { north: 'office' } }
};
const ROUTE = [
    { room: 'office', waypoints: [{ x: 8, y: 6, dwellTime: 8000 }] },
    { room: 'corridor', waypoints: [{ x: 4, y: 5, dwellTime: 600000 }] }
];
const PAYLOAD = { office: 0, kitchen: 2, corridor: 1, annexe_open: 24, vault_gated: 1 };

// The game as it starts: roomPreload on, the office being built (its NPCs register before createRoom), then the planner
function startGame() {
    const fetched = [];
    const calls = [];                  // every window.loadRoom call: { id, opts, viaPlanner }
    const planner = { on: false };
    const win = {
        gameScenario: { roomPreload: true, startRoom: 'office', rooms: JSON.parse(JSON.stringify(GRAPH)) },
        roomPositions: Object.fromEntries(Object.keys(GRAPH).map((id, i) => [id, { x: i * 400, y: 0 }])),
        rooms: {},
        breakEscapeConfig: { gameId: 9, testBridge: true },
        location: { search: '' },
        npcLazyLoader: { prefetchForRoom: async () => {}, loadNPCsForRoom: async () => {} },
        roomDormancy: { beginBuild() {}, endBuild() {}, isBuilding: () => false, abort() {}, wakeOnLoad() {} },
        gameState: { globalVariables: {} },
        npcManager: { npcs: new Map([['wren', { id: 'wren', roomId: 'office' }]]) }
    };
    win.roomPreload = createRoomPreload({ win, pacerOptions: { schedule: (fn) => setTimeout(fn, 1) } });
    globalThis.window = win;
    globalThis.fetch = async (url) => {
        fetched.push(url);
        const id = url.split('/room/')[1].split('?')[0];
        if (id === 'vault_gated' || id === 'store') return { ok: false, status: 403, statusText: 'x' };
        return { ok: true, status: 200, json: async () => ({ room: { type: 'room_office', objects: new Array(PAYLOAD[id] || 0).fill({}), npcs: [] }, preview: true, promoted: false }) };
    };
    const createRoom = (id) => { win.rooms[id] = { id, position: win.roomPositions[id] }; };
    const revealRoom = () => {};
    const realLoadRoom = new Function('roomDataCache', 'createRoom', 'revealRoom', 'roomLoadsInFlight', 'roomRefusals', 'isKnownLocked',
        `${body}; return loadRoom;`)(new Map(), createRoom, revealRoom, new Map(), createRefusalMemo(), isKnownLocked);
    win.loadRoom = (id, opts) => { calls.push({ id, opts, viaPlanner: planner.on }); return realLoadRoom(id, opts); };
    createRoom('office');   // the start room, as loaded
    delete win.rooms.office;
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, { npcId: 'wren', roomId: 'office', homeRoomId: 'office', _routeWait: null, _pendingRouteAction: null, _routeWallRooms: new Set(), currentPath: [], pathIndex: 0,
        sprite: { x: 0, y: 0, body: { center: { x: 0, y: 0 }, setVelocity() {} } }, playAnimation() {}, pathfindingManager: {} });
    const register = () => silently(() => b.parseConfig({ patrol: { enabled: true, multiRoom: true, pauseForPlayer: false, route: ROUTE } }));
    const plan = () => win.roomPreload.previewFrom(['office'], {
        load: (id) => { planner.on = true; try { return win.loadRoom(id, { preview: true }); } finally { planner.on = false; } }
    });
    // wren's own asks for a room: loadRoom calls the planner did not make
    const wrenAsks = (id) => calls.filter(c => c.id === id && !c.viaPlanner);
    const plannerAsks = (id) => calls.filter(c => c.id === id && c.viaPlanner);
    return { win, b, fetched, calls, register, plan, createRoom, wrenAsks, plannerAsks };
}

test('wren alone (no planner has run): registering asks for the corridor as a preview, and it is built dormant', async () => {
    const g = startGame();
    await g.register();            // NPCs register while the office is being built
    await silently(() => new Promise(r => setTimeout(r, 30)));
    assert.deepEqual(g.wrenAsks('corridor').map(c => c.opts), [{ preview: true }], 'wren made one preview ask of his own');
    assert.equal(g.plannerAsks('corridor').length, 0, 'the planner has not run');
    assert.deepEqual(g.fetched.filter(u => u.includes('/room/corridor')).map(u => u.includes('preview=1')), [true]);
    assert.equal(g.win.rooms.corridor?.dormant, true, 'corridor built dormant');
    assert.equal(g.win.roomPreload.isDormant('corridor'), true);
    // The planner then runs from the office: it reaches the corridor already built and does not fetch it again
    g.createRoom('office');
    await silently(() => g.plan());
    await silently(() => new Promise(r => setTimeout(r, 30)));
    assert.equal(g.fetched.filter(u => u.includes('/room/corridor')).length, 1, 'still one corridor request');
});

test('the planner running first builds the corridor itself; wren registering late makes no ask and no second fetch', async () => {
    const g = startGame();
    g.createRoom('office');
    await silently(() => g.plan());
    await silently(() => new Promise(r => setTimeout(r, 30)));
    assert.ok(g.win.rooms.corridor, `the planner built the corridor (fetched ${JSON.stringify(g.fetched)})`);
    assert.ok(g.plannerAsks('corridor').length >= 1, 'the planner asked for it');
    const fetchedBefore = g.fetched.length;
    await g.register();
    await silently(() => new Promise(r => setTimeout(r, 30)));
    assert.equal(g.wrenAsks('corridor').length, 0, 'the room exists, so wren does not ask');
    assert.equal(g.fetched.length, fetchedBefore, 'nothing more is fetched');
});

test('wren registers while the office itself is loading through loadRoom (as in the game): his own ask builds the corridor, the planner adds none', async () => {
    const g = startGame();
    g.win.npcLazyLoader.loadNPCsForRoom = async (id) => { if (id === 'office') await g.register(); };
    await silently(() => g.win.loadRoom('office'));
    // Before the planner runs: only wren has asked, and he has asked once
    assert.equal(g.plannerAsks('corridor').length, 0);
    assert.equal(g.wrenAsks('corridor').length, 1, 'wren asked once, before any planning');
    await silently(() => g.plan());
    await silently(() => new Promise(r => setTimeout(r, 60)));
    assert.equal(g.fetched.filter(u => u.includes('/room/corridor')).length, 1, JSON.stringify(g.fetched));
    assert.ok(g.win.rooms.corridor, `corridor built; rooms: ${Object.keys(g.win.rooms)}`);
    assert.equal(g.win.roomPreload.isDormant('corridor'), true);
});
