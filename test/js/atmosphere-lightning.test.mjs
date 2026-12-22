// Lightning effect (systems/atmosphere/lightning.js): one scheduler, gap and strength limits, one soft flash,
// outdoor and nearby only, nothing under reduced motion. Run with: node test/js/atmosphere-lightning.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const L = await import('../../public/break_escape/js/systems/atmosphere/lightning.js');
const { lightningEffect, createScheduler, envelope, peakOf, gapRangeMs, lightningSource, setLightningRandom, getScheduler } = L;

const scenario = {
    atmosphere: { lightning: { gapS: [2, 3], strength: 0.9 } },
    rooms: {
        quay: { outdoor: { openSides: ['south'] }, connections: { north: 'porch' } },
        porch: { connections: { south: 'quay', north: 'hall' } },
        hall: { connections: { south: 'porch', down: 'cellar' } },
        cellar: { connections: { up: 'hall' } },
        yard: { outdoor: { openSides: ['east'] }, lighting: { atmosphere: { lightning: false } } },
    },
};
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test('gap is held to 8 s minimum and strength to 0.2, whatever the scenario says', () => {
    assert.deepEqual(gapRangeMs({ gapS: [2, 3] }), [8000, 8000]);
    assert.deepEqual(gapRangeMs({ gapS: [20, 10] }), [20000, 20000]);
    assert.deepEqual(gapRangeMs(undefined), [14000, 40000]);
    assert.equal(peakOf({ strength: 0.9 }), 0.2);
    assert.equal(peakOf({ strength: -1 }), 0);
    assert.equal(peakOf({}), 0.12);
});

test('envelope: rise 120 ms, fall 400 ms, steps only, never above the peak, zero outside', () => {
    const peak = 0.12;
    assert.equal(envelope(-5, peak), 0);
    assert.equal(envelope(0, peak), 0);
    assert.equal(envelope(120, peak), peak);
    assert.equal(envelope(520, peak), 0);
    assert.ok(envelope(60, peak) > 0 && envelope(60, peak) < peak);
    assert.ok(envelope(320, peak) < peak && envelope(320, peak) > 0);
    const levels = new Set();
    let prevRise = -1;
    for (let t = 0; t < 520; t++) {
        const a = envelope(t, peak);
        assert.ok(a <= peak + 1e-9);
        levels.add(a);
        if (t <= 120) { assert.ok(a >= prevRise); prevRise = a; }
    }
    assert.ok(levels.size <= 5);   // zero plus four steps
});

test('scheduler: gaps are at least 8 s over a long seeded run, one flash at a time', () => {
    const s = createScheduler({ random: seq(0, 0.3, 0.9, 0.5, 0.1) });
    const cfg = { gapS: [8, 12], strength: 0.1 };
    const starts = [];
    let last = s.state.flashes;
    for (let t = 0; t < 600000; t += 33) {
        s.step(t, cfg);
        if (s.state.flashes !== last) { starts.push(t); last = s.state.flashes; }
    }
    assert.ok(starts.length >= 40);
    for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 8000 - 33, `gap ${starts[i] - starts[i - 1]}`);
});

test('scheduler: same seed, same flash times', () => {
    const run = () => {
        const s = createScheduler({ random: seq(0.2, 0.8, 0.4) });
        const out = [];
        let last = 0;
        for (let t = 0; t < 200000; t += 50) { s.step(t, {}); if (s.state.flashes !== last) { out.push(t); last = s.state.flashes; } }
        return out;
    };
    assert.deepEqual(run(), run());
});

test('scheduler: a flash is one rise and one fall, with no second peak', () => {
    const s = createScheduler({ random: () => 0 });
    s.step(0, { gapS: [8, 8] });
    let t = 8000;
    const samples = [];
    for (; t < 8000 + 2000; t += 10) samples.push(s.step(t, { gapS: [8, 8] }));
    const peakAt = samples.indexOf(Math.max(...samples));
    assert.ok(samples.slice(0, peakAt).every((v, i, a) => i === 0 || v >= a[i - 1]));
    assert.ok(samples.slice(peakAt).every((v, i, a) => i === 0 || v <= a[i - 1]));
    assert.equal(s.state.flashes, 1);
    assert.equal(samples[samples.length - 1], 0);
});

test('scheduler idles with no config, and starts a fresh gap when the player comes back (no instant flash)', () => {
    const s = createScheduler({ random: () => 0 });
    const cfg = { gapS: [8, 8] };
    s.step(0, cfg);
    for (let t = 100; t < 60000; t += 100) assert.equal(s.step(t, null), 0);
    assert.equal(s.state.flashes, 0);
    assert.equal(s.state.nextAt, null);
    s.step(60000, cfg);
    s.step(60100, cfg);
    assert.equal(s.state.flashes, 0);
    s.step(68100, cfg);
    assert.equal(s.state.flashes, 1);
});

test('scheduler: a long stall (hidden tab) reschedules instead of firing at once', () => {
    const s = createScheduler({ random: () => 0 });
    s.step(0, { gapS: [8, 8] });
    s.step(500000, { gapS: [8, 8] });
    assert.equal(s.state.flashes, 0);
});

test('force starts one flash on the next step, and never two within 3 s', () => {
    const s = createScheduler({ random: () => 1 });
    s.force();
    s.step(1000, null);
    assert.equal(s.state.flashes, 1);
    s.force();
    s.step(2500, null);
    assert.equal(s.state.flashes, 1);
    s.step(4100, null);
    assert.equal(s.state.flashes, 2);
});

test('eligibility: player in an outdoor lightning room, or directly connected to one; two rooms away is idle', () => {
    assert.ok(lightningSource(scenario, 'quay'));
    assert.ok(lightningSource(scenario, 'porch'));     // directly connected to the quay
    assert.equal(lightningSource(scenario, 'hall'), null);     // two rooms away
    assert.equal(lightningSource(scenario, 'cellar'), null);
    assert.equal(lightningSource(scenario, 'yard'), null);     // lightning switched off in that room
    assert.equal(lightningSource(scenario, 'missing'), null);
    assert.equal(lightningSource(scenario, null), null);
});

test('an indoor room is never a source, even with lightning set at the top level', () => {
    const sc = { atmosphere: { lightning: true }, rooms: { hall: {}, quay: { outdoor: { openSides: ['south'] } } } };
    assert.equal(lightningSource(sc, 'hall'), null);
    assert.ok(lightningSource(sc, 'quay'));
});

// A fake scene for build and update.
function fakeScene() {
    const sprites = [];
    const textures = new Set();
    return {
        sprites,
        cameras: { main: { worldView: { x: 10.4, y: 20.6, width: 640, height: 480 } } },
        textures: { exists: (k) => textures.has(k), createCanvas: (k) => { textures.add(k); return { getContext: () => ({ fillRect() {} }), refresh() {}, setFilter() {} }; } },
        add: {
            image: () => {
                const s = { alpha: 0, visible: false, x: 0, y: 0, w: 0, h: 0, depth: 0 };
                s.setOrigin = () => s; s.setDepth = (d) => { s.depth = d; return s; }; s.setBlendMode = (b) => { s.blend = b; return s; };
                s.setAlpha = (a) => { s.alpha = a; return s; }; s.setVisible = (v) => { s.visible = v; return s; };
                s.setPosition = (x, y) => { s.x = x; s.y = y; return s; }; s.setDisplaySize = (w, h) => { s.w = w; s.h = h; return s; };
                sprites.push(s);
                return s;
            },
        },
    };
}
function ctxFor(scene, roomId, reduced = false) {
    return { scene, scenario, roomId, reduced, tracked: [], track(o) { this.tracked.push(o); return true; }, trackTexture: (k) => k };
}

test('effect: indoor rooms build nothing; with two outdoor rooms only one overlay draws; forced flash obeys the envelope', () => {
    setLightningRandom(() => 0.5);
    globalThis.window = { currentPlayerRoom: 'quay', game: { time: { now: 0 } } };
    const scene = fakeScene();
    assert.equal(lightningEffect.build('hall', {}, ctxFor(scene, 'hall')), null);
    const sc2 = { ...scenario, rooms: { ...scenario.rooms, dock: { outdoor: { openSides: ['west'] } } } };
    const a = ctxFor(scene, 'quay'); a.scenario = sc2;
    const b = ctxFor(scene, 'dock'); b.scenario = sc2;
    const rooms = new Map([['quay', { state: lightningEffect.build('quay', {}, a), ctx: a }], ['dock', { state: lightningEffect.build('dock', {}, b), ctx: b }]]);
    assert.equal(window.__atmoLightning.live(), 2);
    window.__atmoLightning.force();
    const seen = [];
    for (let t = 1000; t < 1700; t += 20) {
        lightningEffect.update(t, 20, rooms);
        const shown = scene.sprites.filter(s => s.visible);
        assert.ok(shown.length <= 1, 'one overlay at a time');
        seen.push(shown.length ? shown[0].alpha : 0);
    }
    assert.equal(window.__atmoLightning.flashes(), 1);
    assert.ok(Math.max(...seen) <= 0.2 && Math.max(...seen) > 0);
    assert.equal(seen[seen.length - 1], 0);
    const host = scene.sprites[0];
    assert.ok(Number.isInteger(host.x) && Number.isInteger(host.y));
    assert.ok(host.depth > 100000);
    lightningEffect.destroy('quay', rooms.get('quay').state, a);
    lightningEffect.destroy('dock', rooms.get('dock').state, b);
    assert.equal(window.__atmoLightning, undefined);
    assert.equal(getScheduler().state.startAt, null);
});

function twoRooms() {
    const sc2 = { ...scenario, rooms: { ...scenario.rooms, dock: { outdoor: { openSides: ['west'] } } } };
    const scene = fakeScene();
    const a = ctxFor(scene, 'quay'); a.scenario = sc2;
    const b = ctxFor(scene, 'dock'); b.scenario = sc2;
    const rooms = new Map([['quay', { state: lightningEffect.build('quay', {}, a), ctx: a }], ['dock', { state: lightningEffect.build('dock', {}, b), ctx: b }]]);
    return { scene, a, b, rooms };
}
const shownAlpha = (scene) => { const v = scene.sprites.filter(s => s.visible); assert.ok(v.length <= 1); return v.length ? v[0].alpha : 0; };

test('effect: host room destroyed mid-flash, the other room takes over and the flash finishes once', () => {
    setLightningRandom(() => 0.5);
    globalThis.window = { currentPlayerRoom: 'quay' };
    const { scene, a, rooms } = twoRooms();
    window.__atmoLightning.force();
    lightningEffect.update(1000, 20, rooms);
    lightningEffect.update(1100, 20, rooms);
    assert.ok(shownAlpha(scene) > 0);
    lightningEffect.destroy('quay', rooms.get('quay').state, a);   // the registry also destroys the host's image
    scene.sprites[0].destroyed = true;
    rooms.delete('quay');
    assert.equal(window.__atmoLightning.live(), 1);
    assert.ok(window.__atmoLightning);                              // the hook survives while one instance lives
    const seen = [];
    for (let t = 1120; t < 1700; t += 20) { lightningEffect.update(t, 20, rooms); seen.push(scene.sprites[1].visible ? scene.sprites[1].alpha : 0); }
    assert.ok(Math.max(...seen) > 0 && Math.max(...seen) <= 0.2);
    assert.equal(seen[seen.length - 1], 0);
    assert.equal(window.__atmoLightning.flashes(), 1);
});

test('effect: handover between hosts keeps one overlay and one alpha', () => {
    setLightningRandom(() => 0.5);
    globalThis.window = { currentPlayerRoom: 'quay' };
    const { scene, rooms } = twoRooms();
    window.__atmoLightning.force();
    lightningEffect.update(1000, 20, rooms);
    lightningEffect.update(1100, 20, rooms);
    const first = scene.sprites.filter(s => s.visible)[0];
    const reordered = new Map([['dock', rooms.get('dock')], ['quay', rooms.get('quay')]]);   // the other room is now first
    lightningEffect.update(1140, 20, reordered);
    const now = scene.sprites.filter(s => s.visible);
    assert.equal(now.length, 1);
    assert.notEqual(now[0], first);
    assert.ok(now[0].alpha > 0 && now[0].alpha <= 0.2);
    assert.equal(window.__atmoLightning.flashes(), 1);
});

test('effect: at zoom 2 the overlay still covers the view with padding on every side', () => {
    setLightningRandom(() => 0.5);
    globalThis.window = { currentPlayerRoom: 'quay' };
    const scene = fakeScene();
    scene.cameras.main.worldView = { x: 100, y: 50, width: 320, height: 240 };   // 640x480 camera at zoom 2
    const c = ctxFor(scene, 'quay');
    const rooms = new Map([['quay', { state: lightningEffect.build('quay', {}, c), ctx: c }]]);
    window.__atmoLightning.force();
    lightningEffect.update(1000, 20, rooms);
    lightningEffect.update(1100, 20, rooms);
    const o = scene.sprites[0];
    assert.ok(o.visible);
    assert.ok(o.x <= 100 - 117 && o.y <= 50 - 117);
    assert.ok(o.x + o.w >= 100 + 320 + 117 && o.y + o.h >= 50 + 240 + 117);
    lightningEffect.destroy('quay', rooms.get('quay').state, c);
});

test('effect: reduced (reduced motion or reduced level) shows nothing even when forced', () => {
    setLightningRandom(() => 0.5);
    globalThis.window = { currentPlayerRoom: 'quay' };
    const scene = fakeScene();
    const c = ctxFor(scene, 'quay', true);
    const rooms = new Map([['quay', { state: lightningEffect.build('quay', {}, c), ctx: c }]]);
    getScheduler().state.forced = false;
    for (let t = 0; t < 120000; t += 50) lightningEffect.update(t, 50, rooms);
    assert.equal(getScheduler().state.flashes, 0);
    assert.equal(scene.sprites.filter(s => s.visible).length, 0);
    lightningEffect.destroy('quay', rooms.get('quay').state, c);
});

test('effect: player two rooms away leaves the scheduler idle across a long run', () => {
    setLightningRandom(() => 0.5);
    globalThis.window = { currentPlayerRoom: 'hall' };
    const scene = fakeScene();
    const c = ctxFor(scene, 'quay');
    const rooms = new Map([['quay', { state: lightningEffect.build('quay', {}, c), ctx: c }]]);
    for (let t = 0; t < 300000; t += 50) lightningEffect.update(t, 50, rooms);
    assert.equal(getScheduler().state.flashes, 0);
    assert.equal(getScheduler().state.nextAt, null);
    lightningEffect.destroy('quay', rooms.get('quay').state, c);
});
