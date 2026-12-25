// A flat side door opened by the player: the walk through starts in the same tick as processRoomDoors
// (doorWalkOpened), before the delayed rebuild. The grid it plans on must already be clear at the doorway.
// The far room's own copy of the door (same 32 x 32 body as this one) is still there when openDoor copies
// the door tile from a fresh build, so its one-cell side padding used to stay blocked beside the corridor.
// Real doors.js (unlockDoor -> openDoor -> processRoomDoors) and the real NPCPathfindingManager.
// Run with: node test/js/side-door-open-walk-grid.test.mjs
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
stub('./room-ready.js', 'export const waitForRoomReady = () => Promise.resolve({ ready: true, waitedMs: 0 });');
globalThis.window = {};
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, NO_CENTER: 0 }, Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } };
globalThis.EasyStar = { js: class { setGrid() {} setAcceptableTiles() {} enableDiagonals() {} disableCornerCutting() {} } };
await import(dataUrl(src));
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');

const T = 32;
const box = (list, cx, cy, w, h) => {
    const b = { enable: true, immovable: true, left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2 };
    list.push(b);
    return b;
};
const sceneOf = (statics, dyn, bounds) => ({
    time: { delayedCall() {} },   // the 250 ms rebuild never runs: the walk must not need it
    physics: { world: { bounds, staticBodies: { iterate: f => statics.forEach(f) }, bodies: { iterate: f => dyn.forEach(f) } } },
});
const doorSprite = (body, props) => ({
    x: props.worldX, y: props.worldY, active: true, body,
    setActive(v) { this.active = v; },
    destroy() { this.body.enable = false; this.active = false; },   // Phaser takes the body out of the world
    doorProperties: props,
});

// Shared: rooms A (tiles 0..10) and B (tiles 10..20) share the wall column x 320..351; the doorway is at
// (336, 80), as in test_sloped_door, and both rooms' flat door sprites have a 32 x 32 body on that tile.
// Not shared: A's east column is x 288..319 (its sprite at 304), B's west column x 320..351 (its sprite at 336).
function world({ farLoaded, shared = true }) {
    const statics = [], dyn = [];
    const doorX = shared ? 336 : 304, twinX = 336, doorY = 80, H = 8;
    for (let ty = 0; ty < H; ty++) if (ty !== 2) {
        box(statics, twinX, ty * T + T / 2, T, T);                // B's west column (the shared one)
        if (!shared) box(statics, doorX, ty * T + T / 2, T, T);   // A's own east column
    }
    const pm = new NPCPathfindingManager(sceneOf(statics, dyn, { x: -200, y: -200, width: 1200, height: 800 }));
    pm.roomBounds.set('A', { x: 2, y: 2, width: 6, height: 6, mapWidth: 11, mapHeight: H, worldX: 0, worldY: 0 });
    const aBody = box(dyn, doorX, doorY, T, T);
    const aSprite = doorSprite(aBody, { roomId: 'A', connectedRoom: 'B', direction: 'east', worldX: doorX, worldY: doorY, isSideDoor: true, shared, locked: false });
    const addB = () => {
        pm.roomBounds.set('B', { x: 2, y: 2, width: 6, height: 6, mapWidth: 11, mapHeight: H, worldX: 320, worldY: 0 });
        const bBody = box(dyn, twinX, doorY, T, T);
        window.rooms.B = { doorSprites: [doorSprite(bBody, { roomId: 'B', connectedRoom: 'A', direction: 'west', worldX: twinX, worldY: doorY, isSideDoor: true, shared })] };
        pm.rebuildWorldGrid();   // a room build rebuilds the grid with its bodies in
    };
    window.game = { scene: { isActive: () => true } };
    window.rooms = { A: { doorSprites: [aSprite] } };
    window.roomPositions = {};
    window.gameScenario = { rooms: { A: {}, B: {} } };
    window.eventDispatcher = { emit() {} };
    window.doorGates = null;
    window.pathfindingManager = pm;
    window.loadRoom = async () => addB();
    pm.rebuildWorldGrid();
    if (farLoaded) addB();
    return { pm, aSprite };
}

// The doorway rows (y 72..87) from x 280 to 391: the live grid against a fresh build, as doorWalkOpened sees them.
function doorwayDiff(pm) {
    const { minX, minY, step } = pm.worldGridBounds;
    const fresh = pm.buildWorldGrid({ skipSeated: true }).grid;
    const out = [];
    for (let y = 72; y < 88; y += step) for (let x = 280; x < 392; x += step) {
        const cx = (x - minX) / step, cy = (y - minY) / step;
        if (pm.worldGrid[cy][cx] !== fresh[cy][cx]) out.push(`(${x},${y}) live ${pm.worldGrid[cy][cx]} fresh ${fresh[cy][cx]}`);
        if (fresh[cy][cx] !== 0) out.push(`(${x},${y}) fresh build blocked`);
    }
    return out;
}

for (const shared of [true, false]) for (const farLoaded of [true, false]) {
    test(`flat ${shared ? 'shared' : 'not shared'} side door, far room ${farLoaded ? 'already loaded' : 'not loaded yet'}: the doorway is clear when the walk starts`, async () => {
        const { pm, aSprite } = world({ farLoaded, shared });
        let seen = null;
        window.doorWalkOpened = () => { seen = doorwayDiff(pm); return true; };
        window.unlockDoor(aSprite);
        for (let i = 0; i < 20 && seen === null; i++) await new Promise(r => setTimeout(r, 5));
        assert.notEqual(seen, null, 'doorWalkOpened ran');
        assert.equal(window.rooms.B.doorSprites.length, 0, "the far room's copy of the door is gone");
        assert.deepEqual(seen, [], 'live grid == fresh build across the doorway, all free');
    });
}
