// Shared harness for the objective-retry tests (slices 2, 3 and 4 of OBJECTIVE_RETRY_PLAN).
//
// Loads the real objectives-manager.js through a data: URL (see aim-shim.mjs) and stubs only the
// network and the browser: `fetch` (the answers a test scripts), a recording event dispatcher, a
// `document` with a settable visibilityState and a captured `visibilitychange` listener, and a
// `window` with a captured `online` listener. The two server-call methods are NOT stubbed, so a
// test counts real POSTs.
//
// answer(taskId, callNo, req) returns one of:
//   a plain object                     HTTP 200 with that JSON body
//   { __throw: true }                  fetch rejects (network down)
//   { __status5xx: true }              HTTP 503, empty object body
//   { __http: { status, redirected, headers, body, jsonThrows } }   anything else
//     headers is a plain object; the harness gives it a case-insensitive `get`.
//   a Promise of any of the above      (the test controls when the answer arrives)
//
// Timer tests use real timers: delays are set to a few tens of milliseconds, and every test ends
// with h.stop() (or t.after(h.stop)). All manager timers are unref'd, so a forgotten stop cannot
// keep node alive.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = globalThis.window || { gameState: { globalVariables: {} } };
globalThis.document = globalThis.document || { querySelector: () => null };

let ManagerClass = null;
export async function loadManagerClass() {
  if (!ManagerClass) {
    const src = readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8');
    ({ ObjectivesManager: ManagerClass } = await import(dataUrl(shimAim(src))));
  }
  return ManagerClass;
}
export const ObjectivesManager = await loadManagerClass();

export const OK = { success: true };
export const REFUSE = { success: false, error: 'Not yet', reason: 'evidence', retryable: true };
export const PLAIN_REFUSAL = { success: false, error: 'Task is server-completed only' };
export const THROW = { __throw: true };
export const FIVE_XX = { __status5xx: true };
export const http = (status, extra = {}) => ({ __http: { status, ...extra } });

export const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
export async function waitFor(fn, { timeout = 3000, step = 5 } = {}) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await fn()) return true;
    await tick(step);
  }
  return !!(await fn());
}

// --- fixtures ---

export function task(type, taskId, extra = {}) {
  return { taskId, title: taskId, type, status: 'active', ...extra };
}

/** One task of each type the retry queue must now carry. */
export function allTypeTasks() {
  return [
    task('unlock_room', 'unlock_room_t', { targetRoom: 'office1' }),
    task('unlock_object', 'unlock_object_t', { targetObject: 'safe' }),
    task('npc_conversation', 'conversation_t', { targetNPC: 'alice' }),
    task('custom', 'custom_t'),
    task('manual', 'manual_t'),
    task('collect_items', 'collect_t', { targetItems: ['notes4'], targetCount: 1, currentCount: 1 }),
    task('enter_room', 'enter_room_t', { targetRoom: 'office1' }),
  ];
}

/** Plain tasks a..e (all custom, active). */
export function plainTasks(...ids) {
  return ids.map((id) => task('custom', id));
}

/** A missionConclusion aim with one required custom task and one optional task. */
export function concludingAim() {
  return {
    aimId: 'ending', title: 'Ending', status: 'active', order: 1, missionConclusion: true,
    tasks: [
      task('custom', 'conclude_t'),
      task('custom', 'extra_t', { optional: true }),
    ],
  };
}

export const aimOf = (tasks, extra = {}) => ({
  aimId: 'a', title: 'A', status: 'active', order: 0, ...extra, tasks,
});

/** unlock_room whose onComplete unlocks a locked enter_room (slice 4 uses it). */
export function roomChain() {
  return [
    task('unlock_room', 'unlock_office', { targetRoom: 'office1', onComplete: { unlockTask: 'enter_office' } }),
    task('enter_room', 'enter_office', { targetRoom: 'office1', status: 'locked' }),
  ];
}

// --- the harness ---

/**
 * @param {Function} answer see the header
 * @param {Object} [o]
 * @param {Array} [o.aims] aim list for initialize (default: one aim of plain tasks)
 * @param {Array} [o.tasks] task list (wrapped in one aim) when `aims` is not given
 * @param {number[]} [o.delays] _retryDelaysMs (default [20, 40])
 * @param {Object} [o.set] fields to assign on the manager straight after construction
 * @param {Object} [o.navigator] window.navigator stub
 */
export function makeHarness(answer, o = {}) {
  const posts = [];            // task ids, one entry per POST
  const reqs = [];             // { taskId, headers, body } per POST
  const alerts = [];
  const events = [];           // { name, data }
  const onlineListeners = [];
  const winListeners = {};
  const visibilityListeners = [];
  const handlers = [];
  const doc = {
    visibilityState: 'visible',
    meta: { content: 'tok-0' },
    querySelector: (sel) => (sel === 'meta[name="csrf-token"]' ? doc.meta : null),
    addEventListener: (type, fn) => { if (type === 'visibilitychange') visibilityListeners.push(fn); },
  };
  const win = {
    gameState: { globalVariables: o.globals || {}, unlockedRooms: [], unlockedObjects: [] },
    gameScenario: o.scenario || null,
    breakEscapeConfig: { gameId: 1 },
    gameAlert: (...a) => { alerts.push(a); },
    npcManager: { npcs: new Map(), triggeredEvents: new Map() },
    stateSync: { sync: async () => true },
    inventory: { items: [] },
    addEventListener: (type, fn) => {
      if (type === 'online') onlineListeners.push(fn);
      else (winListeners[type] ||= []).push(fn);
    },
    removeEventListener: (type, fn) => {
      if (type === 'online') { const i = onlineListeners.indexOf(fn); if (i >= 0) onlineListeners.splice(i, 1); }
      else if (winListeners[type]) winListeners[type] = winListeners[type].filter((x) => x !== fn);
    },
    // Fire the listeners kept for a window event type (not 'online', which has its own list)
    fireWindowEvent: (type, ev = {}) => { for (const fn of winListeners[type] || []) fn(ev); },
  };
  if (o.navigator) win.navigator = o.navigator;
  globalThis.window = win;
  globalThis.document = doc;

  const patternMatches = (pattern, name) =>
    pattern === name || (pattern.endsWith(':*') && name.startsWith(pattern.slice(0, -1)));
  const dispatcher = {
    on(name, fn) { handlers.push({ name, fn }); },
    emit(name, data) {
      events.push({ name, data });
      for (const h of handlers) {
        if (patternMatches(h.name, name)) {
          try { h.fn(data); } catch (e) { console.error('listener error', name, e); }
        }
      }
    },
  };
  win.eventDispatcher = dispatcher;

  const calls = new Map();
  globalThis.fetch = async (url, init = {}) => {
    const taskId = String(url).split('/').pop();
    posts.push(taskId);
    reqs.push({ taskId, headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null,
      hasSignal: !!init.signal });
    const callNo = (calls.get(taskId) || 0) + 1;
    calls.set(taskId, callNo);
    const r = await answer(taskId, callNo, reqs[reqs.length - 1]);
    if (r && r.__throw) throw new Error('network down');
    if (r && r.__status5xx) return { status: 503, ok: false, json: async () => ({}) };
    if (r && r.__http) {
      const h = r.__http;
      const headers = h.headers || {};
      return {
        status: h.status,
        ok: h.status >= 200 && h.status < 300,
        redirected: !!h.redirected,
        headers: { get: (k) => headers[Object.keys(headers).find((x) => x.toLowerCase() === String(k).toLowerCase())] ?? null },
        json: async () => {
          h.jsonCalled = (h.jsonCalled || 0) + 1;
          if (h.jsonThrows) throw new SyntaxError('Unexpected token R');
          return h.body;
        },
      };
    }
    return { status: 200, ok: true, json: async () => r };
  };

  const m = new ObjectivesManager(dispatcher);
  m._retryDelaysMs = o.delays || [20, 40];
  m._retryRandom = () => 0;   // no jitter: timing cases keep exact figures (a test may override)
  Object.assign(m, o.set || {});
  m.initialize(o.aims || [aimOf(o.tasks || plainTasks('a', 'b', 'c'))]);

  const count = (id) => posts.filter((p) => p === id).length;
  return {
    m, posts, reqs, alerts, events, doc, win, dispatcher, count,
    emit: (name, data) => dispatcher.emit(name, data),
    eventCount: (name) => events.filter((e) => e.name === name).length,
    fireOnline: () => Promise.all(onlineListeners.map((fn) => fn())),
    windowListeners: (type) => (winListeners[type] || []).length,
    fireVisibility: () => visibilityListeners.forEach((fn) => fn()),
    setVisibility: (v) => { doc.visibilityState = v; },
    alertTitles: () => alerts.map((a) => a[2]),
    stop: () => m.stopRetryTimer(),
  };
}
