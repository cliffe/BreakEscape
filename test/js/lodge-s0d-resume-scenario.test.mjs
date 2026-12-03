// Lodge spike S0d: the data in scenarios/test_resume_foyer drives the E-SP helpers as the live proof
// (tools/playtest/lodge-s0d-proof.mjs) saw it: phone NPCs and a walking NPC live in the start room, a
// reload resumes in the foyer once test_inside is set, and a KO respawns at the last checkpoint that holds.
// Run with: bin/test-js test/js/lodge-s0d-resume-scenario.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js/core');
const { resumeSpawnFor } = await import(join(js, 'resume-spawn.js'));
const { respawnCheckpointFor } = await import(join(js, 'respawn-checkpoint.js'));
const spec = JSON.parse(readFileSync(join(root, 'scenarios/test_resume_foyer/scenario.json.erb'), 'utf8').replace(/<%#[\s\S]*?%>/g, ''));
const withSaved = (extra = {}) => ({ ...spec, savedGlobalVariables: { test_briefed: true, ...extra } });
const g = (o = {}) => ({ test_inside: false, test_gone_below: false, ...o });

test('the start room holds the phone contacts and the walking NPC; the inner rooms hold none', () => {
  const quay = spec.rooms[spec.startRoom].npcs;
  assert.deepEqual(quay.map((n) => n.id), ['test_rf_handler', 'test_rf_desk_line', 'test_rf_mender']);
  assert.equal(quay.find((n) => n.id === 'test_rf_handler').timedConversation.waitForEvent, 'game_loaded');
  assert.equal(quay.find((n) => n.id === 'test_rf_mender').behavior.patrol.enabled, true);
  assert.equal(spec.rooms.foyer.npcs.length + spec.rooms.vestry.npcs.length, 0);
});

test('a fresh game never resumes into the foyer, whatever the globals', () => {
  assert.equal(resumeSpawnFor({ ...spec, savedGlobalVariables: undefined }, g({ test_inside: true })), null);
});

test('a reload before the walk-in stays in the start room; after it, resumes in the foyer', () => {
  assert.equal(resumeSpawnFor(withSaved(), g()), null);
  assert.deepEqual(resumeSpawnFor(withSaved({ test_inside: true }), g({ test_inside: true })), { room: 'foyer', x: 2, y: 6 });
});

test('once below, the last matching resume entry wins (vestry)', () => {
  assert.deepEqual(resumeSpawnFor(withSaved(), g({ test_inside: true, test_gone_below: true })), { room: 'vestry', x: 4, y: 4 });
});

test('KO respawn: no checkpoint before the walk-in, foyer once inside, vestry once below', () => {
  assert.equal(respawnCheckpointFor(spec, g(), true), null);
  assert.deepEqual(respawnCheckpointFor(spec, g({ test_inside: true }), true), { room: 'foyer', x: 2, y: 6 });
  assert.deepEqual(respawnCheckpointFor(spec, g({ test_inside: true, test_gone_below: true }), true), { room: 'vestry', x: 4, y: 4 });
  assert.equal(respawnCheckpointFor(spec, g({ test_inside: true }), false), null, 'not after a plain load');
});

test('every spawn room exists and the resume room is reachable from the start room', () => {
  for (const e of [...spec.resumeSpawn, ...spec.combat.respawnCheckpoint]) assert.ok(spec.rooms[e.room], e.room);
  assert.equal(spec.rooms[spec.startRoom].connections.north, 'foyer');
  assert.equal(spec.rooms.foyer.doors[0].gate.playerMayPassIf, 'test_door_never_set');
});
