// m07 KO checkpoint: once the server room has been entered, a KO wakes the player there, not at the checkpoint.
// Run with: node --test test/js/m07-ko-checkpoint.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;

test('combat.respawnCheckpoint names the server room, gated by ko_servers_passed', { skip }, () => {
  assert.deepEqual(scenario.combat.respawnCheckpoint, { room: 'server_room', x: 2, y: 5, whenGlobal: 'ko_servers_passed' });
  assert.equal(scenario.globalVariables.ko_servers_passed, false);
  assert.ok(scenario.rooms[scenario.combat.respawnCheckpoint.room]);
});

test('room_entered:server_room sits before the four office-delta rows at the tail of HaX\'s mappings (append-only), once only', { skip }, () => {
  const maps = npcsOf(scenario).find((n) => n.id === 'agent_0x99').eventMappings;
  // The office-life delta (office_life/DELTA_PLAN.md 4.1) appended four rows after it, then three code-hints door rows, the breaker warning, the two abort-text rows and seven breakers-lost variants of grid-held lines.
  // C-2 and B-3 (2026-12-19) appended seven more rows after that tail.
  // m16 appended the flag-2 "now's the time" row; m3 appended the text-free verdict latch last.
  // m07 R3 minors appended four rows after that: the in_server_room set and clear, the m8 sheet-reader RFID text and the m3 staff-free red-screen text.
  // R1 M1 appended the PIN-text delivery latch; R4 n5 appended the server-hall plant-door offer after it.
  // m07 lift then appended four HaX rows after that.
  // The release fixes (23 Dec) appended one more: the text for Hollis knocked out once a badge is held.
  const last = maps[maps.length - 78];
  assert.equal(last.eventPattern, 'room_entered:server_room');
  assert.equal(last.onceOnly, true);
  assert.deepEqual(last.setGlobal, { ko_servers_passed: true });
  assert.equal(maps.filter((m) => m.setGlobal && 'ko_servers_passed' in m.setGlobal).length, 1);
});
