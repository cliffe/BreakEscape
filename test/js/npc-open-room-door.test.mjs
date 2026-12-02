// NPCs open a closed room to reach a need source: the door side (doors.js openRoomForNpc).
// Stage 1a half: the sound helpers, the refusals, the claim, the open guards and gridSeq.
// Run with: node test/js/npc-open-room-door.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 160, GRID_UNIT_HEIGHT_PX = 128, DOOR_INTERACTION_RANGE = 64;');
// notifyServerUnlock is replaced per test through globalThis.__notify
stub('./unlock-system.js', 'export const handleUnlock = () => {}, notifyServerUnlock = (...a) => globalThis.__notify(...a), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t;');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = () => Promise.resolve({ ready: true });');
globalThis.window = {};
const D = await import(dataUrl(src));
const { gateSoundVolume } = await import(pathToFileURL(join(js, 'systems/door-gates.js')));

let notifies;
let plays;
function world({ locked = false, loaded = false, secondStep = false, gate = false, response = { success: true }, extra = {} } = {}) {
    notifies = [];
    plays = [];
    const events = [];
    D.doorwayOps.clear();
    globalThis.__notify = async (s, type, method) => { notifies.push([type, method]); return typeof response === 'function' ? response() : response; };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.game = { scene: { isActive: () => true } };
    window.rooms = { office: { doorSprites: [] } };
    if (loaded) window.rooms.kitchen = { doorSprites: [] };
    window.roomPositions = {};
    window.gameScenario = { rooms: { kitchen: secondStep ? { secondStep: true } : {} } };
    window.pathfindingManager = null;
    window.doorGates = gate ? { isGate: () => true } : null;
    window.playUISound = (type, o) => plays.push([type, o]);
    window.currentPlayerRoom = 'office';
    window.player = { x: 100, y: 100 };
    window.loadRoom = async (r) => { window.rooms[r] = { doorSprites: [] }; };
    let destroyed = 0;
    const sprite = {
        x: 100, y: 100, body: { enable: true },
        setActive(v) { this.active = v; }, destroy() { destroyed++; },
        doorProperties: { roomId: 'office', connectedRoom: 'kitchen', direction: 'north', worldX: 100, worldY: 100, locked },
        ...extra
    };
    return { sprite, events, destroyed: () => destroyed };
}

test('npcDoorSoundVolume follows the gate falloff at 0, 96, 240, 384 and 500 px', () => {
    for (const d of [0, 96, 240, 384, 500]) {
        assert.equal(D.npcDoorSoundVolume({ distancePx: d, inDoorwayRoom: true }), gateSoundVolume(d), `d=${d}`);
    }
    assert.equal(D.NPC_DOOR_SOUND_NEAR_PX, 96);
    assert.equal(D.NPC_DOOR_SOUND_FAR_PX, 384);
});

test('npcDoorSoundVolume: not in a doorway room is silent; on screen has a floor; the larger wins', () => {
    assert.equal(D.npcDoorSoundVolume({ distancePx: 10, inDoorwayRoom: false, onScreen: false }), 0);
    assert.equal(D.npcDoorSoundVolume({ distancePx: 500, inDoorwayRoom: true, onScreen: true }), D.NPC_DOOR_ONSCREEN_MIN);
    assert.equal(D.npcDoorSoundVolume({ distancePx: 0, inDoorwayRoom: true, onScreen: true }), D.NPC_DOOR_SOUND_VOLUME);
    assert.equal(D.npcDoorSoundVolume({ distancePx: 10, inDoorwayRoom: false, onScreen: true }), D.NPC_DOOR_ONSCREEN_MIN);
});

test('npcDoorSoundIndex is 0-3, stable, and pinned on three pairs', () => {
    const pairs = [['ann', 'kitchen'], ['ben', 'kitchen'], ['len', 'staff_room']];
    for (const [n, r] of pairs) {
        const i = D.npcDoorSoundIndex(n, r);
        assert.ok(i >= 0 && i <= 3);
        assert.equal(D.npcDoorSoundIndex(n, r), i);
    }
    // pinned 32-bit FNV-1a values (independently computed)
    assert.deepEqual(pairs.map(([n, r]) => D.npcDoorSoundIndex(n, r)), [0, 2, 0]);
});
test('doorwayKey is the same for both twins', () => {
    assert.equal(D.doorwayKey({ roomId: 'office', connectedRoom: 'kitchen' }), D.doorwayKey({ roomId: 'kitchen', connectedRoom: 'office' }));
});

test('refusals: locked, step and gate send no handshake', async () => {
    let w = world({ locked: true });
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'locked' });
    assert.equal(notifies.length, 0);
    w = world({ secondStep: true });
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'step' });
    assert.equal(notifies.length, 0);
    w = world({ extra: {} }); w.sprite.doorProperties.secondStep = true;
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'step' });
    w = world({ gate: true });
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'gate' });
    assert.equal(notifies.length, 0);
    w = world(); w.sprite.doorProperties.gate = { openFor: [] };
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'gate' });
    assert.equal(notifies.length, 0);
});

test('gate after the load: the far room adopts the sprite, the door stays shut', async () => {
    const w = world();
    window.doorGates = { isGate: () => !!window.rooms.kitchen };
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'gate' });
    assert.equal(notifies.length, 1);
    assert.equal(w.destroyed(), 0);
    assert.notEqual(w.sprite.doorProperties.open, true);
});

test('already_open: open flag, or an inactive sprite', async () => {
    let w = world(); w.sprite.doorProperties.open = true;
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: true, why: 'already_open' });
    w = world({ extra: { active: false } });
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: true, why: 'already_open' });
    assert.equal(notifies.length, 0);
});

test('server and load failures leave the door shut', async () => {
    let w = world({ response: { success: false } });
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'server' });
    w = world();
    window.loadRoom = async () => {};
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'load' });
    assert.equal(w.destroyed(), 0);
});

test('opened: handshake, one open, door_opened_by_npc not door_opened, sound through door_release', async () => {
    for (const loaded of [false, true]) {
        const w = world({ loaded });
        const r = await D.openRoomForNpc(w.sprite, 'ann');
        assert.deepEqual(r, { ok: true, why: 'opened' });
        assert.equal(notifies.length, 1, 'handshake sent even for a loaded room');
        assert.equal(w.destroyed(), 1);
        assert.equal(w.sprite.doorProperties.open, true);
        assert.deepEqual(w.events.map(e => e[0]), ['door_opened_by_npc']);
        assert.equal(w.events[0][1].npcId, 'ann');
        assert.equal(plays.length, 1);
        assert.equal(plays[0][0], 'door_release');
        assert.match(plays[0][1].key, /^lock_interact_[1-4]$/);
        assert.equal(plays[0][1].key, `lock_interact_${D.npcDoorSoundIndex('ann', 'kitchen') + 1}`);
        assert.ok(plays[0][1].volume > 0);
        assert.equal(D.doorwayOps.get('kitchen|office').npcClaim, null, 'claim cleared');
    }
});

test('no sound when the player is elsewhere and the door is off screen', async () => {
    const w = world();
    window.currentPlayerRoom = 'lounge';
    await D.openRoomForNpc(w.sprite, 'ann');
    assert.equal(plays.length, 0);
});

test('a second NPC awaits the first claim and answers already_open', async () => {
    const w = world();
    const first = D.openRoomForNpc(w.sprite, 'ann');
    const second = D.openRoomForNpc(w.sprite, 'ben');
    assert.deepEqual(await first, { ok: true, why: 'opened' });
    assert.deepEqual(await second, { ok: true, why: 'already_open' });
    assert.equal(notifies.length, 1);
    assert.equal(w.destroyed(), 1);
    assert.deepEqual(w.events.map(e => e[0]), ['door_opened_by_npc']);
});

test('openDoor/unlockDoor guards: a second unlock on an open door builds nothing and emits nothing', () => {
    const w = world({ loaded: true, locked: true });
    window.unlockDoor(w.sprite, null);
    window.unlockDoor(w.sprite, null);
    assert.equal(w.destroyed(), 1);
    assert.equal(w.events.filter(e => e[0] === 'door_opened').length, 1);
});

test('a fake sprite with no active field still opens', () => {
    const w = world({ loaded: true, locked: true });
    assert.equal('active' in w.sprite, false);
    window.unlockDoor(w.sprite, null);
    assert.equal(w.events.filter(e => e[0] === 'door_opened').length, 1);
});

test('rebuildWorldGrid bumps gridSeq only after a successful build (source pin)', () => {
    const s = readFileSync(join(js, 'systems/npc-pathfinding.js'), 'utf8');
    assert.match(s, /this\.gridSeq\s*=\s*0/);
    assert.match(s, /if \(!built\) return;[\s\S]*this\.worldPathfinder = pf;\s*\n\s*this\.gridSeq\+\+;/);
    assert.equal((s.match(/gridSeq\+\+/g) || []).length, 1);
});

test('doors.js gained no import (6.4)', () => {
    const s = readFileSync(join(js, 'systems/doors.js'), 'utf8');
    assert.equal((s.match(/^import /gm) || []).length, 5);
});
