// The Room Check contact must be in the start room: NPCs register per room as the room loads,
// so a phone contact in another room is missing from the phone until the player goes near it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const scenario = JSON.parse(readFileSync(new URL('../../scenarios/test_hostile_in_room/scenario.json.erb', import.meta.url), 'utf8'));
const where = (id) => Object.entries(scenario.rooms).find(([, r]) => (r.npcs || []).some((n) => n.id === id))?.[0];

test('caller is in the start room', () => {
  assert.equal(where('caller'), scenario.startRoom);
});
test('start room holds no hostile guard', () => {
  const hostile = (scenario.rooms[scenario.startRoom].npcs || []).filter((n) => n.behavior?.hostile);
  assert.deepEqual(hostile, []);
});
test('guard_a sits far enough from the east door that peeking in does not wake it', () => {
  const g = scenario.rooms.east_room.npcs.find((n) => n.id === 'guard_a');
  assert.ok(g.position.x * 32 - 40 > g.behavior.hostile.aggroDistance);
});
