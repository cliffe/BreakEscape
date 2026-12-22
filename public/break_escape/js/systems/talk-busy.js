/**
 * talk-busy.js: is the player in a conversation screen right now?
 *
 * Used by NPCManager._checkTimedMessages for the opt-in `holdTimedTextsWhileTalking` scenario key
 * (E1). "Talking" = an open, not-closing person-chat or notes minigame, a phone-chat only while an
 * ink exchange is running in a thread (phoneExchangeInProgress: not the contact list or a thread at
 * rest), or a child minigame (a pretext lookup, a chained screen) whose params.returnTo.sceneType
 * names one of them.
 * The VM context, modals and the recovery console ('backup-recovery') do not count: texts are not
 * held behind them. ScenarioTimerDispatcher._playerBusy() keeps its own extra checks on top.
 */

export const TALK_SCENES = Object.freeze(['person-chat', 'phone-chat', 'notes']);

/**
 * Is a phone-chat (the whole phone app) in the middle of an ink exchange? The contact list and a
 * thread sitting idle at its end are not: the player is only waiting there, so a text may land.
 * Busy = a thread view with choices showing, a choice in flight, an ending question, ink lines still
 * to read, or a line typing. A phone object we cannot inspect counts as busy (the safe old answer).
 */
export function phoneExchangeInProgress(phone) {
  if (!phone || typeof phone.ui?.getCurrentView !== 'function') return true;
  if (phone.ui.getCurrentView() !== 'conversation') return false;
  return phoneLinesInFlight(phone) || !!(typeof phone.ui._choicesUp === 'function' && phone.ui._choicesUp());
}

/** Is the open thread still producing something: a choice, an ending question or a line? */
function phoneLinesInFlight(phone) {
  return !!(
    phone._handlingChoice || phone._endingAsking || phone.conversation?.engine?.story?.canContinue ||
    phone._pendingNpcMessages?.length ||
    (typeof phone.ui.isTypewriting === 'function' && phone.ui.isTypewriting())
  );
}

/**
 * The contact whose thread is on screen with nothing but choices left to do, else null. A text from
 * them belongs to what the player is reading, so it need not wait. Never a call screen, a voiced
 * line still playing, or a phone opened from a chat (the chat is still going). Connected calls and
 * the Resume overlay are the caller's to check.
 * @returns {string|null}
 */
export function phoneThreadAtRest() {
  try {
    const fw = typeof window !== 'undefined' ? window.MinigameFramework : null;
    const phone = fw?.currentMinigame;
    if (!phone || phone._ending || phone._sceneType !== 'phone-chat' || !fw.isOpen?.('phone-chat')) return null;
    if (phone.ui?.getCurrentView?.() !== 'conversation' || phoneLinesInFlight(phone)) return null;
    if (phone.ui.isCallMode || phone.ui._clipPlaying || phone._callVoice?.active) return null;
    if (TALK_SCENES.includes(phone.params?.returnTo?.sceneType)) return null;
    return phone.currentNPCId || null;
  } catch (error) {
    console.warn(`talk-busy thread check failed: ${error.message}`);
  }
  return null;
}

/** @returns {boolean} */
export function playerIsTalking() {
  try {
    const fw = typeof window !== 'undefined' ? window.MinigameFramework : null;
    const cur = fw?.currentMinigame;
    // A minigame that is mid-close still reports as current; it no longer counts.
    if (fw?.isOpen) {
      for (const scene of TALK_SCENES) {
        if (!fw.isOpen(scene) || (cur && cur._ending)) continue;
        if (scene === 'phone-chat') {
          const phone = cur && cur._sceneType === 'phone-chat' ? cur : null;
          if (phoneExchangeInProgress(phone)) return true;
          continue;
        }
        return true;
      }
    }
    if (cur && !cur._ending && TALK_SCENES.includes(cur.params?.returnTo?.sceneType)) return true;
  } catch (error) {
    console.warn(`talk-busy check failed: ${error.message}`);
  }
  return false;
}

/**
 * Is the player busy in the wider sense `sendTimedMessage.waitUntilIdle` uses? True when they are
 * talking (playerIsTalking), or ANY minigame is open and not closing (CyberChef, a lock, a terminal:
 * opened from an object, not only the chat screens), or the VM context is up, or a modal / game
 * confirm / rite screen is open. This is ScenarioTimerDispatcher._playerBusy() plus "any minigame".
 * The recovery console ('backup-recovery') is NOT exempt here: it is a minigame, so it holds a
 * waitUntilIdle text (the cap releases it). An idle phone-chat (contact list, or a thread at rest)
 * does not hold it; only an exchange in progress does (playerIsTalking). A hidden tab or a window
 * blurred to a VM console counts as busy, through the VM check. Held texts can arrive after a later
 * unflagged one (order can invert), so flag whole sequences. Opt-in per message; unflagged texts
 * never call this.
 * @returns {boolean}
 */
export function playerIsBusy() {
  return playerIsTalking() || screenOverPlayer();
}

/** playerIsBusy() without the talking: a minigame other than the phone, the VM context or a modal. */
export function screenOverPlayer() {
  try {
    if (typeof window === 'undefined') return false;
    if (window.isVmContextActive?.()) return true;
    if ((window.openModalCount?.() || 0) > 0 || window.gameConfirmOpen?.()) return true;
    if (typeof document !== 'undefined' && document.querySelector?.('.rite-overlay')) return true;
    const cur = window.MinigameFramework?.currentMinigame;
    // A minigame that is mid-close still reports as current; it no longer counts.
    // An idle phone (contact list, a thread at rest) is not busy: playerIsTalking() already caught an
    // exchange in progress. Every other minigame, the recovery console included, counts.
    if (cur && !cur._ending && cur._sceneType !== 'phone-chat') return true;
  } catch (error) {
    console.warn(`talk-busy idle check failed: ${error.message}`);
  }
  return false;
}
