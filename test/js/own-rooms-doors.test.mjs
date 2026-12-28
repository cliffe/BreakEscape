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
globalThis.Phaser = { Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } } };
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
    window.gameScenario.rooms.hall.doors[0].gate = { ...OWN, enabled: false };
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

// -------------------------------------------------------------- doors.js

test('click on an unearned own room, guest passing: no walk-through, it goes to the lock (handleUnlock)', async () => {
    const { gates, g, a, walks, alerts } = setup();
    gates.open(g, Date.now(), 'door_gate_opened');
    await handleDoorInteraction(a);
    assert.equal(walks.length, 0, 'the player does not follow the guest in');
    assert.equal(globalThis.__calls.handleUnlock.length, 1);
    assert.equal(globalThis.__calls.handleUnlock[0][1], 'door');
    assert.equal(alerts.filter(x => x.type === 'error').length, 0, 'no staff-only refusal: the lock answers');
    assert.equal(g.playerEarned, false);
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

test('the bump on an own room open for a guest says "Locked."; deniedText wins', () => {
    let s = setup();
    s.gates.open(s.g, Date.now(), 'door_gate_opened');
    s.g.bodyOff = false;
    assert.equal(handleGateBump(s.a), true);
    assert.ok(s.alerts.some(x => /^Locked\./.test(x.msg)), JSON.stringify(s.alerts));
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
