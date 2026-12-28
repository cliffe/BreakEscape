// Window daylight (systems/atmosphere/window-light.js): options, night, the soft patch texture, clouds,
// window finding, the floor patch (a SCREEN image above the tile layers, cropped to its room) and the light hook.
// Run with: node test/js/atmosphere-window-light.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { rooms: {}, gameState: { globalVariables: {} } };
const W = await import('../../public/break_escape/js/systems/atmosphere/window-light.js');
const { windowLightOptions, isNight, patchAlpha, patchPixels, cloudFactor, findWindows, floorPatchDepth, cropInRoom, windowLightEffect: fx } = W;

test('options: defaults, clamps, colour, spans', () => {
    const d = windowLightOptions(true);
    assert.equal(d.strength, 0.35); assert.equal(d.length, 3); assert.equal(d.color, 0xffe8c4);
    assert.equal(d.blinds, null); assert.equal(d.clouds, true); assert.equal(d.night, false);
    const o = windowLightOptions({ strength: 5, length: 0, color: '#112233', blinds: false, clouds: false, night: 'globalVars.night === true', windows: [[2, 3], [1, 0], 'x'] });
    assert.equal(o.strength, 0.7); assert.equal(o.length, 1); assert.equal(o.color, 0x112233);
    assert.equal(o.blinds, false); assert.equal(o.clouds, false); assert.equal(o.night, 'globalVars.night === true');
    assert.deepEqual(o.spans, [[2, 3]]);
});

test('night: true, a condition on globalVars, or off', () => {
    assert.equal(isNight(true), true);
    assert.equal(isNight(false), false);
    assert.equal(isNight('globalVars.night === true', { night: true }), true);
    assert.equal(isNight('globalVars.night === true', { night: false }), false);
    assert.equal(isNight(undefined), false);
});

const G = W.patchGeometry(40, 96);

test('patch geometry: one texel per world px, room for the spread, the slant and a soft edge', () => {
    assert.equal(G.th, 96);
    assert.equal(G.slant, Math.round(96 * W.SLANT));
    assert.ok(G.tw >= 40 * W.SPREAD + G.slant + 2 * W.EDGE - 1);
    assert.ok(G.left > 0 && G.left < G.tw / 2);
});

test('patch: bright at the floor top under the window, fading down the floor, leaning right, soft sides, clear edges', () => {
    const mid = (j) => patchAlpha(G.left + 20 + G.slant * (j + 0.5) / G.th, j, G);
    assert.ok(mid(8) > 0.85, `near the window ${mid(8)}`);
    assert.ok(mid(8) > mid(40) && mid(40) > mid(80), 'fades down the floor');
    assert.ok(mid(G.th - 1) < 0.02);
    assert.ok(patchAlpha(G.left + 20, 8, G) > patchAlpha(G.left + 20, 80, G), 'the window column is lit near the wall');
    assert.ok(patchAlpha(G.left + 20 + G.slant * 0.6, 60, G) > patchAlpha(G.left + 2, 60, G), 'it leans right');
    for (let j = 0; j < G.th; j++) assert.ok(patchAlpha(0, j, G) < 0.02 && patchAlpha(G.tw - 1, j, G) < 0.02, `edge row ${j}`);
    for (let i = 1; i < G.tw; i++) assert.ok(Math.abs(patchAlpha(i, 12, G) - patchAlpha(i - 1, 12, G)) < 0.34, `step at ${i}`);
    // dimmer at the sides than in the middle, a little
    assert.ok(patchAlpha(G.left + 20 + G.slant * 12.5 / G.th, 12, G) > patchAlpha(G.left + 6 + G.slant * 12.5 / G.th, 12, G));
});

test('blinds cut crisp slat shadows; without blinds a column falls smoothly', () => {
    const col = (b) => Array.from({ length: G.th }, (_, j) => patchAlpha(G.left + 20 + G.slant * (j + 0.5) / G.th, j, G, b));
    const turns = (a) => a.slice(1, -1).filter((v, k) => (v - a[k]) * (a[k + 2] - v) < 0).length;
    assert.ok(turns(col(true)) >= 6, 'stripes');
    assert.ok(turns(col(false)) <= 1, 'plain is one hump');
    const c = col(true);
    assert.ok(c[13] < c[15] * 0.6, `a slat near the window is clearly darker: ${c[13]} vs ${c[15]}`);
    const px = patchPixels(G, true);
    assert.equal(px.length, G.tw * G.th * 4);
    assert.equal(px[0], 255);
});

test('clouds: between 0.55 and 1, slow (no fast change), deterministic, and they do pass', () => {
    let min = 1, maxStep = 0;
    let prev = cloudFactor(0, 7);
    for (let t = 100; t < 600000; t += 100) {
        const v = cloudFactor(t, 7);
        assert.ok(v >= 0.55 && v <= 1);
        maxStep = Math.max(maxStep, Math.abs(v - prev));
        prev = v; min = Math.min(min, v);
    }
    assert.ok(min < 0.9, 'a cloud passes in ten minutes');
    assert.ok(maxStep < 0.02, `changes slowly per 100 ms: ${maxStep}`);
    assert.equal(cloudFactor(123456, 3), cloudFactor(123456, 3));
});

const sprite = (key, x, y, w, h, extra = {}) => ({ texture: { key }, x, y, displayWidth: w, displayHeight: h, originX: 0, originY: 0, visible: true, active: true, ...extra });

test('findWindows: back-wall window sprites (blinds from the key), painted spans, not side or rain textures; every patch starts at the floor top', () => {
    const objs = {
        a: sprite('window_blinds1', 1150, 518, 40, 32),          // bottom 550, 50 below the room top
        b: sprite('lw_sash_window1', 1300, 510, 40, 40),
        c: sprite('window_blinds1', 1000, 700, 40, 32),          // low on a side wall
        d: sprite('desk1', 1100, 520, 40, 32),
        e: sprite('window_rain_overlay', 1200, 510, 40, 32),
    };
    const ws = findWindows(objs, { x: 1000, y: 500 }, windowLightOptions({ windows: [[2, 1]] }));
    assert.deepEqual(ws.map(w => [w.x, w.y, w.w, w.blinds]), [[1064, 564, 32, false], [1150, 564, 40, true], [1300, 564, 40, false]]);
    const forced = findWindows(objs, { x: 1000, y: 500 }, windowLightOptions({ blinds: true }));
    assert.ok(forced.every(w => w.blinds));
});

function fakeImage() {
    const im = { x: 0, y: 0, depth: 0, alpha: 1, visible: true, crop: null, blend: null, tint: null };
    for (const [k, f] of Object.entries({ setOrigin() {}, setDepth(d) { im.depth = d; }, setBlendMode(b) { im.blend = b; }, setTint(t) { im.tint = t; },
        setAlpha(a) { im.alpha = a; }, setVisible(v) { im.visible = v; }, setCrop(...c) { im.crop = c; } })) im[k] = (...a) => { f(...a); return im; };
    return im;
}

function fakeCtx(roomId, made, images = []) {
    return {
        roomId, reduced: false,
        scene: {
            textures: {
                exists: (k) => made.includes(k),
                createCanvas: (k) => { made.push(k); return { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }), refresh() {} }; },
            },
            add: { image: (x, y, key) => { const im = fakeImage(); im.x = x; im.y = y; im.key = key; images.push(im); return im; } },
        },
        trackTexture: () => assert.fail('patch textures are kept for the game, never tracked by the room'),
        track: (o) => o,
    };
}

const ROOM_LAYERS = { r_walls: { depth: 564.2 }, r_room: { depth: 564.4 } };

test('floorPatchDepth: just above the highest tile layer, below every object; a default without layers', () => {
    assert.ok(Math.abs(floorPatchDepth({ position: { x: 0, y: 500 }, layers: ROOM_LAYERS }) - 564.42) < 1e-9);
    assert.ok(Math.abs(floorPatchDepth({ position: { x: 0, y: 500 } }) - 564.42) < 1e-9);
    assert.ok(floorPatchDepth({ position: { x: 0, y: 500 }, layers: ROOM_LAYERS }) < 564 + 0.5, 'below an object standing at the floor top');
    // a layer above the default depth is read; one at or above the floor top's objects is not
    const stacked = { position: { x: 0, y: 500 }, layers: { a: { depth: 564.45 }, high: { depth: 600 } } };
    assert.ok(Math.abs(floorPatchDepth(stacked) - 564.47) < 1e-9);
});

test('cropInRoom: the part of a patch inside its room', () => {
    assert.deepEqual(cropInRoom(100, 60, 0, 640), { x: 0, w: 60 });
    assert.deepEqual(cropInRoom(-13, 120, 0, 640), { x: 13, w: 107 });
    assert.deepEqual(cropInRoom(600, 60, 0, 640), { x: 0, w: 40 });
    assert.equal(cropInRoom(700, 60, 0, 640).w, 0);
});

test('floor patch: one SCREEN image per window above the tile layers, tinted, alpha set in update; light-map stamp at MAP_SHARE; night fades both', () => {
    window.rooms.r = { position: { x: 1000, y: 500 }, layers: ROOM_LAYERS, map: { widthInPixels: 640 }, objects: { a: sprite('window_blinds1', 1150, 518, 40, 32) } };
    window.rooms.empty = { position: { x: 0, y: 0 }, objects: {} };
    window.gameState.globalVariables = { night: false };
    const made = [], images = [];
    const ctx = fakeCtx('r', made, images);
    const st = fx.build('r', { night: 'globalVars.night === true', clouds: false }, ctx);
    const g = W.patchGeometry(40, 96);
    const key = `atmo-winlight-b-40x${g.th}`;
    assert.deepEqual(made, [key], 'the texture is made at build, outside the light-map pass');
    assert.equal(images.length, 1);
    const im = images[0];
    assert.equal(im.key, key);
    assert.deepEqual([im.x, im.y], [1150 - g.left, 564], 'on the floor top, under the window');
    assert.ok(Math.abs(im.depth - 564.42) < 1e-9);
    assert.equal(im.blend, 3, 'SCREEN (Phaser.BlendModes.SCREEN)');
    assert.equal(im.tint, 0xffe8c4);
    assert.equal(im.crop, null, 'inside its room: not cropped');
    const rooms = new Map([['r', { state: st, ctx }]]);
    fx.update(0, 33, rooms);
    assert.equal(im.visible, true);
    assert.ok(Math.abs(im.alpha - 0.35) < 1e-9);
    const stamps = [];
    const api = { image: (...a) => stamps.push(a) };
    fx.light(st, api, ctx); fx.light(st, api, ctx);
    assert.deepEqual(made, [key], 'no texture made in the light pass');
    assert.equal(stamps.length, 2);
    const [k, x, y, sx, sy, color, alpha] = stamps[0];
    assert.deepEqual([k, x, y, sx, sy, color], [key, 1150 - g.left, 564, 1, 1, 0xffe8c4]);
    assert.ok(Math.abs(alpha - 0.35 * W.MAP_SHARE) < 1e-9);
    // Night comes: checked about once a second, faded over about two seconds
    window.gameState.globalVariables.night = true;
    fx.update(1000, 1000, rooms);
    assert.equal(st.night, true);
    assert.ok(st.level > 0 && st.level < 1, 'fading, not cut');
    assert.ok(im.alpha > 0 && im.alpha < 0.35);
    fx.update(2000, 1000, rooms);
    assert.equal(st.level, 0);
    assert.equal(im.visible, false);
    stamps.length = 0;
    fx.light(st, api, ctx);
    assert.equal(stamps.length, 0);
    // No window: no texture, no image, nothing drawn
    const made2 = [], images2 = [];
    const st2 = fx.build('empty', true, fakeCtx('empty', made2, images2));
    fx.light(st2, api);
    assert.equal(made2.length + images2.length + stamps.length, 0);
});

test('a patch reaching past a side wall is cropped to its room', () => {
    window.rooms.edge = { position: { x: 0, y: 0 }, map: { widthInPixels: 160 }, objects: {} };
    const images = [];
    fx.build('edge', { windows: [[4, 1]] }, fakeCtx('edge', [], images));
    const g = W.patchGeometry(32, 96);
    assert.equal(images.length, 1);
    assert.deepEqual(images[0].crop, [0, 0, 160 - (128 - g.left), g.th]);
});

test('a span wholly outside its room (past a narrow room\'s wall) lights nothing: no image, no light-map stamp', () => {
    // The pale room once was 7 tiles wide with a span at tile 7: its patch fell on the staff room next door
    window.rooms.narrow = { position: { x: -224, y: 0 }, map: { widthInPixels: 224 }, objects: {} };
    const made = [], images = [], stamps = [];
    const ctx = fakeCtx('narrow', made, images);
    const st = fx.build('narrow', { windows: [[7, 2], [2, 1]], clouds: false }, ctx);
    assert.equal(st.windows.length, 1, 'only the span inside the room is kept');
    assert.equal(images.length, 1);
    fx.update(0, 33, new Map([['narrow', { state: st, ctx }]]));
    fx.light(st, { image: (...a) => stamps.push(a) }, ctx);
    assert.equal(stamps.length, 1);
    assert.ok(stamps[0][1] < 0, 'the one stamp is the inside span\'s, left of the room next door');
});

test('a window that turns up after build is found, with its texture made outside the light pass', () => {
    const room = { position: { x: 1000, y: 500 }, objects: {} };
    window.rooms.late = room;
    const made = [], stamps = [];
    const ctx = fakeCtx('late', made);
    const st = fx.build('late', { clouds: false }, ctx);
    const api = { image: (...a) => stamps.push(a) };
    fx.light(st, api, ctx);
    assert.equal(stamps.length, 0);
    room.objects.w = sprite('window_blinds1', 1150, 518, 40, 32);
    fx.update(1000, 1000, new Map([['late', { state: st, ctx }]]));
    assert.deepEqual(made, ['atmo-winlight-b-40x96']);
    fx.light(st, api, ctx);
    assert.equal(stamps.length, 1);
});

test('coming back to a room, or another with windows of the same size, makes no texture again', () => {
    const made = [];
    for (const id of ['v1', 'v1', 'v2']) {
        window.rooms[id] = { position: { x: 0, y: 0 }, objects: { w: sprite('window_blinds1', 150, 18, 40, 32) } };
        fx.build(id, true, fakeCtx(id, made));
    }
    assert.deepEqual(made, ['atmo-winlight-b-40x96']);
});

test('a light-map stamp cut by a side wall uses a frame holding only the part inside the room', () => {
    window.rooms.east = { position: { x: 0, y: 0 }, map: { widthInPixels: 160 }, objects: {} };
    const made = [], stamps = [], frames = new Map();
    const ctx = fakeCtx('east', made);
    ctx.scene.textures.get = () => ({ has: (n) => frames.has(n), add: (n, ...r) => frames.set(n, r) });
    const st = fx.build('east', { windows: [[4, 1]], clouds: false }, ctx);
    const g = W.patchGeometry(32, 96);
    const w = 160 - (128 - g.left);
    fx.light(st, { image: (...a) => stamps.push(a) });
    const [, x, , , , , , frame] = stamps[0];
    assert.equal(x, 128 - g.left);
    assert.deepEqual(frames.get(frame), [0, 0, 0, w, g.th]);
});

test('a painted span stays dark until its room is shown', () => {
    const layers = { floor: { depth: 64.1, visible: false }, walls: { depth: 64.2, visible: false } };
    window.rooms.unseen = { position: { x: 0, y: 0 }, layers, objects: {} };
    const images = [], stamps = [];
    const ctx = fakeCtx('unseen', [], images);
    const st = fx.build('unseen', { windows: [[2, 1]], clouds: false }, ctx);
    const rooms = new Map([['unseen', { state: st, ctx }]]);
    const api = { image: (...a) => stamps.push(a) };
    fx.update(0, 33, rooms); fx.light(st, api);
    assert.equal(images[0].visible === true, false);
    assert.equal(stamps.length, 0);
    for (const l of Object.values(layers)) l.visible = true;
    fx.update(0, 33, rooms); fx.light(st, api);
    assert.equal(images[0].visible, true);
    assert.equal(stamps.length, 1);
});

test('clouds held still when reduced, moving at full', () => {
    const st = fx.build('r', true);
    const reducedCtx = { reduced: true };
    let lo = 1;
    for (let t = 0; t < 400000; t += 1000) { fx.update(t, 33, new Map([['r', { state: st, ctx: reducedCtx }]])); lo = Math.min(lo, st.cloud); }
    assert.equal(lo, 1);
    for (let t = 0; t < 400000; t += 1000) { fx.update(t, 33, new Map([['r', { state: st, ctx: { reduced: false } }]])); lo = Math.min(lo, st.cloud); }
    assert.ok(lo < 1);
});

test('registered as a cheap effect with a light hook', async () => {
    const { registry } = await import('../../public/break_escape/js/systems/atmosphere/registry.js');
    const e = registry.listEffects().find(x => x.id === 'windowLight');
    assert.ok(e && e.cheap);
});
