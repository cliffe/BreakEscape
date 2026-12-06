// After a real reload gameState.unlockedObjects is empty, so an opened safe or cabinet whose completion
// POST was lost never met its unlock_object task again. The room payload carries the evidence: the server
// keeps lockType on a lock and serves an opened one with locked:false. objectives-manager's
// reconcileRoomObjects (called from createRoom in core/rooms.js, which the boot room and every later room reach, and once at the end of
// initialize() for rooms that came first) posts the completion, quietly, once per task per page load.
//
// Run with: node test/js/objectives-room-object-reconcile.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { makeHarness, task, aimOf, waitFor, tick, OK, PLAIN_REFUSAL, http } from './helpers/objectives-retry-harness.mjs';

const tasks = (extra = {}) => [task('unlock_object', 'unlock_safe', { targetObject: 'office_safe', ...extra })];
const room = (...objects) => ({ objects });
const safe = (extra = {}) => ({ id: 'office_safe', name: 'Safe', type: 'safe', lockType: 'pin', locked: false, ...extra });

test('a lockable object served locked:false completes its task with one quiet POST', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks() });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room(safe()));
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'));
  assert.equal(h.count('unlock_safe'), 1);
});

test('the target also matches by name, and an object inside a container', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks({ targetObject: 'Safe' }) });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room({ id: 'desk', contents: [safe({ id: 'inner' })] }));
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'));
});

test('an object that was never locked (no lockType, or no locked flag) does not complete the task', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks() });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room({ id: 'office_safe', type: 'safe', locked: false }));
  h.m.reconcileRoomObjects(room({ id: 'office_safe', type: 'safe', lockType: 'pin' }));
  await tick(50);
  assert.equal(h.count('unlock_safe'), 0);
  assert.equal(h.m.taskIndex.unlock_safe.status, 'active');
});

test('an object still served locked does not complete the task', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks() });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room(safe({ locked: true })));
  await tick(50);
  assert.equal(h.count('unlock_safe'), 0);
});

test('a locked task and an already complete task are never posted', async (t) => {
  const h = makeHarness(() => OK, { tasks: [
    task('unlock_object', 'unlock_safe', { targetObject: 'office_safe', status: 'locked' }),
    task('unlock_object', 'unlock_cab', { targetObject: 'cabinet', status: 'completed' }),
  ] });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room(safe(), safe({ id: 'cabinet' })));
  await tick(50);
  assert.equal(h.posts.length, 0);
  assert.equal(h.m.taskIndex.unlock_safe.status, 'locked');
});

test('a task the retry queue owns is not posted by this path', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks(), delays: [5000] });
  t.after(h.stop);
  h.m.retryQueue.add('unlock_safe');
  h.m.reconcileRoomObjects(room(safe()));
  await tick(50);
  assert.equal(h.count('unlock_safe'), 0);
});

test('the server refusing (422) is quiet and the task is posted at most once per page load', async (t) => {
  const h = makeHarness(() => ({ success: false, error: 'Object not unlocked' }), { tasks: tasks() });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room(safe()));
  assert.ok(await waitFor(() => h.count('unlock_safe') === 1));
  await tick(50);
  h.m.reconcileRoomObjects(room(safe()));
  h.m.reconcileRoomObjects(room(safe()));
  await tick(50);
  assert.equal(h.count('unlock_safe'), 1, 'one POST');
  assert.deepEqual(h.alertTitles(), [], 'no Objective Blocked, no toast at all');
  assert.equal(h.m.taskIndex.unlock_safe.status, 'active');
  assert.equal(h.m.retryQueue.size, 0, 'a refusal is not queued');
});

test('a failed POST is left to the retry queue, not re-posted by a second room payload', async (t) => {
  const h = makeHarness(() => http(503), { tasks: tasks(), delays: [5000] });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room(safe()));
  assert.ok(await waitFor(() => h.m.retryQueue.has('unlock_safe')));
  const n = h.count('unlock_safe');
  h.m.reconcileRoomObjects(room(safe()));
  await tick(50);
  assert.equal(h.count('unlock_safe'), n);
});

test('a quiet reconcile POST that fails (503) and is then refused (422) by an online drain shows no alert', async (t) => {
  let refuse = false;
  const h = makeHarness(() => (refuse ? { success: false, error: 'Object not unlocked' } : http(503)), { tasks: tasks(), delays: [60000] });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room(safe()));
  assert.ok(await waitFor(() => h.m.retryQueue.has('unlock_safe')));
  assert.ok(h.m._quietIds.has('unlock_safe'), 'the quiet mark survives the queue');
  refuse = true;
  const n = h.count('unlock_safe');
  await h.fireOnline();
  assert.ok(h.count('unlock_safe') > n, 'the online drain re-posted it');
  assert.deepEqual(h.alertTitles(), [], 'no Sync Pending, no Objective Blocked');
  assert.ok(!h.m._quietIds.has('unlock_safe'), 'the mark is cleared once the id leaves the queue');
});

test('a stale quiet mark (reconcile refused 422) does not silence a later player completion that gets a 503', async (t) => {
  let mode = 'refuse';
  const h = makeHarness(() => (mode === 'refuse' ? { success: false, error: 'Object not unlocked' } : http(503)), { tasks: tasks(), delays: [60000] });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room(safe()));
  assert.ok(await waitFor(() => h.count('unlock_safe') === 1));
  await tick(50);
  assert.deepEqual(h.alertTitles(), []);
  mode = 'fail';
  await h.m.completeTask('unlock_safe');
  assert.ok(h.alertTitles().includes('Sync Pending'), 'the player action shows Sync Pending');
});

test('a room that arrives before initialize() is read when initialize ends', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks() });
  t.after(h.stop);
  h.m.initialized = false; // the payload came first
  h.m.reconcileRoomObjects(room(safe()));
  await tick(30);
  assert.equal(h.count('unlock_safe'), 0, 'nothing is posted before the manager is ready');
  h.m.initialize([aimOf(tasks())]);
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'));
  assert.equal(h.count('unlock_safe'), 1);
});

test('a room that arrives after initialize() is read at once, and nothing is added to synced state', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks() });
  t.after(h.stop);
  await tick(20);
  assert.equal(h.count('unlock_safe'), 0);
  h.m.reconcileRoomObjects(room(safe()));
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'));
  assert.deepEqual(h.win.gameState.unlockedObjects, [], 'gameState.unlockedObjects untouched');
});

test('after a reload only the start room is delivered: the task stays active until the safe\'s room arrives', async (t) => {
  const h = makeHarness(() => OK, { tasks: tasks() });
  t.after(h.stop);
  h.m.reconcileRoomObjects(room({ id: 'plant', type: 'plant' }, { id: 'door_pc', type: 'pc', locked: true, lockType: 'password' })); // the start room
  await tick(60);
  assert.equal(h.count('unlock_safe'), 0, 'nothing posted from the start room alone');
  assert.equal(h.m.taskIndex.unlock_safe.status, 'active', 'the documented limit: unticked until the object\'s room loads');
  h.m.reconcileRoomObjects(room(safe())); // office1 arrives when the player enters it
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'));
  assert.equal(h.count('unlock_safe'), 1);
});

test('source guard: the boot room reaches reconcileRoomObjects through createRoom, once per path', () => {
  const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/core');
  const rooms = readFileSync(join(js, 'rooms.js'), 'utf8');
  const game = readFileSync(join(js, 'game.js'), 'utf8');
  const create = rooms.slice(rooms.indexOf('export function createRoom('));
  const loader = rooms.slice(rooms.indexOf('async function loadRoomOnce'), rooms.indexOf('export function createRoom('));
  assert.ok(create.slice(0, create.indexOf('\nexport ')  > 0 ? create.indexOf('\nexport ') : undefined).includes('reconcileRoomObjects'), 'createRoom calls the reconcile');
  assert.ok(!loader.includes('reconcileRoomObjects'), 'loadRoomOnce does not also call it (createRoom is the one place)');
  assert.match(game, /createRoom\(startRoomId, startingRoomData,/, 'the boot path still goes through createRoom with the server payload');
});
