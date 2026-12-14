// Side-door wall cut (collision.js sideDoorCutAt): the cut goes on the door the engine placed
// in the room on the far side, whatever that room's width. Pure; the real doors.js and
// collision.js are loaded in node with a stub Phaser global.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = globalThis.Phaser || mk();
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const { sideDoorCutAt } = await import(join(js, 'systems/collision.js'));

const dim = (wt, ht = 10) => ({ widthTiles: wt, heightTiles: ht, widthPx: wt * 32, heightPx: ht * 32, stackingHeightPx: (ht - 2) * 32 });
// hub (x 0..640) with an east neighbour at 640 and a west neighbour ending at 0
const sc = (westW, eastW, hubExtra = {}) => ({
    rooms: {
        hub: { connections: { west: 'w', east: 'e', ...hubExtra } },
        w: { connections: { east: 'hub' } },
        e: { connections: { west: 'hub' } },
    },
});
const layout = (westW, eastW) => ({
    positions: { hub: { x: 0, y: 0 }, w: { x: -westW * 32, y: 0 }, e: { x: 20 * 32, y: 0 } },
    dimensions: { hub: dim(20), w: dim(westW), e: dim(eastW) },
});

for (const w of [10, 15, 20]) {
    test(`${w}-wide west room opened from the east room: cut on the west room's east wall column`, () => {
        const { positions, dimensions } = layout(w, 5);
        const cut = sideDoorCutAt('w', 'hub', 'west', { positions, dimensions, scenario: sc(w, 5) });
        assert.deepEqual(cut, { x: positions.w.x + w * 32 - 16, y: positions.w.y + 80 });
        // the old formula used roomData.width || 320, which is only right at 10 wide
        const old = positions.w.x + 320 - 16;
        if (w === 10) assert.equal(cut.x, old); else assert.notEqual(cut.x, old);
    });
}

test('a 5-wide east room opened from the west: cut on its west wall column', () => {
    const { positions, dimensions } = layout(10, 5);
    const cut = sideDoorCutAt('e', 'hub', 'east', { positions, dimensions, scenario: sc(10, 5) });
    assert.deepEqual(cut, { x: positions.e.x + 16, y: positions.e.y + 80 });
});

test('a wall with two E/W doors: each cut is at its own door y', () => {
    const scenario = { rooms: {
        hub: { connections: { east: ['a', 'b'] } },
        a: { connections: { west: 'hub' } },
        b: { connections: { west: 'hub' } },
    } };
    const positions = { hub: { x: 0, y: 0 }, a: { x: 320, y: 0 }, b: { x: 320, y: 320 } };
    const dimensions = { hub: dim(10, 20), a: dim(10), b: dim(10) };
    // the hub's east wall holds both doors, so ask it which y each gets
    const ys = ['a', 'b'].map(id => sideDoorCutAt('hub', id, 'west', { positions, dimensions, scenario }));
    assert.equal(ys[0].x, 320 - 16);
    assert.equal(ys[1].x, 320 - 16);
    assert.ok(ys[0].y < ys[1].y, 'north door above south door');
    assert.equal(ys[0].y, 80);
    assert.equal(ys[1].y, 20 * 32 - 80);
});

test('no matching door returns null so the caller can fall back', () => {
    const { positions, dimensions } = layout(10, 5);
    assert.equal(sideDoorCutAt('w', 'nowhere', 'west', { positions, dimensions, scenario: sc(10, 5) }), null);
    assert.equal(sideDoorCutAt('w', 'hub', 'east', { positions, dimensions, scenario: sc(10, 5) }), null, 'wrong direction');
    assert.equal(sideDoorCutAt('missing', 'hub', 'west', { positions, dimensions, scenario: sc(10, 5) }), null);
    assert.equal(sideDoorCutAt('w', 'hub', 'west', {}), null);
});
