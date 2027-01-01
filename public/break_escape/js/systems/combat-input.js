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
  if (npc?.tideCreature === true) return "There's no talking to that."; // a creature, not a person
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

/** What to press, in plain words. Touch-first devices have the Punch button, not F. */
export function combatHintText(touch) {
  return touch ? 'Tap Punch (bottom right) to fight.' : 'Press F or right-click to punch.';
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
  if (w.playerHasPunched === true || readHintShown(w)) return null;
  return combatHintText(deps.touch ?? tm.touchFirst === true);
}

/** Milliseconds left in a scenario quiet moment (timer quietMs, ui/scenario-timer-dispatcher.js), 0 if none. */
function quietLeftMs(w, deps = {}) {
  try {
    const left = deps.quietLeftMs ? deps.quietLeftMs() : w.scenarioQuietLeftMs?.();
    return Number(left) > 0 ? Number(left) : 0;
  } catch (e) { return 0; }
}

// After a quiet moment the hint is a short, untitled line (a brief toast: on a phone it wraps whole and
// takes less of the room) with a shorter life, so it does not sit over the middle of the fight.
export const HINT_AFTER_QUIET_MS = 3500;

let lastToastAt = -Infinity;
const TOAST_GAP_MS = 3000;

/**
 * Show the "past talking" toast for a hostile NPC, at most once every 3 s.
 * The first time, for a player who declined the tutorial, it also says how to punch: in the
 * callout by the buttons (ui/combat-hint-callout.js), or in the toast when that is missing.
 * @returns {boolean} true if shown
 */
/** The revolver drawn, or an accepted gunshot in the last two seconds (player-gun.js): the punch tip stays owed. */
function shotJustNow(w, deps) {
  try { return (deps.shotRecently ?? (() => w.playerGun?.shotRecently?.() === true || w.playerGun?.isDrawn?.() === true))() === true; } catch (e) { return false; }
}

export function showPastTalkingToast(npcId, deps = {}) {
  const now = typeof deps.now === 'number' ? deps.now : Date.now();
  if (now - lastToastAt < TOAST_GAP_MS) return false;
  const w = typeof window !== 'undefined' ? window : {};
  const notify = deps.notify ?? w.showNotification;
  if (typeof notify !== 'function') return false;
  const npc = deps.npc ?? w.npcManager?.getNPC?.(npcId) ?? null;
  lastToastAt = now;
  // A knocked-out NPC with a scenario koLine (a tide creature's body: "Sea water and weed.") says that line instead,
  // with no combat hint: it is nobody's case, so no accusation or body search is involved.
  const isKO = deps.isKO ?? ((id) => w.npcHostileSystem?.isNPCKO?.(id) === true);
  const koLine = typeof npc?.koLine === 'string' && npc.koLine.trim() ? npc.koLine.trim() : null;
  if (koLine && isKO(npcId)) {
    try { notify(koLine, 'info', '', 3000); } catch (err) { console.warn('KO line failed:', err); }
    return true;
  }
  let message = pastTalkingMessage(npc);
  let ms = 2500;
  try {
    // In a quiet moment the tap is answered, but the hint stays owed (installCombatHintOnHostile shows it after)
    const hint = quietLeftMs(w, deps) > 0 || shotJustNow(w, deps) ? null : peekCombatHint(deps);
    const showHint = hint ? deps.showHint ?? w.showCombatHint : null;
    if (hint && !showHint) { message += ` ${hint}`; ms = 5000; }
    notify(message, 'warning', '', ms);
    if (showHint) showHint(hint, 5000);
    // Spent only once it was handed over: a throw above leaves it owed.
    if (hint) markHintShown(w);
  } catch (err) {
    console.warn('Past-talking toast failed:', err);
  }
  return true;
}

/**
 * A tap on a downed body that has a scenario koLine says the line. Bodies never take a tap (they lie on the floor and
 * the player walks past them), so the caller goes on to its walk either way. Everyone without a koLine: nothing.
 * @param {object[]} sprites  the NPC sprites of the player's room
 * @param {(s: object) => boolean} onFigure  is the tap on this sprite's own figure
 * @returns {boolean} true if a line was shown
 */
export function sayDownedLine(sprites, onFigure, deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const isKO = deps.isKO ?? ((id) => w.npcHostileSystem?.isNPCKO?.(id) === true);
  const getNPC = deps.getNPC ?? ((id) => w.npcManager?.getNPC?.(id) ?? null);
  const body = (Array.isArray(sprites) ? sprites : []).find((s) => {
    if (!s?.npcId || s.visible === false || s.active === false || !isKO(s.npcId)) return false;
    const line = getNPC(s.npcId)?.koLine;
    return typeof line === 'string' && line.trim() !== '' && onFigure(s) === true;
  });
  return body ? showPastTalkingToast(body.npcId, { ...deps, npc: getNPC(body.npcId) }) : false;
}
if (typeof window !== 'undefined') window.sayDownedLine = sayDownedLine; // game.js tap handler

/**
 * A tap or E on a knocked-out person with nothing else to offer. Silent for a body with its own koLine or a "Search"
 * spot, in a fight, and behind a minigame or confirm. An identical toast restarts its countdown, so it never stacks.
 * @param {object} sprite  the body's sprite
 * @returns {boolean} true if the line was shown
 */
export function sayOutCold(sprite) {
  const w = typeof window !== 'undefined' ? window : {};
  const id = sprite?.npcId;
  if (!id || sprite.visible === false || sprite.active === false || !w.npcHostileSystem?.isNPCKO?.(id)) return false;
  if (String(w.npcManager?.getNPC?.(id)?.koLine ?? '').trim() || w.bodySearch?.has?.(id)) return false;
  if (w.deductionRuntime?.bodyPending?.(id)) return false;   // a search spot is owed (after a reload it takes a moment)
  if (w.roomHasActiveHostile?.() || w.playerInCombat?.() || w.MinigameFramework?.currentMinigame || w.gameConfirmOpen?.()) return false;
  // held behind a panel, it is dropped once stale or after the feedback cap, never shown late
  const staleIf = () => !window.npcHostileSystem?.isNPCKO?.(id) || !!window.roomHasActiveHostile?.();
  w.gameAlert?.('Out cold.', 'info', '', 2500, { low: true, kind: 'feedback', staleIf });
  return true;
}
if (typeof window !== 'undefined') window.sayOutCold = sayOutCold; // game.js tap handler, interactions.js E

/**
 * When an NPC turns hostile (ink #hostile tag, reveal_hostiles, social influence: 'npc_became_hostile';
 * every real turn, including startHostile, a restored fight on reload and lateFight:
 * 'npc_hostile_state_changed'), show a player who is owed the combat hint how to fight, once, in the
 * callout by the buttons (a toast if that is missing). A chat's own toast goes with the chat, so while a minigame is open the hint waits
 * for 'minigame_ended' and is shown only when the player has control again: not when the chat was
 * displaced by another panel, and not while a chat return is pending. The hint is marked shown
 * only after the hint was handed over, and re-checked then, so showPastTalkingToast and this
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
  let quietTimer = null;

  const show = (afterQuiet = false) => {
    // Nobody can act on it under the KO screen or an ending overlay: leave it owed
    if (w.playerIsKnockedOut?.() === true || w.__objectivesPanelHideWanted) return;
    if (!peekCombatHint(deps)) return;
    // Just after a gunshot (player-gun.js): no "Tap Punch" tip; it stays owed for the next turn
    if (shotJustNow(w, deps)) return;
    // A scenario quiet moment (the reveal of a hostile, timer quietMs): wait until it ends, then show it short
    const left = quietLeftMs(w, deps);
    if (left > 0) {
      if (!quietTimer) {
        quietTimer = setTimeout(() => {
          quietTimer = null;
          // the quiet moment ended early for a window: wait for it to close, as for a chat
          if (minigameOpen()) { if (!waiting) { waiting = true; bus.on('minigame_ended', onEnded); } return; }
          show(true);
        }, left + 50);
      }
      return;
    }
    const hint = peekCombatHint(deps);
    if (!hint) return;
    const showHint = deps.showHint ?? w.showCombatHint;
    const notify = deps.notify ?? w.showNotification;
    if (!showHint && typeof notify !== 'function') return;
    try {
      if (showHint) showHint(hint, afterQuiet ? HINT_AFTER_QUIET_MS : 5000);
      else if (afterQuiet) notify(hint, 'warning', '', HINT_AFTER_QUIET_MS, { brief: true });
      else notify(hint, 'warning', '', 5000);
      markHintShown(w);
    } catch (err) {
      console.warn('Combat hint failed:', err);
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
    if (quietTimer) clearTimeout(quietTimer);
    timer = null;
    quietTimer = null;
    waiting = false;
  };
}
