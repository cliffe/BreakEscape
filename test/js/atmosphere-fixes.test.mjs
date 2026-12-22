// Atmosphere live-proof fixes: the scene lookup when window.game is the Scene, the governor reading real frame
// time (not Phaser's smoothed delta), the 30 s hold and re-baseline after "Turn back up", and the per-room switch.
// Run with: node test/js/atmosphere-fixes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry, createGovernor, activeSceneOf } from '../../public/break_escape/js/systems/atmosphere/registry.js';

const view = { x: 0, y: 0, right: 100, bottom: 100 };
const sceneShape = () => ({ sys: {}, cameras: { main: { worldView: view } }, textures: { exists: () => false } });
const gameShape = (scene) => ({ scene: { getScenes: () => [scene], scenes: [scene] } });

test('activeSceneOf: window.game as the Scene itself, and the old Game shape', () => {
    const scene = sceneShape();
    assert.equal(activeSceneOf({ game: scene }), scene);
    assert.equal(activeSceneOf({ game: gameShape(scene) }), scene);
    assert.equal(activeSceneOf({ game: { scene: { getScenes: () => [], scenes: [scene] } } }), scene);
    assert.equal(activeSceneOf({}), null);
});

function realWorld(game) {
    const built = [];
    globalThis.window = {
        game,
        gameScenario: { atmosphere: { probe: true }, rooms: { a: {}, y: { lighting: { atmosphere: false } } } },
        rooms: { a: { map: { widthInPixels: 100, heightInPixels: 100 }, position: { x: 0, y: 0 } } },
        currentPlayerRoom: 'a',
        eventDispatcher: { on() {}, off() {} },
    };
    const reg = createRegistry({ governor: { warmupFrames: 0 } });
    reg.registerEffect('probe', { build: (room, cfg, ctx) => { built.push(ctx.scene); return {}; } });
    reg.update(0, 16);
    reg.update(50, 16);
    return { reg, built };
}

test('the registry finds the scene and its view when window.game is the Scene', () => {
    const scene = sceneShape();
    const { reg, built } = realWorld(scene);
    assert.equal(built.length, 1);
    assert.equal(built[0], scene);
    assert.deepEqual(reg.roomsOf('probe'), ['a']);
});

test('the registry still finds the scene on the old Game shape', () => {
    const scene = sceneShape();
    const { built } = realWorld(gameShape(scene));
    assert.equal(built[0], scene);
});

test('offInCurrentRoom reads the room switch (lighting.atmosphere false)', () => {
    const { reg } = realWorld(sceneShape());
    assert.equal(reg.offInCurrentRoom('probe'), false);
    globalThis.window.currentPlayerRoom = 'y';
    assert.equal(reg.offInCurrentRoom('probe'), true);
});

/** Frame times with a 16.7 ms median and p95 33.4 ms (30% of frames at 33.4). */
const mixed = [16.7, 16.7, 16.7, 33.4, 16.7, 16.7, 33.4, 16.7, 16.7, 33.4];

test('governor: a 16.7 ms median with 33 ms frames at p95 never drops', () => {
    const g = createGovernor({ settleMs: 0, warmupSettleMs: 0 });
    let t = 0, hit = null;
    for (let i = 0; i < 20 * 60; i++) { const d = mixed[i % mixed.length]; t += d; hit = g.sample(d, t) || hit; }
    assert.equal(hit, null);
    assert.equal(g.baseline, 16.7);
});

test('registry: Phaser smoothed delta (a mean near 22 ms) does not drop when real frames are 16.7 ms at the median', () => {
    globalThis.window = { gameScenario: { atmosphere: { probe: true } } };
    let clock = 1e6;
    const reg = createRegistry({
        governor: { settleMs: 0, warmupSettleMs: 0 },
        deps: {
            getScenario: () => globalThis.window.gameScenario, getScene: () => ({}), getRooms: () => ({}), getView: () => view,
            getCurrentRoom: () => null, isDormant: () => false, joinMates: () => [],
            dispatcher: () => ({ on() {}, off() {} }), reducedMotion: () => false, now: () => clock,
        },
    });
    // Warm-up on smooth frames: Phaser's smoothed delta reads 18.3 (baseline). Then 33 ms frames start to mix in and
    // the smoothed delta reads 25: over slowMs and 6.7 ms over that baseline, which the old code took for a slow median.
    for (let i = 0; i < 90; i++) { clock += 16.7; reg.update(clock, 18.3); }
    for (let i = 0; i < 25 * 60; i++) {
        const d = mixed[i % mixed.length];
        clock += d;
        reg.update(clock, 25);
    }
    assert.equal(reg.autoLevel, 'full');
});

test('governor: after the player restores a level, no drop for 30 s, then the baseline is re-taken at that level', () => {
    const g = createGovernor({ warmupFrames: 10, windowMs: 1000, settleMs: 0, warmupSettleMs: 0 });
    let t = 0;
    const run = (ms, d) => { let out = null; const end = t + ms; while (t < end) { t += d; out = g.sample(d, t) || out; } return out; };
    run(500, 16);
    assert.equal(g.baseline, 16);
    g.restart(t);
    assert.equal(g.warming, false, 'a re-take does not hold the effects back');
    assert.equal(run(29000, 40), null, 'slow frames inside the hold are ignored');
    assert.equal(run(3000, 40), null, 'the baseline is re-taken at the restored level: 40 ms is the new normal');
    assert.equal(g.baseline, 40);
    assert.equal(run(3000, 70), 'drop', 'a real slowdown after that still drops');
});

test('registry: "Turn back up" holds the governor for 30 s', () => {
    globalThis.window = { gameScenario: { atmosphere: { probe: true } } };
    let clock = 1e6;
    const reg = createRegistry({
        governor: { warmupFrames: 5, windowMs: 1000, settleMs: 0, warmupSettleMs: 0, checkMs: 100 },
        deps: {
            getScenario: () => globalThis.window.gameScenario, getScene: () => ({}), getRooms: () => ({}), getView: () => view,
            getCurrentRoom: () => null, isDormant: () => false, joinMates: () => [],
            dispatcher: () => ({ on() {}, off() {} }), reducedMotion: () => false, now: () => clock,
        },
    });
    const run = (ms, d) => { const end = clock + ms; while (clock < end) { clock += d; reg.update(clock, d); } };
    run(500, 16);
    run(3000, 60);
    assert.notEqual(reg.autoLevel, 'full', 'a real slowdown drops');
    reg.clearAutoCap();
    assert.equal(reg.autoLevel, 'full');
    run(29000, 120);
    assert.equal(reg.autoLevel, 'full', 'no re-drop inside 30 s');
});
