// A door opened while its far room is still loading stays solid until the room is built; if the load
// fails the door stays shut and solid, the walk through is cancelled, the player is told, and the next
// press tries again. A far room already loaded opens exactly as before (body off in the same call).
// Real doors.js (unlockDoor -> openDoor -> processRoomDoors) and the real NPCPathfindingManager.
// Run with: node test/js/door-void.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
stub('./unlock-system.js', 'export const handleUnlock = () => {}, notifyServerUnlock = async () => ({ success: true }), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
// The test settles each wait by hand: slow loads stay pending until it says so
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => globalThis.__roomWait(get, p);');
globalThis.window = {};
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, NO_CENTER: 0 }, Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } };
globalThis.EasyStar = { js: class { setGrid() {} setAcceptableTiles() {} enableDiagonals() {} disableCornerCutting() {} } };
const doors = await import(dataUrl(src));
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');
const { doorBlocksSight } = await import('../../public/break_escape/js/systems/npc-sight-occlusion.js');

const T = 32;
const flush = () => new Promise(r => setImmediate(r));
const box = (list, cx, cy, w, h) => {
    const b = { enable: true, immovable: true, left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2 };
    list.push(b);
    return b;
};
const doorSprite = (body, props) => ({
    x: props.worldX, y: props.worldY, active: true, body, destroyed: false,
    setActive(v) { this.active = v; },
    destroy() { this.body.enable = false; this.active = false; this.destroyed = true; },
    doorProperties: props,
});

// Room A with a door into B: east (side door) or north (top door). B is built by loadRoom, or not at all.
function world({ direction = 'east', farLoaded = false } = {}) {
    const statics = [], dyn = [];
    const side = direction === 'east';
    const doorX = side ? 304 : 160, doorY = side ? 80 : 16;
    const pm = new NPCPathfindingManager({
        time: { delayedCall() {} },
        physics: { world: { bounds: { x: -400, y: -400, width: 1400, height: 1000 }, staticBodies: { iterate: f => statics.forEach(f) }, bodies: { iterate: f => dyn.forEach(f) } } },
    });
    pm.roomBounds.set('A', { x: 1, y: 1, width: 8, height: 8, mapWidth: 10, mapHeight: 10, worldX: 0, worldY: 0 });
    const body = box(dyn, doorX, doorY, T, T);
    const sprite = doorSprite(body, { roomId: 'A', connectedRoom: 'B', direction, worldX: doorX, worldY: doorY, isSideDoor: side, locked: false });
    const calls = { load: 0, cancel: 0, opened: 0, opening: 0, alerts: [], waits: [] };
    const addB = () => {
        window.rooms.B = { doorSprites: [] };
        pm.roomBounds.set('B', side
            ? { x: 1, y: 1, width: 8, height: 8, mapWidth: 10, mapHeight: 10, worldX: 320, worldY: 0 }
            : { x: 1, y: 1, width: 8, height: 8, mapWidth: 10, mapHeight: 10, worldX: 0, worldY: -320 });
    };
    window.game = { scene: { isActive: () => true }, cache: { tilemap: { exists: () => true } } };
    window.rooms = { A: { doorSprites: [sprite] } };
    window.roomPositions = {};
    window.gameScenario = { rooms: { A: {}, B: {} } };
    window.eventDispatcher = { emit() {} };
    window.doorGates = null;
    window.pathfindingManager = pm;
    window.RoomMaps = null;
    window.gameAlert = (msg) => calls.alerts.push(msg);
    window.doorWalkOpening = () => calls.opening++;
    window.doorWalkOpened = () => calls.opened++;
    window.doorWalkCancel = () => calls.cancel++;
    window.loadRoom = async () => { calls.load++; };
    globalThis.__roomWait = () => new Promise(res => calls.waits.push((ready) => { if (ready) addB(); res({ ready, waitedMs: 1 }); }));
    pm.rebuildWorldGrid();
    if (farLoaded) addB();
    return { pm, sprite, body, calls, settle: async (ready) => { calls.waits.shift()(ready); await flush(); await flush(); } };
}

for (const direction of ['east', 'north']) {
    test(`${direction} door, slow load: the door stays solid until the far room is built, then opens`, async () => {
        const { sprite, body, calls, settle } = world({ direction });
        window.unlockDoor(sprite);
        await flush();
        assert.equal(calls.load, 1);
        assert.equal(body.enable, true, 'still solid while the far room loads');
        assert.equal(sprite.destroyed, false);
        assert.equal(sprite.doorProperties.open, undefined);
        await settle(true);
        assert.equal(sprite.destroyed, true);
        assert.equal(body.enable, false);
        assert.equal(sprite.doorProperties.open, true);
        assert.equal(sprite.doorProperties.opening, false);
        assert.equal(calls.opened, 1, 'the walk through goes on');
    });

    test(`${direction} door, failed load: shut, solid, walk cancelled, player told; the next press tries again`, async () => {
        const { pm, sprite, body, calls, settle } = world({ direction });
        let cleared = 0;
        window.ApiClient = { clearRoomRefusal: () => cleared++ };
        window.unlockDoor(sprite);
        await flush();
        await settle(false);
        assert.equal(body.enable, true);
        assert.equal(sprite.active, true);
        assert.equal(sprite.destroyed, false);
        assert.notEqual(sprite.doorProperties.open, true);
        assert.equal(sprite.doorProperties.opening, false);
        assert.equal(sprite.doorProperties.locked, false, 'the unlock is kept');
        assert.equal(calls.cancel, 1);
        assert.deepEqual(calls.alerts, ["The door won't open just now. Try again."]);
        assert.ok(pm.openDoorways.every(d => d.shut), 'no doorway left open in the grid');
        assert.equal(pm.openSideDoorCorridors.length, 0);
        assert.ok(cleared >= 2, 'a remembered refusal is cleared so the retry asks the server');
        // Retry: the same press path
        window.unlockDoor(sprite);
        await flush();
        assert.equal(calls.load, 2);
        await settle(true);
        assert.equal(sprite.doorProperties.open, true);
        assert.equal(sprite.destroyed, true);
        delete window.ApiClient;
    });

    test(`${direction} door, far room already loaded: body off and open in the same call, as before`, () => {
        const { sprite, body, calls } = world({ direction, farLoaded: true });
        window.unlockDoor(sprite);
        assert.equal(calls.load, 0);
        assert.equal(body.enable, false);
        assert.equal(sprite.doorProperties.open, true);
        assert.equal(calls.opened, 1);
        assert.equal(calls.alerts.length, 0);
    });
}

test('a second press while the room loads starts no second load', async () => {
    const { sprite, calls, settle } = world();
    window.unlockDoor(sprite);
    await flush();
    window.unlockDoor(sprite);
    await flush();
    assert.equal(calls.load, 1);
    assert.equal(calls.waits.length, 1);
    await settle(true);
    assert.equal(sprite.doorProperties.open, true);
});

test('a slow open shows "Opening…" after about 0.6 s; a quick one shows nothing', async () => {
    const { sprite, calls, settle } = world();
    window.unlockDoor(sprite);
    await new Promise(r => setTimeout(r, doors.DOOR_OPENING_NOTICE_MS + 60));
    assert.deepEqual(calls.alerts, ['Opening…']);
    await settle(true);
    const quick = world();
    window.unlockDoor(quick.sprite);
    await flush();
    await quick.settle(true);
    await new Promise(r => setTimeout(r, doors.DOOR_OPENING_NOTICE_MS + 60));
    assert.deepEqual(quick.calls.alerts, []);
});

test('an NPC still opens a door into a loaded room at once, and never into one that is loading', async () => {
    const loaded = world({ farLoaded: true });
    assert.equal(doors.openDoorForNpc(loaded.sprite, 'npc1'), true);
    assert.equal(loaded.sprite.doorProperties.open, true);
    const slow = world();
    window.unlockDoor(slow.sprite);
    await flush();
    assert.equal(doors.openDoorForNpc(slow.sprite, 'npc1'), false, 'its walk loads the room first, as before');
    await slow.settle(true);
    assert.equal(slow.sprite.doorProperties.open, true);
});

test('line of sight: a door opening (body still on while the room loads) does not block sight, as before', () => {
    const body = { enable: true };
    assert.equal(doorBlocksSight({ active: true, body, doorProperties: { open: false } }), true, 'a shut door blocks');
    assert.equal(doorBlocksSight({ active: true, body, doorProperties: { open: false, opening: true } }), false);
    assert.equal(doorBlocksSight({ active: true, body: { enable: false }, doorProperties: { open: false } }), false);
});

test('after a failed load the unlocked shut door is listed walkable again, as when it was made', async () => {
    const { pm, sprite, settle } = world();
    const listed = [];
    const mark = pm.markDoorWalkable.bind(pm);
    pm.markDoorWalkable = (...a) => { listed.push(a); return mark(...a); };
    window.unlockDoor(sprite);
    await flush();
    listed.length = 0;
    await settle(false);
    assert.deepEqual(listed, [['A', 304, 80, 'east', true]]);
});

test('a second press while the room loads shows "Opening…" once', async () => {
    const { sprite, calls, settle } = world();
    window.unlockDoor(sprite);
    window.unlockDoor(sprite);
    window.unlockDoor(sprite);
    assert.deepEqual(calls.alerts, ['Opening…']);
    await settle(true);
});

test('a load that fails before 0.6 s leaves no "Opening…" timer behind', async () => {
    const { sprite, calls, settle } = world();
    window.unlockDoor(sprite);
    await flush();
    await settle(false);
    await new Promise(r => setTimeout(r, doors.DOOR_OPENING_NOTICE_MS + 60));
    assert.equal(calls.alerts.includes('Opening…'), false);
});

test('a stalled load ends at the timeout; a room arriving later opens at once on the next press', async () => {
    const { waitForRoomReady } = await import('../../public/break_escape/js/systems/room-ready.js');
    let room = null;
    const out = await waitForRoomReady(() => room, new Promise(() => {}), { timeoutMs: 20 });
    assert.deepEqual([out.ready, out.timedOut], [false, true]);
    const { sprite, calls, settle } = world();
    window.unlockDoor(sprite);
    await flush();
    await settle(false);                       // the timed-out wait
    assert.equal(sprite.destroyed, false);
    window.rooms.B = { doorSprites: [] };      // the slow load arrives after all
    window.unlockDoor(sprite);
    assert.equal(sprite.doorProperties.open, true);
    assert.equal(calls.load, 1);
});

test('E on an unlocked door whose room is slow shows "Opening…" after 0.6 s, again on a second press', async () => {
    const { sprite, calls } = world();
    window.player = { x: sprite.x, y: sprite.y };
    let done;
    window.loadRoom = () => new Promise(r => { done = r; });
    globalThis.__roomWait = async (get, p) => { await p; return { ready: true, timedOut: false, waitedMs: 1 }; };
    const first = window.handleDoorInteraction(sprite);
    await new Promise(r => setTimeout(r, doors.DOOR_OPENING_NOTICE_MS + 60));
    assert.deepEqual(calls.alerts, ['Opening…']);
    sprite.doorProperties.openingNoticeAt = 0;   // the first notice has left the screen
    await window.handleDoorInteraction(sprite);
    assert.deepEqual(calls.alerts, ['Opening…', 'Opening…']);
    done();
    await first;
});

test('a stalled load from E ends: door shut, failure message, no second load started', async () => {
    const { sprite, calls } = world();
    window.player = { x: sprite.x, y: sprite.y };
    window.loadRoom = () => new Promise(() => {});
    globalThis.__roomWait = async () => ({ ready: false, timedOut: true, waitedMs: 30000 });
    await window.handleDoorInteraction(sprite);
    assert.equal(sprite.destroyed, false);
    assert.equal(sprite._preLoadInFlight, false);
    assert.deepEqual(calls.alerts, ["The door won't open just now. Try again."]);
});

// The real unlock-system.js: what a door says when the server's answer is not a refusal
test('an unlock that fails without a refusal says "try again"; a real refusal keeps its words', async () => {
    let us = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
    us = us.replace(/^import\s+(?:\{([^}]*)\}|\*\s+as\s+(\w+)|(\w+))\s+from\s+'[^']+';?/gm, (m, names, star, def) => {
        const list = (names || star || def).split(',').map(n => n.trim().split(/\s+as\s+/).pop()).filter(Boolean);
        return list.map(n => `const ${n} = (...a) => globalThis.__usStub(${JSON.stringify(n)}, a);`).join('\n');
    });
    const real = await import(dataUrl(us));
    globalThis.__usStub = (name) => (name === 'unlockWithRouteRoomRetry' ? Promise.reject(globalThis.__fail) : undefined);
    window.ApiClient = {};
    window.breakEscapeConfig = { gameId: 1 };
    const door = { doorProperties: { connectedRoom: 'B' } };
    const say = async (status, body) => {
        const alerts = [];
        window.gameAlert = (msg, type, title) => alerts.push([msg, title]);
        globalThis.__fail = Object.assign(new Error('x'), { status, body });
        const response = await real.notifyServerUnlock(door, 'door', 'unlocked');
        real.handleUnlock(door, 'door', { handshake: { response } });
        return alerts;
    };
    const tryAgain = [["The door won't open just now. Try again.", 'Door']];
    assert.deepEqual(await say(undefined), tryAgain, 'connection lost');
    assert.deepEqual(await say(500, { error: 'Unknown error' }), tryAgain);
    assert.deepEqual(await say(408, {}), tryAgain);
    assert.deepEqual(await say(403, { error: 'Unknown error' }), tryAgain, 'a 403 with no reply to read');
    assert.deepEqual(await say(403, { error: 'Not authorized' }), [['Access denied', 'Error']]);
    assert.deepEqual(await say(422, { success: false, reason: 'not_reachable' }), [['Access denied', 'Error']]);
    delete window.ApiClient;
});
