// Owner picks of 7 Dec 2026, round 2, client side:
//   card 4  the leave prompt drops after the same task answers the same 5xx five times in the slow tail
//   card 5  retryable refusals stay out of the prompt (documented), and a reload re-posts an enter_room
//           task whose room the server last saw the player in
//   card 15 an unlock_object task whose object was served open ticks when it becomes active (chain child)
//   (card 9, the Start over text on a concluded game, is in session-restart-concluded.test.mjs)
//
// Run with: bin/test-js test/js/objectives-r2-client-picks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, plainTasks, task, aimOf, tick, waitFor, OK, FIVE_XX, THROW, REFUSE, http } from './helpers/objectives-retry-harness.mjs';

const guards = (h) => { let n = 0; h.win.fireWindowEvent('beforeunload', { preventDefault() { n++; } }); return n; };
// One clock re-post of `id`, as the backoff timer would make it.
const clockPost = async (h, id = 'a') => {
  h.m._retryDueAt.set(id, Date.now());
  await h.m.drainRetryQueue({ timed: true, now: Date.now() });
};
const tailHarness = (answer) => makeHarness(answer, {
  tasks: plainTasks('a'), delays: [100000], set: { _retryMaxTimedAttempts: 2 },
});

test('R4a five same-5xx failures in the slow tail drop the prompt; the task keeps retrying', async (t) => {
  let bad = true;
  const h = tailHarness(() => (bad ? FIVE_XX : OK));
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(guards(h), 1, 'queued: prompt on');
  await clockPost(h); await clockPost(h); // the two fast attempts: not counted
  assert.equal(h.m._tailFails.size, 0, 'fast attempts do not count');
  for (let i = 1; i <= 4; i++) { await clockPost(h); assert.equal(guards(h), 1, `tail failure ${i}: still prompting`); }
  await clockPost(h);
  assert.equal(guards(h), 0, 'fifth same 5xx: the prompt is dropped');
  assert.equal(h.windowListeners('beforeunload'), 0, 'the listener is removed');
  assert.ok(h.m.retryQueue.has('a'), 'still queued');
  await clockPost(h);
  assert.ok(h.m.retryQueue.has('a'), 'still retried quietly');
  bad = false;
  await clockPost(h);
  assert.equal(h.m.taskIndex.a.status, 'completed', 'saves once the server recovers');
  assert.equal(h.m._tailFails.size, 0);
});

test('R4b a different 5xx restarts the count', async (t) => {
  let n = 0;
  const h = tailHarness(() => (n++ % 2 ? http(500) : FIVE_XX));
  t.after(h.stop);
  await h.m.completeTask('a');
  for (let i = 0; i < 12; i++) await clockPost(h);
  assert.equal(guards(h), 1, 'alternating 503 and 500 never reaches five in a row');
});

test('R4c a network failure restarts the count', async (t) => {
  let call = 0; // counts clock re-posts only (the player's own POST retries inline several times)
  let clock = false;
  const h = tailHarness(() => { if (!clock) return FIVE_XX; call++; return call === 5 ? THROW : FIVE_XX; });
  t.after(h.stop);
  await h.m.completeTask('a');
  clock = true;
  await clockPost(h); await clockPost(h); // clock posts 1, 2: fast
  for (let i = 0; i < 2; i++) await clockPost(h); // posts 3, 4: tail 1, 2
  assert.equal(h.m._tailFails.get('a').n, 2);
  await clockPost(h);                    // post 5: network failure
  assert.equal(h.m._tailFails.has('a'), false, 'reset');
  for (let i = 0; i < 4; i++) await clockPost(h);
  assert.equal(guards(h), 1, 'four since the reset: still prompting');
  await clockPost(h);
  assert.equal(guards(h), 0, 'five since the reset: dropped');
});

test('R4d a player-driven failure does not count, and another task can still raise the prompt', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a', 'b'), delays: [100000], set: { _retryMaxTimedAttempts: 2 } });
  t.after(h.stop);
  await h.m.completeTask('a');
  await clockPost(h); await clockPost(h);
  for (let i = 0; i < 3; i++) await clockPost(h);
  assert.equal(h.m._tailFails.get('a').n, 3);
  await h.m.completeTask('a');           // the player acts again: a 5xx outside the clock
  await h.m.drainRetryQueue();           // and an event-driven drain
  assert.equal(h.m._tailFails.get('a').n, 3, 'neither incremented nor reset');
  for (let i = 0; i < 2; i++) await clockPost(h);
  assert.equal(guards(h), 0, 'a dropped after five clock failures');
  await h.m.completeTask('b');
  assert.equal(guards(h), 1, 'a fresh outage on b arms the prompt again');
});

test('R4e a throttle (429) in the tail restarts the count, as the owner picked "same 5xx in a row"', async (t) => {
  let answers = [];
  const h = tailHarness(() => answers.shift() || FIVE_XX);
  t.after(h.stop);
  await h.m.completeTask('a');
  await clockPost(h); await clockPost(h);
  for (let i = 0; i < 3; i++) await clockPost(h);
  assert.equal(h.m._tailFails.get('a').n, 3);
  answers = [http(429)];
  await clockPost(h);
  assert.equal(h.m._tailFails.has('a'), false, 'the 429 reset it');
  h.m._retryNotBefore = 0;
});

test('R4f one quiet toast when the limit is reached, and none before', async (t) => {
  const h = tailHarness(() => FIVE_XX);
  t.after(h.stop);
  const saving = () => h.alerts.filter((x) => x[0] === 'Still saving in the background');
  await h.m.completeTask('a');
  await clockPost(h); await clockPost(h);
  for (let i = 0; i < 4; i++) await clockPost(h);
  assert.equal(saving().length, 0);
  await clockPost(h);
  assert.equal(saving().length, 1);
  assert.equal(saving()[0][1], 'info');
  assert.equal(saving()[0][4].low, true);
  await clockPost(h); await clockPost(h);
  assert.equal(saving().length, 1, 'not repeated');
});

test('R4g a 5xx on the conclude-race re-post counts as a tail failure', async (t) => {
  let phase = 0;
  const h = tailHarness(() => (phase === 0 ? FIVE_XX : (phase++ === 1 ? { success: true, warning: 'gate unmet' } : FIVE_XX)));
  t.after(h.stop);
  await h.m.completeTask('a');           // queued transient
  h.m._retryAttempts.set('a', 2);        // already in the slow tail
  phase = 1;
  await clockPost(h);                    // first POST: warning; the re-post: 503
  assert.equal(h.m._tailFails.get('a')?.n, 1, 'counted via the retry branch');
  assert.ok(h.m.retryQueue.has('a'));
});

test('R5a a retryable refusal still does not raise the prompt, nor a tail count', async (t) => {
  const h = makeHarness(() => REFUSE, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.ok(h.m.retryQueue.has('a'));
  assert.equal(guards(h), 0);
  assert.equal(h.m._tailFails.size, 0);
});

const enterTasks = () => [task('enter_room', 'enter_office', { targetRoom: 'office1' })];

test('R5b after a reload the room the server last saw the player in re-posts its enter_room task', async (t) => {
  const h = makeHarness(() => OK, { tasks: enterTasks(), scenario: { savedCurrentRoom: 'office1' } });
  t.after(h.stop);
  h.win.discoveredRooms = new Set(['reception']); // as after a reload: only the spawn room
  h.m.reconcileWithGameState();
  assert.ok(await waitFor(() => h.m.taskIndex.enter_office.status === 'completed'));
  assert.equal(h.count('enter_office'), 1, 'one POST; the server still checks it');
});

test('R5c a different saved room, or none, leaves the enter_room task open', async (t) => {
  for (const scenario of [{ savedCurrentRoom: 'reception' }, {}, null]) {
    const h = makeHarness(() => OK, { tasks: enterTasks(), scenario });
    h.win.discoveredRooms = new Set(['reception']);
    h.m.reconcileWithGameState();
    await tick(40);
    assert.equal(h.count('enter_office'), 0);
    assert.equal(h.m.taskIndex.enter_office.status, 'active');
    h.stop();
  }
});

test('R5d the route-race refusal is queued without a prompt, and the next drain saves it once the server agrees', async (t) => {
  let ready = false;
  const h = makeHarness(() => (ready ? OK : { success: false, error: 'Room not reached', retryable: true }), { tasks: enterTasks() });
  t.after(h.stop);
  await h.m.completeTask('enter_office');
  assert.ok(h.m.retryQueue.has('enter_office'), 'queued');
  assert.equal(guards(h), 0, 'no prompt');
  ready = true;
  await h.m.drainRetryQueue();
  assert.equal(h.m.taskIndex.enter_office.status, 'completed');
});

const safe = (extra = {}) => ({ id: 'office_safe', name: 'Safe', type: 'safe', lockType: 'pin', locked: false, ...extra });

test('R15a a chain child unlock_object task ticks when it becomes active, though its room was served earlier', async (t) => {
  const h = makeHarness(() => OK, { aims: [aimOf([
    task('custom', 'parent', { onComplete: { unlockTask: 'unlock_safe' } }),
    task('unlock_object', 'unlock_safe', { targetObject: 'office_safe', status: 'locked' }),
  ])] });
  t.after(h.stop);
  h.m.reconcileRoomObjects({ objects: [safe()] }); // served open while the task was still locked
  await tick(30);
  assert.equal(h.count('unlock_safe'), 0, 'a locked task is not posted');
  await h.m.completeTask('parent');
  assert.ok(await waitFor(() => h.m.taskIndex.unlock_safe.status === 'completed'), 'ticked as it unlocked');
  assert.equal(h.count('unlock_safe'), 1);
});

test('R15b a chain child whose object is still locked stays open when it unlocks', async (t) => {
  const h = makeHarness(() => OK, { aims: [aimOf([
    task('custom', 'parent', { onComplete: { unlockTask: 'unlock_safe' } }),
    task('unlock_object', 'unlock_safe', { targetObject: 'office_safe', status: 'locked' }),
  ])] });
  t.after(h.stop);
  h.m.reconcileRoomObjects({ objects: [safe({ locked: true })] });
  await h.m.completeTask('parent');
  await tick(40);
  assert.equal(h.count('unlock_safe'), 0);
  assert.equal(h.m.taskIndex.unlock_safe.status, 'active');
});
