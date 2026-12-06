// m02 playtest 2 F19: a punch carried a ward patient (staticSprite + immovable NPC)
// out of its bed. applyKnockback set velocity directly, which `immovable` does not stop.
// Fixed NPCs now ignore knockback; ordinary NPCs and the player still get it.
// Run with: bin/test-js test/js/knockback-immovable-npc.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/utils/knockback.js'), 'utf8');
globalThis.window = {};
globalThis.Phaser = { Math: { Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } } };
const { applyKnockback, isFixedInPlace } =
    await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

function sprite(extra = {}, bodyExtra = {}) {
    const body = { x: 100, y: 100, width: 20, height: 10, immovable: false, velocity: { x: 0, y: 0 },
        setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; }, ...bodyExtra };
    return { x: 110, y: 110, body, scene: { time: { now: 0, delayedCall: () => ({ remove() {} }) } }, ...extra };
}

test('an immovable NPC keeps its position and velocity', () => {
    const patient = sprite({ npcId: 'patient_bed4' }, { immovable: true });
    applyKnockback(patient, 50, 110);
    assert.deepEqual(patient.body.velocity, { x: 0, y: 0 });
    assert.equal(patient.x, 110);
    assert.equal(patient.y, 110);
});

test('a staticSprite NPC is not moved even if its body is not flagged immovable', () => {
    const prop = sprite({ npcId: 'p', _staticNpc: true });
    applyKnockback(prop, 50, 110);
    assert.deepEqual(prop.body.velocity, { x: 0, y: 0 });
    assert.equal(isFixedInPlace(prop), true);
});

test('an immovable NPC schedules no knockback timer and no physics watcher', () => {
    // Not just zero velocity: nothing is armed that could later move or slow the body.
    let timers = 0;
    const walker = sprite({ npcId: 'yasmin' }, { immovable: true });
    walker.scene = { time: { now: 0, delayedCall: () => { timers++; return { remove() {} }; } },
        physics: { world: { on() { timers++; }, off() {} } } };
    applyKnockback(walker, 50, 110);
    assert.equal(timers, 0);
    assert.equal(walker.knockbackTimer, undefined);
    assert.equal(walker.knockbackStep, undefined);
});

test('a normal NPC is still knocked back, away from the attacker', () => {
    const guard = sprite({ npcId: 'guard' });
    applyKnockback(guard, 50, 110);
    assert.ok(guard.body.velocity.x > 0, 'pushed east, away from an attacker to the west');
    assert.equal(isFixedInPlace(guard), false);
});

test('the player is still knocked back', () => {
    const player = sprite();
    window.player = player;
    applyKnockback(player, 50, 110);
    assert.ok(player.body.velocity.x > 0);
    delete window.player;
});
