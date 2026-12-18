// E7 Part B: behavior.hostile.calmAfterLeashMs (with leash: true). A struck staff NPC turns calm again once
// the player has stayed outside its leash for that long, goes back to its post and emits npc_calmed:<id>.
// Off by default: a hostile without the option, or without leash, never calms by itself.
// Run with: node --test test/js/npc-calm-after-leash.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'npc-calm-after-leash-'));
writeFileSync(join(dir, 'constants-stub.mjs'), 'export const TILE_SIZE = 32;');
writeFileSync(join(dir, 'pathfinding-stub.mjs'), 'export class NPCPathfindingManager {}');
writeFileSync(join(dir, 'combat-config.mjs'), readFileSync(join(js, 'config/combat-config.js'), 'utf8'));
writeFileSync(join(dir, 'npc-chase-leash.mjs'), readFileSync(join(js, 'systems/npc-chase-leash.js'), 'utf8'));
writeFileSync(join(dir, 'hostile-config.mjs'), readFileSync(join(js, 'systems/hostile-config.js'), 'utf8'));
writeFileSync(join(dir, 'fight-styles.mjs'), readFileSync(join(js, 'systems/fight-styles.js'), 'utf8'));
writeFileSync(join(dir, 'npc-behavior.mjs'), readFileSync(join(js, 'systems/npc-behavior.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants-stub.mjs'")
    .replace("'./npc-pathfinding.js'", "'./pathfinding-stub.mjs'")
    .replace("'../config/combat-config.js'", "'./combat-config.mjs'")
    .replace("'./hostile-config.js'", "'./hostile-config.mjs'")
    .replace("'./npc-chase-leash.js'", "'./npc-chase-leash.mjs'")
    .replace("'./fight-styles.js'", "'./fight-styles.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const silently = fn => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const { stepLeashCalm } = await import(pathToFileURL(join(dir, 'npc-chase-leash.mjs')).href);
const { default: behaviorModule } = await silently(() => import(pathToFileURL(join(dir, 'npc-behavior.mjs')).href));
const { NPCBehavior } = behaviorModule;

// ── the pure clock ──────────────────────────────────────────────────────────────────────────────────────
test('stepLeashCalm: off for 0, absent or negative', () => {
    for (const calmAfterMs of [0, -5, undefined]) {
        assert.deepEqual(stepLeashCalm({ outSince: 0, mayChase: false, now: 99999, calmAfterMs }), { outSince: null, calm: false });
    }
});

test('stepLeashCalm: the clock starts when the player goes outside and calms at the limit', () => {
    let s = stepLeashCalm({ outSince: null, mayChase: false, now: 1000, calmAfterMs: 5000 });
    assert.deepEqual(s, { outSince: 1000, calm: false });
    s = stepLeashCalm({ ...s, mayChase: false, now: 5999, calmAfterMs: 5000 });
    assert.deepEqual(s, { outSince: 1000, calm: false });
    s = stepLeashCalm({ ...s, mayChase: false, now: 6000, calmAfterMs: 5000 });
    assert.deepEqual(s, { outSince: null, calm: true });
});

test('stepLeashCalm: back inside before the limit resets the clock', () => {
    const out = stepLeashCalm({ outSince: null, mayChase: false, now: 0, calmAfterMs: 5000 });
    assert.deepEqual(stepLeashCalm({ ...out, mayChase: true, now: 3000, calmAfterMs: 5000 }), { outSince: null, calm: false });
});

test('stepLeashCalm: a frame that first sees the player back, after the time was up, still calms (a room that was not ticking)', () => {
    assert.deepEqual(stepLeashCalm({ outSince: 1000, mayChase: true, now: 9000, calmAfterMs: 5000 }), { outSince: null, calm: true });
});

test('stepLeashCalm: a punch landing while the player is outside restarts the wait (E7 R1)', () => {
    // out since 1000, calm would be due at 6000; a hit at 5500 moves it to 10500
    assert.deepEqual(stepLeashCalm({ outSince: 1000, mayChase: false, now: 6000, calmAfterMs: 5000, lastHitAt: 5500 }), { outSince: 1000, calm: false });
    assert.deepEqual(stepLeashCalm({ outSince: 1000, mayChase: false, now: 10499, calmAfterMs: 5000, lastHitAt: 5500 }), { outSince: 1000, calm: false });
    assert.deepEqual(stepLeashCalm({ outSince: 1000, mayChase: false, now: 10500, calmAfterMs: 5000, lastHitAt: 5500 }), { outSince: null, calm: true });
    // a hit from before the player went out changes nothing, and no hit is the old rule
    assert.deepEqual(stepLeashCalm({ outSince: 1000, mayChase: false, now: 6000, calmAfterMs: 5000, lastHitAt: 200 }), { outSince: null, calm: true });
    assert.deepEqual(stepLeashCalm({ outSince: 1000, mayChase: false, now: 6000, calmAfterMs: 5000, lastHitAt: null }), { outSince: null, calm: true });
});

// ── the behaviour ───────────────────────────────────────────────────────────────────────────────────────
let now = 100000;
const realNow = Date.now;
Date.now = () => now;

// A hostile staff member standing at her post (0, 0) in 'office'
function staff(hostileCfg = {}) {
    const b = Object.create(NPCBehavior.prototype);
    b.npcId = 'lisa';
    b.roomId = 'office';
    b.homeRoomId = 'office';
    b.homePosition = { x: 0, y: 0 };
    b.returningHome = false;
    b.chasePath = [];
    b.chasePathIndex = 0;
    b._chaseAnchor = null;
    b._lastChaseAt = 0;
    b._gaveUpChase = false;
    b._leashOutSince = null;
    b._lastHitAt = null;
    b.hostile = true;
    b.sprite = { x: 0, y: 0, body: { center: { x: 0, y: 0 }, setVelocity() {} } };
    b.config = silently(() => b.parseConfig({ hostile: hostileCfg }));
    b.npcBodyPos = () => ({ x: 0, y: 0 });
    b.homeCalls = 0;
    b._beginReturnHome = () => { b.homeCalls++; };
    b.setHostile = (v) => { world.hostile = v; b.hostile = v; };
    return b;
}
const world = { hostile: true };
const events = [];
function reset() {
    world.hostile = true; events.length = 0; now = 100000;
    window.currentPlayerRoom = 'office';
    window.npcHostileSystem = { isNPCHostile: () => world.hostile, isNPCKO: () => false };
    window.eventDispatcher = { emit: (type, data) => events.push({ type, data }) };
    window.npcCombat = { resetArrival() {} };
}
const tickAt = (b, ms, playerRoom, pos = { x: 100, y: 0 }) => { now += ms; window.currentPlayerRoom = playerRoom; return silently(() => b.determineState(pos)); };

test('parseConfig: calmAfterLeashMs is 0 unless a positive number is set', () => {
    assert.equal(staff().config.hostile.calmAfterLeashMs, 0);
    assert.equal(staff({ calmAfterLeashMs: 'soon' }).config.hostile.calmAfterLeashMs, 0);
    assert.equal(staff({ calmAfterLeashMs: -1 }).config.hostile.calmAfterLeashMs, 0);
    assert.equal(staff({ calmAfterLeashMs: 6000 }).config.hostile.calmAfterLeashMs, 6000);
});

test('strike, leave, wait: the leashed staff member turns calm, goes home and emits npc_calmed:<id>', () => {
    reset();
    const b = staff({ leash: true, calmAfterLeashMs: 6000 });
    assert.equal(tickAt(b, 0, 'office'), 'chase', 'in the room she chases');
    assert.equal(world.hostile, true);
    tickAt(b, 100, 'lobby');                       // the player leaves: the clock starts
    assert.equal(world.hostile, true);
    tickAt(b, 5000, 'lobby');
    assert.equal(world.hostile, true, 'not yet');
    const homeBefore = b.homeCalls;                // the leash's own give-up already sent her home once
    const state = tickAt(b, 1100, 'lobby');        // 6.2 s out
    assert.equal(world.hostile, false, 'calm');
    assert.equal(state, 'idle');
    assert.equal(b.homeCalls, homeBefore + 1, 'sent back to her post again on calming');
    assert.deepEqual(events, [{ type: 'npc_calmed:lisa', data: { npcId: 'lisa', reason: 'leash' } }]);
});

test('the player coming back inside the leash before the time resets it: she is still hostile', () => {
    reset();
    const b = staff({ leash: true, calmAfterLeashMs: 6000 });
    tickAt(b, 0, 'lobby');
    tickAt(b, 4000, 'lobby');
    assert.equal(tickAt(b, 500, 'office'), 'chase', 'back in the room: she chases again');
    tickAt(b, 100, 'lobby');
    tickAt(b, 4000, 'lobby');                      // a fresh 4 s, not 8.6 s
    assert.equal(world.hostile, true);
    assert.equal(events.length, 0);
});

test('punching from just outside the leash keeps her hostile until calmAfterLeashMs after the last hit (E7 R1)', () => {
    reset();
    const b = staff({ leash: true, calmAfterLeashMs: 6000 });
    tickAt(b, 0, 'lobby');                         // the player is outside, the clock starts
    tickAt(b, 5000, 'lobby');
    b.noteHit();                                   // a punch lands at 5 s
    tickAt(b, 3000, 'lobby');                      // 8 s out, 3 s since the hit
    assert.equal(world.hostile, true, 'not calmed mid-beating');
    b.noteHit();                                   // another at 8 s
    tickAt(b, 5900, 'lobby');
    assert.equal(world.hostile, true, '5.9 s after the last hit');
    assert.equal(events.length, 0);
    tickAt(b, 200, 'lobby');                       // 6.1 s after the last hit
    assert.equal(world.hostile, false, 'calm after the last hit plus 6 s');
    assert.equal(events.length, 1);
});

test('walking out and coming back after the time was up: she is calm when the player returns', () => {
    reset();
    const b = staff({ leash: true, calmAfterLeashMs: 6000 });
    tickAt(b, 0, 'lobby');                         // the player is out
    const state = tickAt(b, 20000, 'office');      // her room was not ticking; the next frame is the return
    assert.equal(world.hostile, false);
    assert.notEqual(state, 'chase');
    assert.equal(events.length, 1);
});

test('past chaseRange in the same room counts as outside the leash', () => {
    reset();
    const b = staff({ leash: true, calmAfterLeashMs: 3000, chaseRange: 100 });
    tickAt(b, 0, 'office', { x: 300, y: 0 });
    tickAt(b, 3100, 'office', { x: 300, y: 0 });
    assert.equal(world.hostile, false);
});

test('off by default: a leashed hostile without the option never calms', () => {
    reset();
    const b = staff({ leash: true });
    tickAt(b, 0, 'lobby');
    tickAt(b, 600000, 'lobby');
    assert.equal(world.hostile, true);
    assert.equal(events.length, 0);
});

test('the option needs leash: true: without it the hostile (a boss, say) is untouched', () => {
    reset();
    const b = staff({ calmAfterLeashMs: 1000 });
    tickAt(b, 0, 'lobby');
    tickAt(b, 600000, 'lobby');
    assert.equal(world.hostile, true);
    assert.equal(events.length, 0);
});

test('an NPC that is already calm does not emit npc_calmed', () => {
    reset();
    world.hostile = false;
    const b = staff({ leash: true, calmAfterLeashMs: 1000 });
    tickAt(b, 0, 'lobby');
    tickAt(b, 5000, 'lobby');
    assert.equal(events.length, 0);
});

test.after(() => { Date.now = realNow; });
