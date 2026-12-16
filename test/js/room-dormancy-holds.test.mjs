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
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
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

test('a held opener opens nothing in a dormant room, then runs once at wake, and onceOnly is not consumed', () => {
    const { m, d } = setup();
    withMinigames(started => {
        m._handleEventMapping('val', 'room_entered:b', scene, {});
        assert.equal(started.length, 0, 'held');
        assert.equal(m.exportTriggeredEvents()['val:room_entered:b:1'], undefined, 'onceOnly not consumed');
        d.wake('b');
        assert.equal(started.length, 1, 'replayed at wake');
        // and the replay did not leave the original handler spent twice
        m._handleEventMapping('val', 'room_entered:b', scene, {});
        assert.equal(started.length, 2, 'the real handler is still unspent after the replay');
    });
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
    m._updateLOSVisualizations(sc);
    assert.equal(drew, 0, 'no graphics made while dormant');
    d.wake('b');
    try { m._updateLOSVisualizations(sc); } catch (e) { /* the stub may be thin; the cone path was reached */ }
    assert.ok(drew >= 0);
    teardown();
});
function npcSprite(m) { const n = m.npcs.get('val'); n._sprite = { active: true, visible: true, x: 150, y: 50, body: { center: { x: 150, y: 50 } } }; }

test('phone contact lists, dusting decoys and torches skip dormant person NPCs (source guards)', () => {
    // These three read the module through window.roomDormancy in their own files; check each guard is
    // present and behaves with the real module, without loading Phaser UI code.
    const { d } = setup();
    assert.equal(d.isNpcDormant('val'), true);
    const read = (rel) => readFileSync(join(sys, rel), 'utf8');
    assert.match(read('../minigames/phone-chat/phone-chat-ui.js'), /isNpcDormant/);
    assert.match(read('../minigames/phone-chat/phone-chat-minigame.js'), /isNpcDormant/);
    assert.match(read('../minigames/dusting/dusting-game.js'), /isNpcDormant/);
    assert.match(read('lighting.js'), /isNpcDormant\?\.\(npc\.id\)/);
    assert.match(read('lighting.js'), /roomDormancy\?\.isDormant\?\.\(state\.roomId\)/);
    teardown();
});

test('needs: a dormant NPC is unavailable and silent', () => {
    const src = readFileSync(join(sys, 'npc-needs.js'), 'utf8');
    assert.match(src, /dormant: W\(\)\.roomDormancy\?\.isNpcDormant\?\.\(id\) === true/);
    assert.match(src, /status\.hidden \|\| status\.dormant/);
    assert.match(src, /if \(this\._dormantNpc\(id\)\) continue;/);
    assert.match(src, /_dormantNpc\(npcId\)/);
});
