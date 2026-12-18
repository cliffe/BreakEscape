/**
 * talk-busy.js: is the player in a conversation screen right now?
 *
 * Used by NPCManager._checkTimedMessages for the opt-in `holdTimedTextsWhileTalking` scenario key
 * (E1). "Talking" = an open, not-closing person-chat, phone-chat or notes minigame, or a child
 * minigame (a pretext lookup, a chained screen) whose params.returnTo.sceneType names one of them.
 * The VM context, modals and the recovery console ('backup-recovery') do not count: texts are not
 * held behind them. ScenarioTimerDispatcher._playerBusy() keeps its own extra checks on top.
 */

export const TALK_SCENES = Object.freeze(['person-chat', 'phone-chat', 'notes']);

/** @returns {boolean} */
export function playerIsTalking() {
  try {
    const fw = typeof window !== 'undefined' ? window.MinigameFramework : null;
    const cur = fw?.currentMinigame;
    // A minigame that is mid-close still reports as current; it no longer counts.
    if (fw?.isOpen) {
      for (const scene of TALK_SCENES) {
        if (fw.isOpen(scene) && !(cur && cur._ending)) return true;
      }
    }
    if (cur && !cur._ending && TALK_SCENES.includes(cur.params?.returnTo?.sceneType)) return true;
  } catch (error) {
    console.warn(`talk-busy check failed: ${error.message}`);
  }
  return false;
}
