// The live attack map (systems/atmosphere/attack-map.js): dots move along the picture's arcs when the level is full,
// nothing is drawn at Reduced or Off, it holds while the picture is hidden, and it goes with its room or scene.
// Run with: node test/js/atmosphere-attack-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { rooms: {} };
const M = await import('../../public/break_escape/js/systems/atmosphere/attack-map.js');
const { createRegistry } = await import('../../public/break_escape/js/systems/atmosphere/registry.js');

function fakeScene() {
    const textures = new Map();
    const scene = { images: [], draws: 0, painted: [], shutdown: null };
    scene.events = { once: (n, f) => { scene.shutdown = f; } };
    scene.add = { image: () => {
        const o = { visible: true, destroyed: false };
        for (const [m, f] of [['setOrigin'], ['setVisible', 'visible'], ['setScale'], ['setDepth', 'depth'], ['setAlpha', 'alpha']]) {
            o[m] = (v) => { if (f) o[f] = v; return o; };
        }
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
                getContext: () => ({ clearRect: () => { scene.painted = []; }, fillRect: (x, y) => scene.painted.push([x, y]) }),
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
    w.run = (ms, visible = ['a']) => { for (let t = 0; t < ms; t += M.STEP_MS) w.fx.update(t, M.STEP_MS, visible); };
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
    assert.equal(w.fx.overlays.get(w.map).img.depth, 7.001);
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
