// Room preload S3b, S3a R3 m1-m4: a failed preview build keeps phone NPCs and starts their timers, runs a pending
// delayMs state effect instead of dropping it, forgets needs/hostile state for removed ids, keeps triggeredEvents;
// a seated NPC of a dormant room stays seated across the wake; dormant NPCs make no bark and no chatter.
// Run with: node --test test/js/npc-dormant-holds-s3b.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomDormancy } from '../../public/break_escape/js/systems/room-dormancy.js';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'dormancy-s3b-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));
globalThis.window = { gameState: { globalVariables: {} } };
{
    const anything = () => new Proxy(function () {}, {
        get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
        apply: () => anything(), construct: () => anything()
    });
    globalThis.AudioContext = function () { return anything(); };
    globalThis.Audio = function () { return anything(); };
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
function setup() {
    const m = new NPCManager(dispatcher(), null);
    window.gameState = { globalVariables: {} };
    window.rooms = { a: { position: { x: 0, y: 0 } }, b: { position: { x: 100, y: 0 }, doorSprites: [] } };
    window.npcManager = m;
    window.gameScenario = {};
    window.roomPreload = { clearDormant() {}, bumpReach() {} };
    window.npcLazyLoader = { loadedRooms: new Set(['b']) };
    window.npcBehaviorManager = { behaviors: new Map() };
    const d = createRoomDormancy({ win: window });
    window.roomDormancy = d;
    return { m, d };
}
function teardown() {
    for (const k of ['roomDormancy', 'npcManager', 'rooms', 'roomPreload', 'npcLazyLoader', 'npcBehaviorManager', 'npcNeedsSystem', 'npcHostileSystem']) delete window[k];
}

test('m1: a failed build keeps a phone NPC and starts the timers held for it; a person NPC is removed', () => {
    const { m, d } = setup();
    const sched = [];
    m.scheduleTimedMessage = (o) => sched.push(o.id);
    d.beginBuild('b');
    m.registerNPC({ id: 'ph', roomId: 'b', npcType: 'phone', timedMessages: [{ message: 'hi', delay: 1000 }] });
    m.registerNPC({ id: 'val', roomId: 'b', npcType: 'person', currentKnot: 'start' });
    assert.deepEqual(sched, [], 'held while the room builds');
    window.rooms.b.buildFailed = true;
    d.endBuild('b');
    assert.deepEqual(sched, ['npc:ph:0'], 'the phone NPC timer starts now, once');
    assert.ok(m.getNPC('ph'), 'phone NPC stays registered');
    assert.equal(m.getNPC('val'), null, 'the person NPC goes');
    assert.equal(m._heldTimers.get('b'), undefined);
    teardown();
});

test('m1: a runWhilePreviewed NPC survives a failed room too', () => {
    const { m, d } = setup();
    d.beginBuild('b');
    m.npcs.set('run', { id: 'run', roomId: 'b', npcType: 'person', runWhilePreviewed: true });
    m.npcs.set('val', { id: 'val', roomId: 'b', npcType: 'person' });
    window.rooms.b.buildFailed = true;
    d.endBuild('b');
    assert.ok(m.getNPC('run'));
    assert.equal(m.getNPC('val'), null);
    teardown();
});

test('m2: a pending delayMs state effect runs on discard instead of being dropped', () => {
    const { m, d } = setup();
    m.npcs.set('val', { id: 'val', roomId: 'b', npcType: 'person', currentKnot: 'start' });
    const cfg = { handlerIndex: 5, once: true, cooldown: 0, delayMs: 60000, setGlobal: { late: true } };
    m._scheduleDelayedMapping('val', 'x', cfg, {});
    assert.equal(window.gameState.globalVariables.late, undefined, 'waiting on its delay');
    assert.equal(m._delayedMappings.get('val').size, 1);
    d.beginBuild('b');
    window.rooms.b.buildFailed = true;
    d.endBuild('b');
    assert.equal(window.gameState.globalVariables.late, true, 'the state effect ran at the discard');
    assert.equal(m._delayedMappings.get('val'), undefined, 'and its timer is gone');
    teardown();
});

test('m2: the removed NPC ids are forgotten by the needs and hostile systems', () => {
    const { m, d } = setup();
    const forgot = [];
    window.npcNeedsSystem = { forgetNpc: (id) => forgot.push(['needs', id]) };
    window.npcHostileSystem = { forgetNpc: (id) => forgot.push(['hostile', id]) };
    m.npcs.set('val', { id: 'val', roomId: 'b', npcType: 'person' });
    d.beginBuild('b');
    window.rooms.b.buildFailed = true;
    d.endBuild('b');
    assert.deepEqual(forgot, [['needs', 'val'], ['hostile', 'val']]);
    teardown();
});

test('m4: triggeredEvents survive a discard (a once-only effect that ran in the preview is not rerun)', () => {
    const { m, d } = setup();
    m.npcs.set('val', { id: 'val', roomId: 'b', npcType: 'person' });
    m.triggeredEvents.set('val:door_opened:1', { count: 1 });
    d.beginBuild('b');
    window.rooms.b.buildFailed = true;
    d.endBuild('b');
    assert.equal(m.triggeredEvents.has('val:door_opened:1'), true);
    teardown();
});

test('m4: an early return after beginBuild (abort) leaves nothing building or dormant', () => {
    const { d } = setup();
    d.beginBuild('b');
    assert.equal(d.isBuilding('b'), true);
    d.abort('b');
    assert.equal(d.isBuilding('b'), false);
    assert.equal(d.isDormant('b'), false);
    teardown();
});

test('needs: a dormant NPC picks no bark and its pair chats nothing before the wake', async () => {
    const { NPCNeedsSystem } = await import(pathToFileURL(join(sys, 'npc-needs.js')).href);
    const ns = Object.create(NPCNeedsSystem.prototype);
    ns._dormantNpc = (id) => id === 'val';
    assert.equal(ns._pickBark({ npcId: 'val' }, 'idle'), null);
    // _tickChats skips a dormant pair: it does not end the pair, and does not touch the pair's clock
    let ended = 0;
    ns._chats = new Map([['desk', { a: 'val', b: 'ann', nextAt: 0 }]]);
    ns.states = new Map();
    ns._endChat = () => { ended += 1; };
    ns.clockMs = 10;
    ns._tickChats();
    assert.equal(ended, 0);
    assert.equal(ns._chats.size, 1);
    // forgetNpc drops the state
    ns.states.set('val', {});
    ns.forgetNpc('val');
    assert.equal(ns.states.has('val'), false);
});

test('a seated NPC of a dormant room stays seated across the wake, with no walk', async () => {
    const seating = await import(pathToFileURL(join(sys, 'seating.js')).href);
    const { d } = setup();
    window.matchMedia = () => ({ matches: false });
    const effects = [];
    window.eventDispatcher = { emit: (n) => effects.push(n) };
    window.npcNeedsSystem = { onRoomWoken: () => {}, settleHome() {}, states: new Map(), clockMs: 0, world: { npcStatus: () => ({}), getObject: () => null, inChatWith: () => false } };
    const chair = { x: 192, y: 160, width: 16, height: 26, depth: 186, active: true, objectId: 'c', texture: { key: 'aw_chair_north_charcoal1' }, scenarioData: { id: 'c' } };
    const sprite = {
        x: 235, y: 172, displayOriginX: 40, displayOriginY: 40, scaleX: 1, scaleY: 1, visible: true, texture: { key: 'w' },
        frame: { name: 'breathing-idle_east_frame_000' }, anims: { isPlaying: false },
        body: { enable: true, offset: { x: 30, y: 35 }, width: 20, height: 10, checkCollision: { none: false }, immovable: false, velocity: { x: 0, y: 0 },
            setVelocity() {}, reset(x, y) { sprite.x = x; sprite.y = y; }, setSize() {}, setOffset() {} },
        setPosition(x, y) { this.x = x; this.y = y; }, setFrame(n) { this.frame.name = n; }, setDepth() {}
    };
    const behavior = { npcId: 'pierce', roomId: 'b', sprite, isMoving: false, playAnimation() {} };
    window.rooms.b.objects = { c: chair };
    window.npcManager.getNPC = () => ({ needsHome: 'pc', roomId: 'b' });
    window.npcNeedsSystem.states.set('pierce', { npcId: 'pierce', mode: 'idle', atPost: true, job: null, home: { x: 204, y: 172, roomId: 'b', objectId: 'pc' } });
    window.npcNeedsSystem.world.getObject = () => ({ id: 'pc', roomId: 'b', x: 204, y: 140, affordance: { satisfies: 'work', useFrom: { dx: 0, dy: 1 } } });
    window.npcBehaviorManager.behaviors.set('pierce', behavior);
    window.game = { textures: { get: () => ({ has: () => true }) } };
    d.beginBuild('b');
    seating.updateSeatedNPC(behavior, null);   // seated at build, as settleRoomNPCs does
    d.endBuild('b');
    assert.ok(behavior._seat, 'seated while the room sleeps');
    assert.deepEqual(effects.filter((n) => /^npc_sat_at/.test(n)), [], 'no seat event or sync while it sleeps');
    d.wake('b');
    assert.ok(behavior._seat, 'still seated after the wake');
    assert.equal(behavior._seatMove, undefined, 'no walk to the seat');
    assert.deepEqual(effects.filter((n) => /^npc_sat_at/.test(n)), [], 'and none from the wake');
    delete window.game;
    teardown();
});
