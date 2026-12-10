// behavior.pushable:false (eh_lodge Dagon tiers): the player cannot shove the NPC, but its body is NOT
// immovable, so it still collides with walls and furniture (Phaser never separates two immovable bodies:
// an immovable chaser walks through every wall box). Run with: node test/js/npc-pushable-flag.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
window.gameState = window.gameState || { globalVariables: {} };
const { createNPCSprite, keepsRouteAgainstPlayer } = await import('../../public/break_escape/js/systems/npc-sprites.js');

function fakeScene() {
    const body = {
        offset: { x: 0, y: 0 }, halfWidth: 9, halfHeight: 5, pushable: true, immovable: false,
        setSize() {}, setOffset() {}, setDrag() {}, setBounce() {}, setMaxVelocity() {},
        setImmovable(v) { this.immovable = v; },
    };
    const sprite = { x: 0, y: 0, displayWidth: 64, displayHeight: 64, originX: 0.5, originY: 0.5, body,
        setDepth() {}, setVisible() {}, play() {}, anims: {} };
    return { sprite, scene: {
        textures: { exists: () => true, get: () => ({ getFrameNames: () => [] }) },
        add: { sprite: () => sprite },
        physics: { add: { existing() {} } },
        anims: { exists: () => false, get: () => null, create() {} },
    } };
}
function make(behavior) {
    const { sprite, scene } = fakeScene();
    const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {};
    try {
        createNPCSprite(scene, { id: 'x', spriteSheet: 'dagon', position: { x: 1, y: 1 }, behavior }, { position: { x: 0, y: 0 } });
    } finally { console.log = l; console.warn = w; }
    return sprite;
}

test('pushable:false makes the body unpushable but not immovable', () => {
    const s = make({ pushable: false, hostile: { startHostile: true } });
    assert.equal(s.body.pushable, false);
    assert.equal(s.body.immovable, false);
    assert.equal(s._holdsGround, true);
});

test('no flag: pushable as before; immovable still sets immovable only', () => {
    const a = make({});
    assert.equal(a.body.pushable, true);
    assert.equal(a._holdsGround, undefined);
    const b = make({ immovable: true });
    assert.equal(b.body.immovable, true);
    assert.equal(b.body.pushable, true);
});

test('a ground-holding hostile counts as routed for the player pair until KO', () => {
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: id => id === 'k' };
    assert.equal(keepsRouteAgainstPlayer({}, 'g', true), true);
    assert.equal(keepsRouteAgainstPlayer({}, 'k', true), false);
    assert.equal(keepsRouteAgainstPlayer({}, 'g', false), false);
    delete window.npcHostileSystem;
});
