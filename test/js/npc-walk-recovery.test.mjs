// The live-failure fixes in npc-walk.js (commit e9e972a16): the closed-door approach, a walk-out
// that arrives in view re-planning to another out-of-view cell, the stall fallback, walk-ins
// ending within WALK_ARRIVE_PX, the bridge's npcWalk rename and the scene fallbacks in makeEnv.
// On the shared stub world (helpers/npc-walk-world.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { world, flush } from './helpers/npc-walk-world.mjs';
import { WALK_STALL_MS, WALK_MAX_REPLANS, WALK_ARRIVE_PX, WALK_RESPAWN_GAP_PX, WALK_PICK_DEPTH_PX, viewGap, npcRectAt, installNpcWalk } from '../../public/break_escape/js/systems/npc-walk.js';

const names = (w, prefix) => w.emits.filter(e => e.name.startsWith(prefix));
const tick = (w) => w.manager._walkTick(0, {});
// Stall repeatedly (each after a poll tick) until the walk has ended, at most 10 times.
async function stallUntilSettled(w, p, max = 10) {
    let done = false;
    p.then(() => { done = true; });
    for (let i = 0; i < max && !done; i++) {
        tick(w);
        w.advance(WALK_STALL_MS + 100); tick(w); await flush(); await flush();
    }
}

test('constants: stall 3 s, 4 re-plans, arrive within 10 px', () => {
    assert.equal(WALK_STALL_MS, 3000);
    assert.equal(WALK_MAX_REPLANS, 4);
    assert.equal(WALK_ARRIVE_PX, 10);
});

// ── closed-door approach ─────────────────────────────────────────────────────

test('walk-in through a closed door: approach first, open on arrival, then the real move', async () => {
    const w = world({ closed: true, view: { x: 0, y: 0, width: 400, height: 320 } });   // door in view: the spawn is well beyond it
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.equal(w.opened.length, 0, 'spawned far from the door: nothing opened yet');
    assert.equal(b.moves.length, 1);
    const leg1 = b.moves[0];
    assert.ok(Math.abs(leg1.x - 320) <= 48 + 8 && leg1.x > 320, `approach point beside the door, got ${leg1.x}`);
    assert.equal(leg1.opts.silentArrival, true);
    assert.equal(leg1.opts.arriveWithin, undefined, 'the approach is not the final move');
    b.arrive({ x: leg1.x, y: leg1.y });
    assert.deepEqual(w.opened, ['guard'], 'opened on reaching the approach point');
    const ev = names(w, 'door_opened_by_npc');
    assert.equal(ev.length, 1);
    assert.deepEqual(ev[0].data, { roomId: 'hall', connectedRoom: 'dock', direction: 'east', npcId: 'guard' });
    assert.equal(b.moves.length, 2);
    const leg2 = b.moves[1];
    assert.deepEqual([leg2.x, leg2.y], [160, 160]);
    assert.equal(leg2.opts.arriveWithin, 10);
    assert.equal(names(w, 'npc_arrived:').length, 0, 'the approach leg is silent');
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'walked');
    assert.equal(names(w, 'npc_arrived:guard').length, 1);
});

test('a walker already within reach of a closed door opens it and makes the one move', async () => {
    const w = world({ closed: true });
    const b = w.addNpc('guard', { visible: true, at: { x: 300, y: 160 } });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    assert.deepEqual(w.opened, ['guard']);
    assert.equal(names(w, 'door_opened_by_npc').length, 1);
    assert.equal(b.moves.length, 1, 'no approach leg');
});

test('a closed LOCKED door is not approached or opened by the walk', async () => {
    const w = world({ closed: true, locked: true });
    const b = w.addNpc('guard');
    w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.equal(w.opened.length, 0);
    assert.equal(names(w, 'door_opened_by_npc').length, 0);
    assert.ok(b.moves.length <= 1);
});

test('a door with open undefined (stub) behaves as before: no approach leg', async () => {
    const w = world();
    const b = w.addNpc('guard');
    w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.equal(b.moves.length, 1);
    assert.deepEqual([b.moves[0].x, b.moves[0].y], [160, 160]);
});

// ── walk-out re-plan ─────────────────────────────────────────────────────────

test('walk-out arriving in view re-plans to another out-of-view cell and still reports walked', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const first = b.moves.at(-1);
    assert.ok(first.x > 320, 'first exit cell is in the dock');
    w.view = { x: 0, y: 0, width: 480, height: 320 };      // the camera moved: that cell is in view now
    b.arrive({ x: first.x, y: first.y });
    await flush();
    assert.equal(b.moves.length, 2, 're-planned: another move');
    const second = b.moves.at(-1);
    assert.ok(second.x > first.x, 'a cell further out');
    assert.equal(w.fades.length, 0, 'no fade in view');
    b.arrive({ x: second.x, y: second.y });
    assert.equal(await p, 'walked');
    const left = names(w, 'npc_left:guard');
    assert.equal(left.length, 1);
    assert.equal(left[0].data.how, 'walked');
});

test('walk-out: re-plans while arrivals land in view, at most WALK_MAX_REPLANS, then fades and reports faded', async () => {
    // Deep picks (WALK_PICK_DEPTH_PX) step 64 px or more each time, so the 320 px dock runs out
    // before the cap here: the walk ends faded either way.
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    for (let i = 0; i < WALK_MAX_REPLANS + 1 && w.manager.walks.has('guard'); i++) {
        const mv = b.moves.at(-1);
        w.view = { x: 0, y: 0, width: mv.x - 28, height: 320 };   // each arrival cell is in view
        b.arrive({ x: mv.x, y: mv.y });
        await flush();
    }
    assert.ok(b.moves.length >= 2 && b.moves.length <= WALK_MAX_REPLANS + 1, `${b.moves.length} legs`);
    for (let i = 1; i < b.moves.length; i++) assert.ok(b.moves[i].x > b.moves[i - 1].x, 'each re-plan goes further out');
    assert.equal(await p, 'faded');
    assert.deepEqual(w.fades, [0]);
    assert.equal(names(w, 'npc_left:guard')[0].data.how, 'faded');
});

test('walk-out: the re-plan cap holds (no fifth re-plan, even with room left)', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const mv = b.moves.at(-1);
    w.manager.walks.get('guard').replans = WALK_MAX_REPLANS;
    w.view = { x: 0, y: 0, width: mv.x - 28, height: 320 };
    b.arrive({ x: mv.x, y: mv.y });
    await flush();
    assert.equal(b.moves.length, 1, 'no further leg');
    assert.equal(await p, 'faded');
});

test('walk-out never re-plans back into the room it left', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const first = b.moves.at(-1);
    // The whole dock is in view and the hall is not: the only other door leads back to the hall.
    w.view = { x: 330, y: 0, width: 320, height: 320 };
    b.arrive({ x: first.x, y: first.y });
    assert.equal(await p, 'faded');
    assert.equal(b.moves.length, 1, 'no move back through the door');
    assert.deepEqual(w.fades, [0]);
});

// ── stall ────────────────────────────────────────────────────────────────────

test('stall: a walk-out with no movement for 3 s re-plans', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const before = b.moves.length;
    tick(w);                                  // records the position
    w.advance(WALK_STALL_MS - 100);
    tick(w);
    assert.equal(b.cancels, 0, 'not yet');
    w.advance(200);
    tick(w);
    await flush();
    assert.equal(b.cancels, 1, 'the stuck move is cancelled');
    assert.equal(b.moves.length, before + 1, 're-planned to an exit');
});

test('stall: a walk-in re-issues the move, then tries another door, then fades as faded', async () => {
    const w = world({ annex: true });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard');      // no from: the nearest usable door first, then the other
    await flush();
    assert.equal(b.roomId, 'dock');
    assert.equal(b.moves.length, 1);
    tick(w);
    // stall 1: same move again
    w.advance(WALK_STALL_MS + 100); tick(w); await flush();
    assert.equal(b.cancels, 1);
    assert.equal(b.moves.length, 2, 're-issued');
    assert.deepEqual([b.moves[1].x, b.moves[1].y], [b.moves[0].x, b.moves[0].y]);
    assert.equal(b.moves[1].opts.arriveWithin, 10);
    // stall 2: another door, the annex
    w.advance(WALK_STALL_MS + 100); tick(w); await flush(); await flush();
    assert.equal(b.cancels, 2);
    assert.equal(w.manager.walks.get('guard').farRoom, 'annex');
    assert.ok(b.sprite.body.center.x < 0, 'respawned in the annex, out of view');
    assert.equal(b.moves.length, 3);
    // stalls 3+: other cells behind the doors, then nothing left: the timeout fade
    await stallUntilSettled(w, p);
    assert.equal(await p, 'faded');
    assert.deepEqual([b.sprite.body.center.x, b.sprite.body.center.y], [160, 160]);
    assert.ok(w.fades.includes(1), 'faded in at its position');
});

test('stall: a walk-in with one door re-issues once, respawns at another cell out of view, then fades as faded', async () => {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    tick(w);
    const first = { x: b.sprite.body.center.x, y: b.sprite.body.center.y };
    w.advance(WALK_STALL_MS + 100); tick(w); await flush();
    assert.equal(b.moves.length, 2, 'stall 1: the same move again');
    w.advance(WALK_STALL_MS + 100); tick(w); await flush(); await flush();
    assert.equal(b.moves.length, 3, 'stall 2: respawned, still out of view');
    const second = { x: b.sprite.body.center.x, y: b.sprite.body.center.y };
    assert.ok(Math.hypot(second.x - first.x, second.y - first.y) >= WALK_RESPAWN_GAP_PX, `a different cell, not ${JSON.stringify(first)} again`);
    assert.equal(w.fades.length, 0, 'no fade while another cell is out of view');
    assert.equal(w.manager.walks.get('guard').phase, 'walking');
    await stallUntilSettled(w, p);
    assert.equal(await p, 'faded');
    assert.deepEqual(w.fades, [1], 'faded in, not shown at once');
    assert.deepEqual([b.sprite.body.center.x, b.sprite.body.center.y], [160, 160]);
});

test('stall: respawns never repeat a cell already tried', async () => {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    const seen = [{ x: b.sprite.body.center.x, y: b.sprite.body.center.y }];
    for (let i = 0; i < 8; i++) {
        tick(w);
        w.advance(WALK_STALL_MS + 100); tick(w); await flush(); await flush();
        const here = { x: b.sprite.body.center.x, y: b.sprite.body.center.y };
        if (!seen.some(c => c.x === here.x && c.y === here.y)) {
            for (const c of seen) assert.ok(Math.hypot(c.x - here.x, c.y - here.y) >= WALK_RESPAWN_GAP_PX, 'respawn near a tried cell');
            seen.push(here);
        }
        if (!w.manager.walks.get('guard')) break;
    }
    assert.equal(await p, 'faded');
    assert.ok(seen.length >= 2, 'at least one respawn happened first');
});

test('stall: a walk-in from a fixed tile (from: {x, y}) cannot respawn and fades after the re-issue', async () => {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: { room: 'dock', x: 1, y: 1 } });
    await flush();
    tick(w);
    w.advance(WALK_STALL_MS + 100); tick(w); await flush();
    assert.equal(b.moves.length, 2);
    await stallUntilSettled(w, p);
    assert.equal(await p, 'faded');
    assert.equal(b.moves.length, 2, 'the same tile is not a new spawn');
});

test('no stall while the body keeps moving', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    for (let i = 0; i < 5; i++) {
        b.sprite.body.reset(200 + i * 10, 144);
        w.advance(WALK_STALL_MS - 500);
        tick(w);
    }
    assert.equal(b.cancels, 0);
});

// ── arrive within ────────────────────────────────────────────────────────────

test('walk-ins pass arriveWithin 10 (the door route and the offscreen route)', async () => {
    const w = world();
    const b = w.addNpc('guard');
    w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.equal(b.moves.at(-1).opts.arriveWithin, 10);

    const w2 = world({ view: { x: 0, y: 0, width: 200, height: 320 } });
    const b2 = w2.addNpc('guard');
    w2.manager.walkNPCIn('guard', { from: 'offscreen' });
    await flush();
    assert.equal(b2.moves.at(-1)?.opts.arriveWithin, 10);
});

// ── bridge rename ────────────────────────────────────────────────────────────

test('test bridge: __test.npcWalk exists and walk(direction, ms) is the original function', () => {
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/systems/test-bridge/index.js'), 'utf8');
    assert.match(src, /^    npcWalk: \{$/m);
    assert.match(src, /^    async walk\(direction, ms = 300, \{ run = false \} = \{\}\) \{$/m);
    assert.doesNotMatch(src, /^    walk: \{$/m, 'the object must not shadow bridge.walk');
    for (const fn of ['in(npcId', 'out(npcId', 'state(npcId']) assert.ok(src.includes(fn), fn);
});

// ── makeEnv scene fallbacks ──────────────────────────────────────────────────

test('makeEnv view(): manager.scene, then pathfindingManager.scene, then game.scene.manager.scenes[0], then game.scene.scenes[0]', () => {
    const mk = (n) => ({ cameras: { main: { worldView: { x: n, y: 0, width: 1, height: 1 } } } });
    const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
    try {
        const build = (win, mgrScene) => {
            globalThis.window = win;
            const m = { behaviors: new Map(), scene: mgrScene };
            installNpcWalk(m, {});
            return m._walkEnv.view();
        };
        assert.equal(build({ pathfindingManager: { scene: mk(2) }, game: { scene: { manager: { scenes: [mk(3)] }, scenes: [mk(4)] } } }, mk(1)).x, 1);
        assert.equal(build({ pathfindingManager: { scene: mk(2) }, game: { scene: { manager: { scenes: [mk(3)] }, scenes: [mk(4)] } } }, undefined).x, 2);
        assert.equal(build({ game: { scene: { manager: { scenes: [mk(3)] }, scenes: [mk(4)] } } }, undefined).x, 3);
        assert.equal(build({ game: { scene: { scenes: [mk(4)] } } }, undefined).x, 4);
        assert.equal(build({}, undefined), null);
    } finally {
        if (had) Object.defineProperty(globalThis, 'window', had); else delete globalThis.window;
    }
});

// ── far-room load ────────────────────────────────────────────────────────────

test('a refused room load (server 403) ends the wait at once: doorway fade, no 3 s dead time', async () => {
    const w = world({ dockLoaded: false });
    w.dockLoadsOnRequest = false;                 // loadRoom resolves, the room never appears
    const b = w.addNpc('guard');
    const t0 = w.clock;
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 10; i++) await flush();
    assert.ok(w.clock - t0 < 1000, `waited ${w.clock - t0} ms`);
    assert.equal(b.sprite.body.center.x, 320, 'at the doorway');
    b.arrive();
    assert.equal(await p, 'faded');
});

test('ensureLoaded asks for the far room speculatively; a skipped load (known locked) resolves at once and the NPC falls back', async () => {
    const w = world({ dockLoaded: false });
    const b = w.addNpc('guard');
    const asked = [];
    w.manager._walkEnv.loadRoom = (id, opts) => { asked.push([id, opts]); return Promise.resolve(); };   // the skip: resolves, no room
    const t0 = w.clock;
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 10; i++) await flush();
    assert.deepEqual(asked[0], ['dock', { speculative: true }]);
    assert.ok(w.clock - t0 < 1000, `waited ${w.clock - t0} ms`);
    b.arrive();
    assert.equal(await p, 'faded');
});

test('ensureLoaded: a rejected speculative load also ends the wait and falls back', async () => {
    const w = world({ dockLoaded: false });
    const b = w.addNpc('guard');
    w.manager._walkEnv.loadRoom = () => Promise.reject(new Error('network'));
    const t0 = w.clock;
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 10; i++) await flush();
    assert.ok(w.clock - t0 < 1000, `waited ${w.clock - t0} ms`);
    b.arrive();
    assert.equal(await p, 'faded');
});

test('a slow room load that finishes inside the wait still walks in', async () => {
    const w = world({ dockLoaded: false });
    const b = w.addNpc('guard');
    let release;
    w.manager._walkEnv.wait = async (ms) => { w.advance(ms); await flush(); };   // one poll per macrotask
    w.manager._walkEnv.loadRoom = () => new Promise((r) => { release = () => { w.loadDock(); r(); }; });
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    for (let i = 0; i < 5; i++) await flush();
    release();
    for (let i = 0; i < 5; i++) await flush();
    assert.equal(b.roomId, 'dock');
    assert.ok(b.sprite.body.center.x > 340, 'spawned in the loaded dock');
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'walked');
});

// ── walk-out stops close, spawn re-checked before showing ─────────────────────────────

test('walk-out legs end within WALK_ARRIVE_PX (a 1-tile stop short left the walker in view)', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    assert.equal(b.moves.at(-1).opts.arriveWithin, WALK_ARRIVE_PX);
});

test('a spawn cell that comes into view before the NPC is shown is not used: fade at the doorway, no pop', async () => {
    // baseline: count the view() reads of one clean walk-in
    let n = 0;
    const small = { x: 0, y: 0, width: 300, height: 320 };
    const big = { x: 0, y: 0, width: 700, height: 320 };
    const w0 = world();
    Object.defineProperty(w0, 'view', { get() { n++; return small; }, set() {} });
    w0.addNpc('guard');
    w0.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    const reads = n;
    // the camera moves after the spawn search but before the re-check: the last read sees the big view
    let m = 0;
    const w = world();
    Object.defineProperty(w, 'view', { get() { m++; return m < reads ? small : big; }, set() {} });
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.deepEqual(w.fades, [1], 'faded in, not shown at once');
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'faded');
    const arrived = names(w, 'npc_arrived:guard');
    assert.equal(arrived.length, 1);
});

// ── Live-failure pass 3: deep picks, unseen ends report walked ─────────────────────────

test('walk-out exit cell is picked WALK_PICK_DEPTH_PX clear of the view, so stopping WALK_ARRIVE_PX short stays out of view', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    w.manager.walkNPCOut('guard', { to: 'dock' });
    await flush();
    const mv = b.moves.at(-1);
    const gap = viewGap(npcRectAt(mv.x, mv.y), w.view);
    assert.ok(gap >= WALK_PICK_DEPTH_PX, `exit cell ${gap} px clear of the view`);
    assert.ok(gap - WALK_ARRIVE_PX > 0, 'a stop short of it is still out of view');
});

test('walk-out that times out out of view in the far room reports walked (nobody saw it go)', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock', timeoutMs: 5000 });
    await flush();
    b.sprite.body.reset(400, 160 - 16);   // in the dock, out of view
    w.manager.walks.get('guard').phase = 'replanning';   // mid re-plan: the tick's early end does not run
    w.advance(6000);
    tick(w);
    assert.equal(await p, 'walked');
    assert.deepEqual(w.fades, [], 'no fade');
    assert.equal(names(w, 'npc_left:guard')[0].data.how, 'walked');
});

test('walk-out that times out in view still fades and reports faded', async () => {
    const w = world();
    const b = w.addNpc('guard', { visible: true });
    const p = w.manager.walkNPCOut('guard', { to: 'dock', timeoutMs: 5000 });
    await flush();
    b.sprite.body.reset(200, 160 - 16);   // still in the hall, in view
    w.advance(6000);
    tick(w);
    assert.equal(await p, 'faded');
    assert.deepEqual(w.fades, [0]);
});

test('S5 M2: ensureLoaded asks for a preview in a preload game, and for the plain speculative load with preload off', async () => {
    for (const [on, expected] of [[true, { preview: true }], [false, { speculative: true }]]) {
        const w = world({ dockLoaded: false });
        const b = w.addNpc('guard');
        const asked = [];
        w.manager._walkEnv.preloadOn = () => on;
        w.manager._walkEnv.loadRoom = (id, opts) => { asked.push([id, opts]); return Promise.resolve(); };
        const p = w.manager.walkNPCIn('guard', { from: 'dock' });
        for (let i = 0; i < 10; i++) await flush();
        assert.deepEqual(asked[0], ['dock', expected], `preload ${on}`);
        b.arrive();
        assert.equal(await p, 'faded');
    }
});

test('S5 R2 m2: in a preload game a walk preview queued behind planner previews still walks in; with preload off the 3 s wait is unchanged', async () => {
    for (const [on, expected] of [[true, 'walked'], [false, 'faded']]) {
        const w = world({ dockLoaded: false });
        const b = w.addNpc('guard');
        const env = w.manager._walkEnv;
        env.preloadOn = () => on;
        const realLoad = env.loadRoom;
        const realWait = env.wait;
        // The paced build queue finishes this room 6 s after the ask (twice the plain 3 s wait)
        let askedAt = null, built = false, settle = null;
        env.loadRoom = (id) => { askedAt = env.now(); return new Promise(res => { settle = res; }); };
        env.wait = async (ms) => {
            await realWait(ms);
            if (askedAt !== null && !built && env.now() - askedAt >= 6000) { built = true; await realLoad('dock'); settle(); }
        };
        const p = w.manager.walkNPCIn('guard', { from: 'dock' });
        for (let i = 0; i < 80; i++) await flush();
        b.arrive();
        for (let i = 0; i < 20; i++) { await flush(); b.arrive(); }
        assert.equal(await p, expected, `preload ${on}`);
    }
});

// ── S5 R3 m1: the preview wait is bounded by what the player can see ─────────────────────

// A preload-game walk whose far-room load never settles. Returns the fake time ensureLoaded spent waiting.
async function stuckLoadWait(dir, opts) {
    const w = world({ dockLoaded: false });
    const b = w.addNpc('guard', { visible: dir === 'out' });
    const env = w.manager._walkEnv;
    env.preloadOn = () => true;
    env.loadRoom = () => new Promise(() => {});
    const t0 = env.now();
    const p = dir === 'in' ? w.manager.walkNPCIn('guard', { from: 'dock', ...opts }) : w.manager.walkNPCOut('guard', { to: 'dock', ...opts });
    for (let i = 0; i < 400; i++) await flush();
    const waited = env.now() - t0;
    return { w, b, p, waited };
}

test('S5 R3 m1: a walk-out (the NPC on screen) keeps the 3 s wait in a preload game', async () => {
    const { waited } = await stuckLoadWait('out', {});
    assert.ok(waited >= 3000 && waited <= 3200, `walk-out waited ${waited} ms`);
});

test('S5 R3 m1: a walk-in waits at most the walk\'s remaining time minus the margin, so the doorway fade can run', async () => {
    const { w, b, p, waited } = await stuckLoadWait('in', { timeoutMs: 8000 });
    assert.ok(waited >= 5900 && waited <= 6200, `walk-in waited ${waited} ms (8 s walk, 2 s margin)`);
    b.arrive();
    for (let i = 0; i < 20; i++) { await flush(); b.arrive(); }
    assert.equal(await p, 'faded', 'ended by the doorway fade, not by the walk timeout');
});

test('S5 R3 m1: a walk-in with a long timeout still waits up to WALK_PREVIEW_WAIT_MS, and never less than the plain wait', async () => {
    const long = await stuckLoadWait('in', { timeoutMs: 60000 });
    assert.ok(long.waited >= 19900 && long.waited <= 20200, `long walk waited ${long.waited} ms`);
    const short = await stuckLoadWait('in', { timeoutMs: 2000 });
    assert.ok(short.waited >= 3000 && short.waited <= 3200, `short walk waited ${short.waited} ms`);
});
