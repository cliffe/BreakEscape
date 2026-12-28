// Gate exit hold: the click that loaded the far room holds the gate as long as any other exit click (nothing
// walks him to it, so there is no arrival to wait for); back-out from the outside is still refused; the
// anti-tailgate rule, the guard turn-back and the clone-as-entry (playerOpen) hold are as before.
// Run with: node test/js/door-gates-exit-arrival.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = {};
console.log = () => {};
const { DoorGates, GUARD_TURN_BACK_MS } =
    await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));

const FAR = { x: 400, y: 400 };
const NEAR = { x: 100, y: 150 };
const ON_STRIP = { x: 100, y: 128, body: { left: 91, right: 109, top: 122, bottom: 134 } };
const at = (p) => (p.body ? { ...p, body: { ...p.body } } : { ...p });

// A N/S doorway at (100, 100): lobby (south) and vault (north); the gate guards the vault.
function setup({ player = FAR, room = 'vault', guardAt = { x: 300, y: 300 } } = {}) {
    const events = [];
    const mk = (roomId, connectedRoom, direction) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false }
    });
    const guard = { ...guardAt, visible: true, active: true };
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
    window.playUISound = () => {};
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    const gates = new DoorGates();
    gates.register(mk('lobby', 'vault', 'north'), { openFor: ['guard'], openRadius: 56, holdMs: 2500, playerMayPassIf: 'disguised' });
    gates.register(mk('vault', 'lobby', 'south'), null);
    const g = [...gates.groups.values()][0];
    return { gates, g, guard, behaviour, events, move: (p) => { window.player = at(p); } };
}
const names = (events) => events.map((e) => e[0]);

test('an exit click holds the gate the player hold from the click, to the millisecond', () => {
    const s = setup();
    assert.equal(s.gates.clickOutcome(s.g, { connectedRoom: 'lobby', now: 0 }), 'exit');
    assert.ok(names(s.events).includes('door_gate_exit_opened'));
    s.gates.update(5999);
    assert.equal(s.g.open, true);
    s.gates.update(6000);
    assert.equal(s.g.open, false);
    assert.ok(names(s.events).includes('door_gate_closed'));
});

test('back-out from the outside is still refused', () => {
    const s = setup({ player: NEAR, room: 'lobby' });
    assert.equal(s.gates.clickOutcome(s.g, { connectedRoom: 'vault', now: 0 }), 'denied');
    assert.equal(s.g.open, false);
    s.gates.update(60000);
    assert.equal(s.g.open, false);
    assert.equal(s.gates.clickOutcome(s.g, { connectedRoom: 'vault', now: 60000 }), 'denied');
});

test('anti-tailgate unchanged: an undisguised player beside a guard at the gate keeps it shut', () => {
    const s = setup({ player: NEAR, room: 'lobby', guardAt: { x: 100, y: 140 } });
    s.gates.update(0);
    s.gates.update(100);
    assert.equal(s.gates._playerBarred(s.g), true);
    assert.equal(s.g.open, false);
});

test('guard turn-back unchanged: a held-up guard turns back after GUARD_TURN_BACK_MS', () => {
    const s = setup({ player: NEAR, room: 'lobby', guardAt: { x: 100, y: 140 } });
    s.gates.update(0);
    s.gates.update(GUARD_TURN_BACK_MS + 10);
    s.gates.update(2 * GUARD_TURN_BACK_MS + 10);
    assert.ok(s.behaviour.turnBacks.length >= 1);
});

test('clone-as-entry unchanged: playerOpen holds the player hold from the click', () => {
    const s = setup({ player: NEAR, room: 'lobby' });
    assert.equal(s.gates.playerOpen('vault', { now: 1000 }), true);
    assert.ok(names(s.events).includes('door_gate_player_opened'));
    s.gates.update(6900);
    assert.equal(s.g.open, true);
    s.gates.update(7100);
    assert.equal(s.g.open, false);
});
