// A tap or held cursor on the back wall of the player's own room walks to the foot of that wall
// (systems/back-wall-tap.js). The scene's handler cases are in tap-pick-handler.test.mjs.
// Run with: node test/js/back-wall-tap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wallFootPoint, standingRoom, backWallFoot } from '../../public/break_escape/js/systems/back-wall-tap.js';
import { backWallBands } from '../../public/break_escape/js/systems/object-physics.js';

// npc-pathfinding.js sets a window global as it loads
globalThis.window = {};
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');
delete globalThis.window;

// Two rooms stacked: each 320 x 320, overlapping by the south room's two wall rows (y 256..320).
// The south room's wall leaves columns 4 and 5 (x 128..192) open for a door.
const room = (y, gap = []) => ({
    position: { x: 0, y },
    map: { width: 10, widthInPixels: 320, heightInPixels: 320 },
    wallsLayers: [{ getTileAt: (c, r) => (r < 2 && !gap.includes(c) ? { index: 1 } : null) }]
});
// north listed second: the choice between two rooms must not depend on the order
const ROOMS = { south: room(256, [4, 5]), north: room(0, [4, 5]) };
const feet = (x, y) => ({ x, y, half: 5, isPlayer: true });
const FOOT_Y = 256 + 64 + 5 + 3;

test('a wall tap from inside walks to the foot of the wall, same x', () => {
    for (const y of [258, 280, 319]) {
        assert.deepEqual(backWallFoot({ x: 70, y }, feet(100, 450), ROOMS), { x: 70, y: FOOT_Y });
    }
});

test('outside the strip, and in the door gap, the tap is left alone', () => {
    for (const tap of [{ x: 70, y: 255 }, { x: 70, y: 320 }, { x: 160, y: 280 }, { x: 400, y: 280 }]) {
        assert.equal(backWallFoot(tap, feet(100, 450), ROOMS), null, JSON.stringify(tap));
    }
});

test('a player in the north room tapping his own floor inside the strip is left alone', () => {
    for (const f of [feet(100, 200), feet(100, 290), feet(160, 200)]) {
        assert.equal(backWallFoot({ x: 70, y: 280 }, f, ROOMS), null, JSON.stringify(f));
    }
    // feet on both floors at once (the seam): the northern room wins
    const seam = feet(100, 320 - 5);
    assert.equal(standingRoom(seam, ROOMS), ROOMS.north);
    assert.equal(backWallFoot({ x: 70, y: 280 }, seam, ROOMS), null);
});

test('feet in a door gap of the back wall: a tap on the wall beside the door walks to its foot, not behind it', () => {
    // feet bottom inside the south room's two wall rows, between the door jambs
    for (const f of [feet(160, 251), feet(160, 290), feet(160, 314)]) {
        assert.deepEqual(backWallFoot({ x: 70, y: 280 }, f, ROOMS), { x: 70, y: FOOT_Y }, JSON.stringify(f));
    }
    assert.equal(standingRoom(feet(160, 290), ROOMS), ROOMS.south);
    // outdoor south room (no wall tiles, so no door gap either): the north room still wins
    const yard = { north: ROOMS.north, south: { ...room(256), wallsLayers: [{ getTileAt: () => null }] } };
    assert.equal(standingRoom(feet(160, 290), yard), yard.north);
});

test('a player behind the wall keeps raw taps', () => {
    assert.equal(backWallFoot({ x: 70, y: 280 }, feet(100, 270), ROOMS), null);
    assert.equal(wallFootPoint({ x: 70, y: 280 }, feet(100, 270), backWallBands(ROOMS.south)), null);
});

test('a room with no north neighbour: the wall tap still walks to the foot; no room, no rule', () => {
    const only = { south: ROOMS.south };
    assert.deepEqual(backWallFoot({ x: 70, y: 280 }, feet(100, 450), only), { x: 70, y: FOOT_Y });
    assert.equal(backWallFoot({ x: 70, y: 280 }, feet(100, 270), only), null, 'behind the wall');
    assert.equal(backWallFoot({ x: 70, y: 280 }, feet(900, 900), only), null);
});

test('an open north side with no wall tiles (outdoor) is left alone', () => {
    const yard = { south: { ...room(256), wallsLayers: [{ getTileAt: () => null }] } };
    assert.equal(backWallFoot({ x: 70, y: 280 }, feet(100, 450), yard), null);
});

// ── furniture at the wall's foot: the real reachable-cell search over a small grid ──
// 8px cells, rows 40..79 of the world are y 320..640. Cell rows 36 (y 288..296) is the free row
// between the wall's two collision boxes, joined to both rooms through the door columns.
function pathfinder(blockedRects) {
    const step = 8, cols = 40, rows = 72;
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));
    const block = (x1, y1, x2, y2) => {
        for (let r = y1 / step; r < y2 / step; r++) for (let c = x1 / step; c < x2 / step; c++) grid[r][c] = 1;
    };
    for (const [x1, x2] of [[0, 128], [192, 320]]) { block(x1, 272, x2, 288); block(x1, 304, x2, 328); }
    for (const r of blockedRects) block(...r);
    const pm = Object.create(NPCPathfindingManager.prototype);
    return Object.assign(pm, { worldGrid: grid, worldGridBounds: { minX: 0, minY: 0, cols, rows, step } });
}

test('clear floor at the foot: the exact point is kept', () => {
    assert.deepEqual(backWallFoot({ x: 70, y: 280 }, feet(100, 450), ROOMS, pathfinder([])), { x: 70, y: FOOT_Y });
});

test('wide furniture at the foot: the nearest free spot south of the wall, never one above it', () => {
    const got = backWallFoot({ x: 64, y: 280 }, feet(100, 450), ROOMS, pathfinder([[0, 328, 128, 392]]));
    assert.ok(got.y >= 256 + 64 + 5, `south of the wall: ${JSON.stringify(got)}`);
});

test('a free pocket the player cannot reach is not picked', () => {
    // furniture walls in the floor under the tap on three sides
    const pm = pathfinder([[40, 328, 48, 360], [96, 328, 104, 360], [40, 360, 104, 368]]);
    const got = backWallFoot({ x: 70, y: 280 }, feet(100, 450), ROOMS, pm);
    assert.ok(got.y >= 256 + 64 + 5 && (got.x < 40 || got.x > 104), JSON.stringify(got));
});

// ── hold-to-walk: the real updateHoldWalk cut from player.js ──
const playerSrc = readFileSync(new URL('../../public/break_escape/js/core/player.js', import.meta.url), 'utf8');
const at = playerSrc.indexOf('\nfunction updateHoldWalk(');
const holdSrc = playerSrc.slice(at + 1, playerSrc.indexOf('\n}\n', at) + 2);

function hold(playerCentre, cursor) {
    const window = { rooms: ROOMS, backWallFoot: (tap, f) => backWallFoot(tap, f, ROOMS) };
    const pointer = { isDown: true, ...cursor };
    const player = { body: { center: playerCentre, height: 10 } };
    const run = new Function('window', 'player', 'pointer', `
        let holdWalkActive = true, holdWalkStartTime = -1e9, targetPoint = null, isMoving = false;
        let playerPath = [], playerPathIndex = 0, playerFollowingPath = false, playerFinalGoal = null;
        let playerPathRequestId = 0, moveSerial = 0, lastMoveTarget = null, throughPeople = null, peopleWait = null;
        const HOLD_WALK_DELAY = 200, directWalk = {}, tapPeople = {};
        const gameRef = { input: { activePointer: pointer }, cameras: { main: { scrollX: 0, scrollY: 0, zoom: 1, width: 800, height: 600 } } };
        ${holdSrc}
        return () => { updateHoldWalk(); return targetPoint; };
    `)(window, player, pointer);
    return { run, pointer };
}

test('hold-walk: a press dragged from the floor onto the wall steers to its foot, and back off it follows the cursor', () => {
    const h = hold({ x: 100, y: 450 }, { x: 70, y: 500 });
    assert.deepEqual(h.run(), { x: 70, y: 500 });
    h.pointer.y = 280;
    assert.deepEqual(h.run(), { x: 70, y: FOOT_Y });
    h.pointer.x = 160;
    assert.deepEqual(h.run(), { x: 160, y: 280 }, 'the door gap');
    h.pointer.x = 70; h.pointer.y = 500;
    assert.deepEqual(h.run(), { x: 70, y: 500 });
});

test('hold-walk: from the north room the cursor is left alone', () => {
    assert.deepEqual(hold({ x: 100, y: 200 }, { x: 70, y: 280 }).run(), { x: 70, y: 280 });
});

test('game.js asks before the shut-door tap, and player.js reads the hook the module sets', () => {
    const game = readFileSync(new URL('../../public/break_escape/js/core/game.js', import.meta.url), 'utf8');
    assert.ok(game.indexOf('const wallFoot = window.player') > game.indexOf('if (doorwayThrough) {'));
    assert.ok(game.indexOf('const wallFoot = window.player') < game.indexOf('if (tapThroughShutDoor(worldX, worldY)) return;'));
    assert.match(readFileSync(new URL('../../public/break_escape/js/systems/back-wall-tap.js', import.meta.url), 'utf8'),
        /window\.backWallFoot = backWallFoot/);
});
