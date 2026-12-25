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

const IDS = {
  mainRow: 'session-main-row',
  confirm: 'session-restart-confirm',
  text: 'session-restart-confirm-text',
  open: 'session-restart-btn',
  close: 'session-restart-close-btn',
  go: 'session-restart-confirm-btn',
  resume: 'session-resume-btn',
  newSession: 'session-new-btn',
  status: 'session-restart-status'
};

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
  concluded = false
} = {}) {
  const el = (k) => doc.getElementById(IDS[k]);
  const mainRow = el('mainRow');
  const panel = el('confirm');
  const status = el('status');
  let confirming = false;
  let isBusy = false;
  const textEl = el('text');
  if (textEl) textEl.textContent = concluded ? CONFIRM_TEXT_CONCLUDED : CONFIRM_TEXT;

  const setBusy = (busy) => {
    isBusy = busy;
    for (const k of ['resume', 'open', 'newSession', 'go', 'close']) {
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
    if (on) el('close')?.focus?.();
    else el('open')?.focus?.();
  };

  el('open')?.addEventListener('click', () => setConfirming(true));
  el('close')?.addEventListener('click', () => setConfirming(false));

  el('go')?.addEventListener('click', () => {
    status.textContent = 'Resetting...';
    status.style.display = 'block';
    setBusy(true);
    // The page still holds the old run. Stop its saving first, closing saves included (stop()
    // removes the hidden and pagehide listeners), so nothing from it reaches the new run; the
    // new run's id refuses anything already on its way. Resumed if the reset fails.
    if (win) win.__beRestarting = true;
    win?.stateSync?.stop?.();
    const failed = (text) => {
      if (win) win.__beRestarting = false;
      win?.stateSync?.start?.();
      status.textContent = text;
      setBusy(false);
    };
    // runIds: true only when this page's code sends the run id back on its saves and task
    // completions (both hooks present). Otherwise it restarts as before, with no run id.
    const runIds = typeof win?.stateSync?.runStamp === 'function' &&
      typeof win?.objectivesManager?.abandonForRestart === 'function';
    const request = {
      method: 'POST',
      headers: { 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json' }
    };
    if (runIds) request.body = JSON.stringify({ runIds: true });
    Promise.resolve()
      .then(() => fetchFn(apiBasePath + '/reset', request))
      .then((r) => r.json())
      .then((data) => {
        if (data && data.success) {
          clearBossWake();   // same game id, same tab: the new run starts with every boss asleep
          clearTriageRounds(); // and no workstation triage round resumes from the old run
          // No queued task completion is re-posted, and no leave-page prompt holds the reload.
          win?.objectivesManager?.abandonForRestart?.();
          reload();
        } else {
          failed('Error: ' + ((data && data.error) || 'Reset failed'));
        }
      })
      .catch(() => failed('Network error. Please try again.'));
  });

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
  window.BreakEscapeSessionRestartConfirm = { installRestartConfirm, applyReleasedState };
}
