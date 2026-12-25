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
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (...a) => globalThis.__ready ? globalThis.__ready(...a) : Promise.resolve({ ready: true });');
globalThis.window = {};
globalThis.Phaser = { Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } };
const D = await import(dataUrl(src));
const { gateSoundVolume } = await import(pathToFileURL(join(js, 'systems/door-gates.js')));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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

test('a refused handshake loads nothing (m3); a granted one loads the room', async () => {
    let loads = 0;
    let w = world({ response: { success: false } });
    window.loadRoom = async (r) => { loads++; window.rooms[r] = { doorSprites: [] }; };
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: false, why: 'server' });
    assert.equal(loads, 0, 'no GET /room after a refusal');
    w = world();
    window.loadRoom = async (r) => { loads++; window.rooms[r] = { doorSprites: [] }; };
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ann'), { ok: true, why: 'opened' });
    assert.equal(loads, 1);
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
        assert.equal(D.doorwayOps.size, 0, 'claim cleared and the idle entry deleted (m4)');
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

// Three guards stop a second open: unlockDoor (before openDoor), finishOpeningDoor (before the
// far-room load) and processRoomDoors (two opens that both passed the first two while the room
// loaded). Each test below fails with only its own guard removed.
test('unlockDoor guard alone: an open door never reaches openDoor', () => {
    const w = world({ loaded: true, locked: true });
    const logs = [];
    const orig = console.log;
    console.log = (...a) => { logs.push(String(a[0])); };
    try {
        window.unlockDoor(w.sprite, null);
        logs.length = 0;
        window.unlockDoor(w.sprite, null);
    } finally { console.log = orig; }
    assert.equal(logs.filter(l => l.startsWith('Opening door')).length, 0, 'openDoor not reached');
    assert.equal(w.destroyed(), 1);
    assert.equal(w.events.filter(e => e[0] === 'door_opened').length, 1);
});

test('finishOpeningDoor guard alone: a door opened while the scene was not ready loads no room', async () => {
    const w = world({ locked: true });   // room unloaded: only past the guard does the open call loadRoom
    let loads = 0;
    window.loadRoom = async (r) => { loads++; window.rooms[r] = { doorSprites: [] }; };
    let active = false;
    window.game = { scene: { isActive: () => active } };
    window.unlockDoor(w.sprite, null);      // passes the unlockDoor guard, waits for the scene
    w.sprite.doorProperties.open = true;    // another open finished meanwhile
    active = true;
    await sleep(120);
    assert.equal(loads, 0, 'no far-room load for an already open door');
    assert.equal(w.destroyed(), 0);
});

test('processRoomDoors guard: two opens racing a room load give one destroy and one door_opened', async () => {
    const w = world({ locked: true });
    let ready;
    globalThis.__ready = () => new Promise((r) => { ready = r; });
    try {
        window.unlockDoor(w.sprite, null);   // room unloaded: waits for the room
        window.unlockDoor(w.sprite, null);   // the room now exists: opens at once
        assert.equal(w.destroyed(), 1);
        ready({ ready: true });              // the first open resumes and must find the door open
        await sleep(30);
    } finally { delete globalThis.__ready; }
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
        const before = Date.now();   // ordering, not an elapsed bound: the stamp is taken during the click
        await window.handleDoorInteraction(w.sprite);
        const e = D.doorwayOps.get('kitchen|office');
        assert.ok(e && e.playerAt >= before && e.playerAt <= Date.now(), `stamped (loaded=${loaded})`);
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

// A claim whose handshake the test settles by hand: the NPC's open sits at notifyServerUnlock.
function gatedClaim(w, then = { success: false }) {
    let settle;
    const gate = new Promise((r) => { settle = r; });
    globalThis.__notify = async (s, type, method) => { notifies.push([type, method]); await gate; return then; };
    return () => settle();
}

test('the click carries on when the NPC claim ends with the door still shut, and only then', async () => {
    const w = clickWorld({ loaded: true });
    const settle = gatedClaim(w);
    let npcDone = false;
    globalThis.__unlock = (...a) => { unlocks.push([npcDone, ...a]); };
    const npc = D.openRoomForNpc(w.sprite, 'ann').then((r) => { npcDone = true; return r; });
    const click = window.handleDoorInteraction(w.sprite);
    await sleep(60);
    assert.equal(unlocks.length, 0, 'the click is waiting on the claim, not unlocking');
    assert.equal(plays.filter(p => p[0] === 'lock').length, 1, 'the click sounded before it waited (M1)');
    settle();
    assert.deepEqual(await npc, { ok: false, why: 'server' });
    await click;
    assert.equal(unlocks.length, 1);
    assert.equal(unlocks[0][0], true, 'handleUnlock ran after the claim settled');
});

test('M1: a claim that never settles holds the click for PLAYER_OPEN_WAIT_MS, not for ever', async () => {
    const w = clickWorld({ loaded: true });
    D.doorwayOps.set('kitchen|office', { playerAt: 0, preLoad: null, npcClaim: new Promise(() => {}) });
    const t0 = Date.now();
    const click = window.handleDoorInteraction(w.sprite);
    await sleep(200);
    assert.equal(unlocks.length, 0, 'waiting');
    await click;
    const waited = Date.now() - t0;
    assert.equal(unlocks.length, 1, 'then carried on to handleUnlock');
    assert.ok(waited >= D.PLAYER_OPEN_WAIT_MS - 100 && waited < D.PLAYER_OPEN_WAIT_MS + 1500, `waited ${waited} ms`);
});

test('M1: a second NPC is not blocked for ever by a claim that never settles', async () => {
    const w = world();
    D.doorwayOps.set('kitchen|office', { playerAt: 0, preLoad: null, npcClaim: new Promise(() => {}) });
    const t0 = Date.now();
    assert.deepEqual(await D.openRoomForNpc(w.sprite, 'ben'), { ok: true, why: 'opened' });
    const waited = Date.now() - t0;
    assert.ok(waited >= D.PLAYER_OPEN_WAIT_MS - 100 && waited < D.PLAYER_OPEN_WAIT_MS + 1500, `waited ${waited} ms`);
    assert.equal(notifies.length, 1);
});

// The walk-in begun by the click must not wait on an open that is not his (door-walk-in.js heading())
test('a click that ends at an NPC claim cancels its walk-in: the NPC opened it, or he walked off', async () => {
    for (const walkOff of [false, true]) {
        const w = clickWorld({ loaded: true });
        const cancelled = [];
        window.doorWalkCancel = (d) => cancelled.push(d);
        const settle = gatedClaim(w, walkOff ? { success: false } : { success: true });
        const npc = D.openRoomForNpc(w.sprite, 'ann');
        const click = window.handleDoorInteraction(w.sprite);
        await sleep(40);
        if (walkOff) window.player.x = 5000;
        else w.sprite.active = false;   // the NPC's open removes the sprite
        settle();
        await npc;
        await click;
        assert.equal(cancelled.length, 1, walkOff ? 'walked off' : 'NPC opened it');
        assert.equal(cancelled[0], w.sprite);
    }
});

test('M1: a click that walked out of range while it waited sends nothing', async () => {
    const w = clickWorld({ loaded: true });
    const settle = gatedClaim(w);
    const npc = D.openRoomForNpc(w.sprite, 'ann');
    const click = window.handleDoorInteraction(w.sprite);
    await sleep(40);
    window.player.x = 5000;
    settle();
    await npc;
    await click;
    assert.equal(unlocks.length, 0);
});

// A claim the test settles by hand, put straight on the doorway entry.
function manualClaim() {
    let settle;
    const claim = new Promise((r) => { settle = r; });
    D.doorwayOps.set('kitchen|office', { playerAt: 0, preLoad: null, npcClaim: claim });
    return settle;
}

test('n1: a second click during the claim wait joins it: one sound, one unlock', async () => {
    const w = clickWorld({ loaded: true });
    const settle = manualClaim();
    const first = window.handleDoorInteraction(w.sprite);
    await sleep(30);
    const second = window.handleDoorInteraction(w.sprite);
    await sleep(30);
    assert.equal(plays.filter(p => p[0] === 'lock').length, 1, 'the joined click made no second sound');
    settle();
    await Promise.all([first, second]);
    assert.equal(unlocks.length, 1, 'one handleUnlock, not two');
    // the flag is released: a later click waits and sounds again
    const settle2 = manualClaim();
    const third = window.handleDoorInteraction(w.sprite);
    await sleep(30);
    assert.equal(plays.filter(p => p[0] === 'lock').length, 2, 'a fresh wait sounds once more');
    settle2();
    await third;
});

test('n2: an entry pruned during the wait is re-fetched and re-stamped fresh', async () => {
    const w = clickWorld({ loaded: true });
    const settle = manualClaim();
    const click = window.handleDoorInteraction(w.sprite);
    await sleep(30);
    D.doorwayOps.delete('kitchen|office');   // pruned while the click waited
    const prunedAt = Date.now();
    settle();
    await click;
    const e = D.doorwayOps.get('kitchen|office');
    assert.ok(e, 'the entry was re-created');
    assert.ok(e.playerAt >= prunedAt, 'and stamped fresh (after the prune)');
});

test('nit: a click that walks out of range during the wait clears its own stamp', async () => {
    const w = clickWorld({ loaded: true });
    const settle = manualClaim();
    const click = window.handleDoorInteraction(w.sprite);
    await sleep(30);
    assert.ok(D.doorwayOps.get('kitchen|office').playerAt > 0, 'stamped while waiting');
    window.player.x = 5000;
    settle();
    await click;
    assert.equal(D.doorwayOps.get('kitchen|office').playerAt, 0, 'stamp cleared');
    assert.equal(unlocks.length, 0);
});

test('m3: a double click then a walk-off clears the stamp (the joined click does not re-stamp)', async () => {
    const w = clickWorld({ loaded: true });
    const settle = manualClaim();
    const first = window.handleDoorInteraction(w.sprite);
    await sleep(30);
    const stamp = D.doorwayOps.get('kitchen|office').playerAt;
    assert.ok(stamp > 0);
    await sleep(15);
    const second = window.handleDoorInteraction(w.sprite);
    await sleep(15);
    assert.equal(D.doorwayOps.get('kitchen|office').playerAt, stamp, 'the joined click left the first click\'s stamp');
    window.player.x = 5000;
    settle();
    await Promise.all([first, second]);
    assert.equal(D.doorwayOps.get('kitchen|office').playerAt, 0, 'stamp cleared after the walk-off');
    assert.equal(unlocks.length, 0);
});

test('m1: a claim that ends with the sprite adopted into a gate sends the click down the gate path', async () => {
    const w = clickWorld();   // room unloaded
    const outcomes = [];
    window.doorGates = {
        isGate: () => !!window.rooms.kitchen, groups: new Map(),
        groupAtPosition: () => (window.rooms.kitchen ? { id: 'g', securedRoom: 'kitchen' } : null),
        clickOutcome: (g) => { outcomes.push(g.id); return 'exit'; }
    };
    const settle = gatedClaim(w, { success: true });
    const npc = D.openRoomForNpc(w.sprite, 'ann');
    const click = window.handleDoorInteraction(w.sprite);
    await sleep(40);
    settle();
    assert.deepEqual(await npc, { ok: false, why: 'gate' });
    await click;
    assert.deepEqual(outcomes, ['g'], 'the gate outcome ran');
    assert.equal(unlocks.length, 0, 'no handleUnlock on a gate');
    assert.equal(w.destroyed(), 0);
});

test('m2: waiters on a failed claim loop back, so only one of them sends a handshake', async () => {
    const w = world();
    let n = 0;
    globalThis.__notify = async (s, type, method) => { notifies.push([type, method]); await sleep(20); return ++n === 1 ? { success: false } : { success: true }; };
    const ann = D.openRoomForNpc(w.sprite, 'ann');
    const ben = D.openRoomForNpc(w.sprite, 'ben');
    const cat = D.openRoomForNpc(w.sprite, 'cat');
    assert.deepEqual(await ann, { ok: false, why: 'server' });
    const rs = [await ben, await cat].map(r => r.why).sort();
    assert.deepEqual(rs, ['already_open', 'opened']);
    assert.equal(notifies.length, 2, 'the failed one plus one retry, not one per waiter');
    assert.equal(w.destroyed(), 1);
    assert.deepEqual(w.events.map(e => e[0]), ['door_opened_by_npc']);
});

test('m2: a waiter re-checks the player stamp after a failed claim', async () => {
    const w = world();
    const settle = gatedClaim(w);
    const ann = D.openRoomForNpc(w.sprite, 'ann');
    const ben = D.openRoomForNpc(w.sprite, 'ben');
    await sleep(10);
    D.doorwayOps.get('kitchen|office').playerAt = Date.now() - 4850;   // the player clicked meanwhile; 150 ms of window left
    settle();
    assert.deepEqual(await ann, { ok: false, why: 'server' });
    assert.deepEqual(await ben, { ok: false, why: 'player_pending' });
    assert.equal(notifies.length, 1, 'ben sent no handshake of his own');
});

test('m4: idle doorway entries are deleted, a live pre-load is not cleared by an older click', async () => {
    const w = world();
    D.doorwayOps.set('a|b', { playerAt: Date.now() - 6000, preLoad: null, npcClaim: null });
    D.doorwayOps.set('c|d', { playerAt: Date.now(), preLoad: null, npcClaim: null });
    await D.openRoomForNpc(w.sprite, 'ann');
    assert.equal(D.doorwayOps.has('a|b'), false, 'stale idle entry pruned');
    assert.equal(D.doorwayOps.has('c|d'), true, 'fresh stamp kept');
    assert.equal(D.doorwayOps.has('kitchen|office'), false, 'the opened doorway is idle');
    const w2 = clickWorld();
    const mine = Promise.resolve();
    globalThis.__notify = async () => { await null; D.doorwayOps.get('kitchen|office').preLoad = mine; return { success: true }; };
    await window.handleDoorInteraction(w2.sprite);
    assert.equal(D.doorwayOps.get('kitchen|office').preLoad, mine, 'a later click\'s pre-load survives');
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
    // m5: a second hold keeps the live one, so an open parked on it can still be released
    const first = window._npcOpenHolds.get('kitchen');
    assert.deepEqual(doors.holdNpcOpen('kitchen'), { ok: true, existing: true, roomId: 'kitchen', point: 'after_handshake' });
    assert.equal(window._npcOpenHolds.get('kitchen'), first);
    let freed = false;
    first.promise.then(() => { freed = true; });
    assert.deepEqual(doors.releaseNpcOpen('kitchen'), { ok: true });
    await sleep(5);
    assert.equal(freed, true, 'the first hold was released');
    assert.deepEqual(doors.releaseNpcOpen('kitchen'), { ok: false });
    delete window._npcOpenHolds;
});
