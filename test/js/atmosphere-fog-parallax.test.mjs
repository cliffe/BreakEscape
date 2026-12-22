// Fog parallax (systems/atmosphere/fog-parallax.js): rect reading, factor and clamp maths, build and update with a fake scene.
// Run with: node test/js/atmosphere-fog-parallax.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { registry } from '../../public/break_escape/js/systems/atmosphere/registry.js';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

let def = null;
const real = registry.registerEffect;
registry.registerEffect = (id, d) => { if (id === 'fogParallax') def = d; return real(id, d); };
globalThis.window = { rooms: { a: { map: { widthInPixels: 320, heightInPixels: 256 }, position: { x: 1000, y: 500 } } } };
const mod = await import('../../public/break_escape/js/systems/atmosphere/fog-parallax.js');
registry.registerEffect = real;

function chain(o) {
    return new Proxy(o, { get: (t, k) => (k in t ? t[k] : (...a) => { if (String(k).startsWith('set')) { t['_' + String(k).slice(3)] = a[0]; } return t.__self; }) });
}
function fakeScene() {
    const made = [];
    const textures = new Set();
    const cam = { scrollX: 100, scrollY: 50, worldView: { x: 0, y: 0, right: 5000, bottom: 5000 } };
    const scene = {
        cameras: { main: cam },
        textures: {
            exists: (k) => textures.has(k),
            createCanvas: (k, w, h) => {
                textures.add(k);
                return { getContext: () => ({ createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4) }), putImageData() {} }), refresh() {}, setFilter() {} };
            },
        },
        add: {
            tileSprite: (x, y, w, h, key) => {
                const s = { x, y, w, h, key, visible: true, tilePositionX: 0, tilePositionY: 0, destroyed: false };
                const p = new Proxy(s, { get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'setDepth') t.depth = a[0]; if (k === 'setVisible') t.visible = a[0]; if (k === 'setAlpha') t.alpha = a[0]; if (k === 'setTint') t.tint = a[0]; return p; }), set: (t, k, v) => { t[k] = v; return true; } });
                s.destroy = () => { s.destroyed = true; };
                s.setVisible = (v) => { s.visible = v; return p; };
                made.push(s);
                return p;
            },
        },
    };
    return { scene, made, cam, textures };
}
function ctxFor(scene, scenario, cfg, reduced = false) {
    const objs = [], keys = [];
    return { scene, roomId: 'a', cfg, scenario, reduced, track: (o) => { objs.push(o); return true; }, trackTexture: (k) => { keys.push(k); return k; }, objs, keys };
}
const scen = (fog) => ({ rooms: { a: { lighting: fog === undefined ? {} : { fog } } } });

test('layerCount defaults to 2 and clamps 1..3', () => {
    assert.equal(mod.layerCount(true), 2);
    assert.equal(mod.layerCount({}), 2);
    assert.equal(mod.layerCount({ layers: 3 }), 3);
    assert.equal(mod.layerCount({ layers: 9 }), 3);
    assert.equal(mod.layerCount({ layers: 0 }), 1);
});

test('layerOffset is (scroll - anchor) * (k - 1) and clamps at 6 px', () => {
    assert.ok(Math.abs(mod.layerOffset(110, 100, 0.9) + 1) < 1e-9);
    assert.equal(mod.layerOffset(100, 100, 0.8) + 0, 0);
    assert.equal(mod.layerOffset(300, 100, 0.9), -6);
    assert.equal(mod.layerOffset(-300, 100, 0.9), 6);
    assert.equal(mod.layerOffset(1e6, 0, 0.78), -6);
});

test('layer factors are below 1 and one per layer', () => {
    for (let n = 1; n <= 3; n++) { const k = mod.layerFactors(n); assert.equal(k.length, n); assert.ok(k.every(v => v > 0 && v < 1)); }
});

test('fogRectsFor: no block none, no rects whole room, rects clamped to the room and capped at 8', () => {
    assert.deepEqual(mod.fogRectsFor(undefined, 320, 256), []);
    assert.deepEqual(mod.fogRectsFor({ color: '#fff' }, 320, 256), [{ x: 0, y: 0, w: 320, h: 256 }]);
    assert.deepEqual(mod.fogRectsFor({ rects: [[2, 1, 4, 2]] }, 320, 256), [{ x: 64, y: 32, w: 128, h: 64 }]);
    assert.deepEqual(mod.fogRectsFor({ rects: [[8, 6, 10, 10]] }, 320, 256), [{ x: 256, y: 192, w: 64, h: 64 }]);
    assert.deepEqual(mod.fogRectsFor({ rects: [[0, 0, 0, 3], 'x', [1, 2]] }, 320, 256), []);
    assert.equal(mod.fogRectsFor({ rects: Array.from({ length: 12 }, () => [0, 0, 1, 1]) }, 320, 256).length, 8);
});

test('fogTilePixels uses at most 4 alpha steps, is white, and is deterministic', () => {
    const a = mod.fogTilePixels(1), b = mod.fogTilePixels(1);
    assert.deepEqual(a, b);
    const steps = new Set();
    for (let i = 0; i < a.length; i += 4) { steps.add(a[i + 3]); assert.equal(a[i], 255); }
    assert.ok(steps.size <= 4 && steps.size >= 2, [...steps].join());
    assert.notDeepEqual(a, mod.fogTilePixels(2));
});

test('build: layers sit inside the room rect at the fog depth, one texture each, tracked', () => {
    const { scene, made } = fakeScene();
    const ctx = ctxFor(scene, scen({ rects: [[1, 1, 4, 2]], alpha: 0.2 }), { layers: 3 });
    const st = def.build('a', { layers: 3 }, ctx);
    assert.equal(st.layers.length, 3);
    assert.equal(ctx.keys.length, 3);
    assert.equal(ctx.objs.length, 3);
    for (const s of made) {
        assert.equal(s.x, 1032); assert.equal(s.y, 532); assert.equal(s.w, 128); assert.equal(s.h, 64);
        assert.equal(s.depth, LIGHT_DEPTH - 0.4);
    }
    assert.ok(mod.FOG_PARALLAX_DEPTH > LIGHT_DEPTH - 0.5 && mod.FOG_PARALLAX_DEPTH < LIGHT_DEPTH);
});

test('build: a room with no fog block builds no layers and no textures', () => {
    const { scene, made } = fakeScene();
    const ctx = ctxFor(scene, scen(undefined), { layers: 2 });
    const st = def.build('a', { layers: 2 }, ctx);
    assert.equal(st.layers.length, 0);
    assert.equal(made.length, 0);
    assert.equal(ctx.keys.length, 0);
    def.update(0, 33, new Map([['a', { state: st, ctx }]]));   // must not throw
});

test('build: a fog block without rects covers the whole room', () => {
    const { scene, made } = fakeScene();
    def.build('a', { layers: 1 }, ctxFor(scene, scen({}), { layers: 1 }));
    assert.equal(made.length, 1);
    assert.equal(made[0].w, 320); assert.equal(made[0].h, 256);
});

test('update: after a 200 px pan every layer is within 6 px of its anchor and the sprite does not move', () => {
    const { scene, made, cam } = fakeScene();
    const ctx = ctxFor(scene, scen({ rects: [[0, 0, 10, 8]] }), { layers: 3 });
    const st = def.build('a', { layers: 3 }, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    def.update(0, 33, rooms);
    cam.scrollX += 200; cam.scrollY += 200;
    def.update(33, 33, rooms);
    for (const L of st.layers) {
        assert.ok(Math.abs(L.offX) <= 6 && Math.abs(L.offY) <= 6);
        assert.equal(L.spr.x, 1000); assert.equal(L.spr.y, 500);
        assert.ok(Number.isInteger(L.spr.tilePositionX));
    }
    assert.ok(st.layers.some(L => Math.abs(L.offX) === 6));
});

test('update: layers hide when their rect is off screen, and freeze under reduced motion', () => {
    const { scene, cam } = fakeScene();
    const ctx = ctxFor(scene, scen({}), { layers: 1 }, true);
    const st = def.build('a', { layers: 1 }, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    def.update(0, 1000, rooms);
    assert.equal(st.layers[0].drift, 0);
    ctx.reduced = false;
    def.update(0, 1000, rooms);
    assert.ok(st.layers[0].drift > 0);
    cam.worldView = { x: 0, y: 0, right: 100, bottom: 100 };
    def.update(0, 33, rooms);
    assert.equal(st.layers[0].spr.visible, false);
});
