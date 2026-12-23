// The save notice (code review R3 part B, second cheap win). When saves keep failing the player
// was told nothing, and a reload lost everything since the last good save. After a sustained run
// of failed syncs a small notice says progress is not saving and the page should stay open; it
// clears itself on the next save that lands.
//
// state-sync.js tells this module what happened through plain window events, so it takes no UI
// import and its node harness copy lists stay as they are:
//   break-escape:sync-failed  a _syncOnce that threw (HTTP error, network error, bad answer); detail { status }
//   break-escape:sync-ok      a _syncOnce whose fresh 2xx answer was applied
//   break-escape:flush-ok     a pagehide or hidden flush whose 2xx answer landed and was not stale
//
// What counts:
//   - A failure counts. One episode starts at the first failure after a save.
//   - Any save that lands ends the episode and hides the notice: a sync-ok or a flush-ok. A partial
//     save (answer.notSaved lists a section over a cap) still counts as a save: the server answered
//     and kept everything else, and the refused section is the server's job to report, not this one.
//   - A stale answer is neither: the server is reachable, but this request's newest sections were
//     not taken (an older page's flush or a set-back clock), and state-sync resends them. It neither
//     counts nor clears, so it can neither start an episode nor hide a real one.
//   - A save still waiting for an answer after SAVE_NOTICE_MIN_MS shows the notice too (sync-sent
//     starts a timer, sync-answered stops it). Only one sync runs at a time, so a hung one holds up
//     every later save. The request is left alone: nothing here cancels or resends it.
//   - A sync with nothing to send sends no request, fires nothing, and changes nothing here.
//
// What stays quiet (expected failures, nothing shows and the count is cleared):
//   - A 409: the only 409 sync_state sends is the format refusal, which format-guard.js owns (it
//     reloads once, then shows its own banner). The two notices never both show: while
//     #be-format-banner is in the page this one stays hidden too.
//   - A 410: this game was restarted and the page plays the old run (state-sync.js _onOtherRun). It
//     saves nothing more on purpose and has its own banner, which asks for a reload.
//   - A concluded game (breakEscapeConfig.missionConcludedAt, a conclusion handled this page, or the
//     ending committed as 'concluded'): the server holds the completion; later saves add nothing
//     the player needs.
//   - A stopped StateSync sends nothing, so nothing fires.
// What shows: network errors, 5xx, 401, a 422 (an expired CSRF token after signing out), a 403
// (signed out or the host no longer lets this account play: the two give the same answer, and a
// signed-out player is losing progress), and an answer that is not JSON (a sign-in page).
//
// Placement (css/hud.css #save-notice): bottom right, just above the dock's top edge, which this
// module measures. z-index 990 is under every HUD layer (the tray at 1000 and everything above it),
// so anything that overlaps it draws on top and it can never cover a button or a choice; under a
// minigame's backdrop (1500) it is hidden until the minigame closes. pointer-events none, never
// focusable, no pause, no scene change.

// A burst never shows: syncConfirmed runs six attempts in about 8 s (250 ms doubling waits) and
// requestSoon can add more, so the count alone is not enough. Both must hold:
//   SAVE_NOTICE_MIN_FAILURES  at least three failures in a row, so two failures (a blip that the
//                             next tick then saves) never show;
//   SAVE_NOTICE_MIN_MS        45 s since the first failure of the run: past any retry burst (8 s),
//                             and past the next 30 s periodic sync, so a save that recovers on its
//                             next ordinary tick never shows. An idle player whose saves stop sees it
//                             on the third tick, about 60 s after the first failure.
export const SAVE_NOTICE_MIN_FAILURES = 3;
export const SAVE_NOTICE_MIN_MS = 45000;
export const SAVE_NOTICE_TEXT = "Your progress isn't saving right now. Please don't close or reload this page yet.";
export const SAVE_NOTICE_EVENTS = Object.freeze({
  failed: 'break-escape:sync-failed',
  ok: 'break-escape:sync-ok',
  flushOk: 'break-escape:flush-ok',
  sent: 'break-escape:sync-sent',
  answered: 'break-escape:sync-answered'
});
// The dock's pieces (ui/hud-lanes.js DOCK): the notice sits this far above the highest of them
const DOCK = ['#inventory-container', '#player-hud-buttons', '#combat-buttons', '#health-ui-container'];
const DOCK_GAP = 8;
const FALLBACK_BOTTOM = 96;

/** The HTTP status in an event's detail, or null. Never throws, whatever the detail is. */
export function statusOf(detail) {
  try {
    const s = detail?.status;
    return Number.isInteger(s) ? s : null;
  } catch (e) {
    return null;
  }
}

/** A failure that must show nothing: the format refusal and an old run's page (format-guard.js owns both). */
export function isQuietStatus(status) {
  return status === 409 || status === 410;
}

/** Whether the page is in a state where failed saves are expected and nothing shows. Never throws. */
export function quietNow(win) {
  try {
    if (win?.breakEscapeConfig?.missionConcludedAt) return true;
    if (win?.objectivesManager?._conclusionHandled) return true;
    if (win?.gameState?.globalVariables?.__ending_committed === 'concluded') return true;
    const doc = win?.document;
    if (doc && typeof doc.getElementById === 'function' && doc.getElementById('be-format-banner')) return true;
  } catch (e) {
    return false;
  }
  return false;
}

/**
 * The counting, without the page. onShow runs once per episode, onHide once when it ends.
 * @param {{now?: function():number, isQuiet?: function():boolean, onShow?: function(), onHide?: function()}} deps
 */
export function createSaveNoticeTracker({ now = () => Date.now(), isQuiet = () => false, onShow = () => {}, onHide = () => {} } = {}) {
  let failures = 0;
  let firstAt = null;
  let shown = false;
  const call = (fn) => { try { fn(); } catch (e) { /* the notice is best effort; it never breaks a sync */ } };
  const reset = () => {
    failures = 0;
    firstAt = null;
    if (shown) {
      shown = false;
      call(onHide);
    }
  };
  const quiet = () => { try { return !!isQuiet(); } catch (e) { return false; } };
  return {
    failed(detail) {
      if (quiet() || isQuietStatus(statusOf(detail))) { reset(); return; }
      let t;
      try { t = Number(now()); } catch (e) { t = NaN; }
      if (!Number.isFinite(t)) t = firstAt ?? 0;
      if (failures === 0) firstAt = t;
      failures += 1;
      if (!shown && failures >= SAVE_NOTICE_MIN_FAILURES && t - firstAt >= SAVE_NOTICE_MIN_MS) {
        shown = true;
        call(onShow);
      }
    },
    hung() {
      if (shown || quiet()) return;
      shown = true;
      call(onShow);
    },
    saved() { reset(); },
    get state() { return { failures, firstAt, shown }; }
  };
}

/** The bottom offset (px) that puts the notice DOCK_GAP above the dock's highest piece. */
export function bottomAboveDock(doc, vh) {
  let dockTop = vh;
  try {
    for (const sel of DOCK) {
      const el = doc.querySelector(sel);
      if (!el || typeof el.getBoundingClientRect !== 'function') continue;
      const r = el.getBoundingClientRect();
      if (!r || !(r.width > 0 || r.height > 0)) continue;
      if (r.top > vh / 2) dockTop = Math.min(dockTop, r.top);
    }
  } catch (e) {
    return FALLBACK_BOTTOM;
  }
  if (!Number.isFinite(dockTop) || dockTop >= vh) return FALLBACK_BOTTOM;
  return Math.max(0, Math.round(vh - dockTop + DOCK_GAP));
}

/**
 * Put the notice in the page and listen for the sync events. Once per page. `now` is for tests.
 * The element is an empty role="status" region from the start, so the one text change per
 * episode is announced (politely) by screen readers; later failures never touch its text.
 */
export function installSaveNotice(win = (typeof window !== 'undefined' ? window : null),
  doc = (typeof document !== 'undefined' ? document : null), { now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (id) => clearTimeout(id) } = {}) {
  if (!win || !doc || typeof win.addEventListener !== 'function') return null;
  if (win.__saveNotice) return win.__saveNotice;
  let el = null;
  try {
    el = doc.createElement('div');
    el.id = 'save-notice';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    (doc.body || doc.documentElement)?.appendChild(el);
  } catch (e) {
    el = null;
  }
  const place = () => {
    if (!el) return;
    try {
      const vh = Number(win.innerHeight) || 0;
      el.style.bottom = `${vh > 0 ? bottomAboveDock(doc, vh) : FALLBACK_BOTTOM}px`;
    } catch (e) { /* keep the CSS spot */ }
  };
  const tracker = createSaveNoticeTracker({
    now,
    isQuiet: () => quietNow(win),
    onShow: () => {
      if (!el) return;
      place();
      el.classList.add('save-notice--on');
      el.textContent = SAVE_NOTICE_TEXT;
    },
    onHide: () => {
      if (!el) return;
      el.classList.remove('save-notice--on');
      el.textContent = '';
    }
  });
  const onFailed = (e) => tracker.failed(e?.detail);
  const onSaved = () => tracker.saved();
  let hangTimer = null;
  const onAnswered = () => { clearTimer(hangTimer); hangTimer = null; };
  const onSent = () => { onAnswered(); hangTimer = setTimer(() => tracker.hung(), SAVE_NOTICE_MIN_MS); };
  const onResize = () => { if (tracker.state.shown) place(); };
  win.addEventListener(SAVE_NOTICE_EVENTS.failed, onFailed);
  win.addEventListener(SAVE_NOTICE_EVENTS.ok, onSaved);
  win.addEventListener(SAVE_NOTICE_EVENTS.flushOk, onSaved);
  win.addEventListener(SAVE_NOTICE_EVENTS.sent, onSent);
  win.addEventListener(SAVE_NOTICE_EVENTS.answered, onAnswered);
  win.addEventListener('resize', onResize);
  const api = {
    tracker,
    el,
    uninstall() {
      win.removeEventListener(SAVE_NOTICE_EVENTS.failed, onFailed);
      win.removeEventListener(SAVE_NOTICE_EVENTS.ok, onSaved);
      win.removeEventListener(SAVE_NOTICE_EVENTS.flushOk, onSaved);
      win.removeEventListener(SAVE_NOTICE_EVENTS.sent, onSent);
      win.removeEventListener(SAVE_NOTICE_EVENTS.answered, onAnswered);
      onAnswered();
      win.removeEventListener('resize', onResize);
      try { el?.remove?.(); } catch (e) { /* already gone */ }
      if (win.__saveNotice === api) win.__saveNotice = null;
    }
  };
  win.__saveNotice = api;
  return api;
}
