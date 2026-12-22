// A safe opened while its unlock_object task is still locked (the player has not used the PC that
// unlocks the task) must still complete the task once the task unlocks. handleObjectUnlock used to
// record a locked task's event only while a completion was pending, so with nothing pending the event
// was dropped and the task stayed active for ever. It now remembers the opened object, and
// unlockTask -> _reconcileUnlocked -> reconcileRoomObjects posts the completion.
// The same gap held for unlock_room and enter_room: their room state is read again when the task unlocks.
//
// Run with: node test/js/objectives-locked-unlock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, task, waitFor, tick, OK } from './helpers/objectives-retry-harness.mjs';

const chain = (status = 'locked') => [
  task('unlock_object', 'unlock_safe', {
    targetObject: 'office_safe', status,
    onComplete: { unlockTask: 'after_safe', setGlobal: { safe_done: true } },
  }),
  task('custom', 'after_safe', { status: 'locked' }),
];
const safe = { id: 'office_safe', name: 'Safe', type: 'safe', lockType: 'pin', locked: false };

// The harness shows toasts through gameAlert: a task unlock is "Objective Updated", a done task "Task Complete".
// P (R3 M2): a done task and the unlock it chains in the same run are one batch toast ("2 updates"), so a
// done toast is counted by its "✓ " line, whichever toast carries it.
const doneToasts = (h) => h.alerts.filter((a) => String(a[0]).split('\n').some((l) => l.startsWith('✓ '))).length;
const globalChanges = (h) => h.eventCount('global_variable_changed:safe_done');

test('live: safe opened while the task is locked completes it when it unlocks, once, with a toast', async (t) => {
  const h = makeHarness(() => OK, { tasks: chain() });
  t.after(h.stop);
  h.m.handleObjectUnlock('Safe', 'safe', 'office_safe');
  await tick(20);
  assert.equal(h.count('unlock_safe'), 0, 'nothing posted while locked');
  h.m.unlockTask('unlock_safe');
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'), 'task completes after unlock');
  await tick(30);
  assert.equal(h.count('unlock_safe'), 1, 'one POST');
  assert.equal(doneToasts(h), 1, 'the done toast shows once');
  assert.equal(h.m.taskIndex.after_safe.status, 'active', 'unlockTask chain fired');
  assert.deepEqual(h.alertTitles(), ['Objective Updated', '2 updates'], 'unlock, then done and chained unlock as one batch');
  assert.equal(h.alerts[1][0], '✓ unlock_safe\nNew Task: after_safe', 'done line first, then the chained unlock');
  assert.equal(globalChanges(h), 1, 'setGlobal chain fired once');
  assert.equal(h.eventCount('objective_task_completed:unlock_safe'), 1, 'completion event once');
});

test('reload: safe served open while the task is locked completes it when it unlocks, with one done toast', async (t) => {
  const h = makeHarness(() => OK, { tasks: chain() });
  t.after(h.stop);
  h.m.reconcileRoomObjects({ objects: [safe] });
  await tick(20);
  assert.equal(h.count('unlock_safe'), 0);
  h.m.unlockTask('unlock_safe');
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'), 'task completes after unlock');
  await tick(30);
  assert.equal(h.count('unlock_safe'), 1);
  assert.equal(doneToasts(h), 1);
  assert.equal(globalChanges(h), 1);
  assert.equal(h.alertTitles().includes('Objective Blocked'), false, 'no refusal alert');
});

test('a locked task whose object was never opened stays active after it unlocks', async (t) => {
  const h = makeHarness(() => OK, { tasks: chain() });
  t.after(h.stop);
  h.m.handleObjectUnlock('Cabinet', 'cabinet', 'other_cabinet');
  h.m.unlockTask('unlock_safe');
  await tick(50);
  assert.equal(h.count('unlock_safe'), 0);
  assert.equal(h.m.taskIndex.unlock_safe.status, 'active');
  assert.equal(globalChanges(h), 0);
});

test('an active task is unchanged: the live event completes it once', async (t) => {
  const h = makeHarness(() => OK, { tasks: chain('active') });
  t.after(h.stop);
  h.m.handleObjectUnlock('Safe', 'safe', 'office_safe');
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'));
  await tick(30);
  assert.equal(h.count('unlock_safe'), 1);
  assert.equal(globalChanges(h), 1);
  assert.equal(h.m.taskIndex.after_safe.status, 'active');
});

test('a task that is not unlocked stays locked and unposted, whatever opened', async (t) => {
  const h = makeHarness(() => OK, { tasks: chain() });
  t.after(h.stop);
  h.m.handleObjectUnlock('Safe', 'safe', 'office_safe');
  await tick(50);
  assert.equal(h.m.taskIndex.unlock_safe.status, 'locked');
  assert.equal(h.posts.length, 0);
});

// --- room tasks: the state they read is on record, so the unlock re-reads it ---

const roomTasks = () => [
  task('unlock_room', 'open_lab', { targetRoom: 'lab', status: 'locked' }),
  task('enter_room', 'visit_lab', { targetRoom: 'lab', status: 'locked' }),
];

test('unlock_room: room unlocked while the task was locked completes it on unlock', async (t) => {
  const h = makeHarness(() => OK, { tasks: roomTasks() });
  t.after(h.stop);
  h.m.handleRoomUnlock('lab');
  h.win.gameState.unlockedRooms.push('lab');
  h.m.unlockTask('open_lab');
  assert.ok(await waitFor(() => h.m.taskIndex.open_lab.status === 'completed'));
  assert.equal(h.count('open_lab'), 1);
});

test('enter_room: room visited while the task was locked completes it on unlock', async (t) => {
  const h = makeHarness(() => OK, { tasks: roomTasks() });
  t.after(h.stop);
  h.m.handleRoomEntered('lab');
  h.win.discoveredRooms = new Set(['lab']);
  h.m.unlockTask('visit_lab');
  assert.ok(await waitFor(() => h.m.taskIndex.visit_lab.status === 'completed'));
  assert.equal(h.count('visit_lab'), 1);
});

test('enter_room after a reload: the saved room counts when the task unlocks', async (t) => {
  const h = makeHarness(() => OK, { tasks: roomTasks(), scenario: { savedCurrentRoom: 'lab' } });
  t.after(h.stop);
  h.m.unlockTask('visit_lab');
  assert.ok(await waitFor(() => h.m.taskIndex.visit_lab.status === 'completed'));
});

test('unlock_room: a room in discoveredRooms the server refuses gives no Objective Blocked popup', async (t) => {
  // discoveredRooms can hold a room the server does not count as unlocked (a tailgated or NPC-discovered one)
  const h = makeHarness(() => ({ success: false, error: 'Room not unlocked' }), { tasks: roomTasks() });
  t.after(h.stop);
  h.win.discoveredRooms = new Set(['lab']);
  h.m.unlockTask('open_lab');
  assert.ok(await waitFor(() => h.count('open_lab') === 1), 'the completion was posted');
  await tick(50);
  assert.equal(h.alertTitles().includes('Objective Blocked'), false, 'no blocked popup');
  assert.equal(h.m.taskIndex.open_lab.status, 'active', 'the task stays active');
  assert.equal(h.count('open_lab'), 1, 'one POST, a refusal is not queued');
});

test('enter_room: a refusal at unlock time is quiet too', async (t) => {
  const h = makeHarness(() => ({ success: false, error: 'Room not reached' }), { tasks: roomTasks() });
  t.after(h.stop);
  h.win.discoveredRooms = new Set(['lab']);
  h.m.unlockTask('visit_lab');
  assert.ok(await waitFor(() => h.count('visit_lab') === 1));
  await tick(50);
  assert.equal(h.alertTitles().includes('Objective Blocked'), false);
  assert.equal(h.m.taskIndex.visit_lab.status, 'active');
});

test('a quiet unlock-time completion still shows its Task Complete toast', async (t) => {
  const h = makeHarness(() => OK, { tasks: roomTasks() });
  t.after(h.stop);
  h.win.discoveredRooms = new Set(['lab']);
  h.m.unlockTask('open_lab');
  assert.ok(await waitFor(() => h.m.taskIndex.open_lab.status === 'completed'));
  await tick(30);
  assert.equal(doneToasts(h), 1);
});

test('room tasks stay active when the room was neither unlocked nor visited', async (t) => {
  const h = makeHarness(() => OK, { tasks: roomTasks() });
  t.after(h.stop);
  h.win.discoveredRooms = new Set(['hall']);
  h.m.unlockTask('open_lab');
  h.m.unlockTask('visit_lab');
  await tick(50);
  assert.equal(h.posts.filter((p) => p === 'open_lab' || p === 'visit_lab').length, 0);
  assert.equal(h.m.taskIndex.open_lab.status, 'active');
  assert.equal(h.m.taskIndex.visit_lab.status, 'active');
});
