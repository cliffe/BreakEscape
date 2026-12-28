// Restart and the run id (tmp/handover/pi1/RESTART_OLD_STATE.md). The page that presses Restart
// still holds the old run until reload() replaces it, and a reload fires two closing saves
// (visibilitychange hidden, then pagehide), each a keepalive sync_state PUT. So:
//  - Start over stops StateSync before its POST (both closing-save listeners go), asks the
//    server for a run id (runIds: true), clears the task retry queue and the leave-page prompt
//    before reload(), and starts StateSync again when the POST fails.
//  - StateSync names the run (runId from the bootstrap) in every sync and flush body, reduced
//    flush bodies included, and stops for good on a 410.
//  - ObjectivesManager sends runId on first tries and re-posts; a 410 drops the queue, shows
//    nothing and is never re-posted.
//
// Run with: node test/js/restart-run-id.test.mjs (or bin/test-js test/js/restart-run-id.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { makeHarness, aimOf, task, tick, FIVE_XX, OK, http } from './helpers/objectives-retry-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'restart-run-id-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const copy = (rel, fix = (s) => s) => {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), fix(readFileSync(join(js, rel), 'utf8')));
};
for (const rel of ['config.js', 'api-client.js', 'state-sync.js', 'ui/session-restart-confirm.js',
  'utils/desktop-app.js', 'systems/npc-chase-leash.js', 'utils/scenario-brief.js']) copy(rel);

const quiet = { log: () => {}, warn: () => {}, error: () => {}, info: () => {} };
const settle = () => new Promise((r) => setTimeout(r, 0));
const RUN = '0123456789abcdef';

// ---- StateSync ---------------------------------------------------------------------------

function listenerHost(extra = {}) {
  const listeners = {};
  return Object.assign({
    listeners,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter((f) => f !== fn); },
    fire(type) { for (const fn of [...(listeners[type] || [])]) fn({ type }); }
  }, extra);
}

let requests = [];
let status = 200;
const syncFetch = async (url, init) => {
  requests.push({ url, init, body: JSON.parse(init.body) });
  return { ok: status < 300, status, statusText: '', json: async () => (status < 300 ? { success: true } : { error: 'restarted' }) };
};

function syncWorld() {
  globalThis.window = listenerHost({ breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } });
  globalThis.document = listenerHost({ querySelector: () => null, visibilityState: 'visible' });
  globalThis.fetch = syncFetch;
  requests = [];
  status = 200;
  Object.assign(window, {
    gameState: { globalVariables: { a: 1 }, notes: [] },
    currentPlayerRoom: 'lobby',
    gameClock: { exportState: () => ({ elapsedMs: 1000, timers: { fired: ['t_old'] } }) },
    scenarioTimerDispatcher: null, npcManager: null, npcHostileSystem: null
  });
}
syncWorld();
Object.assign(console, quiet);
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.js')).href);

function newSync(scenario) {
  syncWorld();
  const s = new StateSync(60 * 60 * 1000);
  if (scenario) s.seedFromBootstrap(scenario);
  return s;
}
const change = (n) => { window.gameState.globalVariables.a = n; };

test('a bootstrap with a runId: the sync body and the closing-save body both name the run', async () => {
  const s = newSync({ runId: RUN });
  change(2);
  await s.sync();
  assert.equal(requests.at(-1).body.runId, RUN);
  change(3);
  s.flush({ reason: 'pagehide' });
  await settle();
  assert.equal(requests.at(-1).init.keepalive, true);
  assert.equal(requests.at(-1).body.runId, RUN);
});

test('a bootstrap with no runId key, or a null one, sends an explicit runId: null; no bootstrap sends no key', async () => {
  for (const scenario of [{}, { runId: null }]) {
    const s = newSync(scenario);
    change(2);
    await s.sync();
    assert.ok('runId' in requests.at(-1).body);
    assert.equal(requests.at(-1).body.runId, null);
  }
  const s = newSync();
  change(2);
  await s.sync();
  assert.equal('runId' in requests.at(-1).body, false);
});

test('every reduced closing-save body keeps runId', () => {
  const s = newSync({ runId: RUN });
  const changes = { body: { globalVariables: { a: 1 }, mailState: { big: 'x'.repeat(5000) } }, ack: {} };
  for (const budget of [1_000_000, 400, 200]) {
    const sized = s._sizeFlushBody(changes, 5, budget);
    assert.ok(sized, `fits in ${budget}`);
    assert.equal(sized.sent.runId, RUN, `budget ${budget}`);
    assert.equal(JSON.parse(sized.body).runId, RUN);
  }
});

test('a 410 on a sync stops StateSync for good: no resend, start() does nothing', async () => {
  const s = newSync({ runId: RUN });
  s.start();
  status = 410;
  change(2);
  assert.equal(await s.sync(), false);
  const sent = requests.length;
  assert.equal(s._stopped, true);
  change(3);
  await s.sync();
  s.flush({ reason: 'pagehide' });
  s.start();
  window.fire('pagehide');
  await settle();
  assert.equal(requests.length, sent, 'nothing more goes up');
  assert.equal(await s.syncConfirmed({ attempts: 3 }), false);
  assert.equal(requests.length, sent);
});

test('a 410 on a closing save stops StateSync too', async () => {
  const s = newSync({ runId: RUN });
  s.start();
  status = 410;
  change(2);
  s.flush({ reason: 'hidden' });
  await settle(); await settle();
  assert.equal(s._otherRun, true);
  const sent = requests.length;
  change(3);
  window.fire('pagehide');
  await s.sync();
  assert.equal(requests.length, sent);
});

test('after stop(), neither closing save goes up: hidden then pagehide (what a reload fires)', async () => {
  const s = newSync({ runId: RUN });
  s.start();
  change(2);
  s.stop();
  document.visibilityState = 'hidden';
  document.fire('visibilitychange');
  window.fire('pagehide');
  await settle();
  assert.equal(requests.length, 0);
  // The same page without stop() sends both, which is what reached the new run before the fix.
  const t = newSync({ runId: RUN });
  t.start();
  change(4);
  document.visibilityState = 'hidden';
  document.fire('visibilitychange');
  window.fire('pagehide');
  await settle();
  assert.ok(requests.length >= 1, 'a reload without stop() sends the closing save');
  assert.ok(requests.every((r) => r.body.runId === RUN));
  t.stop();
});

test('the Mission Brief save names the run too', async () => {
  const { recordScenarioBriefShown } = await import(pathToFileURL(join(dir, 'utils/scenario-brief.js')).href);
  const sent = [];
  const win = { gameState: {}, breakEscapeConfig: { apiBasePath: '/g/1', csrfToken: 't' },
    stateSync: { runStamp: () => ({ runId: RUN }) },
    fetch: (u, o) => { sent.push(JSON.parse(o.body)); return Promise.resolve({}); } };
  await recordScenarioBriefShown(win);
  assert.deepEqual(sent[0], { scenarioBriefShown: true, runId: RUN });
});

// ---- Start over ----------------------------------------------------------------------------

const { installRestartConfirm } = await import(pathToFileURL(join(dir, 'ui/session-restart-confirm.js')).href);

function overlay(answer, { runStamp = true, abandon = true } = {}) {
  const d = new JSDOM(`<!doctype html><body>
    <div id="session-main-row" style="display:flex"><button id="session-resume-btn">Resume</button>
      <button id="session-restart-btn">Start over</button><button id="session-new-btn">New Session</button></div>
    <div id="session-restart-confirm" style="display:none"><button id="session-restart-close-btn">X</button>
      <p id="session-restart-confirm-text"></p><button id="session-restart-confirm-btn">Start over</button></div>
    <p id="session-restart-status" style="display:none"></p></body>`).window.document;
  const log = [];
  const win = {
    stateSync: { stop: () => log.push('stop'), start: () => log.push('start') },
    objectivesManager: {}
  };
  if (runStamp) win.stateSync.runStamp = () => ({});
  if (abandon) win.objectivesManager.abandonForRestart = () => log.push('abandon');
  installRestartConfirm({ doc: d, win, apiBasePath: '/g/1', csrfToken: 't',
    fetchFn: (u, o) => { log.push(['post', u, o.body === undefined ? 'no body' : JSON.parse(o.body)]); return answer(); },
    reload: () => log.push('reload') });
  return { d, log, win };
}
const go = async (d) => {
  d.getElementById('session-restart-btn').click();
  d.getElementById('session-restart-confirm-btn').click();
  await new Promise((r) => setTimeout(r, 5));
};

test('Start over: stop saving, POST asking for a run id, drop the task queue, then reload', async () => {
  const { d, log, win } = overlay(() => Promise.resolve({ json: () => Promise.resolve({ success: true }) }));
  await go(d);
  assert.deepEqual(log, ['stop', ['post', '/g/1/reset', { runIds: true }], 'abandon', 'reload']);
  assert.equal(win.__beRestarting, true, 'the restarted banner stays off on this page');
});

test('Start over on a page missing either run-id hook: the reset asks for no run id, as before', async () => {
  const ok = () => Promise.resolve({ json: () => Promise.resolve({ success: true }) });
  {
    const { d, log } = overlay(ok, { runStamp: false });
    await go(d);
    assert.deepEqual(log, ['stop', ['post', '/g/1/reset', 'no body'], 'abandon', 'reload']);
  }
  {
    const { d, log } = overlay(ok, { abandon: false });
    await go(d);
    assert.deepEqual(log, ['stop', ['post', '/g/1/reset', 'no body'], 'reload']);
  }
});

test('Start over refused or offline: saving starts again, nothing abandoned, no reload', async () => {
  for (const answer of [
    () => Promise.resolve({ json: () => Promise.resolve({ success: false, error: 'Completed missions cannot be restarted.' }) }),
    () => Promise.reject(new Error('offline'))
  ]) {
    const { d, log, win } = overlay(answer);
    await go(d);
    assert.equal(log[0], 'stop');
    assert.equal(log.at(-1), 'start');
    assert.ok(!log.includes('abandon') && !log.includes('reload'));
    assert.equal(win.__beRestarting, false);
    assert.equal(d.getElementById('session-restart-confirm-btn').disabled, false);
  }
});

test('Start over forgets the techniques this game heard of, and only this game\'s; a refusal keeps them', async () => {
  for (const [success, left] of [[true, ['be-heard-techniques:8']], [false, ['be-heard-techniques:7', 'be-heard-techniques:8']]]) {
    const { d, win } = overlay(() => Promise.resolve({ json: () => Promise.resolve({ success }) }));
    const kept = new Set(['be-heard-techniques:7', 'be-heard-techniques:8']);
    win.breakEscapeConfig = { gameId: 7 };
    win.localStorage = { removeItem: (k) => kept.delete(k), getItem: () => null, setItem: () => {} };
    await go(d);
    assert.deepEqual([...kept], left);
  }
});

// ---- Task completions ----------------------------------------------------------------------

test('task completions name the run, first try and re-post alike', async (t) => {
  const h = makeHarness((id, n) => (n === 1 ? FIVE_XX : OK), { aims: [aimOf([task('manual', 'm1')])], delays: [] });
  t.after(h.stop);
  h.win.stateSync.runStamp = () => ({ runId: RUN });
  await h.m.completeTask('m1');
  await h.m.drainRetryQueue();
  assert.ok(h.reqs.length >= 2);
  assert.ok(h.reqs.every((r) => r.body && r.body.runId === RUN), 'every POST carries runId');
});

test('a 410 drops the retry queue, stops the clock and the leave-page prompt, says nothing, never re-posts', async (t) => {
  const h = makeHarness((id, n) => (id === 'm1' && n <= 4 ? FIVE_XX : http(410, { body: { success: false, error: 'restarted' } })),
    { aims: [aimOf([task('manual', 'm1'), task('manual', 'm2')])], delays: [] });
  t.after(h.stop);
  h.win.stateSync.runStamp = () => ({ runId: RUN });
  await h.m.completeTask('m1');
  assert.ok(h.m.retryQueue.has('m1'));
  assert.equal(h.m._unloadGuardOn, true, 'the queued save holds a leave-page prompt');
  const alerts = h.alerts.length;
  await h.m.drainRetryQueue();
  assert.equal(h.m.retryQueue.size, 0);
  assert.equal(h.m._unloadGuardOn, false);
  assert.equal(h.m._abandoned, true);
  assert.equal(h.alerts.length, alerts, 'no message for the refusal');
  assert.equal(h.m.taskIndex.m1.status, 'active');
  const posts = h.reqs.length;
  await h.m.completeTask('m2');      // the first try still goes (one POST), then is refused quietly
  await h.m.drainRetryQueue();
  h.m.enqueueRetry('m1', { transient: true });
  await h.m.drainRetryQueue();
  await tick(20);
  assert.equal(h.m.retryQueue.size, 0);
  assert.ok(h.reqs.length <= posts + 1, 'nothing is re-posted');
  assert.equal(h.alerts.length, alerts);
});

test('abandonForRestart (Start over) clears a pending queue and the prompt before the reload', async (t) => {
  const h = makeHarness(() => FIVE_XX, { aims: [aimOf([task('manual', 'm1')])], delays: [1000] });
  t.after(h.stop);
  await h.m.completeTask('m1');
  assert.equal(h.m._unloadGuardOn, true);
  h.m.abandonForRestart();
  assert.equal(h.m.retryQueue.size, 0);
  assert.equal(h.m._unloadGuardOn, false);
  assert.equal(h.m._retryTimer, null);
  const posts = h.reqs.length;
  h.win.fireWindowEvent('online');
  await h.m.drainRetryQueue();
  assert.equal(h.reqs.length, posts);
});

test('Start over clears this game\'s bag record (pins, NEW), and only this game\'s; a refusal keeps it', async () => {
  const { bagStorageKey } = await import(new URL('../../public/break_escape/js/ui/inventory-bag-model.js', import.meta.url));
  const both = [bagStorageKey(7), bagStorageKey(8)];
  for (const [success, left] of [[true, [both[1]]], [false, both]]) {
    const { d, win } = overlay(() => Promise.resolve({ json: () => Promise.resolve({ success }) }));
    const kept = new Set(both);
    win.breakEscapeConfig = { gameId: 7 };
    win.localStorage = { removeItem: (k) => kept.delete(k), getItem: () => null, setItem: () => {} };
    await go(d);
    assert.deepEqual([...kept], left);
  }
});
