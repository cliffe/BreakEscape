// Gate doors, the held-up cap: an undisguised player who stays within openRadius keeps a gate
// shut against its guard, who turns back every lap and never goes through. After
// HELD_UP_CAP_MS of continuous barring the gate opens for the guard anyway, while the player
// stays barred (bodies solid), and the cap leaves the disguised player's tailgate, the careful
// gate's refusal and a cap of false alone.
// Run with: node test/js/door-gates-held-up-cap.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
const quiet = { log: console.log, warn: console.warn };
console.log = () => {};
const { DoorGates, HELD_UP_CAP_MS, GUARD_TURN_BACK_MS, normaliseGate } =
    await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));

// Where the player stands. The gate is at (100, 100); its body is the strip y 124..132.
const FAR = { x: 400, y: 400 };                       // outside the radius, in the lobby
const NEAR = { x: 100, y: 150 };                      // within 56 px, not touching the strip
// On the strip: overlaps the body grown by 4 px
const ON_STRIP = { x: 100, y: 128, body: { left: 91, right: 109, top: 122, bottom: 134 } };
// Pressed on the strip from below, as a barred player at a solid door: touches the 4 px pad
const PRESSED = { x: 100, y: 140, body: { left: 91, right: 109, top: 133, bottom: 145 } };
const at = (p) => (p.body ? { ...p, body: { ...p.body } } : { ...p });

// A N/S doorway at (100, 100): lobby (south) and vault (north). The gate is on the
// lobby's door entry into vault, so vault is the secured room.
function setup({ gate = { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised' },
    farFirst = false, player = FAR, room = 'lobby' } = {}) {
    const events = [];
    const pmCalls = [];
    const sounds = [];
    const mk = (roomId, connectedRoom, direction, extra = {}) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false, ...extra }
    });
    const guard = { x: 300, y: 300, visible: true, active: true };
    const behaviour = {
        currentPath: [], pathIndex: 0, wantsCross: true, turnBacks: [],
        wantsToCrossGate() { return this.wantsCross; },
        turnBackFromGate(info) { if (!this.wantsCross) return false; this.turnBacks.push(info); this.wantsCross = false; return true; }
    };
    window.npcManager = { npcs: new Map([['guard', { id: 'guard', _sprite: guard }]]) };
    window.npcBehaviorManager = { getBehavior: (id) => (id === 'guard' ? behaviour : null) };
    window.player = at(player);
    window.currentPlayerRoom = room;
    window.lastPlayerRoom = room;
    window.gameState = { globalVariables: { disguised: false } };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.playUISound = (name, opts) => sounds.push(opts.key);
    window.pathfindingManager = {
        markDoorWalkable: (...a) => pmCalls.push(['mark', ...a]),
        unmarkDoor: (...a) => pmCalls.push(['unmark', ...a]),
        rebuildWorldGrid: () => pmCalls.push(['rebuild'])
    };
    const gates = new DoorGates();
    // `locked` is what the bootstrap turns false once a guard's route unlocks the room
    const a = mk('lobby', 'vault', 'north', { requires: 'vault_badge', lockType: 'rfid', locked: false });
    const b = mk('vault', 'lobby', 'south');
    if (farFirst) {
        assert.equal(gates.register(b, null), false, 'the far sprite waits');
        assert.equal(gates.register(a, gate), true);
    } else {
        assert.equal(gates.register(a, gate), true);
        assert.equal(gates.register(b, null), true);
    }
    const g = gates.groupsFor('vault')[0];
    return { gates, g, a, b, guard, behaviour, events, pmCalls, sounds };
}

const GUARD_NEAR = { x: 100, y: 150 };
// The mock guard wants through again at once after a turn-back, as Len's loop does on his next lap
const stand = (p) => { window.player = at(p); };
const tick = (gates, from, to, step = 100) => {
    for (let t = from; t <= to; t += step) { window.npcBehaviorManager.getBehavior('guard').wantsCross = true; gates.update(t); }
};

test('held shut before the cap: the guard is held and the gate stays shut', () => {
    const s = setup({ player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, HELD_UP_CAP_MS - 500);
    assert.equal(s.g.open, false);
    assert.ok(s.gates.heldShutAgainst('guard', 'lobby', 'vault', HELD_UP_CAP_MS - 500), 'held at the reader');
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0);
});

test('the cap releases the guard: the gate opens for him, the player stays barred and blocked', () => {
    const s = setup({ player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, HELD_UP_CAP_MS + 300);
    assert.equal(s.g.open, true, 'opened for the guard');
    const rel = s.events.filter(e => e[0] === 'npc_held_up_released');
    assert.equal(rel.length, 1);
    assert.equal(rel[0][1].npcId, 'guard');
    assert.equal(s.gates.blocksPlayer(s.g, { playerRoom: 'lobby', now: HELD_UP_CAP_MS + 300 }), true, 'the player is still stopped');
    assert.equal(s.a.body.enable, true, 'bodies solid for the player');
    assert.equal(s.gates.heldShutAgainst('guard', 'lobby', 'vault', HELD_UP_CAP_MS + 300), null, 'not held at the reader once capped');
    // Stays open while he is near, then shuts and the next hold starts afresh
    tick(s.gates, HELD_UP_CAP_MS + 400, HELD_UP_CAP_MS + 2000);
    assert.equal(s.g.open, true, 'open while the guard is near');
    s.guard.x = 300; s.guard.y = 300;
    tick(s.gates, HELD_UP_CAP_MS + 2100, HELD_UP_CAP_MS + 5500);
    assert.equal(s.g.open, false, 'shut again after the guard has gone');
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    s.gates.update(HELD_UP_CAP_MS + 5600);
    assert.equal(s.g.open, false, 'a fresh hold: shut again for the next lap');
});

test('a player who steps out of the radius restarts the clock', () => {
    const s = setup({ player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, HELD_UP_CAP_MS - 1000);
    stand(FAR);
    tick(s.gates, HELD_UP_CAP_MS - 900, HELD_UP_CAP_MS + 1000);   // away: opens the ordinary way
    s.gates.close(s.g, HELD_UP_CAP_MS + 1000);
    s.g.forcedUntil = 0;
    stand(NEAR);
    tick(s.gates, HELD_UP_CAP_MS + 1100, HELD_UP_CAP_MS + 1100 + HELD_UP_CAP_MS - 1000);
    assert.equal(s.g.open, false);
});

test('tailgate unaffected: a disguised player is never barred, the gate opens at once', () => {
    const s = setup({ player: NEAR });
    window.gameState.globalVariables.disguised = true;
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    s.gates.update(0);
    assert.equal(s.g.open, true, 'no hold at all');
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0, 'the cap never fires');
    assert.equal(s.gates.blocksPlayer(s.g, { playerRoom: 'lobby', now: 0 }), false, 'the player may follow him in');
    tick(s.gates, 100, HELD_UP_CAP_MS + 2000);
    assert.equal(s.g.open, true, 'held open while the guard is near');
    assert.equal(s.g.heldMs, 0);
});

test('a disguise put on mid-hold ends it: the clock is not carried', () => {
    const s = setup({ player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, HELD_UP_CAP_MS - 1000);
    window.gameState.globalVariables.disguised = true;
    s.gates.update(HELD_UP_CAP_MS - 900);
    assert.equal(s.g.open, true, 'opens the ordinary way');
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0);
});

test('a careful gate (noHold, no playerMayPassIf) keeps its refusal: no cap', () => {
    const s = setup({ gate: { openFor: ['guard'], openRadius: 56, holdMs: 2500, noHold: ['guard'] }, player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, 3 * HELD_UP_CAP_MS);
    assert.equal(s.g.open, false);
});

test('heldUpCapMs on the gate sets the cap; false removes it', () => {
    assert.equal(normaliseGate({ openFor: ['guard'] }).heldUpCapMs, HELD_UP_CAP_MS);
    assert.equal(normaliseGate({ openFor: ['guard'], heldUpCapMs: 3000 }).heldUpCapMs, 3000);
    assert.equal(normaliseGate({ openFor: ['guard'], heldUpCapMs: false }).heldUpCapMs, null);
    let s = setup({ gate: { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised', heldUpCapMs: 3000 }, player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, 3300);
    assert.equal(s.g.open, true);
    s = setup({ gate: { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised', heldUpCapMs: false }, player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, 3 * HELD_UP_CAP_MS);
    assert.equal(s.g.open, false);
});

test('the guard still turns back after GUARD_TURN_BACK_MS when the cap is longer', () => {
    const s = setup({ gate: { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised', heldUpCapMs: 60000 }, player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, GUARD_TURN_BACK_MS + 300);
    assert.equal(s.behaviour.turnBacks.length, 1);
});

test('loitering before the guard arrives does not count: the full cap of guard waiting is needed', () => {
    const s = setup({ player: NEAR });
    // The player stands at the door for 10 s with no guard in range
    tick(s.gates, 0, 10000);
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    s.gates.update(10100);
    assert.equal(s.g.open, false, 'not opened on arrival');
    tick(s.gates, 10200, 10000 + HELD_UP_CAP_MS - 500);
    assert.equal(s.g.open, false, 'still held short of the cap');
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0);
    tick(s.gates, 10000 + HELD_UP_CAP_MS - 400, 10000 + HELD_UP_CAP_MS + 500);
    assert.equal(s.g.open, true, 'opened after the full cap of waiting');
});

test('a guard who has gone for good resets the clock; laps within the grace add up', () => {
    const s = setup({ player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, HELD_UP_CAP_MS - 1000);
    s.guard.x = 300; s.guard.y = 300;
    tick(s.gates, HELD_UP_CAP_MS - 900, HELD_UP_CAP_MS + 30000);   // gone far longer than a lap
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    // Held again for over a second: without the reset, 7000 + 1100 ms would pass the cap
    tick(s.gates, HELD_UP_CAP_MS + 30100, HELD_UP_CAP_MS + 31200);
    assert.equal(s.g.open, false, 'back and held again, the earlier wait no longer counts');
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0);
});

test('a tick gap over the clamp counts as at most HELD_TICK_MAX_MS of waiting', () => {
    const s = setup({ player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, 5000);
    s.gates.update(9000);                 // a 4 s frame stall counts as 500 ms, not 4000
    assert.equal(s.g.open, false, 'a stall does not jump the clock to the cap');
    tick(s.gates, 9100, 11300);
    assert.equal(s.g.open, false, 'about 7.7 s counted so far');
    tick(s.gates, 11400, 11800);
    assert.equal(s.g.open, true, 'opens once the counted waiting reaches the cap');
});

test('a patrol lap away adds up: two visits of waiting reach the cap', () => {
    const s = setup({ player: NEAR });
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, 5000);
    assert.equal(s.g.open, false);
    s.guard.x = 300; s.guard.y = 300;
    tick(s.gates, 5100, 16000);          // an 11 s lap away
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 16100, 18900);
    assert.equal(s.g.open, false, 'about 7.8 s of waiting so far');
    tick(s.gates, 19000, 19500);
    assert.equal(s.g.open, true, 'opens once the waiting adds up to the cap');
});

test('two guards on one gate: the clock runs while either is near', () => {
    const s = setup({ gate: { openFor: ['guard', 'guard2'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised' }, player: NEAR });
    const g2 = { x: 300, y: 300, visible: true, active: true };
    window.npcManager.npcs.set('guard2', { id: 'guard2', _sprite: g2 });
    window.npcBehaviorManager.getBehavior = (id) => (id === 'guard' || id === 'guard2' ? s.behaviour : null);
    s.guard.x = GUARD_NEAR.x; s.guard.y = GUARD_NEAR.y;
    tick(s.gates, 0, 4000);
    // The first guard goes, the second arrives within the gap: one continuous hold
    s.guard.x = 300; s.guard.y = 300;
    g2.x = GUARD_NEAR.x; g2.y = GUARD_NEAR.y;
    tick(s.gates, 4100, HELD_UP_CAP_MS + 300);
    assert.equal(s.g.open, true, 'opened at the cap of continuous waiting');
    const rel = s.events.filter(e => e[0] === 'npc_held_up_released');
    assert.equal(rel.length, 1);
    assert.equal(rel[0][1].npcId, 'guard2', 'released for the guard now waiting');
});

test('heldUpCapMs: true means the default cap, not 1 ms', () => {
    assert.equal(normaliseGate({ openFor: ['guard'], heldUpCapMs: true }).heldUpCapMs, HELD_UP_CAP_MS);
});

// Lap round the player's body: the guard is waiting for `nearMs`, then out of range for `awayMs`,
// over and over. Every gap is one the held-up clock rides over (under 1.5 s).
const lap = (s, from, to, nearMs, awayMs) => {
    for (let t = from, phase = 0; t <= to; t += 100) {
        phase = (t - from) % (nearMs + awayMs);
        const near = phase < nearMs;
        s.guard.x = near ? GUARD_NEAR.x : 300; s.guard.y = near ? GUARD_NEAR.y : 300;
        s.behaviour.wantsCross = true;
        s.gates.update(t);
        if (s.behaviour.turnBacks.length) return t;
    }
    return null;
};

test('lap round the body: gaps under 1.5 s keep the turn-back clock, which fires before the cap', () => {
    const s = setup({ player: NEAR });
    const at = lap(s, 0, HELD_UP_CAP_MS + 1000, 1200, 800);
    assert.ok(at !== null, 'turned back');
    assert.ok(at >= GUARD_TURN_BACK_MS && at < GUARD_TURN_BACK_MS + 1500, `turn-back near 5 s, got ${at}`);
    assert.ok(at < HELD_UP_CAP_MS, 'before the cap');
    assert.equal(s.events.filter(e => e[0] === 'npc_held_up_released').length, 0, 'the cap never released her');
    assert.equal(s.events.filter(e => e[0] === 'door_gate_guard_turned_back').length, 1);
    assert.equal(s.g.open, false);
});

test('a gap over 1.5 s resets the turn-back clock', () => {
    const s = setup({ player: NEAR });
    // 2 s near, 2 s away: each gap is over the tolerance, so no wait ever reaches 5 s
    const at = lap(s, 0, GUARD_TURN_BACK_MS + 2500, 2000, 2000);
    assert.equal(at, null, 'no turn-back while the clock keeps restarting');
    // A single long gap midway also starts it over
    // (cap raised so only the turn-back clock is in play)
    const s2 = setup({ gate: { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised', heldUpCapMs: 60000 }, player: NEAR });
    s2.guard.x = GUARD_NEAR.x; s2.guard.y = GUARD_NEAR.y;
    tick(s2.gates, 0, 3000);
    s2.guard.x = 300; s2.guard.y = 300;
    tick(s2.gates, 3100, 5200);
    s2.guard.x = GUARD_NEAR.x; s2.guard.y = GUARD_NEAR.y;
    tick(s2.gates, 5300, 5300 + GUARD_TURN_BACK_MS - 200);
    assert.equal(s2.behaviour.turnBacks.length, 0, 'five seconds counted from the return, not from the first wait');
    tick(s2.gates, 5300 + GUARD_TURN_BACK_MS - 100, 5300 + GUARD_TURN_BACK_MS + 300);
    assert.equal(s2.behaviour.turnBacks.length, 1);
});
