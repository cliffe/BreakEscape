/**
 * timed-text-hold.js: should a due timed phone text go out now, or wait?
 *
 * The default: a timed text waits while the player is in a chat (no cap: the player ends it) or busy
 * in a minigame, modal or VM context (capped), unless it is marked `urgent` (alias:
 * `deliverWhileTalking`). Pure policy plus the two load-screen readers; the caller owns the due list
 * and reads the player's state. Deliberately imports nothing, so it can be copied into test harnesses.
 */

/** Idle time wanted after a busy-to-idle change before a held text goes. */
export const TIMED_TEXT_SETTLE_MS = 1500;

/**
 * @param {Object} m the pending text: { triggerTime, urgent, deliverWhileTalking, waitUntilIdle }
 * @param {number} elapsedMs ms since game start, the clock m.triggerTime is on. m must be due.
 * @param {Object} state
 * @param {boolean} state.talking a chat, call, exchange or the Resume overlay is up
 * @param {boolean} state.busy the player is busy (playerIsBusy, or the Mission Brief about to open)
 * @param {boolean} state.settledIdle false while the settle time or a scripted scene still gates
 *   release. Omitted counts as settled.
 * @param {boolean} state.scenarioOff the scenario root sets holdTimedTexts: false. Only the
 *   per-text waitUntilIdle hold applies then; the caller keeps the holdTimedTextsWhileTalking filter.
 * @param {number} state.capMs longest a busy player holds this text
 * @param {number} [state.busyFrom] elapsed ms when the busy hold first took this text. The default
 *   hold counts its cap from here, so time under a chat or a global does not use it up.
 * @returns {'urgent'|'hold'|'go'|'cap'} 'urgent', 'go' and 'cap' all mean deliver now. 'cap' is a
 *   release by the cap while still busy, so the caller can keep the toast until the screen closes.
 */
export function timedTextHold(m, elapsedMs, { talking, busy, settledIdle, scenarioOff, capMs, busyFrom } = {}) {
  const urgent = !!(m.urgent || m.deliverWhileTalking);
  const capped = elapsedMs - m.triggerTime >= capMs;

  // Urgent texts and opted-out scenarios behave as before the default hold: nothing holds them
  // except a waitUntilIdle the author set, and that looks at busy alone (no settle).
  if (urgent || scenarioOff) {
    if (m.waitUntilIdle && busy) return capped ? 'cap' : 'hold';
    return urgent ? 'urgent' : 'go';
  }

  if (talking) return 'hold';
  const spent = elapsedMs - Math.max(m.triggerTime, busyFrom ?? m.triggerTime) >= capMs;
  if (busy || settledIdle === false) return spent ? 'cap' : 'hold';
  return 'go';
}

/**
 * Is the session Resume overlay up? It is a plain div that neither playerIsTalking() nor
 * playerIsBusy() sees. It counts as talking (no cap: the player closes it).
 */
export function loadOverlayUp() {
  return typeof window !== 'undefined' && window.breakEscapeSessionOverlayShowing === true;
}

/** Is the Mission Brief about to open (page loaded, not yet up)? It counts as busy (capped). */
export function missionBriefUpcoming() {
  return typeof window !== 'undefined' && window.missionBriefPending === true;
}
