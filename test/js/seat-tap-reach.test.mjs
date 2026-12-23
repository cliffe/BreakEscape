// A tapped chair behind a desk (BL1 chair tap): the walk ends at a stand the player can get on
// from, or a line says the seat can't be reached. Real seating.js and seat-box.js, fake bodies.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const seating = await import('../../public/break_escape/js/systems/seating.js');

const solid = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h, enable: true, immovable: true,
    physicsType: 1, gameObject: {} });
const iter = list => ({ iterate(fn) { list.forEach(fn); } });

/** A swivel chair whose castor centre is (109, 135), with `statics` round it. */
function chairIn(statics) {
    const scene = { physics: { world: { staticBodies: iter(statics), bodies: iter([]) } } };
    const chair = { scene, isSwivelChair: true, originalTexture: 'chair-exec-rotate1', texture: { key: 'chair-exec-rotate1' }, x: 90, y: 100, width: 38, height: 64,
        displayOriginX: 0, displayOriginY: 0, scaleX: 1, scaleY: 1, active: true,
        body: { enable: true, width: 18, height: 8, offset: { x: 10, y: 31 } } };
    assert.equal(seating.seatSpec(chair)?.kind, 'swivel');
    return chair;
}
const AIM = { x: 109, y: 135 };
const DESK = () => solid(70, 145, 80, 10);          // south of the chair
const IN_FRONT = { x: 109, y: 163 };                // across the desk
const BEHIND = { x: 109, y: 115 };                  // the open side

test('mountApproachClear: the sweep must get within reach of the mount target', () => {
    const q = { from: { x: 0, y: 0 }, target: { x: 30, y: 0 }, block: { w: 18, h: 8 }, reach: 6 };
    assert.equal(seating.mountApproachClear(q, () => 30), true);
    assert.equal(seating.mountApproachClear(q, () => 24), true);
    assert.equal(seating.mountApproachClear(q, () => 23), false);
    assert.equal(seating.mountApproachClear({ ...q, target: { x: 4, y: 0 } }, () => 0), true, 'already within reach');
});

test('canMountFrom: a desk between the feet and the chair blocks it, the other side does not', () => {
    const chair = chairIn([DESK()]);
    assert.deepEqual(seating.seatApproach(chair, IN_FRONT).target, AIM);
    assert.equal(seating.canMountFrom(chair, IN_FRONT), false);
    assert.equal(seating.canMountFrom(chair, IN_FRONT, { standClear: false }), false);
    assert.equal(seating.canMountFrom(chair, BEHIND), true);
});

test('canMountFrom: a stand inside the chair is refused, unless the player is already there', () => {
    const chair = chairIn([]);
    const beside = { x: 122, y: 135 };
    assert.equal(seating.canMountFrom(chair, beside), false);
    assert.equal(seating.canMountFrom(chair, beside, { standClear: false }), true);
});

test('pickSeatStand: the usual stand when it passes, else the reachable cell, else null', () => {
    const chair = chairIn([DESK()]);
    const ok = p => seating.canMountFrom(chair, p);
    const asked = [];
    const io = found => ({ ok, reachable: (feet, aim, accept) => { asked.push([feet, aim]); return found.find(accept) || null; } });
    const feet = { x: 200, y: 200 };
    assert.equal(seating.pickSeatStand({ feet, aim: AIM, stand: BEHIND }, io([])), BEHIND);
    assert.equal(asked.length, 0);
    assert.equal(seating.pickSeatStand({ feet, aim: AIM, stand: IN_FRONT }, io([IN_FRONT, BEHIND])), BEHIND);
    assert.deepEqual(asked, [[feet, AIM]]);
    assert.equal(seating.pickSeatStand({ feet, aim: AIM, stand: IN_FRONT }, io([IN_FRONT])), null);
});

/** Run the queued sit for `ms` with the player still at `feet`; returns the lines said and sits tried. */
function queued({ walking, inRange = false, statics = [], feet = IN_FRONT }) {
    const chair = chairIn(statics);
    const said = [];
    let tried = 0;
    let now = 1000;
    const realNow = Date.now;
    Date.now = () => now;
    // trySit reads seatSpec then window.player.body; the texture getter counts the call
    const player = { x: feet.x, y: feet.y, displayOriginX: 0, displayOriginY: 0, scaleX: 1, scaleY: 1,
        body: { velocity: { x: 0, y: 0 }, offset: { x: 0, y: 0 }, width: 0, height: 0 } };
    Object.assign(window, { player, chairs: [], rooms: {}, gameAlert: m => said.push(m),
        isObjectInInteractionRange: () => inRange });
    const api = {
        said, chair,
        get tried() { return tried; },
        run(ms) { for (let t = 0; t < ms; t += 50) { now += 50; seating.afterPlayerMovement(); } },
        done() { seating.cancelPendingSit(); Date.now = realNow; }
    };
    // A seat with every place taken: trySit handles it and does nothing else, so a try is seen by it
    chair.seatedBy = null;
    Object.defineProperty(chair, 'seatedBy', { get() { tried++; return 'npc'; } });
    seating.queueSit(chair, walking ? { walking } : {});
    return api;
}

test('a walk that ended out of reach says so, once', () => {
    const q = queued({ walking: () => false });
    try {
        q.run(300);
        assert.deepEqual(q.said, []);
        q.run(600);
        assert.deepEqual(q.said, [seating.SEAT_UNREACHABLE]);
        assert.equal(q.tried, 0);
    } finally { q.done(); }
});

test('no line while the walk is still under way', () => {
    const q = queued({ walking: () => true });
    try {
        q.run(2000);
        assert.deepEqual(q.said, []);
    } finally { q.done(); }
});

test('in range across a desk, the walk round is waited for, not tried from the wrong side', () => {
    let walking = true;
    const q = queued({ walking: () => walking, inRange: true, statics: [DESK()] });
    try {
        q.run(600);
        assert.equal(q.tried, 0);
        walking = false;            // ended short, still blocked: tried, so the mount says its line
        q.run(600);
        assert.equal(q.tried, 1);
    } finally { q.done(); }
});

test('in range with the way clear, sits at once', () => {
    const q = queued({ walking: () => true, inRange: true, feet: BEHIND });
    try {
        q.run(200);
        assert.equal(q.tried, 1);
    } finally { q.done(); }
});
