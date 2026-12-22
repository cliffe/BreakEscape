// Candle-out (systems/candle-snuff.js): distance maths, who may snuff, relight by tap and on KO, idempotence,
// the enabled() check, and the ticker it registers through the atmosphere registry.
// Run with: node test/js/candle-snuff.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createCandleSnuff, scenarioHasSnuffable, outKeys, distSqToRect, nearFootprint, feetOf, globalName,
    SNUFF_MARGIN, FOOTPRINT_H, TICK_EVERY_MS,
} from '../../public/break_escape/js/systems/candle-snuff.js';
import { createRegistry } from '../../public/break_escape/js/systems/atmosphere/registry.js';

const candleObj = (id, extra = {}) => ({
    id, type: 'spooky-candles-eh_lodge_stand', snuffable: { by: 'hostile', relight: 'tap', ...extra },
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

function world({ candles = ['c1'], extraObj = {}, hostile = { h1: true }, ko = {}, walking = {}, playerKO = false } = {}) {
    const objs = candles.map(id => candleObj(id, extraObj[id]));
    const scenario = { rooms: { crypt: { objects: objs }, hall: { objects: [] } } };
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
        preload: (keys) => preloaded.push(...keys),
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

test('enabled() and the _out keys come from the scenario', () => {
    const w = world();
    assert.equal(w.ctl.enabled(w.scenario), true);
    assert.equal(scenarioHasSnuffable({ rooms: { a: { objects: [{ id: 'x', type: 'candle' }] } } }), false);
    assert.equal(scenarioHasSnuffable(undefined), false);
    assert.equal(scenarioHasSnuffable({ rooms: { a: { objects: [{ type: 'c', snuffable: {} }] } } }), false, 'no id, no global');
    assert.deepEqual(outKeys(w.scenario), ['spooky-candles-eh_lodge_stand_out']);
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

test('attach once: listeners and the _out preload happen on the first tick only; detach removes them', () => {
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
    let scenario = { rooms: { a: { objects: [] } } };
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
    scenario = { rooms: { a: { objects: [candleObj('c1')] } } };
    for (let i = 0; i < 20; i++) reg.update(i * 16, 16, ['a']);
    // 16 ms frames: a run at 112 ms and 224 ms (the accumulator restarts at 0 after each run), 96 ms left over
    assert.equal(calls, 2, '320 ms of frames at a 100 ms throttle');
});
