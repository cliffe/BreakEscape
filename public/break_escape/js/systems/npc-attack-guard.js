// The saved global the ending sets once the player commits to ending the mission
// (ending-check.js COMMITTED_GLOBAL; the name is repeated here so this file stays
// import-free). It is saved with the game, so it survives a reload.
const ENDING_COMMITTED_GLOBAL = '__ending_committed';

/**
 * True once the mission's ending is committed: the player chose "End the mission now",
 * took the choice that starts the debrief, a held ending ran, the credits began or the
 * server concluded the mission (including a reload of a concluded game). From then on
 * hostile NPCs neither attack nor chase, through the debrief and credits. They are not
 * knocked out, hidden or moved. A KO already showing is not undone; see ending-check.js.
 * "Keep going" never sets it.
 * @param {object} [deps] - deps.endingCommitted (boolean) overrides for tests
 * @returns {boolean}
 */
export function endingStoodDown(deps = {}) {
  if (typeof deps.endingCommitted === 'boolean') return deps.endingCommitted;
  if (typeof window === 'undefined') return false;
  try {
    if (window.gameState?.globalVariables?.[ENDING_COMMITTED_GLOBAL]) return true;
    if (window.breakEscapeConfig?.missionConcludedAt) return true;
  } catch (e) { /* not stood down */ }
  return false;
}
if (typeof window !== 'undefined') window.endingStoodDown = endingStoodDown;

/**
 * Whether hostile NPCs may attack the player right now.
 *
 * Once the player is knocked out, NPCs stop: no new windup, and a windup already
 * running doesn't land. Without this a hostile NPC began a fresh attack windup
 * about 0.4 s after the player's KO, and a minigame could open over the KO screen
 * (m02 playtest CF-D).
 *
 * Kept free of imports so it can be tested in isolation.
 *
 * @param {object} [deps] - overridable for tests
 * @returns {boolean}
 */
export function playerCanBeAttacked(deps = {}) {
  if (endingStoodDown(deps)) return false;
  const health = deps.playerHealth ?? (typeof window !== 'undefined' ? window.playerHealth : null);
  if (health && typeof health.isKO === 'function' && health.isKO()) {
    return false;
  }
  if (wakeGraceActive(deps)) {
    const grace = deps.koWakeGrace ?? (typeof window !== 'undefined' ? window.koWakeGrace : null);
    if (grace) {
      grace.held = (grace.held || 0) + 1;
      if (grace.held === 1) console.log('🛡️ Wake grace: attack held');
    }
    return false;
  }
  return true;
}

/**
 * True when the only thing stopping an attack is the wake grace (not a KO, the ending or a pause). npc-combat.js
 * counts that as its own outcome, heldByGrace, so telemetry on pausedByUI keeps meaning "a conversation or a pause".
 * @param {object} [deps] - same overrides as playerCanBeAttacked
 */
export function attackHeldByGrace(deps = {}) {
  if (endingStoodDown(deps)) return false;
  const health = deps.playerHealth ?? (typeof window !== 'undefined' ? window.playerHealth : null);
  if (health && typeof health.isKO === 'function' && health.isKO()) return false;
  return wakeGraceActive(deps);
}

// After a Respawn, hostile NPCs do not attack for this long (client-only; no damage or timing value changes).
export const WAKE_GRACE_MS = 3000;

function graceState(deps) {
  if (deps.koWakeGrace !== undefined) return deps.koWakeGrace;
  return typeof window !== 'undefined' ? window.koWakeGrace : null;
}

/**
 * Starts the wake grace clock (once). game.js calls it from the update loop on the first frame no
 * minigame blocks attacks, so time on the title card does not eat the grace.
 * @param {object} win - the window (or a test stand-in)
 * @param {number} now - Date.now()
 * @returns {boolean} true when this call started it
 */
export function startWakeGrace(win, now) {
  const grace = win?.koWakeGrace;
  if (!grace || grace.startedAt !== null && grace.startedAt !== undefined) return false;
  grace.startedAt = now;
  grace.pending = false;
  console.log('🛡️ Wake grace: started');
  return true;
}

/**
 * True while the wake grace holds: pending (set at boot, clock not started) or until startedAt + WAKE_GRACE_MS.
 * @param {object} [deps] - deps.koWakeGrace and deps.now override for tests
 */
export function wakeGraceActive(deps = {}) {
  const grace = graceState(deps);
  if (!grace) return false;
  if (grace.startedAt === null || grace.startedAt === undefined) return grace.pending === true;
  const now = typeof deps.now === 'number' ? deps.now : Date.now();
  if (now < grace.startedAt + WAKE_GRACE_MS) return true;
  if (!grace.ended) { grace.ended = true; console.log('🛡️ Wake grace: ended'); }
  return false;
}

// Minigames that pause hostile NPC attacks (7.1b; m04 E2): a conversation and
// a cutscene (cutscenes are person-chat). A hit used to land from a windup that
// began before one opened, and the damage then closed it. Other minigames (a
// lock, a terminal) still get closed by a hit, so the player can run or fight.
//
// The phone is not here (m07 U12, 2026-10-17): pausing attacks while it was
// open made it a free shield, since the player can open it anywhere. Instead
// attacks carry on and a hit no longer closes it (player-damage-interrupt.js),
// so HaX's fight texts can be read at the cost of the hits taken meanwhile.
const PAUSING_SCENES = new Set(['person-chat', 'title-screen']);

// Minigames hostile NPCs keep attacking through (phone texts, not a cutscene).
const ATTACKABLE_SCENES = new Set(['phone-chat']);

// After a pausing minigame closes, attacks wait this long so the player can
// step away before the next windup.
export const ATTACK_RESUME_GRACE_MS = 800;

/**
 * R13: true while the player is on the VM (launcher, flag station, VM Controls
 * overlay, or the page hidden or out of focus): see vm-context-pause.js, which
 * sets window.isVmContextActive. Read through window so this file stays free of
 * imports. No attack starts then, and a windup already running doesn't land.
 * @param {object} [deps] - deps.vmContextActive overrides for tests
 */
function vmContextActive(deps) {
  if (typeof deps.vmContextActive === 'boolean') return deps.vmContextActive;
  if (typeof deps.vmContextActive === 'function') return !!deps.vmContextActive();
  if ('framework' in deps) return false; // a test that injects the framework only
  const fn = typeof window !== 'undefined' ? window.isVmContextActive : null;
  return typeof fn === 'function' ? !!fn() : false;
}

/**
 * Opt-in (scenario `combat.holdWhileConfirm: true`): hostiles hold their attacks while a
 * blocking game confirm ("Drop the sluice gate?") is open, so the player is not killed
 * behind a dialog that does not pause the game (SC7 blind check). Off by default.
 * @param {object} [deps] - deps.confirmHold (boolean) overrides for tests
 */
export function confirmHoldsAttacks(deps = {}) {
  if (typeof deps.confirmHold === 'boolean') return deps.confirmHold;
  if (typeof window === 'undefined') return false;
  // The revolver's room confirm (player-gun.js, T4 4.3) always holds the attackers
  try { if (window.playerGun?.holdsAttacks?.() === true) return true; } catch (e) { /* no gun */ }
  if (window.gameScenario?.combat?.holdWhileConfirm !== true) return false;
  try { return window.gameConfirmOpen?.() === true; } catch (e) { return false; }
}

/**
 * True while a conversation or a cutscene is open: no hostile NPC starts a
 * windup, and a windup already running doesn't land.
 * @param {object} [deps] - overridable for tests
 * @returns {boolean}
 */
export function attacksPausedByUI(deps = {}) {
  if (vmContextActive(deps)) return true;
  if (confirmHoldsAttacks(deps)) return true;
  const framework = deps.framework ?? (typeof window !== 'undefined' ? window.MinigameFramework : null);
  const current = framework?.currentMinigame;
  if (!current || current._ending) return false;
  return PAUSING_SCENES.has(current._sceneType) || current.params?.cutscene === true;
}

/**
 * True while an open minigame stops hostile NPCs starting an attack (npc-combat
 * canAttack): any minigame except the phone, unless the phone is a cutscene.
 * @param {object} [deps] - overridable for tests
 * @returns {boolean}
 */
export function minigameBlocksAttacks(deps = {}) {
  if (vmContextActive(deps)) return true;
  if (confirmHoldsAttacks(deps)) return true;
  const framework = deps.framework ?? (typeof window !== 'undefined' ? window.MinigameFramework : null);
  const current = framework?.currentMinigame;
  if (!current) return false;
  if (current.params?.cutscene === true) return true;
  return !ATTACKABLE_SCENES.has(current._sceneType);
}
