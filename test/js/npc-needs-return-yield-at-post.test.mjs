// NB1: a walk home that starts with atPost still true (an NPC that was never on a trip: unblocked
// after being hidden or knocked out, or freed by a script "resume", while standing off its post)
// yields to the player like any other walk home. The behaviour layer's face_player has no time
// limit, so the 3 s return watch (_watchReturn, RETURN_YIELD_MS) must cover it too, or a player
// standing near the route holds the NPC there for good. Also what follows from that: a walk that
// keeps failing, the arrival, a reload, a chat and a script hold.
// Run with: node test/js/npc-needs-return-yield-at-post.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem, NEEDS_TICK_MS, RETURN_YIELD_MS, RETURN_FINAL_REPLAN_MS, needsHoldGlobal } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

// Needs that never turn urgent in these runs, so no job takes the NPC elsewhere
function office({ focus = false } = {}) {
    return {
        npcs: {
            clerk: {
                pos: { x: 100, y: 100 },
                rec: {
                    id: 'clerk', needsHome: 'clerk_pc',
                    needs: focus
                        ? { focus: { decayPerMin: 60, urgentAt: 60, initial: 61, jitterPct: 0 } }
                        : { caffeine: { decayPerMin: 0.1, urgentAt: 5, initial: 100, jitterPct: 0 } }
                }
            }
        },
        objects: [
            { id: 'clerk_pc', x: 100, y: 68, affordance: focus ? { satisfies: 'focus', restores: 30, useSeconds: 5 } : { accepts: ['found_item'], useSeconds: 10 } },
            { id: 'coffee_machine', x: 300, y: 300, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 40 } }
        ]
    };
}

const evs = (sys, ev) => sys.getLog().filter(e => e.npc === 'clerk' && e.ev === ev);
const emits = (w, prefix) => w.calls.emits.filter(e => e.name.startsWith(prefix));
const homeMoves = (w, sys) => w.calls.moves.filter(m => m.id === 'clerk' && m.x === sys.states.get('clerk').home.x && m.y === sys.states.get('clerk').home.y);

/**
 * The clerk at home, then hidden (blocked) and put down off its post, then shown again: the unblock
 * sends it home with atPost still true. Moves never complete (the behaviour layer holds a yielding
 * walk while the player is near), so it stands where it was put.
 */
function walkingHomeAtPost({ focus = false } = {}) {
    const w = makeWorld({ ...office({ focus }), arrive: false });
    let status = {};
    w.world.npcStatus = () => status;
    w.world.getGlobal = k => w.calls.globals[k];
    w.world.playerAtPost = () => ({ near: true, distance: 10 });   // the player stands at the desk
    w.setPlayerNear(true);
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    sys.step(NEEDS_TICK_MS);
    status = { hidden: true };
    let guard = 0;
    while (!evs(sys, 'blocked').length && guard++ < 20) sys.step(NEEDS_TICK_MS);
    assert.equal(evs(sys, 'blocked').length, 1);
    w.pos.clerk.x = 260; w.pos.clerk.y = 260;
    status = {};
    guard = 0;
    while (!evs(sys, 'unblocked').length && guard++ < 20) sys.step(NEEDS_TICK_MS);
    const s = sys.states.get('clerk');
    assert.equal(evs(sys, 'unblocked').length, 1);
    assert.equal(s.mode, 'returning');
    assert.equal(s.atPost, true, 'never made a trip: still at its post by the needs state');
    assert.ok(s.returnMoveId, 'a real walk home was issued');
    assert.equal(homeMoves(w, sys).at(-1).yieldToPlayer, true, 'the first walk home yields to the player');
    return { sys, w, s };
}

test('NB1: a walk home with atPost true stops yielding after RETURN_YIELD_MS (failed before the fix: held for good)', () => {
    const { sys, w, s } = walkingHomeAtPost();
    const before = homeMoves(w, sys).length;
    sys.step(RETURN_YIELD_MS + 2 * NEEDS_TICK_MS);
    assert.equal(evs(sys, 'return_resumed').length, 1, 'the return watch covers this walk too');
    const last = homeMoves(w, sys).at(-1);
    assert.equal(homeMoves(w, sys).length, before + 1, 're-issued once');
    assert.equal(last.yieldToPlayer, false, 'and no longer stops for the player');
    assert.equal(last.reroute, true);
    assert.equal(s.mode, 'returning');
});

test('NB1: an own-desk return (stayPut) is not watched: no return_resumed, however long the player stands there', () => {
    const w = makeWorld({ ...office({ focus: true }), arrive: false });
    w.setPlayerNear(true);
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    let ownDeskReturns = 0;
    for (let i = 0; i < 240; i++) {   // a minute: several uses of the own desk, each ending in a stayPut return
        sys.step(NEEDS_TICK_MS);
        const s = sys.states.get('clerk');
        if (s.mode === 'returning') { ownDeskReturns++; assert.equal(s.atPost, true); assert.equal(s.returnMoveId, null); }
    }
    assert.ok(evs(sys, 'used').length >= 2, 'the clerk used its own desk');
    assert.ok(ownDeskReturns >= 1, 'and went through the own-desk returning tick');
    assert.equal(evs(sys, 'return_resumed').length, 0);
    assert.equal(homeMoves(w, sys).length, 0, 'no walk home was issued');
});

test('NB1: arriving home from an atPost-true walk is not a return: no npc_returned_post, left items untouched', () => {
    const { sys, w, s } = walkingHomeAtPost();
    s.leftItems = ['stray_mug'];   // would only be collected by a real return
    sys.step(RETURN_YIELD_MS + 2 * NEEDS_TICK_MS);   // through one re-issue first
    const home = s.home;
    w.pos.clerk.x = home.x; w.pos.clerk.y = home.y;
    sys.onArrived('clerk', 'needs', { x: home.x, y: home.y, moveId: s.returnMoveId });
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'idle');
    assert.equal(s.atPost, true);
    assert.equal(emits(w, 'npc_returned_post').length, 0);
    assert.equal(evs(sys, 'returned_post').length, 0);
    assert.equal(emits(w, 'npc_caught_at_post').length, 0, 'the player at the desk is not "caught"');
    assert.deepEqual(s.leftItems, ['stray_mug']);
});

test('NB1: a walk that keeps failing leaves the clerk off its post, re-planning, then idle; a later arrival still emits nothing', () => {
    const { sys, w, s } = walkingHomeAtPost();
    let guard = 0;
    while (!evs(sys, 'return_abandoned').length && guard++ < 4000) sys.step(NEEDS_TICK_MS);
    assert.equal(evs(sys, 'return_stuck').length, 1);
    assert.equal(evs(sys, 'return_abandoned').length, 1);
    assert.equal(s.atPost, false, 'standing off its post, so not marked at it');
    // The quick re-plan runs (it used to need atPost false, which this walk never had)
    const issued = homeMoves(w, sys).length;
    sys.step(2 * NEEDS_TICK_MS);
    assert.equal(s.mode, 'returning');
    assert.equal(homeMoves(w, sys).length, issued + 1);
    // Still held: the second abandon in the same place is final; it idles there, off its post
    guard = 0;
    while (evs(sys, 'return_abandoned').length < 2 && guard++ < 4000) sys.step(NEEDS_TICK_MS);
    assert.equal(evs(sys, 'return_abandoned').at(-1).final, true);
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'idle');
    assert.equal(s.atPost, false);
    // The late re-plan after RETURN_FINAL_REPLAN_MS, then it gets home
    const after = homeMoves(w, sys).length;
    sys.step(RETURN_FINAL_REPLAN_MS + 2 * NEEDS_TICK_MS);
    assert.equal(homeMoves(w, sys).length, after + 1, 'one late walk home');
    const home = s.home;
    w.pos.clerk.x = home.x; w.pos.clerk.y = home.y;
    sys.onArrived('clerk', 'needs', { x: home.x, y: home.y, moveId: s.returnMoveId });
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'idle');
    assert.equal(s.atPost, true, 'home and at its post again');
    assert.equal(emits(w, 'npc_returned_post').length, 0, 'never left, so never "returned"');
    assert.equal(emits(w, 'npc_caught_at_post').length, 0);
    assert.equal(emits(w, 'npc_left_post').length, 0);
});

test('NB1: a chat on the walk freezes it (no return_resumed), and the walk goes on when the chat ends', () => {
    const { sys, w, s } = walkingHomeAtPost();
    w.setChat('clerk');
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'frozen');
    const during = homeMoves(w, sys).length;
    sys.step(4 * RETURN_YIELD_MS);
    assert.equal(evs(sys, 'return_resumed').length, 0, 'not walked off mid-chat');
    assert.equal(homeMoves(w, sys).length, during);
    w.setChat(null);
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'returning', 'carries on home, not stopped where the chat was');
    assert.equal(homeMoves(w, sys).length, during + 1);
    sys.step(RETURN_YIELD_MS + 2 * NEEDS_TICK_MS);
    assert.equal(evs(sys, 'return_resumed').length, 1, 'and the watch covers the walk again');
});

test('NB1: once home, a chat that ends in a return with no walk under way keeps the clerk at its desk (stale move id)', () => {
    const { sys, w, s } = walkingHomeAtPost();
    const home = s.home;
    w.pos.clerk.x = home.x + 20; w.pos.clerk.y = home.y;
    sys.onArrived('clerk', 'needs', { x: home.x, y: home.y, moveId: s.returnMoveId });
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'idle');
    assert.ok(s.returnMoveId, 'the id of the finished walk is still there');
    w.setChat('clerk');
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'frozen');
    s.prevMode = 'returning';   // what _endAnswerer and _cancelMends do during a chat
    const before = w.calls.moves.length;
    w.setChat(null);
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.atPost, true);
    assert.equal(w.calls.moves.length, before, 'no walk: it never left the desk');
});

test('NB1: a script hold on the walk is not walked off by the 3-second rule', () => {
    const { sys, w, s } = walkingHomeAtPost();
    assert.equal(sys.control('clerk', 'suspend'), true);
    const held = homeMoves(w, sys).length;
    sys.step(4 * RETURN_YIELD_MS);
    assert.equal(s.scriptSuspended, true);
    assert.equal(evs(sys, 'return_resumed').length, 0);
    assert.equal(homeMoves(w, sys).length, held, 'no walk while held');
    // A resume sends it home again (atPost still true); that walk is watched
    sys.control('clerk', 'resume');
    assert.equal(s.mode, 'returning');
    sys.step(RETURN_YIELD_MS + 2 * NEEDS_TICK_MS);
    assert.equal(evs(sys, 'return_resumed').length, 1);
});

test('NB1: a reload keeps nothing of the walk: fresh state at the spawn, idle at its post, no walk; a saved hold is restored', () => {
    const { sys, w } = walkingHomeAtPost();
    sys.step(NEEDS_TICK_MS);
    // What a reload carries: only the globals (the hold flag, frustration); the needs state is rebuilt
    // on register and the sprite comes back at its scenario position (the server saves KO falls only)
    const saved = { ...w.calls.globals };
    const w2 = makeWorld({ ...office(), arrive: false });
    w2.world.getGlobal = k => saved[k];
    w2.setPlayerNear(true);
    const sys2 = new NPCNeedsSystem(w2.world, { seed: 1, manualClock: true });
    w2.attach(sys2);
    sys2.registerAll();
    sys2.step(4 * RETURN_YIELD_MS);
    const s2 = sys2.states.get('clerk');
    assert.equal(s2.mode, 'idle');
    assert.equal(s2.atPost, true);
    assert.equal(s2.returnMoveId ?? null, null);
    assert.equal(w2.calls.moves.length, 0, 'no walk starts on a reload');
    assert.equal(sys2.getLog().filter(e => e.ev === 'return_resumed').length, 0);
    // A hold saved before the reload comes back as a hold, still with no walk
    const w3 = makeWorld({ ...office(), arrive: false });
    const held = { [needsHoldGlobal('clerk')]: true };
    w3.world.getGlobal = k => held[k];
    const sys3 = new NPCNeedsSystem(w3.world, { seed: 1, manualClock: true });
    w3.attach(sys3);
    sys3.registerAll();
    sys3.step(4 * RETURN_YIELD_MS);
    assert.equal(sys3.states.get('clerk').scriptSuspended, true);
    assert.equal(w3.calls.moves.length, 0);
});

// NB1 with own rooms (#1350): _moveForPhase cancels a walk in flight only when !atPost, and takes
// atPost + an own-desk job as "already here". A walk home with atPost still true that turns into a
// use of the own desk (or a phone call) must be read as off the post: moved to the desk, the walk
// home stopped, the use not started from across the room, and no return emitted on arrival.
function ownDeskOnTheWalk() {
    const { sys, w, s } = walkingHomeAtPost({ focus: true });
    // The walk home has not reached the desk; the focus need (met only at the own desk) turns urgent
    assert.equal(s.mode, 'returning');
    s.levels.focus = 10;
    const before = w.calls.moves.length;
    let guard = 0;
    while (s.mode !== 'job' && guard++ < 40) sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'job');
    assert.equal(s.job.targetId, 'clerk_pc');
    return { sys, w, s, before };
}

test('NB1 + own rooms: an own-desk job on an atPost-true walk home walks to the desk, not used from where it stands (failed before the fix)', () => {
    const { sys, w, s, before } = ownDeskOnTheWalk();
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.atPost, false, 'off its post while it stands across the room');
    assert.notEqual(s.job.phase, 'using', 'not using the desk from 160 px away');
    const toDesk = w.calls.moves.slice(before).filter(m => m.id === 'clerk' && m.x === 100 && m.y === 100 && m.moveId === s.job.moveId);
    assert.equal(toDesk.length, 1, 'a real walk to the desk for the job');
    assert.equal(evs(sys, 'using').length, 0);
    // Arriving at the desk: at its post again, and never "returned" or "caught"
    w.pos.clerk.x = 100; w.pos.clerk.y = 100;
    sys.onArrived('clerk', 'needs', { x: 100, y: 100, moveId: s.job.moveId });
    sys.step(NEEDS_TICK_MS);
    assert.equal(s.atPost, true);
    assert.equal(s.homeNoTrip, false);
    assert.equal(emits(w, 'npc_returned_post').length, 0);
    assert.equal(emits(w, 'npc_caught_at_post').length, 0);
    assert.equal(emits(w, 'npc_left_post').length, 0, 'never left: no npc_left_post either');
});

test('NB1 + own rooms: an own-desk job that finds the NPC already on the spot stops the walk home still in flight', () => {
    const { sys, w, s } = walkingHomeAtPost({ focus: true });
    // Put down next to the desk's approach cell with the walk home still issued (HOME_EPS off home)
    w.pos.clerk.x = 102; w.pos.clerk.y = 100;
    s.levels.focus = 10;
    w.world.moveOwner = () => 'needs';   // the walk home is the needs system's move in flight
    const cancels = w.calls.cancels.length;
    let guard = 0;
    while (s.mode !== 'job' && guard++ < 40) sys.step(NEEDS_TICK_MS);
    assert.equal(s.mode, 'job');
    assert.ok(w.calls.cancels.slice(cancels).includes('clerk'), 'the walk home in flight is stopped');
});
