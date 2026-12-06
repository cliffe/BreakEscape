// Slice 3a: a collect task restored at its target completes after game_loaded at the first clear
// moment, not during initialize(). Run with: node --test test/js/objectives-collect-load.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, task, aimOf, OK, REFUSE, THROW, FIVE_XX, tick, waitFor } from './helpers/objectives-retry-harness.mjs';

const collect = (extra = {}) => task('collect_items', 'col', { targetItems: ['notes4'], targetCount: 3, ...extra });
const npcs = (map) => ({ getNPC: (id) => map[id] || null, npcs: new Map(), triggeredEvents: new Map() });

/** Harness whose restored state holds `col` at `progress`; `waitFor` rides on the saved entry. */
function load({ status = 'active', progress = 3, waitFor, tasks, answer = () => OK, pre } = {}) {
  const saved = { aims: {}, tasks: { col: { status, progress, ...(waitFor ? { waitFor } : {}) } } };
  const h = makeHarness(answer, {
    aims: [aimOf(tasks || [collect()])],
    delays: [15, 30],
    set: {},
  });
  // makeHarness initialised once with no saved state: set it and initialise again.
  h.win.gameState.objectives = saved;
  if (pre) pre(h);
  h.m.initialize([aimOf(tasks || [collect()])]);
  return h;
}

test('restore at target: no POST during initialize, one after game_loaded', async (t) => {
  const h = load();
  t.after(h.stop);
  await tick(5);
  assert.equal(h.count('col'), 0);
  assert.equal(h.m.taskIndex.col.currentCount, 3);
  h.emit('game_loaded');
  await waitFor(() => h.count('col') === 1);
  assert.equal(h.count('col'), 1);
  assert.equal(h.m._loadCompletions.size, 0);
  await waitFor(() => h.eventCount('objective_task_completed:col') === 1);
  assert.equal(h.eventCount('objective_task_completed:col'), 1);
});

test('held while a brief is pending, a scene is open or the overlay shows', async () => {
  for (const name of ['brief', 'scene', 'overlay']) {
    const g = load();
    try {
      g.win.missionBriefPending = name === 'brief';
      g.win.breakEscapeSessionOverlayShowing = name === 'overlay';
      g.win.MinigameFramework = name === 'scene' ? { currentMinigame: { container: { isConnected: true } } } : null;
      g.emit('game_loaded');
      await tick(10);
      assert.equal(g.count('col'), 0, `${name} holds the completion`);
      g.win.missionBriefPending = false;
      g.win.breakEscapeSessionOverlayShowing = false;
      g.win.MinigameFramework = null;
      // Released by its own hook, not by onBriefSettled
      if (name === 'scene') g.emit('minigame_ended', {});
      else if (name === 'overlay') g.win.fireWindowEvent('break-escape:session-overlay-closed');
      else g.m.onBriefSettled();
      await waitFor(() => g.count('col') === 1);
      assert.equal(g.count('col'), 1, `${name} released`);
    } finally { g.stop(); }
  }
});

test('a listener registered before game_loaded receives the completion event', async (t) => {
  const h = load();
  t.after(h.stop);
  let seen = 0;
  h.dispatcher.on('objective_task_completed:col', () => { seen++; });
  h.emit('game_loaded');
  await waitFor(() => seen === 1);
  assert.equal(seen, 1);
});

test('waitFor a person: waits for registration and for the room', async (t) => {
  const reg = {};
  const h = load({ waitFor: ['guard'], pre: (g) => { g.win.npcManager = npcs(reg); } });
  t.after(h.stop);
  h.emit('game_loaded');
  await tick(10);
  assert.equal(h.count('col'), 0, 'unregistered');
  reg.guard = { id: 'guard', npcType: 'person', roomId: 'lab' };
  h.m.onNpcRegistered('guard');
  h.win.currentPlayerRoom = 'hall';
  h.m.onNpcRegistered('guard');
  await tick(10);
  assert.equal(h.count('col'), 0, 'other room');
  h.win.currentPlayerRoom = '';
  h.emit('room_entered', { roomId: '' });
  await tick(10);
  assert.equal(h.count('col'), 0, 'doorway');
  h.win.currentPlayerRoom = 'lab';
  h.emit('room_entered', { roomId: 'lab' });
  await waitFor(() => h.count('col') === 1);
  assert.equal(h.count('col'), 1);
});

test('NPC registers after room_entered: onNpcRegistered posts once', async (t) => {
  const reg = {};
  const h = load({ waitFor: ['guard'], pre: (g) => { g.win.npcManager = npcs(reg); } });
  t.after(h.stop);
  h.emit('game_loaded');
  h.win.currentPlayerRoom = 'lab';
  h.emit('room_entered', { roomId: 'lab' });
  await tick(10);
  assert.equal(h.count('col'), 0);
  reg.guard = { id: 'guard', npcType: 'person', roomId: 'lab' };
  h.m.onNpcRegistered('guard');
  h.m.onNpcRegistered('guard');
  await waitFor(() => h.count('col') >= 1);
  await tick(10);
  assert.equal(h.count('col'), 1);
});

test('a room-declared phone NPC needs only registration', async (t) => {
  const reg = { desk: { id: 'desk', npcType: 'phone', roomId: 'lab' } };
  const h = load({ waitFor: ['desk'], pre: (g) => { g.win.npcManager = npcs({}); g.win.npcManager.getNPC = (id) => reg[id] || null; } });
  t.after(h.stop);
  h.win.currentPlayerRoom = 'hall';
  h.emit('game_loaded');
  await waitFor(() => h.count('col') === 1);
  assert.equal(h.count('col'), 1);
});

test('a task completed by another route is pruned, no POST', async (t) => {
  const reg = {};
  const h = load({ waitFor: ['guard'], pre: (g) => { g.win.npcManager = npcs(reg); } });
  t.after(h.stop);
  h.emit('game_loaded');
  assert.equal(h.m._loadCompletions.size, 1);
  h.emit('task_completed_by_npc', { taskId: 'col' });
  h.m.onNpcRegistered('x');
  assert.equal(h.m._loadCompletions.size, 0);
  await tick(10);
  assert.equal(h.count('col'), 1, 'only the completion the other route posted');
});

test('hooks do nothing with an empty Map or before game_loaded', async (t) => {
  const h = load({ progress: 1 });
  t.after(h.stop);
  h.m.onNpcRegistered('a');
  h.m.onBriefSettled();
  h.emit('game_loaded');
  await tick(10);
  assert.equal(h.count('col'), 0);
  const g = load();
  g.m.onNpcRegistered('a');
  g.m.onBriefSettled();
  await tick(10);
  assert.equal(g.count('col'), 0, 'before game_loaded');
  g.stop();
});

test('second initialize clears the Map and flag, and waits again', async (t) => {
  const reg = {};
  const h = load({ waitFor: ['guard'], pre: (g) => { g.win.npcManager = npcs(reg); } });
  t.after(h.stop);
  h.emit('game_loaded');
  assert.equal(h.m._gameLoadedSeen, true);
  h.m.initialize([aimOf([collect()])]);
  assert.equal(h.m._retryTimer, null, 'no backoff timer left running');
  assert.equal(h.m._sceneRecheckTimer, null, 'no scene re-check left running');
  assert.equal(h.m._gameLoadedSeen, false);
  assert.equal(h.m._loadCompletions.size, 1);
  h.emit('game_loaded');
  reg.guard = { id: 'guard', npcType: 'person', roomId: 'lab' };
  h.win.currentPlayerRoom = 'lab';
  h.emit('room_entered', { roomId: 'lab' });
  await waitFor(() => h.count('col') === 1);
  await tick(10);
  assert.equal(h.count('col'), 1);
});

test('restore below target: no POST; a live pickup counts on from the restored number', async (t) => {
  const h = load({ progress: 2 });
  t.after(h.stop);
  h.emit('game_loaded');
  await tick(10);
  assert.equal(h.count('col'), 0);
  assert.equal(h.m.taskIndex.col.currentCount, 2);
  h.win.inventory.items = [];
  h.emit('item_picked_up:notes4', { itemType: 'notes4', itemId: 'n9', itemName: 'x' });
  assert.equal(h.m.taskIndex.col.currentCount, 3);
  await waitFor(() => h.count('col') === 1);
  await tick(10);
  assert.equal(h.count('col'), 1, 'reaching the target posts the completion once');
});

test('a live completion while the load completion waits: one POST in total', async (t) => {
  const reg = {};
  const h = load({ waitFor: ['guard'], pre: (g) => { g.win.npcManager = npcs(reg); } });
  t.after(h.stop);
  h.emit('game_loaded');
  await h.m.completeTask('col');
  reg.guard = { id: 'guard', npcType: 'phone', roomId: 'lab' };
  h.m.onNpcRegistered('guard');
  await tick(15);
  assert.equal(h.count('col'), 1);
});

test('locked collect task at target: no POST on load; unlockTask posts once, quietly', async (t) => {
  const h = load({ status: 'locked', tasks: [collect({ status: 'locked' })] });
  t.after(h.stop);
  h.emit('game_loaded');
  await tick(10);
  assert.equal(h.count('col'), 0);
  h.m.unlockTask('col');
  await waitFor(() => h.count('col') === 1);
  await tick(10);
  assert.equal(h.count('col'), 1);
  assert.ok(h.m._quietIds.has('col'));
});

test('locked aim opened at target: unlockAim completes its first collect task once, quietly', async (t) => {
  const h = load({ status: 'locked', tasks: [collect({ status: 'locked' })] });
  t.after(h.stop);
  h.m.aimIndex[Object.keys(h.m.aimIndex)[0]].status = 'locked';
  h.emit('game_loaded');
  h.m.unlockAim(Object.keys(h.m.aimIndex)[0]);
  await waitFor(() => h.count('col') === 1);
  await tick(10);
  assert.equal(h.count('col'), 1);
  assert.ok(h.m._quietIds.has('col'));
});

test('unlock at target while the brief is pending or the game has not loaded: held in the Map, then completed once', async (t) => {
  const h = load({ status: 'locked', tasks: [collect({ status: 'locked' })] });
  t.after(h.stop);
  h.win.missionBriefPending = true;
  h.m.unlockTask('col');
  await tick(10);
  assert.equal(h.count('col'), 0, 'not posted before game_loaded or while the brief is pending');
  assert.equal(h.m._loadCompletions.size, 1);
  h.emit('game_loaded');
  await tick(10);
  assert.equal(h.count('col'), 0, 'brief still pending');
  h.win.missionBriefPending = false;
  h.m.onBriefSettled();
  await waitFor(() => h.count('col') === 1);
  await tick(10);
  assert.equal(h.count('col'), 1);
});

test('unlock at target with a scene open: held until the scene closes, and waits for its listener', async (t) => {
  const reg = {};
  const h = load({ status: 'locked', waitFor: ['guard'], tasks: [collect({ status: 'locked' })], pre: (g) => { g.win.npcManager = npcs(reg); } });
  t.after(h.stop);
  h.emit('game_loaded');
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  h.m.unlockTask('col');
  await tick(10);
  assert.equal(h.count('col'), 0);
  h.win.MinigameFramework = null;
  h.emit('minigame_ended', {});
  await tick(15);
  assert.equal(h.count('col'), 0, 'listener not registered yet');
  reg.guard = { id: 'guard', npcType: 'phone', roomId: 'lab' };
  h.m.onNpcRegistered('guard');
  await waitFor(() => h.count('col') === 1);
  assert.equal(h.count('col'), 1);
});

test('an NPC changing room releases a person listener waiting for the player\'s room', async (t) => {
  const reg = { guard: { id: 'guard', npcType: 'person', roomId: 'hall' } };
  const h = load({ waitFor: ['guard'], pre: (g) => { g.win.npcManager = npcs(reg); g.win.currentPlayerRoom = 'lab'; } });
  t.after(h.stop);
  h.emit('game_loaded');
  await tick(10);
  assert.equal(h.count('col'), 0);
  reg.guard.roomId = 'lab';
  h.m.onNpcRoomChanged('guard');
  await waitFor(() => h.count('col') === 1);
  assert.equal(h.count('col'), 1);
});

test('reset() clears waiting load completions', async (t) => {
  const h = load({ waitFor: ['guard'], pre: (g) => { g.win.npcManager = npcs({}); } });
  t.after(h.stop);
  assert.equal(h.m._loadCompletions.size, 1);
  h.m.reset();
  assert.equal(h.m._loadCompletions.size, 0);
});

test('locked collect task below target: unlockTask posts nothing', async (t) => {
  const h = load({ status: 'locked', progress: 1, tasks: [collect({ status: 'locked' })] });
  t.after(h.stop);
  h.m.unlockTask('col');
  await tick(15);
  assert.equal(h.count('col'), 0);
});

test('the load POST refused with evidence: task stays active, queued, no alert', async (t) => {
  const h = load({ answer: () => REFUSE });
  t.after(h.stop);
  h.emit('game_loaded');
  await waitFor(() => h.count('col') >= 1);
  await tick(5);
  assert.equal(h.m.taskIndex.col.status, 'active');
  assert.ok(h.m.retryQueue.has('col'));
  assert.equal(h.alerts.length, 0);
});

test('a transient failure on the load POST is queued and re-posted', async (t) => {
  let n = 0;
  const h = load({ answer: () => (++n === 1 ? THROW : OK) });
  t.after(h.stop);
  h.emit('game_loaded');
  assert.ok(await waitFor(() => h.count('col') >= 2, { timeout: 2000 }));
});

test('a completed task restored with progress: no POST', async (t) => {
  const h = load({});
  t.after(h.stop);
  h.win.gameState.objectives = { aims: {}, tasks: { col: { status: 'completed', progress: 3 } } };
  h.m.initialize([aimOf([collect()])]);
  h.emit('game_loaded');
  await tick(10);
  assert.equal(h.count('col'), 0);
});
