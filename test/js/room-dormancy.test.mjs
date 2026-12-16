// systems/room-dormancy.js and the S2 R2 fixes in room-preload.js (S3a).
// Run with: node --test test/js/room-dormancy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomDormancy } from '../../public/break_escape/js/systems/room-dormancy.js';
import { createRoomPreload, createPacer } from '../../public/break_escape/js/systems/room-preload.js';

// A 100x100 room at (0,0) "a" (awake) and one at (100,0) "b" (preview); a point is owned by its rect.
function world() {
    const listeners = {};
    const objs = [];
    const mk = (props) => ({ active: true, cameraFilter: 0, scrollFactorX: 1, scrollFactorY: 1, scene: {}, destroyed: false, destroy() { this.destroyed = true; this.scene = null; }, ...props });
    const scene = {
        cameras: { main: { id: 1 } },
        children: { list: objs },
        sys: { events: { on: (n, f) => { (listeners[n] ||= []).push(f); } } },
        physics: { world: { colliders: { getActive: () => [], remove() {} } } }
    };
    const win = {
        game: { scene: { scenes: [scene] } },
        rooms: { a: { position: { x: 0, y: 0 }, layers: {}, objects: {}, doorSprites: [] }, b: { position: { x: 100, y: 0 }, layers: {}, objects: {}, doorSprites: [] } },
        roomOwnsPoint: (id, x, y) => { const r = win.rooms[id]; return !!r && x >= r.position.x && x < r.position.x + 100 && y >= 0 && y <= 100; },
        npcManager: { npcs: new Map(), getNPC(id) { return this.npcs.get(id); } },
        gameScenario: {},
        roomPreload: { cleared: [], clearDormant(id) { this.cleared.push(id); }, bumpReach() { this.bumped = (this.bumped || 0) + 1; } }
    };
    const add = (props) => { const o = mk(props); objs.push(o); return o; };
    return { win, add, scene, listeners };
}

test('endBuild hides the preview room objects by camera filter and leaves the awake room alone', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    const inA = add({ x: 50, y: 50 });
    d.beginBuild('b');
    const inB = add({ x: 150, y: 50 });
    d.endBuild('b');
    assert.equal(d.isDormant('b'), true);
    assert.equal(win.rooms.b.dormant, true);
    assert.equal(inB.cameraFilter & 1, 1, 'filtered for the main camera');
    assert.equal(inA.cameraFilter, 0);
    assert.equal(inB.active, true, 'active and visible flags are untouched');
});

test('the player, HUD objects and other rooms are never filtered', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    win.player = add({ x: 150, y: 50 });
    const hud = add({ x: 150, y: 50, scrollFactorX: 0, scrollFactorY: 0 });
    d.endBuild('b');
    assert.equal(win.player.cameraFilter, 0);
    assert.equal(hud.cameraFilter, 0);
});

test('R3 M4: a door between the awake room and a preview stays visible; a door between two previews is hidden', () => {
    const { win, add } = world();
    win.rooms.c = { position: { x: 200, y: 0 }, layers: {}, objects: {}, doorSprites: [] };
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    const ab = add({ x: 100, y: 50, doorProperties: { roomId: 'a', connectedRoom: 'b' } });
    const bc = add({ x: 200, y: 50, doorProperties: { roomId: 'b', connectedRoom: 'c' } });
    win.rooms.b.doorSprites = [ab, bc];
    d.endBuild('b');
    d.beginBuild('c');
    d.endBuild('c');
    assert.equal(ab.cameraFilter, 0, 'door to the awake room is shown');
    assert.equal(bc.cameraFilter & 1, 1, 'door between two previews is hidden');
    assert.equal(d.wake('b'), true);
    assert.equal(bc.cameraFilter, 0, 'waking b shows its far door (one side awake)');
});

test('an object near a kept door (topper, sloped-door cut) is kept with it', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    const door = add({ x: 100, y: 50, doorProperties: { roomId: 'a', connectedRoom: 'b' } });
    win.rooms.b.doorSprites = [door];
    const topper = add({ x: 110, y: 40 });
    const far = add({ x: 180, y: 50 });
    d.endBuild('b');
    assert.equal(topper.cameraFilter, 0);
    assert.equal(far.cameraFilter & 1, 1);
});

test('a late NPC sprite is caught by the added-to-scene queue and sweep, by its NPC room', () => {
    const { win, add, listeners } = world();
    const d = createRoomDormancy({ win });
    win.npcManager.npcs.set('guard', { id: 'guard', roomId: 'b', npcType: 'person' });
    d.beginBuild('b');
    d.endBuild('b');
    const late = add({ x: 0, y: 0, npcId: 'guard' });   // position is not yet set when added
    listeners.addedtoscene.forEach(f => f(late));
    assert.equal(d.sweep(), 1);
    assert.equal(late.cameraFilter & 1, 1);
});

test('R3 M3: endBuild wakes at once when a door to an awake room is open, and when a wake was requested', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    const door = add({ x: 100, y: 50, doorProperties: { roomId: 'a', connectedRoom: 'b', open: true } });
    win.rooms.b.doorSprites = [door];
    const inB = add({ x: 150, y: 50 });
    assert.equal(d.endBuild('b'), true);
    assert.equal(d.isDormant('b'), false);
    assert.equal(inB.cameraFilter, 0, 'nothing was hidden');
    assert.deepEqual(win.roomPreload.cleared, ['b']);

    win.rooms.c = { position: { x: 200, y: 0 }, layers: {}, objects: {}, doorSprites: [] };
    d.beginBuild('c');
    d.requestWake('c');   // asked for while it builds
    assert.equal(d.endBuild('c'), true);
    assert.equal(d.isDormant('c'), false);
});

test('wake unfilters, clears the flag, bumps reach and calls onRoomWoken', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    const woken = [];
    win.npcManager.onRoomWoken = (id) => woken.push(id);
    d.beginBuild('b');
    const inB = add({ x: 150, y: 50 });
    d.endBuild('b');
    assert.equal(d.wake('b'), true);
    assert.equal(inB.cameraFilter, 0);
    assert.equal(win.rooms.b.dormant, undefined);
    assert.deepEqual(woken, ['b']);
    assert.equal(win.roomPreload.bumped, 1);
    assert.equal(d.wake('b'), false, 'a second wake does nothing');
});

test('wakeOnLoad: a player join wakes, an NPC opener does not', () => {
    const { win } = world();
    const d = createRoomDormancy({ win });
    d.beginBuild('b'); d.endBuild('b');
    assert.equal(d.wakeOnLoad('b', { by: 'npc' }), false);
    assert.equal(d.isDormant('b'), true);
    assert.equal(d.wakeOnLoad('b', { by: 'player' }), true);
});

test('reconcile is deferred during a dormant build and runs at wake', () => {
    const { win } = world();
    const calls = [];
    win.objectivesManager = { reconcileRoomObjects: (data) => calls.push(data.id) };
    const d = createRoomDormancy({ win });
    assert.equal(d.deferReconcile('a', { id: 'a' }), false, 'an ordinary room reconciles at once');
    d.beginBuild('b');
    assert.equal(d.deferReconcile('b', { id: 'b' }), true);
    d.endBuild('b');
    assert.deepEqual(calls, []);
    d.wake('b');
    assert.deepEqual(calls, ['b']);
});

test('isNpcDormant: person NPCs of a dormant room; phone-type and runWhilePreviewed are exempt', () => {
    const { win } = world();
    const d = createRoomDormancy({ win });
    win.npcManager.npcs.set('p', { id: 'p', roomId: 'b', npcType: 'person' });
    win.npcManager.npcs.set('ph', { id: 'ph', roomId: 'b', npcType: 'phone' });
    win.npcManager.npcs.set('rw', { id: 'rw', roomId: 'b', npcType: 'person', runWhilePreviewed: true });
    win.npcManager.npcs.set('own', { id: 'own', roomId: 'a', npcType: 'person' });
    d.beginBuild('b'); d.endBuild('b');
    assert.equal(d.isNpcDormant('p'), true);
    assert.equal(d.isNpcDormant('ph'), false);
    assert.equal(d.isNpcDormant('rw'), false);
    assert.equal(d.isNpcDormant('own'), false);
    assert.equal(d.isNpcDormant('nobody'), false);
    win.gameScenario.runWhilePreviewed = true;
    assert.equal(d.isNpcDormant('p'), false, 'the scenario switch exempts everyone');
});

test('n1: discardRoom destroys what the failed room made and forgets it', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    const layer = add({ x: 150, y: 50 });
    const sprite = add({ x: 160, y: 50 });
    win.rooms.b.layers = { L: layer };
    win.rooms.b.npcSprites = [sprite];
    win.rooms.b.buildFailed = true;
    d.endBuild('b');
    assert.equal(d.discardRoom('b') >= 2, true);
    assert.equal(layer.destroyed, true);
    assert.equal(sprite.destroyed, true);
    assert.equal(d.isDormant('b'), false);
    assert.equal(d.isFiltered(layer), false);
});

test('n4: pacer reset frees the slot and releases waiters as stale', async () => {
    const run = [];
    const p = createPacer({ schedule: (fn) => run.push(fn) });
    const first = p.acquire(() => false, 'x');
    run.shift()();
    const rel = await first;
    assert.equal(p.held, true);
    const waiter = p.acquire(() => false, 'y');
    p.reset();
    assert.equal(p.held, false);
    assert.equal((await waiter).stale, true);
    rel();   // the old release must not free a later hold
    const next = p.acquire(() => false, 'z');
    run.shift()();
    await next;
    assert.equal(p.held, true);
    rel();
    assert.equal(p.held, true, 'a stale release leaves the new hold alone');
});

test('n4: roomPreload.reset clears the pacer queue', async () => {
    const run = [];
    const rp = createRoomPreload({ win: { location: { search: '' }, gameScenario: { roomPreload: true } }, pacerOptions: { schedule: (fn) => run.push(fn) } });
    const waiting = rp.acquireBuildSlot(() => false, 'x');
    rp.reset();
    assert.equal((await waiting).stale, true);
});

test('n5: only a player join promotes a build', () => {
    const rp = createRoomPreload({ win: { location: { search: '' }, gameScenario: { roomPreload: true } }, pacerOptions: { schedule: () => {} } });
    rp.acquireBuildSlot(() => false, 'x');
    assert.equal(rp.promoteBuild('x', { byPlayer: false }), false);
    assert.equal(rp.isUrgent('x'), false);
    assert.equal(rp.promoteBuild('x'), true);
    assert.equal(rp.isUrgent('x'), true);
});

test('n1: previewFrom does not count a build-failed room as done', async () => {
    const win = { location: { search: '' }, gameScenario: { roomPreload: true, startRoom: 'hub', rooms: { hub: { connections: { north: 'r1' } }, r1: { connections: { south: 'hub' } } } }, rooms: { hub: {} } };
    const rp = createRoomPreload({ win });
    const out = await rp.previewFrom(['hub'], { load: async (id) => { win.rooms[id] = { buildFailed: true }; } });
    assert.deepEqual(out.loaded, []);
});
