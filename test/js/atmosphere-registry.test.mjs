// Atmosphere registry (systems/atmosphere/registry.js): the switch-on truth table, build and destroy per visible room,
// the off state (no listener, no instance, no update work), the sprite cap, the governor and tickers.
// Run with: node test/js/atmosphere-registry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createRegistry, createGovernor, effectConfig, scenarioOptsIn, GATED_EXISTING, SPRITE_CAP, TICK_MS,
} from '../../public/break_escape/js/systems/atmosphere/registry.js';

/** A fake world: rooms with maps, a dispatcher that counts listeners, a scene with textures. */
function world({ scenario, visible = ['a'], current = 'a', mates = {}, reduced = false, governor = { warmupFrames: 0 }, view = { x: 0, y: 0, right: 100, bottom: 100 }, query = null } = {}) {
    const listeners = new Set();
    const removed = [];
    const textures = new Set();
    const rooms = {};
    for (const id of ['a', 'b', 'c']) rooms[id] = { map: { widthInPixels: 100, heightInPixels: 100 }, position: { x: 0, y: 0 } };
    const w = {
        scenario, visible: new Set(visible), current, clock: 1e6,
        listeners, removed, textures, rooms,
        scene: { textures: { exists: (k) => textures.has(k), remove: (k) => { textures.delete(k); removed.push(k); } } },
    };
    const reg = createRegistry({
        governor,
        deps: {
            getScenario: () => w.scenario,
            getScene: () => w.scene,
            getRooms: () => w.rooms,
            getView: () => view,
            getCurrentRoom: () => w.current,
            isDormant: (id) => !w.visible.has(id) && id !== w.current,
            joinMates: (id) => mates[id] || [],
            dispatcher: () => ({ on: (n, f) => listeners.add(f), off: (n, f) => listeners.delete(f) }),
            reducedMotion: () => (query ? query.matches : reduced),
            now: () => w.clock,
        },
    });
    w.reg = reg;
    return w;
}

const fakeEffect = (log, extra = {}) => ({
    label: 'Fake',
    build: (roomId, cfg, ctx) => { log.builds.push(roomId); return { roomId, cfg }; },
    update: (time, dt, rooms) => { log.updates += 1; log.lastRooms = [...rooms.keys()]; },
    destroy: (roomId) => { log.destroys.push(roomId); },
    ...extra,
});
const newLog = () => ({ builds: [], destroys: [], updates: 0, lastRooms: [] });
const tick = (reg, t = 1000) => reg.update(t, TICK_MS + 1);

test('GATED_EXISTING is exactly fog, shimmer, flames and grade (never glow, emitters or the lantern)', () => {
    assert.deepEqual([...GATED_EXISTING], ['fog', 'shimmer', 'flames', 'grade']);
});

test('effectConfig: top level on, room false off, room object merges, room only', () => {
    const sc = { atmosphere: { dust: { count: 8 }, vignette: true }, rooms: { a: { lighting: { atmosphere: { dust: false } } }, b: { lighting: { atmosphere: { dust: { count: 20 }, rain: true } } }, c: {} } };
    assert.equal(effectConfig('dust', sc, 'a'), null);
    assert.deepEqual(effectConfig('dust', sc, 'b'), { count: 20 });
    assert.deepEqual(effectConfig('dust', sc, 'c'), { count: 8 });
    assert.deepEqual(effectConfig('vignette', sc, 'c'), {});
    assert.deepEqual(effectConfig('rain', sc, 'b'), {});
    assert.equal(effectConfig('rain', sc, 'c'), null);
    assert.equal(effectConfig('dust', {}, 'a'), null);
});

test('scenarioOptsIn: only an atmosphere object at the top level or in a room lighting block', () => {
    assert.equal(scenarioOptsIn({}), false);
    assert.equal(scenarioOptsIn({ rooms: { a: { lighting: { atmosphere: false } } } }), false);
    assert.equal(scenarioOptsIn({ atmosphere: {} }), true);
    assert.equal(scenarioOptsIn({ rooms: { a: { lighting: { atmosphere: { dust: true } } } } }), true);
});

test('effectOn truth table: scenario off/on x player full/reduced/off x per-room false x cheap', () => {
    const sc = { atmosphere: { dust: true, vignette: true }, rooms: { b: { lighting: { atmosphere: { dust: false, vignette: false } } } } };
    const none = {};
    const w = world({ scenario: sc });
    w.reg.registerEffect('dust', { build: () => ({}) });          // cheap: false by key table
    w.reg.registerEffect('vignette', { build: () => ({}) });      // cheap: true by key table
    const on = (id, scenario, room) => w.reg.effectOn(id, scenario, room);
    assert.equal(on('dust', none, 'a'), false);                    // scenario off beats anything
    assert.equal(on('dust', sc, 'a'), true);
    assert.equal(on('dust', sc, 'b'), false);                      // per-room false
    w.reg.setLevel('reduced');
    assert.equal(on('dust', sc, 'a'), false);                      // not cheap
    assert.equal(on('vignette', sc, 'a'), true);                   // cheap
    w.reg.setLevel('off');
    assert.equal(on('vignette', sc, 'a'), false);
    w.reg.setLevel('full');
    w.reg.setOff(['dust']);
    assert.equal(on('dust', sc, 'a'), false);
    assert.equal(on('vignette', sc, 'a'), true);
});

test('prefers-reduced-motion caps the level at reduced', () => {
    const w = world({ scenario: { atmosphere: {} }, reduced: true });
    assert.equal(w.reg.effectiveLevel(), 'reduced');
    w.reg.setLevel('off');
    assert.equal(w.reg.effectiveLevel(), 'off');
});

/**
 * A fake prefers-reduced-motion query that sends no change event, as Chromium behaves for a list whose .matches is
 * read every frame: the registry has to notice the new value itself.
 */
function fakeMotionQuery() {
    const q = { matches: false };
    q.set = (on) => { q.matches = on; };
    return q;
}

/** A Full-level world with one costly (dust) and one cheap (vignette) effect, built. */
function motionWorld(query, scenario = { atmosphere: { dust: true, vignette: true } }) {
    const w = world({ scenario, query });
    w.reg.registerEffect('dust', fakeEffect(newLog()));
    w.reg.registerEffect('vignette', fakeEffect(newLog()));
    tick(w.reg);
    return w;
}

test('reduced motion turned on during a game removes the not-cheap effects on the next frame, with no event', () => {
    const q = fakeMotionQuery();
    const w = motionWorld(q);
    let calls = 0;
    w.reg.onChange(() => { calls++; });
    assert.deepEqual(w.reg.roomsOf('dust'), ['a']);
    q.set(true);
    w.reg.update(1016, 1);                             // one short frame, well under the 30 Hz tick
    assert.deepEqual(w.reg.roomsOf('dust'), []);
    assert.deepEqual(w.reg.roomsOf('vignette'), ['a'], 'the cheap one stays');
    assert.equal(w.reg.level, 'full', 'the player choice is untouched');
    assert.equal(calls, 1, 'the flames and grade are told');
    for (let i = 0; i < 5; i++) w.reg.update(1032 + i, 1);
    assert.equal(calls, 1, 'once per change, not once per frame');
});

test('reduced motion turned off again restores the effects', () => {
    const q = fakeMotionQuery();
    const w = motionWorld(q);
    q.set(true);
    tick(w.reg, 2000);
    assert.deepEqual(w.reg.roomsOf('dust'), []);
    q.set(false);
    tick(w.reg, 2001);
    assert.deepEqual(w.reg.roomsOf('dust'), ['a']);
});

test('a reduced-motion change still applies after a scene restart with a new scenario', () => {
    const q = fakeMotionQuery();
    const w = motionWorld(q);
    w.reg.destroyAll();                                // scene restart: rooms go, the scenario object is new
    w.scenario = { rooms: {} };
    tick(w.reg, 2000);
    w.scenario = { atmosphere: { dust: true } };
    tick(w.reg, 3000);
    assert.deepEqual(w.reg.roomsOf('dust'), ['a']);
    q.set(true);
    w.reg.update(3016, 1);
    assert.deepEqual(w.reg.roomsOf('dust'), []);
});

test('a reduced-motion change does nothing in a scenario that does not opt in', () => {
    const q = fakeMotionQuery();
    const w = motionWorld(q, { rooms: { a: {} } });
    let calls = 0;
    w.reg.onChange(() => { calls++; });
    tick(w.reg, 2000);
    q.set(true);
    tick(w.reg, 3000);
    assert.equal(calls, 0);
});

test('build for the visible rooms, destroy only when a room leaves the set', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } }, visible: ['a', 'b'], current: 'a' });
    w.reg.registerEffect('dust', fakeEffect(log));
    tick(w.reg);
    assert.deepEqual(w.reg.roomsOf('dust').sort(), ['a', 'b']);
    assert.equal(w.reg.activeCount(), 2);
    tick(w.reg, 2000);
    assert.deepEqual(log.builds.sort(), ['a', 'b'], 'no rebuild while the set is unchanged');
    w.reg.update(3000, TICK_MS + 1, ['a']);
    assert.deepEqual(w.reg.roomsOf('dust'), ['a']);
    assert.deepEqual(log.destroys, ['b']);
});

test('open-join mates of the entered room get effects too', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } }, visible: ['b'], current: 'a', mates: { a: ['b'] }, view: null });
    w.reg.registerEffect('dust', fakeEffect(log));
    tick(w.reg);
    assert.deepEqual(w.reg.roomsOf('dust').sort(), ['a', 'b']);
});

test('a visibleRooms argument overrides the registry set', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } } });
    w.reg.registerEffect('dust', fakeEffect(log));
    w.reg.update(1000, TICK_MS + 1, ['b', 'c']);
    assert.deepEqual(w.reg.roomsOf('dust').sort(), ['b', 'c']);
});

test('updates run at the 30 Hz tick, with the live rooms Map', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } } });
    w.reg.registerEffect('dust', fakeEffect(log));
    tick(w.reg);
    const first = log.updates;
    assert.ok(first >= 1);
    w.reg.update(1010, 5);
    w.reg.update(1015, 5);
    assert.equal(log.updates, first, 'sub-tick frames skip the effect update');
    w.reg.update(1050, TICK_MS);
    assert.equal(log.updates, first + 1);
    assert.deepEqual(log.lastRooms, ['a']);
});

test('off scenario: no listener, no instance, no update call', () => {
    const log = newLog();
    const w = world({ scenario: { rooms: { a: {} } } });
    w.reg.registerEffect('dust', fakeEffect(log));
    for (let i = 0; i < 10; i++) w.reg.update(1000 + i * 40, 40);
    assert.equal(w.listeners.size, 0);
    assert.equal(w.reg.listening, false);
    assert.equal(w.reg.activeCount(), 0);
    assert.equal(log.updates, 0);
    assert.deepEqual(log.builds, []);
});

test('player level off tears everything down at once and removes the listener; back on rebuilds', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } } });
    w.reg.registerEffect('dust', fakeEffect(log));
    tick(w.reg);
    assert.equal(w.listeners.size, 1);
    assert.equal(w.reg.activeCount(), 1);
    w.reg.setLevel('off');
    assert.equal(w.reg.activeCount(), 0);
    assert.equal(w.listeners.size, 0);
    assert.deepEqual(log.destroys, ['a']);
    const before = log.updates;
    for (let i = 0; i < 5; i++) w.reg.update(2000 + i * 40, 40);
    assert.equal(log.updates, before);
    w.reg.setLevel('full');
    tick(w.reg, 3000);
    assert.equal(w.reg.activeCount(), 1);
});

test('reduced destroys the costly effects and keeps the cheap ones', () => {
    const logA = newLog(); const logB = newLog();
    const w = world({ scenario: { atmosphere: { dust: true, vignette: true } } });
    w.reg.registerEffect('dust', fakeEffect(logA));
    w.reg.registerEffect('vignette', fakeEffect(logB));
    tick(w.reg);
    w.reg.setLevel('reduced');
    assert.deepEqual(w.reg.roomsOf('dust'), []);
    assert.deepEqual(w.reg.roomsOf('vignette'), ['a']);
});

test('a new scenario object destroys the old instances', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } } });
    w.reg.registerEffect('dust', fakeEffect(log));
    tick(w.reg);
    w.scenario = { rooms: {} };
    w.reg.update(2000, TICK_MS + 1);
    assert.equal(w.reg.activeCount(), 0);
    assert.equal(w.listeners.size, 0);
});

test('the sprite cap is per room, all effects together, and tracked objects are destroyed with the instance', () => {
    const w = world({ scenario: { atmosphere: { dust: true } } });
    const made = [];
    w.reg.registerEffect('dust', {
        build: (roomId, cfg, ctx) => {
            for (let i = 0; i < SPRITE_CAP + 20; i++) {
                const o = { destroyed: false, destroy() { this.destroyed = true; } };
                made.push(o);
                ctx.track(o);
            }
            const key = ctx.trackTexture('atmo_test_tex');
            w.textures.add(key);
            return {};
        },
    });
    tick(w.reg);
    // Rain, fog and the flash reach past their room, so a sleeping neighbour must not hide them (room-dormancy.js)
    assert.equal(made.filter(o => !o.destroyed).every(o => o.sceneWide === true), true, 'tracked sprites are marked scene-wide');
    assert.equal(w.reg.spriteCount('a'), SPRITE_CAP);
    assert.equal(made.filter(o => o.destroyed).length, 20, 'sprites over the cap are destroyed at once');
    w.reg.setLevel('off');
    assert.equal(made.every(o => o.destroyed), true);
    assert.deepEqual(w.removed, ['atmo_test_tex']);
    assert.equal(w.textures.size, 0);
});

test('untrack frees a slot under the cap and leaves the sprite for the caller to destroy', () => {
    const w = world({ scenario: { atmosphere: { dust: true } } });
    const made = [];
    let ctxSeen = null;
    w.reg.registerEffect('dust', {
        build: (roomId, cfg, ctx) => {
            ctxSeen = ctx;
            for (let i = 0; i < SPRITE_CAP; i++) {
                const o = { destroyed: false, destroy() { this.destroyed = true; } };
                made.push(o);
                ctx.track(o);
            }
            return {};
        },
    });
    tick(w.reg);
    assert.equal(w.reg.spriteCount('a'), SPRITE_CAP);
    assert.equal(ctxSeen.untrack(made[3]), true);
    assert.equal(ctxSeen.untrack(made[3]), false, 'a second call finds nothing');
    assert.equal(made[3].destroyed, false);
    assert.equal(w.reg.spriteCount('a'), SPRITE_CAP - 1);
    const extra = { destroyed: false, destroy() { this.destroyed = true; } };
    assert.equal(ctxSeen.track(extra), true);
});

test('a build that throws is not retried and does not break the others', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true, rain: true } } });
    const warn = console.warn; console.warn = () => {};
    try {
        w.reg.registerEffect('dust', { build: () => { throw new Error('boom'); } });
        w.reg.registerEffect('rain', fakeEffect(log));
        tick(w.reg); tick(w.reg, 2000);
    } finally { console.warn = warn; }
    assert.deepEqual(w.reg.roomsOf('rain'), ['a']);
    assert.deepEqual(w.reg.roomsOf('dust'), []);
});

test('listEffects hides effects with no build, and (given a scenario) those it does not configure', () => {
    const w = world({ scenario: {} });
    w.reg.registerEffect('dust', fakeEffect(newLog()));
    w.reg.registerEffect('rain', fakeEffect(newLog()));
    w.reg.registerEffect('lightning', {});                         // a stub: no switch in Settings
    assert.deepEqual(w.reg.listEffects().map(e => e.id).sort(), ['dust', 'rain']);
    assert.deepEqual(w.reg.listEffects({ atmosphere: { dust: true } }).map(e => e.id), ['dust']);
    assert.deepEqual(w.reg.listEffects({ rooms: { a: { lighting: { atmosphere: { rain: true } } } } }).map(e => e.id), ['rain']);
    assert.deepEqual(w.reg.listEffects({}).map(e => e.id), []);
});

test('tickers run whatever the level and the scenario, each at its own interval', () => {
    const w = world({ scenario: {} });
    const calls = [];
    w.reg.registerTicker('snuff', { everyMs: 100, update: (t, dt, rooms) => calls.push(rooms) });
    w.reg.setLevel('off');
    for (let i = 0; i < 10; i++) w.reg.update(1000 + i * 20, 20);
    assert.equal(calls.length, 2);
    assert.equal(w.reg.activeCount(), 0);
});

test('applySettings sets level and off list; unknown levels are ignored', () => {
    const w = world({ scenario: {} });
    w.reg.applySettings({ atmosphereLevel: 'reduced', atmosphereOff: ['dust', 5] });
    assert.equal(w.reg.level, 'reduced');
    assert.deepEqual(w.reg.offList, ['dust']);
    w.reg.applySettings({ atmosphereLevel: 'banana', atmosphereOff: [] });
    assert.equal(w.reg.level, 'reduced');
});

test('governor: a slow machine that was already slow is left alone; a real cost drops one step at a time', () => {
    const g = createGovernor({ warmupFrames: 5, windowMs: 1000, settleMs: 0 });
    let t = 0;
    const run = (frames, d) => { let out = null; for (let i = 0; i < frames; i++) { t += d; out = g.sample(d, t) || out; } return out; };
    run(5, 40);
    assert.equal(g.baseline, 40);
    assert.equal(run(60, 40), null, 'already 40 ms with no effects: not our doing');
    const g2 = createGovernor({ warmupFrames: 5, windowMs: 1000, settleMs: 0 });
    t = 0;
    const run2 = (frames, d) => { let out = null; for (let i = 0; i < frames; i++) { t += d; out = g2.sample(d, t) || out; } return out; };
    run2(5, 16);
    assert.equal(run2(10, 16), null);
    assert.equal(run2(80, 30), 'drop');
});

test('governor ignores the settle window after a room entry', () => {
    const g = createGovernor({ warmupFrames: 2, windowMs: 100, settleMs: 5000 });
    g.sample(16, 16); g.sample(16, 32);
    g.noteRoomEntry(100);
    let hit = null;
    for (let t = 100; t < 5000; t += 40) hit = g.sample(40, t) || hit;
    assert.equal(hit, null);
});

test('a governor drop lowers the effective level but never the player choice', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } }, governor: { warmupFrames: 2, windowMs: 200, settleMs: 0, warmupSettleMs: 0 } });
    w.reg.registerEffect('dust', fakeEffect(log));
    let t = 1000;
    const frame = (d) => { t += d; w.clock += d; w.reg.update(t, d); };
    frame(16); frame(16);
    for (let i = 0; i < 40; i++) frame(50);
    assert.equal(w.reg.level, 'full');
    assert.notEqual(w.reg.autoLevel, 'full');
    assert.equal(w.reg.roomsOf('dust').length, 0);
    w.reg.setLevel('off'); w.reg.setLevel('full');
    assert.equal(w.reg.autoLevel, 'full', 'a deliberate choice clears the cap');
});

/** A world whose governor has capped the level (to off, after two drops), ready for the player to answer it. */
function cappedWorld(scenario = { atmosphere: { dust: true } }) {
    const log = newLog();
    const w = world({ scenario, governor: { warmupFrames: 2, windowMs: 200, settleMs: 0, warmupSettleMs: 0, checkMs: 50 } });
    w.reg.registerEffect('dust', fakeEffect(log));
    let t = 1000;
    const frame = (d) => { t += d; w.clock += d; w.reg.update(t, d); };
    frame(16); frame(16);
    for (let i = 0; i < 80 && w.reg.autoLevel !== 'off'; i++) frame(50);
    return { w, log };
}

test('the player beats the governor: capped to off, picking Reduced gives Reduced', () => {
    const { w } = cappedWorld();
    assert.equal(w.reg.autoLevel, 'off');
    assert.equal(w.reg.effectiveLevel(), 'off');
    w.reg.setLevel('reduced');
    assert.equal(w.reg.autoLevel, 'full');
    assert.equal(w.reg.effectiveLevel(), 'reduced');
});

test('the player beats the governor: choosing the value already set (Full) still lifts the cap, and so does Reset', () => {
    const a = cappedWorld();
    assert.equal(a.w.reg.level, 'full');
    a.w.reg.setLevel('full');                      // the select shows Full already: no change event, so the call is the same value
    assert.equal(a.w.reg.effectiveLevel(), 'full');
    const b = cappedWorld();
    b.w.reg.applySettings({ atmosphereLevel: 'full', atmosphereOff: [] });   // Reset with the level unchanged: applySettings alone cannot tell
    b.w.reg.clearAutoCap();                         // what Reset and the "Turn back up" button call
    assert.equal(b.w.reg.autoLevel, 'full');
    assert.equal(b.w.reg.effectiveLevel(), 'full');
    tick(b.w.reg, 5000);
    assert.equal(b.w.reg.roomsOf('dust').length, 1, 'effects build again');
});

test('an unrelated settings event does not lift the governor cap', () => {
    const { w } = cappedWorld();
    w.reg.applySettings({ atmosphereLevel: 'full', atmosphereOff: [] });
    assert.equal(w.reg.autoLevel, 'off');
});

test('applySettings batches a change into one onChange call', () => {
    const w = world({ scenario: { atmosphere: { dust: true } } });
    let calls = 0;
    w.reg.onChange(() => { calls++; });
    w.reg.applySettings({ atmosphereLevel: 'reduced', atmosphereOff: ['dust'] });
    assert.equal(calls, 1);
    w.reg.applySettings({ atmosphereLevel: 'reduced', atmosphereOff: ['dust'] });
    assert.equal(calls, 1, 'nothing changed: no call');
});

test('a room whose lighting.atmosphere is false is off for every effect, in the real module', () => {
    const sc = {
        atmosphere: { probe: true, dust: { count: 8 }, vignette: true },
        rooms: { a: {}, b: { lighting: { atmosphere: false } }, c: { lighting: { atmosphere: true } } },
    };
    assert.equal(effectConfig('probe', sc, 'b'), null);
    assert.equal(effectConfig('dust', sc, 'b'), null);
    assert.deepEqual(effectConfig('dust', sc, 'c'), { count: 8 }, 'true leaves the top level as it is');
    const log = newLog();
    const w = world({ scenario: sc, visible: ['a', 'b', 'c'] });
    w.reg.registerEffect('probe', fakeEffect(log));
    w.reg.registerEffect('dust', fakeEffect(newLog()));
    tick(w.reg);
    assert.deepEqual(w.reg.roomsOf('probe').sort(), ['a', 'c']);
    assert.deepEqual(w.reg.roomsOf('dust').sort(), ['a', 'c']);
    assert.deepEqual(w.reg.listEffects(sc).map(e => e.id).sort(), ['dust', 'probe'], 'still configured in other rooms');
    assert.deepEqual(w.reg.listEffects({ atmosphere: { dust: true }, rooms: { a: { lighting: { atmosphere: false } } } }).map(e => e.id), ['dust']);
    assert.deepEqual(w.reg.listEffects({ rooms: { a: { lighting: { atmosphere: false } } } }).map(e => e.id), [], 'a room that is off configures nothing');
});

test('listEffects(null) lists nothing before a scenario loads, and the test marker is never listed unasked', () => {
    const w = world({ scenario: {} });
    w.reg.registerEffect('dust', fakeEffect(newLog()));
    w.reg.registerEffect('probe', fakeEffect(newLog()));
    assert.deepEqual(w.reg.listEffects(null), []);
    assert.deepEqual(w.reg.listEffects().map(e => e.id), ['dust']);
    assert.deepEqual(w.reg.listEffects({ atmosphere: { probe: true } }).map(e => e.id), ['probe']);
});

test('governor: the median is worked out on a 0.5 s check, not every frame, and nothing is kept per frame', () => {
    let medians = 0;
    const g = createGovernor({ warmupFrames: 5, settleMs: 0, warmupSettleMs: 0, median: (buf, n) => { medians++; const v = Array.from(buf.subarray(0, n)).sort((a, b) => a - b); return v[n >> 1]; } });
    let t = 0;
    const frames = 10000;
    for (let i = 0; i < frames; i++) { t += 16; g.sample(16, t); }
    assert.ok(medians <= frames / 15, `median ran ${medians} times in ${frames} frames`);
    assert.ok(medians > 100, 'but it does run');
});

test('governor: a 200 ms spike during the warm-up settle window does not move the baseline', () => {
    const g = createGovernor({ warmupFrames: 6, warmupSettleMs: 1500, settleMs: 0 });
    g.noteRoomEntry(0);
    g.sample(200, 100); g.sample(200, 300);          // start-room build and asset decode: inside the settle window, ignored
    let t = 1500;
    for (let i = 0; i < 6; i++) { t += 16; g.sample(16, t); }
    assert.equal(g.baseline, 16);
});

test('no leaks across 50 room changes: builds minus destroys is what is live, and off removes every texture', () => {
    const w = world({ scenario: { atmosphere: { dust: true } } });
    const made = new Set();
    w.reg.registerEffect('dust', {
        build: (roomId, cfg, ctx) => {
            const key = ctx.trackTexture(`tex_${roomId}_${made.size}`);
            made.add(key); w.textures.add(key);
            ctx.track({ destroy() {} });
            return {};
        },
    });
    const ids = ['a', 'b', 'c'];
    let t = 1000;
    for (let i = 0; i < 50; i++) {
        const shown = [ids[i % 3], ids[(i + 1) % 3]].slice(0, 1 + (i % 2));
        w.reg.update(t += 40, TICK_MS + 1, shown);
        const s = w.reg.stats();
        assert.equal(s.builds - s.destroys, w.reg.activeCount());
        assert.ok(w.reg.activeCount() <= shown.length, `active ${w.reg.activeCount()} over visible ${shown.length}`);
        assert.equal(w.textures.size, w.reg.activeCount(), 'one texture per live instance');
    }
    w.reg.setLevel('off');
    assert.equal(w.reg.activeCount(), 0);
    assert.equal(w.textures.size, 0, 'every tracked texture removed');
});

test('a quiet 30 Hz tick with the same visible set builds and destroys nothing', () => {
    const log = newLog();
    const w = world({ scenario: { atmosphere: { dust: true } }, visible: ['a', 'b'] });
    w.reg.registerEffect('dust', fakeEffect(log));
    tick(w.reg);
    const base = w.reg.stats();
    for (let i = 0; i < 20; i++) tick(w.reg, 2000 + i * 40);
    const s = w.reg.stats();
    assert.equal(s.builds, base.builds);
    assert.equal(s.destroys, base.destroys);
    assert.ok(log.updates > 20, 'effects still update each tick');
});

test('tickers: enabled(scenario) gates them per scenario object; no enabled means always', () => {
    const w = world({ scenario: {} });
    let polls = 0, plain = 0, gated = 0, visibleWalks = 0;
    w.reg.registerTicker('plain', { everyMs: 20, update: () => { plain++; } });
    w.reg.registerTicker('gated', { everyMs: 20, enabled: () => { polls++; return false; }, update: () => { gated++; visibleWalks++; } });
    for (let i = 0; i < 10; i++) w.reg.update(1000 + i * 20, 20);
    assert.equal(plain, 10);
    assert.equal(gated, 0);
    assert.equal(polls, 1, 'answered once for this scenario object');
    w.scenario = { rooms: {} };
    w.reg.update(2000, 20);
    assert.equal(polls, 2);
});

test('tickers: enabled() is asked before the scenario loads too (no run while gameScenario is undefined)', () => {
    const w = world({ scenario: undefined });
    let polls = 0, runs = 0;
    w.reg.registerTicker('gated', { everyMs: 20, enabled: (sc) => { polls++; return !!sc; }, update: () => { runs++; } });
    for (let i = 0; i < 5; i++) w.reg.update(1000 + i * 20, 20);
    assert.equal(runs, 0, 'an undefined scenario is answered by enabled(), not by the starting value');
    assert.equal(polls, 1);
    w.scenario = { rooms: {} };
    w.reg.update(2000, 20);
    assert.equal(runs, 1);
});
