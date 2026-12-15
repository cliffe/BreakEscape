// Shared wall column paint (R1): the east room's col-0 tiles are hidden where the west room's last column covers
// them, so the west room shows whatever the load order and y. Pure helpers in utils/room-stacking.js, plus source
// checks that the real engine files call them. Run with: node test/js/seam-hide.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const S = await import(join(js, 'utils/room-stacking.js'));
const { seamHideRows, seamPairsFor, hideSeamTiles, restoreSeamTiles } = S;

// A stub tilemap layer: w x h tiles, every tile present
function layer(w, h) {
    const t = {};
    return { getTileAt: (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? null : (t[`${x},${y}`] ??= { index: 5, visible: true, alpha: 1, x, y }) };
}
const NAMES = ['floor', 'collision', 'walls', 'props', 'other'];
function room(id, x, y, wt, ht) {
    const layers = {};
    for (const n of NAMES) layers[`${id}_${n}`] = layer(wt, ht);
    return { id, position: { x, y }, map: { widthInPixels: wt * 32, heightInPixels: ht * 32 }, layers };
}
const dimsOf = (rs) => Object.fromEntries(rs.map(r => {
    const wt = r.map.widthInPixels / 32;
    return [r.id, { widthTiles: wt, widthPx: wt * 32, sharedEastWall: S.isStackedWidthTiles(wt), stackingWidthPx: S.stackingWidthTiles(wt) * 32 }];
}));
const world = (rs) => Object.fromEntries(rs.map(r => [r.id, r]));
const visibleCol0 = (r, row) => NAMES.every(n => r.layers[`${r.id}_${n}`].getTileAt(0, row).visible === true);
const hiddenCol0 = (r, row) => NAMES.every(n => { const t = r.layers[`${r.id}_${n}`].getTileAt(0, row); return t.visible === false && t.alpha === 0; });

function applyFor(roomId, rooms, dims, store) {
    for (const { westId, eastId, rows } of seamPairsFor(roomId, rooms, dims)) store.set(`${westId}>${eastId}`, hideSeamTiles(rooms[eastId].layers, rows));
}

test('equal y: every east row shows hidden in every layer, whichever room loads last', () => {
    for (const order of [['a', 'b'], ['b', 'a']]) {
        const a = room('a', 0, 0, 11, 10), b = room('b', 320, 0, 10, 10);
        const all = { a, b }; const dims = dimsOf([a, b]); const loaded = {}; const store = new Map();
        for (const id of order) { loaded[id] = all[id]; applyFor(id, loaded, dims, store); }
        for (let r = 0; r < 10; r++) { assert.ok(hiddenCol0(b, r), `${order} row ${r}`); assert.ok(visibleCol0(a, r)); }
        for (const n of NAMES) assert.equal(b.layers[`b_${n}`].getTileAt(1, 3).visible, true, 'col 1 untouched');
    }
});

test('a west room that is not stacked hides nothing; a lone room hides nothing', () => {
    const a = room('a', 0, 0, 10, 10), b = room('b', 320, 0, 10, 10);
    assert.deepEqual(seamPairsFor('a', world([a, b]), dimsOf([a, b])), []);
    const c = room('c', 0, 0, 11, 10);
    assert.deepEqual(seamPairsFor('c', world([c]), dimsOf([c])), []);
});

test('different y (positionEastMultiple layout): two east neighbours hide only the rows the west column covers', () => {
    // west 11x10 tiles at y=0 (rows y 0..319). East neighbours centred around it: one 10x4 at y=-64 (rows y -64..63),
    // one 10x6 at y=160 (y 160..351).
    const w = room('w', 0, 0, 11, 10), n = room('n', 320, -64, 10, 4), s = room('s', 320, 160, 10, 6);
    const rs = [w, n, s]; const dims = dimsOf(rs);
    assert.deepEqual(seamHideRows({ x: 0, y: 0, h: 320, stacked: true, stackW: 320 }, { x: 320, y: -64, h: 128 }), [2, 3]);
    assert.deepEqual(seamHideRows({ x: 0, y: 0, h: 320, stacked: true, stackW: 320 }, { x: 320, y: 160, h: 192 }), [0, 1, 2, 3, 4]);
    const store = new Map();
    applyFor('w', world(rs), dims, store);
    for (const r of [0, 1]) assert.ok(visibleCol0(n, r), `n row ${r} above the west room stays`);
    for (const r of [2, 3]) assert.ok(hiddenCol0(n, r), `n row ${r}`);
    for (const r of [0, 1, 2, 3, 4]) assert.ok(hiddenCol0(s, r), `s row ${r}`);
    assert.ok(visibleCol0(s, 5), 's row 5 below the west room stays');
});

test('different y, both load orders and a west room that is the lower one', () => {
    for (const order of [['w', 'e'], ['e', 'w']]) {
        const w = room('w', 0, 96, 11, 6), e = room('e', 320, 0, 10, 10); // west y 96..287, east y 0..319
        const all = { w, e }, dims = dimsOf([w, e]), loaded = {}, store = new Map();
        for (const id of order) { loaded[id] = all[id]; applyFor(id, loaded, dims, store); }
        const hiddenRows = [...Array(10).keys()].filter(r => hiddenCol0(e, r));
        assert.deepEqual(hiddenRows, [3, 4, 5, 6, 7, 8], order.join());
    }
});

test('chain a|b|c: the middle room is both east of a and west of c; only its own col 0 and nothing else hides', () => {
    const a = room('a', 0, 0, 11, 10), b = room('b', 320, 0, 11, 10), c = room('c', 640, 0, 10, 10);
    const rs = [a, b, c], dims = dimsOf(rs), store = new Map();
    applyFor('b', world(rs), dims, store);
    assert.ok(hiddenCol0(b, 4) && hiddenCol0(c, 4));
    assert.ok(visibleCol0(a, 4));
    for (const n of NAMES) assert.equal(b.layers[`b_${n}`].getTileAt(10, 4).visible, true, 'b last column (west of c) stays');
});

test('restore on unload: the east tiles show again with their old alpha, nothing was removed', () => {
    const a = room('a', 0, 0, 11, 10), b = room('b', 320, 0, 10, 10);
    b.layers.b_floor.getTileAt(0, 2).alpha = 0.5;
    const store = new Map(); applyFor('a', world([a, b]), dimsOf([a, b]), store);
    assert.ok(hiddenCol0(b, 2));
    assert.equal(b.layers.b_floor.getTileAt(0, 2).index, 5, 'tile still in the layer');
    const hidden = store.get('a>b'); const n = hidden.length;
    assert.equal(restoreSeamTiles(hidden), n);
    assert.equal(b.layers.b_floor.getTileAt(0, 2).alpha, 0.5);
    assert.ok(visibleCol0(b, 3));
    // hiding twice does not double-record
    hideSeamTiles(b.layers, [1]); assert.equal(hideSeamTiles(b.layers, [1]).length, 0);
});

test('empty tiles and non-tile layers are skipped', () => {
    const l = { getTileAt: () => null }, img = { setVisible() {} };
    assert.deepEqual(hideSeamTiles({ l, img }, [0, 1]), []);
});

const rooms = readFileSync(join(js, 'core/rooms.js'), 'utf8');
const doors = readFileSync(join(js, 'systems/doors.js'), 'utf8');

test('rooms.js uses roomLayerDepths for every tile layer depth and runs the seam hide in createRoom', () => {
    assert.match(rooms, /import \{[^}]*roomLayerDepths[^}]*\} from '\.\.\/utils\/room-stacking\.js'/);
    for (const k of ['floor', 'walls', 'collision', 'props', 'other']) assert.match(rooms, new RegExp(`layer\\.setDepth\\(layerDepth\\.${k}\\)`), k);
    assert.match(rooms, /const layerDepth = roomLayerDepths\(map\.width, position\)/);
    assert.match(rooms, /import \{[^}]*seamPairsFor[^}]*hideSeamTiles[^}]*restoreSeamTiles[^}]*\} from/);
    const create = rooms.slice(rooms.indexOf('export function createRoom('));
    assert.match(create, /applySeamHiding\(roomId\)/, 'createRoom hides the east copy after the layers exist');
    assert.ok(create.indexOf('applySeamHiding(roomId)') > create.indexOf('map.layers.forEach'), 'after the layers are built');
    assert.match(rooms, /window\.restoreSeamHiding = restoreSeamHiding/);
});

test('roomSeamBias is read by doors.js (twice) and the rooms.js outdoor backdrop', () => {
    assert.equal((doors.match(/window\.roomSeamBias\?\.\(roomId\)/g) || []).length, 2);
    assert.match(rooms, /img\.setDepth\(position\.y \+ TILE_SIZE \* 2 \+ \(window\.roomSeamBias\?\.\(roomId\) \?\? 0\) \+ 0\.1\)/);
    assert.match(rooms, /window\.roomSeamBias = \(id\) =>/);
});
