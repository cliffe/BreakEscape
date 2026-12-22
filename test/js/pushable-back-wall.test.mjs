// A pushed chair must not end up behind a room's back wall, out of sight (BL1 item 10, m01 reception:
// a swivel chair pushed south past the office's water cooler ended with its body inside reception's
// two back-wall rows). The player may still walk there: only pushables are put back out.
// Real object-physics.js functions on fake rooms and bodies; no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const { backWallBands, bandPushOut, keepPushablesInView } =
    await import('../../public/break_escape/js/systems/object-physics.js');

// A 10 x 10 tile room at (x, y) whose walls layer has the top two rows, minus `gap` columns (a door).
function room(x, y, { gap = [] } = {}) {
    const layer = {
        getTileAt: (c, r) => (r < 2 && !gap.includes(c)) ? { index: 5 } : null
    };
    return { position: { x, y }, map: { width: 10, height: 10 }, wallsLayers: [layer] };
}

// A chair sprite with an office40 body (18 x 8 at offset 11, 31 in a 40 x 40 frame), top-left at (x, y).
function chair(x, y, extra = {}) {
    const p = { x: x + 11, y: y + 31 };
    return {
        x, y, active: true,
        body: { enable: true, width: 18, height: 8, position: { ...p }, prev: { ...p }, prevFrame: { ...p },
                velocity: { x: 0, y: 120 }, updateCenter() {} },
        ...extra
    };
}

const bodyRect = c => ({ x: c.body.position.x, y: c.body.position.y, w: 18, h: 8 });
const inBand = (r, bands) => bands.some(b => r.x < b.x + b.w && b.x < r.x + r.w && r.y < b.y + b.h && b.y < r.y + r.h);

test('the back-wall band covers the top two rows, split at a door gap', () => {
    const bands = backWallBands(room(0, 0, { gap: [1, 2] }));
    assert.deepEqual(bands, [
        { x: 0, y: 0, w: 32, h: 64 },
        { x: 96, y: 0, w: 224, h: 64 }
    ]);
});

test('a room with no walls layer has no band', () => {
    assert.deepEqual(backWallBands({ position: { x: 0, y: 0 }, map: { width: 10 }, wallsLayers: [] }), []);
});

test('the m01 case: a chair pushed from the north into the wall band goes back out, in view', () => {
    const rooms = { office: { position: { x: 0, y: -256 }, map: { width: 10 }, wallsLayers: [] }, reception: room(0, 0) };
    // Caught a few px into the band: back to the office side (body bottom on the band's top edge)
    const c = chair(191, -36);                     // body y -5 .. 3
    assert.equal(keepPushablesInView([c], rooms), 1);
    assert.equal(c.body.position.y + 8, 0, 'body bottom on the top of reception\'s back wall');
    assert.equal(c.y, -39, 'the sprite moves with the body');
    assert.equal(c.body.prevFrame.y, c.body.position.y, 'prevFrame moves with it');
    assert.equal(c.body.velocity.y, 0);
    // Already deep in the band (the reported spot, top-left 191,22: body 53..61): out by the shortest way
    const d = chair(191, 22);
    keepPushablesInView([d], rooms);
    assert.equal(inBand(bodyRect(d), backWallBands(rooms.reception)), false);
    assert.equal(d.body.position.y, 64, 'onto reception\'s floor, below the wall');
});

test('a chair clear of the band, or in a door gap, is not moved', () => {
    const rooms = { reception: room(0, 0, { gap: [1, 2] }) };
    const free = chair(150, 40);                    // body y 71 .. 79, on reception's floor
    const door = chair(33, 10);                     // body x 44 .. 62 inside the gap (32 .. 96)
    assert.equal(keepPushablesInView([free, door], rooms), 0);
    assert.equal(free.y, 40);
    assert.equal(door.y, 10);
});

test('a chair someone sits on, or with its body off, is left alone (it moves with the sitter)', () => {
    const rooms = { reception: room(0, 0) };
    const sat = chair(191, -36, { seatedBy: 'player' });
    const off = chair(191, -36);
    off.body.enable = false;
    assert.equal(keepPushablesInView([sat, off], rooms), 0);
    assert.equal(sat.y, -36);
});

test('bandPushOut takes the shortest move that clears every band, sideways into a door gap too', () => {
    const bands = backWallBands(room(0, 0, { gap: [1, 2] }));
    assert.equal(bandPushOut({ x: 150, y: 70, w: 18, h: 8 }, bands), null);
    // Rubbing 2 px into the band beside the door gap: out sideways into the gap
    assert.deepEqual(bandPushOut({ x: 78, y: 30, w: 20, h: 8 }, bands), { dx: -2, dy: 0 });
});
