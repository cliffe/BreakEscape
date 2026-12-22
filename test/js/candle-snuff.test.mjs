// Candle-out (systems/candle-snuff.js): distance maths, who may snuff, relight by tap and on KO, idempotence,
// the enabled() check, and the ticker it registers through the atmosphere registry.
// Run with: node test/js/candle-snuff.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createCandleSnuff, scenarioHasSnuffable, snuffIdsByRoom, outKeysOf, readsGlobal, browserDeps, distSqToRect, nearFootprint, feetOf, globalName,
    SNUFF_MARGIN, FOOTPRINT_H, TICK_EVERY_MS,
} from '../../public/break_escape/js/systems/candle-snuff.js';
import { createRegistry } from '../../public/break_escape/js/systems/atmosphere/registry.js';
import { bindCandleTarget } from '../../public/break_escape/js/utils/inert-object.js';

const candleObj = (id, extra = {}) => ({
    // referenced: true as the room endpoint serves it (the candle's own lighting.emitters key names its id)
    id, referenced: true, type: 'spooky-candles-eh_lodge_stand', snuffable: { by: 'hostile', relight: 'tap', ...extra },
    spriteVariants: [{ condition: `globalVars.${id}_snuffed`, value: 'spooky-candles-eh_lodge_stand_out' }],
});

// A candle sprite 20x40, origin (0.5, 1) at (100, 200): footprint rect x 90..110, y 188..200.
const candleSprite = (id, scenarioObj, x = 100, y = 200) => ({
    x, y, displayWidth: 20, displayHeight: 40, originX: 0.5, originY: 1, active: true, visible: true,
    scenarioData: { ...scenarioObj, id },
});

// An NPC sprite whose body's bottom centre is its feet.
const npcSprite = (npcId, fx, fy, extra = {}) => ({
    npcId, active: true, visible: true, x: fx, y: fy - 16,
    body: { enable: true, bottom: fy, center: { x: fx, y: fy - 8 } }, ...extra,
});

// The shape the browser has: rooms keep `lighting` (id-keyed emitters, first entry reads the global) and no objects.
const bootstrap = (ids, room = 'crypt') => ({
    rooms: {
        [room]: { lighting: { mode: 'on', emitters: Object.fromEntries(ids.map(id => [id, [
            { condition: `globalVars.${id}_snuffed`, intensity: 0 }, { color: '#ffb066', radius: 36, intensity: 0.75 }]])) } },
        hall: { lighting: { mode: 'on' } },
    },
});

function world({ candles = ['c1'], extraObj = {}, hostile = { h1: true }, ko = {}, walking = {}, playerKO = false } = {}) {
    const objs = candles.map(id => candleObj(id, extraObj[id]));
    const scenario = bootstrap(candles);
    const sprites = {};
    candles.forEach((id, i) => { sprites[id] = candleSprite(id, objs[i], 100 + i * 200); });
    const globals = {};
    const writes = [];
    const sounds = [];
    const listeners = new Map();
    const preloaded = [];
    const w = {
        scenario, globals, writes, sounds, listeners, preloaded, hostile, ko, walking, playerKO,
        player: { x: 100, y: 210 },
        rooms: { crypt: { objects: { ...sprites }, npcSprites: [] }, hall: { objects: {}, npcSprites: [] } },
    };
    w.ctl = createCandleSnuff({
        getScenario: () => w.scenario,
        getRooms: () => w.rooms,
        getGlobals: () => w.globals,
        writeGlobal: (name, value) => { if (w.globals[name] !== value) { w.globals[name] = value; } writes.push([name, value]); },
        isHostile: (id) => w.hostile[id] === true,
        isNPCKO: (id) => w.ko[id] === true,
        isWalking: (id) => w.walking[id] === true,
        isPlayerKO: () => w.playerKO,
        getPlayer: () => w.player,
        playSound: (key) => sounds.push(key),
        preload: (keys) => { preloaded.push(...keys); return w.scene === false ? null : Promise.resolve(); },
        on: (ev, fn) => listeners.set(ev, fn),
        off: (ev) => listeners.delete(ev),
    });
    w.tick = (rooms = ['crypt']) => w.ctl.update(0, 100, rooms);
    return w;
}

test('distance maths: point to rect, footprint band and margin', () => {
    assert.equal(distSqToRect(5, 5, 0, 0, 10, 10), 0);
    assert.equal(distSqToRect(13, 14, 0, 0, 10, 10), 9 + 16);
    const s = candleSprite('c', {});
    // the footprint is the bottom FOOTPRINT_H px: x 90..110, y 188..200
    assert.equal(nearFootprint(s, 100, 200, 0), true);
    assert.equal(nearFootprint(s, 100, 200 - FOOTPRINT_H - 1, 0), false, 'above the base band is not the footprint');
    assert.equal(nearFootprint(s, 110 + SNUFF_MARGIN, 195, SNUFF_MARGIN), true, 'exactly the margin away counts');
    assert.equal(nearFootprint(s, 110 + SNUFF_MARGIN + 1, 195, SNUFF_MARGIN), false);
    assert.equal(nearFootprint(s, 100, 160, SNUFF_MARGIN), false, 'a feet point level with the flame is not near the base');
    const out = { x: 0, y: 0 };
    assert.deepEqual(feetOf(npcSprite('n', 7, 9), out), { x: 7, y: 9 });
    assert.deepEqual(feetOf({ x: 3, y: 10, displayHeight: 20, originY: 0.5 }, out), { x: 3, y: 20 });
});

test('enabled() and the ids come from the bootstrap lighting; the _out keys from live objects', () => {
    const w = world();
    assert.equal(w.ctl.enabled(w.scenario), true);
    assert.deepEqual(snuffIdsByRoom(w.scenario), { crypt: ['c1'] });
    assert.equal(scenarioHasSnuffable({ rooms: { a: { lighting: { emitters: { x: [{ intensity: 0.5 }] } } } } }), false, 'no condition');
    assert.equal(scenarioHasSnuffable({ rooms: { a: { lighting: { emitters: { x: [{ condition: 'globalVars.y_snuffed' }] } } } } }), false, 'another id');
    assert.equal(scenarioHasSnuffable({ rooms: { a: { objects: [{ id: 'x', snuffable: {} }] } } }), false, 'objects are not what the browser has');
    assert.equal(scenarioHasSnuffable(undefined), false);
    const live = Object.values(w.rooms.crypt.objects).map(s => s.scenarioData);
    assert.deepEqual(outKeysOf(live), ['spooky-candles-eh_lodge_stand_out']);
    assert.deepEqual(outKeysOf([{ type: 'c', snuffable: {} }, null]), [], 'no id, no key');
});

test('whole-name match: candle_1 never matches candle_10 (the validator uses the same rule)', () => {
    assert.equal(readsGlobal('globalVars.candle_1_snuffed', 'candle_1_snuffed'), true);
    assert.equal(readsGlobal('globalVars.candle_10_snuffed', 'candle_1_snuffed'), false);
    assert.equal(readsGlobal('globalVars.candle_1_snuffedX', 'candle_1_snuffed'), false);
    assert.equal(readsGlobal('!globalVars.candle_1_snuffed && x', 'candle_1_snuffed'), true);
    assert.equal(readsGlobal('globalVars.a.globalVars.candle_1_snuffed', 'candle_1_snuffed'), false, 'a property of another path');
    const s = bootstrap(['candle_10']);
    s.rooms.crypt.lighting.emitters.candle_1 = [{ condition: 'globalVars.candle_10_snuffed', intensity: 0 }];
    assert.deepEqual(snuffIdsByRoom(s), { crypt: ['candle_10'] }, 'candle_1 reading candle_10 is not a candle_1');
});

test('a candle is found from the live sprite and snuffed with a bootstrap-shaped scenario (no objects in it)', () => {
    const w = world();
    assert.equal(Object.values(w.scenario.rooms).some(r => 'objects' in r), false);
    w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 205));
    w.tick();
    assert.equal(w.ctl.attached, true);
    assert.equal(w.globals.c1_snuffed, true);
});

test('KO relights a candle whose room is not loaded (no sprites: relightOnRespawn defaults to true)', () => {
    const w = world({ candles: ['c1'] });
    w.tick();
    w.rooms = {};   // nothing loaded
    w.globals.c1_snuffed = true;
    w.listeners.get('player_ko')();
    assert.equal(w.globals.c1_snuffed, false);
});

test('KO reads relightOnRespawn false from a loaded sprite', () => {
    const w = world({ candles: ['c1', 'c2'], extraObj: { c2: { relightOnRespawn: false } } });
    w.tick();
    Object.assign(w.globals, { c1_snuffed: true, c2_snuffed: true });
    w.listeners.get('player_ko')();
    assert.equal(w.globals.c1_snuffed, false);
    assert.equal(w.globals.c2_snuffed, true);
});

// ---- browserDeps().preload and preloadRoom ----
function fakeScene(existing = []) {
    const have = new Set(existing);
    const sc = {
        queued: [], started: 0, loading: false, handlers: {},
        sys: { isActive: () => true },
        cameras: { main: {} },
        textures: { exists: (k) => have.has(k) },
        load: {
            image: (k) => sc.queued.push(k),
            isLoading: () => sc.loading,
            start: () => { sc.started++; sc.loading = true; },
            on: (ev, fn) => { sc.handlers[ev] = fn; },
            off: (ev) => { delete sc.handlers[ev]; },
        },
    };
    return sc;
}
const handlerCount = (sc) => Object.keys(sc.handlers).length;

test('browserDeps().preload: window.game as a Scene, as a Phaser.Game, and null with no scene', async () => {
    const scene = fakeScene();
    const asScene = browserDeps({ game: scene });
    const p = asScene.preload(['k_out']);
    assert.ok(p instanceof Promise);
    assert.deepEqual(scene.queued, ['k_out']);
    assert.equal(scene.started, 1);
    scene.handlers['filecomplete-image-k_out']();
    await p;
    assert.equal(handlerCount(scene), 0, 'handlers removed once settled');
    const scene2 = fakeScene();
    const asGame = browserDeps({ game: { scene: { scenes: [scene2] } } });
    const p2 = asGame.preload(['k_out']);
    assert.deepEqual(scene2.queued, ['k_out']);
    scene2.handlers['filecomplete-image-k_out']();
    await p2;
    assert.equal(browserDeps({}).preload(['k_out']), null);
    assert.equal(browserDeps({ game: { scene: { scenes: [] } } }).preload(['k_out']), null);
    const have = fakeScene(['k_out']);
    await browserDeps({ game: have }).preload(['k_out']);
    assert.deepEqual(have.queued, [], 'a loaded key is not queued again');
});

test('browserDeps().preload waits only for its own keys: a failed one settles it; the loader\'s other files do not matter', async () => {
    const scene = fakeScene();
    let done = false;
    const p = browserDeps({ game: scene }).preload(['a_out', 'b_out']).then(() => { done = true; });
    scene.handlers['filecomplete-image-a_out']();
    await Promise.resolve();
    assert.equal(done, false, 'one of two pictures is still pending');
    scene.handlers.loaderror({ key: 'b_out' });
    await p;
    assert.equal(done, true);
    assert.equal(handlerCount(scene), 0);
    assert.equal(scene.handlers.complete, undefined, 'the loader-wide complete event is never used');
});

test('browserDeps().preload resolves on its own when nothing arrives (a stalled fetch never holds a room)', async () => {
    const scene = fakeScene();
    const t0 = Date.now();
    await browserDeps({ game: scene }).preload(['missing_out']);
    assert.ok(Date.now() - t0 >= 2500 && Date.now() - t0 < 4500);
    assert.equal(handlerCount(scene), 0, 'the handlers are removed');
});

test("preloadRoom: loads a room payload's _out keys; resolves at once with none or with no scene", async () => {
    const w = world();
    await w.ctl.preloadRoom({ objects: [candleObj('c1'), { id: 'x', type: 'desk' }] });
    assert.deepEqual(w.preloaded, ['spooky-candles-eh_lodge_stand_out']);
    await w.ctl.preloadRoom({ objects: [{ id: 'x', type: 'desk' }] });
    await w.ctl.preloadRoom(undefined);
    assert.equal(w.preloaded.length, 1, 'no candles, no preload call');
    w.scene = false;
    await w.ctl.preloadRoom({ objects: [candleObj('c1')] });
});

test('the live preload retries on a later tick until there is a scene, then stops', () => {
    const w = world();
    w.scene = false;
    w.tick();
    w.tick();
    assert.equal(w.preloaded.length, 2, 'asked again while there was no scene');
    w.scene = true;
    w.tick();
    w.tick();
    w.tick();
    assert.equal(w.preloaded.length, 3, 'one more call, then latched');
});

test('a hostile NPC whose feet reach the candle snuffs it, once', () => {
    const w = world();
    w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 205));
    w.tick();
    assert.equal(w.globals[globalName('c1')], true);
    assert.deepEqual(w.sounds, ['page_turn']);
    w.tick();
    w.tick();
    assert.equal(w.writes.length, 1, 'idempotent: an already snuffed candle is not written again');
    assert.equal(w.sounds.length, 1);
});

test('a hostile out of reach, a calm NPC, a KO hostile, a hidden one and one walking in snuff nothing', () => {
    const cases = [
        ['far', (w) => w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 240))],
        ['calm', (w) => { w.hostile = {}; w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200)); }],
        ['ko', (w) => { w.ko.h1 = true; w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200)); }],
        ['hidden', (w) => w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200, { visible: false }))],
        ['inactive', (w) => w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200, { active: false }))],
        ['no physics yet', (w) => w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200, { body: { enable: false, bottom: 200, center: { x: 100 } } }))],
        ['walking in', (w) => { w.walking.h1 = true; w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200)); }],
        ['player down', (w) => { w.playerKO = true; w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200)); }],
    ];
    for (const [label, setup] of cases) {
        const w = world();
        setup(w);
        w.tick();
        assert.equal(w.writes.length, 0, label);
    }
});

test('only visible rooms are checked', () => {
    const w = world();
    w.rooms.crypt.npcSprites.push(npcSprite('h1', 100, 200));
    w.tick(['hall']);
    assert.equal(w.writes.length, 0, 'the crypt is not in the visible set');
    w.tick(['hall', 'crypt']);
    assert.equal(w.writes.length, 1);
});

test('a tap relights a snuffed candle near the player; relight never, an unsnuffed candle or a far player do nothing', () => {
    const w = world({ candles: ['c1', 'c2'], extraObj: { c2: { relight: 'never' } } });
    w.tick();   // attaches the listeners
    const tap = (objectId) => w.listeners.get('object_interacted')({ objectId, roomId: 'crypt' });
    tap('c1');
    assert.equal(w.writes.length, 0, 'a lit candle is left alone');
    w.globals.c1_snuffed = true;
    w.globals.c2_snuffed = true;
    w.player = { x: 100, y: 400 };
    tap('c1');
    assert.equal(w.globals.c1_snuffed, true, 'too far away');
    w.player = { x: 100, y: 210 };
    tap('c1');
    assert.equal(w.globals.c1_snuffed, false);
    assert.equal(w.sounds.at(-1), 'item_interact_1');
    w.player = { x: 300, y: 210 };
    tap('c2');
    assert.equal(w.globals.c2_snuffed, true, 'relight never');
    w.listeners.get('object_interacted')({ objectId: 'c1', roomId: 'hall' });
    w.listeners.get('object_interacted')({});
});

test('player_ko relights every snuffed candle unless relightOnRespawn is false', () => {
    const w = world({ candles: ['c1', 'c2', 'c3'], extraObj: { c3: { relightOnRespawn: false } } });
    w.tick();
    Object.assign(w.globals, { c1_snuffed: true, c3_snuffed: true });
    w.listeners.get('player_ko')();
    assert.equal(w.globals.c1_snuffed, false);
    assert.equal(w.globals.c2_snuffed, undefined, 'a lit candle gets no write');
    assert.equal(w.globals.c3_snuffed, true);
    assert.equal(w.writes.length, 1);
});

// ---- the hand cursor after a relight ----
// Phaser 3.60's input plugin as releaseHandCursor sees it: the canvas, the mouse pointer, the over list and a hit test.
function handWorld({ over = true, others = [], candles = ['c1'], bound = true } = {}) {
    const w = world({ candles });
    const canvas = { style: { cursor: 'pointer' } };
    const sprite = w.rooms.crypt.objects.c1;
    sprite.input = { enabled: true, cursor: 'pointer' };
    if (bound) bindCandleTarget(sprite, sprite.scenarioData, () => w.globals);
    const listeners = {};
    sprite.once = (ev, fn) => { listeners[ev] = fn; };
    const under = over ? [sprite, ...others] : others;
    sprite.scene = { input: {
        manager: { canvas, defaultCursor: 'default', mousePointer: { id: 0 } },
        _over: { 0: over ? [sprite] : [] },
        hitTestPointer: () => under,
    } };
    // the real dep, so the wiring from relight to the canvas is what is tested
    w.ctl = createCandleSnuff({
        getScenario: () => w.scenario, getRooms: () => w.rooms, getGlobals: () => w.globals,
        writeGlobal: (name, value) => { w.globals[name] = value; },
        isHostile: () => false, isNPCKO: () => false, isWalking: () => false, isPlayerKO: () => false,
        getPlayer: () => w.player, playSound: () => {}, preload: () => null,
        releaseCursor: browserDeps({}).releaseCursor,
        on: (ev, fn) => w.listeners.set(ev, fn), off: () => {},
    });
    w.tick();
    w.globals.c1_snuffed = true;
    return { w, canvas, sprite, listeners, tap: () => w.listeners.get('object_interacted')({ objectId: 'c1', roomId: 'crypt' }) };
}

test('relight by tap with the mouse over the candle puts the canvas cursor back to default', () => {
    const h = handWorld();
    h.tap();
    assert.equal(h.w.globals.c1_snuffed, false);
    assert.equal(h.canvas.style.cursor, 'default');
});

test('relight by player KO with the mouse over the candle does the same', () => {
    const h = handWorld();
    h.w.listeners.get('player_ko')();
    assert.equal(h.canvas.style.cursor, 'default');
});

test('relight with the mouse elsewhere leaves the cursor alone', () => {
    const elsewhere = { input: { enabled: true, cursor: 'pointer' } };
    const h = handWorld({ over: false, others: [elsewhere] });
    h.tap();
    assert.equal(h.canvas.style.cursor, 'pointer');
    assert.equal(h.listeners.pointerout, undefined);
});

test('another hand-cursor object under the mouse keeps the hand until the mouse leaves the candle', () => {
    const h = handWorld({ others: [{ input: { enabled: true, cursor: 'pointer' } }] });
    h.tap();
    assert.equal(h.canvas.style.cursor, 'pointer');
    h.listeners.pointerout();
    assert.equal(h.canvas.style.cursor, 'default');
});

test('an object under the mouse with no hand (a lit candle, decor) does not keep it', () => {
    const h = handWorld({ others: [{ input: { enabled: true, cursor: undefined } }] });
    h.tap();
    assert.equal(h.canvas.style.cursor, 'default');
});

test('a candle that stays a target once lit (it has something else to do) keeps its hand', () => {
    const h = handWorld({ bound: false });
    h.tap();
    assert.equal(h.canvas.style.cursor, 'pointer');
});

test('attach once: listeners and the live _out preload happen on the first ticks only; detach removes them', () => {
    const w = world();
    assert.equal(w.listeners.size, 0);
    w.tick();
    w.tick();
    assert.deepEqual([...w.listeners.keys()].sort(), ['object_interacted', 'player_ko']);
    assert.deepEqual(w.preloaded, ['spooky-candles-eh_lodge_stand_out']);
    w.ctl.detach();
    assert.equal(w.listeners.size, 0);
});

test('a candle sprite added to the room after the first tick is found', () => {
    const w = world({ candles: ['c1', 'c2'] });
    const c2 = w.rooms.crypt.objects.c2;
    delete w.rooms.crypt.objects.c2;
    w.tick();
    w.rooms.crypt.objects.c2 = c2;
    w.rooms.crypt.npcSprites.push(npcSprite('h1', 300, 200));
    w.tick();
    assert.equal(w.globals.c2_snuffed, true);
});

test('through the registry: no work in a scenario without candles, a 100 ms throttle in one with them', () => {
    let scenario = { rooms: { a: { lighting: { mode: 'on' } } } };
    const reg = createRegistry({
        governor: { warmupFrames: 0 },
        deps: {
            getScenario: () => scenario, getScene: () => null, getRooms: () => ({}), getView: () => null,
            getCurrentRoom: () => 'a', isDormant: () => false, getMates: () => [], on: () => {}, off: () => {},
            now: () => 0, reducedMotion: () => false, loadSettings: () => null, saveSettings: () => {},
        },
    });
    let calls = 0;
    const ctl = createCandleSnuff({
        getScenario: () => scenario, getRooms: () => ({}), getGlobals: () => ({}), writeGlobal: () => {},
        isHostile: () => false, isNPCKO: () => false, isWalking: () => false, isPlayerKO: () => false,
        getPlayer: () => null, playSound: () => {}, preload: () => {}, on: () => {}, off: () => {},
    });
    reg.registerTicker('candleSnuff', { everyMs: TICK_EVERY_MS, enabled: ctl.enabled, update: (...a) => { calls++; ctl.update(...a); } });
    for (let i = 0; i < 20; i++) reg.update(i * 16, 16, ['a']);
    assert.equal(calls, 0, 'not enabled without a snuffable object');
    scenario = bootstrap(['c1'], 'a');
    for (let i = 0; i < 20; i++) reg.update(i * 16, 16, ['a']);
    // 16 ms frames: a run at 112 ms and 224 ms (the accumulator restarts at 0 after each run), 96 ms left over
    assert.equal(calls, 2, '320 ms of frames at a 100 ms throttle');
});
