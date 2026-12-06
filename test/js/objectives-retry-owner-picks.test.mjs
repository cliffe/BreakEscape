// Owner picks of 6 Dec 2026 on save-retry behaviour (cards 9 to 11):
//   9  the retry tail backs off 240 to 300 s with jitter (also covered by A34 in objectives-retry-all-types)
//   10 the browser's "leave page?" prompt (beforeunload) shows only while transient retries are queued
//   11 one quiet "Still trying to save your progress" toast per outage, when retries get slow
//
// Run with: node test/js/objectives-retry-owner-picks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, plainTasks, tick, waitFor, OK, FIVE_XX, REFUSE } from './helpers/objectives-retry-harness.mjs';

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
  h.m.initialize([{ aimId: 'z', title: 'Z', status: 'active', order: 0, tasks: plainTasks('z') }]);
  assert.equal(guards(h), 0);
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
