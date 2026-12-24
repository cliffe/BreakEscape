// The save notice (systems/save-notice.js; code review R3 part B). After a sustained run of failed
// saves a small notice asks the player to keep the page open; the next save that lands clears it.
// A blip or a retry burst shows nothing, nor does a format refusal (format-guard.js owns it) or a
// concluded game. The last tests run the real StateSync (_syncOnce and flush) against a fake server,
// so the live path that fires the events is proven, not only the counter.
//
// Run with: node test/js/save-notice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

console.log = () => {};
console.info = () => {};
console.warn = () => {};
console.error = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// The page globals config.js reads at import time
const listeners = new Map();
const fakeWindow = () => ({
  gameState: { globalVariables: {} },
  breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' },
  innerHeight: 390,
  innerWidth: 844,
  addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
  removeEventListener(type, fn) { listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn)); },
  dispatchEvent(ev) { for (const fn of [...(listeners.get(ev.type) || [])]) fn(ev); return true; }
});
globalThis.window = fakeWindow();

// A minimal DOM: the notice element and the dock pieces it measures
function fakeDoc({ dockTop = 300, banner = false } = {}) {
  const made = [];
  const el = () => {
    const attrs = {};
    const classes = new Set();
    const e = {
      id: '', style: {}, textContent: '', attrs, focusCalls: 0,
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
      focus() { e.focusCalls += 1; },
      remove() { e.removed = true; }
    };
    made.push(e);
    return e;
  };
  const dock = { getBoundingClientRect: () => ({ top: dockTop, bottom: 390, width: 844, height: 390 - dockTop }) };
  return {
    made,
    body: { appendChild(child) { this.child = child; } },
    createElement: () => el(),
    querySelector: (sel) => (sel === '#inventory-container' ? dock : null),
    getElementById: (id) => (id === 'be-format-banner' && banner ? {} : null),
    addEventListener() {},
    removeEventListener() {}
  };
}
globalThis.document = fakeDoc();

const notice = await import(pathToFileURL(join(js, 'systems/save-notice.js')).href);
const { createSaveNoticeTracker, installSaveNotice, SAVE_NOTICE_MIN_FAILURES, SAVE_NOTICE_MIN_MS,
  SAVE_NOTICE_TEXT, SAVE_NOTICE_EVENTS, quietNow } = notice;

function tracker(extra = {}) {
  let t = 1_000_000;
  const shows = [];
  const hides = [];
  const tr = createSaveNoticeTracker({ now: () => t, onShow: () => shows.push(t), onHide: () => hides.push(t), ...extra });
  return { tr, shows, hides, advance: (ms) => { t += ms; } };
}

test('the thresholds are a count and a time, and the burst of syncConfirmed is inside the time', () => {
  assert.equal(SAVE_NOTICE_MIN_FAILURES, 3);
  assert.equal(SAVE_NOTICE_MIN_MS, 45000);
  // syncConfirmed's six attempts wait 250, 500, 1000, 2000 and 4000 ms between them
  const burst = [0, 1, 2, 3, 4].reduce((a, i) => a + Math.min(250 * 2 ** i, 4000), 0);
  assert.ok(burst < SAVE_NOTICE_MIN_MS / 4, 'a whole retry burst is far shorter than the time');
  assert.ok(SAVE_NOTICE_MIN_MS > 30000, 'longer than one periodic sync interval');
});

test('one failure shows nothing', () => {
  const { tr, shows } = tracker();
  tr.failed({ status: 500 });
  assert.equal(shows.length, 0);
});

test('a burst of quick failures shows nothing, however many', () => {
  const { tr, shows, advance } = tracker();
  for (let i = 0; i < 12; i++) { tr.failed({ status: null }); advance(700); }
  assert.equal(shows.length, 0, '12 failures in about 8 s');
  assert.equal(tr.state.failures, 12);
});

test('two failures a long way apart show nothing (the count must hold too)', () => {
  const { tr, shows, advance } = tracker();
  tr.failed({ status: 502 });
  advance(120000);
  tr.failed({ status: 502 });
  assert.equal(shows.length, 0);
});

test('sustained failure shows once, on the failure that meets both thresholds', () => {
  const { tr, shows, advance } = tracker();
  tr.failed({ status: 503 });          // t0
  advance(30000); tr.failed({});        // t30: 2 failures
  assert.equal(shows.length, 0);
  advance(30000); tr.failed(null);      // t60: 3 failures, 60 s
  assert.equal(shows.length, 1);
  for (let i = 0; i < 5; i++) { advance(30000); tr.failed({ status: 500 }); }
  assert.equal(shows.length, 1, 'not again on every later failure');
});

test('a burst then the next ticks: shown once the time has passed, not during the burst', () => {
  const { tr, shows, advance } = tracker();
  for (let i = 0; i < 6; i++) { tr.failed({}); advance(1300); }
  assert.equal(shows.length, 0);
  advance(20000); tr.failed({});         // about 28 s after the first
  assert.equal(shows.length, 0);
  advance(30000); tr.failed({});         // about 58 s
  assert.equal(shows.length, 1);
});

test('a success clears it, and a later episode shows again (and starts its own count)', () => {
  const { tr, shows, hides, advance } = tracker();
  for (let i = 0; i < 3; i++) { tr.failed({}); advance(30000); }
  assert.equal(shows.length, 1);
  tr.saved();
  assert.equal(hides.length, 1);
  assert.deepEqual(tr.state, { failures: 0, firstAt: null, shown: false });
  tr.saved();
  assert.equal(hides.length, 1, 'a save with nothing shown hides nothing');
  // A new episode: one failure right after does not show, the old run's time does not carry over
  tr.failed({});
  assert.equal(shows.length, 1);
  for (let i = 0; i < 2; i++) { advance(30000); tr.failed({}); }
  assert.equal(shows.length, 2);
});

test('a save in the middle of a run resets the count: failures either side never add up', () => {
  const { tr, shows, advance } = tracker();
  tr.failed({}); advance(30000); tr.failed({});
  tr.saved();
  advance(30000); tr.failed({});
  assert.equal(shows.length, 0);
});

test('a format refusal (409) shows nothing, and ends a shown episode', () => {
  const { tr, shows, hides, advance } = tracker();
  for (let i = 0; i < 6; i++) { tr.failed({ status: 409 }); advance(30000); }
  assert.equal(shows.length, 0);
  for (let i = 0; i < 3; i++) { tr.failed({ status: 500 }); advance(30000); }
  assert.equal(shows.length, 1);
  tr.failed({ status: 409 });
  assert.equal(hides.length, 1, 'the format guard takes over; the two never both show');
});

test('a concluded game shows nothing (every concluded signal)', () => {
  const cases = [
    { breakEscapeConfig: { missionConcludedAt: '2026-12-22T10:00:00Z' } },
    { objectivesManager: { _conclusionHandled: true } },
    { gameState: { globalVariables: { __ending_committed: 'concluded' } } },
    { document: { getElementById: (id) => (id === 'be-format-banner' ? {} : null) } }
  ];
  for (const win of cases) {
    assert.equal(quietNow(win), true, JSON.stringify(Object.keys(win)));
    const { tr, shows, advance } = tracker({ isQuiet: () => quietNow(win) });
    for (let i = 0; i < 6; i++) { tr.failed({ status: 500 }); advance(30000); }
    assert.equal(shows.length, 0);
  }
  // An ending committed but not concluded still shows: the conclusion has not been saved
  assert.equal(quietNow({ gameState: { globalVariables: { __ending_committed: 'ending' } } }), false);
  assert.equal(quietNow({}), false);
  assert.equal(quietNow(null), false);
});

test('signed out (401, 403, a 422 CSRF refusal) and a sign-in page answer still show', () => {
  for (const status of [401, 403, 422, null]) {
    const { tr, shows, advance } = tracker();
    for (let i = 0; i < 3; i++) { tr.failed({ status }); advance(30000); }
    assert.equal(shows.length, 1, String(status));
  }
});

test('hostile or odd error details and callbacks do not throw', () => {
  const hostile = [
    undefined, null, 0, '', 'boom', Symbol('x'), [], () => {},
    { status: '500' }, { status: NaN }, { status: Infinity }, { status: 1.5 }, { status: {} },
    { get status() { throw new Error('getter'); } },
    new Proxy({}, { get() { throw new Error('proxy'); } }),
    Object.create(null)
  ];
  const { tr, advance } = tracker({ onShow: () => { throw new Error('show'); }, onHide: () => { throw new Error('hide'); } });
  for (const d of hostile) { assert.doesNotThrow(() => tr.failed(d)); advance(10000); }
  assert.doesNotThrow(() => tr.saved());
  const bad = createSaveNoticeTracker({ now: () => { throw new Error('clock'); }, isQuiet: () => { throw new Error('quiet'); } });
  assert.doesNotThrow(() => { for (let i = 0; i < 5; i++) bad.failed({}); bad.saved(); });
  assert.doesNotThrow(() => quietNow(new Proxy({}, { get() { throw new Error('proxy'); } })));
  const nanClock = createSaveNoticeTracker({ now: () => NaN });
  assert.doesNotThrow(() => { for (let i = 0; i < 5; i++) nanClock.failed({}); });
});

test('the event names match the ones state-sync.js fires', () => {
  const src = readFileSync(join(js, 'state-sync.js'), 'utf8');
  assert.match(src, new RegExp(`SYNC_FAILED_EVENT = '${SAVE_NOTICE_EVENTS.failed}'`));
  assert.match(src, new RegExp(`SYNC_OK_EVENT = '${SAVE_NOTICE_EVENTS.ok}'`));
  assert.match(src, new RegExp(`FLUSH_OK_EVENT = '${SAVE_NOTICE_EVENTS.flushOk}'`));
  assert.match(src, new RegExp(`SYNC_SENT_EVENT = '${SAVE_NOTICE_EVENTS.sent}'`));
  assert.match(src, new RegExp(`SYNC_ANSWERED_EVENT = '${SAVE_NOTICE_EVENTS.answered}'`));
  // state-sync.js stays free of UI imports (its node harnesses copy it by a file list)
  const imports = src.match(/^import .*$/gm) || [];
  assert.deepEqual(imports.map((l) => l.match(/from '(.*)'/)[1]).sort(), ['./api-client.js', './config.js']);
});

test('the element: a polite status region, text set once per episode, never focused, placed above the dock', () => {
  listeners.clear();
  globalThis.window = fakeWindow();
  const doc = fakeDoc({ dockTop: 300 });
  let t = 5_000_000;
  const api = installSaveNotice(window, doc, { now: () => t });
  const el = api.el;
  assert.equal(el.id, 'save-notice');
  assert.equal(el.getAttribute('role'), 'status');
  assert.equal(el.getAttribute('aria-live'), 'polite');
  assert.equal(el.getAttribute('tabindex'), null, 'never focusable');
  assert.equal(el.textContent, '', 'empty until an episode');
  assert.equal(installSaveNotice(window, doc), api, 'once per page');
  const fail = () => window.dispatchEvent(new CustomEvent(SAVE_NOTICE_EVENTS.failed, { detail: { status: 500 } }));
  fail(); t += 30000; fail(); t += 30000;
  assert.equal(el.textContent, '');
  // Count the text writes from here on: one per episode, not one per failure
  let writes = 0;
  let text = el.textContent;
  Object.defineProperty(el, 'textContent', { get: () => text, set: (v) => { writes += 1; text = v; }, configurable: true });
  fail();
  assert.equal(el.textContent, SAVE_NOTICE_TEXT);
  assert.equal(el.classList.contains('save-notice--on'), true);
  assert.equal(el.style.bottom, '98px', '8 px above the dock top (390 - 300 + 8)');
  for (let i = 0; i < 4; i++) { t += 30000; fail(); }
  assert.equal(writes, 1, 'announced once');
  assert.equal(el.focusCalls, 0);
  window.dispatchEvent(new CustomEvent(SAVE_NOTICE_EVENTS.flushOk, { detail: { status: null } }));
  assert.equal(el.textContent, '');
  assert.equal(el.classList.contains('save-notice--on'), false);
  api.uninstall();
});

test('the copy is UK English, short and plain', () => {
  const sentences = SAVE_NOTICE_TEXT.split(/(?<=\.)\s+/);
  assert.ok(sentences.length <= 2);
  assert.ok(SAVE_NOTICE_TEXT.length <= 90);
  assert.doesNotMatch(SAVE_NOTICE_TEXT, /—/);
});

test('the CSS: pixel-art frame, 16px pixel font, no radius, takes no taps, under every HUD layer', () => {
  const css = readFileSync(join(js, '../css/hud.css'), 'utf8');
  const block = (sel) => css.match(new RegExp(`${sel.replace(/[.#-]/g, (c) => `\\${c}`)} \\{([^}]*)\\}`))[1];
  const base = block('#save-notice');
  const on = block('#save-notice.save-notice--on');
  assert.match(base, /pointer-events: none/);
  assert.match(base, /font-family: 'GNF'/);
  assert.match(base, /font-size: 16px/);
  assert.match(base, /border-radius: 0/);
  assert.match(on, /border: 2px solid/);
  const z = Number(base.match(/z-index: (\d+)/)[1]);
  assert.ok(z < 1000, 'below the tray (1000) and every HUD layer above it');
  assert.doesNotMatch(on + base, /\d+\.\d+px/, 'whole-pixel sizes');
});

// ---- The live path: the real StateSync against a fake server ----

const dir = mkdtempSync(join(tmpdir(), 'save-notice-'));
const toMjs = (s) => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

function boot() {
  listeners.clear();
  globalThis.window = fakeWindow();
  const doc = fakeDoc({ dockTop: 300 });
  globalThis.document = doc;
  const srv = { mode: 'ok', puts: 0 };
  const answer = (status, body) => ({ ok: status >= 200 && status < 300, status, statusText: '', headers: { get: () => 'application/json' }, json: async () => body });
  globalThis.fetch = async (url, init = {}) => {
    if (!String(url).includes('sync_state')) return answer(200, {});
    srv.puts += 1;
    if (srv.mode === 'hang') return new Promise((resolve, reject) => { srv.reply = () => resolve(answer(200, { success: true })); srv.drop = () => reject(new TypeError('Failed to fetch')); });
    if (srv.mode === 'offline') throw new TypeError('Failed to fetch');
    if (srv.mode === '500') return answer(500, {});
    if (srv.mode === '409') return answer(409, { error: 'format', message: 'newer', current: 9 });
    if (srv.mode === '410') return answer(410, { success: false, error: 'restarted' });
    if (srv.mode === 'stale') return answer(200, { success: true, stale: true });
    if (srv.mode === 'partial') return answer(200, { success: true, notSaved: ['mailState'] });
    return answer(200, { success: true });
  };
  let t = 9_000_000;
  // One pending timer at most; fire() is 45 s passing with no answer
  const timer = { fn: null, ms: null, fire() { const fn = timer.fn; timer.fn = null; fn?.(); } };
  const api = installSaveNotice(window, doc, { now: () => t,
    setTimer: (fn, ms) => { timer.fn = fn; timer.ms = ms; return 1; }, clearTimer: () => { timer.fn = null; } });
  const s = new StateSync();
  s.seedFromBootstrap({ savedGlobalVariables: { n: 0 } });
  window.gameState.globalVariables = { n: 0 };
  let n = 0;
  // Each tick changes a global, so every run has a delta to send
  const tick = async (ms = 30000) => { t += ms; window.gameState.globalVariables.n = ++n; await s.sync(); };
  return { srv, s, api, el: api.el, tick, timer };
}

test('live: offline saves through _syncOnce show the notice, the next good sync clears it', async () => {
  const { srv, el, tick, api } = boot();
  srv.mode = 'offline';
  await tick(); await tick();
  assert.equal(el.textContent, '', 'two failed syncs: nothing');
  await tick();
  assert.equal(el.textContent, SAVE_NOTICE_TEXT, 'the third, 60 s in');
  assert.equal(srv.puts, 3);
  srv.mode = 'ok';
  await tick();
  assert.equal(el.textContent, '', 'cleared by the sync that landed');
  api.uninstall();
});

test('live: a syncConfirmed retry burst of 500s shows nothing', async () => {
  const { srv, s, el, api } = boot();
  srv.mode = '500';
  window.gameState.globalVariables.n = 1;
  // The real back-off waits; six attempts take about 8 s of real time, so use 3 attempts here
  const ok = await s.syncConfirmed({ attempts: 3 });
  assert.equal(ok, false);
  assert.equal(srv.puts, 3);
  assert.equal(api.tracker.state.failures, 3);
  assert.equal(el.textContent, '', 'three failures within a second: no notice');
  api.uninstall();
});

test('live: a format refusal (409) through _syncOnce shows nothing', async () => {
  const { srv, el, tick, api } = boot();
  srv.mode = '409';
  for (let i = 0; i < 5; i++) await tick();
  assert.equal(srv.puts, 5);
  assert.equal(el.textContent, '');
  api.uninstall();
});

test('live: a restarted game (410) is refused once, and shows nothing', async () => {
  const { srv, el, tick, api } = boot();
  srv.mode = '410';
  for (let i = 0; i < 5; i++) await tick();
  assert.equal(srv.puts, 1, 'the old page never sends again');
  assert.equal(el.textContent, '');
  api.uninstall();
});

test('live: a notice already up goes when the answer is that the game was restarted', async () => {
  for (const route of ['sync', 'flush']) {
    const { srv, s, el, tick, api } = boot();
    srv.mode = 'offline';
    await tick(); await tick(); await tick();
    assert.equal(el.textContent, SAVE_NOTICE_TEXT, `${route}: up while saves fail`);
    srv.mode = '410';
    if (route === 'sync') await tick();
    else {
      window.gameState.globalVariables.n = 99;
      s.flush();
      await new Promise(r => setTimeout(r, 20));
    }
    assert.equal(srv.puts, 4, `${route}: the refused save was sent`);
    assert.equal(el.textContent, '', `${route}: "don't reload" never sits beside the banner that asks for a reload`);
    api.uninstall();
  }
});

test('live: a concluded game shows nothing', async () => {
  const { srv, el, tick, api } = boot();
  window.breakEscapeConfig.missionConcludedAt = '2026-12-22T10:00:00Z';
  srv.mode = 'offline';
  for (let i = 0; i < 5; i++) await tick();
  assert.equal(el.textContent, '');
  api.uninstall();
});

test('live: a stale answer neither counts nor clears; a partial save (notSaved) clears', async () => {
  const { srv, el, tick, api } = boot();
  srv.mode = 'offline';
  for (let i = 0; i < 3; i++) await tick();
  assert.equal(el.textContent, SAVE_NOTICE_TEXT);
  srv.mode = 'stale';
  await tick();
  assert.equal(el.textContent, SAVE_NOTICE_TEXT, 'stale: still showing');
  assert.equal(api.tracker.state.failures, 3, 'stale: not counted');
  srv.mode = 'partial';
  await tick();
  assert.equal(el.textContent, '', 'a partial save is a save');
  api.uninstall();
});

test('live: a hidden-page flush whose answer lands clears the notice', async () => {
  const { srv, s, el, tick, api } = boot();
  srv.mode = 'offline';
  for (let i = 0; i < 3; i++) await tick();
  assert.equal(el.textContent, SAVE_NOTICE_TEXT);
  srv.mode = 'ok';
  window.gameState.globalVariables.n = 99;
  s.flush({ reason: 'hidden' });
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  assert.equal(el.textContent, '', 'the flush landed');
  api.uninstall();
});

test('live: a flush that fails does not clear it', async () => {
  const { srv, s, el, tick, api } = boot();
  srv.mode = 'offline';
  for (let i = 0; i < 3; i++) await tick();
  window.gameState.globalVariables.n = 77;
  s.flush({ reason: 'pagehide' });
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  assert.equal(el.textContent, SAVE_NOTICE_TEXT);
  api.uninstall();
});

test('live: a save that hangs shows the notice after 45 s, sends nothing more, and clears when it lands', async () => {
  const { srv, el, tick, api, timer } = boot();
  srv.mode = 'hang';
  const run = tick();
  assert.equal(timer.ms, SAVE_NOTICE_MIN_MS);
  assert.equal(el.textContent, '', 'nothing while the wait is short');
  timer.fire();
  assert.equal(el.textContent, SAVE_NOTICE_TEXT);
  assert.equal(srv.puts, 1, 'not resent');
  srv.reply();
  await run;
  assert.equal(el.textContent, '', 'the slow save landed');
  assert.equal(timer.fn, null);
  api.uninstall();
});

test('live: a hung save that then fails keeps the notice until a save lands', async () => {
  const { srv, el, tick, api, timer } = boot();
  srv.mode = 'hang';
  const run = tick();
  timer.fire();
  srv.drop();
  await run;
  assert.equal(el.textContent, SAVE_NOTICE_TEXT, 'still not saved');
  srv.mode = 'ok';
  await tick();
  assert.equal(el.textContent, '');
  api.uninstall();
});

test('live: every answer stops the wait timer, and a concluded game stays quiet on a hang', async () => {
  const { srv, el, tick, api, timer } = boot();
  for (const mode of ['ok', 'stale', '500', 'offline', '409']) {
    srv.mode = mode;
    await tick(0);
    assert.equal(timer.fn, null, mode);
  }
  window.breakEscapeConfig.missionConcludedAt = '2026-12-22T10:00:00Z';
  srv.mode = 'hang';
  const run = tick(0);
  timer.fire();
  assert.equal(el.textContent, '');
  srv.reply();
  await run;
  api.uninstall();
});
