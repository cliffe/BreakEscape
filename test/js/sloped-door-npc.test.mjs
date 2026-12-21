// The guard of scenarios/test_sloped_door after a page reload: his next route room (room_b) is not loaded until the
// player opens the doorway, so transitionToNextRoom stands him and retries in 2 s, whatever the door style (the
// door-side tests of the same bug are at the end of sloped-door.test.mjs). Real NPCBehavior.transitionToNextRoom.
// Run with: node test/js/sloped-door-npc.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.Phaser = globalThis.Phaser || mk({ Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
const npcb = await import(join(js, 'systems/npc-behavior.js'));
console.log = () => {}; console.warn = () => {}; console.error = () => {};

// The guard's stall after a reload: the next route room is not loaded, whatever the door style.
function routeWalker(loadedRooms, roomData = {}) {
    window.rooms = Object.fromEntries(loadedRooms.map(r => [r, roomData[r] || {}]));
    const self = {
        npcId: 'south_guard', roomId: 'room_a', _openSideDoorToward: npcb.NPCBehavior.prototype._openSideDoorToward, _pathRetryAfter: 0, patrolTarget: { x: 1, y: 1 }, currentPath: [1], pathFollowingActive: true,
        config: { patrol: { route: [{ room: 'room_a', waypoints: [{ x: 8, y: 3 }] }, { room: 'room_b', waypoints: [{ x: 2, y: 3 }] }], currentSegmentIndex: 0, waypointIndex: 1 } },
        clockNow: () => 1000, halted: 0, chosen: 0,
        _haltForRoute() { this.halted++; },
        chooseNewPatrolTarget() { this.chosen++; }
    };
    npcb.NPCBehavior.prototype.transitionToNextRoom.call(self, 0);
    return self;
}

test('route walker: with room_b not loaded (a reload, the player has not opened it) he stands and retries', () => {
    const w = routeWalker(['room_a']);
    assert.equal(w.config.patrol.currentSegmentIndex, 0, 'still on room_a');
    assert.equal(w.chosen, 0, 'no leg chosen');
    assert.equal(w._pathRetryAfter, 3000, 'retries in 2 s');
    assert.equal(w.patrolTarget, null);
});

test('route walker: with room_b loaded he moves on to its first waypoint', () => {
    const w = routeWalker(['room_a', 'room_b']);
    assert.equal(w.config.patrol.currentSegmentIndex, 1);
    assert.equal(w.config.patrol.waypointIndex, 0);
    assert.equal(w.chosen, 1);
});

// ---- the shut sd2 leaf (a reload puts every leaf back at frame 0 with its body on) ----
// The route leg is planned on the world grid, and a shut leaf's body blocks it, so the guard stood at his last
// waypoint for ever (live game 23675). transitionToNextRoom swings a shut, unlocked sloped leaf open first.
const leaf = (over = {}) => ({ active: true, frame: 0, body: { enable: true }, doorProperties: { sloped: true, isSideDoor: true, connectedRoom: 'room_b', open: false, locked: false, ...over } });
function reloadedGuard({ doorSprites, rooms = ['room_a', 'room_b'], hook } = {}) {
    const opened = [];
    window.openDoorForNpc = hook || ((s, id) => { opened.push([s, id]); return true; });
    const w = routeWalker(rooms, { room_a: { doorSprites } });
    w.opened = opened;
    return w;
}

test('route walker after a reload: a shut unlocked sloped leaf into the next room is opened for him, then he plans the leg', () => {
    const l = leaf();
    const w = reloadedGuard({ doorSprites: [l] });
    assert.deepEqual(w.opened.map(([s, id]) => [s === l, id]), [[true, 'south_guard']]);
    assert.equal(w.config.patrol.currentSegmentIndex, 1);
    // the leg is planned after openDoor's 250 ms grid rebuild, not into a null path and a 2 s pause
    assert.equal(w.chosen, 0, 'not planned this tick');
    assert.equal(w._pathRetryAfter, 1300, 'planned 300 ms on');
    assert.equal(w.patrolTarget, null);
});

test('route walker: a refused leaf (locked: the real refusal of doors.js 1572) plans the leg at once, as before', () => {
    const locked = leaf({ locked: true });
    let asked = 0;
    // mirrors openDoorForNpc: props.locked without a pass hook is a refusal, an open leaf is skipped
    const hook = (s) => { asked++; if (s.doorProperties.locked || s.doorProperties.open) return false; s.doorProperties.open = true; return true; };
    const w = reloadedGuard({ doorSprites: [locked], hook });
    assert.equal(asked, 1, 'asked once');
    assert.equal(locked.doorProperties.open, false, 'the locked leaf stays shut');
    assert.equal(w.chosen, 1, 'no settle delay: nothing opened, so the leg is planned now (a wrongly accepted refusal would defer it)');
    assert.equal(w._pathRetryAfter, 0);
    // and the same hook on an unlocked leaf does open it and defers the plan, so this test can tell the two apart
    const free = leaf();
    const w2 = reloadedGuard({ doorSprites: [free], hook });
    assert.equal(free.doorProperties.open, true);
    assert.equal(w2.chosen, 0);
});

test('route walker: an open door, a door to another room, a north/south door and no door sprites are not touched', () => {
    for (const sprites of [[leaf({ open: true })], [leaf({ connectedRoom: 'room_c' })], [leaf({ isSideDoor: false, sloped: false })], [leaf({ isSideDoor: false })], []]) {
        const w = reloadedGuard({ doorSprites: sprites });
        assert.equal(w.opened.length, 0);
        assert.equal(w.chosen, 1, 'the leg is still planned, as before');
    }
});

test('route walker: a shut, unlocked FLAT east/west door is opened for him too (commit B)', () => {
    const flat = leaf({ sloped: false });
    const w = reloadedGuard({ doorSprites: [flat] });
    assert.equal(w.opened.length, 1);
    assert.equal(w._pathRetryAfter, 1300);
});

test('route walker: with the next room not loaded no leaf is opened (the retry comes first)', () => {
    const w = reloadedGuard({ doorSprites: [leaf()], rooms: ['room_a'] });
    assert.equal(w.opened.length, 0);
    assert.equal(w._pathRetryAfter, 3000);
});

// Depth table (sloped-door depth plan, test 9): the real NPCBehavior.updateDepth and the player formula
// (core/player.js updatePlayerDepth: y + height*scaleY/2 - 6, plus 0.5) against slopedDoorDepths. Depth line = visible feet + 6.
const dsMod = await import(join(js, 'systems/door-styles.js'));
const WALL_OFFSET = 0.2;
function npcDepth(feetLine, padding, displayHeight) {
    const sprite = { y: feetLine - displayHeight / 2 + (padding === undefined ? 0 : padding - 6), displayHeight, body: {}, _paddingBottom: padding, setDepth(d) { this.depth = d; } };
    npcb.NPCBehavior.prototype.updateDepth.call({ sprite });
    return sprite.depth;
}
const playerDepth = (feetLine, height, scaleY) => (feetLine - (height * scaleY) / 2 + 6) + (height * scaleY) / 2 - 6 + 0.5;

test('depth table: NPC updateDepth gives line + 0.5 at padding 6, -1 and 5, and an unset padding', () => {
    for (const [pad, h] of [[6, 80], [-1, 96], [5, 128], [undefined, 80]]) {
        for (const line of [100, 250.25]) assert.equal(npcDepth(line, pad, h), line + 0.5, `padding ${pad} height ${h}`);
    }
    assert.equal(playerDepth(250, 128, 1.5), 250.5);
});

test('depth table: a figure sorts over the leaf, under the cut and square from the north frame edge to the south edge', () => {
    const doorY = 400;
    const d = dsMod.slopedDoorDepths(doorY);
    for (const [name, make] of [['npc 6', (l) => npcDepth(l, 6, 80)], ['npc -1', (l) => npcDepth(l, -1, 96)], ['npc 5', (l) => npcDepth(l, 5, 128)], ['player', (l) => playerDepth(l, 128, 1)]]) {
        for (const line of [doorY - 2, doorY + 12]) {
            const f = make(line);
            assert.ok(d.leaf < f && f < d.cut, `${name} at ${line - doorY}: leaf < figure < cut`);
            assert.ok(f < d.square, `${name} at ${line - doorY}: under the square`);
        }
        for (const line of [doorY + 30, doorY + 60]) {
            const f = make(line);
            assert.ok(d.cut < f && d.square < f, `${name} at +${line - doorY}: over the cut and square`);
        }
    }
});

test('depth table: a figure north of the gap sorts over the north wall layer and under the leaf', () => {
    const doorY = 400; const roomWorldY = 0;
    const d = dsMod.slopedDoorDepths(doorY);
    const f = npcDepth(doorY - 20, 6, 80);
    assert.ok(f > roomWorldY + WALL_OFFSET, 'over the north wall layer');
    assert.ok(f < d.leaf, 'under the leaf');
    assert.ok(npcDepth(doorY - 2, 6, 80) > d.leaf, 'at the gap it is over the leaf');
});

test('depth table: both column edges of the gap keep the same ordering (the depths do not depend on x)', () => {
    const d1 = dsMod.slopedDoorDepths(320); const d2 = dsMod.slopedDoorDepths(416);
    assert.equal(d2.leaf - d1.leaf, 96); assert.equal(d2.cut - d1.cut, 96); assert.equal(d2.square, d2.cut);
});
