// Objective completion retry, slice 4: the unlock hook. A task whose own event arrived while it was
// locked and a completion was pending (a late door unlock, say) is completed at the moment it unlocks.
// Plan: tmp/handover/be0/plans/OBJECTIVE_RETRY_PLAN.md, section 3.8 and cases C1 to C12.
//
// Real timers are avoided where possible: delays are [] (no clock) and drains are called by hand;
// a first attempt that must fail uses completeTask(id, { single: true }) (one POST, no in-line waits).
//
// Run with: node test/js/objectives-retry-unlock-hook.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeHarness, aimOf, concludingAim, task, tick, waitFor, roomChain,
  OK, FIVE_XX, PLAIN_REFUSAL,
} from './helpers/objectives-retry-harness.mjs';

const REFUSE_EVIDENCE = { success: false, error: 'Not yet', reason: 'evidence', retryable: true };
const ENTER_OFFICE = { roomId: 'office1' };
const status = (h, id) => h.m.taskIndex[id].status;

/** The parent (id `parent`) fails while st.bad; every other id (and the unlock POST) answers OK. */
function gated(parent, extra = {}) {
  const st = { bad: true, ...extra };
  const answer = (id) => (id === parent && st.bad ? (st.reply || FIVE_XX) : (st.other?.[id] || OK));
  return { st, answer };
}

const objectChain = () => [
  task('enter_room', 'enter_office', { targetRoom: 'office1', onComplete: { unlockTask: 'open_safe' } }),
  task('unlock_object', 'open_safe', { targetObject: 'safe', status: 'locked' }),
];
const collectChain = () => [
  task('unlock_object', 'open_cab', { targetObject: 'cab', onComplete: { unlockTask: 'collect_docs' } }),
  task('collect_items', 'collect_docs', { targetItems: ['notes4'], targetCount: 2, status: 'locked' }),
];
const item = (id) => ({ scenarioData: { type: 'notes4', id, name: id } });
const pickup = (h, id) => h.emit(`item_picked_up:notes4`, { itemType: 'notes4', itemId: id, itemName: id });

test('C1 room chain: the child, entered while locked, completes when the late parent lands, with no further event', async (t) => {
  const { st, answer } = gated('unlock_office');
  const h = makeHarness(answer, { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  assert.ok(h.m.retryQueue.has('unlock_office') && h.m._transientQueued.has('unlock_office'));
  h.emit('room_entered', ENTER_OFFICE);
  assert.equal(h.count('enter_office'), 0, 'nothing posted for the locked child');
  assert.ok(h.m._missedWhileLocked.has('enter_office'));
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.equal(status(h, 'unlock_office'), 'completed');
  assert.equal(h.m._missedWhileLocked.has('enter_office'), false, 'the hook took the child out of the record');
  assert.ok(await waitFor(() => status(h, 'enter_office') === 'completed'), 'the child completed with no new event');
  assert.equal(h.count('enter_office'), 1, 'posted exactly once');
  assert.equal(h.eventCount('objective_task_completed:enter_office'), 1);
  assert.equal(h.m._missedWhileLocked.size, 0);
});

test('C2 object chain: item_unlocked for the locked child is recorded, and the child completes after the drain', async (t) => {
  const { st, answer } = gated('enter_office');
  const h = makeHarness(answer, { aims: [aimOf(objectChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('enter_office', { single: true });
  assert.ok(h.m._transientQueued.has('enter_office'));
  h.emit('item_unlocked', { itemId: 'safe', itemType: 'safe', itemName: 'safe' });
  assert.equal(h.count('open_safe'), 0);
  assert.ok(h.m._missedWhileLocked.has('open_safe'));
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => status(h, 'open_safe') === 'completed'));
  assert.equal(h.count('open_safe'), 1);
  assert.deepEqual(h.win.gameState.unlockedObjects, [], 'the hook never writes the unlocked-object list');
});

test('C3 collect chain: pickups while locked count nothing; the recount at unlock posts the right count once', async (t) => {
  const { st, answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(collectChain())], delays: [] });
  t.after(h.stop);
  h.emit('game_loaded'); // live play: an unlock at target completes once the game has loaded
  await h.m.completeTask('open_cab', { single: true });
  h.win.inventory.items.push(item('n1'), item('n2'));
  pickup(h, 'n1'); pickup(h, 'n2');
  const child = h.m.taskIndex.collect_docs;
  assert.equal(child.currentCount || 0, 0, 'nothing counted while locked');
  assert.ok(h.m._missedWhileLocked.has('collect_docs'));
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => child.status === 'completed'));
  assert.equal(h.count('collect_docs'), 1);
  const req = h.reqs.find((r) => r.taskId === 'collect_docs');
  assert.equal(req.body.currentCount, 2);
});

test('C3b collect chain: too few items at unlock leaves the task active and unposted', async (t) => {
  const { st, answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(collectChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('open_cab', { single: true });
  h.win.inventory.items.push(item('n1'));
  pickup(h, 'n1');
  st.bad = false;
  await h.m.drainRetryQueue();
  await tick(30);
  assert.equal(status(h, 'collect_docs'), 'active');
  assert.equal(h.count('collect_docs'), 0);
  assert.equal(h.m.taskIndex.collect_docs.currentCount, 1, 'the recount keeps the count it found');
});

test('C4 slow first attempt: the child completes when the unresolved parent POST succeeds, with no queue', async (t) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const h = makeHarness((id) => (id === 'unlock_office' ? gate : OK), { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  const parent = h.m.completeTask('unlock_office');
  assert.equal(status(h, 'unlock_office'), 'completing');
  h.emit('room_entered', ENTER_OFFICE);
  assert.ok(h.m._missedWhileLocked.has('enter_office'));
  release(OK);
  await parent;
  assert.ok(await waitFor(() => status(h, 'enter_office') === 'completed'));
  assert.equal(h.count('enter_office'), 1);
  assert.equal(h.m.retryQueue.size, 0, 'no queue was involved');
});

test('C5 aim unlock: a locked aim whose first task met its event completes when the aim opens', async (t) => {
  const { st, answer } = gated('unlock_office');
  const aims = [
    aimOf([task('unlock_room', 'unlock_office', { targetRoom: 'office1', onComplete: { unlockAim: 'aim2' } })]),
    { aimId: 'aim2', title: 'Aim 2', status: 'locked', order: 1,
      tasks: [task('enter_room', 'enter_office', { targetRoom: 'office1', status: 'locked' })] },
  ];
  const h = makeHarness(answer, { aims, delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  h.emit('room_entered', ENTER_OFFICE);
  assert.ok(h.m._missedWhileLocked.has('enter_office'));
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => status(h, 'enter_office') === 'completed'));
  assert.equal(h.count('enter_office'), 1);
  assert.equal(h.m.aimIndex.aim2.status === 'locked', false);
});

test('C6 cascade: all three tasks complete from one drain, each posted once', async (t) => {
  const { st, answer } = gated('unlock_office');
  const tasks = [
    task('unlock_room', 'unlock_office', { targetRoom: 'office1', onComplete: { unlockTask: 'enter_office' } }),
    task('enter_room', 'enter_office', { targetRoom: 'office1', status: 'locked', onComplete: { unlockTask: 'open_safe' } }),
    task('unlock_object', 'open_safe', { targetObject: 'safe', status: 'locked' }),
  ];
  const h = makeHarness(answer, { aims: [aimOf(tasks)], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  h.emit('room_entered', ENTER_OFFICE);
  h.emit('item_unlocked', { itemId: 'safe', itemType: 'safe', itemName: 'safe' });
  assert.deepEqual([...h.m._missedWhileLocked].sort(), ['enter_office', 'open_safe']);
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => ['unlock_office', 'enter_office', 'open_safe'].every((id) => status(h, id) === 'completed')));
  for (const id of ['enter_office', 'open_safe']) assert.equal(h.count(id), 1, id);
  assert.ok(await waitFor(() => h.m._missedWhileLocked.size === 0));
});

test('C7 nothing pending, nothing changes: an early event is not recorded and the unlocked task waits as before', async (t) => {
  const h = makeHarness(() => OK, { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  h.emit('room_entered', ENTER_OFFICE);
  assert.equal(h.m._missedWhileLocked.size, 0);
  h.m.unlockTask('enter_office');
  await tick(20);
  assert.equal(h.count('enter_office'), 0);
  assert.equal(status(h, 'enter_office'), 'active');
  assert.equal(h.m._missedWhileLocked.size, 0);
  h.emit('room_entered', ENTER_OFFICE);
  assert.ok(await waitFor(() => status(h, 'enter_office') === 'completed'), 'a second event completes it, as today');
});

test('C8 a retryable (evidence) entry alone does not open the recording window', async (t) => {
  const { answer } = gated('unlock_office', { reply: REFUSE_EVIDENCE });
  const h = makeHarness(answer, { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  assert.ok(h.m.retryQueue.has('unlock_office'));
  assert.equal(h.m._transientQueued.size, 0);
  assert.equal(h.m._completionPending(), false);
  h.emit('room_entered', ENTER_OFFICE);
  assert.equal(h.m._missedWhileLocked.size, 0);
});

test('C9 the record is forgotten once nothing is pending: a plain refusal on a drain empties it', async (t) => {
  const { st, answer } = gated('unlock_office');
  const h = makeHarness(answer, { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  h.emit('room_entered', ENTER_OFFICE);
  assert.ok(h.m._missedWhileLocked.has('enter_office'));
  st.reply = PLAIN_REFUSAL;
  await h.m.drainRetryQueue();
  assert.equal(h.m.retryQueue.size, 0);
  assert.equal(h.m._missedWhileLocked.size, 0, 'forgotten');
  h.m.unlockTask('enter_office');
  await tick(30);
  assert.equal(h.count('enter_office'), 0, 'a later unlock posts nothing');
  assert.equal(status(h, 'enter_office'), 'active');
});

test('C9b forgotten after a first attempt too: a slow parent refused for good leaves no record', async (t) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const h = makeHarness((id) => (id === 'unlock_office' ? gate : OK), { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  const parent = h.m.completeTask('unlock_office');
  h.emit('room_entered', ENTER_OFFICE);
  assert.ok(h.m._missedWhileLocked.has('enter_office'));
  release(PLAIN_REFUSAL);
  await parent;
  assert.equal(h.m._missedWhileLocked.size, 0, 'the wrapper forgot it when the completion ended');
  h.m.unlockTask('enter_office');
  await tick(30);
  assert.equal(h.count('enter_office'), 0);
  assert.equal(status(h, 'enter_office'), 'active');
});

test('C9c the kept pickups go with the record when the window closes', async (t) => {
  const { st, answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(notesChain(3))], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('open_cab', { single: true });
  notesPickup(h, 'n1');
  assert.equal(h.m._missedPickups.size, 1, 'kept while the completion is pending');
  st.reply = PLAIN_REFUSAL;
  await h.m.drainRetryQueue();
  assert.equal(h.m.retryQueue.size, 0);
  assert.equal(h.m._missedWhileLocked.size, 0);
  assert.equal(h.m._missedPickups.size, 0, 'forgotten with the record');
});

test('C10a quiet: a refused hook completion raises no Objective Blocked alert', async (t) => {
  const { st, answer } = gated('unlock_office', { other: { enter_office: PLAIN_REFUSAL } });
  const h = makeHarness(answer, { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  h.emit('room_entered', ENTER_OFFICE);
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => h.count('enter_office') === 1));
  await tick(30);
  assert.equal(status(h, 'enter_office'), 'active');
  assert.ok(!h.alertTitles().includes('Objective Blocked'), `alerts: ${h.alertTitles()}`);
});

test('C10b held: a hook completion that would conclude the mission waits for the scene to close', async (t) => {
  const { st, answer } = gated('unlock_vault', { other: { conclude_enter: { success: true, missionConcluded: true } } });
  const aims = [
    aimOf([task('unlock_room', 'unlock_vault', { targetRoom: 'vault', onComplete: { unlockTask: 'conclude_enter' } })]),
    { aimId: 'ending', title: 'Ending', status: 'active', order: 1, missionConclusion: true,
      tasks: [task('enter_room', 'conclude_enter', { targetRoom: 'vault', status: 'locked' })] },
  ];
  const h = makeHarness(answer, { aims, delays: [] });
  t.after(h.stop);
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  await h.m.completeTask('unlock_vault', { single: true });
  h.emit('room_entered', { roomId: 'vault' });
  assert.ok(h.m._missedWhileLocked.has('conclude_enter'));
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.equal(status(h, 'unlock_vault'), 'completed');
  assert.equal(h.count('conclude_enter'), 0, 'not posted while the scene is open');
  assert.ok(h.m.retryQueue.has('conclude_enter'), 'queued for the scene-close drain');
  assert.equal(h.m._transientQueued.has('conclude_enter'), false, 'a held id is not a transient failure');
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  await tick(0);
  assert.ok(await waitFor(() => status(h, 'conclude_enter') === 'completed'));
  assert.equal(h.count('conclude_enter'), 1);
});

test('C11 the load-time collect reconcile completes after game_loaded (slice 3a), same currentCount in the POST', async (t) => {
  const tasks = [task('collect_items', 'collect_docs', { targetItems: ['notes4'], targetCount: 2 })];
  const h = makeHarness(() => OK, { aims: [aimOf(tasks)], delays: [] });
  t.after(h.stop);
  h.win.inventory.items.push(item('n1'), item('n2'));
  h.m.reconcileWithGameState();
  await tick(10);
  assert.equal(h.count('collect_docs'), 0, 'nothing posts before game_loaded');
  h.emit('game_loaded');
  assert.ok(await waitFor(() => status(h, 'collect_docs') === 'completed'));
  assert.equal(h.count('collect_docs'), 1);
  assert.equal(h.reqs.find((r) => r.taskId === 'collect_docs').body.currentCount, 2);
  // short of the target: counted, not completed
  const h2 = makeHarness(() => OK, { aims: [aimOf([task('collect_items', 'c2', { targetItems: ['notes4'], targetCount: 3 })])], delays: [] });
  t.after(h2.stop);
  h2.win.inventory.items.push(item('n1'));
  h2.m.reconcileWithGameState();
  await tick(20);
  assert.equal(h2.m.taskIndex.c2.currentCount, 1);
  assert.equal(h2.count('c2'), 0);
});

test('C12 the wrapper keeps the synchronous completing mark, and replacing completeTask still intercepts handlers', async (t) => {
  const h = makeHarness(() => OK, { aims: [aimOf([task('custom', 'x'), task('enter_room', 'enter_office', { targetRoom: 'office1' })])], delays: [] });
  t.after(h.stop);
  const p = h.m.completeTask('x');
  assert.equal(status(h, 'x'), 'completing', 'marked before the first await');
  await p;
  assert.equal(status(h, 'x'), 'completed');
  const seen = [];
  h.m.completeTask = (id) => { seen.push(id); };
  h.emit('room_entered', ENTER_OFFICE);
  assert.deepEqual(seen, ['enter_office']);
});

// ---- R1 fix round -------------------------------------------------------------------------------

// m01's collect_operational_evidence: notes go to the Notepad and never into window.inventory.items,
// so the unlock hook has to count the pickups it saw, as the live handler does.
const notesPickup = (h, id, extra = {}) => h.emit('item_picked_up:notes4', { itemType: 'notes4', itemId: id, itemName: id, ...extra });
const notesChain = (count = 3) => [
  task('unlock_object', 'open_cab', { targetObject: 'cab', onComplete: { unlockTask: 'collect_docs' } }),
  task('collect_items', 'collect_docs', { targetItems: ['notes4'], targetCount: count, status: 'locked', showProgress: true }),
];

test('C13 notes-type collect task: pickups while locked (none in the inventory) complete it at unlock with the right count', async (t) => {
  const { st, answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(notesChain(3))], delays: [] });
  t.after(h.stop);
  h.emit('game_loaded'); // live play: an unlock at target completes once the game has loaded
  await h.m.completeTask('open_cab', { single: true });
  notesPickup(h, 'n1'); notesPickup(h, 'n2'); notesPickup(h, 'n3');
  const child = h.m.taskIndex.collect_docs;
  assert.equal(child.currentCount || 0, 0, 'nothing counted while locked');
  assert.equal(h.win.inventory.items.length, 0, 'the notes are not in the inventory');
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => child.status === 'completed'));
  assert.equal(h.count('collect_docs'), 1);
  assert.equal(h.reqs.find((r) => r.taskId === 'collect_docs').body.currentCount, 3);
  assert.ok(!h.alertTitles().includes('Objective Blocked'));
});

test('C13b notes-type collect task: short of the target at unlock keeps the count and posts nothing; a live pickup then finishes it', async (t) => {
  const { st, answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(notesChain(3))], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('open_cab', { single: true });
  notesPickup(h, 'n1'); notesPickup(h, 'n2');
  const progressPuts = [];
  const realSync = h.m.syncTaskProgress.bind(h.m);
  h.m.syncTaskProgress = (taskId, progress) => { progressPuts.push({ taskId, progress }); return realSync(taskId, progress); };
  let notified = 0;
  h.m.addListener(() => { notified += 1; });
  st.bad = false;
  await h.m.drainRetryQueue();
  await tick(30);
  const child = h.m.taskIndex.collect_docs;
  assert.equal(child.status, 'active');
  assert.equal(child.currentCount, 2);
  assert.equal(h.count('collect_docs'), 0);
  assert.equal(h.m._missedPickups.size, 0, 'the replayed record was dropped');
  assert.deepEqual(progressPuts.filter((p) => p.taskId === 'collect_docs'), [{ taskId: 'collect_docs', progress: 2 }], 'one progress PUT carries the partial count');
  assert.ok(notified > 0, 'a listener was told of the partial count');
  notesPickup(h, 'n3');
  assert.ok(await waitFor(() => child.status === 'completed'));
  assert.equal(h.reqs.find((r) => r.taskId === 'collect_docs').body.currentCount, 3);
});

test('C14 no double count: items both in the inventory and in the record count once, a repeated pickup once', async (t) => {
  const { st, answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(notesChain(3))], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('open_cab', { single: true });
  h.win.inventory.items.push(item('n1'), item('n2'));
  notesPickup(h, 'n1'); notesPickup(h, 'n2'); notesPickup(h, 'n2');
  st.bad = false;
  await h.m.drainRetryQueue();
  await tick(30);
  const child = h.m.taskIndex.collect_docs;
  assert.equal(child.currentCount, 2, 'two items, not four');
  assert.equal(child.status, 'active');
  assert.equal(h.count('collect_docs'), 0);
});

test('C14b the same pickup emitted many times keeps one entry', async (t) => {
  const { answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(notesChain(3))], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('open_cab', { single: true });
  for (let i = 0; i < 50; i += 1) notesPickup(h, 'n1');
  notesPickup(h, 'n2');
  assert.equal(h.m._missedPickups.get('collect_docs').length, 2, 'one entry per item');
});

test('C15 a pickup that does not match the task is not kept', async (t) => {
  const { answer } = gated('open_cab');
  const h = makeHarness(answer, { aims: [aimOf(notesChain(3))], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('open_cab', { single: true });
  h.emit('item_picked_up:lockpick', { itemType: 'lockpick', itemId: 'lp', itemName: 'lp' });
  assert.equal(h.m._missedWhileLocked.size, 0);
  assert.equal(h.m._missedPickups.size, 0);
});

test('m2a events that match no locked task record nothing while a completion is pending', async (t) => {
  const { answer } = gated('unlock_office');
  const tasks = [
    task('unlock_room', 'unlock_office', { targetRoom: 'office1' }),
    task('enter_room', 'enter_office', { targetRoom: 'office1', status: 'locked' }),
    task('unlock_object', 'open_safe', { targetObject: 'safe', status: 'locked' }),
    task('collect_items', 'collect_docs', { targetItems: ['notes4'], targetCount: 2, status: 'locked' }),
    task('unlock_room', 'unlock_vault', { targetRoom: 'vault', status: 'locked' }),
  ];
  const h = makeHarness(answer, { aims: [aimOf(tasks)], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  assert.ok(h.m._completionPending());
  h.emit('room_entered', { roomId: 'lobby' });
  h.emit('item_unlocked', { itemId: 'other', itemType: 'other', itemName: 'other' });
  h.emit('item_picked_up:lockpick', { itemType: 'lockpick', itemId: 'lp', itemName: 'lp' });
  h.emit('door_unlocked', { roomId: 'x', connectedRoom: 'lobby' });
  assert.equal(h.m._missedWhileLocked.size, 0);
  assert.equal(h.m._missedPickups.size, 0);
});

test('m2b a locked unlock_room child whose door opens while the parent is pending completes at unlock', async (t) => {
  const { st, answer } = gated('open_cab');
  const tasks = [
    task('unlock_object', 'open_cab', { targetObject: 'cab', onComplete: { unlockTask: 'unlock_vault' } }),
    task('unlock_room', 'unlock_vault', { targetRoom: 'vault', status: 'locked' }),
  ];
  const h = makeHarness(answer, { aims: [aimOf(tasks)], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('open_cab', { single: true });
  h.emit('door_unlocked', { roomId: 'office1', connectedRoom: 'vault' });
  assert.ok(h.m._missedWhileLocked.has('unlock_vault'));
  assert.equal(h.count('unlock_vault'), 0);
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => status(h, 'unlock_vault') === 'completed'));
  assert.equal(h.count('unlock_vault'), 1);
});

test('m2c initialize clears the record, also when the new task list is empty', async (t) => {
  const { answer } = gated('unlock_office');
  const h = makeHarness(answer, { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  h.emit('room_entered', ENTER_OFFICE);
  assert.ok(h.m._missedWhileLocked.size > 0);
  await h.m.initialize([aimOf(roomChain())]);
  assert.equal(h.m._missedWhileLocked.size, 0);
  h.m._missedWhileLocked.add('enter_office');
  h.m._missedPickups.set('enter_office', [{}]);
  await h.m.initialize([]);
  assert.equal(h.m._missedWhileLocked.size, 0);
  assert.equal(h.m._missedPickups.size, 0);
});

test('m1a quiet stays on a re-post: a hook POST answered 503, then refused for good on a drain, raises no Objective Blocked', async (t) => {
  const { st, answer } = gated('unlock_office', { other: { enter_office: FIVE_XX } });
  const h = makeHarness(answer, { aims: [aimOf(roomChain())], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('unlock_office', { single: true });
  h.emit('room_entered', ENTER_OFFICE);
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(await waitFor(() => h.count('enter_office') >= 1));
  assert.ok(await waitFor(() => h.m.retryQueue.has('enter_office')), 'the 503 queued it');
  assert.ok(h.m._quietIds.has('enter_office'));
  st.other.enter_office = PLAIN_REFUSAL;
  await h.m.drainRetryQueue();
  await tick(30);
  assert.equal(status(h, 'enter_office'), 'active');
  assert.ok(!h.alertTitles().includes('Objective Blocked'), `alerts: ${h.alertTitles()}`);
});

test('m1b quiet on the held branch: the scene-close drain refused for good raises no Objective Blocked', async (t) => {
  const { st, answer } = gated('unlock_vault', { other: { conclude_enter: PLAIN_REFUSAL } });
  const aims = [
    aimOf([task('unlock_room', 'unlock_vault', { targetRoom: 'vault', onComplete: { unlockTask: 'conclude_enter' } })]),
    { aimId: 'ending', title: 'Ending', status: 'active', order: 1, missionConclusion: true,
      tasks: [task('enter_room', 'conclude_enter', { targetRoom: 'vault', status: 'locked' })] },
  ];
  const h = makeHarness(answer, { aims, delays: [] });
  t.after(h.stop);
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  await h.m.completeTask('unlock_vault', { single: true });
  h.emit('room_entered', { roomId: 'vault' });
  st.bad = false;
  await h.m.drainRetryQueue();
  assert.ok(h.m.retryQueue.has('conclude_enter'));
  assert.ok(h.m._quietIds.has('conclude_enter'));
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  assert.ok(await waitFor(() => h.count('conclude_enter') >= 1));
  await tick(30);
  assert.ok(!h.alertTitles().includes('Objective Blocked'), `alerts: ${h.alertTitles()}`);
});
