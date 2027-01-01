// A knocked-out body hidden under furniture moves to clear floor; one in the open does not move.
// Run with: node test/js/ko-body-not-under-furniture.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { koCoveredShare, koUncoveredSpot, koLyingShape, uncoverFallenBody, koFeet } from '../../public/break_escape/js/systems/npc-hostile.js';

import { standsAsideForBody } from '../../public/break_escape/js/systems/tap-pick.js';

for (const k of ['log', 'warn']) console[k] = () => {};

const desk = { x: 60, y: 60, w: 96, h: 64, depth: 124.5 };
const cellsIn = (x0, y0, x1, y1) => {
    const out = [];
    for (let y = y0 + 4; y < y1; y += 8) for (let x = x0 + 4; x < x1; x += 8) out.push({ x, y });
    return out;
};
const cells = cellsIn(0, 0, 260, 260);
const seen = (spot, covers = [desk]) => koCoveredShare(spot, spot.y + 8, covers) <= 0.05;
const under = { x: 108, y: 90 };

test('desk in the open: the body goes in front of it, fully seen', () => {
    assert.equal(koCoveredShare(under, 98, [desk]), 1);
    const spot = koUncoveredSpot(under, 8, [desk], cells);
    assert.ok(seen(spot));
    assert.ok(spot.y + 8 >= desk.depth, JSON.stringify(spot));
    assert.ok(spot.x > 60 && spot.x < 156, JSON.stringify(spot));
    assert.ok(Math.hypot(spot.x - under.x, spot.y - under.y) <= 96);
});

test('desk against the back wall: in front, although behind is nearer', () => {
    const spot = koUncoveredSpot({ x: 108, y: 70 }, 8, [desk], cellsIn(0, 40, 260, 260));
    assert.ok(seen(spot));
    assert.ok(spot.y + 8 >= desk.depth, JSON.stringify(spot));
});

test('desk in a corner with no floor in front: beside it, not behind', () => {
    const corner = { x: 0, y: 40, w: 96, h: 64, depth: 104.5 };
    const floor = cellsIn(0, 0, 260, 96);
    const spot = koUncoveredSpot({ x: 48, y: 70 }, 8, [corner], floor);
    assert.ok(seen(spot, [corner]));
    assert.ok(spot.x >= 96 + 20, JSON.stringify(spot));
});

test('no fully clear cell: the most visible one; none better: it stays', () => {
    const partly = { x: 108, y: 124 };
    assert.equal(koUncoveredSpot(under, 8, [desk], [{ x: 108, y: 96 }, partly]), partly);
    assert.equal(koUncoveredSpot(under, 8, [desk], [{ x: 108, y: 92 }]), null);
    assert.equal(koUncoveredSpot(under, 8, [desk], [{ x: 108, y: 240 }]), null); // past 96 px
});

test('a spot that lies over nothing usable goes first; if all do, the nearest as before', () => {
    const nearest = koUncoveredSpot(under, 8, [desk], cells);
    const item = { x: nearest.x - 8, y: nearest.y + 4, w: 16, h: 16, depth: 1 };
    const spot = koUncoveredSpot(under, 8, [desk], cells, undefined, [item]);
    assert.ok(seen(spot) && spot !== nearest, JSON.stringify([nearest, spot]));
    const floor = { x: -100, y: -100, w: 500, h: 500, depth: 1 };
    assert.equal(koUncoveredSpot(under, 8, [desk], cells, undefined, [floor]), nearest);
    // drawn above the body, it is not covered by it
    assert.equal(koUncoveredSpot(under, 8, [desk], cells, undefined, [{ ...item, depth: 999 }]), nearest);
});

test('a knock-out keeps off a floor item, and reads each pixel once', () => {
    globalThis.window = world();
    const first = npcSprite(148, 110, 150.5);
    uncoverFallenBody(first, { id: 'g', roomId: 'lab' });
    const taken = koFeet(first);
    const reads = [];
    const item = { x: taken.x, y: taken.y + 12, width: 16, height: 16, depth: 1, interactable: true,
        frame: {}, texture: { key: 'item' } };
    const lab = world();
    lab.rooms.lab.objects.item = item;
    const seenReads = new Set();
    let repeats = 0;
    lab.opaqueAt = (o, x, y, alphaAt) => alphaAt(Math.floor(x - o.x + 8), Math.floor(y - o.y + 8), o.texture?.key || 'desk') > 0;
    lab.rooms.lab.objects.desk.texture = { key: 'desk' };
    globalThis.window = lab;
    const sprite = npcSprite(148, 110, 150.5);
    const base = sprite.scene.textures.getPixelAlpha;
    sprite.scene.textures.getPixelAlpha = (x, y, key, frame) => {
        if (key === 't') return base(x, y, key, frame);
        const at = `${key}|${x}|${y}`;
        if (seenReads.has(at)) repeats++;
        seenReads.add(at);
        reads.push(at);
        return 255;
    };
    assert.equal(uncoverFallenBody(sprite, { id: 'g', roomId: 'lab' }), true);
    const f = koFeet(sprite);
    const box = { x: item.x - 8, y: item.y - 8, w: 16, h: 16, depth: 999 };
    assert.equal(koCoveredShare(f, 0, [box], koLyingShape(sprite, 'g', f)), 0, JSON.stringify([f, taken]));
    assert.ok(reads.length > 0);
    assert.equal(repeats, 0);
    delete globalThis.window;
});

test('a body in the open or in front of the desk stays put', () => {
    for (const feet of [{ x: 220, y: 200 }, { x: 108, y: 130 }]) {
        assert.equal(koUncoveredSpot(feet, 8, [desk], cells), null, JSON.stringify(feet));
    }
});

test('a cover hides only where its own pixels are', () => {
    assert.equal(koUncoveredSpot(under, 8, [{ ...desk, hit: () => false }], cells), null);
});

test('the move happens before the fall position is read', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/npc-hostile.js', import.meta.url), 'utf8');
    assert.match(src, /uncoverFallenBody\(sprite, npc\); \}[^\n]*\n\s*const \{ x: koFx/);
});

test('uncoverFallenBody moves a sprite in a room, and leaves one in the open', () => {
    const grid = Array.from({ length: 40 }, () => Array(40).fill(0));
    globalThis.window = {
        rooms: { lab: { position: { x: 0, y: 0 }, map: { width: 10, height: 10, widthInPixels: 320, heightInPixels: 320 },
            objects: { desk: { x: 100, y: 120, width: 96, height: 64, originX: 0, originY: 0, depth: 184.5 } } } },
        pathfindingManager: { worldGrid: grid, worldGridBounds: { minX: 0, minY: 0, cols: 40, rows: 40, step: 8 } },
        player: { x: 40, y: 280 }
    };
    const make = (x, y) => ({
        x, y, depth: y + 8.5, displayOriginX: 40, displayOriginY: 40,
        body: { offset: { x: 30, y: 59 }, width: 20, height: 10, reset() {} },
        setPosition(nx, ny) { this.x = nx; this.y = ny; },
        setDepth(d) { this.depth = d; }
    });
    const hidden = make(148, 126); // feet (148, 150), under the desk
    assert.equal(uncoverFallenBody(hidden, { roomId: 'lab' }), true);
    const feet = koFeet(hidden);
    assert.equal(koCoveredShare(feet, hidden.depth, [{ x: 100, y: 120, w: 96, h: 64, depth: 184.5 }]), 0);

    const open = make(250, 220);
    assert.equal(uncoverFallenBody(open, { roomId: 'lab' }), false);
    assert.deepEqual([open.x, open.y, open.depth], [250, 220, 228.5]);
    delete globalThis.window;
});

// An 80 px NPC: feet 31 px below the sprite; the lying picture is rows 36 to 52, lowered 40 px
const world = (over = {}) => ({
    rooms: { lab: { position: { x: 0, y: 0 }, map: { width: 10, height: 10, widthInPixels: 320, heightInPixels: 320 },
        objects: { desk: { x: 100, y: 120, width: 96, height: 64, originX: 0, originY: 0, depth: 184.5 } }, ...over } },
    pathfindingManager: { worldGrid: Array.from({ length: 40 }, () => Array(40).fill(0)),
        worldGridBounds: { minX: 0, minY: 0, cols: 40, rows: 40, step: 8 } },
    player: { x: 40, y: 280 }
});
const npcSprite = (x, y, depth) => ({
    x, y, depth, displayHeight: 80, displayOriginX: 40, displayOriginY: 40, originX: 0.5, originY: 0.5,
    frame: { name: 'idle_south' }, anims: {},
    scene: {
        anims: { get: () => ({ frames: [{ textureKey: 't', textureFrame: 'lying', frame: { realWidth: 80, realHeight: 80 } }] }) },
        textures: { getPixelAlpha: (fx, fy, key) => (key === 't' && fy >= 36 && fy < 52 && fx >= 8 && fx < 72 ? 255 : 0) }
    },
    body: { offset: { x: 30, y: 66 }, width: 20, height: 10, reset() {} },
    setPosition(nx, ny) { this.x = nx; this.y = ny; },
    setDepth(d) { this.depth = d; }
});

for (const [order, depth] of [['seat let go first (still at the chair depth)', 200], ['seat let go at the knock-out', 150.5]]) {
    test(`judged on where it lies, whatever its old depth: ${order}`, () => {
        globalThis.window = world();
        const sprite = npcSprite(148, 110, depth);
        assert.equal(uncoverFallenBody(sprite, { id: 'g', roomId: 'lab' }), true);
        assert.equal(sprite.depth, sprite.y + 40.5);
        const shape = koLyingShape(sprite, 'g', koFeet(sprite));
        const deskBox = { x: 100, y: 120, w: 96, h: 64, depth: 184.5 };
        assert.ok(koCoveredShare(koFeet(sprite), sprite.depth - 6, [deskBox], shape) <= 0.05);
        delete globalThis.window;
    });
}

test('the lying picture counts, not the feet: legs under a desk below them move the body', () => {
    // Feet above the desk and clear of it; the lowered picture reaches down into it
    globalThis.window = world();
    const sprite = npcSprite(148, 75, 115.5);
    assert.equal(uncoverFallenBody(sprite, { id: 'g', roomId: 'lab' }), true);
    delete globalThis.window;
});

test('the new spot is clear of doorways and other people', () => {
    globalThis.window = world();
    const first = npcSprite(148, 110, 150.5);
    uncoverFallenBody(first, { id: 'g', roomId: 'lab' });
    const taken = koFeet(first);
    for (const over of [{ doorSprites: [{ x: taken.x, y: taken.y }] }, { npcSprites: [{ ...npcSprite(taken.x, taken.y - 31, 0), visible: true }] }]) {
        globalThis.window = world(over);
        const sprite = npcSprite(148, 110, 150.5);
        assert.equal(uncoverFallenBody(sprite, { id: 'g', roomId: 'lab' }), true);
        const f = koFeet(sprite);
        assert.ok(Math.hypot(f.x - taken.x, f.y - taken.y) >= 32, JSON.stringify([f, taken]));
    }
    delete globalThis.window;
});

test('a tap on a body keeps out a neighbour who is only near it', () => {
    const marek = { npcId: 'marek' };
    assert.equal(standsAsideForBody(marek, true, () => false), true);
    assert.equal(standsAsideForBody(marek, true, () => true), false);
    assert.equal(standsAsideForBody(marek, false, () => false), false);
    const game = readFileSync(new URL('../../public/break_escape/js/core/game.js', import.meta.url), 'utf8');
    assert.match(game, /if \(standsAsideForBody\(sprite, bodyOnPixels, npcOnFigure\)\) return;/);
    assert.equal(game.match(/bodyOnPixels: bodyTapped\(/g).length, 2);
});
