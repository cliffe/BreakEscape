// Sloped side doorways (scenario key sideWallDoorway): the pure helpers of door-styles.js against the real
// leaf art. The doors.js paths are in sloped-door.test.mjs, which has the harness.
// Run with: node test/js/side-wall-doorway.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readPng, alphaOf } from './helpers/read-png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
globalThis.window = globalThis;
const ds = await import(join(root, 'js/systems/door-styles.js'));

const sheet = readPng(join(root, 'assets/tiles/door_sd2_leaf_grey.png'));
const all = alphaOf(sheet);
const frame4 = [];
for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) frame4.push(all[y * sheet.width + 4 * 32 + x]);

test('openLeafVoidRects: every sloped leaf picture is black inside its frame, up to the wall line', () => {
    const wallCol = ds.DOOR_STYLES.sd2.side.cutKeepCols[0][0];
    for (const name of ['', '_light', '_grey', '_iron', '_stone']) {
        const png = readPng(join(root, `assets/tiles/door_sd2_leaf${name}.png`));
        const a = alphaOf(png);
        const open = [];
        for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) open.push(a[y * png.width + 4 * 32 + x]);
        const rects = ds.openLeafVoidRects(open, 32, 64);
        // Column 0 is the near jamb's outline; the black then runs without a break to the wall top's first column
        assert.deepEqual(rects.map(r => r[0]), Array.from({ length: wallCol - 1 }, (_, i) => i + 1), name);
        for (const [x, y, w, h] of rects) {
            const rows = [...Array(64).keys()].filter(r => open[r * 32 + x]);
            assert.equal(w, 1);
            // only the two outline rows of each slant are left, whatever is painted inside them
            assert.deepEqual([y, y + h - 1], [rows[0] + 2, rows.at(-1) - 2], `${name} column ${x}`);
        }
    }
    const covered = (x, y) => ds.openLeafVoidRects(frame4, 32, 64).some(([cx, cy, , h]) => cx === x && y >= cy && y < cy + h);
    // The strays seen live: the pale pixel top right, the dashed lower line, the lower-left wedge, the right-hand strip
    for (const [x, y] of [[15, 20], [10, 51], [2, 55], [18, 30]]) assert.ok(covered(x, y), `${x},${y}`);
});

test('openLeafVoidRects: an empty or too short column gives no rect', () => {
    assert.deepEqual(ds.openLeafVoidRects(new Array(32 * 64).fill(0), 32, 64), []);
    const short = new Array(32 * 64).fill(0);
    for (let y = 10; y < 14; y++) short[y * 32 + 5] = 255;
    assert.deepEqual(ds.openLeafVoidRects(short, 32, 64), []);
});

test('sideDoorwayThrough: only the exact value "through"', () => {
    assert.equal(ds.sideDoorwayThrough({ sideWallDoorway: 'through' }), true);
    for (const s of [undefined, null, {}, { sideWallDoorway: true }, { sideWallDoorway: 'cut' }]) assert.equal(ds.sideDoorwayThrough(s), false);
});

test('sideDoorwayCutOut: only the exact value "cut"; every other scenario gets the unbroken look', () => {
    assert.equal(ds.sideDoorwayCutOut({ sideWallDoorway: 'cut' }), true);
    for (const s of [undefined, null, {}, { sideWallDoorway: 'through' }, { sideWallDoorway: 'Cut' }]) assert.equal(ds.sideDoorwayCutOut(s), false);
});

test('wall-top strip clears: with no sloped rows the cap columns are never cleared', () => {
    const keep = [[20, 31]], B = ds.SD2_SQUARE_BLOCK;
    const inCap = (r) => r[0] >= 20;
    assert.ok(ds.wallTopStripClearRects(0, 320, [[0, 31]], [160], [], B).some(inCap), 'the gap, as today');
    assert.equal(ds.wallTopStripClearRects(0, 320, keep, [], [], B).filter(inCap).length, 0);
});

test('wallTopStripShown: an unbroken strip needs one loaded room; a "cut" one follows the cut', () => {
    for (const [owner, painter] of [[true, false], [false, true], [true, true]]) assert.equal(ds.wallTopStripShown(true, owner, painter, false), true);
    assert.equal(ds.wallTopStripShown(true, false, false, false), false);
    assert.equal(ds.wallTopStripShown(false, true, false, false), false);
    assert.equal(ds.wallTopStripShown(false, true, true, true), true);
});

test('crossingOccupied: the column plus 10 px either side, rows doorY-48 .. doorY+24', () => {
    const d = { x: 336, y: 112 };
    const body = (cx, feetY) => ({ left: cx - 9, right: cx + 9, feetY });
    for (const cx of [329, 336, 346, 356]) assert.equal(ds.crossingOccupied(d, [body(cx, 112)]), true, `x ${cx}`);
    assert.equal(ds.crossingOccupied(d, [body(301, 112)]), false, 'right edge 310, the reach starts at 310');
    assert.equal(ds.crossingOccupied(d, [body(302, 112)]), true);
    assert.equal(ds.crossingOccupied(d, [body(371, 112)]), false);
    assert.equal(ds.crossingOccupied(d, [body(336, 112 - 49)]), false);
    assert.equal(ds.crossingOccupied(d, [body(336, 112 + 25)]), false);
    assert.equal(ds.crossingOccupied(d, [null, body(500, 112), body(340, 120)]), true);
    assert.equal(ds.crossingOccupied(d, []), false);
});

test('stepCrossingFade: out in 150 ms, back in 200 ms, never past the target; reduced motion jumps', () => {
    const a = ds.CROSSING_FADE_ALPHA;
    assert.equal(ds.stepCrossingFade(1, a, 150), a);
    assert.ok(Math.abs(ds.stepCrossingFade(1, a, 75) - (1 + a) / 2) < 1e-9);
    assert.equal(ds.stepCrossingFade(1, a, 1000), a);
    assert.equal(ds.stepCrossingFade(a, 1, 200), 1);
    assert.ok(ds.stepCrossingFade(a, 1, 100) < 1);
    assert.equal(ds.stepCrossingFade(1, a, 0), 1);
    assert.equal(ds.stepCrossingFade(1, a, 5, true), a);
    assert.equal(ds.stepCrossingFade(a, a, 50), a);
});
