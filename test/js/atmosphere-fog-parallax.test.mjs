// Fog parallax (systems/atmosphere/fog-parallax.js): rect reading, offset and opacity maths, feathered pixels,
// build and update with a fake scene, lighting variants.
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

function fakeScene() {
    const made = [];
    const textures = new Map();
    const removed = [];
    const cam = { scrollX: 1100, scrollY: 550, worldView: { x: 1100, y: 550, right: 1500, bottom: 850 } };
    const scene = {
        cameras: { main: cam },
        textures: {
            exists: (k) => textures.has(k),
            remove: (k) => { textures.delete(k); removed.push(k); },
            createCanvas: (k, w, h) => {
                textures.set(k, { w, h });
                return { getContext: () => ({ createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4) }), putImageData() {} }), refresh() {}, setFilter() {} };
            },
        },
        add: {
            image: (x, y, key) => {
                const s = { x, y, key, visible: true, destroyed: false, crops: 0 };
                const p = new Proxy(s, {
                    get: (t, k) => (k in t ? t[k] : (...a) => {
                        if (k === 'setDepth') t.depth = a[0];
                        if (k === 'setVisible') t.visible = a[0];
                        if (k === 'setAlpha') t.alpha = a[0];
                        if (k === 'setTint') t.tint = a[0];
                        if (k === 'setPosition') { t.x = a[0]; t.y = a[1]; }
                        if (k === 'setCrop') { t.crop = a; t.crops++; }
                        return p;
                    }),
                });
                s.destroy = () => { s.destroyed = true; };
                made.push(s);
                return p;
            },
        },
    };
    return { scene, made, cam, textures, removed };
}
function ctxFor(scene, scenario, cfg) {
    const objs = [], keys = [];
    return { scene, roomId: 'a', cfg, scenario, track: (o) => { objs.push(o); return true; }, trackTexture: (k) => { keys.push(k); return k; }, objs, keys };
}
const scen = (fog) => ({ rooms: { a: { lighting: fog === undefined ? {} : { fog } } } });

test('layerCount defaults to 2 and clamps 1..3', () => {
    assert.equal(mod.layerCount(true), 2);
    assert.equal(mod.layerCount({}), 2);
    assert.equal(mod.layerCount({ layers: 3 }), 3);
    assert.equal(mod.layerCount({ layers: 9 }), 3);
    assert.equal(mod.layerCount({ layers: 0 }), 1);
});

test('layer factors are below 1, one per layer; amplitudes grow with depth and top out at 6 px', () => {
    for (let n = 1; n <= 3; n++) {
        const k = mod.layerFactors(n), a = mod.layerAmps(n);
        assert.equal(k.length, n); assert.equal(a.length, n);
        assert.ok(k.every(v => v > 0 && v < 1));
        assert.ok(Math.abs(Math.max(...a) - 6) < 1e-9);
        for (let i = 1; i < n; i++) assert.ok(a[i] > a[i - 1]);
    }
});

test('layerOffset maps the whole travel past the room onto +amp..-amp and never exceeds 6', () => {
    assert.equal(mod.layerOffset(0, 0, 1000, 6), 6);
    assert.equal(mod.layerOffset(500, 0, 1000, 6), 0);
    assert.equal(mod.layerOffset(1000, 0, 1000, 6), -6);
    assert.equal(mod.layerOffset(-50, 0, 1000, 6), 6);
    assert.equal(mod.layerOffset(5000, 0, 1000, 6), -6);
    assert.equal(mod.layerOffset(5, 10, 10, 6), 0);
    // not saturated after 60 px of travel: still well inside the range
    assert.ok(Math.abs(mod.layerOffset(560, 0, 1000, 6)) < 1);
    for (let s = -200; s < 1300; s += 7) assert.ok(Math.abs(mod.layerOffset(s, 0, 1000, 6)) <= 6);
});

test('the layers together add at most 0.25 whatever the stock alpha and layer count', () => {
    for (let n = 1; n <= 3; n++) {
        for (let stock = 0; stock <= 0.5001; stock += 0.01) {
            const a = mod.layerAlpha(stock, n);
            assert.ok(a >= 0);
            assert.ok(mod.totalAlpha(a, n) <= mod.TOTAL_ALPHA_CAP + 1e-9, `n ${n} stock ${stock}`);
        }
    }
    assert.ok(Math.abs(mod.totalAlpha(mod.layerAlpha(0.5, 3), 3) - 0.25) < 1e-9);
    assert.ok(Math.abs(mod.layerAlpha(0.18, 2) - 0.126) < 1e-9);   // default fog stays under the cap untouched
});

test('fogRectsFor: no block none, no rects whole room, rects clamped to the room and capped at 8', () => {
    assert.deepEqual(mod.fogRectsFor(undefined, 320, 256), []);
    assert.deepEqual(mod.fogRectsFor({ color: '#fff' }, 320, 256), [{ x: 0, y: 0, w: 320, h: 256 }]);
    assert.deepEqual(mod.fogRectsFor({ rects: [[2, 1, 4, 2]] }, 320, 256), [{ x: 64, y: 32, w: 128, h: 64 }]);
    assert.deepEqual(mod.fogRectsFor({ rects: [[8, 6, 10, 10]] }, 320, 256), [{ x: 256, y: 192, w: 64, h: 64 }]);
    assert.deepEqual(mod.fogRectsFor({ rects: [[0, 0, 0, 3], 'x', [1, 2]] }, 320, 256), []);
    assert.equal(mod.fogRectsFor({ rects: Array.from({ length: 12 }, () => [0, 0, 1, 1]) }, 320, 256).length, 8);
});

const alphaAt = (px, W, x, y) => px[(y * W + x) * 4 + 3];

test('fogRectPixels: white, at most 4 alpha steps, deterministic; soft edges fade to nothing, wall edges stay full', () => {
    const w = 128, h = 64, P = mod.PAD, W = w + 2 * P;
    const soft = mod.fogRectPixels(1, w, h, {});
    assert.deepEqual(soft, mod.fogRectPixels(1, w, h, {}));
    const steps = new Set();
    for (let i = 0; i < soft.length; i += 4) { steps.add(soft[i + 3]); assert.equal(soft[i], 255); }
    assert.ok(steps.size <= 4, [...steps].join());
    for (let y = 0; y < h; y++) {
        assert.equal(alphaAt(soft, W, P, P + y), 0, 'left edge column is clear');
        assert.equal(alphaAt(soft, W, P + w - 1, P + y), 0, 'right edge column is clear');
    }
    for (let x = 0; x < w; x++) { assert.equal(alphaAt(soft, W, P + x, P), 0); assert.equal(alphaAt(soft, W, P + x, P + h - 1), 0); }
    const dens = (px, x0, x1) => { let n = 0; for (let y = P; y < P + h; y++) for (let x = x0; x < x1; x++) n += alphaAt(px, W, x, y); return n; };
    assert.ok(dens(soft, P, P + 12) < dens(soft, P + 52, P + 64), 'fog is thinner at the edge than in the middle');
    const hard = mod.fogRectPixels(1, w, h, { l: true, r: true, t: true, b: true });
    assert.ok(dens(hard, P, P + 12) > dens(soft, P, P + 12));
    let wallFull = 0;
    for (let y = P; y < P + h; y++) if (alphaAt(hard, W, P, y) > 0) wallFull++;
    assert.ok(wallFull > 0, 'a wall edge still carries fog');
});

test('build: one cropped image per layer and rect, at the fog depth, one texture each, tracked', () => {
    const { scene, made } = fakeScene();
    const ctx = ctxFor(scene, scen({ rects: [[1, 1, 4, 2]], alpha: 0.2 }), { layers: 3 });
    const st = def.build('a', { layers: 3 }, ctx);
    assert.equal(st.layers.length, 3);
    assert.equal(ctx.keys.length, 3);
    assert.equal(ctx.objs.length, 3);
    for (const s of made) assert.equal(s.depth, LIGHT_DEPTH - 0.4);
    assert.ok(mod.FOG_PARALLAX_DEPTH > LIGHT_DEPTH - 0.5 && mod.FOG_PARALLAX_DEPTH < LIGHT_DEPTH);
    const total = mod.totalAlpha(made[0].alpha, 3);
    assert.ok(total <= 0.25 + 1e-9);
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
    const { scene } = fakeScene();
    const st = def.build('a', { layers: 1 }, ctxFor(scene, scen({}), { layers: 1 }));
    assert.equal(st.layers.length, 1);
    assert.equal(st.layers[0].w, 320); assert.equal(st.layers[0].h, 256);
});

test('build: a leftover texture with the same key is removed first', () => {
    const { scene, textures, removed } = fakeScene();
    textures.set('atmo-fog-a-0-0', {});
    def.build('a', { layers: 1 }, ctxFor(scene, scen({}), { layers: 1 }));
    assert.deepEqual(removed, ['atmo-fog-a-0-0']);
});

test('update: the crop lands on the rect for every offset, so the fog never leaves it (a 200 px pan, a full-room rect)', () => {
    const { scene, cam } = fakeScene();
    const ctx = ctxFor(scene, scen({}), { layers: 3 });
    const st = def.build('a', { layers: 3 }, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    for (const dx of [0, 200, -400, 3000]) {
        cam.scrollX = 1100 + dx; cam.scrollY = 550 + dx;
        cam.worldView = { x: cam.scrollX, y: cam.scrollY, right: cam.scrollX + 400, bottom: cam.scrollY + 300 };
        def.update(0, 33, rooms);
        for (const L of st.layers) {
            if (!L.spr.visible) continue;
            assert.ok(Math.abs(L.offX) <= 6 && Math.abs(L.offY) <= 6);
            const [cx, cy, cw, ch] = L.spr.crop;
            assert.equal(L.spr.x + cx, 1000 + L.rx, 'visible window starts at the rect');
            assert.equal(L.spr.y + cy, 500 + L.ry);
            assert.equal(cw, L.w); assert.equal(ch, L.h);
            assert.ok(cx >= 0 && cx + cw <= L.w + 2 * mod.PAD, 'crop stays inside the texture');
            assert.ok(Number.isInteger(L.spr.x) && Number.isInteger(L.spr.y));
        }
    }
});

test('update: layers differ by at most 6 px across a pan, and a still camera sets the crop once', () => {
    const { scene, made, cam } = fakeScene();
    const ctx = ctxFor(scene, scen({}), { layers: 2 });
    const st = def.build('a', { layers: 2 }, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    def.update(0, 33, rooms);
    def.update(33, 33, rooms);
    assert.equal(made[0].crops, 1);
    cam.scrollX += 200; cam.worldView = { x: cam.scrollX, y: cam.scrollY, right: cam.scrollX + 400, bottom: cam.scrollY + 300 };
    def.update(66, 33, rooms);
    assert.ok(st.layers.every(L => Math.abs(L.offX) <= 6));
    assert.ok(st.layers[1].offX !== st.layers[0].offX);
});

test('update: layers hide when their rect is off screen', () => {
    const { scene, cam } = fakeScene();
    const ctx = ctxFor(scene, scen({}), { layers: 1 });
    const st = def.build('a', { layers: 1 }, ctx);
    cam.worldView = { x: 0, y: 0, right: 100, bottom: 100 };
    def.update(0, 33, new Map([['a', { state: st, ctx }]]));
    assert.equal(st.layers[0].spr.visible, false);
});

test('update: the layers follow the room if it moves', () => {
    const { scene, cam } = fakeScene();
    const ctx = ctxFor(scene, scen({}), { layers: 1 });
    const st = def.build('a', { layers: 1 }, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    def.update(0, 33, rooms);
    window.rooms.a.position = { x: 1064, y: 500 };
    cam.worldView = { x: 1100, y: 550, right: 1500, bottom: 850 };
    def.update(33, 33, rooms);
    window.rooms.a.position = { x: 1000, y: 500 };
    const [cx] = st.layers[0].spr.crop;
    assert.equal(st.layers[0].spr.x + cx, 1064);
});

test('variants: the fog of the resolved lighting is used, and a flip of the variant rebuilds the layers', () => {
    const { scene, made, removed } = fakeScene();
    const scenario = { rooms: { a: { lighting: { variants: [{ condition: 'globalVars.night === true', fog: { rects: [[1, 1, 2, 2]] } }] } } } };
    window.gameState = { globalVariables: { night: false } };
    const ctx = ctxFor(scene, scenario, { layers: 1 });
    const st = def.build('a', { layers: 1 }, ctx);
    assert.equal(st.layers.length, 0, 'day: no fog at all');
    const rooms = new Map([['a', { state: st, ctx }]]);
    def.update(0, 600, rooms);
    assert.equal(st.layers.length, 0);
    window.gameState.globalVariables.night = true;
    def.update(600, 600, rooms);
    assert.equal(st.layers.length, 1, 'night: the variant fog appears');
    assert.equal(st.layers[0].w, 64);
    scenario.rooms.a.lighting.variants[0].fog = { rects: [[0, 0, 3, 3]] };
    window.gameState.globalVariables.night = false;
    const first = made.length;
    def.update(1200, 600, rooms);
    assert.equal(st.layers.length, 0, 'back to day: layers destroyed');
    assert.ok(made[first - 1].destroyed);
    assert.ok(removed.length >= 1, 'their texture is removed');
    delete window.gameState;
});
