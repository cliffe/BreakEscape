// systems/room-dormancy.js and the S2 R2 fixes in room-preload.js (S3a).
// Run with: node --test test/js/room-dormancy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('a scene-wide object (the light map) is not hidden with, or destroyed with, the room under its corner', () => {
    const { win, add, listeners } = world();
    const d = createRoomDormancy({ win });
    const map = add({ x: 150, y: 50, sceneWide: true });
    d.beginBuild('b');
    const late = add({ x: 150, y: 50, sceneWide: true });
    const prop = add({ x: 150, y: 50 });
    for (const o of [late, prop]) listeners.addedtoscene[0](o);
    assert.equal(d.sweep(), 1, 'the queue hides the prop only');
    d.endBuild('b');
    assert.equal(prop.cameraFilter & 1, 1, 'a prop at the same point is hidden');
    assert.equal(map.cameraFilter, 0, 'found by the scan');
    assert.equal(late.cameraFilter, 0, 'found by the added-to-scene queue');
    d.discardRoom('b');
    assert.equal(prop.destroyed, true);
    assert.equal(map.destroyed, false);
});

test('where stacked rooms overlap, the awake room owns the point even if the sleeping room was built first', () => {
    const { win, add } = world();
    // n sits above s and shares its top 64 px; n is listed first
    win.rooms = { n: { position: { x: 0, y: 0 }, layers: {}, objects: {}, doorSprites: [] }, s: { position: { x: 0, y: 36 }, layers: {}, objects: {}, doorSprites: [] } };
    win.roomOwnsPoint = (id, x, y) => { const p = win.rooms[id].position; return x >= p.x && x <= p.x + 100 && y >= p.y && y <= p.y + 100; };
    const d = createRoomDormancy({ win });
    d.beginBuild('n');
    const floor = add({ x: 0, y: 36 }), clock = add({ x: 50, y: 60 }), north = add({ x: 50, y: 10 });
    d.endBuild('n');
    assert.equal(floor.cameraFilter, 0, 'the awake room keeps its floor');
    assert.equal(clock.cameraFilter, 0, 'and what hangs on its back wall');
    assert.equal(north.cameraFilter & 1, 1, 'the sleeping room is still hidden');
});

test('the lighting system marks its light map as scene-wide', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/lighting.js', import.meta.url), 'utf8');
    assert.match(src, /this\.lightMap = scene\.add\.renderTexture\([\s\S]{0,400}this\.lightMap\.sceneWide = true/);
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

// ---- S3a R1 fixes (M6, M7) ----

test('M6: a failed preview build leaves nothing dormant, and a normal load afterwards is awake and visible', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    win.npcManager.npcs.set('val', { id: 'val', roomId: 'b', npcType: 'person' });
    d.beginBuild('b');
    const inB = add({ x: 150, y: 50 });
    win.rooms.b.buildFailed = true;
    assert.equal(d.endBuild('b'), false, 'a failed build is not parked');
    assert.equal(d.isDormant('b'), false);
    assert.equal(d.isBuilding('b'), false);
    assert.equal(d.isNpcDormant('val'), false, 'its NPCs are awake');
    assert.equal(win.rooms.b.dormant, undefined);
    // a normal load of the same room afterwards: a fresh room record, built and left awake
    win.rooms.b = { position: { x: 100, y: 0 }, layers: {}, objects: {}, doorSprites: [] };
    const fresh = add({ x: 160, y: 60 });
    assert.equal(fresh.cameraFilter, 0, 'visible');
    assert.equal(d.isNpcDormant('val'), false);
    assert.equal(inB.cameraFilter, 0, 'the failed build was never filtered');
});

test('M6: abort on an early return clears building and dormant for the room', () => {
    const { win } = world();
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    assert.equal(d.isBuilding('b'), true);
    d.abort('b');
    assert.equal(d.isBuilding('b'), false);
    assert.equal(d.isDormant('b'), false);
    assert.ok(win.roomPreload.cleared.includes('b'), 'the preview record is cleared');
});

test('M7: discardRoom calls pathfinding.removeRoom and lighting.unregisterRoom, and gives shared doors back to a twin', () => {
    const { win, add } = world();
    const calls = [];
    win.pathfindingManager = { removeRoom: (id) => calls.push(['path', id]) };
    win.lightingSystem = { unregisterRoom: (id) => calls.push(['light', id]) };
    win.restoreSuppressedTwin = (sprite, others) => calls.push(['twin', sprite.tag, Object.keys(others).sort().join(',')]);
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    const door = add({ x: 150, y: 50, tag: 'door-b' });
    win.rooms.b.doorSprites = [door];
    d.endBuild('b');
    d.discardRoom('b');
    assert.equal(door.destroyed, true);
    assert.deepEqual(calls, [['twin', 'door-b', 'a'], ['path', 'b'], ['light', 'b']], 'twin restored before destroy, with the room itself left out');
});

test('an object that names its room stays drawn over a sleeping neighbour, and sleeps with its own room', () => {
    const { win, add } = world();
    const d = createRoomDormancy({ win });
    d.beginBuild('b');
    const spot = add({ x: 110, y: 50, dormancyRoom: 'a', interactable: true, scenarioData: { type: 'body_search' } });
    const plain = add({ x: 110, y: 50, interactable: true, scenarioData: { type: 'notes' } });
    const named = add({ x: 50, y: 50, dormancyRoom: 'b' });
    d.endBuild('b');
    assert.equal(spot.cameraFilter, 0);
    assert.equal(plain.cameraFilter & 1, 1);
    assert.equal(named.cameraFilter & 1, 1);
});
