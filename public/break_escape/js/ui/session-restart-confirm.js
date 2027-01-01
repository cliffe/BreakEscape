/**
 * "Start over" on the Resume session overlay (games/show.html.erb).
 *
 * The overlay's second button POSTs /reset, which erases the progress in this game, so it
 * used to be called Restart and fired on one click. It is now "Start over" and opens a
 * confirm step on the same page (no alert/confirm()). The step closes with the X (or
 * Escape, or Enter); only "Start over" in the step POSTs /reset. Resume stays the main
 * action. The reset itself is untouched: what it keeps and drops is the server's business.
 *
 * Kept here, not in the view, so a jsdom test can drive the flow.
 */

import { safeShellUrl } from '../utils/desktop-app.js';
import { clearBossWake } from '../systems/npc-chase-leash.js';

export const START_OVER_LABEL = 'Start over';
export const CONFIRM_TITLE = 'START OVER?';
export const CONFIRM_TEXT = 'This erases your progress in this game and starts the mission again.';
// A concluded game (the page's missionConcludedAt is set): the reset clears the run but keeps the
// completion, unlocked avatars and story choices (owner pick, 7 Dec 2026, card 9 b). Nothing more is added.
export const CONFIRM_TEXT_CONCLUDED = 'This mission is complete. Starting over clears this run and keeps your completion record.';

// A deduction case (breakEscapeConfig.newCaseOffered, Game#new_case_offered?): the step offers the same case
// or a new one (owner, 26 Dec 2026: "Give the player the choice."). The erase is said before either choice,
// and each choice has one plain line. Nothing here names or hints at a deal.
export const CASE_CONFIRM_TEXT = 'Either choice erases your progress in this game.';
export const CASE_CONFIRM_TEXT_CONCLUDED = 'This mission is complete. Either choice clears this run and keeps your completion record.';
export const SAME_CASE_LABEL = 'Same mystery';
export const SAME_CASE_LINE = 'The same case again, from the start.';
export const NEW_CASE_LABEL = 'New mystery';
export const NEW_CASE_LINE = 'A fresh case: clues, codes and the guilty may change.';
export const NEW_CASE_BUSY = 'Setting up a new case...';
// A tap that lands within this long of the step opening is ignored, so a double tap on Start over
// cannot fall through onto a choice.
export const CHOICE_ARM_MS = 400;

const IDS = {
  mainRow: 'session-main-row',
  confirm: 'session-restart-confirm',
  text: 'session-restart-confirm-text',
  open: 'session-restart-btn',
  close: 'session-restart-close-btn',
  go: 'session-restart-confirm-btn',
  resume: 'session-resume-btn',
  newSession: 'session-new-btn',
  status: 'session-restart-status',
  choices: 'session-restart-choices',
  same: 'session-restart-same-btn',
  newCase: 'session-restart-new-btn'
};

const CHOICE_BTN_STYLE = 'min-height:48px; width:100%; padding:8px 16px; font-size:16px; ' +
  "font-family:'GNF', monospace; background:#8a2a2a; color:#fff; border:2px solid #b04040;";
const CHOICE_LINE_STYLE = "color:#cccccc; font-size:14px; font-family:'GNF', monospace; margin:0; " +
  'text-align:center; line-height:1.3;';

/**
 * The two choices of a deduction case, built in the step in place of its single Start over button
 * (its row is replaced; a bare button is hidden). Text is set with textContent. Returns { same, fresh }.
 */
function buildCaseChoices(doc, panel, goBtn) {
  const row = doc.createElement('div');
  row.id = IDS.choices;
  row.setAttribute('style', 'display:flex; gap:16px; flex-wrap:wrap; justify-content:center; width:100%;');
  const make = (id, label, line) => {
    const col = doc.createElement('div');
    col.setAttribute('style', 'display:flex; flex-direction:column; align-items:center; gap:6px; flex:1 1 180px; max-width:220px;');
    const btn = doc.createElement('button');
    btn.id = id;
    btn.type = 'button';
    btn.className = 'session-overlay-btn';
    btn.setAttribute('style', CHOICE_BTN_STYLE);
    btn.textContent = label;
    const p = doc.createElement('p');
    p.id = id + '-line';
    p.setAttribute('style', CHOICE_LINE_STYLE);
    p.textContent = line;
    btn.setAttribute('aria-describedby', p.id);
    col.appendChild(btn);
    col.appendChild(p);
    row.appendChild(col);
    return btn;
  };
  const same = make(IDS.same, SAME_CASE_LABEL, SAME_CASE_LINE);
  const fresh = make(IDS.newCase, NEW_CASE_LABEL, NEW_CASE_LINE);
  const holder = goBtn?.parentElement;
  if (holder && holder !== panel) holder.replaceWith(row);
  else panel.appendChild(row);
  if (goBtn && holder === panel) goBtn.style.display = 'none';
  return { same, fresh };
}

export const RELEASED_NOTE = "This session's VMs have been released. Starting again here would not give you " +
  'new VMs. Go back to the missions page to start the mission with fresh ones.';
export const BACK_TO_MISSIONS_LABEL = 'Back to missions';

/**
 * D144: on a game whose VM set was released, New Session and Start over would only carry
 * the dead set forward (or strand the player on a run that can never score a VM flag), so
 * both buttons are hidden, a note says why, and a "Back to missions" link takes their place
 * (shellMenuUrl, else shellReturnUrl, each only if same-origin; no link if neither is).
 * Text is set with textContent. Returns true when it changed the overlay.
 */
export function applyReleasedState({ doc = globalThis.document, released = false, cfg = {}, base } = {}) {
  if (!released) return false;
  const el = (k) => doc.getElementById(IDS[k]);
  const row = el('mainRow');
  if (!row) return false;
  for (const k of ['open', 'newSession']) {
    const b = el(k);
    if (b) b.style.display = 'none';
  }
  const url = safeShellUrl(cfg.shellMenuUrl, base) || safeShellUrl(cfg.shellReturnUrl, base);
  if (url) {
    const a = doc.createElement('a');
    a.id = 'session-back-link';
    a.className = 'session-overlay-btn';
    a.textContent = BACK_TO_MISSIONS_LABEL;
    a.href = url;
    a.setAttribute('style', "padding:15px 40px; font-size:16px; font-family:'GNF', monospace; background:#1a6fb0; " +
      'color:#fff; border:2px solid #1a6fb0; text-decoration:none; display:inline-block;');
    row.appendChild(a);
  }
  const note = doc.createElement('p');
  note.id = 'session-released-note';
  note.textContent = RELEASED_NOTE;
  note.setAttribute('style', "color:#ffaa00; font-size:16px; font-family:'GNF', monospace; margin:0; text-align:center; max-width:520px;");
  row.insertAdjacentElement('afterend', note);
  return true;
}

// What this browser keeps per game id that belongs to the old case: part-dusted prints
// (dusting-model.js progressKey and its index), the line above a chat's choices
// (person-chat-reopen.js) and the laptop's new-item badges (laptop-badges.js). The same case keeps them.
export function clearCaseLeftovers(gameId = globalThis.window?.breakEscapeConfig?.gameId, storage) {
  try {
    const store = storage || globalThis.window?.localStorage;
    if (!store || gameId == null) return;
    const dusting = `breakEscape.dusting.${gameId}.`;
    const restLine = `be:restline:${gameId}:`;
    const keys = [];
    for (let i = 0; i < store.length; i++) keys.push(store.key(i));
    keys.filter((k) => k && (k.startsWith(dusting) || k.startsWith(restLine) || k === `be_laptop_badges:${gameId}`))
      .forEach((k) => store.removeItem(k));
    const index = JSON.parse(store.getItem('breakEscape.dusting.index') || 'null');
    if (Array.isArray(index)) {
      store.setItem('breakEscape.dusting.index', JSON.stringify(index.filter((k) => !String(k).startsWith(dusting))));
    }
  } catch (e) { /* no storage: nothing was kept */ }
}

/**
 * Forget this game's mid-round triage saves (systems/triage-starter.js, triageResumeFor: keys
 * TRIAGE_PROGRESS_PREFIX + "<gameId>.", listed in its index). Inline rather than imported, to keep
 * this module's import chain small. Safe with storage missing or throwing.
 */
export function clearTriageRounds(gameId = globalThis.window?.breakEscapeConfig?.gameId, storage) {
  const INDEX = 'breakEscape.triage.index';
  try {
    const st = storage || globalThis.window?.localStorage;
    if (!st) return;
    try { // finished checks' choices, one entry per set and stage
      const kept = `breakEscape.triageResult.${encodeURIComponent(String(gameId))}.`;
      for (const k of JSON.parse(st.getItem('breakEscape.triageResult.index') || '[]')) {
        if (typeof k === 'string' && k.startsWith(kept)) st.removeItem(k);
      }
    } catch (e) { /* damaged index or blocked storage */ }
    const head = `breakEscape.triage.${encodeURIComponent(String(gameId == null ? 'local' : gameId))}.`;
    const index = JSON.parse(st.getItem(INDEX) || '[]');
    if (!Array.isArray(index)) return;
    const keep = [];
    for (const k of index) {
      if (typeof k === 'string' && k.startsWith(head)) { try { st.removeItem(k); } catch (e) { /* ignore */ } } else keep.push(k);
    }
    st.setItem(INDEX, JSON.stringify(keep));
  } catch (e) { /* blocked storage: nothing to clear */ }
}

/** Forget the techniques this game has heard named (systems/heard-techniques.js's key). */
export function clearHeardTechniques(win, gameId = win?.breakEscapeConfig?.gameId) {
  try { win?.localStorage?.removeItem(`be-heard-techniques:${gameId == null ? 'local' : gameId}`); }
  catch (e) { /* blocked storage: nothing kept */ }
}

/** Forget this game's bag pins and NEW marks (ui/inventory-bag-model.js bagStorageKey). */
export function clearBagStore(win, gameId = win?.breakEscapeConfig?.gameId) {
  try { win?.localStorage?.removeItem(`be.bag.${gameId == null || gameId === '' ? 'local' : gameId}`); }
  catch (e) { /* blocked storage: nothing kept */ }
}

/** Forget which machines the assistant's looking is paid for (hail-runner.js: `mythos-looked:<gameId>:...`). */
export function clearLookedPaid(win, gameId = win?.breakEscapeConfig?.gameId) {
  try {
    const store = win?.localStorage;
    if (!store || gameId == null) return;
    const keys = [];
    for (let i = 0; i < store.length; i++) keys.push(store.key(i));
    keys.filter((k) => k && k.startsWith(`mythos-looked:${gameId}:`)).forEach((k) => store.removeItem(k));
  } catch (e) { /* blocked storage: nothing kept */ }
}

/**
 * POST /reset for this game and, when it succeeds, reload into the new run. Shared by Start over
 * and the end screen's Play again (ui/end-choices.js). Resolves { ok: true } once the reload is
 * asked for, else { ok: false, error, network } with the page's saving resumed.
 * The page still holds the old run: its saving stops first, closing saves included (stop()
 * removes the hidden and pagehide listeners), so nothing from it reaches the new run; the new
 * run's id refuses anything already on its way.
 */
export function postReset({
  win = globalThis.window,
  fetchFn = (...a) => globalThis.fetch(...a),
  reload = () => globalThis.window.location.reload(),
  apiBasePath = '',
  csrfToken = '',
  newCase = false
} = {}) {
  if (win) win.__beRestarting = true;
  win?.stateSync?.stop?.();
  const failed = (error, network = false) => {
    if (win) win.__beRestarting = false;
    win?.stateSync?.start?.();
    return { ok: false, error, network };
  };
  // runIds: true only when this page's code sends the run id back on its saves and task
  // completions (both hooks present). Otherwise it restarts as before, with no run id.
  const runIds = typeof win?.stateSync?.runStamp === 'function' &&
    typeof win?.objectivesManager?.abandonForRestart === 'function';
  const request = {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json' }
  };
  const body = {};
  if (runIds) body.runIds = true;
  if (newCase) body.newCase = true;
  if (Object.keys(body).length) request.body = JSON.stringify(body);
  return Promise.resolve()
    .then(() => fetchFn(apiBasePath + '/reset', request))
    .then((r) => r.json())
    .then((data) => {
      if (!(data && data.success)) return failed((data && data.error) || 'Reset failed');
      clearBossWake();   // same game id, same tab: the new run starts with every boss asleep
      clearTriageRounds(); // and no workstation triage round resumes from the old run
      clearHeardTechniques(win); // nor any technique heard of
      clearBagStore(win);   // the scenario's own pins apply again, and nothing is left NEW
      clearLookedPaid(win); // the refilled tokens pay for each machine's looking again
      if (newCase) clearCaseLeftovers(); // nor does anything this browser kept about the old case
      // No queued task completion is re-posted, and no leave-page prompt holds the reload.
      win?.objectivesManager?.abandonForRestart?.();
      reload();
      return { ok: true };
    })
    .catch(() => failed('Network error', true));
}

/**
 * Wire the buttons. `fetchFn` and `reload` are injectable for tests. Returns
 * { isConfirming, closeConfirm, handleEnter, handleEscape }. While the step is up, Enter
 * and Escape close it (the X does the same); the page's key guard calls these.
 */
export function installRestartConfirm({
  doc = globalThis.document,
  fetchFn = (...a) => globalThis.fetch(...a),
  reload = () => globalThis.window.location.reload(),
  win = globalThis.window,
  apiBasePath = '',
  csrfToken = '',
  concluded = false,
  newCaseOffered = false,
  now = () => Date.now()
} = {}) {
  const el = (k) => doc.getElementById(IDS[k]);
  const mainRow = el('mainRow');
  const panel = el('confirm');
  const status = el('status');
  let confirming = false;
  let isBusy = false;
  let openedAt = 0;
  const textEl = el('text');
  const caseChoices = newCaseOffered === true && panel ? buildCaseChoices(doc, panel, el('go')) : null;
  if (textEl) {
    textEl.textContent = caseChoices
      ? (concluded ? CASE_CONFIRM_TEXT_CONCLUDED : CASE_CONFIRM_TEXT)
      : (concluded ? CONFIRM_TEXT_CONCLUDED : CONFIRM_TEXT);
  }

  const setBusy = (busy) => {
    isBusy = busy;
    for (const k of ['resume', 'open', 'newSession', 'go', 'close', 'same', 'newCase']) {
      const b = el(k);
      if (b) b.disabled = busy;
    }
  };
  const setConfirming = (on) => {
    confirming = on;
    if (on && status) status.style.display = 'none';
    if (mainRow) mainRow.style.display = on ? 'none' : 'flex';
    if (panel) panel.style.display = on ? 'flex' : 'none';
    const others = doc.getElementById('session-others');   // one question at a time
    if (others) others.style.display = on ? 'none' : 'block';
    if (status && !on) status.style.display = 'none';
    // Hiding the main row drops focus to <body>: move it into the step, and back on close.
    if (on) openedAt = now();
    if (on) el('close')?.focus?.();
    else el('open')?.focus?.();
  };

  el('open')?.addEventListener('click', () => setConfirming(true));
  el('close')?.addEventListener('click', () => setConfirming(false));

  // newCase: only from New mystery. The server decides whether this game may re-deal.
  const startOver = ({ newCase = false } = {}) => {
    status.textContent = newCase ? NEW_CASE_BUSY : 'Resetting...';
    status.style.display = 'block';
    setBusy(true);
    postReset({ win, fetchFn, reload, apiBasePath, csrfToken, newCase })
      .then((res) => {
        if (res.ok) return;
        status.textContent = res.network ? 'Network error. Please try again.' : 'Error: ' + res.error;
        setBusy(false);
      });
  };

  el('go')?.addEventListener('click', () => startOver());
  if (caseChoices) {
    // A choice counts only while the step is up, not busy, and armed (CHOICE_ARM_MS after opening).
    const armed = () => confirming && !isBusy && now() - openedAt >= CHOICE_ARM_MS;
    caseChoices.same.addEventListener('click', () => { if (armed()) startOver(); });
    caseChoices.fresh.addEventListener('click', () => { if (armed()) startOver({ newCase: true }); });
  }

  // Enter and Escape close the step; both answer false when it is not open. While the reset is on
  // its way they do nothing, as the X does.
  const closeIfOpen = () => { if (!confirming) return false; if (!isBusy) setConfirming(false); return true; };
  return {
    isConfirming: () => confirming,
    closeConfirm: () => setConfirming(false),
    handleEnter: closeIfOpen,
    handleEscape: closeIfOpen
  };
}

if (typeof window !== 'undefined') {
  window.BreakEscapeSessionRestartConfirm = { installRestartConfirm, applyReleasedState, postReset };
}
