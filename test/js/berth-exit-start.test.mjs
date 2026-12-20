// PathfindingManager._berthExitStart (systems/npc-pathfinding.js): a player pressed against a standing
// NPC starts the replan search from the nearest walkable cell outside her berth that the feet can walk
// to without crossing her body or a wall. Run with: node --test test/js/berth-exit-start.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = { rooms: {} };
const pfSrc = readFileSync(join(js, 'systems/npc-pathfinding.js'), 'utf8')
    .replace("'../utils/constants.js'", `'${dataUrl('export const TILE_SIZE = 32, PATHFINDING_STEP = 8;')}'`)
    .replace("'./path-doorways.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'))}'`)
    .replace("'./path-avoid.js'", `'${dataUrl(readFileSync(join(js, 'systems/path-avoid.js'), 'utf8'))}'`);
const { NPCPathfindingManager } = await import(dataUrl(pfSrc));

const STEP = 8;
// She stands 18x10 at (160..178, 160..170): berth cells cx 18-24, cy 19-22
const BODY = { left: 160, right: 178, top: 160, bottom: 170 };

function manager({ wall = null } = {}) {
    const pm = new NPCPathfindingManager({ time: { delayedCall() {} } });
    pm.worldGridBounds = { minX: 0, minY: 0, cols: 40, rows: 40, step: STEP };
    pm.worldGrid = Array.from({ length: 40 }, () => Array(40).fill(0));
    window.rooms = { r: { npcSprites: [{ body: { enable: true, immovable: false, ...BODY } }] } };
    pm.getNpcBodyRects = () => [BODY];
    // A wall is a rect no line may cross; everything else is clear
    pm.hasWorldPhysicsLineOfSight = (x1, y1, x2, y2) => {
        if (!wall) return true;
        for (let s = 0; s <= 40; s++) {
            const x = x1 + (x2 - x1) * s / 40, y = y1 + (y2 - y1) * s / 40;
            if (x >= wall.left && x <= wall.right && y >= wall.top && y <= wall.bottom) return false;
        }
        return true;
    };
    return pm;
}
const cellOf = (x, y) => ({ cx: Math.floor(x / STEP), cy: Math.floor(y / STEP) });
const inBerth = (c) => c.cx >= 18 && c.cx <= 24 && c.cy >= 19 && c.cy <= 22;

for (const [side, x, y] of [['north', 169, 155], ['south', 169, 175], ['east', 183, 165], ['west', 155, 165]]) {
    test(`pressed against her from the ${side}: the exit cell is outside her berth, on a clear line`, () => {
        const pm = manager();
        const s = cellOf(x, y);
        assert.ok(inBerth(s), 'the start is inside the berth');
        const exit = pm._berthExitStart(x, y, s.cx, s.cy);
        assert.ok(exit, 'an exit cell is found');
        assert.equal(inBerth(exit), false);
        // the line to it never touches her body
        const ex = exit.cx * STEP + STEP / 2, ey = exit.cy * STEP + STEP / 2;
        for (let t = 0; t <= 1; t += 0.02) {
            const px = x + (ex - x) * t, py = y + (ey - y) * t;
            assert.ok(!(px >= BODY.left && px <= BODY.right && py >= BODY.top && py <= BODY.bottom), `line clear at t=${t}`);
        }
    });
}

test('a start outside every berth needs no exit cell', () => {
    const pm = manager();
    const s = cellOf(400 - 60, 100);
    assert.equal(pm._berthExitStart(340, 100, s.cx, s.cy), null);
});

test('a wall between the start and the nearest cell rules that cell out', () => {
    // North of her, with a wall slab directly above the feet: the nearest cells are north, behind it
    const open = manager();
    const s = cellOf(169, 155);
    const free = open._berthExitStart(169, 155, s.cx, s.cy);
    const walled = manager({ wall: { left: 150, right: 190, top: 130, bottom: 148 } });
    const exit = walled._berthExitStart(169, 155, s.cx, s.cy);
    assert.ok(exit, 'still finds a cell');
    const ey = exit.cy * STEP + STEP / 2, ex = exit.cx * STEP + STEP / 2;
    assert.ok(!(ex >= 150 && ex <= 190 && ey >= 130 && ey <= 148), 'not inside the wall');
    // the free answer is north of the feet row; the walled one must not cross the slab on the way
    assert.ok(walled.hasWorldPhysicsLineOfSight(169, 155, ex, ey));
    assert.ok(free);
});

test('her body between the start and a cell rules that cell out', () => {
    // Pressed against her north face with every cell within reach west/east/north blocked off: only
    // cells south of her would be left, and the line to them runs through her body.
    const pm = manager();
    const isOpen0 = pm.worldGrid;
    for (let cy = 0; cy < 40; cy++) for (let cx = 0; cx < 40; cx++) {
        // Only the strip of columns under her berth, below its last row, is open
        if (cy < 23 || cx < 18 || cx > 24) isOpen0[cy][cx] = 1;
    }
    const s = cellOf(169, 155);
    // Cells at or below row 23 are all south of her; every line from the north face to them crosses her
    assert.equal(pm._berthExitStart(169, 155, s.cx, s.cy), null);
});

test('the answer for the same feet and start cell is reused within one tick', () => {
    const pm = manager();
    const s = cellOf(169, 155);
    let calls = 0;
    const real = pm.hasWorldPhysicsLineOfSight;
    pm.hasWorldPhysicsLineOfSight = (...a) => { calls++; return real(...a); };
    const first = pm._berthExitStart(169, 155, s.cx, s.cy);
    const after = calls;
    const second = pm._berthExitStart(169, 155, s.cx, s.cy);
    assert.deepEqual(second, first);
    assert.equal(calls, after, 'no second line-of-sight scan');
    // a different feet position is recomputed
    pm._berthExitStart(170, 155, s.cx, s.cy);
    assert.ok(calls > after);
});
