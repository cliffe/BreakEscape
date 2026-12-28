// Steam (systems/atmosphere/steam.js) and the shared puffs (puff.js): options, which props steam, switched-off
// props and conditions, the pooled cap, one shared texture, puffs that rise, fade and go back to the pool.
// Run with: node test/js/atmosphere-steam.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

globalThis.window = { rooms: {}, gameState: { globalVariables: {} } };
const P = await import('../../public/break_escape/js/systems/atmosphere/puff.js');
const S = await import('../../public/break_escape/js/systems/atmosphere/steam.js');
const { steamOptions, steamsFrom, findSources, propOn, refreshSources, steamEffect: fx, MAX_SOURCES, PUFFS_PER_SOURCE } = S;

function fakeScene() {
    const made = [];
    const textures = new Map();
    const img = () => {
        const o = { x: 0, y: 0, alpha: 1, visible: true, depth: 0, scale: 1, interactive: false };
        for (const [m, f] of [['setOrigin', null], ['setVisible', 'visible'], ['setAlpha', 'alpha'], ['setDepth', 'depth'], ['setScale', 'scale']]) {
            o[m] = (v) => { if (f) o[f] = v; return o; };
        }
        o.setPosition = (x, y) => { o.x = x; o.y = y; return o; };
        o.destroy = () => { o.destroyed = true; };
        made.push(o);
        return o;
    };
    const scene = {
        made, textures,
        add: { image: img },
    };
    scene.textures = {
        made: 0,
        exists: (k) => textures.has(k),
        createCanvas(k) {
            this.made++;
            const t = { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }), refresh() {}, setFilter() {} };
            textures.set(k, t);
            return t;
        },
    };
    return scene;
}
const ctxFor = (scene, roomId = 'a', cap = 150) => {
    const objs = [];
    return { scene, roomId, objs, track: (o) => (objs.length >= cap ? (o.destroy(), false) : (objs.push(o), true)) };
};
const sprite = (key, x, y, extra = {}) => ({ texture: { key }, x, y, width: 24, height: 30, originX: 0.5, originY: 1, active: true, visible: true, depth: y, ...extra });

test('options: defaults, clamps, at entries and conditions', () => {
    const d = steamOptions(true);
    assert.ok(d.props.includes('kettle') && d.props.includes('coffee_station'));
    assert.equal(d.strength, 0.65);
    assert.deepEqual(d.at, []);
    const o = steamOptions({ props: [], strength: 9, at: [[2, 3], { x: 4, y: 1, when: 'globalVars.on === true' }, ['x', 1]], when: '' });
    assert.deepEqual(o.props, []);
    assert.equal(o.strength, 0.8);
    assert.deepEqual(o.at, [{ x: 2, y: 3, when: null }, { x: 4, y: 1, when: 'globalVars.on === true' }]);
    assert.equal(o.when, null);
});

test('which props steam', () => {
    const props = steamOptions(true).props;
    assert.ok(steamsFrom('kettle1', props));
    assert.ok(steamsFrom('hot_water_boiler1', props));
    assert.ok(steamsFrom('lodge_uc_urn', props));
    assert.equal(steamsFrom('desk1', props), false);
    assert.equal(steamsFrom(undefined, props), false);
});

test('sources: at positions in room tiles, spouts at the top of prop sprites, capped', () => {
    const objects = { k: sprite('urn1', 504, 80), d: sprite('desk1', 50, 50) };
    const src = findSources(objects, { x: 1000, y: 500 }, steamOptions({ at: [[2, 3]] }), () => 0);
    assert.equal(src.length, 2);
    assert.deepEqual([src[0].x, src[0].y], [1064, 596]);
    assert.equal(src[1].x, 504);
    assert.ok(src[1].y > 80 - 30 && src[1].y < 60, 'steam near the top of the urn');
    const many = {};
    for (let i = 0; i < 9; i++) many[i] = sprite('kettle1', i * 40, 80);
    assert.equal(findSources(many, { x: 0, y: 0 }, steamOptions(true)).length, MAX_SOURCES);
});

test('switching: hidden props, emitters at intensity 0 and conditions stop steam', () => {
    const k = sprite('kettle1', 0, 80);
    assert.equal(propOn(k, null), true);
    assert.equal(propOn({ ...k, visible: false }, null), false);
    assert.equal(propOn(k, { emitters: [{ obj: k, def: { intensity: 0 } }] }), false);
    assert.equal(propOn(k, { emitters: [{ obj: k, def: { intensity: 0.6 } }] }), true);
    const state = { opts: steamOptions({ when: 'globalVars.kitchen_on === true' }), sources: findSources({ k }, { x: 0, y: 0 }, steamOptions(true)) };
    refreshSources(state, {}, null);
    assert.equal(state.sources[0].on, false);
    refreshSources(state, { kitchen_on: true }, null);
    assert.equal(state.sources[0].on, true);
});

test('build: one shared texture, a pool of three puffs per source, no input, under the light map', () => {
    const scene = fakeScene();
    window.rooms.a = { position: { x: 0, y: 0 }, objects: { k: sprite('kettle1', 100, 80), c: sprite('coffee_station1', 200, 80) } };
    window.rooms.b = { position: { x: 0, y: 0 }, objects: { k: sprite('kettle1', 100, 80) } };
    const st = fx.build('a', true, ctxFor(scene, 'a'));
    fx.build('b', true, ctxFor(scene, 'b'));
    assert.equal(st.pool.length, 2 * PUFFS_PER_SOURCE);
    assert.equal(scene.textures.made, 1, 'one texture for every room');
    assert.ok(st.pool.every(p => p.spr.visible === false && !p.spr.interactive));
    // a room with nothing to steam makes nothing
    window.rooms.c = { position: { x: 0, y: 0 }, objects: { d: sprite('desk1', 1, 1) } };
    assert.equal(fx.build('c', true, ctxFor(scene, 'c')).pool.length, 0);
    // the room cap holds
    assert.ok(fx.build('a', true, ctxFor(scene, 'a', 2)).pool.length <= 2);
});

test('update: puffs rise and fade, stay under the light map, never exceed the pool, nothing made per frame', () => {
    const scene = fakeScene();
    window.rooms.a = { position: { x: 0, y: 0 }, objects: { k: sprite('kettle1', 100, 80) } };
    const ctx = ctxFor(scene, 'a');
    const state = fx.build('a', true, ctx);
    const rooms = new Map([['a', { state, ctx }]]);
    const before = scene.made.length;
    const ys = [];
    for (let t = 0; t < 8000; t += 16) {
        fx.update(t, 16, rooms);
        const live = state.pool.filter(p => p.live);
        assert.ok(live.length <= PUFFS_PER_SOURCE);
        for (const p of live) {
            assert.ok(p.spr.depth < LIGHT_DEPTH);
            assert.ok(p.spr.alpha <= 0.65 + 1e-9);
        }
        if (live[0]) ys.push(live[0].spr.y);
    }
    assert.equal(scene.made.length, before, 'no images made during updates');
    assert.ok(Math.min(...ys) < 50, 'puffs rise above the kettle');
    // switch off: no new puffs; the live ones finish
    window.gameState.globalVariables = {};
    state.opts.when = 'globalVars.on === true';
    state.acc = 1e9;
    for (let t = 0; t < 4000; t += 16) fx.update(t, 16, rooms);
    assert.equal(state.pool.filter(p => p.live).length, 0);
    assert.ok(state.pool.every(p => p.spr.visible === false));
});

test('puff maths: fades in and out, steps through its frames as it goes, sways more as it rises, dims in the dark', () => {
    const p = P.startPuff({}, { x: 0, y: 100, vy: -10, sway: 2, life: 2000, peak: 0.3, shape: 2 });
    const at = (age, light = 1) => { p.age = age; return { ...P.puffFrame(p, {}, light) }; };
    assert.equal(at(0).alpha, 0);
    assert.ok(Math.abs(at(500).alpha - 0.3) < 1e-9);
    assert.ok(at(1999).alpha < 0.01);
    assert.ok(at(1000).y < 100);
    assert.deepEqual([0, 600, 1100, 1600].map(t => at(t).stage), [0, 1, 2, 3], 'grows through all four stages');
    assert.equal(at(1600).frame, P.frameName(2, 3), 'its own shape');
    assert.equal(at(0).x, 0, 'no sway at the spout');
    assert.ok(at(500, 0).alpha < at(500, 1).alpha);
    const q = P.startPuff({}, { life: 1000, from: 1, to: 2 });
    q.age = 0; assert.equal(P.puffFrame(q, {}).stage, 1);
    q.age = 999; assert.equal(P.puffFrame(q, {}).stage, 2);
    assert.ok(q.shape >= 0 && q.shape < P.SHAPES, 'a random shape when none is given');
    // tail < 1 holds the alpha longer before fading out
    const h = P.startPuff({}, { life: 1000, peak: 1, fadeIn: 0.1, tail: 0.5 }), n = P.startPuff({}, { life: 1000, peak: 1, fadeIn: 0.1 });
    h.age = n.age = 700;
    assert.ok(P.puffFrame(h, {}).alpha > P.puffFrame(n, {}).alpha + 0.1);
});

test('stepPool shows each puff at a whole-pixel position and only changes its frame when the stage changes', () => {
    const frames = [];
    const spr = { setFrame: (f) => { frames.push(f); return spr; }, setPosition: (x, y) => { spr.x = x; spr.y = y; return spr; },
        setAlpha: () => spr, setVisible: () => spr };
    const p = P.startPuff({ spr }, { x: 10.4, y: 20.6, vy: -10, life: 1000, shape: 1 });
    for (let i = 0; i < 60; i++) P.stepPool([p], 16);
    assert.deepEqual(frames, [0, 1, 2, 3].map(k => P.frameName(1, k)));
    assert.ok(Number.isInteger(spr.x) && Number.isInteger(spr.y));
});

test('spouts: a kettle steams low and sideways and dies quickly (never up over a wall boiler); a coffee station from its cup', () => {
    const k = sprite('kettle1', 100, 80, { width: 15, height: 18 });         // top 62, left 92.5
    const c = sprite('coffee_station1', 200, 120, { width: 26, height: 41 }); // top 79, left 187
    const [ks, cs] = findSources({ k, c }, { x: 0, y: 0 }, steamOptions(true), () => 0.5);
    assert.ok(ks.prof && cs.prof);
    assert.deepEqual([ks.x, ks.y], [92.5 + 15 * 0.3, 64], 'the kettle\'s lid and spout, not the middle of its top');
    assert.deepEqual([cs.x, cs.y], [187 + 26 * 0.4, 84], 'the cup under the coffee machine\'s spout');
    const plain = findSources({ b: sprite('hot_water_boiler1', 300, 56) }, { x: 0, y: 0 }, steamOptions(true))[0];
    assert.equal(plain.prof, null);
    assert.deepEqual([plain.x, plain.y], [300, 26 + 6], 'other props: the middle of the top edge');
    // the highest a kettle puff reaches, at the fastest rise and longest life
    let top = Infinity, left = Infinity;
    for (const r of [0, 0.999]) {
        const o = S.steamPuff(ks, 0.65, () => r);
        const p = P.startPuff({}, o);
        for (let age = 0; age < p.life; age += 16) { p.age = age; const f = P.puffFrame(p, {}); top = Math.min(top, f.y); left = Math.min(left, f.x); }
    }
    assert.ok(ks.y - top <= 8, `kettle steam rises at most 8 px (got ${ks.y - top})`);
    assert.ok(left < ks.x - 4, 'and drifts out sideways');
    const cp = S.steamPuff(cs, 0.65, () => 0.5);
    assert.ok(-cp.vy >= 10 && cp.life >= 1800, 'coffee steam rises the full way');
});

test('cloud texture: lumpy pixel clouds, white and grey only, that grow, widen and break up; no square core', () => {
    const C = P.CELL;
    const box = (px) => {
        let x0 = C, x1 = -1, y0 = C, y1 = -1, n = 0;
        for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) if (px[(y * C + x) * 4 + 3]) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        return { w: x1 - x0 + 1, h: y1 - y0 + 1, n };
    };
    const seen = new Set();
    for (let s = 0; s < P.SHAPES; s++) {
        const b = [0, 1, 2, 3].map(k => box(P.cloudPixels(s, k)));
        assert.ok(b[0].n >= 4 && b[0].w <= 8, `shape ${s} starts small: ${JSON.stringify(b[0])}`);
        assert.ok(b[3].w > b[0].w + 4, `shape ${s} widens`);
        assert.ok(b[3].w > b[3].h, `shape ${s} ends wider than tall`);
        assert.ok(b[3].n < b[3].w * b[3].h * 0.75, `shape ${s} breaks up at the end`);
        for (let k = 0; k < P.STAGES; k++) {
            const px = P.cloudPixels(s, k);
            assert.deepEqual(px, P.cloudPixels(s, k), 'the same every load');
            seen.add(Buffer.from(px).toString('hex'));
            for (let i = 0; i < px.length; i += 4) {
                if (!px[i + 3]) continue;
                const rgb = [px[i], px[i + 1], px[i + 2]].join();
                assert.ok(rgb === '255,255,255' || rgb === P.RIM.join(), `only white and the grey rim: ${rgb}`);
            }
        }
    }
    assert.equal(seen.size, P.SHAPES * P.STAGES, 'every frame differs');
    // the outline is irregular: not a mirror image of itself
    const px = P.cloudPixels(0, 2);
    let mirrored = true;
    for (let y = 0; y < C && mirrored; y++) for (let x = 0; x < C; x++) if (!!px[(y * C + x) * 4 + 3] !== !!px[(y * C + C - 1 - x) * 4 + 3]) { mirrored = false; break; }
    assert.ok(!mirrored);
});

test('cloud texture is made once, as one canvas with a named frame per shape and stage', () => {
    const scene = fakeScene();
    const added = [];
    const orig = scene.textures.createCanvas.bind(scene.textures);
    scene.textures.createCanvas = (k, w, h) => { const t = orig(k, w, h); t.add = (name) => added.push(name); t.size = [w, h]; return t; };
    assert.equal(P.ensurePuffTexture(scene), P.PUFF_KEY);
    assert.equal(P.ensurePuffTexture(scene), P.PUFF_KEY);
    assert.equal(scene.textures.made, 1);
    assert.equal(added.length, P.SHAPES * P.STAGES);
    assert.ok(added.includes(P.frameName(3, 3)));
});

test('settings: steam and coldBreath are listed, and neither is cheap (gone at Reduced, Off and reduced motion)', async () => {
    const { ATMOSPHERE_KEYS } = await import('../../public/break_escape/js/systems/atmosphere/keys.js');
    for (const [id, label] of [['steam', 'Steam'], ['coldBreath', 'Cold breath']]) {
        const k = ATMOSPHERE_KEYS.find(x => x.id === id);
        assert.ok(k, `${id} is in keys.js`);
        assert.equal(k.cheap, false);
        assert.equal(k.label, label);
    }
});
