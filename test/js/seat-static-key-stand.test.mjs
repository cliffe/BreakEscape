// A move key on a sofa or armchair (BL1 item 1). Tapped from the north, the hidden driver walks at the
// seat's foot, which is inside the seat's base, and stops behind it; Down then stood the player up
// behind the sofa, walking into the base. Now Down lands in front when that is free, else the
// nearest free side, behind only as the last resort; a key whose way is open from the driver
// (Left/Up from behind) works as before. Real seating.js and seat-box.js against fake bodies,
// with a rig that stops the player on static bodies the way Arcade does (the move is undone).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
const seating = await import('../../public/break_escape/js/systems/seating.js');

const iter = list => ({ iterate(fn) { list.forEach(fn); } });
const rect = (name, left, top, w, h) => ({ left, top, right: left + w, bottom: top + h, enable: true, immovable: true,
    physicsType: 1, gameObject: { name } });

// m01 reception (art branch): uni_sofa2 sprite 129,224 62 x 38, its base a map collision rect
// 131,250 58 x 12; the glass table in front of it 144..176 x 290..298. Place 0 is at x 150.
const SOFA = { x: 129, y: 224, w: 62, h: 38 };
const BASE = () => rect('sofa_base', 131, 250, 58, 12);
const TABLE = () => rect('glass_table', 144, 290, 32, 8);
const FOOT = { x: 150, y: 260 };   // the place's foot: chair.y + height - 2, inside the base

function dynBody(go, ox, oy, w, h) {
    const b = {
        gameObject: go, offset: { x: ox, y: oy }, width: w, height: h, enable: true, immovable: false, physicsType: 0,
        velocity: { x: 0, y: 0 }, checkCollision: { none: false },
        position: { x: 0, y: 0, copy(p) { this.x = p.x; this.y = p.y; } },
        prev: { copy() {} }, prevFrame: { copy() {} },
        get left() { return this.position.x; }, get top() { return this.position.y; },
        get right() { return this.position.x + this.width; }, get bottom() { return this.position.y + this.height; },
        setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; },
        setSize(nw, nh) { this.width = nw; this.height = nh; },
        setOffset(x, y) { this.offset.x = x; this.offset.y = y; },
        reset(x, y) { go.x = x; go.y = y; },
        updateFromGameObject() { this.position.x = go.x + this.offset.x; this.position.y = go.y + this.offset.y; },
        updateCenter() {}
    };
    b.updateFromGameObject();
    return b;
}

/** A player sat on the sofa from `approach` (north of it by default), with `statics` round it. */
function rig({ statics = [BASE(), TABLE()], approach = { x: 150, y: 220 }, floor = { y: 0, h: 12 } } = {}) {
    const fakeImg = () => { const o = { texture: { key: 'x' }, frame: { name: '' }, depth: 0, x: 0, y: 0,
        anims: { stop() {} }, play() {}, setOrigin() { return o; }, setVisible(v) { o.visible = v; return o; }, setAlpha() { return o; },
        setDepth(d) { o.depth = d; return o; }, setPosition(x, y) { o.x = x; o.y = y; return o; }, setCrop() { return o; },
        setTexture() { return o; }, setFrame(n) { o.frame.name = n; return o; }, destroy() { o.destroyed = true; } }; return o; };
    const dynamics = [];
    const scene = {
        time: { delayedCall() {}, now: 0 },
        physics: { world: { staticBodies: iter(statics), bodies: iter(dynamics) } },
        add: { sprite: () => fakeImg(), image: () => fakeImg() },
        textures: { exists: () => false }
    };
    const chair = { scene, texture: { key: 'uni_sofa2' }, x: SOFA.x, y: SOFA.y, width: SOFA.w, height: SOFA.h,
        depth: 1, active: true, visible: true, objectId: 'reception_uni_sofa2_1' };
    const player = { x: 0, y: 0, displayOriginX: 0, displayOriginY: 0, scaleX: 1, scaleY: 1, visible: true, depth: 0,
        texture: { key: 'rig_player' }, frame: { name: 'idle' }, direction: 'down',
        anims: { isPlaying: false, stop() {}, play() {}, animationManager: { exists: () => false } },
        setVisible(v) { this.visible = v; }, setDepth(d) { this.depth = d; } };
    player.body = dynBody(player, 31, 60, 18, 10);
    dynamics.push(player.body);
    const feet = () => ({ x: player.x + player.body.offset.x + player.body.width / 2, y: player.y + player.body.offset.y + player.body.height / 2 });
    const f0 = feet();
    player.x += approach.x - f0.x; player.y += approach.y - f0.y; player.body.updateFromGameObject();
    const hits = () => { const b = player.body; return statics.some(s => s.enable && b.right > s.left && b.left < s.right && b.bottom > s.top && b.top < s.bottom); };
    const saved = {};
    for (const k of ['player', 'game', 'gameAlert', 'rooms']) saved[k] = window[k];
    Object.assign(window, { player, game: { textures: { get: () => ({ has: () => true }) } }, gameAlert() {},
        rooms: { reception: { position: { x: 0, y: floor.y }, map: { width: 10, height: floor.h, tileWidth: 32, tileHeight: 32 } } } });
    const r = {
        chair, player, feet, statics,
        /** Frames: seating's own update, the player moved by its velocity and stopped by any static body, place(). */
        run(n = 120, walk = null) {
            for (let i = 0; i < n; i++) {
                if (walk) player.body.setVelocity(walk.x * 150, walk.y * 150);
                seating.afterPlayerMovement();
                const ox = player.x, oy = player.y;
                player.x += player.body.velocity.x / 60; player.y += player.body.velocity.y / 60;
                player.body.updateFromGameObject();
                if (hits()) { player.x = ox; player.y = oy; player.body.updateFromGameObject(); }
                seating.place();
            }
        },
        restore() { if (seating.isSeated()) seating.standUp(null, { step: false }); for (const [k, v] of Object.entries(saved)) window[k] = v; }
    };
    assert.equal(seating.trySit(chair), true);
    r.run();
    assert.equal(seating.isMounting(), false, 'on the sofa');
    assert.equal(seating.isSeated(), true);
    return r;
}

const clearOf = (f, statics) => statics.every(s => !(f.x + 9 > s.left && f.x - 9 < s.right && f.y + 5 > s.top && f.y - 5 < s.bottom));

test('the cause: tapped from the north, the driver ends behind the sofa base', () => {
    const r = rig();
    try {
        const f = r.feet();
        assert.equal(f.x, 150);
        assert.ok(f.y + 3 <= 250 && f.y > 240, `driver behind the base, feet ${f.y}`);
    } finally { r.restore(); }
});

test('Down with the front free: the player stands just in front of the sofa and can walk on down', () => {
    const r = rig();
    try {
        seating.onMoveIntent({ x: 0, y: 1 });
        assert.equal(seating.isSeated(), false);
        const f = r.feet();
        assert.deepEqual(f, { x: 150, y: 268 }, 'south of the base (bottom 262), not behind it');
        assert.ok(clearOf(f, r.statics));
        assert.equal(window.seating.lastStand.via, 'key-south');
        r.run(4, { x: 0, y: 1 });
        assert.ok(r.feet().y > 268, 'Down keeps walking');
    } finally { r.restore(); }
});

test('Down with something right in front: the nearest free side, never behind', () => {
    const block = rect('crate', 120, 262, 80, 20);   // under the whole base and past both ends
    const r = rig({ statics: [BASE(), block] });
    try {
        seating.onMoveIntent({ x: 0, y: 1 });
        const f = r.feet();
        assert.ok(f.y >= 250, `not behind the base: ${f.x},${f.y}`);
        assert.ok(f.x <= 131 - 9 || f.x >= 189 + 9, `beside the base: ${f.x},${f.y}`);
        assert.ok(clearOf(f, r.statics));
        assert.match(window.seating.lastStand.via, /^key-(east|west)$/);
        const side = f.x < 150 ? -1 : 1;
        r.run(4, { x: side, y: 0 });
        assert.notEqual(r.feet().x, f.x, 'the player can walk away');
    } finally { r.restore(); }
});

test('front and both sides shut: behind, the last resort; nothing free at all: the driver stays', () => {
    const walls = () => [BASE(), rect('front', 100, 262, 120, 40), rect('west', 100, 200, 31, 62), rect('east', 189, 200, 31, 62)];
    let r = rig({ statics: walls() });
    try {
        seating.onMoveIntent({ x: 0, y: 1 });
        const f = r.feet();
        assert.ok(f.y + 5 <= 250, `behind the base: ${f.x},${f.y}`);
        assert.ok(clearOf(f, r.statics));
        assert.match(window.seating.lastStand.via, /^key-north/, 'a back diagonal or straight back');
    } finally { r.restore(); }
    // Behind shut too (a wall right at the driver's back): no spot, the driver's own place
    r = rig({ statics: [...walls(), rect('back', 100, 200, 120, 40)], approach: { x: 150, y: 245 } });
    try {
        const at = r.feet();
        window.seating.lastStand = null;
        seating.onMoveIntent({ x: 0, y: 1 });
        assert.equal(seating.isSeated(), false);
        assert.deepEqual(r.feet(), at, 'stays where the driver was');
        assert.equal(window.seating.lastStand, null);
    } finally { r.restore(); }
});

test('the front lies in another room: a side instead (never a spot past the room\'s floor)', () => {
    // The room's floor ends at y 270 (map 9 tiles at y -18): the front spot (box to 273) is outside it
    const r = rig({ floor: { y: -18, h: 9 } });
    try {
        seating.onMoveIntent({ x: 0, y: 1 });
        const f = r.feet();
        assert.ok(f.y + 5 <= 270, `inside the floor: ${f.x},${f.y}`);
        assert.ok(f.y >= 250 && (f.x <= 122 || f.x >= 198), `beside the base: ${f.x},${f.y}`);
    } finally { r.restore(); }
});

test('Left and Up from behind work as today: the player stands where the driver is', () => {
    for (const key of [{ x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: -1 }]) {
        const r = rig();
        try {
            const at = r.feet();
            seating.onMoveIntent(key);
            assert.equal(seating.isSeated(), false);
            assert.deepEqual(r.feet(), at, `key ${JSON.stringify(key)}: no move`);
        } finally { r.restore(); }
    }
});

test('a tap (no direction) is unchanged: the player stands where the driver is', () => {
    const r = rig();
    try {
        const at = r.feet();
        seating.onMoveIntent();
        assert.equal(seating.isSeated(), false);
        assert.deepEqual(r.feet(), at);
    } finally { r.restore(); }
});

test('pickStaticKeySpot: order is key way, then 45/90/135 either side, the seat\'s back last', () => {
    const tried = [];
    const io = { blocked: () => true, boxClear: () => false, lineClear: () => true, sameRoom: () => true };
    const spy = { ...io, boxClear: (x, y) => { const d = seating.compassToward(Math.round(x - FOOT.x), Math.round(y - FOOT.y));
        if (!tried.includes(d)) tried.push(d); return false; } };
    assert.equal(seating.pickStaticKeySpot({ fx: FOOT.x, fy: FOOT.y, key: { x: 0, y: 1 }, facing: 'south', reach: 20 }, spy), null);
    assert.equal(tried[0], 'south');
    assert.deepEqual(new Set(tried.slice(1, 3)), new Set(['south-east', 'south-west']));
    assert.deepEqual(new Set(tried.slice(3, 5)), new Set(['east', 'west']));
    assert.equal(tried[tried.length - 1], 'north', 'behind the sofa last');
    // Up on a south-facing seat: the key's way is the seat's back, so it is tried first
    tried.length = 0;
    seating.pickStaticKeySpot({ fx: FOOT.x, fy: FOOT.y, key: { x: 0, y: -1 }, facing: 'south', reach: 20 }, spy);
    assert.equal(tried[0], 'north');
    // Not blocked: null at once, nothing searched
    tried.length = 0;
    assert.equal(seating.pickStaticKeySpot({ fx: 0, fy: 0, key: { x: 0, y: 1 }, facing: 'south', reach: 20 }, { ...spy, blocked: () => false }), null);
    assert.equal(tried.length, 0);
});
