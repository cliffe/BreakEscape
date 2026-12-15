// NPC walk-in/out state machine (docs/agents/NPC_WALK_IN_OUT_PLAN.md sections 2-7), on stub
// behaviours with an injected environment: records at the trigger, persistOnly on a walk-out,
// npc_arrived for a walk-in and npc_left (never npc_arrived) for a walk-out, the early end out
// of view, no-ops, a walk-in cancelling a walk-out, the fallbacks and their `how`, the return
// home after a walk-out, and the timeout.
import test from 'node:test';
import assert from 'node:assert/strict';

import { world, flush } from './helpers/npc-walk-world.mjs';
import { setNpcDoorPassHook } from '../../public/break_escape/js/systems/npc-walk.js';

const names = (w, prefix) => w.emits.filter(e => e.name.startsWith(prefix));

test('walk-in through a door: records visible at once (persistOnly), spawns out of view in the far room, walks to position', async () => {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    assert.equal(p.immediate, undefined, 'not settled at the call');
    assert.equal(w.visibility.get('guard'), true, 'recorded at the trigger');
    assert.equal(w.npcs.get('guard').isVisible, false, 'persistOnly: the entry is untouched until the spawn');
    assert.equal(w.syncs, 1);
    await flush();
    assert.equal(b.sprite.visible, true);
    assert.ok(b.sprite.body.center.x >= 348, 'spawned beyond the view margin, in the dock');
    assert.equal(b.roomId, 'dock');
    const mv = b.moves.at(-1);
    assert.deepEqual([mv.x, mv.y], [160, 160], 'walks to the scenario position');
    assert.equal(mv.opts.owner, 'walk');
    assert.deepEqual(mv.opts.arrivalData, { walk: 'in', how: 'walked' });
    assert.equal(w.manager.walks.get('guard').farRoom, 'dock');
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'walked');
    assert.equal(w.manager.walks.has('guard'), false);
    const arr = names(w, 'npc_arrived:guard');
    assert.equal(arr.length, 1);
    assert.equal(arr[0].data.how, 'walked');
});

test('walk-in with no from: picks a usable door, skips the one the player stands in', async () => {
    const w = world();
    const b = w.addNpc('guard');
    w.player = { x: 318, y: 160 };   // in the only doorway
    const p = w.manager.walkNPCIn('guard');
    await flush();
    // No door left: fade in at `to`
    assert.equal(b.moves.length, 0, 'already at position');
    assert.equal(await p, 'faded');
    assert.deepEqual(w.fades, [1]);
});

test('walk-in loads an unlocked far room that is not loaded', async () => {
    const w = world({ dockLoaded: false });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    assert.deepEqual(w.loads, ['dock']);
    assert.equal(b.roomId, 'dock');
    b.arrive();
    assert.equal(await p, 'walked');
});

test('walk-in with a closed door: the load-only handshake leaves it shut, then the walker opens it', async () => {
    const w = world({ dockLoaded: false, closed: true });
    w.refuseUntilOpened = true;
    w.openRoomForNpc = async (s, id, o) => { if (!o?.loadOnly) w.opened.push(id); w.roomOpened = true; w.atHandshake = { opened: [...w.opened], open: w.doorSprite.doorProperties.open }; return { ok: true, why: o?.loadOnly ? 'loaded' : 'opened' }; };
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    assert.equal(w.roomOpened, true, 'the handshake ran');
    assert.deepEqual(w.atHandshake, { opened: [], open: false }, 'door shut at the handshake');
    assert.deepEqual(w.opened, ['guard'], 'the walker opened the door after the handshake');
    assert.equal(w.doorSprite.doorProperties.open, true);
    b.arrive();
    assert.equal(await p, 'walked');
});

test('walk-in: a far-side gate the handshake reports still ends in a walked spawn, door shut', async () => {
    const w = world({ dockLoaded: false });
    w.openRoomForNpc = async () => { w.roomOpened = true; return { ok: false, why: 'gate' }; };
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    assert.equal(b.roomId, 'dock', 'spawned in the far room');
    assert.deepEqual(w.opened, [], 'no door opened');
    b.arrive();
    assert.equal(await p, 'walked');
});

test('walk-in from an unlocked far room the server has not opened yet: the NPC opens it first (handshake), so GET /room is not refused', async () => {
    const w = world({ dockLoaded: false });
    w.refuseUntilOpened = true;   // the server answers 403 to a GET until the lockless door's handshake has run
    w.openRoomForNpc = async (s, id, o) => { w.roomOpened = true; w.openOpts = o; return { ok: true, why: 'loaded' }; };
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    assert.equal(w.roomOpened, true, 'the handshake ran');
    assert.deepEqual(w.openOpts, { loadOnly: true }, 'load only: the door is opened by the walker, not at planning time');
    assert.deepEqual(w.loads, ['dock'], 'the room was asked for once, after the handshake');
    assert.equal(b.roomId, 'dock', 'the NPC spawned in the far room');
    b.arrive();
    assert.equal(await p, 'walked');
});

test('walk-in: the server refusing the handshake falls back to the doorway fade, with no crash', async () => {
    const w = world({ dockLoaded: false });
    w.refuseUntilOpened = true;
    w.openRoomForNpc = async () => ({ ok: false, why: 'server' });   // never sets roomOpened: GET stays refused
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 40; i++) await flush();
    assert.deepEqual(w.loads, ['dock'], 'one load request, which the stub refuses');
    assert.equal(b.moves.at(-1).opts.arrivalData.how, 'faded');
    b.arrive();
    assert.equal(await p, 'faded');
});

test('walk-in: a throwing handshake does not crash the walk', async () => {
    const w = world({ dockLoaded: false });
    w.dockLoadsOnRequest = false;
    w.openRoomForNpc = async () => { throw new Error('boom'); };
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 40; i++) await flush();
    b.arrive();
    assert.equal(await p, 'faded');
});

test('walk-in: a locked door never runs the handshake', async () => {
    const w = world({ locked: true, dockLoaded: false });
    let called = 0;
    w.openRoomForNpc = async () => { called++; return { ok: true }; };
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 10; i++) await flush();
    assert.equal(called, 0);
    b.arrive();
    assert.equal(await p, 'faded');
});

test('walk-in: a door passed only by the door-pass hook never runs the handshake', async () => {
    setNpcDoorPassHook(() => true);
    try {
        const w = world({ locked: true, dockLoaded: false });
        let called = 0;
        w.openRoomForNpc = async () => { called++; return { ok: true }; };
        const b = w.addNpc('guard');
        const p = w.manager.walkNPCIn('guard', { from: 'dock' });
        for (let i = 0; i < 10; i++) await flush();
        assert.equal(called, 0);
        b.arrive();
        await p;
    } finally { setNpcDoorPassHook(null); }
});

test('walk-in with no from: an unloaded unlocked neighbour is not opened (no side room granted)', async () => {
    const w = world({ dockLoaded: false });
    let called = 0;
    w.openRoomForNpc = async () => { called++; return { ok: true }; };
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', {});
    for (let i = 0; i < 10; i++) await flush();
    assert.equal(called, 0);
    b.arrive();
    await p;
});

test('walk-in cancelled during a slow handshake: no spawn, no door opened by the walker', async () => {
    const w = world({ dockLoaded: false, closed: true });
    let release;
    // like the real function: without loadOnly it swings the door open
    w.openRoomForNpc = (s, id, o) => new Promise(r => { release = () => { if (!o?.loadOnly) w.opened.push(id); r({ ok: true, why: o?.loadOnly ? 'loaded' : 'opened' }); }; });
    const b = w.addNpc('guard');
    const inn = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    const out = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    assert.equal(await inn, 'cancelled');
    release();
    await flush(); await flush();
    assert.deepEqual(w.opened, [], 'the door was never opened');
    assert.equal(b.roomId === 'dock', false, 'never spawned in the far room');
    assert.equal(w.manager.walks.has('guard'), false, 'no walk left running');
    void out;
});

test('walk-in from a far room that is already loaded does not run the handshake', async () => {
    const w = world();
    let called = 0;
    w.openRoomForNpc = async () => { called++; return { ok: true }; };
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    assert.equal(called, 0);
    b.arrive();
    await p;
});

test('walk-in through a locked door: doorway fade', async () => {
    const w = world({ locked: true });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.deepEqual(w.fades, [1], 'fades in');
    assert.equal(b.sprite.body.center.x, 320, 'at the doorway mouth');
    assert.equal(b.moves.at(-1).opts.arrivalData.how, 'faded');
    b.arrive();
    assert.equal(await p, 'faded');
});

test('walk-in when the far room never loads: doorway fade after the 3 s wait', async () => {
    const w = world({ dockLoaded: false });
    w.dockLoadsOnRequest = false;
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 40; i++) await flush();
    assert.equal(b.sprite.body.center.x, 320);
    b.arrive();
    assert.equal(await p, 'faded');
});

test('walk-in on an NPC whose room is not loaded: instant, npc_arrived how instant', async () => {
    const w = world();
    w.npcs.set('ghost', { id: 'ghost', roomId: 'attic', isVisible: false });
    const shown = [];
    w.manager.setNPCVisible = (id, v) => shown.push([id, v]);
    const p = w.manager.walkNPCIn('ghost', {});
    assert.equal(p.immediate, true);
    assert.equal(await p, 'instant');
    assert.deepEqual(shown, [['ghost', true]]);
    assert.equal(names(w, 'npc_arrived:ghost')[0].data.how, 'instant');
});

test('walk-in on an NPC already visible: no-op, no event', async () => {
    const w = world();
    w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCIn('guard', {});
    assert.equal(p.immediate, true);
    assert.equal(await p, 'already');
    assert.equal(w.emits.length, 0);
});

test('walk-in on an NPC already visible with arriveIfPresent: npc_arrived (how already) so a reload mid-walk still starts the chain', async () => {
    const w = world();
    w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCIn('guard', { arriveIfPresent: true });
    assert.equal(p.immediate, true);
    assert.equal(await p, 'already');
    const arr = names(w, 'npc_arrived:guard');
    assert.equal(arr.length, 1);
    assert.equal(arr[0].data.how, 'already');
    assert.equal(arr[0].data.walk, 'in');
});

test('arriveIfPresent on a hidden NPC walks in as usual (one arrival, from the walk)', async () => {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock', arriveIfPresent: true });
    await flush();
    assert.equal(names(w, 'npc_arrived:guard').length, 0, 'nothing before the walk ends');
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'walked');
    const arr = names(w, 'npc_arrived:guard');
    assert.equal(arr.length, 1);
    assert.equal(arr[0].data.how, 'walked');
});

test('walk-in "offscreen": the nearest out-of-view floor of the own room', async () => {
    const w = world({ view: { x: 0, y: 0, width: 100, height: 320 } });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'offscreen' });
    await flush();
    assert.equal(b.roomId, 'hall');
    assert.ok(b.sprite.body.center.x > 132);
    b.arrive();
    assert.equal(await p, 'walked');
});

test('walk-in from an explicit tile in view: fades in over the walk', async () => {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: { x: 1, y: 1 } });
    await flush();
    assert.deepEqual(w.fades, [1]);
    b.arrive();
    assert.equal(await p, 'faded');
});

test('walk-out: persistOnly record, walks through the door, ends early out of view in the far room', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    assert.equal(w.visibility.get('guard'), false, 'saved hidden at the trigger');
    assert.equal(w.npcs.get('guard').isVisible, true, 'entry still visible while walking');
    assert.equal(w.manager.isWalkingOut('guard'), true);
    await flush();
    const mv = b.moves.at(-1);
    assert.equal(mv.opts.silentArrival, true);
    assert.ok(mv.x >= 348);
    // Still in the hall: the tick does nothing
    w.manager._walkTick(0, {});
    assert.equal(w.manager.walks.has('guard'), true);
    // Through the door and off camera
    b.sprite.body.reset(360, 160 - 16);
    b.roomId = 'dock';
    w.manager._walkTick(0, {});
    assert.equal(await p, 'walked');
    assert.equal(b.sprite.visible, false);
    assert.equal(b.sprite.body.enable, false);
    assert.deepEqual(b.sprite.body.center, { x: 160, y: 160 }, 'moved back to its scenario position');
    assert.equal(b.roomId, 'hall');
    assert.equal(w.npcs.get('guard').roomId, 'hall');
    assert.equal(w.npcs.get('guard').isVisible, false);
    assert.equal(names(w, 'npc_arrived:').length, 0, 'a walk-out never fires npc_arrived');
    const left = names(w, 'npc_left:guard');
    assert.equal(left.length, 1);
    assert.deepEqual(left[0].data, { npcId: 'guard', to: 'dock', how: 'walked' });
    assert.equal(w.manager.isWalkingOut('guard'), false);
});

test('walk-out arriving at its exit in view fades there', async () => {
    const w = world({ view: { x: 0, y: 0, width: 700, height: 320 } });
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const mv = b.moves.at(-1);
    assert.equal(mv.x, 320, 'the far room is all in view: walk to the doorway');
    b.arrive({ x: 320, y: 160 });
    assert.equal(await p, 'faded');
    assert.deepEqual(w.fades, [0]);
    assert.equal(names(w, 'npc_left:guard').length, 1);
});

test('walk-out on a hidden NPC: no-op', async () => {
    const w = world();
    w.addNpc('guard', { visible: false });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    assert.equal(p.immediate, true);
    assert.equal(await p, 'noop');
    assert.equal(w.emits.length, 0);
});

test('walk-out of a conscious hostile: fades out in place', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    w.setHostile({ isNPCHostile: () => true, isNPCKO: () => false });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    assert.equal(await p, 'faded');
    assert.equal(b.moves.length, 0);
    assert.deepEqual(w.fades, [0]);
});

test('a repeat walk-out during a walk-out returns the same walk', async () => {
    const w = world();
    w.addNpc('guard', { visible: true });
    const p1 = w.manager.walkNPCOut('guard', { to: 'dock' });
    const p2 = w.manager.walkNPCOut('guard', { to: 'dock' });
    assert.equal(p1, p2);
});

test('a walk-in during a walk-out cancels it and walks back to position', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const out = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const inn = w.manager.walkNPCIn('guard', {});
    assert.equal(await out, 'cancelled');
    assert.equal(w.visibility.get('guard'), true);
    const mv = b.moves.at(-1);
    assert.deepEqual([mv.x, mv.y], [160, 160]);
    b.arrive();
    assert.equal(await inn, 'walked');
    assert.equal(names(w, 'npc_left:').length, 0);
});

test('walk-in timeout: placed at the position instantly when it is out of view', async () => {
    const w = world({ view: { x: 400, y: 0, width: 200, height: 320 } });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock', timeoutMs: 5000 });
    await flush();
    w.advance(6000);
    w.manager._walkTick(0, {});
    assert.equal(await p, 'instant');
    assert.ok(b.cancels >= 1);
    assert.deepEqual(b.sprite.body.center, { x: 160, y: 160 });
    assert.equal(names(w, 'npc_arrived:guard')[0].data.how, 'instant');
});

test('walk-out timeout: fades out where it stands', async () => {
    const w = world();
    w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock', timeoutMs: 5000 });
    await flush();
    w.advance(6000);
    w.manager._walkTick(0, {});
    assert.equal(await p, 'faded');
    assert.equal(names(w, 'npc_left:guard')[0].data.how, 'faded');
});

test('a walker near a closed unlocked door opens it', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    b.sprite.body.reset(300, 160 - 16);
    w.manager._walkTick(0, {});
    assert.deepEqual(w.opened, ['guard']);
});

// chooseSpawn passes avoidWalls (a spawn on the floor, not in a wall band) and falls back when a room has no floor cell
test('walk-in through a door: the spawn is on the floor, past the dock\'s west wall band', async () => {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    const { inRoomFloor } = await import('../../public/break_escape/js/systems/npc-walk.js');
    const c = b.sprite.body.center;
    assert.ok(inRoomFloor({ worldX: 320, worldY: 0, mapWidth: 10, mapHeight: 10 }, c.x, c.y), `floor cell, got ${c.x},${c.y}`);
    b.arrive();
    assert.equal(await p, 'walked');
});

test('walk-in through a door to a room with no floor cell: the doorway fade', async () => {
    const w = world();
    const g = w.pfm.worldGrid;
    for (let cy = 0; cy < g.length; cy++) for (let cx = 44; cx < g[cy].length; cx++) g[cy][cx] = 1;   // dock x >= 352 blocked: only the wall band is walkable
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.equal(b.moves.at(-1).opts.arrivalData.how, 'faded');
    assert.deepEqual(w.fades, [1], 'fades in at the doorway');
    assert.ok(b.sprite.body.center.x < 352, 'at the door mouth, not on the floor');
    b.arrive();
    assert.equal(await p, 'faded');
});

// ── Spawn pocket (ca12 Camila): a shut door's blocked lane leaves the snapped mouth in the wall seam ──

// The seam geometry of ca12: walls x 280-303 (hall) and 336-359 (dock) around a walkable seam x 304-335,
// the door lane (y 144-175) blocked across both walls while the door is shut. The stub snap is the real
// rule: the nearest walkable grid cell to the door point.
function seamWorld(opts = {}) {
    const w = world({ closed: true, ...opts });
    const g = w.pfm.worldGrid;
    for (let cy = 0; cy < g.length; cy++) for (let cx = 0; cx < g[cy].length; cx++) {
        const x = cx * 8;
        const lane = cy >= 18 && cy <= 21 && x >= 280 && x < 360;
        if ((x >= 280 && x < 304) || (x >= 336 && x < 360) || lane) g[cy][cx] = 1;
    }
    w.pfm.findNearestWalkableWorldCell = (x, y) => {
        let best = null, bd = Infinity;
        for (let cy = 0; cy < g.length; cy++) for (let cx = 0; cx < g[cy].length; cx++) {
            if (g[cy][cx] !== 0) continue;
            const px = cx * 8 + 4, py = cy * 8 + 4, d = Math.hypot(px - x, py - y);
            if (d < bd) { bd = d; best = { x: px, y: py }; }
        }
        return best;
    };
    return w;
}
const inSeam = (c) => c.x >= 304 && c.x < 336;

test('seam geometry: the snapped door mouth is in the pocket (the test world is the ca12 one)', () => {
    const w = seamWorld();
    const m = w.pfm.findNearestWalkableWorldCell(320, 160);
    assert.ok(inSeam(m), `mouth in the seam, got ${m.x},${m.y}`);
});

test('walk-in through a shut door whose mouth is a seam pocket: spawns walked on the far floor, not in the seam', async () => {
    const w = seamWorld();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    const c = b.sprite.body.center;
    assert.equal(w.manager.walks.get('guard').how, 'walked', 'walked, not faded');
    assert.deepEqual(w.fades, [], 'no fade');
    assert.ok(c.x >= 352 && !inSeam(c), `on the dock floor, got ${c.x},${c.y}`);
    assert.equal(b.roomId, 'dock');
    b.arrive();   // the approach to the shut door: the walker opens it
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'walked');
});

test('walk-in, pocket mouth, the whole far room in view: faded in on the near room\'s floor beside the door, not in the seam', async () => {
    const w = seamWorld({ view: { x: 0, y: 0, width: 700, height: 320 } });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    const c = b.sprite.body.center;
    assert.equal(b.moves.at(-1).opts.arrivalData.how, 'faded');
    assert.deepEqual(w.fades, [1]);
    assert.ok(!inSeam(c) && c.x <= 288 && c.x >= 32, `hall floor beside the door, got ${c.x},${c.y}`);
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'faded');
});

test('walk-in, pocket mouth: a spawn cell that comes into view before the NPC is shown fades in on the near floor, not in the seam', async () => {
    let n = 0;
    const small = { x: 0, y: 0, width: 300, height: 320 };
    const big = { x: 0, y: 0, width: 700, height: 320 };
    const w0 = seamWorld();
    Object.defineProperty(w0, 'view', { get() { n++; return small; }, set() {} });
    w0.addNpc('guard');
    w0.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    const reads = n;
    let m = 0;
    const w = seamWorld();
    Object.defineProperty(w, 'view', { get() { m++; return m < reads ? small : big; }, set() {} });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    const c = b.sprite.body.center;
    assert.deepEqual(w.fades, [1], 'faded in');
    assert.ok(!inSeam(c) && c.x <= 288, `near floor, got ${c.x},${c.y}`);
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'faded');
});

test('walk-out through a shut door with a pocket mouth: the exit cell is on the far floor, not the seam', async () => {
    const w = seamWorld();
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const walk = w.manager.walks.get('guard');
    assert.equal(walk.how, 'walked', 'walks on through the door (before: faded at the seam cell)');
    assert.equal(walk.farRoom, 'dock');
});

// ── R2 minors: the recheck fade, the walk-out fades, and the retry staying pocket-only ──

test('walk-in, pocket mouth: a spawn that stays in view through the recheck retries fades in on the near floor (recheckSpawn), not in the seam', async () => {
    const small = { x: 0, y: 0, width: 300, height: 320 };
    const big = { x: 0, y: 0, width: 700, height: 320 };
    let n = 0;
    const w0 = seamWorld();
    Object.defineProperty(w0, 'view', { get() { n++; return small; }, set() {} });
    w0.addNpc('guard');
    w0.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    const cycle = n;   // the reads of one chooseSpawn plus the recheck's own look
    assert.ok(cycle > 1);
    let m = 0;
    const w = seamWorld();
    // every recheck look (the last read of a cycle) finds the cell in view, for three cycles; the picks in between are out of view
    Object.defineProperty(w, 'view', { get() { m++; return (m % cycle === 0 && m <= 3 * cycle) ? big : small; }, set() {} });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 6; i++) await flush();
    assert.ok(m >= 3 * cycle, `the recheck ran out its retries (${m} reads, cycle ${cycle})`);
    const c = b.sprite.body.center;
    assert.deepEqual(w.fades, [1], 'faded in');
    assert.ok(!inSeam(c) && c.x <= 288, `recheck fade on the near floor, got ${c.x},${c.y}`);
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'faded');
});

test('walk-out through a shut pocket door, the whole far room in view: walks to the near floor beside the door, not the seam', async () => {
    const w = seamWorld({ view: { x: 0, y: 0, width: 700, height: 320 } });
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    b.arrive();   // the approach to the shut door; the next move is the exit cell
    await flush();
    const mv = b.moves.at(-1);
    assert.equal(w.manager.walks.get('guard').how, 'faded');
    assert.ok(!inSeam(mv) && mv.x <= 288 && mv.x >= 32, `fade point on the hall floor, got ${mv.x},${mv.y}`);
});

test('walk-out where every door is locked (fallback fade), pocket mouth: the fade point is on the near floor, not the seam', async () => {
    const w = seamWorld({ locked: true });
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const mv = b.moves.at(-1);
    assert.equal(w.manager.walks.get('guard').how, 'faded');
    assert.ok(!inSeam(mv) && mv.x <= 288 && mv.x >= 32, `fade point on the hall floor, got ${mv.x},${mv.y}`);
});

test('walk-in through an open door whose far side is walled off by a desk (island): no far-side spawn, the NPC does not appear on the island', async () => {
    const w = seamWorld({ closed: false });
    const g = w.pfm.worldGrid;
    // open the lane across the wall bands (the door is open), then put a desk line across it on the dock side
    for (let cy = 18; cy <= 21; cy++) for (let cx = 35; cx < 45; cx++) g[cy][cx] = (cx * 8 >= 336 && cx * 8 < 372) ? 1 : 0;
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush(); await flush();
    const c = b.sprite.body.center;
    assert.ok(c.x < 352, `not on the dock island (x >= 352), got ${c.x},${c.y}`);
    assert.equal(w.manager.walks.get('guard').how, 'faded');
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'faded');
});
