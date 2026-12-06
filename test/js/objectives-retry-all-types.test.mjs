// Objective completion retry, slice 2: every task type is queued on a transient failure, answers are
// classified (transient / reload / verdict), a backoff timer re-posts each id on its own due time with
// a slow tail, and a concluding completion is held back while a scene is open.
// Plan: tmp/handover/be0/plans/OBJECTIVE_RETRY_PLAN.md, cases A1 to A32 and A6b.
//
// Real timers, delays of a few tens of milliseconds. The two server-call methods are not stubbed: the
// cases count real POSTs through the fetch stub in helpers/objectives-retry-harness.mjs.
//
// Run with: node test/js/objectives-retry-all-types.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeHarness, allTypeTasks, plainTasks, aimOf, concludingAim, task, tick, waitFor,
  OK, THROW, FIVE_XX, PLAIN_REFUSAL, http,
} from './helpers/objectives-retry-harness.mjs';

const REFUSE_EVIDENCE = { success: false, error: 'Not yet', reason: 'evidence', retryable: true };
const ROUTE = { success: false, error: 'Room not reached', reason: 'route', retryable: true };
const alerts = (h, title) => h.alerts.filter((a) => a[2] === title).length;
const failFirst = (n, bad = FIVE_XX) => (() => { const seen = new Map();
  return (id) => { const c = (seen.get(id) || 0) + 1; seen.set(id, c); return c <= n ? bad : OK; }; })();

// --- queue and timer ---

test('A1 thrown POST on unlock_room: queued with a due time, one alert; a later success drains it clean', async (t) => {
  let bad = true;
  const h = makeHarness(() => (bad ? THROW : OK), { tasks: allTypeTasks(), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('unlock_room_t');
  assert.equal(h.count('unlock_room_t'), 4);
  assert.equal(h.m.taskIndex.unlock_room_t.status, 'active');
  assert.ok(h.m.retryQueue.has('unlock_room_t') && h.m._transientQueued.has('unlock_room_t'));
  assert.ok(h.m._retryDueAt.get('unlock_room_t') > Date.now());
  assert.equal(h.alerts.length, 1);
  assert.equal(h.alerts[0][2], 'Sync Pending'); // a fetch throw is caught in serverCompleteTask and is a transient answer
  bad = false;
  await h.m.drainRetryQueue();
  assert.equal(h.m.taskIndex.unlock_room_t.status, 'completed');
  assert.equal(h.m.retryQueue.size, 0);
  assert.equal(h.m._transientQueued.size, 0);
  assert.ok(!h.m._retryAttempts.has('unlock_room_t'));
  assert.ok(!h.m._retryDueAt.has('unlock_room_t'));
});

test('A2 a 5xx on every task type is queued after 4 POSTs', async () => {
  for (const tk of allTypeTasks()) {
    const h = makeHarness(() => FIVE_XX, { tasks: allTypeTasks(), delays: [5000] });
    await h.m.completeTask(tk.taskId);
    assert.equal(h.count(tk.taskId), 4, `${tk.type}: four in-line POSTs`);
    assert.equal(h.m.taskIndex[tk.taskId].status, 'active', tk.type);
    assert.ok(h.m.retryQueue.has(tk.taskId) && h.m._transientQueued.has(tk.taskId), `${tk.type} queued`);
    assert.equal(alerts(h, 'Sync Pending'), 1, tk.type);
    h.stop();
  }
});

test('A3 a plain refusal is not queued, alerts Objective Blocked and arms no timer', async (t) => {
  const h = makeHarness(() => PLAIN_REFUSAL, { tasks: allTypeTasks() });
  t.after(h.stop);
  await h.m.completeTask('unlock_room_t');
  assert.equal(h.m.retryQueue.size, 0);
  assert.deepEqual(h.alertTitles(), ['Objective Blocked']);
  assert.equal(h.m._retryTimer, null);
  await tick(120);
  assert.equal(h.count('unlock_room_t'), 1, 'no further POST past the delays');
});

test('A4 the timer re-posts a failed task with no player action: exactly one further POST', async (t) => {
  const h = makeHarness(failFirst(4, FIVE_XX), { tasks: allTypeTasks(), delays: [30, 60] });
  t.after(h.stop);
  await h.m.completeTask('conversation_t');
  assert.equal(h.count('conversation_t'), 4);
  assert.ok(await waitFor(() => h.m.taskIndex.conversation_t.status === 'completed', { timeout: 2000 }));
  assert.equal(h.count('conversation_t'), 5);
  assert.deepEqual(h.reqs.map((r) => r.hasSignal), [false, false, false, false, true],
    'in-line POSTs carry no abort signal; the timed single re-post carries the 15 s one');
  assert.equal(h.m.retryQueue.size, 0);
  await tick(100);
  assert.equal(h.count('conversation_t'), 5, 'nothing more after the success');
});

test('A5 fast attempts, then the slow tail, one alert; a hidden tab makes no tail POST', async (t) => {
  const h = makeHarness(() => THROW, { tasks: allTypeTasks(), delays: [20, 40],
    set: { _retryMaxTimedAttempts: 3, _retryTailMs: 800 } });
  t.after(h.stop);
  await h.m.completeTask('custom_t');
  assert.ok(await waitFor(() => h.count('custom_t') === 7, { timeout: 2400 }), 'four in-line plus three fast');
  // The tail attempt is due about 800 ms after the third fast one: assert on the schedule, not on the clock.
  const dueIn = h.m._retryDueAt.get('custom_t') - Date.now();
  assert.ok(dueIn > 400 && dueIn <= 800, `the next attempt waits the tail delay, got ${dueIn}`);
  assert.equal(h.count('custom_t'), 7, 'stays at 4 + 3 once the fast schedule is spent');
  assert.ok(await waitFor(() => h.count('custom_t') === 8, { timeout: 3000 }), 'one tail attempt arrives');
  assert.equal(h.alerts.filter((a) => a[0] !== 'Still trying to save your progress').length, 1, 'one failure alert in total (the slow-tail notice is the owner-pick toast)');
  assert.equal(h.alerts.filter((a) => a[0] === 'Still trying to save your progress').length, 1, 'one slow notice');

  // Variant: hidden tab, held past the next due time.
  h.setVisibility('hidden');
  const n = h.count('custom_t');
  await tick(1000);
  assert.equal(h.count('custom_t'), n, 'no tail POST while hidden');
  h.setVisibility('visible');
  h.fireVisibility();
  assert.ok(await waitFor(() => h.count('custom_t') === n + 1, { timeout: 1500 }), 'one POST on return');
  await tick(60);
  assert.equal(h.count('custom_t'), n + 1);
});

test('A6 each id keeps its own pace: a new failure replaces a later pending timer', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a', 'b'), delays: [20, 1500] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  assert.ok(await waitFor(() => h.count('a') === 2, { timeout: 1200 }), 'first timed attempt of a');
  await tick(5);
  const aSecondFail = Date.now();
  assert.ok(h.m._retryDueAt.get('a') - aSecondFail > 1300, 'a is now due about 1500 ms on');
  await h.m.completeTask('b', { single: true });
  assert.ok(await waitFor(() => h.count('b') === 2, { timeout: 1000 }), 'b re-posted about 20 ms later');
  assert.equal(h.count('a'), 2, 'a gets no POST at that firing');
  assert.ok(await waitFor(() => h.count('a') === 3, { timeout: 3200 }));
  assert.ok(Date.now() - aSecondFail >= 1300, 'a is posted at its own due time');
});

test('A6c a timer that fires just before its due time still moves the id on to its next backoff, no clock luck', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [20, 1500] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  h.m.stopRetryTimer();                       // drive the drain by hand, not by the clock
  h.m._retryDueAt.set('a', Date.now() + 30);
  const due = h.m._retryDueAt.get('a');
  // setTimeout may fire before Date.now() reaches the due time: the drain is told it is due.
  await h.m.drainRetryQueue({ timed: true, now: due });
  assert.equal(h.count('a'), 2, 'one timed POST');
  assert.equal(h.m._retryAttempts.get('a'), 1);
  assert.ok(h.m._retryDueAt.get('a') - Date.now() > 1000, 'the next attempt waits the next backoff step, not the old due');
  h.m.stopRetryTimer();
  await tick(60);
  assert.equal(h.count('a'), 2, 'nothing re-posts at once');
});

test('A6b a second pass posts an id that is not yet due, once, counting nothing', async (t) => {
  let aOk = false;
  const h = makeHarness((id) => (id === 'a' && aOk ? OK : FIVE_XX), { tasks: plainTasks('a', 'b'), delays: [20, 400] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  await h.m.completeTask('b', { single: true });
  const bDue = Date.now() + 5000;
  h.m._retryDueAt.set('b', bDue);
  aOk = true;
  assert.ok(await waitFor(() => h.m.taskIndex.a.status === 'completed', { timeout: 1600 }));
  assert.ok(await waitFor(() => h.count('b') === 2, { timeout: 1200 }), 'b posted once in the same drain');
  await tick(20);
  assert.equal(h.count('b'), 2);
  assert.ok(!h.m._retryAttempts.get('b'), 'attempt count unchanged');
  assert.equal(h.m._retryDueAt.get('b'), bDue, 'due time unchanged by the failed post');
});

test('A7 a player-driven trigger costs one POST and never pushes the due time later', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000],
    set: { _retryMaxTimedAttempts: 0, _retryTailMs: 5000 } });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  const due = h.m._retryDueAt.get('a');
  await h.fireOnline();
  assert.equal(h.count('a'), 2, 'exactly one re-post, not four');
  assert.equal(h.reqs[1].hasSignal, true, 'the online re-post carries the abort signal');
  assert.equal(h.m._retryDueAt.get('a'), due, 'due time not moved later');
});

test('A8 the clock never drives a retryable refusal; marks follow the id\'s episode', async (t) => {
  const h = makeHarness(() => ROUTE, { tasks: allTypeTasks(), delays: [20, 40] });
  t.after(h.stop);
  await h.m.completeTask('enter_room_t');
  assert.ok(h.m.retryQueue.has('enter_room_t'));
  assert.ok(!h.m._transientQueued.has('enter_room_t'));
  assert.ok(!h.m._retryDueAt.has('enter_room_t'));
  assert.equal(h.m._retryTimer, null, 'no timer for a retryable entry');
  const n = h.count('enter_room_t');
  await tick(150);
  assert.equal(h.count('enter_room_t'), n, 'POST count does not grow across the delays');
});

test('A8 a transient failure then a retryable refusal clears the attempt count; success clears all marks', async (t) => {
  let mode = 'fail';
  const h = makeHarness(() => (mode === 'fail' ? FIVE_XX : mode === 'refuse' ? REFUSE_EVIDENCE : OK),
    { tasks: plainTasks('a'), delays: [30, 2000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  // The second delay is long, so the count stays at one attempt while the test switches the answer.
  assert.ok(await waitFor(() => h.m._retryAttempts.get('a') >= 1 && h.count('a') >= 2, { timeout: 2000 }));
  mode = 'refuse';
  await h.fireOnline();
  assert.equal(h.m._retryAttempts.has('a'), false);
  assert.ok(!h.m._transientQueued.has('a'));
  mode = 'ok';
  await h.fireOnline();
  assert.equal(h.m.taskIndex.a.status, 'completed');
  assert.ok(!h.m._retryAttempts.has('a') && !h.m._retryDueAt.has('a') && !h.m._transientQueued.has('a'));
});

test('A8 a retryable enqueue while a scene is open and a concluding task is queued arms the scene re-check', async (t) => {
  const h = makeHarness(() => OK, { aims: [concludingAim()], delays: [20, 40] });
  t.after(h.stop);
  h.win.MinigameFramework = { currentMinigame: {} };
  h.m.enqueueRetry('conclude_t');
  assert.ok(h.m._sceneRecheckTimer, 're-check armed');
  assert.equal(h.m._retryTimer, null);
});

test('A9 a timed first pass takes transient ids; later passes take the gated id the first one unblocked', async (t) => {
  let tDone = false;
  const h = makeHarness((id) => {
    if (id === 't') return tDone ? OK : FIVE_XX;
    return tDone ? OK : REFUSE_EVIDENCE;
  }, { aims: [aimOf([task('custom', 't'), task('custom', 'g', { completeRequires: { task: 't' } })])], delays: [30, 60] });
  t.after(h.stop);
  await h.m.completeTask('t', { single: true });
  await h.m.completeTask('g', { single: true });
  assert.ok(h.m._transientQueued.has('t') && !h.m._transientQueued.has('g'));
  tDone = true;
  assert.ok(await waitFor(() => h.m.taskIndex.t.status === 'completed' && h.m.taskIndex.g.status === 'completed', { timeout: 2000 }),
    'one timer firing completes both');
});

test('A10 a trigger during a timed drain is not lost', async (t) => {
  let gOk = false;
  let h;
  h = makeHarness((id, callNo) => {
    if (id === 'g') return gOk ? OK : REFUSE_EVIDENCE;
    if (callNo >= 2) { gOk = true; void h.m.drainRetryQueue(); }
    return FIVE_XX;
  }, { aims: [aimOf([task('custom', 't'), task('custom', 'g')])], delays: [30, 400] });
  t.after(h.stop);
  await h.m.completeTask('t', { single: true });
  await h.m.completeTask('g', { single: true });
  assert.ok(await waitFor(() => h.m.taskIndex.g.status === 'completed', { timeout: 1600 }),
    'g re-posted in the same drain');
});

test('A11 one POST per drain for an id that fails again, timed and untimed', async (t) => {
  let t1ok = false;
  const h = makeHarness((id) => (id === 't1' && t1ok ? OK : FIVE_XX), { tasks: plainTasks('t1', 't2'), delays: [100, 2000] });
  t.after(h.stop);
  await h.m.completeTask('t1', { single: true });
  await h.m.completeTask('t2', { single: true });
  h.m._retryDueAt.set('t2', h.m._retryDueAt.get('t1')); // due together, whatever the machine load
  t1ok = true;
  assert.ok(await waitFor(() => h.m.taskIndex.t1.status === 'completed', { timeout: 2000 }));
  await tick(10);
  assert.equal(h.count('t2'), 2, `timed drain: one POST for t2 although a second pass ran; posts=${h.posts} attempts=${JSON.stringify([...h.m._retryAttempts])} due-in=${JSON.stringify([...h.m._retryDueAt].map(([k, v]) => [k, v - Date.now()]))}`);

  const g = makeHarness((id) => (id === 'u1' && g1ok ? OK : FIVE_XX), { tasks: plainTasks('u1', 'u2'), delays: [5000] });
  let g1ok = false;
  await g.m.completeTask('u1', { single: true });
  await g.m.completeTask('u2', { single: true });
  g1ok = true;
  await g.m.drainRetryQueue();
  assert.equal(g.count('u2'), 2, 'untimed drain: one POST for u2');
  g.stop();
});

test('A12 a timer that fires during a running untimed drain posts nothing and re-arms afterwards', async (t) => {
  let gate;
  let hold = false;
  const wait = new Promise((r) => { gate = r; });
  const h = makeHarness(async (id, callNo) => {
    if (callNo === 2 && hold) await wait;
    return FIVE_XX;
  }, { tasks: plainTasks('a'), delays: [20, 40] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  hold = true;
  const drain = h.fireOnline();
  await tick(80);
  assert.equal(h.count('a'), 2, 'the timer made no POST of its own');
  assert.equal(h.m._drainRequested, false, 'and did not set _drainRequested');
  gate();
  await drain;
  assert.ok(h.m._retryTimer, 'timer armed again when the drain ended');
});

test('A13 offline: the timer waits at tail spacing, not the fast delays; online re-posts at once', async (t) => {
  const nav = { onLine: false };
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [20, 40], navigator: nav });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  assert.ok(h.m._retryTimer, 'armed even while navigator reports offline');
  assert.ok(h.m._retryTimerDueAt - Date.now() > 250000, 'at tail spacing (300 s), not the 20 ms fast delay');
  await tick(100);
  assert.equal(h.count('a'), 1, 'no POST at the fast delay');
  assert.ok(!h.m._retryAttempts.get('a'));
  nav.onLine = true;
  await h.fireOnline();
  assert.equal(h.count('a'), 2);
  assert.ok(h.m._retryTimer, 'armed again');
});

test('A13b offline false negative: the timer still posts at tail spacing', async (t) => {
  const nav = { onLine: false };
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [20, 40],
    navigator: nav, set: { _retryTailMs: 120 } });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  assert.ok(await waitFor(() => h.count('a') >= 2, { timeout: 2000 }), 'the clock posted although onLine is false');
});

test('A14 stopRetryTimer and initialize leave nothing running', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [20, 40] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  h.m.stopRetryTimer();
  await tick(120);
  assert.equal(h.count('a'), 1, 'no POST after a stop');

  await h.m.completeTask('a', { single: true });
  assert.ok(h.m._retryTimer);
  h.m.initialize([aimOf(plainTasks('a'))]);
  assert.equal(h.m.retryQueue.size + h.m._transientQueued.size + h.m._retryAttempts.size
    + h.m._retryDueAt.size + h.m._reloadAlerted.size + h.m._retryAlerted.size, 0);
  assert.equal(h.m._retryTimer, null);
  assert.equal(h.m._sceneRecheckTimer, null);

  await h.m.completeTask('a', { single: true });
  assert.ok(h.m._retryTimer);
  h.m.initialize([]);
  assert.equal(h.m._retryTimer, null, 'an empty re-initialise also stops the timer');
});

test('A15 bounds: the sets and maps never exceed the task count', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a', 'b', 'c'), delays: [10, 10] });
  t.after(h.stop);
  for (let i = 0; i < 4; i++) {
    for (const id of ['a', 'b', 'c']) await h.m.completeTask(id, { single: true });
    await h.fireOnline();
    await tick(15);
  }
  const limit = 3;
  for (const s of [h.m.retryQueue, h.m._transientQueued, h.m._retryAttempts, h.m._retryDueAt, h.m._reloadAlerted]) {
    assert.ok(s.size <= limit);
  }
});

// --- answer shapes ---

test('A16 reload answers: not queued, one message per task', async () => {
  const shapes = {
    '403 unreadable': http(403, { jsonThrows: true }),
    '200 redirected': http(200, { redirected: true, jsonThrows: true }),
    '401': http(401, { jsonThrows: true }),
    '419 json': http(419, { body: { error: 'x' } }),
  };
  for (const [name, answer] of Object.entries(shapes)) {
    const h = makeHarness(() => answer, { tasks: plainTasks('a', 'b'), delays: [20] });
    await h.m.completeTask('a');
    assert.equal(h.count('a'), 1, `${name}: one POST`);
    assert.equal(h.m.retryQueue.size, 0, name);
    assert.deepEqual(h.alerts.map((a) => a[0]), ['Reload the page and try again.'], name);
    await h.m.completeTask('a');
    assert.equal(h.alerts.length, 1, `${name}: nothing more for the same task`);
    await h.m.completeTask('b');
    assert.equal(h.alerts.length, 2, `${name}: another task shows it again`);
    h.stop();
  }
});

test('A17 a throttle: one in-line POST, Sync Pending, no body read, plain schedule, one POST per timed firing', async (t) => {
  const r429 = http(429, { jsonThrows: true });
  let ok = false;
  const h = makeHarness(() => (ok ? OK : r429), { tasks: plainTasks('a', 'b'), delays: [100, 1500] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(h.count('a'), 1);
  assert.ok(h.m._transientQueued.has('a'));
  assert.deepEqual(h.alertTitles(), ['Sync Pending']);
  assert.ok(!r429.__http.jsonCalled, 'json() never called');
  await h.m.completeTask('b');
  h.m._retryDueAt.set('b', h.m._retryDueAt.get('a')); // due together, whatever the machine load
  const bDueBefore = h.m._retryDueAt.get('b');
  assert.ok(await waitFor(() => h.count('a') === 2, { timeout: 1600 }));
  assert.equal(h.count('b'), 1, 'one timed firing sends one POST, not two');
  assert.ok(h.m._retryDueAt.get('b') > bDueBefore, 'b\'s due time moved on');
  assert.ok(!h.m._retryAttempts.get('b'), 'with its attempt count unchanged');
  ok = true;
  assert.ok(await waitFor(() => h.m.taskIndex.a.status === 'completed' && h.m.taskIndex.b.status === 'completed', { timeout: 6000 }));
});

test('A18a Retry-After is clamped to the last delay', async (t) => {
  let n = 0;
  const h = makeHarness(() => (++n === 1 ? http(429, { jsonThrows: true, headers: { 'Retry-After': '1' } }) : OK),
    { tasks: plainTasks('a'), delays: [20, 40] });
  t.after(h.stop);
  const t0 = Date.now();
  await h.m.completeTask('a');
  assert.ok(h.m._retryNotBefore - Date.now() <= 40, 'clamped to the last delay (40 ms), not the 1000 ms header');
  assert.ok(await waitFor(() => h.count('a') === 2, { timeout: 2400 }));
  const dt = Date.now() - t0;
  assert.ok(dt >= 35, `re-post no earlier than about 40 ms, got ${dt}`);
});

test('A18b Retry-After delays the re-post to its value', async (t) => {
  let n = 0;
  const h = makeHarness(() => (++n === 1 ? http(429, { jsonThrows: true, headers: { 'Retry-After': '1' } }) : OK),
    { tasks: plainTasks('a'), delays: [20, 3000] });
  t.after(h.stop);
  const t0 = Date.now();
  await h.m.completeTask('a');
  await tick(850);
  assert.equal(h.count('a'), 1, 'no re-post before 900 ms');
  assert.ok(await waitFor(() => h.count('a') === 2, { timeout: 2800 }), 'one by 1500 ms');
  assert.ok(Date.now() - t0 < 1700);
});

test('A18c an unparseable Retry-After leaves the plain schedule', async (t) => {
  let n = 0;
  const h = makeHarness(() => (++n === 1 ? http(429, { jsonThrows: true, headers: { 'Retry-After': 'soon-ish' } }) : OK),
    { tasks: plainTasks('a'), delays: [20, 40] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(h.m._retryNotBefore, 0);
  assert.ok(await waitFor(() => h.count('a') === 2, { timeout: 1200 }));
});

test('A18d a Retry-After set while a shorter timer is pending delays that timer', async (t) => {
  const h = makeHarness((id, callNo) => (id === 'a' ? http(429, { jsonThrows: true, headers: { 'Retry-After': '1' } }) : FIVE_XX),
    { tasks: plainTasks('a', 'b'), delays: [100, 1000] });
  t.after(h.stop);
  await h.m.completeTask('b', { single: true }); // b armed for 100 ms
  const t0 = Date.now();
  await h.m.completeTask('a', { single: true }); // _retryNotBefore rises to about t0 + 1000
  assert.ok(h.m._retryNotBefore >= t0 + 900);
  await tick(600);
  assert.equal(h.count('b'), 1, 'b is not posted before the header allows');
  assert.equal(h.count('a'), 1);
});

test('A19 408 and 425 are transient: 4 in-line POSTs, queued', async () => {
  for (const status of [408, 425]) {
    const h = makeHarness(() => http(status, { jsonThrows: true }), { tasks: plainTasks('a'), delays: [5000] });
    await h.m.completeTask('a');
    assert.equal(h.count('a'), 4, String(status));
    assert.ok(h.m._transientQueued.has('a'));
    h.stop();
  }
});

test('A20 unreadable bodies are transient, whatever the status', async () => {
  for (const status of [200, 404, 422]) {
    const h = makeHarness(() => http(status, { jsonThrows: true }), { tasks: plainTasks('a'), delays: [5000] });
    await h.m.completeTask('a', { single: true });
    assert.ok(h.m._transientQueued.has('a'), String(status));
    assert.ok(!h.alertTitles().includes('Objective Blocked'), String(status));
    h.stop();
  }
});

test('A21 a parsed body with no boolean success is transient', async () => {
  for (const answer of [http(404, { body: { error: 'x' } }), http(200, { body: {} })]) {
    const h = makeHarness(() => answer, { tasks: plainTasks('a'), delays: [5000] });
    await h.m.completeTask('a', { single: true });
    assert.ok(h.m._transientQueued.has('a'));
    assert.ok(!h.alertTitles().includes('Objective Blocked'));
    h.stop();
  }
});

test('A22 CSRF: one token refresh and one re-post, else the reload message', async () => {
  const csrf = http(422, { body: { error: 'invalid_authenticity_token' } });
  // (a) refresh works
  let n = 0;
  let h = makeHarness(() => (++n === 1 ? csrf : OK), { tasks: plainTasks('a'), delays: [5000] });
  h.m._refreshCsrf = async () => 'fresh';
  await h.m.completeTask('a');
  assert.equal(h.count('a'), 2);
  assert.equal(h.reqs[1].headers['X-CSRF-Token'], 'fresh');
  assert.equal(h.m.taskIndex.a.status, 'completed');
  assert.ok(!h.alerts.some((a) => a[1] === 'error' || a[1] === 'warning' || a[2] === 'Sync Pending'), 'no failure alert');
  h.stop();
  // (b) refresh gives nothing
  h = makeHarness(() => csrf, { tasks: plainTasks('a'), delays: [5000] });
  h.m._refreshCsrf = async () => '';
  await h.m.completeTask('a');
  assert.equal(h.count('a'), 1);
  assert.deepEqual(h.alerts.map((a) => a[0]), ['Reload the page and try again.']);
  assert.equal(h.m.retryQueue.size, 0);
  h.stop();
  // (c) the re-post meets the CSRF answer again
  h = makeHarness(() => csrf, { tasks: plainTasks('a'), delays: [5000] });
  h.m._refreshCsrf = async () => 'fresh';
  await h.m.completeTask('a');
  assert.equal(h.count('a'), 2, 'no third POST');
  assert.deepEqual(h.alerts.map((a) => a[0]), ['Reload the page and try again.']);
  h.stop();
  // (d) no seam: the dynamic import fails in this harness
  h = makeHarness(() => csrf, { tasks: plainTasks('a'), delays: [5000] });
  await h.m.completeTask('a');
  assert.equal(h.count('a'), 1);
  assert.deepEqual(h.alerts.map((a) => a[0]), ['Reload the page and try again.']);
  h.stop();
});

test('A23 a late plain refusal on a timed drain is dropped with no alert', async (t) => {
  let refuse = false;
  const h = makeHarness(() => (refuse ? PLAIN_REFUSAL : FIVE_XX), { tasks: plainTasks('a'), delays: [30] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  refuse = true;
  assert.ok(await waitFor(() => h.count('a') === 2, { timeout: 1200 }));
  await tick(20);
  assert.equal(h.m.retryQueue.size, 0);
  assert.deepEqual(h.alertTitles(), ['Sync Pending'], 'no Objective Blocked');
});

// --- scenes ---

function spyDrains(h) {
  const orig = h.m.drainRetryQueue.bind(h.m);
  const spy = { n: 0 };
  h.m.drainRetryQueue = (...a) => { spy.n++; return orig(...a); };
  return spy;
}

test('A24 hold-back, failure inside the scene: held across the delays, posted after minigame_ended', async (t) => {
  let ok = false;
  const h = makeHarness(() => (ok ? { success: true, missionConcluded: true } : THROW),
    { aims: [concludingAim()], delays: [20, 40] });
  t.after(h.stop);
  const spy = spyDrains(h);
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  await h.m.completeTask('conclude_t');
  assert.equal(h.count('conclude_t'), 4);
  assert.ok(h.m.retryQueue.has('conclude_t'));
  await tick(150);
  assert.equal(h.count('conclude_t'), 4, 'no further POST');
  assert.ok(!h.m._retryAttempts.get('conclude_t'));
  assert.equal(spy.n, 0, 'no drain has run');
  ok = true;
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  await tick(0);
  assert.ok(await waitFor(() => h.m.taskIndex.conclude_t.status === 'completed', { timeout: 1200 }));
  assert.equal(h.eventCount('mission_concluded'), 1);
});

test('A25 hold-back, queued before the scene: the timer posts nothing during it', async (t) => {
  let ok = false;
  const h = makeHarness(() => (ok ? { success: true, missionConcluded: true } : FIVE_XX),
    { aims: [concludingAim()], delays: [60, 60] });
  t.after(h.stop);
  await h.m.completeTask('conclude_t', { single: true });
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  ok = true;
  await tick(180);
  assert.equal(h.count('conclude_t'), 1, 'held while the scene is open');
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  await tick(0);
  assert.ok(await waitFor(() => h.m.taskIndex.conclude_t.status === 'completed', { timeout: 1200 }));
  assert.equal(h.count('conclude_t'), 2);
});

test('A26 a scene closing with nothing concluding queued starts no drain and arms the timer', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [200, 200] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  const spy = spyDrains(h);
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  await tick(10);
  assert.equal(spy.n, 0);
  assert.equal(h.count('a'), 1, 'no immediate POST');
  assert.ok(h.m._retryTimer);
});

test('A27 a non-concluding transient id is still re-posted while a scene is open', async (t) => {
  let ok = false;
  const h = makeHarness(() => (ok ? OK : FIVE_XX), { tasks: plainTasks('a'), delays: [30, 30] });
  t.after(h.stop);
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  await h.m.completeTask('a', { single: true });
  ok = true;
  assert.ok(await waitFor(() => h.m.taskIndex.a.status === 'completed', { timeout: 1200 }));
});

test('A28 a displaced scene keeps the held id until the new scene ends', async (t) => {
  let ok = false;
  const h = makeHarness(() => (ok ? { success: true, missionConcluded: true } : FIVE_XX),
    { aims: [concludingAim()], delays: [20, 40] });
  t.after(h.stop);
  await h.m.completeTask('conclude_t', { single: true });
  h.win.MinigameFramework = { currentMinigame: { container: { isConnected: true } } };
  ok = true;
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  h.win.MinigameFramework.currentMinigame = { container: { isConnected: true } };
  await tick(120);
  assert.equal(h.count('conclude_t'), 1, 'nothing posted under the successor');
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  await tick(0);
  assert.ok(await waitFor(() => h.m.taskIndex.conclude_t.status === 'completed', { timeout: 1200 }));
});

test('A29 a scene that vanishes with no event is caught by the re-check', async (t) => {
  let ok = false;
  const h = makeHarness(() => (ok ? { success: true, missionConcluded: true } : FIVE_XX),
    { aims: [concludingAim()], delays: [20, 40] });
  t.after(h.stop);
  const container = { isConnected: true };
  h.win.MinigameFramework = { currentMinigame: { container } };
  await h.m.completeTask('conclude_t', { single: true });
  ok = true;
  await tick(150);
  assert.equal(h.count('conclude_t'), 1, 'not while the container stays connected');
  container.isConnected = false;
  assert.ok(await waitFor(() => h.m.taskIndex.conclude_t.status === 'completed', { timeout: 1200 }));
});

// --- other ---

test('A30 a task skipped while queued is not re-posted and its marks go', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [20, 40] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  h.m.taskIndex.a.status = 'skipped';
  await tick(120);
  assert.equal(h.count('a'), 1);
  assert.equal(h.m.retryQueue.size + h.m._transientQueued.size + h.m._retryDueAt.size, 0);
});

test('A31 collect_items: a pickup while queued or in flight never makes two POSTs; the count is right', async (t) => {
  let phase = 'fail';
  let gate;
  const wait = new Promise((r) => { gate = r; });
  const h = makeHarness(async () => {
    if (phase === 'fail') return http(429, { jsonThrows: true });
    if (phase === 'hold') { await wait; return OK; }
    return OK;
  }, { tasks: [task('collect_items', 'col', { targetItems: ['notes4'], targetCount: 2, currentCount: 1 })],
    delays: [20, 40] });
  t.after(h.stop);
  h.emit('item_picked_up:notes4', { itemType: 'notes4', itemId: 'n2', itemName: 'Note 2' });
  await waitFor(() => h.m.retryQueue.has('col'), { timeout: 1200 });
  assert.equal(h.reqs[0].body.currentCount, 2);
  phase = 'hold';
  // A further pickup while it is queued: the count is at the target, so nothing is counted or posted.
  h.emit('item_picked_up:notes4', { itemType: 'notes4', itemId: 'n3', itemName: 'Note 3' });
  assert.ok(await waitFor(() => h.m.taskIndex.col.status === 'completing', { timeout: 1200 }), 'timed post in flight');
  const inFlight = h.count('col');
  h.emit('item_picked_up:notes4', { itemType: 'notes4', itemId: 'n4', itemName: 'Note 4' });
  await tick(30);
  assert.equal(h.count('col'), inFlight, 'no second POST in flight');
  gate();
  assert.ok(await waitFor(() => h.m.taskIndex.col.status === 'completed', { timeout: 1200 }));
  assert.equal(h.reqs[h.reqs.length - 1].body.currentCount, 2);
});

test('A32 a drain that finds the task completing drops the entry but keeps its marks', async (t) => {
  let phase = 'fail';
  let gate;
  const wait = new Promise((r) => { gate = r; });
  const h = makeHarness(async () => {
    if (phase === 'hold') { await wait; return FIVE_XX; }
    return FIVE_XX;
  }, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  assert.ok(h.m.retryQueue.has('a'));
  phase = 'hold';
  const inflight = h.m.completeTask('a', { single: true });
  assert.equal(h.m.taskIndex.a.status, 'completing');
  await h.m.drainRetryQueue();
  assert.ok(!h.m.retryQueue.has('a'), 'entry dropped');
  assert.ok(h.m._transientQueued.has('a') && h.m._retryDueAt.has('a'), 'marks kept');
  assert.equal(h.count('a'), 2, 'no extra POST');
  gate();
  await inflight;
  assert.ok(h.m.retryQueue.has('a') && h.m._transientQueued.has('a'), 'queued again after the failure');
});

// --- review round 1: jitter, shared floor, abort timeouts ---

test('A17b a timed drain under a throttle moves a not-yet-due id on, driven by hand (fails if the due test uses Date.now() alone)', async (t) => {
  const h = makeHarness(() => http(429, { jsonThrows: true }), { tasks: plainTasks('a', 'b'), delays: [1000, 1500] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  await h.m.completeTask('b', { single: true });
  h.m.stopRetryTimer(); // drive the drain by hand
  const due = Date.now() + 300;
  h.m._retryDueAt.set('a', due);
  h.m._retryDueAt.set('b', due);
  // setTimeout fired early: the drain is told it is `due`, while Date.now() is still 300 ms short.
  await h.m.drainRetryQueue({ timed: true, now: due });
  assert.equal(h.count('a'), 2, 'a posted once');
  assert.equal(h.count('b'), 1, 'b is not posted into the throttle');
  assert.ok(h.m._retryDueAt.get('b') - Date.now() > 700, 'b\'s due time moved on a full step, not left 300 ms out');
  assert.ok(!h.m._retryAttempts.get('b'), 'with its attempt count unchanged');
  h.m.stopRetryTimer();
});

test('A17c a timed 429 with no Retry-After raises one floor: ids due a little later wait too', async (t) => {
  const h = makeHarness(() => http(429, { jsonThrows: true }), { tasks: plainTasks('a', 'b'), delays: [100, 1500] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  await h.m.completeTask('b', { single: true });
  const base = Date.now();
  h.m._retryDueAt.set('a', base + 40);
  h.m._retryDueAt.set('b', base + 120);
  h.m._armRetryTimer();
  assert.ok(await waitFor(() => h.count('a') === 2, { timeout: 1500 }), 'a posted at its own due time');
  assert.ok(h.m._retryNotBefore - Date.now() > 900, 'a floor was raised for the whole queue');
  await tick(300);
  assert.equal(h.count('b'), 1, 'b was not posted at its own earlier due time');
  assert.ok(h.m._retryTimerDueAt >= h.m._retryNotBefore, 'the timer waits for the floor');
});

test('A17d the shared floor is capped at the longest fast delay: a tail id cannot hold the queue for minutes', async (t) => {
  const h = makeHarness(() => http(429, { jsonThrows: true }), {
    tasks: plainTasks('a', 'b'), delays: [20, 60], set: { _retryMaxTimedAttempts: 0, _retryTailMs: 5000 } });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  await h.m.completeTask('b', { single: true });
  assert.ok(h.m._retryDueAt.get('a') - Date.now() > 3000, 'a is on the tail (about 5 s out)');
  h.m.stopRetryTimer(); // drive the drain by hand; this clears the due times
  h.m._retryDueAt.set('a', Date.now() - 1);
  h.m._retryDueAt.set('b', Date.now() + 40);
  await h.m.drainRetryQueue({ timed: true, now: Date.now() });
  assert.equal(h.count('a'), 2, 'a was probed');
  assert.ok(h.m._retryDueAt.get('a') - Date.now() > 3000, 'its own next due is a tail step');
  assert.ok(h.m._retryNotBefore - Date.now() <= 60, `the floor is at most one fast delay out (${h.m._retryNotBefore - Date.now()} ms), not a tail step`);
  h.m._retryDueAt.set('b', Date.now() + 5);
  h.m._armRetryTimer();
  assert.ok(h.m._retryTimerDueAt - Date.now() <= 80, 'b\'s timer is armed inside the cap, not 5 s out');
});

test('A17e after a 429 an event-triggered drain leaves the refused id to the clock; a new task is still sent at once', async (t) => {
  let throttle = true;
  const h = makeHarness((id) => (id === 'a' && throttle ? http(429, { jsonThrows: true }) : OK),
    { tasks: plainTasks('a', 'b'), delays: [5000, 5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(h.count('a'), 1);
  assert.ok(h.m._throttledIds.has('a'));
  // another task's success asks for a drain, and so does `online` and a direct drain
  await h.m.completeTask('b');
  await h.fireOnline();
  await h.m.drainRetryQueue();
  assert.equal(h.count('b'), 1, 'the new task was sent at once');
  assert.equal(h.count('a'), 1, 'the refused id was not re-posted by an event, inside its wait');
  throttle = false;
  h.m._retryDueAt.set('a', Date.now());
  h.m._armRetryTimer();
  assert.ok(await waitFor(() => h.m.taskIndex.a.status === 'completed', { timeout: 2000 }), 'the clock posts it when due');
  assert.equal(h.count('a'), 2);
  assert.ok(!h.m._throttledIds.has('a'));
});

test('A17g the shared floor alone holds a transient id from an event drain', async (t) => {
  const h = makeHarness((id) => (id === 'b' ? http(429, { headers: { 'Retry-After': '10' }, jsonThrows: true }) : FIVE_XX),
    { tasks: plainTasks('a', 'b'), delays: [5000, 5000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  await h.m.completeTask('b', { single: true });
  h.m._retryDueAt.set('a', Date.now() - 1000); // a's own due is past: only the floor can hold it
  h.m._throttledIds.delete('a');
  assert.ok(h.m._retryNotBefore > Date.now() + 3000, 'b\'s 429 raised the floor');
  const n = h.count('a');
  await h.fireOnline();
  assert.equal(h.count('a'), n, 'a is not posted while the floor stands');
});

test('A17f a 5xx id is still re-posted by an event inside its wait (request counts unchanged)', async (t) => {
  let bad = true;
  const h = makeHarness((id) => (bad ? FIVE_XX : OK), { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  const n = h.count('a');
  await h.fireOnline();
  assert.ok(h.count('a') > n, 'an online drain re-posts a 5xx id');
  h.m._throttledIds.add('a');
  await h.m.completeTask('a', { single: true });
  assert.ok(!h.m._throttledIds.has('a'), 'a later 5xx answer drops the throttle mark');
  bad = false;
});

test('A17h a timed drain\'s later pass leaves a 429\'d id inside its wait (an event arrived mid-drain)', async (t) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  let aCalls = 0;
  const h = makeHarness((id) => {
    if (id === 'a') { aCalls += 1; return aCalls === 1 ? FIVE_XX : gate; }
    return http(429, { jsonThrows: true });
  }, { tasks: plainTasks('a', 'b'), delays: [5000, 5000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  await h.m.completeTask('b', { single: true });
  h.m.stopRetryTimer(); // drive by hand; this clears the marks
  h.m._throttledIds.add('b');
  h.m._retryDueAt.set('a', Date.now() - 1);
  h.m._retryDueAt.set('b', Date.now() + 5000);
  const nb = h.count('b');
  const drain = h.m.drainRetryQueue({ timed: true, now: Date.now() });
  assert.ok(await waitFor(() => aCalls === 2), 'a is in flight');
  void h.m.drainRetryQueue(); // an event while the timed drain runs: sets _drainRequested
  release(OK);
  await drain;
  assert.equal(h.count('b'), nb, 'the later pass did not post b inside its wait');
});

test('A34 the tail delay is jittered between 240 and 300 s and two managers do not share a schedule', async () => {
  const mk = () => {
    const h = makeHarness(() => OK, { tasks: plainTasks('a') });
    h.m._retryRandom = Math.random;
    h.m._retryAttempts.set('a', h.m._retryMaxTimedAttempts);
    return h;
  };
  const one = mk();
  const draws = Array.from({ length: 200 }, () => one.m._retryDelayFor('a'));
  assert.ok(draws.every((d) => d >= 240000 && d <= 300000), 'every tail delay lies in 240 to 300 s');
  assert.ok(new Set(draws).size > 50, 'the delay varies');
  const two = mk();
  const other = Array.from({ length: 20 }, () => two.m._retryDelayFor('a'));
  assert.notDeepEqual(draws.slice(0, 20), other, 'two managers draw different schedules');
  // Fast delays are not jittered.
  one.m._retryAttempts.set('a', 0);
  assert.equal(one.m._retryDelayFor('a'), one.m._retryDelaysMs[0]);
});

test('A35 a Retry-After floor gains 0 to 20 per cent plus 0 to 2 s and is never less than the header', async (t) => {
  const bad = () => http(429, { jsonThrows: true, headers: { 'Retry-After': '10' } });
  // spread = (20 per cent of the header + 2 s) * random: 0, 2 s + 1 s (r .5 -> 2 s of 4), 4 s
  for (const [r, lo, hi] of [[0, 10000, 10000], [0.5, 12000, 12000], [1, 14000, 14000]]) {
    const h = makeHarness(bad, { tasks: plainTasks('a'), delays: [20, 60000] });
    t.after(h.stop);
    h.m._retryRandom = () => r;
    const t0 = Date.now();
    await h.m.completeTask('a', { single: true });
    const t1 = Date.now();
    assert.ok(h.m._retryNotBefore >= t0 + lo && h.m._retryNotBefore <= t1 + hi, `random ${r}: floor ${h.m._retryNotBefore - t0} within ${lo}..${hi}`);
    h.stop();
  }
  const h = makeHarness(bad, { tasks: plainTasks('a'), delays: [20, 60000] });
  t.after(h.stop);
  h.m._retryRandom = Math.random;
  for (let i = 0; i < 30; i++) {
    h.m._retryNotBefore = 0;
    const t0 = Date.now();
    await h.m.completeTask('a', { single: true });
    const t1 = Date.now();
    h.m.taskIndex.a.status = 'active';
    assert.ok(h.m._retryNotBefore >= t0 + 10000 && h.m._retryNotBefore <= t1 + 14000, `jittered floor ${h.m._retryNotBefore - t0}`);
  }
});

test('A36 every re-post made inside a drain carries the abort signal; first in-line POSTs do not', async (t) => {
  // A retryable refusal: first POST (no signal), inline re-post after the re-sync (signal when single).
  const h = makeHarness(() => REFUSE_EVIDENCE, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  assert.deepEqual(h.reqs.map((r) => r.hasSignal), [true, true], 'single re-post and its inline re-post both time out');
  h.reqs.length = 0;
  await h.fireOnline();          // an untimed drain re-posts the retryable id
  assert.ok(h.reqs.length >= 1 && h.reqs.every((r) => r.hasSignal), 'drain-driven posts carry the signal');
  const first = makeHarness(() => REFUSE_EVIDENCE, { tasks: plainTasks('a'), delays: [5000] });
  t.after(first.stop);
  await first.m.completeTask('a');
  assert.equal(first.reqs[0].hasSignal, false, 'a player-driven first POST has none');
  // The conclude-race warning re-post is a re-post too: it carries the signal.
  const warn = makeHarness((id, n) => (n === 1 ? { success: true, warning: 'Complete required objectives first.' } : OK),
    { tasks: plainTasks('a'), delays: [5000] });
  t.after(warn.stop);
  await warn.m.completeTask('a', { single: true });
  assert.equal(warn.count('a'), 2, 'the warning was re-posted once');
  assert.deepEqual(warn.reqs.map((r) => r.hasSignal), [true, true], 'the warning re-post has the abort timeout');
});

test('A37 "Keep going" at the ending question clears the id\'s attempt count', async (t) => {
  const h = makeHarness(() => OK, { aims: [concludingAim()] });
  t.after(h.stop);
  h.win.endingCheck = { needsAnswer: () => true, confirm: async () => false, hold() {} };
  h.m._retryAttempts.set('conclude_t', 3);
  await h.m.completeTask('conclude_t');
  assert.ok(!h.m._retryAttempts.has('conclude_t'));
  assert.equal(h.count('conclude_t'), 0, 'no POST, the ending was held');
});

test('A38 once the mission concludes the retry clock stops', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [20, 40] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  assert.ok(h.m._retryTimer, 'armed');
  h.m.handleMissionConcluded({ aimId: 'x' });
  assert.equal(h.m._retryTimer, null);
  const n = h.count('a');
  await tick(150);
  assert.equal(h.count('a'), n, 'no POST after the conclusion');
  h.m.enqueueRetry('a', { transient: true });
  assert.equal(h.m._retryTimer, null, 'and nothing re-arms it');
});

test('A38b the pause keeps the due times; resumeRetryClock (a closed success screen) re-arms and posts once', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [60, 5000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  const due = h.m._retryDueAt.get('a');
  const attempts = h.m._retryAttempts.get('a');
  h.m.handleMissionConcluded({ aimId: 'x' });
  assert.equal(h.m._retryTimer, null, 'paused');
  assert.equal(h.m._retryDueAt.get('a'), due, 'the due time is kept');
  assert.equal(h.m._retryAttempts.get('a'), attempts, 'and so is the attempt count');
  await tick(150);
  const n = h.count('a');
  h.m.resumeRetryClock();
  assert.ok(h.m._retryTimer, 'armed again');
  assert.ok(await waitFor(() => h.count('a') === n + 1, { timeout: 1500 }), 'one POST follows');
  assert.equal(h.m._retryStopped, false);
});

test('A38c a clock that was never paused is not touched by resumeRetryClock', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a', { single: true });
  const timer = h.m._retryTimer;
  h.m.resumeRetryClock();
  assert.equal(h.m._retryTimer, timer);
});

test('A39 a thrown fetch logs one short warning line, not an Error object', async () => {
  const h = makeHarness(() => THROW, { tasks: plainTasks('a'), delays: [5000] });
  const seen = { warn: [], error: [] };
  const w = console.warn; const e = console.error;
  console.warn = (...a) => seen.warn.push(a); console.error = (...a) => seen.error.push(a);
  try { await h.m.serverCompleteTask('a'); } finally { console.warn = w; console.error = e; h.stop(); }
  assert.equal(seen.error.length, 0);
  assert.equal(seen.warn.length, 1);
  assert.equal(seen.warn[0].length, 1);
  assert.equal(typeof seen.warn[0][0], 'string');
});
