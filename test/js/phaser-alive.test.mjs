// isGone / isAlive: the one guard for "has this Phaser object been destroyed?".
// Phaser 3.60 GameObject.destroy() sets active=false, visible=false, body=undefined, scene=undefined.
// It never sets `.destroyed`, so a `.destroyed` test is always false on a real object.
// Run with: bin/test-js test/js/phaser-alive.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { isGone, isAlive } from '../../public/break_escape/js/utils/phaser-alive.js';

/** What Phaser 3.60 leaves behind after destroy(), and nothing more. */
function phaserDestroy(o) { o.active = false; o.visible = false; o.body = undefined; o.scene = undefined; }

test('null and undefined are gone', () => {
    assert.equal(isGone(null), true);
    assert.equal(isGone(undefined), true);
    assert.equal(isAlive(null), false);
});

test('an object with no scene is gone; an inactive one still in its scene is not (picked up, door inactive)', () => {
    assert.equal(isGone({ active: false, scene: {} }), false, 'inventory.js sets active=false on a live, picked-up object');
    assert.equal(isGone({ active: true, scene: undefined }), true);
    assert.equal(isGone({ active: true, scene: null }), true);
    assert.equal(isGone({ active: true }), false, 'no scene key at all: a plain object or a fake, not a destroyed Phaser object');
});

test('a live object with a scene is alive, active unset, true or false', () => {
    assert.equal(isGone({ active: true, scene: {} }), false);
    assert.equal(isGone({ scene: {} }), false);
    assert.equal(isAlive({ active: true, scene: {} }), true);
});

test('a sprite after destroy() as Phaser leaves it is gone, whatever else it kept', () => {
    const s = { active: true, visible: true, scene: { sys: {} }, x: 10, y: 20, body: { enable: true }, npcId: 'n' };
    assert.equal(isGone(s), false);
    phaserDestroy(s);
    assert.equal(isGone(s), true);
    assert.equal(s.x, 10, 'position stays readable on a dead sprite, which is why a position test is no guard');
});

test('a `destroyed` flag alone does not make an object gone or alive: Phaser never sets it', () => {
    assert.equal(isGone({ active: true, scene: {}, destroyed: true }), false);
    assert.equal(isGone({ destroyed: true }), false);
});
