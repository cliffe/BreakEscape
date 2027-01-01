// Own rooms (gate.ownRoom), the player's side: a guest passing through never lets the player in;
// he earns the room once by its own lock (key, pick, password, PIN, card) and may then come and go;
// the earning survives a reload (the scenario records the room unlocked); an NPC's unlock leaves an
// unearned own room locked on the page; gates without ownRoom answer as they always did.
// Drives the real door-gates.js and doors.js (its other imports stubbed) and the real npc-game-bridge.js.
// Run with: node test/js/own-rooms-doors.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = {};
globalThis.Phaser = { Scale: {}, Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } } };
globalThis.__calls = { notify: [], handleUnlock: [] };
globalThis.__serverResponse = { success: true, roomData: { id: 'bedroom' } };
globalThis.__hasCredential = false;

const { DoorGates, normaliseGate } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));

const stubs = {
    '../utils/constants.js': dataUrl(
        'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;'),
    './unlock-system.js': dataUrl(`
        export async function notifyServerUnlock(lockable, type, method) {
            globalThis.__calls.notify.push({ type, method, target: lockable?.doorProperties?.connectedRoom });
            return globalThis.__serverResponse;
        }
        export function playerHoldsRfidCredentialFor() { return globalThis.__hasCredential; }
        export function handleUnlock(...a) { globalThis.__calls.handleUnlock.push(a); }
    `),
    '../utils/locked-hint.js': pathToFileURL(join(js, 'utils/locked-hint.js')).href,
    './interaction-repeat.js': dataUrl('export function isRepeatInteraction() { return false; }'),
    './room-ready.js': dataUrl('export async function waitForRoomReady() { return { ready: true }; }')
};
let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${url}'`);
const { handleDoorInteraction, handleGateBump } = await import(dataUrl(src));
const unlockDoor = window.unlockDoor;

const OWN = { openFor: ['ana'], openRadius: 48, holdMs: 2500, ownRoom: true, serves: ['bed'] };

const { OwnRooms } = await import('../../public/break_escape/js/systems/npc-own-rooms.js');

/** Two door sprites of one doorway (hall -> bedroom) registered on a real DoorGates. */
function setup({ gate = OWN, lockType = 'key', scenarioLocked = true, roomLoaded = false } = {}) {
    globalThis.__calls = { notify: [], handleUnlock: [] };
    globalThis.__hasCredential = false;
    globalThis.__serverResponse = { success: true, roomData: { id: 'bedroom' } };
    const events = [];
    const alerts = [];
    const walks = [];
    const loads = [];
    window.gameScenario = {
        rooms: {
            hall: { doors: [{ connectedRoom: 'bedroom', direction: 'north', gate }] },
            bedroom: { locked: scenarioLocked, lockType }
        }
    };
    window.npcManager = { npcs: new Map([['ana', { id: 'ana', _sprite: { x: 400, y: 400, visible: true, active: true } }]]) };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.player = { x: 100, y: 140 };
    window.currentPlayerRoom = 'hall';
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.rooms = roomLoaded ? { bedroom: { loaded: true } } : {};
    window.roomDataCache = new Map();
    window.loadRoom = async (id) => { loads.push(id); window.rooms[id] = { loaded: true }; };
    window.game = { sound: { get: () => null, add: () => ({ play() {} }) } };
    window.gameAlert = (msg, type, title) => alerts.push({ msg, type, title });
    window.walkThroughOpenedGate = (s) => walks.push(s);
    window.doorWalkCancel = () => {};
    window.ApiClient = { clearRoomRefusal() {} };
    const mk = (roomId, connectedRoom, direction) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false,
            locked: scenarioLocked, lockType }
    });
    const gates = new DoorGates();
    window.doorGates = gates;
    const a = mk('hall', 'bedroom', 'north');
    const b = mk('bedroom', 'hall', 'south');
    gates.register(a, gate);
    gates.register(b, null);
    const g = gates.groupAtPosition(100, 100, 'north');
    events.length = 0;
    return { gates, g, a, b, events, alerts, walks, loads };
}

// -------------------------------------------------------------- door-gates.js

test('normaliseGate: ownRoom and serves, defaults off and empty', () => {
    const n = normaliseGate(OWN);
    assert.equal(n.ownRoom, true);
    assert.deepEqual(n.serves, ['bed']);
    const plain = normaliseGate({ openFor: ['x'] });
    assert.equal(plain.ownRoom, false);
    assert.deepEqual(plain.serves, []);
    assert.deepEqual(normaliseGate({ openFor: ['x'], ownRoom: 'yes', serves: [3, { need: 'rest', seconds: 10 }] }).serves,
        [{ need: 'rest', seconds: 10 }]);
    assert.equal(normaliseGate({ openFor: ['x'], ownRoom: 'yes' }).ownRoom, false);
});

test('unearned: the gate open for a guest is not open to the player, and stays solid for him', () => {
    const { gates, g, a } = setup();
    gates.open(g, 1000, 'door_gate_opened');
    assert.equal(g.open, true);
    assert.equal(gates.openToPlayer(g, 1001), false);
    assert.equal(gates.blocksPlayer(g, { playerRoom: 'hall', now: 1001 }), true);
    assert.equal(gates.clickOutcome(g, { connectedRoom: 'bedroom', playerRoom: 'hall', now: 1001 }), 'denied');
    assert.equal(gates.walkThroughTarget(a, { x: 100, y: 140 }, { playerRoom: 'hall', now: 1001 }), null);
});

test('earned: markEarned lets him through an open gate; state() reports it', () => {
    const { gates, g } = setup();
    assert.equal(gates.isOwnRoom('bedroom'), true);
    assert.equal(gates.isEarned('bedroom'), false);
    assert.equal(gates.markEarned('bedroom'), true);
    gates.open(g, 1000, 'door_gate_opened');
    assert.equal(gates.openToPlayer(g, 1001), true);
    assert.equal(gates.isEarned('bedroom'), true);
    const st = gates.state('bedroom')[0];
    assert.equal(st.ownRoom, true);
    assert.equal(st.playerEarned, true);
});

test('earned survives a reload: a room the scenario records unlocked registers as earned', () => {
    const { gates, g } = setup({ scenarioLocked: false });
    assert.equal(g.playerEarned, true);
    assert.equal(gates.isEarned('bedroom'), true);
});

test('isOwnRoom reads the scenario door entries before the doorway is built', () => {
    window.gameScenario = { rooms: { hall: { doors: [{ connectedRoom: 'bedroom', gate: OWN }] }, bedroom: { locked: true } } };
    const gates = new DoorGates();
    assert.equal(gates.isOwnRoom('bedroom'), true);
    assert.equal(gates.isEarned('bedroom'), false);
    assert.equal(gates.isOwnRoom('hall'), false);
    assert.equal(gates.isEarned('hall'), true, 'a room that is not an own room is never held back by this rule');
    window.gameScenario = { rooms: { hall: { doors: [{ connectedRoom: 'bedroom', gate: { ...OWN, enabled: false } }] } } };
    assert.equal(gates.isOwnRoom('bedroom'), false);
});

test('without ownRoom: the open gate lets the player tailgate as before', () => {
    const { gates, g } = setup({ gate: { openFor: ['ana'], openRadius: 48, holdMs: 2500 } });
    gates.open(g, 1000, 'door_gate_opened');
    assert.equal(gates.openToPlayer(g, 1001), true);
    assert.equal(gates.isOwnRoom('bedroom'), false);
    assert.equal(gates.markEarned('bedroom'), false);
});

test('ownRoom with playerMayPassIf keeps the global rule', () => {
    const { gates, g } = setup({ gate: { ...OWN, playerMayPassIf: 'family' } });
    gates.open(g, 1000, 'door_gate_opened');
    assert.equal(gates.openToPlayer(g, 1001), false);
    window.gameState.globalVariables.family = true;
    assert.equal(gates.openToPlayer(g, 1001), true);
});

// BRIEF_FIX4 C: the guest steps only once the leaf has swung, and the door shuts at once behind her
test('openSettledAt: now + the open animation (frames / frameRate); 0 while shut', () => {
    const { gates, g, a } = setup();
    assert.equal(gates.openSettledAt(g), 0);
    a.anims = { currentAnim: { frames: [1, 2, 3, 4, 5], frameRate: 8 } };
    gates.open(g, 1000, 'door_gate_opened');
    assert.equal(gates.openSettledAt(g), 1000 + 625);
    gates.close(g, 2000);
    assert.equal(gates.openSettledAt(g), 0);
});

test('shutBehind: shuts at once, and the guest standing by does not reopen it until she has left', () => {
    const { gates, g } = setup();
    const ana = window.npcManager.npcs.get('ana')._sprite;
    window.player = { x: 400, y: 400 };
    ana.x = 100; ana.y = 140;   // in the radius, out of the doorway
    gates.open(g, 1000, 'door_gate_opened');
    assert.equal(gates.npcInDoorway(g), false);
    assert.equal(gates.shutBehind(g, 'ana', 1100), true);
    assert.equal(g.open, false);
    gates.update(1200);
    assert.equal(g.open, false, 'not reopened for the guest who has just stepped out');
    ana.x = 400; ana.y = 400;   // she walks off
    gates.update(1300);
    assert.equal(g.turnedBack?.has('ana'), false, 'freed once out of the radius');
    ana.x = 100; ana.y = 140;   // her next trip: the gate opens for her as before
    gates.update(1400);
    assert.equal(g.open, true);
});

test('holdOpenUntil: open with nobody near until the hold ends; shutBehind ends it at once', () => {
    const { gates, g } = setup();
    window.player = { x: 400, y: 400 };
    gates.open(g, 1000, 'door_gate_opened');
    gates.holdOpenUntil(g, 5000);
    gates.update(4000);
    assert.equal(g.open, true, 'held past holdMs with nobody in the radius');
    gates.update(5100);
    assert.equal(g.open, false, 'shuts by its own rule once the hold is over');
    gates.open(g, 6000, 'door_gate_opened');
    gates.holdOpenUntil(g, 9000);
    assert.equal(gates.shutBehind(g, 'ana', 6500), true);
    gates.open(g, 7000, 'door_gate_opened');
    gates.update(7000 + 2600);
    assert.equal(g.open, false, 'the earlier hold was cleared by shutBehind');
});

test('shutBehind: never on a guest in the doorway or a player crossing it', () => {
    const { gates, g } = setup();
    const ana = window.npcManager.npcs.get('ana')._sprite;
    gates.open(g, 1000, 'door_gate_opened');
    ana.x = g.cx; ana.y = g.cy;
    assert.equal(gates.shutBehind(g, 'ana', 1100), false);
    assert.equal(g.open, true);
    ana.visible = false;   // hidden (gone offstage): does not count
    window.player = { x: 400, y: 400 };
    assert.equal(gates.shutBehind(g, 'ana', 1100), true);
    assert.equal(gates.shutBehind(g, 'ana', 1200), false, 'already shut');
});

// -------------------------------------------------------------- doors.js

const PRIVATE = /^That's a private room\. You'll need your own way in\./;

test('tap on an unearned own room open for a guest: the remark; once shut, the tap opens the lock', async () => {
    const { gates, g, a, walks, alerts } = setup();
    gates.open(g, Date.now(), 'door_gate_opened');
    await handleDoorInteraction(a);
    assert.equal(walks.length, 0, 'the player does not follow the guest in');
    assert.equal(globalThis.__calls.handleUnlock.length, 0);
    assert.ok(alerts.some(x => PRIVATE.test(x.msg)), JSON.stringify(alerts));
    assert.equal(g.playerEarned, false);
    gates.close(g);
    await new Promise(r => setTimeout(r, 900));   // past the repeat-tap guard
    await handleDoorInteraction(a);
    assert.equal(globalThis.__calls.handleUnlock.length, 1);
    assert.equal(globalThis.__calls.handleUnlock[0][1], 'door');
});

for (const [where, x, y] of [['just outside the door', 100, 140], ['in the doorway as the call comes', 100, 100]]) {
    test(`after an urgent call (${where}) the door shuts and stays shut; a tap gets the lock screen`, async () => {
        const { gates, g, a } = setup();
        const sp = window.npcManager.npcs.get('ana')._sprite;
        let now = Date.now() - 20000;
        sp.x = 100; sp.y = 130;
        gates.update(now);
        assert.equal(g.open, true, 'it opens for her as she nears');
        sp.x = x; sp.y = y;
        gates.shutOut('ana', now);
        sp.y = 140;   // she stands just outside, held there
        for (let i = 0; i < 40; i++) gates.update(now += 250);
        assert.equal(g.open, false);
        await handleDoorInteraction(a);
        assert.equal(globalThis.__calls.handleUnlock.length, 1);
    });
}

test('earned through a second, ungated door: earned at the own gate too, no lock asked again', async () => {
    const { gates, g, a } = setup();
    const second = { ...a, x: a.x + 320, doorProperties: { roomId: 'side', connectedRoom: 'bedroom', direction: 'east', locked: true, open: true } };
    unlockDoor(second, { id: 'bedroom' });
    assert.equal(g.playerEarned, true);
    assert.equal(gates.isEarned('bedroom'), true);
    assert.equal(window.gameScenario.rooms.bedroom.locked, false);
});

for (const lockType of ['key', 'lockpick', 'password', 'pin']) {
    test(`unlockDoor after a ${lockType} success earns the room, loads it and opens the gate for him`, async () => {
        const { gates, g, a, loads, events } = setup({ lockType });
        unlockDoor(a, { id: 'bedroom' });
        assert.equal(g.playerEarned, true);
        assert.equal(a.doorProperties.locked, false);
        await new Promise(r => setTimeout(r, 5));
        assert.deepEqual(loads, ['bedroom']);
        assert.equal(g.open, true);
        assert.ok(g.playerHoldUntil > Date.now());
        assert.ok(events.some(e => e[0] === 'door_gate_player_opened'));
        assert.equal(gates.openToPlayer(g), true);
    });
}

test('a card (clone-as-entry) on an own room earns it', async () => {
    const { g, a } = setup({ lockType: 'rfid' });
    a.doorProperties.requires = 'ana_badge';
    globalThis.__hasCredential = true;
    await handleDoorInteraction(a);
    assert.equal(globalThis.__calls.notify.length, 1);
    assert.equal(g.playerEarned, true);
    assert.equal(g.open, true);
});

test('a refused lock (a pick the door will not take, a wrong code) earns nothing and opens nothing', async () => {
    const { g, a, loads } = setup({ lockType: 'key' });
    await handleDoorInteraction(a);
    // handleUnlock stubbed: the lock refuses, so unlockDoor is never called
    assert.equal(globalThis.__calls.handleUnlock.length, 1);
    assert.equal(g.playerEarned, false);
    assert.equal(g.open, false);
    assert.deepEqual(loads, []);
});

test('NPC or workaround unlockDoor on an own room earns nothing', async () => {
    const { g, a, loads } = setup();
    // Marked open so the fall-through to openDoor returns at once (it waits for a Phaser scene);
    // the own-room check runs before that line
    a.doorProperties.open = true;
    unlockDoor(a, null, { byWorkaround: true });
    unlockDoor(a, null, { byNpc: 'ana' });
    await new Promise(r => setTimeout(r, 5));
    assert.equal(g.playerEarned, false);
    assert.deepEqual(loads, []);
});

test('earned and shut: a click loads the room and opens the gate for him, no lock asked', async () => {
    const { g, a, loads } = setup({ scenarioLocked: false });
    a.doorProperties.locked = false;
    window.loadRoom = async (id) => { loads.push(id); window.rooms[id] = { loaded: true }; };
    // loadRoomBehindDoor sends the 'unlocked' handshake through notifyServerUnlock, then loads
    await handleDoorInteraction(a);
    assert.equal(globalThis.__calls.handleUnlock.length, 0, 'no lock is asked of an earned room');
    assert.deepEqual(globalThis.__calls.notify.map(n => n.method), ['unlocked'], 'the ordinary unlocked handshake');
    assert.deepEqual(loads, ['bedroom']);
    assert.equal(g.open, true);
    assert.ok(g.playerHoldUntil > Date.now());
});

test('earned, room loaded, shut: a click opens the gate for him', async () => {
    const { g, a } = setup({ scenarioLocked: false, roomLoaded: true });
    await handleDoorInteraction(a);
    assert.equal(globalThis.__calls.handleUnlock.length, 0);
    assert.equal(g.open, true);
    assert.ok(g.playerHoldUntil > Date.now());
});

test('earned and open: a click walks him through', async () => {
    const { gates, g, a, walks } = setup({ scenarioLocked: false, roomLoaded: true });
    gates.open(g, Date.now(), 'door_gate_opened');
    await handleDoorInteraction(a);
    assert.equal(walks.length, 1);
});

test('the bump on an own room open for a guest says it is private; deniedText wins', () => {
    let s = setup();
    s.gates.open(s.g, Date.now(), 'door_gate_opened');
    s.g.bodyOff = false;
    assert.equal(handleGateBump(s.a), true);
    assert.ok(s.alerts.some(x => PRIVATE.test(x.msg)), JSON.stringify(s.alerts));
    s = setup({ gate: { ...OWN, deniedText: 'That is Ana\'s room.' } });
    s.gates.open(s.g, Date.now(), 'door_gate_opened');
    s.g.bodyOff = false;
    assert.equal(handleGateBump(s.a), true);
    assert.ok(s.alerts.some(x => /^That is Ana's room\./.test(x.msg)));
});

test('without ownRoom: an open gate still walks the player through, a shut one still refuses', async () => {
    const plain = { openFor: ['ana'], openRadius: 48, holdMs: 2500 };
    let s = setup({ gate: plain });
    s.gates.open(s.g, Date.now(), 'door_gate_opened');
    await handleDoorInteraction(s.a);
    assert.equal(s.walks.length, 1);
    assert.equal(globalThis.__calls.handleUnlock.length, 0);
    s = setup({ gate: plain });
    await handleDoorInteraction(s.a);
    assert.equal(globalThis.__calls.handleUnlock.length, 0);
    assert.ok(s.alerts.some(x => /authorised staff/.test(x.msg)));
});

// -------------------------------------------------------------- npc-game-bridge.js

const { NPCGameBridge } = await import(pathToFileURL(join(js, 'systems/npc-game-bridge.js')).href);

function bridgeSetup(earned) {
    const s = setup({ scenarioLocked: true, roomLoaded: true });
    if (earned) s.gates.markEarned('bedroom');
    window.rooms.bedroom.locked = true;
    window.ApiClient = { unlock: async () => ({ success: true }), clearRoomRefusal() {} };
    window.breakEscapeConfig = { gameId: 1 };
    const bridge = new NPCGameBridge();
    bridge._findAllDoorSpritesForRoom = () => [s.a, s.b];
    return { ...s, bridge };
}

test('bridge: an NPC unlock of an unearned own room flips nothing on the page', async () => {
    const { bridge, a } = bridgeSetup(false);
    const r = await bridge.unlockDoor('bedroom', 'ana');
    assert.equal(r.success, true);
    assert.equal(a.doorProperties.locked, true);
    assert.equal(window.gameScenario.rooms.bedroom.locked, true);
    assert.equal(window.rooms.bedroom.locked, true);
});

test('bridge: an earned own room, or an ordinary room, is flipped as before', async () => {
    const { bridge, a } = bridgeSetup(true);
    await bridge.unlockDoor('bedroom', 'ana');
    assert.equal(a.doorProperties.locked, false);
    assert.equal(window.gameScenario.rooms.bedroom.locked, false);
    assert.equal(window.rooms.bedroom.locked, false);
    const p = bridgeSetup(false);
    window.gameScenario.rooms.hall.doors[0].gate = { openFor: ['ana'] };
    p.gates.groups.forEach(g => { g.cfg = normaliseGate({ openFor: ['ana'] }); });
    await p.bridge.unlockDoor('bedroom', 'ana');
    assert.equal(p.a.doorProperties.locked, false);
    assert.equal(window.gameScenario.rooms.bedroom.locked, false);
});

// -------------------------------------------------------------- calling a guest out, and the knock

test('a called guest comes and goes through the real gate: the room stays shut, locked, unloaded and unsent', async () => {
    const w = setup();
    const guest = { x: 100, y: 140, alpha: 1, visible: true, active: true, body: { enable: true },
        setPosition(x, y) { this.x = x; this.y = y; }, setAlpha(a) { this.alpha = a; }, setVisible(v) { this.visible = v; } };
    let clock = 0, now = Date.now();
    const rooms = new OwnRooms({
        now: () => now, clock: () => clock, sprite: () => guest, player: () => ({ x: 600, y: 600 }),
        isKO: () => false, isHostile: () => false, inChat: () => false, minigameOpen: () => false,
        hiddenByMapping: () => false, storyHeld: () => false, unseat: () => {}, face: () => {},
        placeBody: (sp) => { sp.body.enable = true; }, tween: (sp, props, ms, done) => { Object.assign(sp, props); done(); },
        openSettledAt: () => 0, jobNeed: () => 'rest', needLevels: () => ({ rest: 10 }), urgentAt: () => 40,
        setNeeds: () => {}, emit: () => {}, otherNpcPositions: () => [], cellAt: (x, y) => ({ x, y }), callVisit: () => true
    });
    rooms.enterFor({ roomId: 'bedroom', x: 100, y: 100, direction: 'north' }, 'ana');
    now += 2000;
    rooms.tick();
    assert.equal(rooms.isOffstage('ana'), true);
    assert.equal(rooms.callOut('ana').answered, true);
    clock += 5000;
    rooms.tick();
    assert.equal(rooms.isOffstage('ana'), false);
    assert.equal(w.g.open, false, 'shut behind the guest');
    assert.equal(w.g.playerEarned, false);
    assert.equal(window.gameScenario.rooms.bedroom.locked, true);
    assert.equal(w.a.doorProperties.locked, true);
    assert.deepEqual(w.loads, []);
    assert.deepEqual(window.rooms, {});
    assert.equal(window.roomDataCache.size, 0);
    assert.deepEqual(globalThis.__calls.notify, []);
    await handleDoorInteraction(w.a);
    assert.equal(globalThis.__calls.handleUnlock.length, 1, 'the player still needs the lock');
    assert.deepEqual(w.walks, []);
});

test('tap on a shut own room: Knock is armed only where gate.knock is set', async () => {
    for (const [gate, offered] of [[OWN, false], [{ ...OWN, knock: { event: true, label: 'Rap' } }, true]]) {
        const w = setup({ gate });
        const rooms = new OwnRooms({ emit: () => {} });
        window.npcOwnRooms = rooms;
        await handleDoorInteraction(w.a);
        assert.equal(globalThis.__calls.handleUnlock.length, 1, 'the lock is offered as before');
        assert.equal(rooms.knockToastAction().action?.label, offered ? 'Rap' : undefined);
        delete window.npcOwnRooms;
    }
});

test('the scenario own-room ids are read once, and again for a newly loaded scenario', () => {
    const { gates } = setup();
    let reads = 0;
    const rooms = id => ({ hall: { doors: [{ connectedRoom: id, get gate() { reads++; return { ownRoom: true }; } }] } });
    window.gameScenario = { rooms: rooms('attic') };
    assert.equal(gates.isOwnRoom('attic'), true);
    assert.equal(gates.isOwnRoom('cellar'), false);
    assert.equal(gates.isOwnRoom('cellar'), false);
    const first = reads;
    gates.isOwnRoom('cellar');
    assert.equal(reads, first, 'not scanned again');
    window.gameScenario = { rooms: rooms('cellar') };
    assert.equal(gates.isOwnRoom('cellar'), true);
    assert.equal(gates.isOwnRoom('attic'), false);
});

test('somebody standing in the open door: the tap and the bump say so, by name once learnt', async () => {
    const { OwnRooms } = await import('../../public/break_escape/js/systems/npc-own-rooms.js');
    let name = null;
    const s = setup();
    window.npcOwnRooms = new OwnRooms({ doorGates: () => s.gates, shownName: () => name });
    try {
        const sp = window.npcManager.npcs.get('ana')._sprite;
        sp.x = 100; sp.y = 100;
        s.gates.open(s.g, Date.now(), 'door_gate_opened');
        s.g.bodyOff = false;
        await handleDoorInteraction(s.a);
        assert.ok(s.alerts.some(x => x.msg.startsWith("The door's open, but someone is standing in it.")), JSON.stringify(s.alerts));
        assert.equal(s.walks.length, 0);
        // walking up to talk to them: the bump says nothing
        window.walkingToTalkTo = () => ({ npcId: 'ana' });
        assert.equal(handleGateBump(s.a), false);
        window.walkingToTalkTo = null;
        name = 'Ana';
        assert.equal(handleGateBump(s.a, Date.now() + 60000), true);
        assert.ok(s.alerts.some(x => x.msg.startsWith("The door's open, but Ana is standing in it.")), JSON.stringify(s.alerts));
    } finally { delete window.npcOwnRooms; delete window.walkingToTalkTo; }
});
