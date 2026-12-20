'use strict';
/**
 * What bootstrap (playtest-session.js) should deal with next, decided from one
 * reading of the page. Kept apart from the browser so it can be tested.
 *
 * Order matters (lab_physical_pentest playtests, findings E8):
 *
 * 1. The session-resume overlay comes first. The world loads underneath it and an
 *    opening briefing can open there, paused. Handling the minigame first either
 *    reported briefingPending behind the overlay or, with autoBrief, pressed
 *    Continue on a paused dialogue until the deadline. An Enter on the title card
 *    under the overlay also means Resume, whatever `resume` asked for.
 * 2. Then a minigame, then any other blocking UI: as before.
 * 3. Nothing open is only "clear" once the world has loaded (a room is current) and
 *    no opening conversation is still to come. On a slow machine the title card
 *    closed before the world existed: bootstrap returned settled with room null and
 *    the briefing opened a moment later, with no briefingPending in the reply.
 *    The wait for an opening conversation is bounded (OPENING_WAIT_MS) so one that
 *    never starts cannot hold a run up.
 */
const OPENING_WAIT_MS = 20000;

function nextBootstrapTarget({ overlayUp = false, mg = null, bl = null, worldReady = true,
                               openingPending = false, openingWaitedMs = 0 } = {}) {
  if (overlayUp) return bl ? 'session-overlay' : 'wait-overlay';
  if (mg) return 'minigame';
  if (bl) return 'blocking';
  if (!worldReady) return 'wait-world';
  if (openingPending && openingWaitedMs < OPENING_WAIT_MS) return 'wait-opening';
  return 'clear';
}

/** Runs in the page: the facts nextBootstrapTarget needs, never throwing. */
function readBootstrapFacts() {
  const out = { overlayUp: false, mg: null, bl: null, worldReady: false, openingPending: false };
  try { out.overlayUp = window.breakEscapeSessionOverlayShowing === true; } catch (e) { /* not loaded */ }
  try {
    const s = window.__test.getState();
    out.mg = s.activeMinigame || null;
    out.bl = s.blockingUi || null;
    out.worldReady = !!s.room;
  } catch (e) { /* bridge not ready: nothing open, world not ready */ }
  try { out.openingPending = !!window.npcManager?.hasPendingOpeningConversation?.(); } catch (e) { /* none */ }
  return out;
}

/**
 * What `converse` does when it stops. It closes the conversation so the main world is
 * usable again, with two exceptions: a stop at a choice nobody named (left open for
 * the caller, unless close:true), and a minigame that the conversation itself opened
 * (a dialogue tag such as #clone_keycard or #trigger_minigame). Closing that one threw
 * away what the line had just handed the player: in lab_physical_pentest game 61 Len
 * held his badge out, the cloner's read screen opened, and converse closed it at once,
 * so the tester never saw it and reported the badge clone as unsolvable (N4).
 * @returns {'leave-choice'|'leave-minigame'|'close'}
 */
const CHAT_MINIGAMES = ['person-chat', 'phone-chat'];

function converseEnding({ pendingChoice = false, awaitingChoice = false, closeAsked = false, activeMinigameId = null } = {}) {
  if ((pendingChoice || awaitingChoice) && !closeAsked) return 'leave-choice';
  if (!pendingChoice && activeMinigameId && !CHAT_MINIGAMES.includes(activeMinigameId)) return 'leave-minigame';
  return 'close';
}

// What converse does when the dialogue panel shows no choice and no Continue. A phone-chat or
// terminal thread types its next message after a delay, so for a moment the panel is empty
// although the conversation goes on (m02 press terminal, gate m3: converse closed it after one
// pick). Wait for the panel to change, a few times; an `ended` panel, or one that stayed empty
// through every wait, is finished.
const MAX_IDLE_WAITS = 5; // each wait is up to 3 s; the press terminal's confirm took about 10 s to type
function converseIdleAction({ ended = false, idleWaits = 0 } = {}) {
  if (ended) return 'stop';
  return idleWaits < MAX_IDLE_WAITS ? 'wait' : 'stop';
}

// Which on-screen option converse takes, or -1 for none (the caller then stops at the choice).
// Default: the first option matching any pattern, preferring one not chosen yet in this converse
// call, so a hub with sticky options and patterns ["Passwords","devices","File it"] walks the
// topics instead of re-picking the first forever; if every match was chosen already, the first
// match again (the old behaviour). ordered:true: pattern i serves the i-th named pick only.
function pickConverseChoice({ labels = [], patterns = [], chosen = new Set(), ordered = false, namedPicks = 0 } = {}) {
  const active = ordered ? patterns.slice(namedPicks, namedPicks + 1) : patterns;
  const hits = [];
  labels.forEach((l, i) => { if (active.some(rx => new RegExp(rx, 'i').test(l))) hits.push(i); });
  if (!hits.length) return -1;
  const fresh = hits.find(i => !chosen.has(labels[i]));
  return fresh !== undefined ? fresh : hits[0];
}

// Loop guard for converse: the same named choice taken again with the same line on screen. Records
// the pick in `counts` (a Map) and says whether it has now been taken `max` times. `fresh: true`
// (a topic not taken before in this call) is progress: it clears the counts and never stops, so a
// sticky-hub walk that later revisits a hub is not mistaken for a loop.
const MAX_SAME_PICK = 3;
function recordPick(counts, label, text, max = MAX_SAME_PICK, { fresh = false } = {}) {
  if (fresh) { counts.clear(); return { times: 1, stop: false }; }
  const key = `${label}|${text || ''}`;
  const times = (counts.get(key) || 0) + 1;
  counts.set(key, times);
  return { times, stop: times >= max };
}

/**
 * A game decision that bootstrap must leave alone: a deduction or doom confirm ("Go below" / "Not yet", "Fight" /
 * "Not yet", an ending's "Keep going"). Bootstrap answers a blocking dialogue with its first button, which picked
 * "Go below" after a reload and closed a case nobody chose to close (lodge live runs, L6 Part 3 step 2 and
 * L7). The tutorial and resume overlays are not these. Run with {"leaveConfirms":false} for the old behaviour.
 * The buttons alone are not specific enough: "End the mission now" / "Keep going" (the ending-check question; an
 * early ask, #ending_check:early, reads "Go on now" / "Finish them first") and
 * "End now" also appear in missions with no deduction layer, where bootstrap has always answered them. So the
 * caller passes what the page has installed, `runtime` = {deduction, doom} (window.deductionRuntime, window.doomBar);
 * with neither, nothing is a game confirm.
 */
const GAME_CONFIRM_BUTTON = /^\s*(go below|not yet|fight|keep going|end the mission|end now|finish them first|go on now)\b/i;
function isGameConfirm(bl, runtime) {
  if (!runtime || !(runtime.deduction || runtime.doom)) return false;
  if (!bl || !Array.isArray(bl.buttons)) return false;
  if (/tutorial/i.test(bl.classes || '') || /tutorial/i.test(bl.text || '')) return false;
  if (/resume|session/i.test(bl.id || '') || /RESUME SESSION/i.test(bl.text || '')) return false;
  return bl.buttons.some((b) => GAME_CONFIRM_BUTTON.test((b && b.label) || ''));
}

module.exports = { isGameConfirm, pickConverseChoice, recordPick, MAX_SAME_PICK, nextBootstrapTarget, readBootstrapFacts, OPENING_WAIT_MS, converseEnding, converseIdleAction, MAX_IDLE_WAITS, CHAT_MINIGAMES };
