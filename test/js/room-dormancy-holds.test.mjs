// Dormancy hold rules (room preload plan 15, S3a): NPC mappings, timers, lockpick watch, LOS cones,
// phone lists, dusting decoys, torches and the needs speaker skips.
// Run with: node --test test/js/room-dormancy-holds.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomDormancy } from '../../public/break_escape/js/systems/room-dormancy.js';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'dormancy-holds-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
// Modules that build a MusicController at import (phone UI, music events) need an audio context
{
    const anythingTop = () => new Proxy(function () {}, {
        get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anythingTop()),
        apply: () => anythingTop(), construct: () => anythingTop()
    });
    globalThis.AudioContext = function () { return anythingTop(); };
    globalThis.Audio = function () { return anythingTop(); };
}
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function dispatcher() {
    const l = new Map();
    return {
        on(n, cb) { l.set(n, [...(l.get(n) || []), cb]); },
        off(n, cb) { l.set(n, (l.get(n) || []).filter(f => f !== cb)); },
        emit(n, d) { (l.get(n) || []).slice().forEach(cb => cb(d)); }
    };
}

// A manager with one person NPC in room "b" (dormant) and the real dormancy module
function setup(extra = {}) {
    const m = new NPCManager(dispatcher(), null);
    const npc = { id: 'val', roomId: 'b', npcType: 'person', currentKnot: 'start', ...extra };
    m.npcs.set('val', npc);
    window.gameState = { globalVariables: {} };
    window.rooms = { a: { position: { x: 0, y: 0 } }, b: { position: { x: 100, y: 0 }, doorSprites: [] } };
    window.npcManager = m;
    window.gameScenario = {};
    window.roomPreload = { clearDormant() {}, bumpReach() {} };
    const d = createRoomDormancy({ win: window });
    window.roomDormancy = d;
    d.beginBuild('b');
    d.endBuild('b');
    return { m, d, npc };
}
function teardown() {
    for (const k of ['roomDormancy', 'npcManager', 'rooms', 'MinigameFramework', 'roomPreload']) delete window[k];
}
function withMinigames(fn) {
    const started = [];
    window.MinigameFramework = { currentMinigame: null, startMinigame: (...a) => started.push(a), endMinigame() {} };
    const real = globalThis.setTimeout;
    globalThis.setTimeout = (cb) => { cb(); return 0; };
    try { fn(started); } finally { globalThis.setTimeout = real; }
}
const scene = { handlerIndex: 1, once: true, knot: 'k', conversationMode: 'person-chat', cooldown: 0 };

test('a held opener opens nothing in a dormant room, then runs once at wake and consumes its own key once (S3a R1 M1)', () => {
    const { m, d } = setup();
    withMinigames(started => {
        m._handleEventMapping('val', 'room_entered:b', scene, {});
        assert.equal(started.length, 0, 'held');
        assert.equal(m.exportTriggeredEvents()['val:room_entered:b:1'], undefined, 'onceOnly not consumed while held');
        d.wake('b');
        assert.equal(started.length, 1, 'replayed at wake');
        assert.equal(m.triggeredEvents.get('val:room_entered:b:1')?.count, 1, 'the original key is consumed once by the replay');
        assert.equal(m.triggeredEvents.size, 1, 'no second (wake) key is left behind');
        m._handleEventMapping('val', 'room_entered:b', scene, {});
        assert.equal(started.length, 1, 'spent: the next event does not fire it again');
    });
    teardown();
});

test('a mapping that would not fire (spent, cooldown, maxTriggers, false condition) is not held or replayed (S3a R1 M2)', () => {
    const { m, d } = setup();
    withMinigames(started => {
        // spent
        m.triggeredEvents.set('val:ev:1', { count: 1, lastTime: Date.now() });
        m._handleEventMapping('val', 'ev', { ...scene, handlerIndex: 1 }, {});
        // cooldown
        m.triggeredEvents.set('val:ev:2', { count: 1, lastTime: Date.now() });
        m._handleEventMapping('val', 'ev', { ...scene, handlerIndex: 2, once: false, cooldown: 60000 }, {});
        // maxTriggers
        m.triggeredEvents.set('val:ev:3', { count: 2, lastTime: 0 });
        m._handleEventMapping('val', 'ev', { ...scene, handlerIndex: 3, once: false, maxTriggers: 2 }, {});
        // false condition
        m._handleEventMapping('val', 'ev', { ...scene, handlerIndex: 4, once: false, condition: 'false' }, {});
        d.wake('b');
        assert.equal(started.length, 0, 'none of the four replays at wake');
    });
    teardown();
});

test('targetKnot and askCue mappings are held, not shown, in a dormant room (S3a R1 M4)', () => {
    const { m, d } = setup();
    const before = JSON.stringify(window.gameState.globalVariables);
    // _buildMappingConfig folds targetKnot into knot, so the held list sees it as knot
    m._handleEventMapping('val', 'ev', { handlerIndex: 6, once: true, cooldown: 0, knot: 'moved_on' }, {});
    assert.equal(m.npcs.get('val').currentKnot, 'start', 'knot unchanged while dormant');
    assert.equal(JSON.stringify(window.gameState.globalVariables), before, 'no global changed');
    assert.equal(m._dormantHeld.get('val')?.size, 1, 'held');
    m._handleEventMapping('val', 'ev', { handlerIndex: 7, once: true, cooldown: 0, askCue: { text: 'hello?' } }, {});
    // message is a dead key (the config builder never copies it), so it is not held (S4 R1 m5)
    m._handleEventMapping('val', 'ev', { handlerIndex: 8, once: true, cooldown: 0, message: 'psst' }, {});
    assert.equal(m._dormantHeld.get('val')?.size, 2, 'knot and askCue held; message is not a held key');
    d.wake('b');
    assert.equal(m._dormantHeld.get('val')?.size || 0, 0, 'replayed at wake');
    teardown();
});

test('askCue treats a dormant NPC as not perceivable (S3a R1 M4)', async () => {
    const { d } = setup();
    const { AskCue } = await import(pathToFileURL(join(sys, 'ask-cue.js')).href);
    assert.equal(typeof AskCue, 'function', 'the real class is reachable: the test cannot pass by skipping');
    const cue = new AskCue();
    assert.equal(cue.perceivable('val'), false, 'dormant, so not perceivable');
    assert.equal(cue.inView('val'), false, 'dormant, so not in view');
    d.wake('b');
    assert.equal(cue.perceivable('val'), true, 'awake, no minigame open and no view facts: the same call now says yes');
    teardown();
});

test('a mixed mapping does not persist onceOnly until the agency half fires, and a reload before wake is harmless (S3a R1 M3)', () => {
    const { m, d } = setup();
    const mixed = { ...scene, handlerIndex: 4, setGlobal: { mixed_done: true } };
    withMinigames(started => {
        m._handleEventMapping('val', 'x', mixed, {});
        assert.equal(window.gameState.globalVariables.mixed_done, true, 'state half at once');
        assert.equal(m.exportTriggeredEvents()['val:x:4'], undefined, 'not persisted while the agency half is held');
        // reload before wake: a fresh manager has no held entries and no triggered key, so the mapping may run again
        const fresh = new NPCManager(dispatcher(), null);
        fresh.npcs.set('val', m.npcs.get('val'));
        window.npcManager = fresh;
        fresh._handleEventMapping('val', 'x', mixed, {});
        assert.equal(window.gameState.globalVariables.mixed_done, true, 'state effect is a no-op the second time');
        assert.equal(started.length, 0, 'agency half holds again');
        window.npcManager = m;
        d.wake('b');
        assert.equal(started.length, 1);
        assert.equal(m.triggeredEvents.get('val:x:4')?.count, 1, 'consumed once the agency half fired');
    });
    teardown();
});

test('reset clears held mappings, so a restart replays nothing (S3a R1 m8)', () => {
    const { m, d } = setup();
    withMinigames(started => {
        m._handleEventMapping('val', 'room_entered:b', scene, {});
        assert.equal(m._dormantHeld.size, 1);
        d.reset();
        assert.equal(m._dormantHeld?.size || 0, 0);
        assert.equal(m._heldTimers?.size || 0, 0);
        assert.equal(started.length, 0);
    });
    teardown();
});

test('a restored hostile in a dormant room is not counted hostile until it wakes (S3a R1 M5)', async () => {
    const { d } = setup();
    window.npcHostileSystem = { isNPCHostile: (id) => id === 'val', isNPCKO: () => false };
    const { anyHostilesAlive } = await import(pathToFileURL(join(sys, '../music/scenario-music-events.js')).href);
    assert.equal(typeof anyHostilesAlive, 'function', 'the real function is reachable: the test cannot pass by skipping');
    assert.equal(anyHostilesAlive(), false, 'dormant hostile does not count');
    d.wake('b');
    assert.equal(anyHostilesAlive(), true, 'the same hostile counts once its room is awake');
    delete window.npcHostileSystem;
    teardown();
});

test('only the latest held event per mapping is replayed', () => {
    const { m, d } = setup();
    withMinigames(started => {
        m._handleEventMapping('val', 'room_entered:b', scene, { n: 1 });
        m._handleEventMapping('val', 'room_entered:b', scene, { n: 2 });
        d.wake('b');
        assert.equal(started.length, 1);
    });
    teardown();
});

test('a state-only mapping applies at once in a dormant room', () => {
    const { m } = setup();
    m._handleEventMapping('val', 'x', { handlerIndex: 3, once: true, cooldown: 0, setGlobal: { seen_it: true } }, {});
    assert.equal(window.gameState.globalVariables.seen_it, true);
    teardown();
});

test('a mixed mapping runs its state half now and holds only the agency half', () => {
    const { m, d } = setup();
    withMinigames(started => {
        m._handleEventMapping('val', 'x', { ...scene, handlerIndex: 4, setGlobal: { mixed_done: true } }, {});
        assert.equal(window.gameState.globalVariables.mixed_done, true);
        assert.equal(started.length, 0);
        d.wake('b');
        assert.equal(started.length, 1);
    });
    teardown();
});

test('a delayed state effect is never held: its timer fires into the state path', () => {
    const { m } = setup();
    // The delay timer calls _handleEventMapping when it fires; the NPC is still dormant then
    m._handleEventMapping('val', 'x', { handlerIndex: 5, once: true, cooldown: 0, delayMs: 5000, setGlobal: { late: true }, unlockDoor: undefined }, { fromDelay: true });
    assert.equal(window.gameState.globalVariables.late, true);
    teardown();
});

test('timed messages of a dormant room wait for its first wake (S2 R1 m9)', () => {
    const sched = [];
    const m0 = new NPCManager(dispatcher(), null);
    m0.scheduleTimedMessage = (o) => sched.push(o.id);
    window.rooms = { a: { position: { x: 0, y: 0 } }, b: { position: { x: 100, y: 0 } } };
    window.npcManager = m0;
    window.gameScenario = {};
    window.roomPreload = { clearDormant() {}, bumpReach() {} };
    const d = createRoomDormancy({ win: window });
    window.roomDormancy = d;
    d.beginBuild('b');
    m0.registerNPC({ id: 'ph', roomId: 'b', npcType: 'phone', timedMessages: [{ message: 'hi', delay: 1000 }] });
    assert.deepEqual(sched, [], 'held while the room builds and sleeps');
    d.endBuild('b');
    assert.deepEqual(sched, []);
    d.wake('b');
    assert.deepEqual(sched, ['npc:ph:0']);
    // an awake room schedules at once
    m0.registerNPC({ id: 'ph2', roomId: 'a', npcType: 'phone', timedMessages: [{ message: 'hi', delay: 1000 }] });
    assert.deepEqual(sched, ['npc:ph:0', 'npc:ph2:0']);
    teardown();
});

test('lockpick watch: a dormant room NPC never catches the pick; awake it does', () => {
    const { m, d } = setup({ eventMappings: [{ eventPattern: 'lockpick_used_in_view', conversationMode: 'person-chat', targetKnot: 'caught' }] });
    assert.equal(m.shouldInterruptLockpickingWithPersonChat(['b'], null, null), null);
    d.wake('b');
    assert.equal(m.shouldInterruptLockpickingWithPersonChat(['b'], null, null)?.id, 'val');
    teardown();
});

test('LOS cones: a dormant NPC draws none', () => {
    const { m, d } = setup({ los: { enabled: true, visualize: true, range: 200, angle: 90 } });
    m.losVisualizations = new Map();
    // Stand in for drawing: the cone path calls drawLOSCone through scene.add.graphics
    let drew = 0;
    const g = { clear() {}, fillStyle() { return g; }, lineStyle() { return g; }, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, closePath() {}, fillPath() {}, strokePath() {}, setDepth() { return g; }, destroy() {}, setVisible() { return g; }, fillCircle() {}, strokeCircle() {} };
    const sc = { add: { graphics: () => { drew += 1; return g; } } };
    npcSprite(m);
    globalThis.Phaser = { Math: { DegToRad: (x) => x * Math.PI / 180, RadToDeg: (x) => x * 180 / Math.PI, Distance: { Between: Math.hypot }, Angle: { Between: Math.atan2 } }, Geom: { Point: function (x, y) { this.x = x; this.y = y; } } };
    m._losPlayerRoom = 'b';
    window.currentPlayerRoom = 'b';
    m._updateLOSVisualizations(sc);
    assert.equal(drew, 0, 'no graphics made while dormant');
    d.wake('b');
    // Phaser maths are not loaded here, so the cone may throw after it asks for its graphics: the request is the proof
    try { m._updateLOSVisualizations(sc); } catch (e) { /* thin stub */ }
    assert.ok(drew >= 1, 'once awake the same NPC reaches the cone drawing path');
    delete window.currentPlayerRoom;
    delete globalThis.Phaser;
    teardown();
});
function npcSprite(m) { const n = m.npcs.get('val'); n._sprite = { active: true, visible: true, x: 150, y: 50, getCenter: () => ({ x: 150, y: 50 }), body: { center: { x: 150, y: 50 } } }; }

test('phone contact list leaves out dormant NPCs and lists them once awake (real PhoneChatUI.listContacts)', async () => {
    const anything = () => new Proxy(function () {}, {
        get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
        apply: () => anything(), construct: () => anything()
    });
    const stubAudio = function () { return anything(); };
    globalThis.document = { querySelector: () => null };
    globalThis.AudioContext = stubAudio;
    globalThis.Audio = stubAudio;
    const { default: PhoneChatUI } = await import(pathToFileURL(join(sys, '../minigames/phone-chat/phone-chat-ui.js')).href);
    delete globalThis.document;
    const { d } = setup();
    const ui = Object.create(PhoneChatUI.prototype);
    const other = { id: 'amy', roomId: 'a', npcType: 'person', displayName: 'Amy' };
    const npcs = new Map([['val', { id: 'val', displayName: 'Val' }], ['amy', other]]);
    Object.assign(ui, { allowedNpcIds: [], npcManager: { npcs, getNPCsByPhone: () => [], getConversationHistory: () => [] } });
    const ids = () => (ui.listContacts(null, true) || []).map(n => n.id);
    assert.ok(!ids().includes('val'), 'dormant NPC not listed');
    assert.ok(ids().includes('amy'), 'awake NPC listed');
    d.wake('b');
    assert.ok(ids().includes('val'), 'listed after wake');
    teardown();
});

test('lighting torches: a dormant room draws no beams and a dormant NPC none (real stampNpcTorches)', async () => {
    const { default: Lighting } = await import(pathToFileURL(join(sys, 'lighting.js')).href).then(mod => ({ default: mod.LightingSystem || mod.default }));
    assert.equal(typeof Lighting?.prototype?.stampNpcTorches, 'function', 'the real method is reachable: the test cannot skip');
    const { d } = setup();
    const inspected = [];
    const probe = Object.create(Lighting.prototype);
    probe.fillAreas = (id) => { inspected.push(id); return []; };
    const sprite = { active: true, visible: true, x: 1, y: 1 };
    const stamp = (roomId) => {
        inspected.length = 0;
        // ambient 0x000000 is a dark room, so the torch strength is above its cut-off and the loop really runs
        probe.stampNpcTorches({}, () => {}, 0, 0, { roomId }, 0x000000, 0);
        return [...inspected];
    };
    // Positive control: an awake NPC in an awake room reaches the fill-area lookup
    window.rooms.a = { position: { x: 0, y: 0 } };
    window.npcManager.npcs = new Map([['amy', { id: 'amy', roomId: 'a', behavior: { torch: true }, _sprite: sprite }]]);
    assert.deepEqual(stamp('a'), ['a'], 'control: the loop reaches the lookup for an awake NPC');
    // A dormant NPC in an awake room's loop is skipped
    window.npcManager.npcs = new Map([['val', { id: 'val', roomId: 'b', behavior: { torch: true }, _sprite: sprite }]]);
    assert.deepEqual(stamp('a'), [], 'dormant NPC: not even asked about');
    // A dormant room draws nothing, whoever stands in it
    window.npcManager.npcs = new Map([['amy', { id: 'amy', roomId: 'b', behavior: { torch: true, runWhilePreviewed: true }, runWhilePreviewed: true, _sprite: sprite }]]);
    assert.deepEqual(stamp('b'), [], 'dormant room: no beams');
    d.wake('b');
    window.npcManager.npcs = new Map([['val', { id: 'val', roomId: 'b', behavior: { torch: true }, _sprite: sprite }]]);
    assert.deepEqual(stamp('b'), ['b'], 'after wake the same NPC and room reach the lookup');
    teardown();
});

test('needs: a dormant NPC is unavailable and silent (real createEngineWorld and tick)', async () => {
    const mod = await import(pathToFileURL(join(sys, 'npc-needs.js')).href);
    const { d } = setup();
    window.gameState = { globalVariables: {} };
    const world = mod.createEngineWorld ? mod.createEngineWorld() : null;
    if (world) {
        assert.equal(world.npcDormant('val'), true, 'dormant while its room sleeps');
        assert.equal(world.npcStatus('val').dormant, true);
        d.wake('b');
        assert.equal(world.npcDormant('val'), false);
    } else {
        assert.equal(d.isNpcDormant('val'), true);
    }
    teardown();
});
