// outdoor.surround: the maths (systems/outdoor-surround.js), the art-set trigger, the drawing module
// (systems/outdoor-surround-layers.js) against a stand-in scene, and the rooms.js wiring.
// Run with: node test/js/outdoor-surround.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const S = await import(join(js, 'systems/outdoor-surround.js'));

// ---- maths ------------------------------------------------------------------------------------------------------
test('surroundOf: drops bad entries, clamps parallax, caps at 8, needs an open side', () => {
    const outdoor = { openSides: ['south'], surround: [
        { image: 'a', x: -2, y: 1.5, parallax: 0.15 },
        { image: 'b', x: 0, y: 0, parallax: 0.9 },
        { image: 'c', x: 0, y: 0, parallax: -1 },
        { image: 'd', x: 0, y: 0 },
        { image: '', x: 0, y: 0 }, { x: 0, y: 0 }, { image: 'e', x: NaN, y: 0 }, { image: 'f', x: 0, y: '3' }, null, 7
    ] };
    assert.deepEqual(S.surroundOf(outdoor), [
        { image: 'a', x: -2, y: 1.5, parallax: 0.15 }, { image: 'b', x: 0, y: 0, parallax: 0.3 },
        { image: 'c', x: 0, y: 0, parallax: 0 }, { image: 'd', x: 0, y: 0, parallax: 0 }
    ]);
    assert.deepEqual(S.surroundOf({ surround: outdoor.surround }), [], 'no open sides');
    assert.deepEqual(S.surroundOf({ openSides: [], surround: outdoor.surround }), []);
    assert.equal(S.surroundOf(outdoor, []).length, 0, 'openSides override');
    assert.deepEqual(S.surroundOf(null), []);
    assert.deepEqual(S.surroundOf({ openSides: ['east'] }), []);
    const many = Array.from({ length: 12 }, (_, i) => ({ image: `k${i}`, x: i, y: 0 }));
    assert.equal(S.surroundOf({ openSides: ['east'], surround: many }).length, S.MAX_LAYERS);
});

test('layerRest: tiles from the room top-left, whole px', () => {
    assert.deepEqual(S.layerRest({ x: 320, y: -64 }, { x: -1.5, y: 2.25 }), { x: 272, y: 8 });
    assert.deepEqual(S.layerRest({ x: 0.4, y: 0 }, { x: 0, y: 0 }), { x: 0, y: 0 });
});

test('rawOffset and stepOffset: follows the camera by p, whole px, capped at 48, no shimmer', () => {
    assert.ok(Math.abs(S.rawOffset(260, 160, 0.3) - 30) < 1e-9);
    assert.equal(S.rawOffset(160, 160, 0.3), 0);
    assert.equal(S.stepOffset(NaN, 10.4), 10);
    assert.equal(S.stepOffset(NaN, 400), 48);
    assert.equal(S.stepOffset(NaN, -400), -48);
    assert.equal(Object.is(S.stepOffset(NaN, -0.2), 0), true, 'no -0');
    // hysteresis: holds 10 until raw is 0.65 away
    assert.equal(S.stepOffset(10, 10.6), 10);
    assert.equal(S.stepOffset(10, 9.4), 10);
    assert.equal(S.stepOffset(10, 10.66), 11);
    assert.equal(S.stepOffset(10, 9.3), 9);
    // a camera sweep never moves a layer by more than 1 px per 1/p px of camera travel, and never past the cap
    let prev = NaN;
    for (let cam = -1000; cam <= 1000; cam += 0.5) {
        const n = S.stepOffset(prev, S.rawOffset(cam, 0, 0.15));
        assert.ok(Number.isInteger(n) && Math.abs(n) <= S.MAX_SHIFT);
        if (Number.isFinite(prev)) assert.ok(Math.abs(n - prev) <= 1, `jump at ${cam}`);
        prev = n;
    }
    // jitter round a boundary does not flip the offset
    prev = S.stepOffset(NaN, 5.5);
    for (const r of [5.45, 5.55, 5.49, 5.51, 5.6, 5.4]) assert.equal(S.stepOffset(prev, r), prev);
});

test('parallaxScale: one factor per room, nothing past the cap, order of depth kept', () => {
    assert.equal(S.parallaxScale(320, 320, 0.3), 1, 'a 10-tile room: 160 px x 0.3 is exactly the cap');
    assert.equal(S.parallaxScale(320, 320, 0), 1);
    assert.equal(S.parallaxScale(0, 0, 0.3), 1);
    assert.ok(Math.abs(S.parallaxScale(960, 320, 0.3) - 1 / 3) < 1e-9, 'the larger side counts');
    assert.ok(Math.abs(S.parallaxScale(320, 960, 0.15) - 2 / 3) < 1e-9);
});

test('boundsOf, layerDepth and overlaps', () => {
    assert.deepEqual(S.boundsOf({ x: 10, y: 20 }, 100, 50, false), { x: 10, y: 20, width: 100, height: 50 });
    assert.deepEqual(S.boundsOf({ x: 10, y: 20 }, 100, 50, true), { x: -38, y: -28, width: 196, height: 146 });
    // under every room (room layers are at position.y + 64 + ..., positions can be negative)
    assert.ok(S.layerDepth(7, 1e9) < -1e5 + 64);
    assert.ok(S.layerDepth(0, 0) < S.layerDepth(1, 0), 'listed order back to front');
    assert.ok(S.layerDepth(0, 0) < S.layerDepth(0, 320), 'south room over north on ties');
    assert.ok(S.layerDepth(1, -1e9) > S.layerDepth(0, 1e9), 'list order wins over room position');
    assert.ok(S.overlaps({ x: 0, y: 0, width: 10, height: 10 }, { x: 9, y: 9, width: 5, height: 5 }));
    assert.ok(!S.overlaps({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 5, height: 5 }));
    assert.equal(S.fadeAlpha(100, 0, 200), 0.5);
    assert.equal(S.fadeAlpha(500, 0, 200), 1);
    assert.equal(S.fadeAlpha(-5, 0, 200), 0);
});

// ---- art sets -----------------------------------------------------------------------------------------------------
test('art sets: a room\'s outdoor.surround keys select the set that registers them, and its PNGs exist', async () => {
    const art = await import(join(js, 'systems/art-sets.js'));
    const room = { type: 'room_reception', outdoor: { openSides: ['south'], surround: [{ image: 'test_surround_mid', x: 0, y: 0 }] } };
    assert.deepEqual(art.artSetsForRoom(room), ['test_outdoor_surround']);
    assert.deepEqual(art.artSetsForRoom({ type: 'room_reception', outdoor: { openSides: ['south'] } }), []);
    assert.deepEqual(art.artSetsForRoom({ outdoor: { surround: [null, { image: 5 }] } }), []);
    for (const f of art.ART_SETS.test_outdoor_surround.files) {
        assert.ok(existsSync(join(root, 'public/break_escape/assets', f.url)), f.url);
    }
});

// ---- drawing module against a stand-in scene ------------------------------------------------------------------
function emitter() {
    const h = {};
    return {
        on(ev, fn) { (h[ev] ||= []).push(fn); },
        off(ev, fn) { h[ev] = (h[ev] || []).filter(f => f !== fn); },
        emit(ev, ...a) { for (const fn of [...(h[ev] || [])]) fn(...a); },
        count(ev) { return (h[ev] || []).length; }
    };
}
function fakeScene(textures, sizes) {
    const tex = new Set(textures);
    const images = [];
    const events = emitter();
    const textureEvents = emitter();
    const cam = Object.assign(emitter(), { midPoint: { x: 160, y: 160 }, worldView: { x: -480, y: -200, width: 1280, height: 720 } });
    const scene = {
        images, events, cam, tweens: { add: (cfg) => { scene.tweened = cfg; } },
        cameras: { main: cam },
        textures: Object.assign(textureEvents, { exists: (k) => tex.has(k), _add(k) { tex.add(k); textureEvents.emit('addtexture', k); } }),
        add: {
            image(x, y, key) {
                const [w, h] = sizes[key] || [64, 64];
                const img = {
                    x, y, key, width: w, height: h, depth: 0, visible: true, alpha: 1, scene, origin: null, moves: 0,
                    setOrigin(a, b) { this.origin = [a, b]; return this; }, setDepth(d) { this.depth = d; return this; },
                    setVisible(v) { this.visible = v; return this; }, setAlpha(a) { this.alpha = a; return this; },
                    setPosition(nx, ny) { this.x = nx; this.y = ny; this.moves++; return this; },
                    setDisplaySize() { throw new Error('surround art is never scaled'); },
                    destroy() { this.scene = undefined; }
                };
                images.push(img);
                return img;
            }
        }
    };
    return scene;
}
const ext = [];
globalThis.window = globalThis.window || {};
const mql = { matches: false };   // made once by the module, read each tick
window.matchMedia = () => mql;
window.lightingSystem = { setRoomExtension: (id, e, src) => ext.push([id, e, src]) };
await import(join(js, 'systems/outdoor-surround-layers.js'));
const OS = window.outdoorSurround;

const SIZES = { far: [1088, 768], mid: [288, 192], near: [448, 64] };
const LIST = [
    { image: 'far', x: -1.5, y: -1.5, parallax: 0.3 },
    { image: 'mid', x: 13, y: 12, parallax: 0.15 },
    { image: 'near', x: 0, y: 10 }
];
const mkRoom = () => ({ layers: { quay_ground: { getTileAt() {}, x: 0, visible: false } }, map: { widthInPixels: 320, heightInPixels: 320 } });

test('build: one hidden native-size Image per layer in room.layers, after the tile layers, under every room', () => {
    OS.reset(); ext.length = 0;
    const scene = fakeScene(['far', 'mid', 'near'], SIZES);
    const room = mkRoom();
    window.rooms = { quay: room };
    assert.equal(OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST), 3);
    assert.deepEqual(Object.keys(room.layers), ['quay_ground', 'quay_surround_0', 'quay_surround_1', 'quay_surround_2']);
    const [far, mid, near] = scene.images;
    for (const img of scene.images) { assert.equal(img.visible, false); assert.equal(img.alpha, 0); assert.deepEqual(img.origin, [0, 0]); }
    assert.ok(far.depth < mid.depth && mid.depth < near.depth && near.depth < 0);
    assert.deepEqual([near.x, near.y], [0, 320], 'fixed layer at rest');
    // camera at the room centre: no shift
    assert.deepEqual([far.x, far.y], [-48, -48]);
    // lighting: one 'surround' extension with each layer's bounds, moving ones grown by 48
    const last = ext.at(-1);
    assert.equal(last[0], 'quay'); assert.equal(last[2], 'surround'); assert.equal(last[1].cull, true);
    assert.deepEqual(last[1].rects[0], { x: -96, y: -96, w: 1184, h: 864 });
    assert.deepEqual(last[1].rects[2], { x: 0, y: 320, w: 448, h: 64 });
    assert.equal(scene.events.count('postupdate'), 1);
    assert.equal(scene.cam.count('followupdate'), 1);
});

test('tick: followupdate places parallax layers for this frame, whole px, capped; fixed layers never move', () => {
    OS.reset();
    const scene = fakeScene(['far', 'mid', 'near'], SIZES);
    const room = mkRoom();
    window.rooms = { quay: room };
    OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);
    const [far, mid, near] = scene.images;
    scene.cam.midPoint.x = 260; scene.cam.midPoint.y = 110;   // camera 100 px right, 50 px up of the room centre
    scene.cam.emit('followupdate');
    assert.deepEqual([far.x, far.y], [-48 + 30, -48 - 15]);
    assert.deepEqual([mid.x, mid.y], [416 + 15, 384 - 7]);   // Math.round(-7.5) is -7
    assert.deepEqual([near.x, near.y, near.moves], [0, 320, 0]);
    scene.cam.midPoint.x = 5000;                                // far right of the room centre: capped at 48
    scene.events.emit('postupdate');
    assert.equal(far.x, -48 + 48);
    const d = OS.debug();
    assert.ok(d.ticks.follow >= 1 && d.ticks.post >= 1);
    assert.equal(d.layers[0].offX, 48);
    // off camera: skipped (no position change)
    const moves = far.moves;
    scene.cam.worldView.x = 9000; scene.cam.midPoint.x = 0;
    scene.events.emit('postupdate');
    assert.equal(far.moves, moves);
});

test('reduced motion: layers drawn at rest', () => {
    OS.reset();
    const scene = fakeScene(['far', 'mid', 'near'], SIZES);
    const room = mkRoom();
    window.rooms = { quay: room };
    mql.matches = true;
    try {
        OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);
        scene.cam.midPoint.x = 400;
        scene.cam.emit('followupdate');
        assert.deepEqual([scene.images[0].x, scene.images[0].y], [-48, -48]);
    } finally { mql.matches = false; }
});

test('the in-game steady-picture and atmosphere-off settings hold the layers at rest', () => {
    const settings = [
        [() => { window.lightingSystem = { reducedMotion: true, setRoomExtension() {} }; }, true],
        [() => { window.beRoomLighting = 'steady'; }, true],
        [() => { window.atmosphere = { effectiveLevel: () => 'off' }; }, true],
        [() => { window.atmosphere = { effectiveLevel: () => 'reduced' }; }, false]
    ];
    const lighting = window.lightingSystem;
    for (const [set, still] of settings) {
        OS.reset();
        const scene = fakeScene(['far', 'mid', 'near'], SIZES);
        const room = mkRoom();
        window.rooms = { quay: room };
        try {
            set();
            OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);
            scene.cam.midPoint.x = 260;
            scene.cam.emit('followupdate');
            assert.equal(scene.images[0].x, still ? -48 : -18, String(set));
        } finally {
            window.lightingSystem = lighting; delete window.beRoomLighting; delete window.atmosphere; OS.reset();
        }
    }
});

test('a missing texture warns once, then fades in when it arrives, only if the room is revealed', () => {
    OS.reset();
    const scene = fakeScene(['near'], SIZES);
    const room = mkRoom();
    window.rooms = { quay: room };
    const warns = [];
    const ow = console.warn; console.warn = (m) => warns.push(m);
    try {
        assert.equal(OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST), 1);
        OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);    // a rebuild does not warn again
    } finally { console.warn = ow; }
    assert.equal(warns.length, 2, 'one per key');
    assert.deepEqual(OS.debug().pending.map(p => p.key), ['far', 'mid']);
    room.layers.quay_ground.visible = true;                    // revealed
    scene.textures._add('far');
    const far = scene.images.at(-1);
    assert.equal(far.key, 'far');
    assert.equal(far.visible, true);
    assert.equal(far.alpha, 0);
    assert.equal(scene.tweened.alpha, 1, 'fades in');
    assert.ok(room.layers.quay_surround_0 === far);
    room.layers.quay_ground.visible = false;                   // hidden: left for revealRoom
    scene.textures._add('mid');
    assert.equal(scene.images.at(-1).visible, false);
    // a discarded room does not get late art
    OS.reset();
    const room2 = mkRoom(); window.rooms = { quay: room2 };
    const s2 = fakeScene([], SIZES);
    OS.build(s2, 'quay', room2, { x: 0, y: 0 }, LIST);
    window.rooms = {};
    s2.textures._add('far');
    assert.equal(s2.images.length, 0);
});

test('destroyed layers are pruned and their extension cleared; reset removes listeners and extensions', () => {
    OS.reset(); ext.length = 0;
    const scene = fakeScene(['far', 'mid', 'near'], SIZES);
    const room = mkRoom();
    window.rooms = { quay: room };
    OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);
    scene.images.forEach(i => i.destroy());
    scene.events.emit('postupdate');
    assert.deepEqual(ext.at(-1), ['quay', null, 'surround']);
    assert.equal(OS.debug().layers.length, 0);
    OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);
    ext.length = 0;
    OS.reset();
    assert.deepEqual(ext, [['quay', null, 'surround']]);
    assert.equal(scene.events.count('postupdate'), 0);
    assert.equal(scene.cam.count('followupdate'), 0);
    assert.equal(scene.textures.count('addtexture'), 0);
});

test('a new lighting system gets the extensions again', () => {
    OS.reset();
    const scene = fakeScene(['far', 'mid', 'near'], SIZES);
    const room = mkRoom();
    window.rooms = { quay: room };
    OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);
    const calls = [];
    window.lightingSystem = { setRoomExtension: (...a) => calls.push(a) };
    scene.events.emit('postupdate');
    assert.equal(calls.length, 1);
    assert.equal(calls[0][2], 'surround');
    scene.events.emit('postupdate');
    assert.equal(calls.length, 1, 'once per new reference');
    OS.reset();
});

test('no surround: build draws nothing and adds no listeners', () => {
    OS.reset();
    const scene = fakeScene([], SIZES);
    const room = mkRoom();
    assert.equal(OS.build(scene, 'quay', room, { x: 0, y: 0 }, []), 0);
    assert.equal(OS.build(scene, 'quay', room, { x: 0, y: 0 }, undefined), 0);
    assert.equal(scene.events.count('postupdate'), 0);
    assert.deepEqual(Object.keys(room.layers), ['quay_ground']);
});

test('a big room: the offset keeps growing right to the edge, never past 48, the far layer furthest', () => {
    OS.reset();
    const scene = fakeScene(['far', 'mid', 'near'], SIZES);
    const room = { layers: {}, map: { widthInPixels: 960, heightInPixels: 320 } };
    window.rooms = { quay: room };
    OS.build(scene, 'quay', room, { x: 0, y: 0 }, LIST);
    const offs = [];
    for (let cam = 480; cam <= 960; cam += 120) {
        scene.cam.midPoint.x = cam; scene.cam.emit('followupdate');
        offs.push(OS.debug().layers.map(l => l.offX));
    }
    assert.deepEqual(offs, [[0, 0, 0], [12, 6, 0], [24, 12, 0], [36, 18, 0], [48, 24, 0]]);
    // a late layer takes the factor from the whole list, not only from what has loaded
    OS.reset();
    const late = fakeScene(['mid'], SIZES);
    const room2 = { layers: {}, map: room.map };
    window.rooms = { quay: room2 };
    const ow = console.warn; console.warn = () => {};
    try { OS.build(late, 'quay', room2, { x: 0, y: 0 }, LIST); } finally { console.warn = ow; }
    assert.ok(Math.abs(OS.debug().layers[0].parallax - 0.05) < 1e-9);
    OS.reset();
});

// ---- the real room dormancy -------------------------------------------------------------------------------------
test('dormancy: a layer whose top-left lies in a sleeping neighbour stays with its own room', async () => {
    const { createRoomDormancy } = await import(join(js, 'systems/room-dormancy.js'));
    OS.reset();
    const scene = fakeScene(['far', 'mid', 'near'], SIZES);
    scene.cameras.main.id = 1;
    const added = [];
    scene.children = { list: scene.images };
    scene.sys = { events: { on: (ev, fn) => { if (ev === 'addedtoscene') added.push(fn); } } };
    const image = scene.add.image;
    scene.add.image = (...a) => {
        const img = Object.assign(image(...a), { active: true, cameraFilter: 0, scrollFactorX: 1, scrollFactorY: 1 });
        for (const fn of added) fn(img);
        return img;
    };
    // 'quay' at (0,0); its far layer starts at (-48,-48), inside neighbour 'b'
    const quay = mkRoom();
    const b = { position: { x: -320, y: -320 }, layers: {}, objects: {}, doorSprites: [] };
    const win = {
        game: { scene: { scenes: [scene] } },
        rooms: { quay: Object.assign(quay, { position: { x: 0, y: 0 } }), b },
        roomOwnsPoint: (id, x, y) => { const p = win.rooms[id].position; return x >= p.x && x < p.x + 320 && y >= p.y && y < p.y + 320; }
    };
    const d = createRoomDormancy({ win });
    window.roomDormancy = d;
    window.rooms = win.rooms;
    const hidden = () => scene.images.map(i => i.cameraFilter & 1);
    try {
        // the quay awake beside a preview of b
        OS.build(scene, 'quay', quay, { x: 0, y: 0 }, LIST);
        d.beginBuild('b');
        const prop = scene.add.image(-20, -20, 'near');   // untagged, in b: hidden as before
        d.sweep();
        d.endBuild('b');
        assert.equal(d.isDormant('b'), true);
        assert.equal(prop.cameraFilter & 1, 1);
        assert.deepEqual(hidden().slice(0, 3), [0, 0, 0], 'the awake room keeps its scenery');
        d.wake('b');

        // the quay itself previewed while b is awake: all its layers sleep with it, through the queue and endBuild
        OS.reset();
        scene.images.length = 0;
        for (const k of Object.keys(quay.layers)) if (k.includes('surround')) delete quay.layers[k];
        d.beginBuild('quay');
        OS.build(scene, 'quay', quay, { x: 0, y: 0 }, LIST);
        d.sweep();
        d.endBuild('quay');
        assert.deepEqual(hidden(), [1, 1, 1]);
        d.wake('quay');
        assert.deepEqual(hidden(), [0, 0, 0]);
    } finally { delete window.roomDormancy; OS.reset(); }
});

// ---- rooms.js wiring ------------------------------------------------------------------------------------------
test('rooms.js: surround read from the full room data first, built after the backdrop, reset with the outdoor state', () => {
    const src = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    assert.match(src, /surround: Array\.isArray\(roomData\?\.outdoor\?\.surround\) \? roomData\.outdoor\.surround/);
    const guards = src.slice(src.indexOf('function buildOutdoorGuards'), src.indexOf('function releaseOutdoorJoinGuards'));
    assert.ok(guards.indexOf('_backdrop') < guards.indexOf('outdoorSurround?.build'), 'after the backdrop');
    const reset = src.slice(src.indexOf('function resetOutdoorState'), src.indexOf('function northOpenAt'));
    assert.match(reset, /outdoorSurround\?\.reset\?\.\(\)/);
    assert.doesNotMatch(src, /import .*outdoor-surround/, 'no new import in rooms.js (test harness copy lists)');
    assert.match(readFileSync(join(js, 'main.js'), 'utf8'), /import '\.\/systems\/outdoor-surround-layers\.js'/);
});
