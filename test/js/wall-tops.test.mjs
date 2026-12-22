// Wall tops wiring (systems/wall-tops.js) against a fake Phaser texture manager. Run with: node test/js/wall-tops.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { decodePng } from './helpers/png-decode.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const { createWallTops, seedFor, parseSpec, resolveSpec, tintPalette, cacheKey } =
    await import('../../public/break_escape/js/systems/wall-tops.js');
const { paletteFor, detectBand, inBand } = await import('../../public/break_escape/js/systems/wall-top-patterns.js');

const roomsDir = join(here, '../../public/break_escape/assets/tiles/rooms');
const sheets = {};
const sheet = (name) => (sheets[name] ??= decodePng(join(roomsDir, name + '.png')));

// A canvas texture whose 2D context copies pixels in and out like a browser canvas.
function fakeCanvasTexture(w, h, counters) {
    let buf = new Uint8ClampedArray(w * h * 4);
    const context = {
        drawImage(img) { buf = new Uint8ClampedArray(img.data); },
        getImageData() { counters.reads++; return { data: new Uint8ClampedArray(buf), width: w, height: h }; },
        putImageData(img) { buf = new Uint8ClampedArray(img.data); },
    };
    return { context, refresh() { this.refreshed = true; }, setFilter(f) { this.filter = f; }, pixels: () => buf, getSourceImage: () => ({ width: w, height: h, data: buf }) };
}

function fakeScene(names) {
    const store = new Map();
    for (const n of names) { const s = sheet(n); store.set(n, { getSourceImage: () => ({ width: s.width, height: s.height, data: s.data }) }); }
    const listeners = {};
    const counters = { reads: 0, created: 0, removed: [] };
    return {
        counters,
        store,
        textures: {
            exists: (k) => store.has(k),
            get: (k) => store.get(k),
            createCanvas(k, w, h) { counters.created++; const t = fakeCanvasTexture(w, h, counters); store.set(k, t); return t; },
            remove(k) { counters.removed.push(k); store.delete(k); },
        },
        sys: {},
        events: { once(ev, fn) { (listeners[ev] ??= []).push(fn); } },
        emit(ev) { const l = listeners[ev] || []; listeners[ev] = []; l.forEach(fn => fn()); },
        listeners,
    };
}

function setup({ scenario, names = ['room_eh_lodge_undercroft', 'room_eh_lodge_foyer', 'room_eh_lodge_library'] } = {}) {
    const scene = fakeScene(names);
    const warnings = [];
    const wt = createWallTops({ getScene: () => scene, getScenario: () => scenario, warn: (m) => warnings.push(m) });
    return { scene, warnings, wt };
}

const isNearWhite = (d, i) => d[i + 3] === 255 && Math.min(d[i], d[i + 1], d[i + 2]) >= 240;
const tones = (pal) => new Set(Object.values(pal).map(c => c.join(',')));

test('parseSpec: string, object, bad tint dropped, junk is null', () => {
    assert.deepEqual(parseSpec('oak'), { material: 'oak', tint: null });
    assert.deepEqual(parseSpec({ material: 'stone', tint: '#8A9A96' }), { material: 'stone', tint: '#8a9a96' });
    assert.deepEqual(parseSpec({ material: 'stone', tint: 'red' }), { material: 'stone', tint: null });
    for (const v of [null, undefined, '', 7, [], {}, { material: 3 }, { tint: '#ffffff' }]) assert.equal(parseSpec(v), null);
});

test('resolveSpec: a room value beats the top level; the top level fills in; none is null', () => {
    const sc = { wallTop: 'oak', rooms: { a: { wallTop: 'stone' }, b: {} } };
    assert.equal(resolveSpec(sc, 'a').material, 'stone');
    assert.equal(resolveSpec(sc, 'b').material, 'oak');
    assert.equal(resolveSpec({ rooms: { a: {} } }, 'a'), null);
});

test('seedFor is stable per room id and differs between rooms', () => {
    assert.equal(seedFor('cellar'), seedFor('cellar'));
    assert.notEqual(seedFor('cellar'), seedFor('cellar2'));
    assert.ok(Number.isInteger(seedFor('x')) && seedFor('x') >= 0);
});

test('tintPalette multiplies every tone; no tint returns the palette', () => {
    const pal = { a: [200, 100, 50], b: [10, 20, 30] };
    assert.deepEqual(tintPalette(pal, '#808080'), { a: [100, 50, 25], b: [5, 10, 15] });
    assert.equal(tintPalette(pal, null), pal);
});

test('textureFor paints the room sheet once and returns the cached key while the texture exists', () => {
    const { scene, wt } = setup({ scenario: { rooms: { cellar: { type: 'room_eh_lodge_undercroft', wallTop: 'stone' } } } });
    const k = wt.textureFor('cellar', 'room_eh_lodge_undercroft');
    assert.equal(k, cacheKey('room_eh_lodge_undercroft', 'stone', null, seedFor('cellar')));
    assert.ok(scene.textures.exists(k));
    assert.equal(scene.store.get(k).filter, 1, 'nearest filter');
    assert.equal(wt.textureFor('cellar', 'room_eh_lodge_undercroft'), k);
    assert.equal(scene.counters.created, 1);
    assert.equal(scene.counters.reads, 1);
    // The band is painted, the rest of the sheet is the original.
    const src = sheet('room_eh_lodge_undercroft'), out = scene.store.get(k).pixels();
    const band = detectBand(src.data, src.width, src.height);
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
        const i = (y * src.width + x) * 4;
        if (inBand(band, x, y)) assert.ok(!isNearWhite(out, i), `white at ${x},${y}`);
        else if (!isNearWhite(src.data, i)) assert.equal(out[i] + ',' + out[i + 1] + ',' + out[i + 2], src.data[i] + ',' + src.data[i + 1] + ',' + src.data[i + 2]);
    }
});

test('no wallTop anywhere, another tileset, or a missing sheet texture: null and nothing made', () => {
    const { scene, wt } = setup({ scenario: { rooms: { a: { type: 'room_eh_lodge_foyer' }, b: { type: 'room_eh_lodge_foyer', wallTop: 'oak' }, c: { type: 'room_missing', wallTop: 'oak' } } } });
    assert.equal(wt.textureFor('a', 'room_eh_lodge_foyer'), null);
    assert.equal(wt.textureFor('b', 'room14'), null, 'shared atlas left alone');
    assert.equal(wt.textureFor('c', 'room_missing'), null);
    assert.equal(wt.textureFor('nope', 'room_eh_lodge_foyer'), null);
    assert.equal(scene.counters.created, 0);
});

test('no scene or scenario yet: null, no throw', () => {
    const wt = createWallTops({ getScene: () => null, getScenario: () => null });
    assert.equal(wt.textureFor('a', 'x'), null);
});

test('per-room wallTop beats the top level', () => {
    const { scene, wt } = setup({ scenario: { wallTop: 'oak', rooms: { a: { type: 'room_eh_lodge_foyer', wallTop: 'plank' }, b: { type: 'room_eh_lodge_library' } } } });
    assert.match(wt.textureFor('a', 'room_eh_lodge_foyer'), /__wt_plank_none_/);
    assert.match(wt.textureFor('b', 'room_eh_lodge_library'), /__wt_oak_none_/);
    assert.equal(scene.counters.created, 2);
});

test('an unknown or unbuilt material falls back to stone with one warning per material', () => {
    const { warnings, wt } = setup({ scenario: { rooms: {
        a: { type: 'room_eh_lodge_foyer', wallTop: 'velvet' }, b: { type: 'room_eh_lodge_library', wallTop: 'velvet' },
        c: { type: 'room_eh_lodge_undercroft', wallTop: 'iron' } } } });
    assert.match(wt.textureFor('a', 'room_eh_lodge_foyer'), /__wt_stone_/);
    assert.match(wt.textureFor('b', 'room_eh_lodge_library'), /__wt_stone_/);
    assert.match(wt.textureFor('c', 'room_eh_lodge_undercroft'), /__wt_stone_/);
    assert.equal(warnings.length, 2, warnings.join('\n'));
    assert.match(warnings[0], /velvet.*stone/);
    assert.match(warnings[1], /iron.*stone/);
});

test('cache key per (sheet, material, tint, seed): two rooms on one sheet get two textures, a tint its own', () => {
    const { scene, wt } = setup({ scenario: { rooms: {
        a: { type: 'room_eh_lodge_foyer', wallTop: 'stone' }, b: { type: 'room_eh_lodge_foyer', wallTop: 'stone' },
        c: { type: 'room_eh_lodge_foyer', wallTop: { material: 'stone', tint: '#8a9a96' } } } } });
    const ka = wt.textureFor('a', 'room_eh_lodge_foyer'), kb = wt.textureFor('b', 'room_eh_lodge_foyer'), kc = wt.textureFor('c', 'room_eh_lodge_foyer');
    assert.equal(new Set([ka, kb, kc]).size, 3);
    assert.match(kc, /__wt_stone_8a9a96_/);
    assert.notDeepEqual(scene.store.get(ka).pixels(), scene.store.get(kb).pixels(), 'per-room seed changes the layout');
});

test('a tint multiplies the palette', () => {
    const tint = '#8a9a96';
    const { scene, wt } = setup({ scenario: { rooms: { a: { type: 'room_eh_lodge_foyer', wallTop: { material: 'oak', tint } } } } });
    const k = wt.textureFor('a', 'room_eh_lodge_foyer');
    const src = sheet('room_eh_lodge_foyer'), out = scene.store.get(k).pixels();
    const band = detectBand(src.data, src.width, src.height);
    const allowed = tones(tintPalette(paletteFor('oak', src.data, src.width, src.height, band), tint));
    const i = (5 * src.width + 100) * 4;
    assert.ok(allowed.has(`${out[i]},${out[i + 1]},${out[i + 2]}`));
});

test('a sheet with no band is cached as null: read once, no texture left', () => {
    const { scene, wt } = setup({ scenario: { rooms: { q: { type: 'flat', wallTop: 'stone' } } }, names: [] });
    const flat = new Uint8ClampedArray(64 * 64 * 4).fill(90);
    scene.store.set('flat', { getSourceImage: () => ({ width: 64, height: 64, data: flat }) });
    assert.equal(wt.textureFor('q', 'flat'), null);
    assert.equal(wt.textureFor('q', 'flat'), null);
    assert.equal(scene.counters.reads, 1);
    assert.equal(scene.store.size, 1, 'the canvas made for the attempt is removed');
});

test('a texture removed by someone else is rebuilt, not returned stale', () => {
    const { scene, wt } = setup({ scenario: { rooms: { a: { type: 'room_eh_lodge_foyer', wallTop: 'oak' } } } });
    const k = wt.textureFor('a', 'room_eh_lodge_foyer');
    scene.store.delete(k);
    assert.equal(wt.textureFor('a', 'room_eh_lodge_foyer'), k);
    assert.ok(scene.textures.exists(k));
    assert.equal(scene.counters.created, 2);
});

test('createCanvas failing gives null', () => {
    const { scene, wt } = setup({ scenario: { rooms: { a: { type: 'room_eh_lodge_foyer', wallTop: 'oak' } } } });
    scene.textures.createCanvas = () => null;
    assert.equal(wt.textureFor('a', 'room_eh_lodge_foyer'), null);
});

test('scene shutdown removes every texture made and clears the cache; one listener per scene', () => {
    const { scene, wt } = setup({ scenario: { rooms: { a: { type: 'room_eh_lodge_foyer', wallTop: 'oak' }, b: { type: 'room_eh_lodge_library', wallTop: 'plank' } } } });
    const ka = wt.textureFor('a', 'room_eh_lodge_foyer'), kb = wt.textureFor('b', 'room_eh_lodge_library');
    assert.equal(scene.listeners.shutdown.length, 1);
    scene.emit('shutdown');
    assert.ok(!scene.textures.exists(ka) && !scene.textures.exists(kb));
    assert.equal(wt._cache.size, 0);
    assert.equal(wt._made.size, 0);
    assert.ok(scene.textures.exists('room_eh_lodge_foyer'), 'the original sheet stays');
});

// window.game is the Phaser.Game (global textures and events, no sys) until create() ends, then the Scene.
function gameThenScene(scenario) {
    const scene = fakeScene(['room_eh_lodge_foyer', 'room_eh_lodge_library']);
    const game = { textures: scene.textures, events: { once() {} } };
    let current = game;
    const wt = createWallTops({ getScene: () => current, getScenario: () => scenario, warn: () => {} });
    return { scene, game, wt, switchToScene: () => { current = scene; } };
}
const twoRooms = { rooms: { a: { type: 'room_eh_lodge_foyer', wallTop: 'oak' }, b: { type: 'room_eh_lodge_library', wallTop: 'plank' } } };

test('first room built with the Scene passed in while getScene() is still the Game: its key survives the next room', () => {
    const { scene, wt, switchToScene } = gameThenScene(twoRooms);
    const ka = wt.textureFor('a', 'room_eh_lodge_foyer', scene);
    assert.ok(ka && scene.textures.exists(ka));
    switchToScene();
    const kb = wt.textureFor('b', 'room_eh_lodge_library', scene);
    assert.ok(kb);
    assert.ok(scene.textures.exists(ka), 'the first room sheet is still there');
    assert.equal(scene.listeners.shutdown.length, 1);
    scene.emit('shutdown');
    assert.ok(!scene.textures.exists(ka) && !scene.textures.exists(kb));
});

test('a Game-like object (no sys) is never hooked or painted on', () => {
    const { scene, wt, switchToScene } = gameThenScene(twoRooms);
    assert.equal(wt.textureFor('a', 'room_eh_lodge_foyer'), null);
    assert.equal(scene.counters.created, 0);
    switchToScene();
    assert.ok(wt.textureFor('a', 'room_eh_lodge_foyer'));
});

test('a three-room stacked strip: each sheet carries only its own material, no white stripe inside a room', () => {
    const names = ['room_lodge_undercroft_w', 'room_lodge_undercroft', 'room_lodge_undercroft_e'];
    const mats = ['stone', 'oak', 'plank'];
    const rooms = Object.fromEntries(names.map((n, i) => [`r${i}`, { type: n, wallTop: mats[i] }]));
    const { scene, wt } = setup({ scenario: { rooms }, names });
    names.forEach((n, i) => {
        const k = wt.textureFor(`r${i}`, n);
        assert.ok(k, n);
        const src = sheet(n), out = scene.store.get(k).pixels();
        const band = detectBand(src.data, src.width, src.height);
        const own = tones(paletteFor(mats[i], src.data, src.width, src.height, band));
        for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
            const p = (y * src.width + x) * 4;
            if (!inBand(band, x, y) || !isNearWhite(src.data, p)) continue;
            assert.ok(own.has(`${out[p]},${out[p + 1]},${out[p + 2]}`), `${n} ${x},${y} is not ${mats[i]}`);
        }
    });
});

test('every lodge sheet takes a wall top through textureFor', () => {
    const names = readdirSync(roomsDir).filter(f => /^room_(eh_)?lodge_.*\.png$/.test(f)).map(f => f.replace(/\.png$/, ''));
    const rooms = Object.fromEntries(names.map(n => [n, { type: n }]));
    const { wt } = setup({ scenario: { wallTop: 'oak', rooms }, names });
    for (const n of names) assert.ok(wt.textureFor(n, n), n);
});
