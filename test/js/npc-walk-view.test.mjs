// NPC walk-in/out (docs/agents/NPC_WALK_IN_OUT_PLAN.md section 3): the in-view rule and the
// spawn search, pure helpers in systems/npc-walk.js. Its only import is constants.js, so it
// is imported straight from the repo.
import test from 'node:test';
import assert from 'node:assert/strict';

const {
    rectInView, npcRectAt, bfsOutOfView, nearestWalkableInRoom, mouthIsPocket, viewGap, doorsOfRoom, doorUsable, inRoomBounds, roomAt, placeBody
} = await import('../../public/break_escape/js/systems/npc-walk.js');

const view = { x: 0, y: 0, width: 300, height: 320 };

test('in view: the sprite rectangle (feet up the frame height) against the view grown by one tile', () => {
    assert.equal(rectInView(npcRectAt(150, 150), view), true, 'centre of the view');
    // 32 px wide: x 340 gives a rect from 324, inside the 332 margin edge
    assert.equal(rectInView(npcRectAt(340, 150), view), true, 'inside the margin');
    assert.equal(rectInView(npcRectAt(350, 150), view), false, 'past the margin');
    // Feet below the view, but the head (64 px up) still overlaps the margin
    assert.equal(rectInView(npcRectAt(150, 400), view), true, 'head shows above the bottom edge');
    assert.equal(rectInView(npcRectAt(150, 420), view), false, 'all of it below');
    assert.equal(rectInView(npcRectAt(150, 150), view, 0), true);
    assert.equal(rectInView(npcRectAt(320, 150), view, 0), false, 'no margin: just off the right edge');
});

test('in view: no camera means out of view', () => {
    assert.equal(rectInView(npcRectAt(150, 150), null), false);
});

test('room bounds helpers', () => {
    const b = { worldX: 320, worldY: 0, mapWidth: 10, mapHeight: 10 };
    assert.equal(inRoomBounds(b, 400, 100), true);
    assert.equal(inRoomBounds(b, 300, 100), false);
    const rb = new Map([['hall', { worldX: 0, worldY: 0, mapWidth: 10, mapHeight: 10 }], ['dock', b]]);
    assert.equal(roomAt(rb, 100, 100), 'hall');
    assert.equal(roomAt(rb, 500, 100), 'dock');
    assert.equal(roomAt(rb, 900, 100), null);
});

function grid(cols, rows, blocked = () => false) {
    return Array.from({ length: rows }, (_, cy) => Array.from({ length: cols }, (_, cx) => (blocked(cx, cy) ? 1 : 0)));
}
const gridBounds = { minX: 0, minY: 0, cols: 80, rows: 40, step: 8 };
const dock = { worldX: 320, worldY: 0, mapWidth: 10, mapHeight: 10 };
const outOf = (v) => (x, y) => !rectInView(npcRectAt(x, y), v);

test('spawn search: the nearest out-of-view walkable cell in the far room', () => {
    const cell = bfsOutOfView({ grid: grid(80, 40), gridBounds, start: { x: 320, y: 160 }, roomBounds: dock, isOutOfView: outOf(view) });
    assert.ok(cell, 'a cell is found');
    assert.ok(inRoomBounds(dock, cell.x, cell.y), 'inside the far room');
    assert.ok(!rectInView(npcRectAt(cell.x, cell.y), view), 'out of view');
    assert.equal(cell.x, 348, 'the first column clear of the view margin');
    assert.equal(cell.y, 164, 'level with the door');
});

test('spawn search: walls are not crossed, and cells must connect to the door', () => {
    // A wall at x 344-367 the full height of the dock: the only cells beyond it are not connected
    const g = grid(80, 40, (cx) => cx >= 43 && cx <= 45);
    const cell = bfsOutOfView({ grid: g, gridBounds, start: { x: 320, y: 160 }, roomBounds: dock, isOutOfView: outOf(view) });
    assert.equal(cell, null, 'no connected out-of-view cell');
});

test('spawn search: whole far room in view gives null; no camera gives the door cell itself', () => {
    const wide = { x: 0, y: 0, width: 700, height: 400 };
    assert.equal(bfsOutOfView({ grid: grid(80, 40), gridBounds, start: { x: 320, y: 160 }, roomBounds: dock, isOutOfView: outOf(wide) }), null);
    const cell = bfsOutOfView({ grid: grid(80, 40), gridBounds, start: { x: 324, y: 160 }, roomBounds: dock, isOutOfView: outOf(null) });
    assert.deepEqual(cell, { x: 324, y: 164 });
});

test('"offscreen": seeded inside the own room, no room limit beyond it', () => {
    const hall = { worldX: 0, worldY: 0, mapWidth: 20, mapHeight: 10 };
    const v = { x: 0, y: 0, width: 200, height: 320 };
    const cell = bfsOutOfView({ grid: grid(80, 40), gridBounds, start: { x: 100, y: 160 }, roomBounds: hall, isOutOfView: outOf(v) });
    assert.ok(cell && cell.x > 232 && inRoomBounds(hall, cell.x, cell.y));
});

function door(roomId, connectedRoom, extra = {}) {
    return { doorProperties: { roomId, connectedRoom, worldX: 320, worldY: 160, locked: false, ...extra } };
}

test('doors of a room: own doors and far-side doors, one per far room', () => {
    const rooms = {
        hall: { doorSprites: [door('hall', 'dock'), door('hall', 'office')] },
        dock: { doorSprites: [door('dock', 'hall')] },
        yard: { doorSprites: [door('yard', 'hall')] }
    };
    const ds = doorsOfRoom(rooms, 'hall');
    assert.deepEqual(ds.map(d => d.far).sort(), ['dock', 'office', 'yard']);
});

test('door usable: locked plain door no, gate only when openFor names the NPC', () => {
    const plain = { sprite: door('hall', 'dock'), props: door('hall', 'dock').doorProperties };
    assert.equal(doorUsable(plain, 'guard', null), true);
    const locked = door('hall', 'dock', { locked: true });
    assert.equal(doorUsable({ sprite: locked, props: locked.doorProperties }, 'guard', null), false);
    const g = door('hall', 'dock', { locked: true, gateKey: 'k1' });
    const gates = {
        isGate: (s) => s === g,
        groups: new Map([['k1', { cfg: { openFor: ['guard'] } }]])
    };
    assert.equal(doorUsable({ sprite: g, props: g.doorProperties }, 'guard', gates), true);
    assert.equal(doorUsable({ sprite: g, props: g.doorProperties }, 'visitor', gates), false);
});

test('placeBody puts the body centre (feet) on the point', () => {
    const sprite = { x: 0, y: 0 };
    sprite.body = {
        enable: false, center: { x: 0, y: 16 },
        reset(x, y) { sprite.x = x; sprite.y = y; this.center = { x, y: y + 16 }; }
    };
    placeBody(sprite, 200, 300);
    assert.equal(sprite.body.enable, true);
    assert.deepEqual(sprite.body.center, { x: 200, y: 300 });
    assert.equal(sprite.y, 284);
});

test('viewGap: px clear of the grown view, 0 or less in view', () => {
    // 32 px wide rect at x 350: left edge 334, the grown view ends at 332
    assert.equal(viewGap(npcRectAt(350, 150), view), 2);
    assert.ok(viewGap(npcRectAt(150, 150), view) <= 0);
    assert.equal(viewGap(npcRectAt(450, 150), view), 102);
    assert.equal(viewGap(npcRectAt(150, 150), null), Infinity);
});

test('bfsOutOfView with a depth preference: the nearest cell that clear, else the deepest out of view', () => {
    const gb = { minX: 0, minY: 0, cols: 80, rows: 40, step: 8 };
    const g = grid(80, 40);
    const isOutOfView = (x, y) => !rectInView(npcRectAt(x, y), view);
    const depthOf = (x, y) => viewGap(npcRectAt(x, y), view);
    const edge = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 300, y: 160 }, isOutOfView });
    const deep = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 300, y: 160 }, isOutOfView, depthOf, preferDepth: 64 });
    assert.ok(depthOf(edge.x, edge.y) < 16, 'without a preference: on the view edge');
    assert.ok(depthOf(deep.x, deep.y) >= 64, 'with one: at least 64 px clear');
    assert.ok(depthOf(deep.x, deep.y) < 72, 'and no further than it needs');
    // A room only 40 px past the view: no cell 64 px clear, so the deepest one (never null)
    const room = { worldX: 0, worldY: 0, mapWidth: 12, mapHeight: 10 };   // to x 384
    const capped = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 300, y: 160 }, roomBounds: room, isOutOfView, depthOf, preferDepth: 64 });
    assert.ok(capped, 'still a cell');
    assert.ok(capped.x >= 370, `the deepest cell in the room (${capped.x})`);
});

// ── body placement and body-fit spawns (live case f, 2026-11-25) ─────────────

/**
 * A Phaser 3.60 body as the game builds it for an NPC: 80x80 sprite, origin 0.5, body 20x10 at
 * offset (30, 66). reset() puts the body at the sprite's top-left, ignoring the offset, until
 * updateFromGameObject() (the next physics step) adds it. The feet (body centre) rest at
 * sprite + (0, 31) once synced.
 */
function phaserSprite(x, y) {
    const sprite = { x, y, originX: 0.5, originY: 0.5, width: 80, height: 80 };
    const pt = () => ({ x: 0, y: 0, copy(o) { this.x = o.x; this.y = o.y; } });
    const body = sprite.body = {
        enable: false, width: 20, height: 10, offset: { x: 30, y: 66 }, position: pt(), prev: pt(), prevFrame: pt(), center: pt(),
        updateCenter() { this.center.x = this.position.x + this.width / 2; this.center.y = this.position.y + this.height / 2; },
        reset(nx, ny) { sprite.x = nx; sprite.y = ny; this.position.x = nx - 40; this.position.y = ny - 40; this.updateCenter(); },
        updateFromGameObject() { this.position.x = sprite.x - 40 + this.offset.x; this.position.y = sprite.y - 40 + this.offset.y; this.updateCenter(); }
    };
    body.updateFromGameObject();
    return sprite;
}

test('placeBody on a Phaser-style body: the feet stay where asked after the next physics sync', () => {
    const sprite = phaserSprite(352, -63);
    placeBody(sprite, 116, 260);
    assert.deepEqual({ x: sprite.body.center.x, y: sprite.body.center.y }, { x: 116, y: 260 }, 'at once');
    sprite.body.updateFromGameObject();   // the next frame re-adds the offset
    assert.deepEqual({ x: sprite.body.center.x, y: sprite.body.center.y }, { x: 116, y: 260 }, 'and after the sync (the old code ended at 146, 326)');
    assert.equal(sprite.body.enable, true);
});

test('placeBody: repeated placements land exactly, from any start', () => {
    for (const [sx, sy, x, y] of [[0, 0, 40, 40], [500, 500, 116, 164], [-90, 12, 300, 290]]) {
        const sprite = phaserSprite(sx, sy);
        placeBody(sprite, x, y);
        sprite.body.updateFromGameObject();
        assert.equal(Math.round(sprite.body.center.x), x);
        assert.equal(Math.round(sprite.body.center.y), y);
    }
});

test('bfsOutOfView clear: only accepts a cell whose neighbours are walkable (the body fits)', () => {
    const gb = { minX: 0, minY: 0, cols: 80, rows: 40, step: 8 };
    const g = grid(80, 40);
    // A wall row at y cells 30..31
    for (let cx = 0; cx < 80; cx++) { g[30][cx] = 1; g[31][cx] = 1; }
    const isOutOfView = (x, y) => !rectInView(npcRectAt(x, y), view);
    const plain = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 300, y: 160 }, isOutOfView });
    assert.ok(plain, 'the plain search finds the edge cell');
    // Every cell round an accepted one is walkable
    const open = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 300, y: 160 }, isOutOfView, clear: 1 });
    const cx = Math.floor(open.x / 8), cy = Math.floor(open.y / 8);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) assert.equal(g[cy + dy][cx + dx], 0, `neighbour ${dx},${dy} walkable`);
});

test('bfsOutOfView clear: skips a cell hard against a wall that the plain search takes', () => {
    const gb = { minX: 0, minY: 0, cols: 80, rows: 40, step: 8 };
    const g = grid(80, 40);
    // Wall rows from y 232 down (cells 29+), the view's out-of-view area is below y 320+... use a
    // start inside a strip whose nearest out-of-view cells are the row above the wall.
    for (let cy = 29; cy < 40; cy++) for (let cx = 0; cx < 80; cx++) g[cy][cx] = 1;
    const out = (x, y) => y > 200;
    const plain = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 100, y: 160 }, isOutOfView: out });
    const clear = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 100, y: 160 }, isOutOfView: out, clear: 1 });
    assert.ok(plain && clear);
    const row = (p) => Math.floor(p.y / 8);
    assert.ok(row(clear) <= 27, `clear stays one cell off the wall (row ${row(clear)})`);
    assert.ok(row(plain) <= 28);
});

test('bfsOutOfView skip: refuses the cells it names and takes the next', () => {
    const gb = { minX: 0, minY: 0, cols: 80, rows: 40, step: 8 };
    const g = grid(80, 40);
    const isOutOfView = (x, y) => !rectInView(npcRectAt(x, y), view);
    const a = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 300, y: 160 }, isOutOfView });
    const b = bfsOutOfView({ grid: g, gridBounds: gb, start: { x: 300, y: 160 }, isOutOfView, skip: (x, y) => Math.hypot(x - a.x, y - a.y) < 48 });
    assert.ok(b);
    assert.ok(Math.hypot(b.x - a.x, b.y - a.y) >= 48);
});

test('spawn search: avoidWalls skips the wall bands (north two rows, one tile elsewhere)', async () => {
    const { inRoomFloor } = await import('../../public/break_escape/js/systems/npc-walk.js');
    const room = { worldX: 320, worldY: 0, mapWidth: 10, mapHeight: 10 };
    assert.equal(inRoomFloor(room, 596, 20), false, 'north band');
    assert.equal(inRoomFloor(room, 596, 60), false, 'still the second north row');
    assert.equal(inRoomFloor(room, 596, 68), true, 'first floor row');
    assert.equal(inRoomFloor(room, 330, 100), false, 'west band');
    assert.equal(inRoomFloor(room, 630, 100), false, 'east band');
    assert.equal(inRoomFloor(room, 500, 310), false, 'south band');
    // Door side search seeded at the dock's west edge, whole room walkable: without the option the
    // first accepted cell is a band cell, with it the cell is on the floor
    const g = grid(80, 40);
    const view2 = { x: 0, y: 0, width: 300, height: 320 };
    const start = { x: 322, y: 20 };
    const plain = bfsOutOfView({ grid: g, gridBounds, start, roomBounds: room, isOutOfView: outOf(view2) });
    assert.ok(plain && !inRoomFloor(room, plain.x, plain.y), 'control: the plain search picks a band cell');
    const cell = bfsOutOfView({ grid: g, gridBounds, start, roomBounds: room, isOutOfView: outOf(view2), avoidWalls: true });
    assert.ok(cell && inRoomFloor(room, cell.x, cell.y), 'floor cell');
    const clear = bfsOutOfView({ grid: g, gridBounds, start, roomBounds: room, isOutOfView: outOf(view2), avoidWalls: true, clear: 1 });
    assert.ok(clear && inRoomFloor(room, clear.x, clear.y));
    const none = bfsOutOfView({ grid: grid(80, 40, (cx, cy) => cy >= 8), gridBounds, start, roomBounds: room, isOutOfView: outOf(view2), avoidWalls: true });
    assert.equal(none, null, 'a room whose only reachable cells are band cells gives none (the caller fades in)');
});

test('spawn pocket: a shut door blocks its lane, the snapped mouth lands in the wall seam, and the far-side start escapes it', () => {
    // ca12_visitor_tailgater: rooms meet at x 320. Walls x 280-303 and 336-359 leave a walkable 32 px seam
    // (x 304-335) between them; the door lane (y 72-103) is blocked across both walls while the door is shut.
    const g = grid(80, 40, (cx, cy) => {
        const x = cx * 8;
        const wall = (x >= 280 && x < 304) || (x >= 336 && x < 360);
        const lane = cy >= 9 && cy <= 12 && x >= 280 && x < 360;
        return wall || lane;
    });
    const view1 = { x: 0, y: 0, width: 300, height: 320 };
    const seamMouth = { x: 308, y: 108 };   // what findNearestWalkableWorldCell gives for the door point
    assert.equal(bfsOutOfView({ grid: g, gridBounds, start: seamMouth, roomBounds: dock, isOutOfView: outOf(view1), avoidWalls: true }), null,
        'a search from inside the seam finds no spawn (the old behaviour: doorway fade into the pocket)');
    const far = nearestWalkableInRoom({ grid: g, gridBounds, x: 304, y: 80, roomBounds: dock });
    assert.ok(far, 'a far-side start exists');
    assert.ok(far.x >= 360, `on the lobby floor, past the wall band (got ${far.x})`);
    const cell = bfsOutOfView({ grid: g, gridBounds, start: far, roomBounds: dock, isOutOfView: outOf(view1), avoidWalls: true });
    assert.ok(cell, 'the search from the far side finds a spawn');
    assert.ok(cell.x >= 360, 'spawn is on the floor, not in the seam');
});

test('nearestWalkableInRoom: nothing within the radius or no room is null', () => {
    const blocked = grid(80, 40, () => true);
    assert.equal(nearestWalkableInRoom({ grid: blocked, gridBounds, x: 340, y: 100, roomBounds: dock }), null);
    assert.equal(nearestWalkableInRoom({ grid: grid(80, 40), gridBounds, x: 340, y: 100, roomBounds: null }), null);
    assert.equal(nearestWalkableInRoom({ grid: grid(80, 40), gridBounds, x: 100, y: 100, roomBounds: dock }), null, 'dock floor is out of the radius');
});

const hallB = { worldX: 0, worldY: 0, mapWidth: 10, mapHeight: 10 };
const seamGrid = () => grid(80, 40, (cx, cy) => {
    const x = cx * 8;
    return (x >= 280 && x < 304) || (x >= 336 && x < 360) || (cy >= 9 && cy <= 12 && x >= 280 && x < 360);
});

test('mouthIsPocket: the seam behind a shut door is a pocket, an open door joins it to the floor, a plain door mouth is not', () => {
    assert.equal(mouthIsPocket({ grid: seamGrid(), gridBounds, start: { x: 308, y: 108 }, floors: [hallB, dock] }), true, 'seam cell');
    // open door: the lane is clear, so the seam reaches the hall floor
    const open = grid(80, 40, (cx, cy) => { const x = cx * 8; return ((x >= 280 && x < 304) || (x >= 336 && x < 360)) && !(cy >= 9 && cy <= 12); });
    assert.equal(mouthIsPocket({ grid: open, gridBounds, start: { x: 308, y: 108 }, floors: [hallB, dock] }), false, 'open lane');
    assert.equal(mouthIsPocket({ grid: grid(80, 40), gridBounds, start: { x: 320, y: 160 }, floors: [hallB, dock] }), false, 'open ground');
    assert.equal(mouthIsPocket({ grid: null, gridBounds, start: { x: 1, y: 1 }, floors: [dock] }), false, 'no grid is not a pocket');
});

test('island: an open door whose far side is walled off by furniture is not a pocket, so no far-side island spawn is taken', () => {
    // door open (lane clear into the hall), but a desk line walls the dock side of the seam
    const g = grid(80, 40, (cx, cy) => {
        const x = cx * 8;
        return ((x >= 280 && x < 304) || (x >= 336 && x < 360)) && !(cy >= 9 && cy <= 12) || (x >= 336 && x < 372 && cy >= 9 && cy <= 12);
    });
    assert.equal(mouthIsPocket({ grid: g, gridBounds, start: { x: 308, y: 108 }, floors: [hallB, dock] }), false, 'the mouth reaches the hall floor');
});

test('mouthIsPocket: a seam that leaks into the void is still a pocket (the search is bounded by the two rooms, not a cell count)', () => {
    // 400 x 400 cells of open void round the rooms; hall and dock walls and a blocked ring (cy 39-41) keep the rooms shut,
    // except the seam column x 304-335, which runs out through the ring into the void.
    const gb = { minX: 0, minY: 0, cols: 400, rows: 400, step: 8 };
    const g = grid(400, 400, (cx, cy) => {
        const x = cx * 8, seam = x >= 304 && x < 336;
        if (cy < 40 && ((x >= 280 && x < 304) || (x >= 336 && x < 360) || x >= 608)) return true;   // the wall bands and the dock's east wall
        return cy >= 39 && cy <= 41 && x < 640 && !seam;                                // the ring under the rooms
    });
    for (let cy = 9; cy <= 12; cy++) for (let cx = 35; cx < 45; cx++) g[cy][cx] = 1;     // the shut lane across the seam
    assert.equal(mouthIsPocket({ grid: g, gridBounds: gb, start: { x: 308, y: 108 }, floors: [hallB, dock] }), true,
        'bounded by the rooms: the leak is a pocket (a cell cap would call 100k void cells open)');
});

test('mouthIsPocket: a north or south seam, shut lane versus open lane', () => {
    // hall above (y 0-319), lobby below (worldY 320, floor from y 384). Seam rows y 320-351 between the bands.
    const lobby = { worldX: 0, worldY: 320, mapWidth: 10, mapHeight: 10 };
    const gb = { minX: 0, minY: 0, cols: 40, rows: 80, step: 8 };
    const mk = (shut) => grid(40, 80, (cx, cy) => {
        const band = (cy >= 36 && cy <= 39) || (cy >= 44 && cy <= 47);
        const lane = cx >= 18 && cx <= 21 && cy >= 36 && cy <= 47;
        return lane ? shut : band;
    });
    assert.equal(mouthIsPocket({ grid: mk(true), gridBounds: gb, start: { x: 200, y: 324 }, floors: [hallB, lobby] }), true, 'shut lane: pocket');
    assert.equal(mouthIsPocket({ grid: mk(false), gridBounds: gb, start: { x: 200, y: 324 }, floors: [hallB, lobby] }), false, 'open lane reaches the hall floor');
});

test('south door: the far floor sits further than 4 tiles from the door point, and is still found', () => {
    // hall above, lobby below (worldY 320). Door at y 288; lobby floor starts at y 384, its first four rows blocked by props
    const lobby = { worldX: 0, worldY: 320, mapWidth: 10, mapHeight: 10 };
    const gb = { minX: 0, minY: 0, cols: 40, rows: 80, step: 8 };
    // rows 48-55 are y 384-447 (floor); block the first four rows (y 384-415) so the nearest floor cell is 130+ px away
    const g2 = grid(40, 80, (cx, cy) => cy >= 48 && cy < 52);
    const c = nearestWalkableInRoom({ grid: g2, gridBounds: gb, x: 160, y: 288, roomBounds: lobby });
    assert.ok(c && c.y >= 416 && c.y <= 288 + 5 * 32, `found on the lobby floor (got ${JSON.stringify(c)})`);
});
