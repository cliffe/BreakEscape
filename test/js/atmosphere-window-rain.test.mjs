// windowRain effect (systems/atmosphere/window-rain.js): drops on window glass only, following the live window sprite.
// Run with: node test/js/atmosphere-window-rain.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const { windowRainEffect, buildFrames, tricklesPerPane, hashString, FRAMES, FPS, GRID_COLS, MAX_WINDOWS, TONES } =
    await import('../../public/break_escape/js/systems/atmosphere/window-rain.js');
const { WINDOW_PANES } = await import('../../public/break_escape/js/systems/atmosphere/window-panes.js');
const { createRegistry } = await import('../../public/break_escape/js/systems/atmosphere/registry.js');
const { ATMOSPHERE_KEY_IDS, ATMOSPHERE_KEYS } = await import('../../public/break_escape/js/systems/atmosphere/keys.js');

const SASH = 'eh_lodge_sash_window';
const spec = WINDOW_PANES[SASH];
const inPane = (x, y) => spec.panes.some(([px, py, pw, ph]) => x >= px && x < px + pw && y >= py && y < py + ph);

function fakeImage(scene, x, y, key, frame) {
    const s = { x, y, key, frame, alpha: 1, visible: true, depth: 0, scaleX: 1, scaleY: 1, flipX: false, active: true, scene, calls: 0 };
    const call = (fn) => (...a) => { s.calls++; fn(...a); return s; };
    s.setOrigin = call(() => {});
    s.setVisible = call((v) => { s.visible = v; });
    s.setPosition = call((px, py) => { s.x = px; s.y = py; });
    s.setScale = call((a, b) => { s.scaleX = a; s.scaleY = b; });
    s.setFlipX = call((f) => { s.flipX = f; });
    s.setDepth = call((d) => { s.depth = d; });
    s.setAlpha = call((a) => { s.alpha = a; });
    s.setFrame = call((f) => { s.frame = f; });
    s.destroy = () => { s.active = false; s.scene = null; s.destroyed = true; };
    return s;
}

function fakeScene() {
    const textures = new Map();
    const images = [];
    const scene = {
        images, textureMap: textures,
        textures: {
            exists: (k) => textures.has(k),
            remove: (k) => { textures.delete(k); },
            createCanvas: (k, w, h) => {
                const t = { w, h, frames: new Map(), image: null, refreshed: 0 };
                t.getContext = () => ({
                    createImageData: (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }),
                    putImageData: (img) => { t.image = img; },
                });
                t.add = (name, src, x, y, fw, fh) => { t.frames.set(name, { x, y, w: fw, h: fh }); };
                t.refresh = () => { t.refreshed++; };
                t.setFilter = () => {};
                textures.set(k, t);
                return t;
            },
        },
        add: { image: (x, y, k, f) => { const s = fakeImage(scene, x, y, k, f); images.push(s); return s; } },
    };
    return scene;
}

function windowSprite(scene, x, y, objectId, extra = {}) {
    return { x, y, depth: 7.5, alpha: 1, visible: true, scaleX: 1, scaleY: 1, flipX: false, displayOriginX: 0, displayOriginY: 0,
        active: true, scene, objectId, texture: { key: SASH }, ...extra };
}

function setupRoom(scene, roomId = 'office', windows = 2) {
    globalThis.window = globalThis.window || {};
    window.rooms = window.rooms || {};
    const objects = {};
    for (let i = 0; i < windows; i++) objects[`${roomId}_w${i}`] = windowSprite(scene, 100 + 80 * i, 40, `${roomId}_${SASH}_${i}`);
    objects.desk = { x: 0, y: 0, active: true, scene, texture: { key: 'eh_lodge_secretary_desk' } };
    window.rooms[roomId] = { position: { x: 0, y: 0 }, map: { widthInPixels: 352, heightInPixels: 320 }, objects };
    return objects;
}

function ctxFor(scene, roomId) {
    return { scene, roomId, tracked: [], textures: [], track(o) { this.tracked.push(o); return true; }, trackTexture(k) { this.textures.push(k); return k; } };
}

test('the key is registered, not cheap, and the pane table has the sash window', () => {
    assert.ok(ATMOSPHERE_KEY_IDS.includes('windowRain'));
    assert.equal(ATMOSPHERE_KEYS.find(k => k.id === 'windowRain').cheap, false);
    assert.equal(windowRainEffect.cheap, false);
    assert.deepEqual(spec.panes.length, 4);
    for (const [x, y, w, h] of spec.panes) assert.ok(x >= 0 && y >= 0 && x + w <= spec.w && y + h <= spec.h);
});

test('panes only: every drawn pixel of every frame lies inside a pane (many seeds and intensities)', () => {
    for (const intensity of [0, 0.5, 1, undefined, 7]) {
        for (let seed = 1; seed < 40; seed++) {
            const frames = buildFrames(spec, seed * 7919, intensity);
            assert.equal(frames.length, FRAMES);
            for (const buf of frames) {
                for (let i = 0; i < buf.length; i++) {
                    if (!buf[i]) continue;
                    assert.ok(inPane(i % spec.w, Math.floor(i / spec.w)), `pixel ${i % spec.w},${Math.floor(i / spec.w)} outside the panes`);
                    assert.ok(buf[i] >= 1 && buf[i] <= 3);
                }
            }
        }
    }
});

test('the painted texture keeps every opaque pixel inside a pane of its own frame cell', () => {
    const scene = fakeScene();
    setupRoom(scene, 'office', 1);
    const ctx = ctxFor(scene, 'office');
    windowRainEffect.build('office', { intensity: 1 }, ctx);
    const t = scene.textureMap.get('atmo_window_rain_office');
    assert.equal(t.frames.size, FRAMES);
    const { width, data } = t.image;
    let opaque = 0;
    for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) continue;
        opaque++;
        const px = (i / 4) % width;
        const py = Math.floor(i / 4 / width);
        assert.ok(inPane(px % spec.w, py % spec.h), `texture pixel ${px},${py}`);
        const tone = [data[i], data[i + 1], data[i + 2]];
        assert.ok(TONES.slice(1).some(c => c.every((v, k) => v === tone[k])), 'only the muted tones');
    }
    assert.ok(opaque > 0);
    assert.deepEqual(t.frames.get(GRID_COLS + 1), { x: spec.w, y: spec.h, w: spec.w, h: spec.h });
});

test('low contrast: every tone is a dark, muted blue-grey', () => {
    for (const c of TONES.slice(1)) {
        const luma = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
        assert.ok(luma < 70, `luma ${luma}`);
        assert.ok(c[2] >= c[1] && c[1] >= c[0], 'blue-grey');
        assert.ok(c[2] - c[0] <= 34, 'muted, not saturated');
    }
});

test('it moves: running heads step 1 px down between frames, and the frames are not all alike', () => {
    const frames = buildFrames(spec, 1234, 0.5);
    let changed = 0;
    let steps = 0;
    for (let f = 0; f < FRAMES; f++) {
        const a = frames[f];
        const b = frames[(f + 1) % FRAMES];
        let diff = false;
        for (let i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) diff = true;
            if (a[i] === 3 && b[i] !== 3 && b[i + spec.w] === 3) steps++;   // a head one row lower next frame
        }
        if (diff) changed++;
    }
    assert.ok(changed > FRAMES * 0.7, `only ${changed} frames change`);
    assert.ok(steps > 10, `only ${steps} 1 px steps`);
    // no head ever jumps 2 rows in one frame
    for (let f = 0; f < FRAMES; f++) {
        const a = frames[f]; const b = frames[(f + 1) % FRAMES];
        for (let i = 0; i < a.length; i++) if (a[i] === 3 && b[i] !== 3 && b[i + 2 * spec.w] === 3 && b[i + spec.w] !== 3 && b[i + spec.w - 1] !== 3 && b[i + spec.w + 1] !== 3) assert.fail('2 px jump');
    }
});

test('trickles per pane follow intensity, 1 to 5', () => {
    assert.equal(tricklesPerPane(0), 1);
    assert.equal(tricklesPerPane(1), 5);
    assert.equal(tricklesPerPane(0.5), 3);
    assert.equal(tricklesPerPane(undefined), 3);
    assert.equal(tricklesPerPane(9), 5);
});

test('build: one image per window at its top-left, just above its depth, out of step with each other', () => {
    const scene = fakeScene();
    const objects = setupRoom(scene, 'office', 2);
    const ctx = ctxFor(scene, 'office');
    const state = windowRainEffect.build('office', true, ctx);
    assert.equal(state.count, 2);
    assert.equal(ctx.tracked.length, 2);
    assert.deepEqual(ctx.textures, ['atmo_window_rain_office']);
    const rooms = new Map([['office', { state, ctx }]]);
    windowRainEffect.update(5000, 33, rooms);
    const [a, b] = state.windows;
    assert.equal(a.img.x, objects.office_w0.x); assert.equal(a.img.y, objects.office_w0.y);
    assert.ok(a.img.depth > 7.5 && a.img.depth < 7.51);
    assert.notEqual(hashString(objects.office_w0.objectId) % FRAMES, hashString(objects.office_w1.objectId) % FRAMES);
    assert.notEqual(a.img.frame, b.img.frame);
    windowRainEffect.update(5000 + 1000 / FPS, 33, rooms);
    assert.equal(a.img.frame, (Math.floor(5000 * FPS / 1000) + 1 + a.offset) % FRAMES);
});

test('follows the live window: position, depth, visibility, alpha and flip', () => {
    const scene = fakeScene();
    const objects = setupRoom(scene, 'office', 1);
    const ctx = ctxFor(scene, 'office');
    const state = windowRainEffect.build('office', true, ctx);
    const rooms = new Map([['office', { state, ctx }]]);
    const w = objects.office_w0;
    const img = state.windows[0].img;
    windowRainEffect.update(0, 33, rooms);
    w.x = 333; w.y = 21; w.depth = 12; w.alpha = 0.4; w.flipX = true;
    windowRainEffect.update(33, 33, rooms);
    assert.deepEqual([img.x, img.y, img.alpha, img.flipX], [333, 21, 0.4, true]);
    assert.ok(img.depth > 12 && img.depth < 12.01);
    w.visible = false;
    windowRainEffect.update(66, 33, rooms);
    assert.equal(img.visible, false);
    w.visible = true;
    windowRainEffect.update(99, 33, rooms);
    assert.equal(img.visible, true);
    w.displayOriginX = 20; w.displayOriginY = 20;   // a centred origin still lands on the top-left
    windowRainEffect.update(132, 33, rooms);
    assert.deepEqual([img.x, img.y], [313, 1]);
});

test('a room with no window builds a texture but shows nothing, and picks up a window placed later', () => {
    const scene = fakeScene();
    setupRoom(scene, 'hall', 0);
    const ctx = ctxFor(scene, 'hall');
    const state = windowRainEffect.build('hall', true, ctx);
    assert.equal(state.count, 0);
    const rooms = new Map([['hall', { state, ctx }]]);
    window.rooms.hall.objects.late = windowSprite(scene, 50, 10, 'hall_late');
    for (let i = 0; i < 40; i++) windowRainEffect.update(i * 33, 33, rooms);
    assert.equal(state.count, 1);
    assert.equal(state.windows[0].img.x, 50);
});

test('room rebuild: a destroyed window is dropped and the new sprite is followed', () => {
    const scene = fakeScene();
    const objects = setupRoom(scene, 'office', 1);
    const ctx = ctxFor(scene, 'office');
    const state = windowRainEffect.build('office', true, ctx);
    const rooms = new Map([['office', { state, ctx }]]);
    windowRainEffect.update(0, 33, rooms);
    objects.office_w0.active = false; objects.office_w0.scene = null;
    window.rooms.office = { ...window.rooms.office, objects: { fresh: windowSprite(scene, 140, 30, 'office_fresh') } };
    windowRainEffect.update(33, 33, rooms);
    assert.equal(state.count, 1);
    assert.equal(state.windows[0].spr.objectId, 'office_fresh');
    assert.equal(state.windows[0].img.x, 140);
    assert.equal(ctx.tracked.length, 1, 'the pooled image is reused');
});

test('never more than MAX_WINDOWS images in a room', () => {
    const scene = fakeScene();
    setupRoom(scene, 'gallery', MAX_WINDOWS + 3);
    const ctx = ctxFor(scene, 'gallery');
    const state = windowRainEffect.build('gallery', true, ctx);
    assert.equal(state.count, MAX_WINDOWS);
    assert.equal(ctx.tracked.length, MAX_WINDOWS);
});

test('scene restart: images gone under it make update stop quietly; destroy is safe twice', () => {
    const scene = fakeScene();
    setupRoom(scene, 'office', 2);
    const ctx = ctxFor(scene, 'office');
    const state = windowRainEffect.build('office', true, ctx);
    const rooms = new Map([['office', { state, ctx }]]);
    windowRainEffect.update(0, 33, rooms);
    for (const img of scene.images) img.destroy();
    const before = scene.images.map(i => i.calls);
    assert.doesNotThrow(() => windowRainEffect.update(33, 33, rooms));
    assert.deepEqual(scene.images.map(i => i.calls), before, 'no calls on destroyed images');
    windowRainEffect.destroy('office', state, ctx);
    windowRainEffect.destroy('office', state, ctx);
    assert.equal(state.windows.length, 0);
});

test('a leftover texture under the same key is replaced, not reused half-built', () => {
    const scene = fakeScene();
    setupRoom(scene, 'office', 1);
    scene.textures.createCanvas('atmo_window_rain_office', 1, 1);
    windowRainEffect.build('office', true, ctxFor(scene, 'office'));
    assert.equal(scene.textureMap.get('atmo_window_rain_office').frames.size, FRAMES);
});

// Registry-driven: level switches, destroy and nothing left behind
function registryHarness() {
    window.rooms = {};
    const scene = fakeScene();
    setupRoom(scene, 'office', 2);
    const scenario = { atmosphere: { windowRain: { intensity: 0.5 } }, rooms: { office: {}, hall: { lighting: { atmosphere: { windowRain: false } } } } };
    let now = 0;
    const reg = createRegistry({
        governor: { warmupFrames: 0 },
        deps: {
            getScenario: () => scenario, getScene: () => scene, getRooms: () => window.rooms,
            getView: () => ({ x: 0, y: 0, right: 640, bottom: 480 }), getCurrentRoom: () => 'office',
            isDormant: () => false, joinMates: () => [], dispatcher: () => null, reducedMotion: () => false, now: () => now,
        },
    });
    reg.registerEffect('windowRain', windowRainEffect);
    const tick = (n = 1) => { for (let i = 0; i < n; i++) { now += 34; reg.update(now, 34); } };
    return { scene, reg, tick };
}

const liveImages = (scene) => scene.images.filter(i => !i.destroyed);

test('levels: Full moves; Reduced and Off leave clean glass with nothing behind; Full again rebuilds', () => {
    const { scene, reg, tick } = registryHarness();
    tick(3);
    assert.deepEqual(reg.roomsOf('windowRain'), ['office']);
    assert.equal(liveImages(scene).length, 2);
    const first = liveImages(scene)[0].frame;
    tick(10);
    assert.notEqual(liveImages(scene)[0].frame, first, 'Full moves');
    for (const lvl of ['reduced', 'off']) {
        reg.setLevel(lvl);
        tick(3);
        assert.deepEqual(reg.roomsOf('windowRain'), [], `${lvl}: no instance`);
        assert.equal(liveImages(scene).length, 0, `${lvl}: no image, so no frozen frame`);
        assert.equal(scene.textureMap.has('atmo_window_rain_office'), false, `${lvl}: texture removed`);
        reg.setLevel('full');
        tick(3);
        assert.equal(liveImages(scene).length, 2);
    }
    reg.setOff(['windowRain']);
    tick(2);
    assert.equal(liveImages(scene).length, 0, 'switched off by the player');
    reg.setOff([]);
    tick(2);
    reg.destroyAll();
    assert.equal(liveImages(scene).length, 0);
    assert.equal(scene.textureMap.size, 0);
});

test('a room with lighting.atmosphere windowRain false gets nothing', () => {
    const { scene, reg, tick } = registryHarness();
    setupRoom(scene, 'hall', 1);
    window.rooms.hall.position = { x: 352, y: 0 };
    tick(3);
    assert.deepEqual(reg.roomsOf('windowRain'), ['office']);
});

test('steady state creates no textures, images or arrays over 600 updates (counted through stubs)', () => {
    const scene = fakeScene();
    const counts = { createCanvas: 0, addImage: 0, createImageData: 0, putImageData: 0, textureAdd: 0, track: 0, arrays: 0, typed: 0 };
    const baseCreateCanvas = scene.textures.createCanvas;
    scene.textures.createCanvas = (...a) => {
        counts.createCanvas++;
        const t = baseCreateCanvas(...a);
        const baseCtx = t.getContext;
        t.getContext = () => {
            const c = baseCtx();
            const { createImageData, putImageData } = c;
            c.createImageData = (...b) => { counts.createImageData++; return createImageData(...b); };
            c.putImageData = (...b) => { counts.putImageData++; return putImageData(...b); };
            return c;
        };
        const baseAdd = t.add;
        t.add = (...b) => { counts.textureAdd++; return baseAdd(...b); };
        return t;
    };
    const baseImage = scene.add.image;
    scene.add.image = (...a) => { counts.addImage++; return baseImage(...a); };
    setupRoom(scene, 'office', 2);
    const ctx = ctxFor(scene, 'office');
    const baseTrack = ctx.track;
    ctx.track = (o) => { counts.track++; return baseTrack.call(ctx, o); };
    const state = windowRainEffect.build('office', true, ctx);
    const rooms = new Map([['office', { state, ctx }]]);
    assert.equal(counts.createCanvas, 1, 'one strip texture per room');
    assert.equal(counts.addImage, 2, 'one pooled image per window');
    for (let i = 0; i < 60; i++) windowRainEffect.update(i * 33, 33, rooms);
    const settled = { ...counts };

    // Count what the update can allocate: array and typed-array constructors, and the array-returning methods
    const restore = [];
    const wrapCtor = (name, key) => {
        const Orig = globalThis[name];
        const Counting = new Proxy(Orig, {
            construct(t, args, nt) { counts[key]++; return Reflect.construct(t, args, nt); },
            apply(t, self, args) { counts[key]++; return Reflect.apply(t, self, args); },
            get(t, p) {
                if (p === 'from' || p === 'of') return (...a) => { counts[key]++; return t[p](...a); };
                return Reflect.get(t, p);
            },
        });
        globalThis[name] = Counting;
        restore.push(() => { globalThis[name] = Orig; });
    };
    wrapCtor('Array', 'arrays');
    for (const n of ['Uint8Array', 'Uint8ClampedArray', 'Uint16Array', 'Uint32Array', 'Float32Array']) wrapCtor(n, 'typed');
    for (const m of ['map', 'filter', 'slice', 'concat', 'flat', 'flatMap', 'splice']) {
        const orig = Array.prototype[m];
        Array.prototype[m] = function (...a) { counts.arrays++; return orig.apply(this, a); };
        restore.push(() => { Array.prototype[m] = orig; });
    }
    try {
        for (let i = 60; i < 660; i++) windowRainEffect.update(i * 33, 33, rooms);
    } finally {
        restore.reverse().forEach(fn => fn());
    }
    assert.deepEqual(counts, settled, 'no texture, image or array creation during 600 steady updates');
    assert.equal(liveImages(scene).length, 2);
    assert.equal(scene.textureMap.size, 1);
});
