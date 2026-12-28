// A tap or E on an OPEN gate door that lets the player by walks him through it (gate-walk-through.js),
// under guards: 'leave' and 'pass'. An outcome that only opens a shut gate ('exit', 'inert_enter',
// 'granted', a cloned badge) leaves him where he stands. A refused or barred side is never walked. The walk can run late (the far room
// loads, the server answers), so a minigame, a knock-out, a frozen player, a newer move request or a player
// who has left reach of the door all stop it (opus55 R1 review of 731b596a9f: m1, m3, m4; m2 is the no-op
// when the same walk is already under way). doors.js and gate-walk-through.js are loaded by data URL.
// Run with: node test/js/door-gates-walk-guards.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
globalThis.Phaser = { Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } };
console.log = () => {};
globalThis.__hooks = { server: async () => ({ success: true, roomData: { id: 'x' } }), badge: false };
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
await import(dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8')
    .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`)));
const { createGateWalkThrough } = await import(dataUrl(readFileSync(join(js, 'systems/gate-walk-through.js'), 'utf8')));

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', `export const handleUnlock = () => {},
    notifyServerUnlock = (...a) => globalThis.__hooks.server(...a),
    playerHoldsRfidCredentialFor = () => globalThis.__hooks.badge;`);
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const { handleDoorInteraction } = await import(dataUrl(src));

const tick = () => new Promise((r) => setTimeout(r, 5));
const deferred = () => { let go; const p = new Promise((r) => { go = r; }); return { p, go }; };

// Walls: the foyer holds the gate on its south wall (north-south doorway), the porch is the secured room.
// A side gate (east-west) has the same two rooms.
function mk(roomId, connectedRoom, direction, extra = {}) {
    const side = direction === 'east' || direction === 'west';
    // A side doorway's two sprites sit a half tile either side of the boundary at x = 100
    const x = !side ? 100 : (direction === 'east' ? 84 : 116);
    return {
        x, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: x, worldY: 100, isSideDoor: side, open: false, locked: false, ...extra }
    };
}

function world({ side = false, gate = {}, globals = { never_set: false, win: true }, player, room = 'porch', register = true, extra = {} } = {}) {
    const cfg = { openFor: [], openRadius: 64, holdMs: 2500, playerMayPassIf: 'never_set', ...gate };
    window.player = { x: 100, y: side ? 100 : 130, ...(player || {}) };
    window.currentPlayerRoom = room;
    window.lastPlayerRoom = room;
    window.gameState = { globalVariables: { ...globals } };
    window.eventDispatcher = { emit() {} };
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.gameAlert = () => {};
    window.roomPositions = {};
    window.gameScenario = { rooms: {} };
    window.npcManager = { npcs: new Map() };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.DISABLE_LOCKS = false;
    window.game = { scene: { isActive: () => true } };
    window.roomDataCache = new Map();
    window.rooms = { foyer: {}, porch: {} };
    const foyerSide = mk('foyer', 'porch', side ? 'east' : 'south', extra.foyer);
    const porchSide = mk('porch', 'foyer', side ? 'west' : 'north', extra.porch);
    const gates = new DoorGates();
    const join = () => {
        assert.equal(gates.register(foyerSide, cfg), true);
        assert.equal(gates.register(porchSide, null), true);
    };
    if (register) join();
    window.doorGates = gates;
    // The glue, as core/game.js builds it, with the engine's pieces replaced by recorders
    const s = { moves: [], serial: 0, busy: false, walking: false, join, gates, foyerSide, porchSide };
    const glue = createGateWalkThrough({
        player: () => window.player,
        walkThroughTarget: (door, feet) => gates.walkThroughTarget(door, feet),
        moveTo: (x, y) => { s.moves.push([x, y]); s.serial++; },
        feet: (p) => ({ x: p.x, y: p.y }),
        range: 64,
        busy: () => s.busy,
        serial: () => s.serial,
        walkingTo: () => s.walking
    });
    window.gateWalkToken = () => glue.token();
    window.walkThroughOpenedGate = (door, token) => glue.walk(door, token);
    s.glue = glue;
    return s;
}

// ---- the glue on its own (m3): feet, a null player, the move call, a side gate ----------------------

test('glue: walks to the far side of the doorway from the player\'s feet, through movePlayerToPoint', () => {
    const s = world();
    s.gates.exitOpen(s.gates.groupsFor('porch')[0], Date.now());
    assert.equal(s.glue.walk(s.porchSide, s.glue.token()), true);
    assert.equal(s.moves.length, 1);
    const g = s.gates.groupsFor('porch')[0];
    assert.equal(s.moves[0][0], g.cx);
    assert.ok(s.moves[0][1] < g.cy, 'the foyer is north of the porch');
});

test('glue: a null player (or a missing door) is a quiet no-op', () => {
    const s = world();
    s.gates.exitOpen(s.gates.groupsFor('porch')[0], Date.now());
    window.player = null;
    assert.equal(s.glue.walk(s.porchSide, 0), false);
    window.player = { x: 100, y: 130 };
    assert.equal(s.glue.walk(null, 0), false);
    assert.deepEqual(s.moves, []);
});

test('glue: a side gate walks him a tile and a half past the doorway, on its centre row', () => {
    const s = world({ side: true, player: { x: 130, y: 100 } });
    const g = s.gates.groupsFor('porch')[0];
    assert.equal(g.side, true);
    s.gates.exitOpen(g, Date.now());
    assert.equal(s.glue.walk(s.porchSide, s.glue.token()), true);
    assert.equal(s.moves[0][0], g.cx - 48, 'west, into the foyer');
    assert.equal(s.moves[0][1], g.cy);
});

test('a tap on a shut side gate from inside its secured room opens it and he stays', async () => {
    const s = world({ side: true, player: { x: 130, y: 100 } });
    await handleDoorInteraction(s.porchSide);
    await tick();
    assert.equal(s.gates.groupsFor('porch')[0].open, true);
    assert.deepEqual(s.moves, []);
});

test('a tap on an open side gate from inside its secured room walks him through it', async () => {
    const s = world({ side: true, player: { x: 130, y: 100 } });
    s.gates.exitOpen(s.gates.groupsFor('porch')[0], Date.now());
    await handleDoorInteraction(s.porchSide);
    assert.equal(s.moves.length, 1);
    assert.equal(s.moves[0][0], 100 - 48);
});

test('glue: busy, a newer move request, or out of reach each stop the walk', () => {
    const s = world();
    s.gates.exitOpen(s.gates.groupsFor('porch')[0], Date.now());
    const token = s.glue.token();
    s.busy = true;
    assert.equal(s.glue.walk(s.porchSide, token), false, 'a minigame, knock-out or frozen player');
    s.busy = false;
    s.serial++;
    assert.equal(s.glue.walk(s.porchSide, token), false, 'a newer move request since the tap');
    const fresh = s.glue.token();
    window.player.y = 400;
    assert.equal(s.glue.walk(s.porchSide, fresh), false, 'he walked out of reach');
    assert.deepEqual(s.moves, []);
});

test('glue (m2): the same walk already under way is not started a second time', () => {
    const s = world();
    s.gates.exitOpen(s.gates.groupsFor('porch')[0], Date.now());
    s.walking = true;
    assert.equal(s.glue.walk(s.porchSide, s.glue.token()), true);
    assert.deepEqual(s.moves, [], 'no second movePlayerToPoint');
});

test('game.js builds the glue from the engine\'s own pieces', () => {
    const g = readFileSync(join(js, 'core/game.js'), 'utf8');
    const at = g.indexOf('createGateWalkThrough({');
    assert.ok(at > 0, 'game.js builds it');
    const block = g.slice(at, at + 900);
    assert.match(block, /player: \(\) => window\.player/);
    assert.match(block, /feet: \(p\) => playerFeet\(p\)/);
    assert.match(block, /moveTo: \(x, y\) => movePlayerToPoint\(x, y\)/);
    assert.match(block, /range: DOOR_INTERACTION_RANGE/);
    assert.match(block, /busy: \(\) => tapWalkBusy\(\)/);
    assert.match(block, /serial: \(\) => getMoveSerial\(\)/);
    assert.match(block, /walkingTo: \(x, y\) => isWalkingTo\(x, y\)/);
    assert.match(g, /window\.walkThroughOpenedGate = \(door, token\) => gateWalkThrough\.walk\(door, token\)/);
    const p = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(p, /export function getMoveSerial/);
    assert.match(p, /export function isWalkingTo/);
});

// ---- m1: the far room loads first, and the walk is re-checked afterwards ----------------------------

// The porch door's sprite does not know the doorway is a gate until the foyer has loaded and adopted it
// The gate is already open once adopted (an NPC had it open), so the click is a 'leave'
function farRoomWorld({ open = true, ...opts } = {}) {
    const s = world({ ...opts, register: false });
    delete window.rooms.foyer;
    s.loading = deferred();
    window.loadRoom = async (id) => {
        await s.loading.p;
        window.rooms[id] = {};
        s.join();
        if (open) s.gates.open(s.gates.groupsFor('porch')[0], Date.now());
    };
    return s;
}

test('m1: the far room loads first, then a tap that is still current walks him through', async () => {
    const s = farRoomWorld();
    const run = handleDoorInteraction(s.porchSide);
    await tick();
    assert.deepEqual(s.moves, [], 'nothing walks while the room loads');
    s.loading.go();
    await run;
    assert.equal(s.moves.length, 1);
    assert.ok(s.moves[0][1] < s.gates.groupsFor('porch')[0].cy);
});

test('m1: a newer tap while the far room loads cancels the stale walk', async () => {
    const s = farRoomWorld();
    const run = handleDoorInteraction(s.porchSide);
    await tick();
    s.serial++; // he tapped somewhere else
    s.loading.go();
    await run;
    assert.deepEqual(s.moves, []);
});

test('m1: a minigame that opens while the far room loads stops the walk', async () => {
    const s = farRoomWorld();
    const run = handleDoorInteraction(s.porchSide);
    await tick();
    s.busy = true;
    s.loading.go();
    await run;
    assert.deepEqual(s.moves, []);
});

test('m1: he walked out of reach while the far room loaded: no walk', async () => {
    const s = farRoomWorld();
    const run = handleDoorInteraction(s.porchSide);
    await tick();
    window.player.y = 500;
    s.loading.go();
    await run;
    assert.deepEqual(s.moves, []);
});

test('m1: the far room loads first and the gate is shut: the tap opens it and he stays', async () => {
    const s = farRoomWorld({ open: false });
    const run = handleDoorInteraction(s.porchSide);
    await tick();
    s.loading.go();
    await run;
    assert.equal(s.gates.groupsFor('porch')[0].open, true);
    assert.deepEqual(s.moves, []);
});

// ---- m4: the other outcomes: opening a shut gate leaves him, an open one walks him ------------------

test('m4: inert_enter (a gate outside its live window) opens for him and he stays', async () => {
    const s = world({ room: 'foyer', player: { x: 100, y: 70 }, gate: { activeIf: 'globalVars.win' }, globals: { win: false } });
    assert.equal(s.gates.isInert(s.gates.groupsFor('porch')[0]), true);
    await handleDoorInteraction(s.foyerSide);
    await tick();
    assert.equal(s.gates.groupsFor('porch')[0].open, true);
    assert.deepEqual(s.moves, []);
});

test('m4: an inert entry that is refused (room never loads) is not walked', async () => {
    const s = world({ room: 'foyer', player: { x: 100, y: 70 }, gate: { activeIf: 'globalVars.win' }, globals: { win: false } });
    delete window.rooms.porch;
    window.loadRoom = async () => {};
    globalThis.__hooks.server = async () => ({ success: false });
    await handleDoorInteraction(s.foyerSide);
    await tick();
    globalThis.__hooks.server = async () => ({ success: true, roomData: { id: 'x' } });
    assert.deepEqual(s.moves, []);
});

test('m4: a cloned badge (granted) opens the gate and he stays', async () => {
    globalThis.__hooks.badge = true;
    try {
        const s = world({ room: 'foyer', player: { x: 100, y: 70 }, extra: { foyer: { requires: 'badge' }, porch: { requires: 'badge' } } });
        await handleDoorInteraction(s.foyerSide);
        await tick();
        assert.equal(s.gates.groupsFor('porch')[0].open, true);
        assert.deepEqual(s.moves, []);
    } finally { globalThis.__hooks.badge = false; }
});

test('m4: a cloned badge the server refuses is not walked', async () => {
    globalThis.__hooks.badge = true;
    globalThis.__hooks.server = async () => ({ success: false });
    try {
        const s = world({ room: 'foyer', player: { x: 100, y: 70 }, extra: { foyer: { requires: 'badge' }, porch: { requires: 'badge' } } });
        await handleDoorInteraction(s.foyerSide);
        await tick();
        assert.deepEqual(s.moves, []);
    } finally {
        globalThis.__hooks.badge = false;
        globalThis.__hooks.server = async () => ({ success: true, roomData: { id: 'x' } });
    }
});

test('m4: an open gate he may pass (pass, by E or a far tap\'s arrival) walks him through', async () => {
    const s = world({ room: 'foyer', player: { x: 100, y: 70 }, globals: { never_set: true } });
    s.gates.open(s.gates.groupsFor('porch')[0], Date.now());
    await handleDoorInteraction(s.foyerSide);
    assert.equal(s.moves.length, 1);
    assert.ok(s.moves[0][1] > 100);
});

test('m4: an open gate that bars him (outside, may not pass) refuses and never walks him', async () => {
    const s = world({ room: 'foyer', player: { x: 100, y: 70 } });
    s.gates.open(s.gates.groupsFor('porch')[0], Date.now());
    await handleDoorInteraction(s.foyerSide);
    assert.deepEqual(s.moves, []);
});

test('m4: a shut gate seen from outside is refused and never walked', async () => {
    const s = world({ room: 'foyer', player: { x: 100, y: 70 } });
    await handleDoorInteraction(s.foyerSide);
    await tick();
    assert.deepEqual(s.moves, []);
    assert.equal(s.gates.groupsFor('porch')[0].open, false);
});
