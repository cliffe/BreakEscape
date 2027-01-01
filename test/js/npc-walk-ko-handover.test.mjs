// m08 PX lift, live run 2:
//   a KO in the middle of a walk leaves the body where it fell (it used to stall, fade away and
//   report npc_left), and a walk-out with endInView ends on its tile on camera, how 'handover'.
//   A walker that turns hostile mid walk stays in the fight where it stands, leashed there.
// Real installNpcWalk on the stub world; one test drives the real NPCBehavior.
// Run with: node test/js/npc-walk-ko-handover.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, flush } from './helpers/npc-walk-world.mjs';
import { WALK_STALL_MS, WALK_DEFAULT_TIMEOUT_MS } from '../../public/break_escape/js/systems/npc-walk.js';

['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const named = (w, n) => w.emits.filter(e => e.name === n);
const tick = (w) => w.manager._walkTick(0, {});
const ko = (w) => w.setHostile({ isNPCHostile: () => true, isNPCKO: () => true });
const turn = (w) => w.setHostile({ isNPCHostile: () => true, isNPCKO: () => false });
// The walk's promise, or 'pending' if it has not settled: a walk that never ends fails the assertion, not the file
const settledOr = (p) => Promise.race([p, flush().then(() => 'pending')]);

// npc-behavior.js imports a chain that reads window at module top: stub it before the dynamic import
globalThis.window = globalThis.window || {};
const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');

test('KO mid walk-out: the body stays, no npc_left, and it is recorded visible for a reload', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    assert.equal(w.visibility.get('derek'), false, 'recorded hidden at the trigger');
    b.sprite.body.reset(220, 144);
    const cancels = b.cancels;
    ko(w); tick(w);
    assert.equal(await p, 'ko');
    for (let i = 0; i < 4; i++) { w.advance(WALK_STALL_MS + 100); tick(w); await flush(); }
    w.advance(WALK_DEFAULT_TIMEOUT_MS); tick(w); await flush();
    assert.equal(b.sprite.visible, true);
    assert.equal(b.sprite.alpha, 1);
    assert.deepEqual(b.sprite.body.center, { x: 220, y: 160 }, 'where it fell');
    assert.equal(w.visibility.get('derek'), true);
    assert.equal(named(w, 'npc_left:derek').length, 0);
    assert.equal(b.cancels, cancels, 'no cancelMove: its idle animation would replace the fall');
});

test('KO during the exit fade: the fade is stopped and the body is solid again', async () => {
    const w = world();
    w.holdFades = true;
    const b = w.addNpc('derek', { visible: true });
    w.setHostile({ isNPCHostile: () => true, isNPCKO: () => false });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });   // a hostile fades in place
    ko(w); tick(w);
    assert.equal(await p, 'ko');
    w.releaseFades(); await flush();
    assert.equal(b.sprite.visible, true);
    assert.equal(b.sprite.alpha, 1);
    assert.equal(named(w, 'npc_left:derek').length, 0);
});

test('attacked mid walk-out: he stays in the fight, never fading or leaving, however long it lasts', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    b.sprite.body.reset(220, 144);
    const cancels = b.cancels;
    turn(w); tick(w);
    assert.equal(await settledOr(p), 'hostile');
    for (let i = 0; i < 4; i++) { w.advance(WALK_STALL_MS + 100); tick(w); await flush(); }
    w.advance(WALK_DEFAULT_TIMEOUT_MS); tick(w); await flush();
    assert.equal(b.sprite.visible, true);
    assert.equal(b.sprite.alpha, 1);
    assert.equal(w.visibility.get('derek'), true);
    assert.equal(named(w, 'npc_left:derek').length, 0);
    assert.equal(b.cancels, cancels + 1, 'the walk\'s move is dropped');
    assert.deepEqual(b.homePosition, { x: 220, y: 160, roomId: 'hall' }, 'home is where the fight started');
});

test('a walk-out authored on an NPC already hostile still takes it away', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    turn(w);
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    tick(w); await flush();
    assert.equal(await settledOr(p), 'faded');
    assert.equal(b.sprite.visible, false);
});

// The real NPCBehavior on the walk's stub sprite: goToAndStay, cancelMove, determineState and _chasePost
function realBehavior(w, id) {
    const stub = w.addNpc(id, { visible: true });
    stub.sprite.body.setVelocity = () => {};
    const b = Object.create(NPCBehavior.prototype);
    Object.assign(b, {
        npcId: id, sprite: stub.sprite, roomId: 'hall', homeRoomId: 'hall', homePosition: { ...stub.homePosition },
        direction: 'down', currentPath: [], pathIndex: 0, isMoving: false, returningHome: false,
        chasePath: [], chasePathIndex: 0, _chaseAnchor: null, _lastChaseAt: 0, _gaveUpChase: false,
        _leashOutSince: null, _lastHitAt: null
    });
    b.config = b.parseConfig({ hostile: { leash: true, chaseRange: 100 } });
    b.playAnimation = () => {};
    b._clearPatrolPathDebug = () => {};
    b._ensureWallCollidersFor = () => {};   // Phaser wall colliders: no physics here
    b.npcBodyPos = () => ({ ...stub.sprite.body.center });
    w.manager.behaviors.set(id, b);
    return b;
}

test('attacked mid walk-out (real behaviour): the leash is where he stands, in the room he is in, not the exit cell', async () => {
    const w = world();
    const b = realBehavior(w, 'derek');
    const prev = { hs: window.npcHostileSystem, room: window.currentPlayerRoom };
    try {
        const p = w.manager.walkNPCOut('derek', { to: 'dock' });
        await flush();
        assert.equal(b.config.patrol.enabled, true, 'walking out on a goToAndStay');
        assert.equal(b._moveOwner, 'walk');
        b.sprite.body.reset(352, 144);   // through the door into the dock, where updateCurrentRoom puts him
        b.roomId = 'dock';
        turn(w);
        window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false };
        window.currentPlayerRoom = 'dock';
        tick(w);
        assert.equal(await settledOr(p), 'hostile');
        assert.equal(b.config.patrol.enabled, false, 'no patrol left to walk on to the exit cell');
        assert.equal(b._moveOwner, undefined);
        const state = b.determineState({ x: 400, y: 160 });
        assert.equal(state, 'chase');
        assert.deepEqual(b._chaseAnchor, { x: 352, y: 160, roomId: 'dock' });
        // After the fight the leash post is rebuilt from home: still here, in the dock, not his desk in the hall
        b._chaseAnchor = null;
        assert.deepEqual(b._chasePost(), { x: 352, y: 160, roomId: 'dock' });
        // A later home without a room (set by a walk, in his scenario room) is in his scenario room
        b.homePosition = { x: 160, y: 160 };
        assert.equal(b._chasePost().roomId, 'hall');
    } finally {
        window.npcHostileSystem = prev.hs;
        window.currentPlayerRoom = prev.room;
    }
});

test('attacked mid walk-in: no arrival, not placed at the target, stays where he stands after the timeout', async () => {
    const w = world();
    const b = w.addNpc('derek');
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush();
    assert.equal(b.sprite.visible, true, 'shown at the spawn');
    b.sprite.body.reset(250, 144);
    const cancels = b.cancels;
    turn(w); tick(w);
    assert.equal(await settledOr(p), 'hostile');
    for (let i = 0; i < 4; i++) { w.advance(WALK_STALL_MS + 100); tick(w); await flush(); }
    w.advance(WALK_DEFAULT_TIMEOUT_MS + 1000); tick(w); await flush();
    assert.deepEqual(b.sprite.body.center, { x: 250, y: 160 });
    assert.equal(b.sprite.visible, true);
    assert.equal(named(w, 'npc_arrived:derek').length, 0);
    assert.equal(b.cancels, cancels + 1, 'the walk\'s move is dropped');
    assert.equal(b.homePosition.x, 250);
});

test('a walk-in authored on an NPC already hostile still arrives (m05 vault come-in)', async () => {
    const w = world();
    const b = w.addNpc('derek');
    turn(w);
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush(); tick(w);
    const mv = b.moves.at(-1);
    b.arrive({ x: mv.x, y: mv.y });
    assert.equal(await settledOr(p), 'walked');
    assert.equal(named(w, 'npc_arrived:derek').length, 1);
});

test('a KO or a punch between the last tick and the end of the exit fade: no hide, no npc_left', async () => {
    for (const [hit, how] of [[turn, 'hostile'], [ko, 'ko']]) {
        const w = world();
        w.holdFades = true;
        const b = w.addNpc('derek', { visible: true });
        const p = w.manager.walkNPCOut('derek', { to: 'dock' });
        await flush();
        w.advance(WALK_DEFAULT_TIMEOUT_MS + 100); tick(w);   // timed out on camera: the fade starts
        assert.equal(w.pendingFades.length, 1, 'fading');
        hit(w);                                               // no tick before the fade ends
        w.releaseFades();
        assert.equal(await settledOr(p), how);
        assert.equal(b.sprite.visible, true);
        assert.equal(b.sprite.alpha, 1);
        assert.equal(named(w, 'npc_left:derek').length, 0);
    }
});

test('a punch ended by the tick while the exit fade is still finishing: the fade does not end it twice', async () => {
    const w = world();
    w.holdFades = true;
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    w.advance(WALK_DEFAULT_TIMEOUT_MS + 100); tick(w);   // timed out on camera: the fade starts
    const cancels = b.cancels, syncs = w.syncs;
    turn(w);
    w.releaseFades();                                     // the fade's end is queued...
    tick(w);                                              // ...and the tick ends the walk first
    assert.equal(await settledOr(p), 'hostile');
    await flush();
    assert.equal(b.cancels, cancels + 1, 'one cancelMove, not two');
    assert.equal(w.syncs, syncs + 1, 'one visibility record, not two');
    assert.equal(b.sprite.visible, true);
    assert.equal(named(w, 'npc_left:derek').length, 0);
});

test('punched mid walk-out, and a mapping on the punch asks for the walk-out again before the tick: he is taken away', async () => {
    for (const fading of [false, true]) {
        const w = world();
        w.holdFades = fading;
        const b = w.addNpc('derek', { visible: true });
        const p = w.manager.walkNPCOut('derek', { to: 'dock' });
        await flush();
        if (fading) {
            w.advance(WALK_DEFAULT_TIMEOUT_MS + 100); tick(w);
            assert.equal(w.pendingFades.length, 1, 'fading');
        }
        turn(w);
        const p2 = w.manager.walkNPCOut('derek', { to: 'dock' });
        assert.notEqual(p2, p, 'a new walk-out, not the old one');
        assert.equal(await settledOr(p), 'hostile', 'the old walk ended with the punch');
        if (fading) w.releaseFades();
        for (let i = 0; i < 3; i++) { tick(w); await flush(); }
        assert.equal(await settledOr(p2), 'faded');
        assert.equal(b.sprite.visible, false);
        assert.equal(w.emits.filter(e => e.name === 'npc_left:derek').length, 1, 'npc_left once');
    }
});

test('knocked out mid walk-out, then asked to walk out again before the tick: the body stays', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    ko(w);
    assert.equal(w.manager.walkNPCOut('derek', { to: 'dock' }), p);
    tick(w); await flush();
    assert.equal(await settledOr(p), 'ko');
    assert.equal(b.sprite.visible, true);
    assert.equal(w.emits.filter(e => e.name === 'npc_left:derek').length, 0);
});

test('KO mid walk-in: no arrival, not placed at the target', async () => {
    const w = world();
    const b = w.addNpc('derek');
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush();
    const at = { ...b.sprite.body.center };
    ko(w); tick(w);
    assert.equal(await p, 'ko');
    w.advance(WALK_DEFAULT_TIMEOUT_MS + 1000); tick(w); await flush();
    assert.deepEqual(b.sprite.body.center, at);
    assert.equal(named(w, 'npc_arrived:derek').length, 0);
});

test('a hide asked for by a mapping still wins over the KO', async () => {
    const w = world();
    w.holdFades = true;
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    assert.equal(w.manager.cancelWalk('derek'), 'fading');
    ko(w); tick(w);
    w.releaseFades();
    assert.equal(await p, 'faded');
    assert.equal(b.sprite.visible, false);
});

test('a walk-out authored on an NPC already knocked out still clears the body', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    ko(w);
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush(); tick(w);
    const mv = b.moves.at(-1);
    b.arrive({ x: mv.x, y: mv.y });
    assert.equal(await p, 'walked');
    assert.equal(b.sprite.visible, false);
});

const DESK = { room: 'dock', x: 3, y: 5 };   // world (416, 160)
const WIDE = { x: 0, y: 0, width: 640, height: 320 };
async function toDesk(endInView, holds) {
    const w = world({ view: WIDE });
    w.npcManager.callConditionHolds = holds;
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: DESK, ...(endInView ? { endInView } : {}) });
    await flush();
    b.arrive({ x: 416, y: 160 });
    await flush();
    return { w, b, p };
}

test("endInView: hidden on its tile on camera, npc_left how 'handover'", async () => {
    const { w, b, p } = await toDesk(true, () => true);
    assert.equal(await p, 'handover');
    assert.equal(b.sprite.visible, false);
    assert.deepEqual(w.fades, [], 'no fade: the other record stands there in the same frame');
    assert.equal(named(w, 'npc_left:derek')[0].data.how, 'handover');
});

test('endInView whose condition no longer holds, or none at all: never a handover', async () => {
    for (const args of [['globalVars.x === true', () => false], [null, () => true]]) {
        const { w, p } = await toDesk(...args);
        assert.notEqual(await p, 'handover');
        assert.equal(named(w, 'npc_left:derek').length, 1);
    }
});
