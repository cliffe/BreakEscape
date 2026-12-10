// Small converted isGone sites with no behavioural test of their own: poseBlocked (npc-poses.js), the pending
// gate walk (pending-gate-walk.js) and OfficeRoomTone.holds (office-room-tone.js). A Phaser destroy() sets
// active=false and scene=undefined and never `.destroyed`; each test fails if its guard goes back to `.destroyed`.
// Run with: bin/test-js test/js/destroyed-guard-small-sites.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { poseBlocked } from '../../public/break_escape/js/systems/npc-poses.js';
import { createPendingGateWalk } from '../../public/break_escape/js/systems/pending-gate-walk.js';
import { OfficeRoomTone } from '../../public/break_escape/js/systems/office-room-tone.js';

const destroy = (o) => { o.active = false; o.visible = false; o.body = undefined; o.scene = undefined; };

test('poseBlocked: a destroyed sprite blocks a pose, a live one does not', () => {
    const live = { sprite: { active: true, scene: {}, anims: {} }, isMoving: false, currentState: 'idle' };
    assert.equal(poseBlocked(live), false, 'control: a live idle sprite may pose');
    destroy(live.sprite);
    assert.equal(poseBlocked(live), true, 'a destroyed sprite blocks (playAnimation on it would throw)');
});

test('pending gate walk: a destroyed door cancels the walk and never calls moveTo', () => {
    const door = { x: 10, y: 10, active: true, scene: {} };
    const moves = [];
    const walk = createPendingGateWalk({
        player: () => ({ x: 10, y: 10 }), isMoving: () => true, feet: (p) => p, range: 100,
        walkThroughTarget: () => ({ x: 50, y: 50 }), moveTo: (x, y) => moves.push([x, y])
    });
    walk.arm(door, 1000);
    walk.update(1100);
    assert.deepEqual(moves, [[50, 50]], 'control: a live door in reach is walked through');
    walk.arm(door, 2000);
    destroy(door);
    walk.update(2100);
    assert.equal(walk.get(), null, 'a destroyed door clears the pending walk');
    assert.equal(moves.length, 1, 'and nothing moves');
});

test('OfficeRoomTone.holds skips a destroyed object', () => {
    const copier = { scenarioData: { officeType: 'copier' }, active: true, scene: {} };
    const phone = { scenarioData: { deskPhone: true }, active: true, scene: {} };
    globalThis.window = globalThis;
    window.rooms = { r: { objects: { copier, phone } } };
    const tone = new OfficeRoomTone(null);
    assert.deepEqual([tone.holds('r').copier === copier, tone.holds('r').deskPhone], [true, true], 'control');
    destroy(copier); destroy(phone);
    assert.deepEqual([tone.holds('r').copier, tone.holds('r').deskPhone], [null, false], 'destroyed objects are not held');
});
