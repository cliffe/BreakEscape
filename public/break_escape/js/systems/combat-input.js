/**
 * Small rules for combat input (7.1i; m06, m05 M5).
 *
 * Interacting with a hostile NPC gave no feedback; it now shows a short toast.
 * (The fists-mode click rule that lived here went with the mode toggle: click
 * and tap always move or interact, and punches have their own button and keys.)
 *
 * Kept free of imports so it can be tested in isolation.
 */

/**
 * "He's past talking." for an NPC known to be male, "She's" for female,
 * "They're" when the NPC has no gender information. Uses npc.gender when set,
 * otherwise the male_/female_ sprite sheet prefix.
 * @param {object|null} npc - NPC entry from the NPC manager
 */
export function pastTalkingMessage(npc) {
  return `${subjectContraction(npc)} past talking.`;
}

/** "He's", "She's" or "They're", by the same rule as pastTalkingMessage. */
function subjectContraction(npc) {
  const gender = String(npc?.gender || '').toLowerCase();
  const sheet = String(npc?.spriteSheet || '');
  if (gender === 'female' || gender === 'f' || (!gender && sheet.startsWith('female_'))) return "She's";
  if (gender === 'male' || gender === 'm' || (!gender && sheet.startsWith('male_'))) return "He's";
  return "They're";
}

/**
 * Toast text for an NPC turning hostile from an ink #hostile tag:
 * "Kemal Aydin turns on you. He's coming for you!" Uses the display name, never the raw id
 * (the id is only the last fallback when the NPC can't be found).
 * @param {object|null} npc - NPC entry from the NPC manager
 * @param {string} npcId
 * @param {{short?: boolean}} [options] - short: "Kemal Aydin turns on you!", for the narrow toast
 *   column on a phone held sideways
 */
export function hostileTurnMessage(npc, npcId, { short = false } = {}) {
  const name = npc?.displayName || npc?.name || npcId;
  if (short) return `${name} turns on you!`;
  return `${name} turns on you. ${subjectContraction(npc)} coming for you!`;
}

// One-off hint for a player who declined the tutorial (so never learned to punch).
// Kept the same way as the tutorial's own answer: localStorage plus a saved game
// global, so neither a reload nor a fresh browser profile repeats it.
const HINT_KEY = 'combat_hint_shown';
const HINT_GLOBAL = 'engine_combat_hint_shown';

/** What to press, in plain words. Touch-first devices have the Punch button, not F. Kept short: the
 *  fight column on a small sideways phone shows three lines of about 11 characters. */
export function combatHintText(touch) {
  return touch ? 'Tap Punch, bottom right.' : 'Press F or right-click to punch.';
}

function readHintShown(w) {
  try { if (w.localStorage?.getItem(HINT_KEY) === 'true') return true; } catch (e) { /* blocked */ }
  return w.gameState?.globalVariables?.[HINT_GLOBAL] === true;
}

function markHintShown(w) {
  try { w.localStorage?.setItem(HINT_KEY, 'true'); } catch (e) { /* blocked */ }
  const globals = w.gameState?.globalVariables;
  if (globals && globals[HINT_GLOBAL] !== true) {
    globals[HINT_GLOBAL] = true;
    try { w.stateSync?.sync?.(); } catch (e) { /* next sync saves it */ }
  }
}

/**
 * The combat hint, if this player is owed it: declined the tutorial, did not
 * complete it, and has not been shown the hint. Marks it shown when it returns text.
 * @returns {string|null}
 */
export function takeCombatHint(deps = {}) {
  const hint = peekCombatHint(deps);
  if (hint) markHintShown(typeof window !== 'undefined' ? window : {});
  return hint;
}

/**
 * The combat hint text if this player is owed it, without marking it shown.
 * None in a game with attacks switched off (scenario "disableAttacks", e.g. CA and SIS),
 * where there is no Punch button and F does nothing.
 * @returns {string|null}
 */
export function peekCombatHint(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const scenario = deps.scenario ?? w.gameScenario ?? null;
  if (scenario?.disableAttacks === true) return null;
  const tm = deps.tutorial ?? w.getTutorialManager?.() ?? null;
  if (!tm || typeof tm.hasDeclinedTutorial !== 'function') return null;
  if (!tm.hasDeclinedTutorial() || tm.hasCompletedTutorial?.()) return null;
  if (readHintShown(w)) return null;
  return combatHintText(deps.touch ?? tm.touchFirst === true);
}

let lastToastAt = -Infinity;
const TOAST_GAP_MS = 3000;

/**
 * Show the "past talking" toast for a hostile NPC, at most once every 3 s.
 * The first time, for a player who declined the tutorial, it also says how to punch.
 * @returns {boolean} true if shown
 */
export function showPastTalkingToast(npcId, deps = {}) {
  const now = typeof deps.now === 'number' ? deps.now : Date.now();
  if (now - lastToastAt < TOAST_GAP_MS) return false;
  const w = typeof window !== 'undefined' ? window : {};
  const notify = deps.notify ?? w.showNotification;
  if (typeof notify !== 'function') return false;
  const npc = deps.npc ?? w.npcManager?.getNPC?.(npcId) ?? null;
  lastToastAt = now;
  let message = pastTalkingMessage(npc);
  let ms = 2500;
  try {
    const hint = peekCombatHint(deps);
    if (hint) { message += ` ${hint}`; ms = 5000; }
    notify(message, 'warning', '', ms);
    // Spent only once the toast carrying it was handed over: a throw above leaves it owed.
    if (hint) markHintShown(w);
  } catch (err) {
    console.warn('Past-talking toast failed:', err);
  }
  return true;
}

/**
 * When an NPC turns hostile (ink #hostile tag, reveal_hostiles, social influence: 'npc_became_hostile';
 * every real turn, including startHostile, a restored fight on reload and lateFight:
 * 'npc_hostile_state_changed'), show a player who is owed the combat hint how to fight, once, as a
 * normal toast. A chat's own toast goes with the chat, so while a minigame is open the hint waits
 * for 'minigame_ended' and is shown only when the player has control again: not when the chat was
 * displaced by another panel, and not while a chat return is pending. The hint is marked shown
 * only after the toast was handed over, and re-checked then, so showPastTalkingToast and this
 * never both say it. It stays owed while the player is knocked out or an ending overlay is up.
 * A friendly NPC the player punched also emits the turn; that toast is redundant but harmless.
 * @returns {Function} remove the listeners and any pending wait
 */
export function installCombatHintOnHostile(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const bus = deps.eventDispatcher ?? w.eventDispatcher;
  if (!bus?.on) return () => {};
  const minigameOpen = deps.minigameOpen
    // a Mission Brief about to open would cover the toast, and it is only shown once
    ?? (() => { const m = w.MinigameFramework?.currentMinigame; return (!!m && !m._ending) || w.missionBriefPending === true; });
  const settleMs = deps.settleMs ?? 150;
  let waiting = false;
  let timer = null;

  const show = () => {
    // Nobody can act on it under the KO screen or an ending overlay: leave it owed
    if (w.playerIsKnockedOut?.() === true || w.__objectivesPanelHideWanted) return;
    const hint = peekCombatHint(deps);
    if (!hint) return;
    const notify = deps.notify ?? w.showNotification;
    if (typeof notify !== 'function') return;
    try {
      notify(hint, 'warning', '', 5000);
      markHintShown(w);
    } catch (err) {
      console.warn('Combat hint toast failed:', err);
    }
  };
  const settle = () => {
    timer = null;
    // a chat return or onComplete reopen may have started in the gap: keep waiting, listener still on
    if (minigameOpen() || w.pendingConversationReturn) return;
    bus.off?.('minigame_ended', onEnded);
    waiting = false;
    show();
  };
  const onEnded = (d) => {
    if (d?.displaced === true || minigameOpen()) return; // handing over to another panel: keep waiting
    if (timer) clearTimeout(timer);
    timer = setTimeout(settle, settleMs);
  };
  const onHostile = (d) => {
    const hs = deps.hostileSystem ?? w.npcHostileSystem;
    // reveal_hostiles also announces NPCs that did not turn (dormant room, KO, not hostile)
    if (d?.npcId && hs?.isNPCHostile && hs.isNPCHostile(d.npcId) !== true) return;
    if (d?.npcId && hs?.isNPCKO?.(d.npcId) === true) return;
    if (!peekCombatHint(deps)) return;
    if (!minigameOpen()) { show(); return; }
    if (waiting) return;
    waiting = true;
    bus.on('minigame_ended', onEnded);
  };
  const onChanged = (d) => { if (d?.isHostile === true) onHostile(d); };
  bus.on('npc_became_hostile', onHostile);
  bus.on('npc_hostile_state_changed', onChanged);
  return () => {
    bus.off?.('npc_became_hostile', onHostile);
    bus.off?.('npc_hostile_state_changed', onChanged);
    bus.off?.('minigame_ended', onEnded);
    if (timer) clearTimeout(timer);
    timer = null;
    waiting = false;
  };
}
