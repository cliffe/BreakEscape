// A fixed chair must never become movable. A person already seated as the room loads sits before
// rooms.js applies chairMotion, so seating saved immovable:false and put it back on standing; the
// chair was then shoved along the floor (m08 duty room). Real seating.js against stub bodies.
// Run with: node test/js/seat-fixed-chair-restore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chairMotion } from '../../public/break_escape/js/systems/desk-footprints.js';

globalThis.window = globalThis;
window.matchMedia = () => ({ matches: false });
window.eventDispatcher = { emit() {} };
const seating = await import('../../public/break_escape/js/systems/seating.js');

function mkBody(go, w, h) {
    const b = { gameObject: go, enable: true, immovable: false, width: w, height: h, offset: { x: 0, y: 0 },
        velocity: { x: 0, y: 0 }, checkCollision: { none: false }, position: { x: 0, y: 0, copy() {} },
        prev: { copy() {} }, prevFrame: { copy() {} },
        setSize(nw, nh) { b.width = nw; b.height = nh; }, setOffset(x, y) { b.offset.x = x; b.offset.y = y; },
        setVelocity(x, y) { b.velocity.x = x; b.velocity.y = y; }, reset(x, y) { go.x = x; go.y = y; },
        updateFromGameObject() {}, updateCenter() {} };
    return b;
}
function mkSprite(x, y, w, h, key) {
    const s = { x, y, width: w, height: h, depth: 10, active: true, visible: true, scaleX: 1, scaleY: 1,
        displayOriginX: 0, displayOriginY: 0, texture: { key }, frame: { name: 'x' }, anims: { isPlaying: false, stop() {}, play() {},
        animationManager: { exists: () => false } } };
    for (const k of ['setVisible', 'setAlpha', 'setCrop', 'setDepth', 'setOrigin', 'destroy', 'play']) s[k] = () => s;
    s.setPosition = (px, py) => { s.x = px; s.y = py; return s; };
    s.setFrame = f => { s.frame.name = f; return s; };
    s.setTexture = k => { s.texture.key = k; return s; };
    return s;
}
const fakeImg = () => mkSprite(0, 0, 1, 1, 'x');
window.game = { textures: { get: () => ({ has: () => true }), exists: () => true },
    time: { now: 0, delayedCall() {} }, add: { sprite: fakeImg, image: fakeImg },
    physics: { world: { staticBodies: { iterate() {} }, bodies: { iterate() {} } } } };
window.gameAlert = () => {};
window.rooms = {};
window.chairs = [];

/** A swivel chair as rooms.js leaves it before its delayed call: a dynamic body, still movable. */
function mkChair(fixed) {
    const chair = mkSprite(80, 90, 40, 40, 'chair-grey-1-rotate1');
    Object.assign(chair, { isSwivelChair: true, originalTexture: 'chair-grey-1-rotate1', currentFrame: 0,
        fixedChair: fixed, objectId: 'r_chair_1', scene: window.game });
    chair.body = mkBody(chair, 30, 13);
    return chair;
}
/** What rooms.js does one frame after creating the chair. */
const roomsApplies = chair => { chair.body.immovable = chairMotion(chair.fixedChair).immovable; };
/** Arcade only separates a body that is not immovable. */
function pushed(chair) {
    if (chair.body.immovable) return false;
    chair.y += 10;
    return true;
}
function mkNpc() {
    const sprite = mkSprite(100, 120, 40, 60, 'stub_npc');
    sprite.body = mkBody(sprite, 10, 6);
    return { npcId: 'officer', sprite, config: { patrol: {} }, roomId: 'r', playAnimation() {} };
}

for (const fixed of [true, false]) {
    const name = fixed ? 'fixed' : 'ordinary';
    const check = chair => {
        assert.equal(chair.body.immovable, fixed, `${name} chair immovable after standing`);
        assert.equal(pushed(chair), !fixed, `${name} chair pushed`);
    };

    test(`${name}: a person seated before the room sets the chair up, then standing`, () => {
        const chair = mkChair(fixed), npc = mkNpc();
        assert.equal(seating.seatNPC(npc, chair), true);
        roomsApplies(chair);
        assert.equal(seating.unseatNPC(npc), true);
        check(chair);
    });

    test(`${name}: after a reload that restores a seated needs person`, () => {
        // First load: sits on a set-up chair. Reload: new objects, seated at room creation.
        const first = mkChair(fixed), a = mkNpc();
        roomsApplies(first);
        seating.seatNPC(a, first, { needsStop: 'post' });
        seating.unseatNPC(a, { instant: true });
        check(first);
        const chair = mkChair(fixed), b = mkNpc();
        assert.equal(seating.seatNPC(b, chair, { needsStop: 'post' }), true);
        roomsApplies(chair);
        seating.unseatNPC(b);
        check(chair);
    });

    for (const early of [true, false]) {
        test(`${name}: the player sits ${early ? 'before' : 'after'} the chair is set up, then stands`, () => {
            const chair = mkChair(fixed);
            const player = mkSprite(80, 130, 80, 80, 'stub_player');
            player.body = mkBody(player, 18, 10);
            player.direction = 'down';
            window.player = player;
            if (!early) roomsApplies(chair);
            assert.equal(seating.trySit(chair), true);
            if (early) roomsApplies(chair);
            assert.equal(seating.standUp({ x: 80, y: 140 }, { step: false }), true);
            assert.equal(chair.body.enable, true);
            check(chair);
        });
    }
}
