// After a real reload window.gameState.unlockedRooms is null (nothing on the client fills it), so the
// load-time reconcile of an unlock_room task must read the bootstrap's `locked: false` for a room the
// game has already unlocked. Live proof mode 5 (reload) found the task stuck active without it.
//
// Run with: node test/js/objectives-room-reload-reconcile.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, task, waitFor, OK } from './helpers/objectives-retry-harness.mjs';

const tasks = () => [task('unlock_room', 'unlock_office', { targetRoom: 'office1' })];

function reloaded(rooms) {
  const h = makeHarness(() => OK, { tasks: tasks(), scenario: { rooms } });
  h.win.gameState.unlockedRooms = null; // as after a reload
  h.win.discoveredRooms = new Set(['reception']);
  return h;
}

test('a room the bootstrap marks locked:false completes its unlock_room task on load', async (t) => {
  const h = reloaded({ office1: { locked: false }, reception: {} });
  t.after(h.stop);
  h.m.reconcileWithGameState();
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_office.status === 'completed'), 'completed by the reconcile');
  assert.equal(h.count('unlock_office'), 1, 'one POST (the server still checks)');
});

test('a room the bootstrap still marks locked does not complete the task', async (t) => {
  const h = reloaded({ office1: { locked: true }, reception: {} });
  t.after(h.stop);
  h.m.reconcileWithGameState();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(h.m.taskIndex.unlock_office.status, 'active');
  assert.equal(h.count('unlock_office'), 0);
});

test('a room with no locked flag at all is not taken as unlocked', async (t) => {
  const h = reloaded({ office1: {}, reception: {} });
  t.after(h.stop);
  h.m.reconcileWithGameState();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(h.m.taskIndex.unlock_office.status, 'active');
});
