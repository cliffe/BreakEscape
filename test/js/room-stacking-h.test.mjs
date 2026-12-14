// Horizontal stacking (R4 plan, section 4, slice S3a): sheets 11, 16 and 21 tiles wide are placed as if one
// tile narrower and share their last wall column with the room to their east. Runs the real core/rooms.js
// placement (calculateRoomPositions) and the real doors.js door placement over small fake tilemaps.
// Run with: node test/js/room-stacking-h.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = globalThis.Phaser || mk();
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const rooms = await import(join(js, 'core/rooms.js'));
const doors = await import(join(js, 'systems/doors.js'));
const stacking = await import(join(js, 'utils/room-stacking.js'));
const realWarn = console.warn;
const warnings = [];
console.log = () => {}; console.error = () => {};
console.warn = (...a) => { warnings.push(a.join(' ')); };

// type name -> tiles wide; every sheet 10 tiles tall (stacking height 256 = 2 grid units)
// (type wNhM is N wide and M tall; M = 6 gives a 1 grid unit stacking height, which flips the door parity below it)
const instance = { cache: { tilemap: { get: (t) => { const m = /^w(\d+)(?:h(\d+))?$/.exec(t); return { json: { width: Number(m[1]), height: Number(m[2] || 10) } }; } } } };

/** Lay out a scenario: spec is { id: [widthTiles, connections] }, the first is the start room. */
function layout(spec) {
    const sc = { startRoom: Object.keys(spec)[0], rooms: {} };
    for (const [id, [w, connections, h]] of Object.entries(spec)) sc.rooms[id] = { type: h ? `w${w}h${h}` : `w${w}`, connections };
    window.gameScenario = sc;
    warnings.length = 0;
    const positions = rooms.calculateRoomPositions(instance);
    return { sc, positions, dims: window.roomDimensions, warnings: warnings.slice() };
}
const doorsOf = (L, id) => doors.calculateDoorPositionsForRoom(id, L.positions[id], L.dims[id], L.sc.rooms[id].connections || {}, L.positions, L.dims, L.sc);
const doorTo = (L, id, to) => doorsOf(L, id).find(d => d.connectedRoom === to);

test('stackingWidthTiles: w - 1 for 11, 16, 21; unchanged for 5, 10, 15, 20', () => {
    for (const [w, s] of [[5, 5], [10, 10], [11, 10], [15, 15], [16, 15], [20, 20], [21, 20], [25, 25], [26, 25]]) {
        assert.equal(stacking.stackingWidthTiles(w), s, `width ${w}`);
        assert.equal(stacking.isStackedWidthTiles(w), w !== s, `width ${w} stacked`);
    }
    assert.equal(stacking.isStackedWidthTiles(1), false);
    assert.equal(stacking.stackingWidthTiles(12), 12, 'a bad width is left to the size check');
});

test('getRoomDimensions: widthPx stays the sheet, stackingWidthPx steps by one tile less for 11/16/21', () => {
    const L = layout({
        a: [10, { east: 'b' }], b: [11, { east: 'c' }], c: [16, { east: 'd' }], d: [20, { east: 'e' }], e: [21, {}],
    });
    const want = { a: [320, 320, false], b: [352, 320, true], c: [512, 480, true], d: [640, 640, false], e: [672, 640, true] };
    for (const [id, [wpx, spx, shared]] of Object.entries(want)) {
        assert.equal(L.dims[id].widthPx, wpx, `${id} widthPx`);
        assert.equal(L.dims[id].stackingWidthPx, spx, `${id} stackingWidthPx`);
        assert.equal(L.dims[id].sharedEastWall, shared, `${id} sharedEastWall`);
        assert.equal(L.dims[id].stackingHeightPx, 256, `${id} stackingHeightPx`);
    }
});

test('validateRoomSize: remainder 0 or 1 is accepted, any other remainder still warns', () => {
    for (const w of [10, 11, 15, 16, 20, 21]) assert.deepEqual(layout({ a: [w, {}] }).warnings.filter(x => /multiple/.test(x)), [], `width ${w}`);
    for (const w of [12, 13, 14, 17, 18, 19]) assert.equal(layout({ a: [w, {}] }).warnings.filter(x => /multiple/.test(x)).length, 1, `width ${w}`);
});

test('11 + 11 east and west: the east room sits 320 px on, so the 32 px column is shared', () => {
    const L = layout({ a: [11, { east: 'b' }], b: [11, { west: 'a', east: 'c' }], c: [11, { west: 'b' }] });
    assert.deepEqual(L.positions.a, { x: 0, y: 0 });
    assert.deepEqual(L.positions.b, { x: 320, y: 0 });
    assert.deepEqual(L.positions.c, { x: 640, y: 0 });
    // reached from the east end, the west rooms land 320 px apart as well
    const R = layout({ c: [11, { west: 'b' }], b: [11, { west: 'a', east: 'c' }], a: [11, { east: 'b' }] });
    assert.deepEqual(R.positions.c, { x: 0, y: 0 });
    assert.deepEqual(R.positions.b, { x: -320, y: 0 });
    assert.deepEqual(R.positions.a, { x: -640, y: 0 });
});

test('11 west of 10: x + 320; 10 west of 11: x + 320 too (the 10 has no shared column)', () => {
    const A = layout({ a: [11, { east: 'b' }], b: [10, { west: 'a' }] });
    assert.deepEqual(A.positions.b, { x: 320, y: 0 });
    const B = layout({ a: [10, { east: 'b' }], b: [11, { west: 'a' }] });
    assert.deepEqual(B.positions.b, { x: 320, y: 0 });
    // 10 west of 11, placing the 10 from the 11
    const C = layout({ b: [11, { west: 'a' }], a: [10, { east: 'b' }] });
    assert.deepEqual(C.positions.a, { x: -320, y: 0 });
    // 16 and 21 step by 15 and 20 tiles
    assert.deepEqual(layout({ a: [16, { east: 'b' }], b: [10, {}] }).positions.b, { x: 480, y: 0 });
    assert.deepEqual(layout({ a: [21, { east: 'b' }], b: [10, {}] }).positions.b, { x: 640, y: 0 });
});

test('the shared column is not counted as an overlap, a real overlap still is', () => {
    const L = layout({ a: [11, { east: 'b' }], b: [11, { west: 'a' }] });
    const errs = [];
    const e = console.error; console.error = (...a) => errs.push(a.join(' '));
    layout({ a: [11, { east: 'b' }], b: [11, { west: 'a' }] });
    console.error = e;
    assert.deepEqual(errs, [], 'no overlap error for a stacked pair');
    assert.equal(L.positions.b.x - L.positions.a.x, 320);
    // two rooms forced onto each other: a 10-wide room east of an 11 AND a second room claiming the same slot
    const clash = layout({ a: [11, { east: ['b', 'c'] }], b: [10, { west: 'a' }], c: [10, { west: 'a' }] });
    assert.notDeepEqual(clash.positions.b, clash.positions.c);
});

test('two 11s south of a 21 line up with it', () => {
    const L = layout({ top: [21, { south: ['l', 'r'] }], l: [11, { north: 'top' }], r: [11, { north: 'top' }] });
    assert.deepEqual(L.positions.top, { x: 0, y: 0 });
    assert.deepEqual(L.positions.l, { x: 0, y: 256 });
    assert.deepEqual(L.positions.r, { x: 320, y: 256 });
    // together the two rooms take exactly the 21's stacking width: l + r span 0..640 placed, 0..672 drawn
    assert.equal(L.positions.r.x + L.dims.r.stackingWidthPx, L.dims.top.stackingWidthPx);
    // the 21's two south doors are each inside the room below, and each room's north door is at the same x
    for (const id of ['l', 'r']) {
        const down = doorTo(L, 'top', id), up = doorTo(L, id, 'top');
        assert.equal(down.x, up.x, `${id} north door lines up with the 21's south door`);
        assert.ok(down.x > L.positions[id].x && down.x < L.positions[id].x + L.dims[id].widthPx, `${id}: door inside the room`);
    }
});

// N/S doors of a mixed pair (11 beside 10, 16 beside 15, 21 beside 20): the single-door rule puts the right
// hand door at x + width - 48 for BOTH rooms, so the width it measures to must be the stacking width.
for (const [wide, plain] of [[11, 10], [16, 15], [21, 20]]) {
    for (const [name, spec] of [
        [`${wide} over ${plain}`, { a: [wide, { south: 'b' }], b: [plain, { north: 'a' }] }],
        [`${plain} over ${wide}`, { a: [plain, { south: 'b' }], b: [wide, { north: 'a' }] }],
        [`${wide} under ${plain}`, { b: [plain, { north: 'a' }], a: [wide, { south: 'b' }] }],
        [`${wide} over ${wide}`, { a: [wide, { south: 'b' }], b: [wide, { north: 'a' }] }],
    ]) {
        test(`N/S doors of a ${name} wide pair share one x, at both parities`, () => {
            // The pair is laid out under several spacer rooms (the pair's grid parity depends on where it lands);
            // across them both the left and the right hand door must come up
            const sides = new Set();
            for (const spacer of [null, [10, 6], [15, 6], [20, 6], [10, 10], [15, 10], [20, 10]]) {
                const s = spacer ? { s: [spacer[0], { south: 'a' }, spacer[1]], ...spec } : { ...spec };
                if (spacer) s.a = [s.a[0], { ...s.a[1], north: 's' }];
                const L = layout(s);
                const down = doorTo(L, 'a', 'b'), up = doorTo(L, 'b', 'a');
                assert.ok(down && up, 'both doors exist');
                assert.equal(down.x, up.x, `x agrees (spacer ${spacer}): ${down.x} vs ${up.x}`);
                assert.equal(down.y, L.positions.a.y + L.dims.a.heightPx - 32, 'south door row');
                assert.equal(up.y, L.positions.b.y + 32, 'north door row');
                const pa = L.positions.a, pb = L.positions.b;
                assert.ok(down.x >= Math.max(pa.x, pb.x) && down.x <= Math.min(pa.x + L.dims.a.widthPx, pb.x + L.dims.b.widthPx), 'door within both rooms');
                // the door sits on a floor column of the narrower room, never the shared wall column
                const narrowRight = Math.min(pa.x + L.dims.a.stackingWidthPx, pb.x + L.dims.b.stackingWidthPx);
                assert.ok(down.x < narrowRight, 'door x is left of the stacking edge');
                sides.add(down.x - Math.min(pa.x, pb.x) < 100 ? 'left' : 'right');
            }
            assert.deepEqual([...sides].sort(), ['left', 'right'], 'both door sides were exercised');
        });
    }
}

test('E/W doors of a stacked pair agree on both x and y', () => {
    for (const [west, east] of [[11, 10], [11, 11], [10, 11], [16, 15], [21, 20], [21, 21]]) {
        const L = layout({ a: [west, { east: 'b' }], b: [east, { west: 'a' }] });
        const out = doorTo(L, 'a', 'b'), back = doorTo(L, 'b', 'a');
        assert.equal(out.y, back.y, `y agrees (${west}|${east})`);
        const sheetEdge = L.positions.a.x + L.dims.a.widthPx;
        // the east door of the west room is at its last column's centre; the west door of the east room is its first column's centre
        assert.equal(out.x, sheetEdge - 16, 'west room east door is at its last column centre');
        assert.equal(back.x, L.positions.b.x + 16);
        if (L.dims.a.sharedEastWall) assert.equal(out.x, back.x, `${west}|${east}: one doorway, same x on both sides`);
        else assert.equal(back.x - out.x, 32, `${west}|${east}: unshared, two adjacent columns`);
    }
});

test('a lone 11 wide room and 10 wide rooms: door positions do not move', () => {
    const L = layout({ a: [10, { south: 'b', east: 'c' }], b: [10, { north: 'a' }], c: [10, { west: 'a' }] });
    assert.equal(doorTo(L, 'a', 'b').x, 48);
    assert.equal(doorTo(L, 'a', 'c').x, 304);
    assert.equal(L.dims.a.stackingWidthPx, L.dims.a.widthPx);
});

// S3a review M1: multi-door N/S spacing must use the stacking width, so the far door lands on a floor column of
// the room beside it (never the 10 wide room's east wall column).
for (const [wide, kids] of [[21, [10, 10]], [21, [11, 10]], [16, [5, 10]], [11, [5, 5]]]) {
    for (const dir of ['south', 'north']) {
        test(`${wide} wide room with ${dir}: [${kids}]: both doors sit on floor columns of their rooms`, () => {
            const opp = dir === 'south' ? 'north' : 'south';
            const spec = { top: [wide, { [dir]: ['a', 'b'] }], a: [kids[0], { [opp]: 'top' }], b: [kids[1], { [opp]: 'top' }] };
            const L = layout(spec);
            const ds = doorsOf(L, 'top');
            // the wide room's doors use its stacking width: edge inset 48, spacing (stackingWidth - 96)
            const sw = L.dims.top.stackingWidthPx;
            assert.equal(ds.find(d => d.connectedRoom === 'a').x, L.positions.top.x + 48);
            const far = ds.find(d => d.connectedRoom === 'b').x;
            assert.equal(far, L.positions.top.x + Math.floor((sw - 48) / 32) * 32 + 16);
            for (const id of ['a', 'b']) {
                const own = doorTo(L, id, 'top');
                const px = L.positions[id].x, w = L.dims[id].stackingWidthPx;
                // room wall columns are the first and last tile (x..x+32, x+w-32..x+w); the door must be on floor
                for (const dx of [ds.find(d => d.connectedRoom === id).x, own.x]) {
                    assert.ok(dx > px + 32 && dx < px + w - 32, `${id}: door x ${dx} on floor (room ${px}..${px + w})`);
                }
            }
            if (wide === 21 && kids[0] === 10 && kids[1] === 10) assert.equal(far - L.positions.top.x, 592);
        });
    }
}
test('single N/S door aligning with a multi-door neighbour uses the same stacking-width spacing', () => {
    const L = layout({ top: [21, { south: ['a', 'b'] }], a: [10, { north: 'top' }], b: [10, { north: 'top' }] });
    assert.equal(doorTo(L, 'b', 'top').x, doorTo(L, 'top', 'b').x);
    assert.equal(doorTo(L, 'b', 'top').x - L.positions.top.x, 592);
    const U = layout({ bot: [21, { north: ['a', 'b'] }], a: [10, { south: 'bot' }], b: [10, { south: 'bot' }] });
    assert.equal(doorTo(U, 'b', 'bot').x, doorTo(U, 'bot', 'b').x);
    assert.equal(doorTo(U, 'b', 'bot').x - U.positions.bot.x, 592);
});
