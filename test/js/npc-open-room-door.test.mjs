// NPCs open a closed room to reach a need source: the door side (doors.js openRoomForNpc).
// Stage 1a: the sound helpers, the refusals, the claim, the open guards and gridSeq.
// Stage 1b: the player's stamp and the click path, the defer, the after_handshake hold.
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
stub('./unlock-system.js', 'export const handleUnlock = (...a) => globalThis.__unlock?.(...a), notifyServerUnlock = (...a) => globalThis.__notify(...a), playerHoldsRfidCredentialFor = () => false;');
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t;');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = () => Promise.resolve({ ready: true });');
globalThis.window = {};
globalThis.Phaser = { Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } };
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

// ---------------------------------------------------------------------------------------------
// Stage 1b: the player's stamp, the click path, the defer and the hold.
// ---------------------------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function twinOf(sprite) {
    const p = sprite.doorProperties;
    return { ...sprite, doorProperties: { ...p, roomId: p.connectedRoom, connectedRoom: p.roomId } };
}
let unlocks;
function clickWorld(opts = {}) {
    const w = world(opts);
    unlocks = [];
    globalThis.__unlock = (...a) => { unlocks.push(a); };
    return w;
}

test('defer on a fresh stamp: player_opened when the door opens, with and without preLoad', async () => {
    for (const withPre of [false, true]) {
        const w = world();
        const e = { playerAt: Date.now(), preLoad: null, npcClaim: null };
        if (withPre) e.preLoad = sleep(150);
        D.doorwayOps.set('kitchen|office', e);
        const p = D.openRoomForNpc(w.sprite, 'ann');
        await sleep(250);
        w.sprite.doorProperties.open = true;
        assert.deepEqual(await p, { ok: true, why: 'player_opened' });
        assert.equal(notifies.length, 0, 'no handshake while deferring');
    }
});

test('defer on a fresh stamp: player_pending after the window, nothing opened', async () => {
    const w = world();
    // stamped 4.85 s ago: the 5 s window ends in about 150 ms
    D.doorwayOps.set('kitchen|office', { playerAt: Date.now() - 4850, preLoad: null, npcClaim: null });
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'player_pending' });
    assert.equal(notifies.length, 0);
    assert.equal(w.destroyed(), 0);
});

test('a stale stamp (over 5 s) does not defer', async () => {
    const w = world();
    D.doorwayOps.set('kitchen|office', { playerAt: Date.now() - 5100, preLoad: null, npcClaim: null });
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: true, why: 'opened' });
});

test('a stamp written by a click on the twin defers the NPC on its own sprite', async () => {
    const w = clickWorld();
    const twin = twinOf(w.sprite);
    await window.handleDoorInteraction(twin);
    assert.ok(D.doorwayOps.get('kitchen|office').playerAt > 0);
    const p = D.openRoomForNpc(w.sprite, 'ann');
    await sleep(150);
    w.sprite.active = false;
    assert.deepEqual(await p, { ok: true, why: 'player_opened' });
    assert.equal(notifies.length, 0);
});

test('the click path stamps for an unlocked door, loaded room and unloaded room', async () => {
    for (const loaded of [true, false]) {
        const w = clickWorld({ loaded });
        await window.handleDoorInteraction(w.sprite);
        const e = D.doorwayOps.get('kitchen|office');
        assert.ok(e && Date.now() - e.playerAt < 1000, `stamped (loaded=${loaded})`);
        assert.equal(e.preLoad, null, 'preLoad cleared after the click');
        assert.equal(unlocks.length, 1);
        assert.equal(notifies.length, loaded ? 0 : 1, 'unloaded: the pre-load sent the one handshake');
    }
});

test('the pre-load is visible as preLoad while it runs', async () => {
    const w = clickWorld();
    let seen = null;
    globalThis.__notify = async () => { await null; seen = D.doorwayOps.get('kitchen|office').preLoad; return { success: true }; };
    await window.handleDoorInteraction(w.sprite);
    assert.ok(seen && typeof seen.then === 'function');
});

test('the click path does not stamp a locked door or a gate', async () => {
    let w = clickWorld({ locked: true });
    await window.handleDoorInteraction(w.sprite);
    assert.equal(D.doorwayOps.size, 0);
    w = clickWorld({ gate: true });
    window.doorGates = { isGate: () => true, groups: new Map(), groupAtPosition: () => ({ id: 'g' }), clickOutcome: () => 'exit' };
    await window.handleDoorInteraction(w.sprite);
    assert.equal(D.doorwayOps.size, 0);
});

test('the click awaits an NPC claim (made via the twin) and sends no second handshake when it opened', async () => {
    const w = clickWorld({ loaded: true });
    const twin = twinOf(w.sprite);
    // the NPC's open also removes this sprite (the matching-door removal)
    const orig = globalThis.__notify;
    globalThis.__notify = async (...a) => { const r = await orig(...a); w.sprite.active = false; return r; };
    const npc = D.openRoomForNpc(twin, 'ann');
    const click = window.handleDoorInteraction(w.sprite);
    assert.deepEqual(await npc, { ok: true, why: 'opened' });
    await click;
    assert.equal(notifies.length, 1, 'only the NPC handshake');
    assert.equal(unlocks.length, 0, 'the click did not run its own unlock');
});

test('the click carries on when the NPC claim ends with the door still shut', async () => {
    const w = clickWorld({ loaded: true, response: { success: false } });
    const npc = D.openRoomForNpc(w.sprite, 'ann');
    const click = window.handleDoorInteraction(w.sprite);
    assert.deepEqual(await npc, { ok: false, why: 'server' });
    await click;
    assert.equal(unlocks.length, 1);
});

test('no claim, no extra tick: the click reaches handleUnlock synchronously after its checks', async () => {
    const w = clickWorld({ loaded: true });
    const p = window.handleDoorInteraction(w.sprite);
    assert.equal(unlocks.length, 1, 'handleUnlock ran before the first await resolved');
    await p;
});

test('the hold: handshake and load happen, the open waits; release opens', async () => {
    for (const loaded of [false, true]) {
        const w = world({ loaded });
        let release;
        const promise = new Promise((r) => { release = r; });
        const hold = { promise, release, waiting: false };
        window._npcOpenHolds = new Map([['kitchen', hold]]);
        const p = D.openRoomForNpc(w.sprite, 'ann');
        await sleep(50);
        assert.equal(hold.waiting, true);
        assert.equal(notifies.length, 1);
        assert.ok(window.rooms.kitchen);
        assert.equal(w.destroyed(), 0, 'door still shut at the hold');
        assert.equal(w.events.length, 0);
        release();
        assert.deepEqual(await p, { ok: true, why: 'opened' });
        assert.equal(w.destroyed(), 1);
        delete window._npcOpenHolds;
    }
});

test('the bridge doors namespace writes and releases window._npcOpenHolds', async () => {
    const s = readFileSync(join(js, 'systems/test-bridge/index.js'), 'utf8');
    const m = s.match(/doors: \{[\s\S]*?\n    \},\n/);
    assert.ok(m, 'doors namespace present');
    const doors = new Function('window', `return ({ ${m[0].replace(/,\s*$/, '')} }).doors;`)(window);
    delete window._npcOpenHolds;
    assert.deepEqual(doors.heldAt('kitchen'), { held: false, waiting: false });
    assert.deepEqual(doors.holdNpcOpen('kitchen'), { ok: true, roomId: 'kitchen', point: 'after_handshake' });
    assert.deepEqual(doors.heldAt('kitchen'), { held: true, waiting: false });
    window._npcOpenHolds.get('kitchen').waiting = true;
    assert.deepEqual(doors.heldAt('kitchen'), { held: true, waiting: true });
    assert.deepEqual(doors.releaseNpcOpen('kitchen'), { ok: true });
    assert.deepEqual(doors.releaseNpcOpen('kitchen'), { ok: false });
    delete window._npcOpenHolds;
});
