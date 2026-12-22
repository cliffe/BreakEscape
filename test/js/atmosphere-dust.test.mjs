// Dust motes (systems/atmosphere/dust.js): counts, rects, respawn inside the rect, speed and twinkle limits, build and update.
// Run with: node test/js/atmosphere-dust.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { registry } from '../../public/break_escape/js/systems/atmosphere/registry.js';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

let def = null;
const real = registry.registerEffect;
registry.registerEffect = (id, d) => { if (id === 'dust') def = d; return real(id, d); };
globalThis.window = { rooms: { a: { map: { widthInPixels: 320, heightInPixels: 256 }, position: { x: 1000, y: 500 } } } };
const mod = await import('../../public/break_escape/js/systems/atmosphere/dust.js');
registry.registerEffect = real;

function seeded(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function fakeScene() {
    const made = [];
    const scene = {
        textures: {
            createCanvas: () => ({ getContext: () => ({ fillRect() {}, set fillStyle(v) {} }), add() {}, refresh() {}, setFilter() {} }),
        },
        add: {
            image: (x, y, key, frame) => {
                const s = { x, y, key, frame, alpha: 0, destroyed: false };
                const p = new Proxy(s, { get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'setDepth') t.depth = a[0]; if (k === 'setBlendMode') t.blend = a[0]; if (k === 'setAlpha') t.alpha = a[0]; if (k === 'setPosition') { t.x = a[0]; t.y = a[1]; } return p; }) });
                made.push(s);
                return p;
            },
        },
    };
    return { scene, made };
}
const ctxFor = (scene, cfg) => ({ scene, roomId: 'a', cfg, track: () => true, trackTexture: (k) => k });

test('moteCount defaults to 12 and clamps 4..24', () => {
    assert.equal(mod.moteCount(true), 12);
    assert.equal(mod.moteCount({ count: 14 }), 14);
    assert.equal(mod.moteCount({ count: 99 }), 24);
    assert.equal(mod.moteCount({ count: 1 }), 4);
});

test('dustRects: listed tile rects are clamped to the room; none gives the floor area', () => {
    assert.deepEqual(mod.dustRects({ rects: [[2, 3, 6, 5]] }, 320, 256), [{ x: 64, y: 96, w: 192, h: 160 }]);
    assert.deepEqual(mod.dustRects({ rects: [[8, 6, 10, 10]] }, 320, 256), [{ x: 256, y: 192, w: 64, h: 64 }]);
    assert.deepEqual(mod.dustRects({ rects: [[0, 0, 0, 1]] }, 320, 256), []);
    assert.deepEqual(mod.dustRects({ count: 8 }, 320, 256), [{ x: 32, y: 64, w: 256, h: 160 }]);
    assert.deepEqual(mod.dustRects(true, 320, 256), [{ x: 32, y: 64, w: 256, h: 160 }]);
    assert.deepEqual(mod.dustRects(true, 64, 96), []);
});

test('spawnMote lands inside the rect and keeps speed and twinkle under the limits', () => {
    const rect = { x: 64, y: 96, w: 192, h: 160 };
    const rnd = seeded(7);
    const m = {};
    for (let i = 0; i < 2000; i++) {
        mod.spawnMote(m, rect, rnd);
        assert.ok(m.x >= rect.x && m.x < rect.x + rect.w && m.y >= rect.y && m.y < rect.y + rect.h);
        assert.ok(Math.hypot(m.vx, m.vy) < mod.MAX_SPEED, `speed ${Math.hypot(m.vx, m.vy)}`);
        assert.ok(m.freq <= mod.MAX_TWINKLE_HZ && m.freq > 0);
    }
});

test('stepMote reports an exit, and a respawn puts the mote back inside', () => {
    const rect = { x: 0, y: 0, w: 10, h: 10 };
    const m = { x: 9.9, y: 5, vx: 3, vy: 0 };
    assert.equal(mod.stepMote(m, rect, 100), true);
    mod.spawnMote(m, rect, seeded(3));
    assert.equal(mod.stepMote({ ...m, vx: 0, vy: 0 }, rect, 100), false);
});

test('moteAlpha is faint, never zero, and dims with the room light', () => {
    const m = { phase: 0, freq: 0.4 };
    let hi = 0, lo = 1;
    for (let t = 0; t < 5000; t += 50) { const a = mod.moteAlpha(m, t, 1); hi = Math.max(hi, a); lo = Math.min(lo, a); }
    assert.ok(hi <= 0.5 && lo > 0.2, `${lo}..${hi}`);
    assert.ok(mod.moteAlpha(m, 0, 0) < mod.moteAlpha(m, 0, 1));
});

test('build: count motes, integer ADD images at the dust depth, inside the room rect', () => {
    const { scene, made } = fakeScene();
    const cfg = { rects: [[2, 3, 6, 5]], count: 14 };
    const st = def.build('a', cfg, ctxFor(scene, cfg));
    assert.equal(st.motes.length, 14);
    assert.equal(made.length, 14);
    for (const s of made) { assert.equal(s.depth, LIGHT_DEPTH - 0.3); assert.equal(s.blend, 1); assert.ok(['p1', 'p2'].includes(s.frame)); }
    def.update(0, 33, new Map([['a', { state: st, ctx: ctxFor(scene, cfg) }]]));
    for (const s of made) {
        assert.ok(Number.isInteger(s.x) && Number.isInteger(s.y));
        assert.ok(s.x >= 1064 && s.x <= 1256 && s.y >= 596 && s.y <= 756);
    }
});

test('build: no rects uses the floor area; the sprite cap stops the build short', () => {
    const { scene, made } = fakeScene();
    const st = def.build('a', { count: 10 }, ctxFor(scene, { count: 10 }));
    assert.equal(st.motes.length, 10);
    assert.equal(st.rects.length, 1);
    const capped = { ...ctxFor(scene, { count: 10 }), track: () => false };
    assert.equal(def.build('a', { count: 10 }, capped).motes.length, 0);
    assert.ok(made.length >= 11);
});

test('update: motes stay in the rect over a long run', () => {
    const { scene } = fakeScene();
    const cfg = { rects: [[1, 1, 3, 3]], count: 24 };
    const ctx = ctxFor(scene, cfg);
    const st = def.build('a', cfg, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    const r = st.rects[0];
    for (let t = 0; t < 600; t++) {
        def.update(t * 33, 33, rooms);
        for (const m of st.motes) assert.ok(m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h);
    }
});

test('update: reads rooms by values, so no entry array is made per room per tick', () => {
    const { scene } = fakeScene();
    const cfg = { count: 4 };
    const ctx = ctxFor(scene, cfg);
    const st = def.build('a', cfg, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    rooms[Symbol.iterator] = () => { throw new Error('entries iterated'); };
    def.update(0, 33, rooms);
});

test('build: a leftover texture with the same key is removed before the new one is made', () => {
    const { scene } = fakeScene();
    const removed = [];
    scene.textures.exists = () => true;
    scene.textures.remove = (k) => removed.push(k);
    def.build('a', { count: 4 }, ctxFor(scene, { count: 4 }));
    assert.deepEqual(removed, ['atmo-dust-a']);
});

test('update: reads the room light level through window.lightingSystem when present, else a constant', () => {
    const { scene, made } = fakeScene();
    const cfg = { count: 4 };
    const ctx = ctxFor(scene, cfg);
    const st = def.build('a', cfg, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    def.update(0, 33, rooms);
    const lit = made[0].alpha;
    window.lightingSystem = { rooms: new Map([['a', { drawLevel: 0 }]]) };
    def.update(0, 33, rooms);
    delete window.lightingSystem;
    assert.ok(made[0].alpha < lit);
});
