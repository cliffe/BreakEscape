// A member knocked out on the strip behind a south room's back wall (the lodge, foyer above the porch) could not be
// searched by tap, E or walking up until a reload. The strip is the north room's floor (roomIdAtFeet, the rule the
// reach check and the KO capture use), but a walker's own room comes from its whole map rect, first loaded room
// first (NPCBehavior.updateCurrentRoom), so with the porch loaded first the chaser's room read "porch". The search
// spot took that room, and sameRoomFrom refused every search from the foyer floor. The spot now takes the room the
// body fell in (the hostile state's koRoom), which is also the room a reload serves it in.
// Run with: node test/js/ko-search-strip-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || globalThis;
window.matchMedia = () => ({ matches: false });
window.eventDispatcher = { emit() {} };
for (const k of ['log', 'warn']) console[k] = () => {};

const { NPCBehavior } = await import('../../public/break_escape/js/systems/npc-behavior.js');
const walls = await import('../../public/break_escape/js/systems/interaction-walls.js');
const BS = await import('../../public/break_escape/js/systems/body-search.js');

// Foyer 10x10 tiles at (0,0); the porch 10x10 stacked below it with the usual two-row overlap (stacking height
// = height - 2 rows), so the porch's back wall covers foyer y 256..320. The porch loaded first.
const room = (x, y) => ({ position: { x, y }, map: { widthInPixels: 320, heightInPixels: 320, width: 10, height: 10, tileWidth: 32, tileHeight: 32 }, objects: {}, npcSprites: [] });
function world() {
    const rooms = { porch: room(0, 256), foyer: room(0, 0) };
    const roomBounds = new Map([
        ['porch', { worldX: 0, worldY: 256, mapWidth: 10, mapHeight: 10 }],
        ['foyer', { worldX: 0, worldY: 0, mapWidth: 10, mapHeight: 10 }]
    ]);
    return { rooms, roomBounds };
}

const scene = { textures: { exists: () => true }, add: { sprite(x, y) {
    const s = { x, y, width: 32, height: 32, originX: 0.5, originY: 0.5, active: true, visible: true,
        setOrigin() { return s; }, setInteractive() { return s; }, setDepth() { return s; }, destroy() {} };
    return s;
} } };

/** Knock out `id` with its feet at `feet`: the walker's room by the real updateCurrentRoom, koRoom by the real floor rule. */
function knockOut(w, id, feet, { koRoom = walls.roomIdAtFeet(feet.x, feet.y, w.rooms) } = {}) {
    const behaviour = { npcId: id, roomId: 'foyer', config: {}, pathfindingManager: { roomBounds: w.roomBounds }, npcBodyPos: () => feet };
    NPCBehavior.prototype.updateCurrentRoom.call(behaviour);
    const body = { npcId: id, x: feet.x, y: feet.y - 31, active: true, scene, _isNPC: true, body: { center: { ...feet } } };
    w.rooms[behaviour.roomId].npcSprites.push(body);
    const state = { isKO: true, koRoom, koX: feet.x, koY: feet.y };
    return { behaviour, body, state };
}

function install(w, people) {
    window.rooms = w.rooms;
    delete window.roomOwnsPoint;
    window.npcManager = { getNPC: (id) => ({ id, roomId: 'foyer', _sprite: people[id].body }) };
    window.npcHostileSystem = {
        isNPCKO: (id) => !!people[id],
        hasHostileState: (id) => !!people[id],
        getState: (id) => people[id].state
    };
    window.currentPlayerRoom = 'foyer';
    return BS.installBodySearch({
        isSearchable: (id) => !!people[id],
        search: () => {},
        label: (id) => `Search ${id}`,
        bodyRoom: (id) => people[id].behaviour.roomId,   // deduction-runtime.js npcRoomNow
        later: () => {}
    });
}

test('strip behind the porch wall: the walker reads porch, the floor rule reads foyer (the live fault)', () => {
    const w = world();
    const feet = { x: 160, y: 290 };
    const { behaviour } = knockOut(w, 'ded_a', feet);
    assert.equal(behaviour.roomId, 'porch', 'first loaded rect wins in the overlap');
    assert.equal(walls.roomIdAtFeet(feet.x, feet.y, w.rooms), 'foyer');
});

test('strip behind the porch wall: the spot is in the foyer, and the player beside the body can search it', () => {
    const w = world();
    const people = { ded_a: knockOut(w, 'ded_a', { x: 160, y: 290 }) };
    const h = install(w, people);
    const spot = h.place('ded_a');
    assert.ok(spot, 'a spot is laid');
    assert.equal(spot.roomId, 'foyer');
    assert.equal(w.rooms.foyer.objects[BS.spotId('ded_a')], spot);
    assert.equal(w.rooms.porch.objects[BS.spotId('ded_a')], undefined);
    // The player standing on the strip beside the body (feet in the foyer): tap, E and proximity all ask this
    const player = { x: 180, y: 270, body: { center: { x: 180, y: 292 }, halfHeight: 5 } };
    assert.equal(walls.sameRoomFrom(walls.playerFeet(player), spot), true);
    assert.equal(walls.interactionLineClear(player, spot), true);
    h.uninstall();
});

test('a body on open floor keeps the room it had (walker and floor rule agree)', () => {
    const w = world();
    const people = { ded_a: knockOut(w, 'ded_a', { x: 160, y: 160 }) };
    assert.equal(people.ded_a.behaviour.roomId, 'foyer');
    const h = install(w, people);
    assert.equal(h.place('ded_a').roomId, 'foyer');
    h.uninstall();
});

test('no fall room (an old save) or one not loaded: the caller\'s room as before', () => {
    const w = world();
    const people = { ded_a: knockOut(w, 'ded_a', { x: 160, y: 290 }, { koRoom: null }) };
    let h = install(w, people);
    assert.equal(h.place('ded_a').roomId, 'porch');
    h.uninstall();
    const w2 = world();
    const people2 = { ded_a: knockOut(w2, 'ded_a', { x: 160, y: 290 }, { koRoom: 'cellar' }) };
    h = install(w2, people2);
    assert.equal(h.place('ded_a').roomId, 'porch');
    h.uninstall();
});

test('leaving the foyer posts the search for a body on the strip', () => {
    const w = world();
    const people = { ded_a: knockOut(w, 'ded_a', { x: 160, y: 290 }) };
    window.rooms = w.rooms;
    window.npcManager = { getNPC: (id) => ({ id, roomId: 'foyer', _sprite: people[id].body }) };
    window.npcHostileSystem = { hasHostileState: () => true, getState: (id) => people[id].state };
    const searched = [];
    const h = BS.installBodySearch({
        isSearchable: (id) => !!people[id], search: (id, o) => searched.push([id, o.auto]),
        label: (id) => id, bodyRoom: (id) => people[id].behaviour.roomId, later: () => {}
    });
    h.place('ded_a');
    h.onRoomExited({ roomId: 'foyer' });
    assert.deepEqual(searched, [['ded_a', true]]);
    h.uninstall();
});
