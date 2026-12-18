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
  const story = phone.conversation?.engine?.story;
  return !!(
    phone._handlingChoice || phone._endingAsking || story?.canContinue ||
    phone._pendingNpcMessages?.length ||
    (typeof phone.ui.isTypewriting === 'function' && phone.ui.isTypewriting()) ||
    (typeof phone.ui._choicesUp === 'function' && phone.ui._choicesUp())
  );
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
