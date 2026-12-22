// Rain effect (systems/atmosphere/rain.js): outdoor only, pooled, every streak inside its own room's rect.
// Run with: node test/js/atmosphere-rain.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// rain.js imports registry.js, which reads window lazily; the stubs below are set per test.
const { rainEffect, isOutdoorRoom, streakCount, waterRects, rainRect, setRainRandom, STREAK_POOL, SPLASH_POOL, STREAK_W, STREAK_H } =
    await import('../../public/break_escape/js/systems/atmosphere/rain.js');

function fakeSprite(x, y, key) {
    const s = { x, y, key, alpha: 1, visible: true, blend: null, destroyed: false };
    s.setOrigin = () => s;
    s.setDepth = () => s;
    s.setBlendMode = (b) => { s.blend = b; return s; };
    s.setAlpha = (a) => { s.alpha = a; return s; };
    s.setVisible = (v) => { s.visible = v; return s; };
    s.setPosition = (px, py) => { s.x = px; s.y = py; return s; };
    s.destroy = () => { s.destroyed = true; };
    return s;
}

function fakeScene() {
    const textures = new Set();
    const sprites = [];
    return {
        sprites,
        textures: {
            exists: (k) => textures.has(k),
            createCanvas: (k) => { textures.add(k); return { getContext: () => ({ fillRect() {} }), refresh() {}, setFilter() {} }; },
        },
        add: { image: (x, y, k) => { const s = fakeSprite(x, y, k); sprites.push(s); return s; } },
    };
}

const scenario = {
    atmosphere: { rain: { intensity: 1, spray: true } },
    rooms: {
        quay: { outdoor: { openSides: ['south', 'west'] }, lighting: { atmosphere: { waterLap: { edges: [{ x: 2, y: 8, w: 4, side: 'n' }] } } } },
        porch: { outdoor: { openSides: ['east'] } },
        hall: { connections: { east: 'quay' } },
    },
};
const rects = { quay: { x: 640, y: 0, w: 640, h: 480 }, hall: { x: 0, y: 0, w: 640, h: 480 } };

function setup(roomId = 'quay', cfg = { intensity: 1, spray: true }) {
    globalThis.window = { rooms: {} };
    for (const id of Object.keys(rects)) {
        const r = rects[id];
        window.rooms[id] = { position: { x: r.x, y: r.y }, map: { widthInPixels: r.w, heightInPixels: r.h } };
    }
    const scene = fakeScene();
    const ctx = {
        scene, scenario, roomId, tracked: [], textures: [],
        track(o) { this.tracked.push(o); return true; },
        trackTexture(k) { this.textures.push(k); return k; },
    };
    return { scene, ctx, state: rainEffect.build(roomId, cfg, ctx) };
}

function seeded() {
    let a = 12345;
    setRainRandom(() => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; });
}

test('outdoor means an outdoor block with open sides', () => {
    assert.equal(isOutdoorRoom(scenario, 'quay'), true);
    assert.equal(isOutdoorRoom(scenario, 'hall'), false);
    assert.equal(isOutdoorRoom({ rooms: { a: { outdoor: { openSides: [] } } } }, 'a'), false);
    assert.equal(isOutdoorRoom(scenario, 'nope'), false);
});

test('an indoor room builds nothing, even with rain set at the top level', () => {
    seeded();
    const { scene, state, ctx } = setup('hall');
    assert.equal(state, null);
    assert.equal(scene.sprites.length, 0);
    assert.equal(ctx.tracked.length, 0);
});

test('pool cap: intensity sets the streak count, never above the pool; spray adds the splash pool', () => {
    seeded();
    assert.equal(streakCount(1), STREAK_POOL);
    assert.equal(streakCount(5), STREAK_POOL);
    assert.equal(streakCount(0.5), STREAK_POOL / 2);
    assert.equal(streakCount(0), 1);
    assert.equal(streakCount(undefined), STREAK_POOL / 2);
    const { state, ctx } = setup();
    assert.equal(state.sprites.length, STREAK_POOL);
    assert.equal(state.splashes.length, SPLASH_POOL);
    assert.equal(ctx.tracked.length, STREAK_POOL + SPLASH_POOL);
    const noSpray = setup('quay', { intensity: 1 });
    assert.equal(noSpray.state.splashes.length, 0);
});

test('every streak stays inside the room rect through many frames, and positions are integers', () => {
    seeded();
    const { state } = setup();
    const r = rainRect(scenario, 'quay', rects.quay);
    const rooms = new Map([['quay', { state }]]);
    for (let f = 0; f < 600; f++) {
        rainEffect.update(f * 33, 33, rooms);
        for (const s of state.sprites) {
            assert.ok(Number.isInteger(s.x) && Number.isInteger(s.y));
            if (!s.visible) continue;   // a streak still above the top or past the right edge is hidden until it falls in
            assert.ok(s.x >= r.x && s.x + STREAK_W <= r.x + r.w, `x ${s.x} outside`);
            assert.ok(s.y >= r.y && s.y + STREAK_H <= r.y + r.h, `y ${s.y} outside`);
        }
    }
});

test('rainRect: wall strips stay dry, open joins and an open foot do not', () => {
    const rect = { x: 100, y: 200, w: 352, h: 320 };
    const at = (room, extra = {}) => rainRect({ rooms: { a: room, ...extra } }, 'a', rect);
    // open foot, nothing beyond it: only the side columns stay dry
    assert.deepEqual(at({ outdoor: { openSides: ['south'] } }), { x: 132, y: 200, w: 288, h: 320 });
    // closed foot, no room there: its wall row stays dry
    assert.deepEqual(at({ outdoor: { openSides: ['north'] } }), { x: 132, y: 200, w: 288, h: 288 });
    // a room to the south with an ordinary door is drawn over the last two rows, open side or not
    for (const openSides of [['north'], ['south']]) {
        assert.deepEqual(at({ outdoor: { openSides }, connections: { south: ['b', 'c'] } }), { x: 132, y: 200, w: 288, h: 256 });
    }
    // an open side with no join is still an edge; an open join rains right across
    const open = { outdoor: { openSides: ['east', 'south'] }, connections: { east: 'b', south: 'c' } };
    assert.deepEqual(at(open), { x: 132, y: 200, w: 288, h: 256 });
    assert.deepEqual(at(open, {
        b: { outdoor: { openSides: ['west'] }, connections: { west: 'a' } },
        c: { outdoor: { openSides: ['north'] }, connections: { north: 'a' } },
    }), { x: 132, y: 200, w: 320, h: 320 });
});

test('no streak or splash lies inside a neighbouring indoor room rect (open join)', () => {
    seeded();
    const { state } = setup();
    const rooms = new Map([['quay', { state }]]);
    const hall = rects.hall;
    for (let f = 0; f < 300; f++) {
        rainEffect.update(f * 33, 33, rooms);
        for (const s of [...state.sprites, ...state.splashes].filter(o => o.visible)) {
            const inside = s.x < hall.x + hall.w && s.x + 1 > hall.x && s.y < hall.y + hall.h && s.y + 1 > hall.y;
            assert.equal(inside, false);
        }
    }
});

test('spray splashes sit inside the water rect and nowhere else', () => {
    seeded();
    const { state } = setup();
    const w = waterRects({ edges: [{ x: 2, y: 8, w: 4 }] }, rects.quay)[0];
    assert.deepEqual(w, { x: 640 + 64, y: 256, w: 128, h: 32 });
    const rooms = new Map([['quay', { state }]]);
    for (let f = 0; f < 200; f++) {
        rainEffect.update(f * 33, 33, rooms);
        for (const s of state.splashes) {
            assert.ok(s.x >= w.x && s.x + 4 <= w.x + w.w && s.y >= w.y && s.y + 2 <= w.y + w.h);
        }
    }
});

test('waterRects: w and e edges are a one-tile column h tiles long; n and s stay a tile-deep row', () => {
    const room = rects.quay;
    assert.deepEqual(waterRects({ edges: [{ x: 2, y: 8, w: 4, side: 'n' }] }, room), [{ x: 704, y: 256, w: 128, h: 32 }]);
    assert.deepEqual(waterRects({ edges: [{ x: 2, y: 8, w: 4, side: 's' }] }, room), [{ x: 704, y: 256, w: 128, h: 32 }]);
    assert.deepEqual(waterRects({ edges: [{ x: 5, y: 4, w: 1, h: 3, side: 'w' }] }, room), [{ x: 640 + 160, y: 128, w: 32, h: 96 }]);
    assert.deepEqual(waterRects({ edges: [{ x: 5, y: 4, w: 2, h: 3, side: 'e' }] }, room), [{ x: 640 + 192, y: 128, w: 32, h: 96 }]);
    assert.deepEqual(waterRects({ edges: [{ x: 5, y: 4, w: 1, side: 'w' }] }, room), [{ x: 640 + 160, y: 128, w: 32, h: 32 }]);
    assert.deepEqual(waterRects({ edges: [{ x: 5, y: 14, w: 1, h: 3, side: 'w' }] }, room), [{ x: 640 + 160, y: 448, w: 32, h: 32 }]);
});

test('density is even left to right: the leftward drift does not thin the bottom-left', () => {
    seeded();
    const { state } = setup('quay', { intensity: 1 });
    const r = rainRect(scenario, 'quay', rects.quay);
    const rooms = new Map([['quay', { state }]]);
    const bins = [0, 0, 0, 0];
    for (let f = 0; f < 3000; f++) {
        rainEffect.update(f * 33, 33, rooms);
        for (const s of state.sprites) if (s.visible) bins[Math.min(3, Math.floor((s.x - r.x) / (r.w / 4)))]++;
    }
    assert.ok(Math.min(...bins) / Math.max(...bins) > 0.6, `bins ${bins}`);
});

test('density is even top to bottom: the foot of the room gets as much rain as the top', () => {
    seeded();
    const { state } = setup('quay', { intensity: 1 });
    const r = rainRect(scenario, 'quay', rects.quay);
    const rooms = new Map([['quay', { state }]]);
    const bins = [0, 0, 0, 0, 0, 0];
    let shown = 0;
    for (let f = 0; f < 3000; f++) {
        rainEffect.update(f * 33, 33, rooms);
        for (const s of state.sprites) if (s.visible) { bins[Math.min(5, Math.floor((s.y - r.y) / (r.h / 6)))]++; shown++; }
    }
    assert.ok(Math.min(...bins) / Math.max(...bins) > 0.75, `bins ${bins}`);
    assert.ok(shown / 3000 > STREAK_POOL * 0.5, `only ${shown / 3000} streaks on show`);
});

test('seeded generator gives the same drops twice', () => {
    seeded();
    const a = setup().state.sprites.map(s => [s.x, s.y]);
    seeded();
    const b = setup().state.sprites.map(s => [s.x, s.y]);
    assert.deepEqual(a, b);
});

test('build tracks every sprite and texture with the registry and keeps no timers or listeners', () => {
    seeded();
    const { ctx, scene } = setup();
    assert.equal(ctx.tracked.length, scene.sprites.length);
    assert.equal(ctx.textures.length, 2);
    for (const s of scene.sprites) assert.equal(s.blend, 'ADD');
    assert.equal(rainEffect.destroy, undefined);   // nothing held outside ctx, so the registry teardown is all it needs
});
