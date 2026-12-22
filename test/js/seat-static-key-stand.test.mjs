// A move key on a sofa or armchair (BL1 item 1). Tapped from the north, the hidden driver walks at the
// seat's foot, which is inside the seat's base, and stops behind it; Down then stood the player up
// behind the sofa, walking into the base. Now Down stands the player just in front, when that is
// free and the seat's own base is what is in the way; otherwise the player stands where the driver
// is, as before. Real seating.js and seat-box.js against fake bodies,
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
function rig({ statics = [BASE(), TABLE()], approach = { x: 150, y: 220 }, floor = { y: 0, h: 12 }, chairs = [] } = {}) {
    // The sofa's base is a map collision rect; everything else in `statics` is some other solid
    const bases = statics.filter(s => s.gameObject.name === 'sofa_base').map(s => Object.assign(s.gameObject, { body: s }));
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
    for (const k of ['player', 'game', 'gameAlert', 'rooms', 'chairs']) saved[k] = window[k];
    Object.assign(window, { player, chairs, game: { textures: { get: () => ({ has: () => true }) } }, gameAlert() {},
        rooms: { reception: { position: { x: 0, y: floor.y }, map: { width: 10, height: floor.h, tileWidth: 32, tileHeight: 32 }, collisionBodies: bases } } });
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

/** Press `key` and expect the player to stand where the driver is. */
function noMove(opts, key, why) {
    const r = rig(opts);
    try {
        const at = r.feet();
        window.seating.lastStand = null;
        seating.onMoveIntent(key);
        assert.equal(seating.isSeated(), false);
        assert.deepEqual(r.feet(), at, why);
        assert.equal(window.seating.lastStand, null);
    } finally { r.restore(); }
}

const DOWN = { x: 0, y: 1 };

test('a table in the key\'s way: no move, never sideways', () => {
    // Behind the sofa, with a table against its front
    noMove({ statics: [BASE(), rect('table', 120, 262, 80, 20)] }, DOWN, 'behind, table past the base');
    // Sat from the front with the table just beyond the driver: the base isn't in the way
    noMove({ statics: [BASE(), rect('table', 120, 272, 80, 8)], approach: { x: 150, y: 290 - 20 } }, DOWN, 'front, table ahead');
});

test('the long sofa entered from its west end, then Right: no move to the far end', () => {
    const r = rig({ statics: [BASE()], approach: { x: 100, y: 256 } });
    try {
        r.run();
        const at = r.feet();
        assert.ok(at.x + 6 <= 131 && at.x > 115, `driver against the base's west end: ${at.x},${at.y}`);
        seating.onMoveIntent({ x: 1, y: 0 });
        assert.deepEqual(r.feet(), at);
    } finally { r.restore(); }
});

test('a pushable chair or another room where the spot would be: no move', () => {
    const pushable = { x: 130, y: 255, body: { enable: true, width: 40, height: 20, offset: { x: 0, y: 8 } } };
    noMove({ chairs: [pushable] }, DOWN, 'chair on the spot');
    noMove({ floor: { y: -18, h: 9 } }, DOWN, 'spot past the room\'s floor');
});

test('Up from the front of a south-facing sofa: no move through its back', () => {
    for (const key of [{ x: 0, y: -1 }, { x: 1, y: -1 }]) {
        noMove({ statics: [BASE()], approach: { x: 150, y: 280 } }, key, `key ${JSON.stringify(key)}`);
    }
});

test('a north-facing seat: Down is its back (no search), Up and sideways are not', () => {
    const io = { blocked: () => true, boxClear: () => true, lineClear: () => true, sameRoom: () => true };
    const pick = (key, facing) => seating.pickStaticKeySpot({ fx: 0, fy: 0, key, facing }, io);
    for (const key of [DOWN, { x: -1, y: 1 }]) assert.equal(pick(key, 'north'), null);
    for (const key of [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]) assert.ok(pick(key, 'north'), JSON.stringify(key));
    assert.ok(pick(DOWN, undefined), 'no known facing: as before');
});

test('a key pair goes along the pressed vector', () => {
    const r = rig({ statics: [BASE()] });
    try {
        seating.onMoveIntent({ x: 1, y: 1 });
        const f = r.feet();
        assert.equal(f.x - FOOT.x, f.y - FOOT.y);
        assert.ok(f.y - 5 >= 262, `past the base: ${f.x},${f.y}`);
        assert.equal(window.seating.lastStand.via, 'key-south-east');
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

test('pickStaticKeySpot: only the key\'s own direction, within the limit; nothing when not blocked', () => {
    const tried = [];
    const io = { blocked: () => true, boxClear: (x, y) => { tried.push([x, y]); return false; }, lineClear: () => true, sameRoom: () => true };
    assert.equal(seating.pickStaticKeySpot({ fx: 150, fy: 260, key: DOWN }, io), null);
    assert.ok(tried.every(([x, y]) => x === 150 && y > 260 && y <= 260 + seating.STATIC_KEY_STAND_PX));
    tried.length = 0;
    assert.equal(seating.pickStaticKeySpot({ fx: 150, fy: 260, key: DOWN }, { ...io, blocked: () => false }), null);
    assert.equal(tried.length, 0);
});
