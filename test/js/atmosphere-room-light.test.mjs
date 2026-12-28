// The atmosphere light hook: registry.hasRoomLight / stampRoomLight (systems/atmosphere/registry.js), which
// lighting.js calls while it redraws a room's light map. The lighting side is in lighting-atmosphere.test.mjs.
// Run with: node test/js/atmosphere-room-light.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry, TICK_MS } from '../../public/break_escape/js/systems/atmosphere/registry.js';

function world(scenario, visible = ['a']) {
    const rooms = {};
    for (const id of ['a', 'b']) rooms[id] = { map: { widthInPixels: 100, heightInPixels: 100 }, position: { x: 0, y: 0 } };
    const vis = new Set(visible);
    return createRegistry({
        governor: { warmupFrames: 0 },
        deps: {
            getScenario: () => scenario, getScene: () => ({ textures: { exists: () => false, remove() {} } }),
            getRooms: () => rooms, getView: () => ({ x: 0, y: 0, right: 100, bottom: 100 }), getCurrentRoom: () => 'a',
            isDormant: (id) => !vis.has(id), joinMates: () => [],
            dispatcher: () => ({ on() {}, off() {} }), reducedMotion: () => false, now: () => 1e6,
        },
    });
}

test('no effect with a light hook: hasRoomLight is false and stampRoomLight draws nothing', () => {
    const reg = world({ atmosphere: { dust: true } });
    reg.registerEffect('dust', { build: () => ({}) });
    reg.update(1000, TICK_MS + 1);
    assert.deepEqual(reg.roomsOf('dust'), ['a']);
    assert.equal(reg.hasRoomLight('a'), false);
    const calls = [];
    reg.stampRoomLight('a', { soft: (...a) => calls.push(a) });
    assert.equal(calls.length, 0);
});

test('an effect with a light hook is called only for rooms it has an instance in, with its state and ctx', () => {
    const reg = world({ atmosphere: { windowLight: true } });
    const seen = [];
    reg.registerEffect('windowLight', { build: (roomId) => ({ roomId }), light: (state, api, ctx) => { seen.push([state.roomId, ctx.roomId]); api.soft(1, 2, 3, 0xffffff, 0.5); } });
    assert.equal(reg.hasRoomLight('a'), false);   // nothing built yet
    reg.update(1000, TICK_MS + 1);
    assert.equal(reg.hasRoomLight('a'), true);
    assert.equal(reg.hasRoomLight('b'), false);
    const stamps = [];
    const api = { soft: (...a) => stamps.push(a) };
    reg.stampRoomLight('a', api);
    reg.stampRoomLight('b', api);
    assert.deepEqual(seen, [['a', 'a']]);
    assert.deepEqual(stamps, [[1, 2, 3, 0xffffff, 0.5]]);
});

test('Off destroys the instance, so the hook stops', () => {
    const reg = world({ atmosphere: { windowLight: true } });
    reg.registerEffect('windowLight', { cheap: true, build: () => ({}), light: () => {} });
    reg.update(1000, TICK_MS + 1);
    assert.equal(reg.hasRoomLight('a'), true);
    reg.setLevel('off');
    assert.equal(reg.hasRoomLight('a'), false);
});

test('a light hook that throws is warned once and then skipped', () => {
    const reg = world({ atmosphere: { windowLight: true } });
    let n = 0;
    reg.registerEffect('windowLight', { build: () => ({}), light: () => { n++; throw new Error('boom'); } });
    reg.update(1000, TICK_MS + 1);
    const warn = console.warn; let warned = 0; console.warn = () => { warned++; };
    try { reg.stampRoomLight('a', {}); reg.stampRoomLight('a', {}); } finally { console.warn = warn; }
    assert.equal(n, 1);
    assert.equal(warned, 1);
});

test('a failed light hook is tried again after a rebuild or a setting change, not every frame', () => {
    const reg = world({ atmosphere: { windowLight: true } });
    let n = 0;
    reg.registerEffect('windowLight', { cheap: true, build: () => ({}), light: () => { n++; throw new Error('boom'); } });
    const frame = () => { reg.stampRoomLight('a', {}); reg.stampRoomLight('a', {}); };
    const warn = console.warn; let warned = 0; console.warn = () => { warned++; };
    try {
        reg.update(1000, TICK_MS + 1); frame();
        assert.equal(n, 1);
        reg.setOff(['dust']); frame();                 // a setting changed, the instance stayed
        assert.equal(n, 2);
        reg.setLevel('off'); reg.setLevel('full');     // destroyed, then rebuilt
        reg.update(2000, TICK_MS + 1); frame();
        assert.equal(n, 3);
        assert.equal(warned, 3);
    } finally { console.warn = warn; }
});

test('rebuilding one room clears its failed light hook', () => {
    let here = true;
    const scenario = { atmosphere: { windowLight: true } };
    const rooms = { a: { map: { widthInPixels: 100, heightInPixels: 100 }, position: { x: 0, y: 0 } } };
    const reg = createRegistry({
        governor: { warmupFrames: 0 },
        deps: {
            getScenario: () => scenario, getScene: () => null, getRooms: () => rooms,
            getView: () => ({ x: 0, y: 0, right: 100, bottom: 100 }), getCurrentRoom: () => null,
            isDormant: () => !here, joinMates: () => [],
            dispatcher: () => ({ on() {}, off() {} }), reducedMotion: () => false, now: () => 1e6,
        },
    });
    let n = 0;
    reg.registerEffect('windowLight', { build: () => ({}), light: () => { n++; throw new Error('boom'); } });
    const warn = console.warn; console.warn = () => {};
    try {
        reg.update(1000, TICK_MS + 1); reg.stampRoomLight('a', {});
        here = false; reg.update(2000, TICK_MS + 1);
        here = true; reg.update(3000, TICK_MS + 1); reg.stampRoomLight('a', {});
    } finally { console.warn = warn; }
    assert.equal(n, 2);
});
