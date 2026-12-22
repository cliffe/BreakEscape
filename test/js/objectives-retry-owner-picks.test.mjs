// Owner picks of 6 Dec 2026 on save-retry behaviour (cards 9 to 11):
//   9  the retry tail backs off 240 to 300 s with jitter (also covered by A34 in objectives-retry-all-types)
//   10 the browser's "leave page?" prompt (beforeunload) shows only while transient retries are queued
//   11 one quiet "Still trying to save your progress" toast per outage, when retries get slow
//
// Run with: node test/js/objectives-retry-owner-picks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, plainTasks, task, tick, waitFor, OK, FIVE_XX, REFUSE } from './helpers/objectives-retry-harness.mjs';

const SLOW = 'Still trying to save your progress';
const slowToasts = (h) => h.alerts.filter((a) => a[0] === SLOW);
const guards = (h) => h.win.fireWindowEvent ? (() => { let n = 0; const ev = { preventDefault() { n++; } }; h.win.fireWindowEvent('beforeunload', ev); return n; })() : 0;

test('P9 tail delay stays within 240 to 300 s', async (t) => {
  const h = makeHarness(() => OK, { tasks: plainTasks('a') });
  t.after(h.stop);
  h.m._retryRandom = Math.random;
  h.m._retryAttempts.set('a', h.m._retryMaxTimedAttempts);
  for (let i = 0; i < 100; i++) {
    const d = h.m._retryDelayFor('a');
    assert.ok(d >= 240000 && d <= 300000, `delay ${d}`);
  }
});

test('P10 beforeunload is attached only while a transient retry is queued, and removed on drain', async (t) => {
  let bad = true;
  const h = makeHarness(() => (bad ? FIVE_XX : OK), { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  assert.equal(guards(h), 0, 'nothing queued: no prompt');
  await h.m.completeTask('a');
  assert.ok(h.m.retryQueue.has('a'));
  assert.equal(guards(h), 1, 'queued: the handler cancels the unload (browser prompt)');
  const ev = { preventDefault() { this.stopped = true; } };
  h.win.fireWindowEvent('beforeunload', ev);
  assert.equal(ev.returnValue, '');
  bad = false;
  await h.m.drainRetryQueue();
  assert.equal(h.m.retryQueue.size, 0);
  assert.equal(guards(h), 0, 'drained: the listener is gone');
  assert.equal(h.windowListeners('beforeunload'), 0, 'drained: removeEventListener ran');
});

test('P10b a retryable evidence refusal alone does not raise the prompt', async (t) => {
  const h = makeHarness(() => REFUSE, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.ok(h.m.retryQueue.has('a'));
  assert.equal(guards(h), 0);
});

test('P10c a re-initialise removes the prompt', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(guards(h), 1);
  assert.equal(h.windowListeners('beforeunload'), 1);
  h.m.initialize([{ aimId: 'z', title: 'Z', status: 'active', order: 0, tasks: plainTasks('z') }]);
  assert.equal(guards(h), 0);
  assert.equal(h.windowListeners('beforeunload'), 0, 're-initialise: no beforeunload listener left');
});

test('P11 one quiet toast when retries reach the slow tail, not repeated, shown again in a new outage', async (t) => {
  let bad = true;
  const h = makeHarness(() => (bad ? FIVE_XX : OK), {
    tasks: plainTasks('a', 'b'), delays: [10], set: { _retryMaxTimedAttempts: 2 },
  });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(slowToasts(h).length, 0, 'fast retries: no slow notice yet');
  assert.ok(await waitFor(() => slowToasts(h).length === 1, { timeout: 3000 }), 'slow notice shown');
  const [msg, type, title, , opts] = slowToasts(h)[0];
  assert.equal(type, 'info');
  assert.equal(title, '');
  assert.equal(opts.low, true, 'quiet: an aside, not a warning');
  // Pull the next attempts forward by hand: still one toast.
  for (let i = 0; i < 3; i++) { h.m._retryDueAt.set('a', Date.now()); await h.m.drainRetryQueue({ timed: true, now: Date.now() }); }
  await tick(30);
  assert.equal(slowToasts(h).length, 1, 'once per outage');
  bad = false;
  await h.m.drainRetryQueue();
  assert.equal(h.m.taskIndex.a.status, 'completed');
  // A second outage on another task shows it again.
  bad = true;
  await h.m.completeTask('b');
  assert.ok(await waitFor(() => slowToasts(h).length === 2, { timeout: 3000 }), 'new outage, new notice');
});

test('P12 no prompt in the Electron desktop shell: a cancelled unload would block the close silently', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000],
    navigator: { userAgent: 'Mozilla/5.0 HacktivityApp/1.0.15 (game=break_escape; edition=steam)' } });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.ok(h.m.retryQueue.has('a'));
  assert.equal(h.windowListeners('beforeunload'), 0, 'no listener attached');
  assert.equal(guards(h), 0);
});

test('P12b the installed web app and the Play app keep the prompt (their dialog shows)', async (t) => {
  for (const platform of [{ appWindow: 'pwa-app' }, { appWindow: 'play-app' }]) {
    const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000],
      navigator: { userAgent: 'Mozilla/5.0 Chrome/130' } });
    t.after(h.stop);
    h.win.HacktivityPlatform = platform;
    await h.m.completeTask('a');
    assert.equal(h.windowListeners('beforeunload'), 1, platform.appWindow + ': listener attached');
  }
});

test('P13 a server credit on a queued id closes the outage, so the next outage shows the slow notice again', async (t) => {
  let bad = true;
  const h = makeHarness(() => (bad ? FIVE_XX : OK), {
    tasks: plainTasks('a', 'b'), delays: [10], set: { _retryMaxTimedAttempts: 2 },
  });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.ok(await waitFor(() => slowToasts(h).length === 1, { timeout: 3000 }), 'A reaches the tail: notice');
  h.m.stopRetryTimer();
  // The server credits A on a sync answer: A is completed but still in the queue until pruned.
  assert.equal(h.m.applyServerCompletedTask('a'), true);
  assert.equal(h.m.retryQueue.has('a'), false, 'credited id left the queue');
  assert.equal(h.m._slowNoticeShown, false, 'outage over: flag reset');
  assert.equal(h.windowListeners('beforeunload'), 0);
  // B fails before any timer for A could have fired.
  await h.m.completeTask('b');
  h.m._armRetryTimer();
  assert.ok(await waitFor(() => slowToasts(h).length === 2, { timeout: 3000 }), 'B outage shows its own notice');
});

test('P13b a skip closes the outage too', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(h.windowListeners('beforeunload'), 1);
  h.m.applyServerSkippedTasks(['a']);
  assert.equal(h.windowListeners('beforeunload'), 0, 'skipped by the server: guard off');
  const h2 = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h2.stop);
  await h2.m.completeTask('a');
  h2.win.breakEscapeConfig.gameId = null;
  await h2.m.skipTask('a');
  assert.equal(h2.windowListeners('beforeunload'), 0, 'skipTask: guard off');
});

test('P14 slow notice waits for a visible tab, does not use up the flag, and is never folded', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [10], set: { _retryMaxTimedAttempts: 2 } });
  t.after(h.stop);
  h.setVisibility('hidden');
  await h.m.completeTask('a');
  assert.ok(await waitFor(() => (h.m._retryAttempts.get('a') || 0) >= 2, { timeout: 3000 }), 'fast attempts ran hidden');
  await tick(50);
  assert.equal(slowToasts(h).length, 0, 'hidden: no toast');
  assert.equal(h.m._slowNoticeShown, false, 'flag not used up');
  h.setVisibility('visible');
  h.fireVisibility();
  assert.equal(slowToasts(h).length, 1, 'shown on return');
  assert.equal(slowToasts(h)[0][4].keep, true, 'fold-protected');
  h.fireVisibility();
  assert.equal(slowToasts(h).length, 1, 'once');
});

test('P15 conclusion runs one final quiet drain and takes the prompt off when nothing transient remains', async (t) => {
  let bad = true;
  const h = makeHarness(() => (bad ? FIVE_XX : OK), { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.equal(h.windowListeners('beforeunload'), 1);
  bad = false;
  const before = h.alerts.length;
  h.m.handleMissionConcluded({ aimId: 'x', title: 'X' });
  assert.ok(await waitFor(() => h.m.taskIndex.a.status === 'completed', { timeout: 3000 }), 'final drain saved it');
  await tick(10);
  assert.equal(h.windowListeners('beforeunload'), 0, 'guard removed');
  assert.equal(h.alerts.length, before, 'quiet: no toast over the credits ' + JSON.stringify(h.alerts.slice(before)));
});

test('P15b conclusion with a save that still fails keeps the prompt (the save is still pending)', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  h.m.handleMissionConcluded({ aimId: 'x', title: 'X' });
  await tick(30);
  assert.equal(h.windowListeners('beforeunload'), 1);
});

const unlockTasks = () => [task('talk', 'a', { onComplete: { unlockTask: 'c' } }), task('talk', 'c', { status: 'locked' })];
const unlockToasts = (h) => h.alerts.filter((a) => /^New Task/.test(a[0]));

test('P15c final drain holds the unlock toast and the mapping events of a save over the credits', async (t) => {
  let bad = true;
  const h = makeHarness(() => (bad ? FIVE_XX : OK), { tasks: unlockTasks(), delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  bad = false;
  const before = h.alerts.length;
  const evBefore = h.eventCount('objective_task_completed:a');
  h.m.handleMissionConcluded({ aimId: 'x', title: 'X' });
  assert.ok(await waitFor(() => h.m.taskIndex.a.status === 'completed', { timeout: 3000 }), 'saved');
  await tick(20);
  assert.equal(h.m.taskIndex.c.status, 'active', 'the unlock itself still happened');
  assert.equal(h.alerts.length, before, 'no toast over the credits ' + JSON.stringify(h.alerts.slice(before)));
  assert.equal(h.eventCount('objective_task_completed:a'), evBefore, 'mapping event held');
});

test('P16 an end_screen the player closes: held notices show and queued saves toast again', async (t) => {
  let mode = 'bad';
  const h = makeHarness(() => (mode === 'bad' ? FIVE_XX : OK), { tasks: [...unlockTasks(), task('talk', 'd')], delays: [5000] });
  t.after(h.stop);
  await h.m.completeTask('a');
  await h.m.completeTask('d');
  h.m.handleMissionConcluded({ aimId: 'x', title: 'X' });
  await tick(30);
  assert.ok(h.m.retryQueue.has('d'), 'still queued after the failed final drain');
  assert.equal(h.m._quietIds.has('d'), true, 'marked quiet by the final drain');
  assert.equal(h.m.taskIndex.d._noToast, true);
  h.m.resumeRetryClock();
  assert.equal(h.m._quietIds.has('d'), false, 'quiet mark undone');
  assert.equal(h.m.taskIndex.d._noToast, undefined, 'no-toast mark undone');
  mode = 'ok';
  await h.m.drainRetryQueue();
  // P (R3 M2): a's tick and the unlock it chains are raised in one run, so they show as one batch
  // ("2 updates"); the done toast is found by its "✓ a" line, whichever toast carries it.
  assert.ok(h.alerts.some((a) => a[1] === 'success' && String(a[0]).split('\n').includes('✓ a')), 'Task Complete toast shows after resume: ' + JSON.stringify(h.alerts));
  assert.equal(h.eventCount('objective_task_completed:a'), 1, 'held event replayed once a completes');
});

test('P17 the slow notice is dropped if the outage ended while it was held', async (t) => {
  const h = makeHarness(() => FIVE_XX, { tasks: plainTasks('a'), delays: [10], set: { _retryMaxTimedAttempts: 2 } });
  t.after(h.stop);
  await h.m.completeTask('a');
  assert.ok(await waitFor(() => slowToasts(h).length === 1, { timeout: 3000 }));
  const opts = slowToasts(h)[0][4];
  assert.equal(typeof opts.staleIf, 'function');
  assert.equal(opts.staleIf(), false, 'still pending: not stale');
  h.m.stopRetryTimer();
  h.m.applyServerCompletedTask('a');
  assert.equal(opts.staleIf(), true, 'saved meanwhile: stale');
});
