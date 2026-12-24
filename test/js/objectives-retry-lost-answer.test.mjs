// Objective completion retry, slice 3: a completion whose first answer was lost. The retry gets the
// server's "Already completed" answer, which carries skippedTasks and missionConcludedAt (slice 1).
// The client mirrors the skips and shows the ending once, never twice, never over an open scene.
// Plan: tmp/handover/be0/plans/OBJECTIVE_RETRY_PLAN.md, 3.9 and 4.3, cases B1 and B2.
//
// Run with: node test/js/objectives-retry-lost-answer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, aimOf, concludingAim, task, tick, waitFor, THROW } from './helpers/objectives-retry-harness.mjs';

// The first four POSTs (the in-line loop) are lost; the fifth is the re-post and gets `answer`.
const lostThen = (answer) => (id, callNo) => (callNo <= 4 ? THROW : answer);
const concluded = (h) => h.eventCount('mission_concluded');
const AT = { success: true, message: 'Already completed', missionConcluded: false, missionConcludedAt: '2026-12-06T10:00:00Z' };
const openScene = (h, connected = true) => {
  const scene = { container: { isConnected: connected } };
  h.win.MinigameFramework = { currentMinigame: scene };
  return scene;
};
const closeScene = (h) => { h.win.MinigameFramework = { currentMinigame: null }; };
// Drives the first attempt to its queued state, then one untimed drain delivers the re-post.
async function loseAndRetry(h, id = 'conclude_t') {
  await h.m.completeTask(id);
  assert.ok(h.m.retryQueue.has(id), 'the lost completion is queued');
  await h.m.drainRetryQueue();
}

test('B1 lost answer with skips: completes once, siblings skipped, aim completes', async (t) => {
  const tasks = [
    task('manual', 'pick_a', { skipsOnComplete: ['pick_b', 'pick_c'] }),
    task('manual', 'pick_b'),
    task('manual', 'pick_c'),
  ];
  const h = makeHarness(lostThen({ success: true, message: 'Already completed', skippedTasks: ['pick_b', 'pick_c'] }),
    { aims: [aimOf(tasks)], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('pick_a');
  assert.equal(h.m.taskIndex.pick_a.status, 'active');
  assert.equal(h.eventCount('objective_task_completed'), 0);
  await h.m.drainRetryQueue();
  assert.equal(h.count('pick_a'), 5);
  assert.equal(h.m.taskIndex.pick_a.status, 'completed');
  assert.equal(h.m.taskIndex.pick_b.status, 'skipped');
  assert.equal(h.m.taskIndex.pick_c.status, 'skipped');
  assert.equal(h.eventCount('objective_task_completed'), 1, 'one completion event');
  assert.equal(h.eventCount('objective_task_skipped'), 2);
  assert.equal(h.m.aimIndex.a.status, 'completed');
  assert.equal(concluded(h), 0, 'no conclusion without missionConcludedAt');
  assert.equal(h.m.retryQueue.size, 0);
});

test('B2 lost conclusion: handleMissionConcluded runs once', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await loseAndRetry(h);
  assert.equal(concluded(h), 1);
  assert.equal(h.m._conclusionHandled, true);
  assert.equal(h.m.taskIndex.conclude_t.status, 'completed');
});

test('B2 an Already completed answer without missionConcludedAt shows no ending', async (t) => {
  const h = makeHarness(lostThen({ success: true, message: 'Already completed' }), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await loseAndRetry(h);
  assert.equal(concluded(h), 0);
  assert.equal(h.m.taskIndex.conclude_t.status, 'completed');
});

test('B2 a page that loaded already concluded does not replay it (main.js does)', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  h.win.breakEscapeConfig.missionConcludedAt = 'present';
  await loseAndRetry(h);
  assert.equal(concluded(h), 0);
});

test('B2 an ending already on screen is not replayed', async (t) => {
  for (const [name, set] of [
    ['deferred music screen', (h) => { h.m._deferredScreenAim = { aimId: 'ending' }; }],
    ['the credits', (h) => { h.win.BondVisualiser = { isOpen: () => true, isMissionOver: () => true }; }],
    ['CA ending', (h) => { h.win.endingCheck = { caEnded: () => true }; }],
  ]) {
    const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
    try {
      set(h);
      await loseAndRetry(h);
      assert.equal(concluded(h), 0, name);
    } finally {
      h.stop();
    }
  }
});

test('B2 a visualiser opened from the music widget does not stop the replay', async () => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  h.win.BondVisualiser = { isOpen: () => true, isMissionOver: () => false, open: () => {} };
  try {
    await loseAndRetry(h);
    assert.equal(concluded(h), 1);
  } finally { h.stop(); delete h.win.BondVisualiser; }
});

test('B2 with a scene open the ending waits for minigame_ended plus one macrotask', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  // The scene opens after the first attempt, as an ink tag completes the task inside a conversation.
  await h.m.completeTask('conclude_t');
  openScene(h);
  await h.m.drainRetryQueue();
  // Held back while the scene is open: the drain does not post the concluding id.
  assert.equal(concluded(h), 0);
  assert.equal(h.count('conclude_t'), 4, 'held back: no re-post while the scene is open');
  closeScene(h);
  h.emit('minigame_ended', {});
  await tick();
  await tick();
  await waitFor(() => concluded(h) === 1);
  assert.equal(concluded(h), 1);
});

test('B2 a scene open when the answer lands defers the ending until it closes', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('conclude_t');
  // Drive the answer directly: the scene opens while the re-post is in flight.
  const scene = openScene(h);
  h.m._replayLostConclusion('conclude_t');
  assert.equal(h.m._pendingConclusionTaskId, 'conclude_t');
  assert.equal(concluded(h), 0);
  closeScene(h);
  h.emit('minigame_ended', {});
  assert.equal(concluded(h), 0, 'one macrotask later, not inside the emit');
  await tick();
  assert.equal(concluded(h), 1);
  assert.equal(h.m._pendingConclusionTaskId, null);
  assert.ok(scene);
});

test('B2 a scene that leaves the page with no event: the re-check shows the ending', async (t) => {
  const h = makeHarness(() => THROW, { aims: [concludingAim()], delays: [20, 40] });
  t.after(h.stop);
  const scene = openScene(h);
  h.m._replayLostConclusion('conclude_t');
  assert.equal(h.m._pendingConclusionTaskId, 'conclude_t');
  assert.ok(h.m._sceneRecheckTimer, 're-check armed by the pending conclusion alone');
  scene.container.isConnected = false; // the container left the page, no minigame_ended
  assert.ok(await waitFor(() => concluded(h) === 1, { timeout: 1500 }));
  assert.equal(h.m._pendingConclusionTaskId, null);
});

test('B2 a second Already completed answer for another task does not run it again', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await loseAndRetry(h, 'conclude_t');
  assert.equal(concluded(h), 1);
  // Another task of the same aim, its first answer lost too, gets the same answer.
  h.m.taskIndex.extra_t.status = 'active';
  await h.m.completeTask('extra_t');
  await h.m.drainRetryQueue();
  assert.equal(h.m.taskIndex.extra_t.status, 'completed');
  assert.equal(concluded(h), 1, 'still one');
});

test('B2 two pending conclusions behind one open scene run once', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  openScene(h);
  h.m._replayLostConclusion('conclude_t');
  h.m._replayLostConclusion('extra_t');
  closeScene(h);
  h.emit('minigame_ended', {});
  await tick();
  await tick();
  assert.equal(concluded(h), 1);
});

test('B2 initialize clears a pending conclusion and the handled mark', async (t) => {
  const h = makeHarness(() => THROW, { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  openScene(h);
  h.m._replayLostConclusion('conclude_t');
  h.m._conclusionHandled = true;
  h.m.initialize([concludingAim()]);
  assert.equal(h.m._pendingConclusionTaskId, null);
  assert.equal(h.m._conclusionHandled, false);
});

// ---- R1 fix round: m1 to m4 and n1 ----

const WARN = { success: true, warning: 'Complete required objectives first.' };

test('R1 m1 a conclude-race re-post whose answer is lost is queued, not finished locally, and recovers the ending', async (t) => {
  // Call 1: the warning (gate unmet). Call 2: the single re-post, answer lost. Call 3: the queue's re-post, "Already completed" with the key.
  const h = makeHarness((id, n) => (n === 1 ? WARN : n === 2 ? THROW : AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('conclude_t');
  assert.equal(h.count('conclude_t'), 2, 'the warning post and the one re-post');
  assert.equal(h.m.taskIndex.conclude_t.status, 'active', 'reverted, not finished locally');
  assert.ok(h.m.retryQueue.has('conclude_t'), 'queued');
  assert.equal(h.eventCount('objective_task_completed'), 0);
  assert.equal(concluded(h), 0);
  await h.m.drainRetryQueue();
  assert.equal(h.count('conclude_t'), 3);
  assert.equal(h.m.taskIndex.conclude_t.status, 'completed');
  assert.equal(concluded(h), 1, 'the lost conclusion is replayed');
  assert.equal(h.eventCount('objective_task_completed'), 1, 'one completion event, no double');
  assert.equal(h.m.retryQueue.size, 0);
});

test('R2 m2 a throttled conclude-race re-post is queued with the throttle marks', async (t) => {
  const h = makeHarness((id, n) => (n === 1 ? WARN : { success: false, transient: true, throttled: true }), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('conclude_t');
  assert.equal(h.m.taskIndex.conclude_t.status, 'active');
  assert.ok(h.m.retryQueue.has('conclude_t'), 'queued');
  assert.ok(h.m._throttledIds.has('conclude_t'), 'marked throttled');
  assert.equal(h.m._lastThrottled, true);
});

test('R1 m1 a conclude-race re-post that works still concludes once (the old path)', async (t) => {
  const h = makeHarness((id, n) => (n === 1 ? WARN : { success: true, missionConcluded: true }), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('conclude_t');
  assert.equal(h.m.taskIndex.conclude_t.status, 'completed');
  assert.equal(concluded(h), 1);
  assert.equal(h.m.retryQueue.size, 0);
});

test('R1 m2 a replay followed by the ordinary conclusion answer shows one ending', async (t) => {
  const h = makeHarness((id) => (id === 'conclude_t' ? { success: true, missionConcluded: true } : OK), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  // Task B's lost answer is replayed first (its re-post got the key), then task C's own answer arrives.
  h.m._replayLostConclusion('extra_t');
  assert.equal(concluded(h), 1);
  await h.m.completeTask('conclude_t');
  assert.equal(h.m.taskIndex.conclude_t.status, 'completed');
  assert.equal(concluded(h), 1, 'the second handleMissionConcluded did nothing');
});

test('R1 m2 a reload replay (replay:true) is exempt from the handled mark', async (t) => {
  const h = makeHarness(() => OK, { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  h.m._conclusionHandled = true; // as if an earlier call had run: only the replay:true exemption lets this one through
  h.m.handleMissionConcluded(h.m.aimIndex.ending, { replay: true });
  assert.equal(concluded(h), 1);
});

test('R1 m3 an in-line lost answer with a scene open from the start defers the ending to the close', async (t) => {
  // Attempt 1 commits and is lost, attempt 2 of the in-line loop is answered with the key while a conversation is open.
  const h = makeHarness((id, n) => (n === 1 ? THROW : AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  openScene(h);
  await h.m.completeTask('conclude_t');
  assert.equal(h.m.taskIndex.conclude_t.status, 'completed');
  assert.equal(concluded(h), 0, 'not over the open scene');
  assert.equal(h.m._pendingConclusionTaskId, 'conclude_t');
  closeScene(h);
  h.emit('minigame_ended', {});
  await tick();
  await tick();
  assert.equal(concluded(h), 1);
  assert.equal(h.m._pendingConclusionTaskId, null);
});

test('R1 m4a a normal conclusion, then another task answered Already completed with the key: still one', async (t) => {
  const h = makeHarness((id) => (id === 'conclude_t' ? { success: true, missionConcluded: true } : AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  await h.m.completeTask('conclude_t');
  assert.equal(concluded(h), 1);
  await h.m.completeTask('extra_t');
  assert.equal(h.m.taskIndex.extra_t.status, 'completed');
  assert.equal(concluded(h), 1);
});

test('R1 m4b one answer carrying both missionConcluded and missionConcludedAt concludes once', async (t) => {
  const h = makeHarness(() => ({ ...AT, message: 'Already completed', missionConcluded: true }), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  openScene(h);
  await h.m.completeTask('conclude_t');
  assert.equal(concluded(h), 1);
  assert.equal(h.m._pendingConclusionTaskId, null, 'the missionConcluded branch ran first, nothing is held for a replay');
});

test('R1 n1 a normal conclusion clears a held replay id', async (t) => {
  const h = makeHarness(() => ({ success: true, missionConcluded: true }), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  openScene(h);
  h.m._replayLostConclusion('extra_t');
  assert.equal(h.m._pendingConclusionTaskId, 'extra_t');
  h.m.handleMissionConcluded(h.m.aimIndex.ending);
  assert.equal(h.m._pendingConclusionTaskId, null);
  assert.equal(concluded(h), 1);
});

// ---- Restart after conclusion, slice 3: a restarted run's page key is null ----
// The server answers "Already completed" with missionConcludedAt only while the run on screen is the
// concluded one (plan RESTART_AFTER_CONCLUSION_PLAN.md, change 9). A restarted page has the key null.

test('S3 restarted run: an Already completed answer without the key on a null-key page opens nothing', async (t) => {
  const h = makeHarness(lostThen({ success: true, message: 'Already completed' }), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  h.win.breakEscapeConfig.missionConcludedAt = null;
  await loseAndRetry(h);
  assert.equal(concluded(h), 0);
  assert.equal(h.m._conclusionHandled, false);
  assert.equal(h.m._pendingConclusionTaskId, null);
  assert.equal(h.m.taskIndex.conclude_t.status, 'completed');
});

test('S3 restarted run: the same answer with the key on a null-key page opens the ending once', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  h.win.breakEscapeConfig.missionConcludedAt = null;
  await loseAndRetry(h);
  assert.equal(concluded(h), 1);
  assert.equal(h.m._conclusionHandled, true);
});

test('S3 restarted run: the ordinary answer of a second request after the replay adds no second ending', async (t) => {
  const h = makeHarness((id, n) => (id === 'conclude_t' ? (n <= 4 ? THROW : AT) : { success: true, missionConcluded: true }),
    { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  h.win.breakEscapeConfig.missionConcludedAt = null;
  await loseAndRetry(h);
  assert.equal(concluded(h), 1);
  h.m.taskIndex.extra_t.status = 'active';
  await h.m.completeTask('extra_t');
  assert.equal(h.m.taskIndex.extra_t.status, 'completed');
  assert.equal(concluded(h), 1, 'the live missionConcluded answer after the replay does not open it again');
});

test('S3 restarted run: a second keyed Already completed answer after the replay opens nothing more', async (t) => {
  const h = makeHarness(lostThen(AT), { aims: [concludingAim()], delays: [] });
  t.after(h.stop);
  h.win.breakEscapeConfig.missionConcludedAt = null;
  await loseAndRetry(h);
  h.m._replayLostConclusion('extra_t');
  assert.equal(concluded(h), 1);
});

// recheckMissedConclusion: a reload in the mission's last seconds. The page was served before the conclusion,
// the objectives were read after it, so the concluding task loads completed and nothing posts it.
const missed = (answer, { status = 'completed', screen, aim = {} } = {}) => {
  const a = { ...concludingAim(), ...aim, ...(screen ? { conclusionScreen: screen } : {}) };
  const h = makeHarness(answer, { aims: [a], delays: [] });
  h.m.taskIndex.conclude_t.status = status;
  return h;
};

test('missed ending: shown once, however often it is asked', async (t) => {
  const h = missed(() => AT);
  t.after(h.stop);
  await Promise.all([h.m.recheckMissedConclusion(), h.m.recheckMissedConclusion()]);
  await h.m.recheckMissedConclusion();
  assert.equal(concluded(h), 1);
  assert.equal(h.count('conclude_t'), 1);
  assert.equal(h.win.breakEscapeConfig.missionConcludedAt, AT.missionConcludedAt, 'the page now counts as concluded');
});

test('missed ending: the credits open as on a load of a concluded game, music-carried or not', async (t) => {
  for (const deferToMusic of [true, false]) {
    const h = missed(() => AT, { screen: { type: 'bond_visualiser', deferToMusic } });
    t.after(h.stop);
    const opened = [];
    h.win.BondVisualiser = { isOpen: () => false, open: (...a) => opened.push(a) };
    h.win.musicEndingCanFire = () => true;   // its trigger global is already set, but no event will come
    h.win.endingReplayOptions = () => ({ credits: ['line'], header: 'END' });
    await h.m.recheckMissedConclusion();
    await tick(20);
    assert.equal(opened.length, 1, `deferToMusic ${deferToMusic}: opened`);
    assert.match(JSON.stringify(opened[0]), /"credits":\["line"\]/, 'with the rebuilt credits');
    h.stop();
    delete h.win.BondVisualiser; delete h.win.musicEndingCanFire; delete h.win.endingReplayOptions;
  }
});

test('missed ending: a lost answer is asked again; one concluded by this very POST shows too', async (t) => {
  const h = missed((id, callNo) => (callNo === 1 ? THROW : { success: true, message: 'Already completed', missionConcluded: true }));
  t.after(h.stop);
  await h.m.recheckMissedConclusion();
  assert.equal(concluded(h), 1);
});

test('missed ending: not concluded (a warning) shows no ending and no alert', async (t) => {
  const h = missed(() => ({ success: true, message: 'Already completed', warning: 'Complete required objectives first' }));
  t.after(h.stop);
  const alerts = [];
  h.win.gameAlert = (...a) => alerts.push(a);
  await h.m.recheckMissedConclusion();
  assert.equal(concluded(h), 0);
  assert.deepEqual(alerts, []);
});

test('missed ending: waits for an open minigame, then shows', async (t) => {
  const h = missed(() => AT);
  t.after(h.stop);
  openScene(h);
  const asked = h.m.recheckMissedConclusion();
  await tick(50);
  assert.equal(concluded(h), 0);
  closeScene(h);
  await asked;
  assert.equal(concluded(h), 1);
});

test('missed ending: nothing is posted while there is nothing to miss', async (t) => {
  for (const [name, make] of [
    ['the task is still open', () => missed(() => AT, { status: 'active' })],
    ['a required task is still open', () => missed(() => AT, { aim: { tasks: [...concludingAim().tasks, task('custom', 'other_t')] } })],
    ['another aim still gates it', () => missed(() => AT, { aim: { concludeRequires: { tasksCompleted: ['gone_t'] } } })],
    ['the player chose Keep going', () => { const h = missed(() => AT); h.win.gameState = { globalVariables: { __ending_held: { reason: 'credits' } } }; return h; }],
    ['the page loaded concluded', () => { const h = missed(() => AT); h.win.breakEscapeConfig.missionConcludedAt = 'present'; return h; }],
    ['a closing scene waits or plays', () => { const h = missed(() => AT); h.win.npcManager = { _sceneResumeHolds: () => true }; return h; }],
  ]) {
    const h = make();
    try {
      await h.m.recheckMissedConclusion();
      assert.equal(h.count('conclude_t'), 0, name);
    } finally { h.stop(); if (h.win.gameState) h.win.gameState = { globalVariables: {} }; }
  }
});

// The same reload, but the old page's POST lands after the new page read the objectives: the task loads open, and
// this page's own first POST of it is answered "Already completed".
const creditsWorld = (h, { live = {} } = {}) => {
  const opened = [];
  Object.assign(h.win, {
    BondVisualiser: { isOpen: () => false, open: (...a) => opened.push(a) },
    musicEndingCanFire: () => true,
    endingReplayOptions: () => ({ credits: ['line'] }),
    musicEndingInFlight: () => !!live.asking,
    musicEndingOwnsScreen: () => !!live.owns,
  });
  const clean = () => { for (const k of ['BondVisualiser', 'musicEndingCanFire', 'endingReplayOptions', 'musicEndingInFlight', 'musicEndingOwnsScreen']) delete h.win[k]; };
  return { opened, clean };
};

test('missed ending, task loaded open: the credits open with their text, music-carried or not', async () => {
  for (const deferToMusic of [true, false]) {
    const h = missed(() => AT, { status: 'active', screen: { type: 'bond_visualiser', deferToMusic } });
    const { opened, clean } = creditsWorld(h);
    try {
      await h.m.completeTask('conclude_t');
      assert.equal(opened.length, 0, 'a live music ending gets its chance first');
      assert.ok(await waitFor(() => opened.length === 1), `deferToMusic ${deferToMusic}: opened`);
      assert.match(JSON.stringify(opened[0]), /"credits":\["line"\]/);
      assert.equal(h.win.breakEscapeConfig.missionConcludedAt, AT.missionConcludedAt);
      await tick(600);
      assert.equal(opened.length, 1, 'once');
      assert.equal(concluded(h), 1);
    } finally { h.stop(); clean(); }
  }
});

test('missed ending: a live music ending still being asked keeps the screen, on both routes', async () => {
  for (const status of ['active', 'completed']) {
    const h = missed(() => AT, { status, screen: { type: 'bond_visualiser' } });
    const live = { asking: true };
    const { opened, clean } = creditsWorld(h, { live });
    try {
      const asked = status === 'active' ? h.m.completeTask('conclude_t') : h.m.recheckMissedConclusion();
      await tick(400);
      assert.equal(concluded(h), 0, 'waits for the live ending');
      live.asking = false; live.owns = true;      // its credits open on the server's answer
      await asked;
      assert.ok(await waitFor(() => concluded(h) === 1), `${status}: the rest of the conclusion still runs`);
      assert.equal(opened.length, 0, `${status}: no second screen`);
    } finally { h.stop(); clean(); }
  }
});

test('missed ending: a visualiser opened from the music widget is not the credits, on both routes', async () => {
  for (const status of ['active', 'completed']) {
    const h = missed(() => AT, { status, screen: { type: 'bond_visualiser' } });
    const { opened, clean } = creditsWorld(h);
    h.win.BondVisualiser.isOpen = () => true;
    h.win.BondVisualiser.isMissionOver = () => false;
    try {
      if (status === 'active') await h.m.completeTask('conclude_t'); else await h.m.recheckMissedConclusion();
      assert.ok(await waitFor(() => opened.length === 1), `${status}: the credits open`);
      assert.equal(h.count('conclude_t'), 1, `${status}: posted`);
      assert.equal(concluded(h), 1);
    } finally { h.stop(); clean(); }
  }
});

test('missed ending: a mission-over visualiser already up keeps the screen, on both routes', async () => {
  for (const status of ['active', 'completed']) {
    const h = missed(() => AT, { status, screen: { type: 'bond_visualiser' } });
    const { opened, clean } = creditsWorld(h);
    h.win.BondVisualiser.isOpen = () => true;
    h.win.BondVisualiser.isMissionOver = () => true;
    try {
      if (status === 'active') { await h.m.completeTask('conclude_t'); assert.ok(await waitFor(() => concluded(h) === 1)); }
      else await h.m.recheckMissedConclusion();
      await tick(20);
      assert.equal(opened.length, 0, `${status}: no second screen`);
      assert.equal(h.count('conclude_t'), status === 'active' ? 1 : 0, `${status}: the recheck does not post`);
    } finally { h.stop(); clean(); }
  }
});

test('missed ending: "Keep going" chosen while the live ending was being asked wins, on both routes', async () => {
  for (const status of ['active', 'completed']) {
    const h = missed(() => AT, { status, screen: { type: 'bond_visualiser' } });
    const live = { asking: true };
    const { opened, clean } = creditsWorld(h, { live });
    h.win.gameState = { globalVariables: {} };
    try {
      const asked = status === 'active' ? h.m.completeTask('conclude_t') : h.m.recheckMissedConclusion();
      await tick(400);
      h.win.gameState.globalVariables.__ending_held = { reason: 'credits' };   // the player chose Keep going
      live.asking = false;
      await asked;
      await tick(2000);
      assert.equal(opened.length, 0, `${status}: no ending on this page`);
      assert.equal(concluded(h), 0, `${status}: nothing concluded here`);
    } finally { h.stop(); clean(); h.win.gameState = { globalVariables: {} }; }
  }
});
