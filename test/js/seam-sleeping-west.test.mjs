// A sleeping (previewed) west room beside an awake east room. The east room's copy of the shared wall column is
// never painted, so the sleeping room's layers go on drawing that column, and only that, until it wakes. Real
// room-dormancy.js and the real seam helpers, wired as core/rooms.js wires them.
// Run with: node test/js/seam-sleeping-west.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRoomDormancy } from '../../public/break_escape/js/systems/room-dormancy.js';
import { applySeamHidingFor, seamPairsFor, isStackedWidthTiles, stackingWidthTiles } from '../../public/break_escape/js/utils/room-stacking.js';

function layer(w, h) {
    const t = {};
    const l = { active: true, cameraFilter: 0, getTileAt: (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? null : (t[`${x},${y}`] ??= { x, y, index: 5, visible: true, alpha: 1 }) };
    l.cullCallback = l.own = () => Array.from({ length: w * h }, (_, i) => l.getTileAt(i % w, Math.floor(i / w))).filter(q => q.visible && q.alpha);
    return l;
}
function room(x, y, wt, ht = 10) {
    return { position: { x, y }, wt, map: { widthInPixels: wt * 32, heightInPixels: ht * 32 }, layers: { walls: layer(wt, ht), floor: layer(wt, ht), backdrop: { active: true, cameraFilter: 0 } }, objects: {}, doorSprites: [] };
}
/** What the camera draws of a room's walls layer, as "x,y" strings. */
const drawn = (r, name = 'walls') => { const l = r.layers[name]; return l.cameraFilter & 1 ? [] : l.cullCallback().map(t => `${t.x},${t.y}`); };
const col = (x, from, to) => Array.from({ length: to - from }, (_, i) => `${x},${from + i}`);

/** west 11 tiles wide at x 0, east at x 320: they share the column x 320..351. */
function world({ eastY = 0, eastH = 10 } = {}) {
    const all = { west: room(0, 0, 11), east: room(320, eastY, 10, eastH) };
    const dims = Object.fromEntries(Object.entries(all).map(([id, r]) => [id, { widthTiles: r.wt, widthPx: r.wt * 32, sharedEastWall: isStackedWidthTiles(r.wt), stackingWidthPx: stackingWidthTiles(r.wt) * 32 }]));
    const list = [], on = {};
    const win = { rooms: {}, game: { scene: { scenes: [{ cameras: { main: { id: 1 } }, children: { list }, sys: { events: { on: (n, f) => { on[n] = f; } } } }] } }, gameScenario: {} };
    win.roomOwnsPoint = (id, x, y) => { const r = win.rooms[id]; return !!r && x >= r.position.x && x < r.position.x + 320 && y >= r.position.y && y < r.position.y + 320; };
    const hides = new Map();
    const d = win.roomDormancy = createRoomDormancy({ win });
    win.seamPairsForRoom = (id) => seamPairsFor(id, win.rooms, dims);
    const load = (id) => {
        win.rooms[id] = all[id];
        for (const l of Object.values(all[id].layers)) if (!list.includes(l)) list.push(Object.assign(l, { x: all[id].position.x, y: all[id].position.y }));
        applySeamHidingFor(id, win.rooms, dims, hides, () => {});
        d.onRoomLoaded();
    };
    const preview = (id, during = () => {}) => { d.beginBuild(id); load(id); during(); d.endBuild(id); };
    const add = (o) => { const obj = { active: true, cameraFilter: 0, scrollFactorX: 1, scrollFactorY: 1, scene: {}, ...o }; list.push(obj); return obj; };
    return { win, all, load, preview, add, d, on };
}
const awake = ({ all, d }) => {
    assert.equal(d.isDormant('west'), false);
    assert.equal(all.west.layers.walls.cullCallback, all.west.layers.walls.own, "the layer's own cull is back");
    assert.equal(drawn(all.west).length, 110, 'the whole west room draws');
    assert.ok(!drawn(all.east).some(k => k.startsWith('0,')), 'the east copy stays hidden');
};

test('west previewed beside an awake east room draws only the shared column, and everything once awake', () => {
    const w = world();
    w.load('east');
    w.preview('west');
    for (const n of ['walls', 'floor']) assert.deepEqual(drawn(w.all.west, n), col(10, 0, 10));
    assert.equal(w.all.west.layers.backdrop.cameraFilter & 1, 1, 'a backdrop image stays hidden');
    assert.ok(!drawn(w.all.east).some(k => k.startsWith('0,')), 'never two copies');
    assert.equal(w.d.isDormant('west'), true, 'still asleep');
    w.d.wake('west');
    awake(w);
});

test('east loaded normally while the west room already sleeps: the same', () => {
    const w = world();
    w.preview('west');
    assert.deepEqual(drawn(w.all.west), [], 'no neighbour yet: nothing shows');
    w.load('east');
    assert.deepEqual(drawn(w.all.west), col(10, 0, 10));
    w.d.wake('west');
    awake(w);
});

test('both asleep: nothing shows until the east room wakes', () => {
    const w = world();
    w.preview('west'); w.preview('east');
    assert.deepEqual(drawn(w.all.west), []);
    w.d.wake('east');
    assert.deepEqual(drawn(w.all.west), col(10, 0, 10));
});

test('a two-row corner draws only the rows the rooms share', () => {
    const w = world({ eastY: 256 });
    w.load('east'); w.preview('west');
    assert.deepEqual(drawn(w.all.west), col(10, 8, 10));
});

test('a later scan (another preview, a new object) does not hide the column again', () => {
    const w = world();
    w.load('east'); w.preview('west');
    w.win.rooms.other = room(5000, 0, 10); w.d.beginBuild('other'); w.d.endBuild('other');
    assert.deepEqual(drawn(w.all.west), col(10, 0, 10));
    w.on.addedtoscene(w.all.west.layers.walls);
    w.d.sweep();
    assert.deepEqual(drawn(w.all.west), col(10, 0, 10), 'nor does the added-object queue');
});

test('a tile a door has taken away, or hidden, is not drawn', () => {
    const w = world();
    w.load('east'); w.preview('west');
    w.all.west.layers.walls.getTileAt(10, 3).visible = false;
    assert.ok(!drawn(w.all.west).includes('10,3'));
});

test('a wake asked for while the west room builds, or an open door, ends awake and whole', () => {
    const w = world();
    w.load('east');
    w.preview('west', () => w.d.requestWake('west'));
    awake(w);
    const o = world();
    o.load('east');
    o.all.west.doorSprites = [{ x: 336, y: 100, doorProperties: { roomId: 'west', connectedRoom: 'east', open: true } }];
    o.preview('west');
    awake(o);
});

test('an east room that wakes as its build ends gives a sleeping west room its column', () => {
    const w = world();
    w.preview('west');
    w.preview('east', () => w.d.requestWake('east'));
    assert.deepEqual(drawn(w.all.west), col(10, 0, 10));
});

test('a failed east build shows no column and no doorway pieces, and does not destroy the pieces', () => {
    const w = world();
    let cut, destroyed = false;
    w.d.beginBuild('east');
    w.load('east');
    w.preview('west', () => { cut = w.add({ x: 300, y: 100, destroy: () => { destroyed = true; }, doorPart: { roomId: 'east', connectedRoom: 'west' } }); });
    w.win.rooms.east.buildFailed = true;
    w.d.endBuild('east');
    w.d.abort('east');
    w.d.onRoomLoaded();
    assert.deepEqual(drawn(w.all.west), []);
    assert.equal(cut.cameraFilter & 1, 1);
    assert.equal(destroyed, false);
    delete w.all.east.buildFailed;   // the player asks for it: a normal load
    w.load('east');
    assert.deepEqual(drawn(w.all.west), col(10, 0, 10));
    assert.equal(cut.cameraFilter & 1, 0);
});

test('an awake east room that is discarded takes the column with it', () => {
    const w = world();
    w.load('east'); w.preview('west');
    w.win.rooms.east.buildFailed = true;
    w.d.discardRoom('east');
    assert.deepEqual(drawn(w.all.west), []);
});

test('a sleeping EAST room changes nothing: the awake west room draws the column', () => {
    const w = world();
    w.load('west'); w.preview('east');
    awake(w);
    assert.deepEqual(drawn(w.all.east), []);
});

test('sloped door pieces built with a sleeping west room show once the east room loads normally', () => {
    const w = world();
    let cut;
    w.preview('west', () => { cut = w.add({ x: 300, y: 100, doorPart: { roomId: 'east', connectedRoom: 'west' } }); });
    assert.equal(cut.cameraFilter & 1, 1, 'hidden while no room beside it is awake');
    w.load('east');
    assert.equal(cut.cameraFilter & 1, 0);
    const w2 = world();
    w2.load('east');
    w2.preview('west', () => { cut = w2.add({ x: 300, y: 100, doorPart: { roomId: 'east', connectedRoom: 'west' } }); });
    assert.equal(cut.cameraFilter & 1, 0, 'the other order: never hidden');
});

test('the engine files are wired this way', () => {
    const src = (p) => readFileSync(new URL(`../../public/break_escape/js/${p}`, import.meta.url), 'utf8');
    assert.match(src('core/rooms.js'), /export function applySeamHiding\(roomId\) \{[^}]*roomDormancy\?\.onRoomLoaded\?\.\(\);/);
    assert.match(src('core/rooms.js'), /window\.seamPairsForRoom = /);
    for (const p of ['square', 'cut', 'top', 'lintel']) assert.match(src('systems/doors.js'), new RegExp(`parts\\.${p}\\.doorPart = doorPartOf\\(d\\);`));
});
