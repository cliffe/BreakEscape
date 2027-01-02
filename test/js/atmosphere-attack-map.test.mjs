// The live attack map (systems/atmosphere/attack-map.js): dots move along the picture's arcs when the level is full,
// nothing is drawn at Reduced or Off, it holds while the picture is hidden, and it goes with its room or scene.
// Run with: node test/js/atmosphere-attack-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = Object.assign(new EventTarget(), { rooms: {}, location: { search: '' } });
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { documentElement: { dataset: {} } };
const M = await import('../../public/break_escape/js/systems/atmosphere/attack-map.js');
const { createRegistry } = await import('../../public/break_escape/js/systems/atmosphere/registry.js');

function fakeScene() {
    const textures = new Map();
    const scene = { images: [], draws: 0, painted: [], shutdown: null };
    scene.events = { once: (n, f) => { scene.shutdown = f; } };
    scene.add = { image: () => {
        const o = { visible: true, destroyed: false };
        for (const [m, f] of [['setOrigin'], ['setVisible', 'visible'], ['setScale'], ['setDepth', 'depth'], ['setAlpha', 'alpha'], ['setRotation', 'rotation']]) {
            o[m] = (v) => { if (f) o[f] = v; return o; };
        }
        o.setFlip = (x, y) => { o.flipX = x; o.flipY = y; return o; };
        o.setTint = (...c) => { o.tint = c; return o; };
        o.clearTint = () => { o.tint = null; return o; };
        o.setPosition = (x, y) => { o.x = x; o.y = y; return o; };
        o.destroy = () => { o.destroyed = true; };
        scene.images.push(o);
        return o;
    } };
    scene.textures = {
        map: textures,
        exists: (k) => textures.has(k),
        remove: (k) => textures.delete(k),
        createCanvas(k) {
            const t = {
                getContext: () => ({ clearRect: () => { scene.painted = []; }, fillRect(x, y, wide, high) { assert.deepEqual([wide, high], [1, 1]); scene.painted.push([x, y, this.fillStyle]); } }),
                refresh: () => { scene.draws++; },
            };
            textures.set(k, t);
            return t;
        },
    };
    return scene;
}

function world() {
    const w = { level: 'full', scene: fakeScene(), scenario: {} };
    w.map = { texture: { key: 'threat_map1' }, x: 100, y: 50, originX: 0, originY: 0, depth: 7, alpha: 1, visible: true, active: true };
    w.rooms = { a: { objects: { m: w.map, d: { texture: { key: 'desk1' }, active: true } } } };
    w.fx = M.createAttackMap({ getScene: () => w.scene, getRooms: () => w.rooms, getScenario: () => w.scenario, level: () => w.level, rnd: () => 0.3 });
    // as the registry runs it: ready() first, update() only when it says so
    w.run = (ms, visible = ['a']) => { for (let t = 0; t < ms; t += M.STEP_MS) { w.clock += M.STEP_MS; if (w.fx.ready(w.clock)) w.fx.update(w.clock, M.STEP_MS, visible); } };
    w.clock = 0;
    return w;
}

test('arcs: whole pixels inside the picture', () => {
    assert.equal(M.ARCS.length, 6);
    for (const [x, y] of M.ARCS.flat()) assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < M.MAP_W && y >= 0 && y < M.MAP_H);
});

test('moves when on: one overlay on the map only, over it, and the dot steps along', () => {
    const w = world();
    const heads = new Set();
    for (let i = 0; i < 100; i++) {
        w.fx.update(i, M.STEP_MS, ['a']);
        const s = w.fx.overlays.get(w.map).state;
        const pix = M.pixelsOf(s);
        for (const [x, y, c] of pix) if (c === M.HEAD) heads.add(`${x},${y}`);
        assert.ok(s.packets.length <= 2);
        assert.ok(s.packets.filter(p => p.age < M.ARCS[p.arc].length * M.STEP_MS).length <= 1, 'one dot travelling');
    }
    assert.equal(w.scene.images.length, 1);
    const o = w.fx.overlays.get(w.map);
    assert.equal(o.img.depth, 7.001);
    assert.equal(o.img.visible, true, 'the overlay shows');
    assert.deepEqual([o.img.x, o.img.y], [100, 50]);
    assert.ok(heads.size > 10, 'the dot moved');
    assert.ok(w.scene.draws > 10);
});

test('the target pulses at radius 1 then 2', () => {
    const end = M.ARCS[0].length * M.STEP_MS, [x, y] = M.ARCS[0].at(-1);
    const at = (age) => M.pixelsOf({ packets: [{ arc: 0, age }] }).map(p => p.slice(0, 2).join());
    assert.ok(at(end).includes(`${x + 1},${y}`));
    assert.ok(at(end + M.PULSE_MS - 1).includes(`${x + 2},${y}`));
});

test('still at Reduced and Off: no overlay, and one already up is taken down', () => {
    for (const level of ['reduced', 'off']) {
        const w = world();
        w.level = level;
        w.run(3000);
        assert.equal(w.scene.images.length, 0);
        w.level = 'full';
        w.run(500);
        w.level = level;
        w.run(100);
        assert.equal(w.fx.overlays.size, 0);
        assert.equal(w.scene.textures.map.size, 0);
        assert.ok(w.scene.images[0].destroyed);
    }
});

test('stops while the picture is hidden', () => {
    const w = world();
    w.run(3000);
    const o = w.fx.overlays.get(w.map), draws = w.scene.draws, state = JSON.stringify(o.state);
    w.map.visible = false;
    w.run(3000);
    assert.equal(o.img.visible, false);
    assert.equal(w.scene.draws, draws);
    assert.equal(JSON.stringify(o.state), state);
});

test('cleans up when the room is not shown, is switched off, or the scene shuts down', () => {
    for (const go of [(w) => w.run(100, []), (w) => { w.scenario = { rooms: { a: { lighting: { atmosphere: false } } } }; w.run(100); },
        (w) => { w.map.active = false; w.run(100); }, (w) => w.scene.shutdown()]) {
        const w = world();
        w.run(500);
        go(w);
        assert.equal(w.fx.overlays.size, 0);
        assert.equal(w.scene.textures.map.size, 0);
        assert.ok(w.scene.images[0].destroyed);
    }
});

test('runs as a registry ticker in a scenario with no atmosphere block', () => {
    const w = world();
    const reg = createRegistry({ deps: { getScenario: () => w.scenario } });
    reg.registerTicker('attackMap', { everyMs: M.STEP_MS, update: w.fx.update });
    for (let i = 0; i < 10; i++) reg.update(i * 50, 50, ['a']);
    assert.equal(w.fx.overlays.size, 1);
});

test('what is painted on the canvas is the dot and its arc, in the map colours', () => {
    const w = world();
    let frames = 0;
    for (let i = 0; i < 60; i++) {
        w.run(M.STEP_MS);
        const want = M.pixelsOf(w.fx.overlays.get(w.map).state);
        assert.deepEqual(w.scene.painted, want);
        if (want.some(p => p[2] === M.HEAD)) frames++;
    }
    assert.ok(frames > 10);
});

test('each overlay has its own texture, and dropping one leaves the others', () => {
    const w = world();
    w.run(100);
    const first = w.fx.overlays.get(w.map).key;
    w.run(100, []);
    w.run(100);
    assert.notEqual(w.fx.overlays.get(w.map).key, first);
    const twin = { ...w.map };
    w.rooms.a.objects.n = twin;
    w.run(100);
    const keys = [...w.fx.overlays.values()].map(o => o.key);
    assert.equal(new Set(keys).size, 2);
    w.map.active = false;
    w.run(100);
    assert.deepEqual([...w.scene.textures.map.keys()], [w.fx.overlays.get(twin).key]);
});

test('flip, rotation and tint follow the picture, and changes to them', () => {
    const w = world();
    Object.assign(w.map, { flipX: true, rotation: 0.5, isTinted: true, tintTopLeft: 1, tintTopRight: 2, tintBottomLeft: 3, tintBottomRight: 4, tintFill: true });
    w.run(100);
    const { img } = w.fx.overlays.get(w.map);
    assert.deepEqual([img.flipX, img.flipY, img.rotation, img.tint, img.tintFill], [true, false, 0.5, [1, 2, 3, 4], true]);
    Object.assign(w.map, { flipX: false, flipY: true, rotation: 0, isTinted: false, tintFill: false });
    w.run(100);
    assert.deepEqual([img.flipX, img.flipY, img.rotation, img.tint, img.tintFill], [false, true, 0, null, false]);
});

test('costs nothing below Full or with no map: the visible rooms are never worked out', () => {
    for (const setUp of [(w) => { w.level = 'reduced'; }, (w) => { delete w.rooms.a.objects.m; }]) {
        const w = world();
        setUp(w);
        let walks = 0, updates = 0;
        const reg = createRegistry({ deps: { getScenario: () => w.scenario, getRooms: () => { walks++; return {}; } } });
        reg.registerTicker('attackMap', { everyMs: M.STEP_MS, ready: w.fx.ready, update: () => { updates++; } });
        for (let i = 0; i < 40; i++) reg.update(i * 50, 50);
        assert.deepEqual([walks, updates], [0, 0]);
    }
});

test('a map in a room loaded later starts within a second', () => {
    const w = world();
    delete w.rooms.a.objects.m;
    w.run(500);
    w.rooms.a.objects.m = w.map;
    w.run(1000);
    assert.equal(w.fx.overlays.size, 1);
});

// last: this registers on the shared registry
test('index.js imports the module: window.atmosphere.update puts the overlay on the map', async () => {
    const w = world();
    w.scene.sys = {};
    w.scene.cameras = {};
    Object.assign(window, { game: w.scene, rooms: w.rooms, gameScenario: {} });
    await import('../../public/break_escape/js/systems/atmosphere/index.js');
    let painted = 0;
    for (let i = 0; i < 100; i++) { window.atmosphere.update(i * 50, 50, ['a']); painted = Math.max(painted, w.scene.painted.length); }
    assert.equal(w.scene.images.length, 1);
    assert.equal(w.scene.images[0].visible, true);
    assert.ok(painted > 0);
});
