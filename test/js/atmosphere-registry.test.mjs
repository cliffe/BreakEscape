// Atmosphere registry (systems/atmosphere/registry.js): the switch-on truth table, build and destroy per visible room,
// the off state (no listener, no instance, no update work), the sprite cap, the governor and tickers.
// Run with: node test/js/atmosphere-registry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createRegistry, createGovernor, effectConfig, scenarioOptsIn, GATED_EXISTING, SPRITE_CAP, TICK_MS,
} from '../../public/break_escape/js/systems/atmosphere/registry.js';

/** A fake world: rooms with maps, a dispatcher that counts listeners, a scene with textures. */
function world({ scenario, visible = ['a'], current = 'a', mates = {}, reduced = false, governor = { warmupFrames: 0 }, view = { x: 0, y: 0, right: 100, bottom: 100 } } = {}) {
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
            reducedMotion: () => reduced,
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
    assert.equal(w.reg.spriteCount('a'), SPRITE_CAP);
    assert.equal(made.filter(o => o.destroyed).length, 20, 'sprites over the cap are destroyed at once');
    w.reg.setLevel('off');
    assert.equal(made.every(o => o.destroyed), true);
    assert.deepEqual(w.removed, ['atmo_test_tex']);
    assert.equal(w.textures.size, 0);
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
    const w = world({ scenario: { atmosphere: { dust: true } }, governor: { warmupFrames: 2, windowMs: 200, settleMs: 0 } });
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
