import { COMBAT_CONFIG } from '../config/combat-config.js';
import { roomIdAtFeet, roomFloorRect } from './interaction-walls.js';
import { CombatEvents } from '../events/combat-events.js';
import { getNPCDirection } from './npc-sprites.js';
import { evaluateGlobalCondition } from '../utils/global-condition.js';
import { startingHP, configuredHostileStats as resolveConfiguredHostileStats, createHostileState as buildHostileState, resolveFightDifficulty, scenarioAuthorsHostiles, FIGHT_DIFFICULTIES } from './hostile-config.js';
import { isGone } from '../utils/phaser-alive.js';
import { foundNotePictureKey } from './found-note-sprite.js';
import { resolveCleaveShare } from './glancing-hits.js';
import { phaseForFraction, resolveWorkingHostile, hasPhasesOrDifficulty, normalisePhases, tintToNumber } from './hostile-phases.js';

const npcHostileStates = new Map();
const KO_FACINGS = new Set(['down', 'up', 'left', 'right', 'down-left', 'down-right', 'up-left', 'up-right']);

// Hostility and KO set this session or saved before a reload (E-B), so an NPC
// that turned on the player is still hostile after a reload and a knocked-out
// one stays down. npcId -> { hostile: bool, ko: bool }. Saved by state-sync.js
// (exportHostility), sent back as savedNpcHostility and restored in game.js
// before any room's NPCs load.
const hostilityRecord = new Map();
// Restored as hostile (and not KO'd): the NPC's behavior announces it once its
// sprite exists (takeRestoredHostility), so its hostile health bar (red rim and skull) comes back.
const restoredPending = new Map();

// Server trust S8: the KO POST of each NPC still in flight (npcId -> promise, settled either way),
// cleared when it settles. damageNPC emits npc_ko at once without awaiting the POST, and a relay
// knot can run `#give_item` on its first line, so a give gated on the KO (giveRequires) can reach
// the server first. NPCGameBridge.giveItem awaits these before its one retry. In memory only.
const pendingKoSyncs = new Map();

/** The KO POSTs still in flight (promises that never reject). */
export function pendingKoSyncPromises() {
  return [...pendingKoSyncs.values()];
}

/** Track one NPC's KO POST until it settles (exported for tests). */
export function trackKoSync(npcId, promise) {
  if (!promise || typeof promise.then !== 'function') return promise;
  const settled = Promise.resolve(promise).catch(() => {}).finally(() => {
    if (pendingKoSyncs.get(npcId) === settled) pendingKoSyncs.delete(npcId);
  });
  pendingKoSyncs.set(npcId, settled);
  return promise;
}

// KO'd walkers the server has not met yet (room-wake.js needsMeet): their KO is kept out of the
// state sync until it has, or the server would drop it and the client would not send it again.
// One the server never heard of (no answer, or refused) is sent again by resendKo().
const koAwaitingMeet = new Set();

// The room the server lists this NPC in: a walker's npc.roomId is the room it stands in
function koHomeRoom(npcId) {
  return window.npcBehaviorManager?.scenarioRoomOf?.(npcId) || window.npcManager?.getNPC(npcId)?.roomId;
}

const postKo = (room, npcId) => window.RoomStateSync.updateNpcState(room, npcId, {
  isKO: true,
  currentHP: 0
}, { reportRefusal: true });

// The server has it: the state sync may carry the KO now
function koLanded(npcId) {
  if (koAwaitingMeet.delete(npcId)) window.stateSync?.requestSoon?.();
}

/** The player is in `roomId`, so the server has met whoever lives there: send the KOs it never got. */
function resendKo(roomId) {
  for (const npcId of koAwaitingMeet) {
    // Still being asked: that request's own retries will do it
    if (pendingKoSyncs.has(npcId) || koHomeRoom(npcId) !== roomId) continue;
    const post = async () => {
      const answer = await postKo(roomId, npcId);
      if (answer === true) koLanded(npcId);
      return answer;
    };
    const sent = withSyncRetries(post, 'NPC KO state');
    trackKoSync(npcId, sent);
    sent.then(() => redropPending(npcId)).catch(() => {});
  }
}

// A hurt NPC (not KO'd) also records its HP, so a reload doesn't bring it back
// at full health (7.1g, m08 E12): { hostile, ko, hp, maxHP }.
function recordHostility(npcId, state) {
  const entry = { hostile: !!state.isHostile, ko: !!state.isKO };
  // The way it fell, so a reload lays it in that death animation's last frame
  // rather than facing down (m08 confirmation R4: ATHENA fell right, came back down)
  if (state.isKO && KO_FACINGS.has(state.koFacing)) entry.facing = state.koFacing;
  // Where it fell (room id and world x,y), so a reload lays it in the spot it
  // dropped rather than at its spawn point, in the room it was knocked out in even
  // when that is not its home room (D5). Written once at the KO; first fall wins.
  if (state.isKO && typeof state.koRoom === 'string' && state.koRoom &&
      Number.isFinite(state.koX) && Number.isFinite(state.koY)) {
    entry.koRoom = state.koRoom;
    entry.koX = state.koX;
    entry.koY = state.koY;
  }
  if (!state.isKO && state.currentHP > 0 && state.currentHP < state.maxHP) {
    entry.hp = state.currentHP;
    entry.maxHP = state.maxHP;
  }
  hostilityRecord.set(npcId, entry);
}

/**
 * The fight difficulty now in force: the Story toggle, then the server's whole-scenario answer
 * (combat.resolvedFightDifficulty in the bootstrap: the explicit dial, else standard when any room's NPC authors
 * a hostile block, else story). Without it (a test harness, an old server) the client works it out from the
 * NPCs it has loaded so far, which is the fallback and can change as rooms load.
 */
export function currentFightDifficulty() {
  const scenario = window.gameScenario;
  const resolved = scenario?.combat?.resolvedFightDifficulty;
  if (window.beStoryMode === true) return 'story';
  if (FIGHT_DIFFICULTIES.includes(resolved)) return resolved;
  return resolveFightDifficulty({
    storyToggle: false,
    scenarioValue: scenario?.combat?.fightDifficulty,
    authorsHostiles: scenarioAuthorsHostiles(scenario, window.npcManager?.npcs?.values?.())
  });
}

// Boss phases (combat slice 7): the phase crossings of this page, for the test bridge (npcId, phase, at), and the
// last crossing of each NPC for the punch path to read once (takeCrossing). In memory only, never synced.
const phaseLog = [];
const lastCrossing = new Map();

/** The phase crossings so far this page (a copy). */
export function phaseEvents() {
  return phaseLog.map((e) => ({ ...e }));
}

/** The phase an NPC's last damageNPC call crossed into (read once), or 0 when it crossed none. */
export function takeCrossing(npcId) {
  const phase = lastCrossing.get(npcId) || 0;
  lastCrossing.delete(npcId);
  return phase;
}

// Pure resolvers live in hostile-config.js; these wrappers pass the engine's own dependencies.
// `dialArg` (optional) is the fight difficulty to use in place of the live one: a boss installs its working config
// at room entry, respawn, restore, announce or turn, and passes that stored dial so a menu toggle mid-fight changes nothing.
function configuredHostileStats(npcId, config, dialArg) {
  const dialName = dialArg || currentFightDifficulty();
  const preset = COMBAT_CONFIG.fightDifficulty?.[dialName];
  const stats = resolveConfiguredHostileStats(npcId, config, {
    damageScale: preset?.damage,
    behaviorHostile: window.npcBehaviorManager?.getBehavior?.(npcId)?.config?.hostile,
    globals: window.gameState?.globalVariables,
    evaluateGlobalCondition
  });
  // The poise scale is fixed with the damage, at the same moments (room load, respawn), so a menu toggle never changes it mid-fight
  return { ...stats, poiseScale: preset?.poise, reactivityScale: preset?.guardReactivity, guardDial: dialName,
    // The glancing columns follow the dial at the same moments (room load, respawn). The scenario's combat.cleaveShare
    // replaces the dial's cleave share (story takes the larger of the two)
    glanceScales: preset?.glanceScales, dialOpenAfterSwingMs: preset?.openAfterSwingMs, // dial copy, named apart from the NPC's own hostile.openAfterSwingMs
    cleaveShare: resolveCleaveShare({ dialName, dialValue: preset?.cleaveShare, scenarioValue: window.gameScenario?.combat?.cleaveShare }) };
}

/** Copy the dial's glancing columns onto a hostile state. */
function applyGlanceColumns(state, stats) {
  if (Array.isArray(stats.glanceScales)) state.glanceScales = stats.glanceScales;
  if (typeof stats.cleaveShare === 'number') state.cleaveShare = stats.cleaveShare;
  if (typeof stats.dialOpenAfterSwingMs === 'number') state.dialOpenAfterSwingMs = stats.dialOpenAfterSwingMs;
}

/**
 * Apply configured combat numbers to a state that already exists (7.1f): a
 * getState() read before the NPC turned builds a default state, which used to
 * keep the default 10 damage. An unhurt NPC takes the new maxHP as its HP; a
 * hurt one keeps its HP, capped at the new maximum.
 */
function applyHostileStats(state, stats) {
  if (typeof stats.attackDamage === 'number') state.attackDamage = stats.attackDamage;
  if (typeof stats.bystander === 'boolean') state.bystander = stats.bystander;
  if (typeof stats.poiseScale === 'number') state.poiseScale = stats.poiseScale;
  if (typeof stats.reactivityScale === 'number') state.reactivityScale = stats.reactivityScale;
  if (typeof stats.guardDial === 'string') state.guardDial = stats.guardDial;
  applyGlanceColumns(state, stats);
  if (stats.attackCooldown) state.attackCooldown = stats.attackCooldown;
  if (stats.attackRange) state.attackRange = stats.attackRange;
  if (stats.startHP) state.startHP = stats.startHP;
  if (stats.maxHP && stats.maxHP !== state.maxHP && !state.isKO) {
    const unhurt = state.currentHP >= state.maxHP;
    state.maxHP = stats.maxHP;
    state.currentHP = unhurt ? startingHP(stats.maxHP, stats.startHP) : Math.min(state.currentHP, stats.maxHP);
  } else if (stats.startHP && !state.isKO && state.currentHP >= state.maxHP && !state.startApplied) {
    // maxHP already matches (the state was built from this config): an unhurt NPC takes the starting HP
    state.currentHP = startingHP(state.maxHP, stats.startHP);
  }
  if (stats.startHP) state.startApplied = true;
}

/**
 * Install the working hostile config of an NPC whose base has phases or byDifficulty (hostile-phases.js): the base,
 * the phase sets up to its phase, then its difficulty patch, as behavior.config.hostile, and the numbers that follow
 * (melee damage, cooldown, the dial's scales) onto its state. The phase is worked out from HP unless `phase` is given.
 * The dial is read live on a fresh install (room entry, respawn, restore, announce, turn) and stored on the behaviour;
 * any other install, including a live crossing, uses the stored one (read once if there is none yet).
 * Silent: it emits nothing. It puts the phase's tint on the sprite (or takes it off). Returns the working config,
 * or null for an NPC with nothing to resolve.
 */
export function installWorkingHostile(npcId, { phase, freshDial = false, behavior } = {}) {
  const beh = behavior || window.npcBehaviorManager?.getBehavior?.(npcId);
  const cfg = beh?.config;
  const base = cfg?.hostileBase;
  const state = npcHostileStates.get(npcId);
  if (!cfg || !state || !hasPhasesOrDifficulty(base)) return null;
  if (freshDial || beh._hostileDial === undefined) beh._hostileDial = currentFightDifficulty();
  const dial = beh._hostileDial;
  const fraction = state.maxHP > 0 ? state.currentHP / state.maxHP : 1;
  const p = Number.isFinite(phase) ? phase : phaseForFraction(base.phases, fraction);
  const working = resolveWorkingHostile(base, { phase: p, dial });
  cfg.hostile = working;
  state.phase = working.phase;
  const stats = configuredHostileStats(npcId, working, dial);
  if (typeof stats.attackDamage === 'number') state.attackDamage = stats.attackDamage;
  if (stats.attackCooldown) state.attackCooldown = stats.attackCooldown;
  if (typeof stats.poiseScale === 'number') state.poiseScale = stats.poiseScale;
  if (typeof stats.reactivityScale === 'number') state.reactivityScale = stats.reactivityScale;
  if (typeof stats.guardDial === 'string') state.guardDial = stats.guardDial;
  applyGlanceColumns(state, stats);
  if (beh.sprite) window.spriteEffects?.setPhaseTint?.(beh.sprite, tintToNumber(working.tint));
  return working;
}

function createHostileState(npcId, config = {}) {
  const state = buildHostileState(npcId, config, { combatConfig: COMBAT_CONFIG });
  if (typeof config.poiseScale === 'number') state.poiseScale = config.poiseScale;
  if (typeof config.reactivityScale === 'number') state.reactivityScale = config.reactivityScale;
  if (typeof config.guardDial === 'string') state.guardDial = config.guardDial;
  applyGlanceColumns(state, config);
  return state;
}

/**
 * A KO the server kept but whose globalVarOnKO never synced (the tab closed between the KO record and the debounced
 * global sync) would leave that global false for good: set it now, with the same broadcast and event as the KO did.
 * Run at game_loaded and every room_entered (a room's KO records arrive with its load). Returns the globals it set.
 * NPCs with `tideCreature: true`; in a scenario with a `talkClosed` block, every NPC with a globalVarOnKO (a knocked-out
 * person must not be walked out by a repair mapping, npc-walk.js). Its listeners are added at init, before any NPC
 * registers its own, so the globals are set before those game_loaded / room_entered conditions are read.
 */
export function reassertKOGlobals(deps = {}) {
  const w = typeof window !== 'undefined' ? window : {};
  const globals = deps.globals ?? w.gameState?.globalVariables;
  const npcs = deps.npcs ?? (w.npcManager?.npcs instanceof Map ? [...w.npcManager.npcs.values()] : []);
  const isKO = deps.isKO ?? ((id) => isNPCKO(id));
  const emit = deps.emit ?? ((name, data) => w.eventDispatcher?.emit?.(name, data));
  if (!globals) return [];
  const everyone = !!(deps.scenario ?? w.gameScenario)?.talkClosed;
  const set = [];
  for (const npc of npcs) {
    if (!npc || (!everyone && npc.tideCreature !== true)) continue; // without talkClosed, other NPCs are left as they were
    const name = npc.globalVarOnKO;
    if (typeof name !== 'string' || !name || globals[name] === true || !npc.id || !isKO(npc.id)) continue;
    const oldValue = globals[name];
    globals[name] = true;
    try { w.npcConversationStateManager?.broadcastGlobalVariableChange?.(name, true, 'npc_hostile_system'); } catch (e) { /* ink only */ }
    emit(`global_variable_changed:${name}`, { name, value: true, oldValue });
    set.push(name);
  }
  if (set.length) {
    console.log(`🌐 KO repair: set ${set.join(', ')} for NPCs already knocked out`);
    w.stateSync?.requestSoon?.();
  }
  return set;
}

export function initNPCHostileSystem() {
  console.log('✅ NPC hostile system initialized');
  window.eventDispatcher?.on?.('room_entered', (data) => { refreshHostileStats(); reassertKOGlobals(); resendKo(data?.roomId); });
  window.eventDispatcher?.on?.('game_loaded', () => reassertKOGlobals());

  return {
    setNPCHostile: (npcId, isHostile, config) => setNPCHostile(npcId, isHostile, config),
    isNPCHostile: (npcId) => isNPCHostile(npcId),
    /** A failed preview build removed this NPC: forget its hostile state so a fresh load starts clean (S3b, R3 m2). */
    forgetNpc: (npcId) => { npcHostileStates.delete(npcId); },
    // True when a state exists. Unlike getState it never creates one (the KO wake preview reads it)
    hasHostileState: (npcId) => npcHostileStates.has(npcId),
    // True when the per-tab keep list names this NPC (a kept-hostile NPC whose room is not loaded)
    onKeepHostileList: (npcId) => onKeepHostileList(npcId),
    getState: (npcId) => getNPCHostileState(npcId),
    damageNPC: (npcId, amount) => damageNPC(npcId, amount),
    isNPCKO: (npcId) => isNPCKO(npcId),
    isNPCKOImmune: (npcId) => isNPCKOImmune(npcId),
    isNPCNonCombatant: (npcId) => isNPCNonCombatant(npcId),
    isNPCWakeHeld: (npcId) => isNPCWakeHeld(npcId),
    getKOFacing: (npcId) => getKOFacing(npcId),
    exportHostility: () => exportHostility(),
    pendingKoSyncs: () => pendingKoSyncPromises(),
    restoreHostility: (saved) => restoreHostility(saved),
    takeRestoredHostility: (npcId) => takeRestoredHostility(npcId),
    announceRestoredHostile: (npcId, config, behavior) => announceRestoredHostile(npcId, config, behavior),
    applyRestoredStats: (npcId, config, behavior) => applyRestoredStats(npcId, config, behavior),
    recordCalm: (npcId) => recordCalm(npcId),
    resetHostilesForRespawn: () => resetHostilesForRespawn(),
    refreshStats: () => refreshHostileStats(),
    takeCrossing: (npcId) => takeCrossing(npcId),
    phaseEvents: () => phaseEvents(),
    installWorkingHostile: (npcId, opts) => installWorkingHostile(npcId, opts),
    fightDifficulty: () => currentFightDifficulty(),
    redropPending: (npcId) => redropPending(npcId),
    liftDropsAboveBodies: () => liftDropsAboveBodies(),
    redropAfterRefusedGive: (npcId, item) => redropAfterRefusedGive(npcId, item)
  };
}

/**
 * Re-read the fight difficulty into every live NPC's damage. Called at each room entry and at a respawn, so a
 * Story toggle change applies at the next room load or respawn and never mid-fight. Only NPCs with a behavior
 * (a config to read) are touched; KO'd ones are left alone. Damage, the poise scale and the guard reactivity scale
 * are the only stats re-read (the two scales are the fight difficulty's, so they move with the damage): a `statsWhen`
 * row's damage is re-evaluated against the current globals at every room entry (so an eh_lodge tier follows
 * the globals at each door, not only at the turn), while cooldown and range keep the values from the turn.
 */
export function refreshHostileStats() {
  let n = 0;
  for (const [npcId, state] of npcHostileStates) {
    if (state.isKO) continue;
    const behavior = window.npcBehaviorManager?.getBehavior?.(npcId);
    if (!behavior?.config?.hostile) continue;
    // A boss re-reads its phase, its difficulty patch and its melee cooldown with everything else
    if (installWorkingHostile(npcId, { freshDial: true, behavior })) { n++; continue; }
    const stats = configuredHostileStats(npcId);
    if (typeof stats.attackDamage === 'number') { state.attackDamage = stats.attackDamage; n++; }
    // The poise scale follows the dial at the same moments as the damage (room entry, respawn), never mid-fight
    if (typeof stats.poiseScale === 'number') state.poiseScale = stats.poiseScale;
    if (typeof stats.reactivityScale === 'number') state.reactivityScale = stats.reactivityScale;
    if (typeof stats.guardDial === 'string') state.guardDial = stats.guardDial;
    applyGlanceColumns(state, stats);
  }
  return n;
}

/**
 * The player chose Restart after a knockout (7.1d; m05 D5, m07 U11): every
 * hostile NPC that isn't knocked out goes back to its start state, calm (or
 * hostile again if the scenario starts it hostile). It keeps the HP it has (the first
 * loss is a real stake) unless it sets keepDamageOnRespawn: false. The
 * reload that follows puts it back at its post. A KO'd NPC stays down, so
 * what it dropped stays dropped; nothing here touches an NPC's itemsHeld, so
 * one that wasn't KO'd still holds its items. An NPC that goes hostile -> calm
 * emits NPC_HOSTILE_CHANGED { npcId, isHostile: false, reset: true } before it
 * is saved, so missions' mappings clear their hostile flags. No event when it
 * returns to hostile (startHostile): that is no change for a mapping to see.
 * @returns {string[]} the NPCs reset
 */
export function resetHostilesForRespawn() {
  refreshHostileStats();
  const reset = [];
  for (const [npcId, state] of npcHostileStates) {
    if (!state.isHostile || state.isKO) continue;
    const behavior = window.npcBehaviorManager?.getBehavior?.(npcId);
    // keepHostileOnRespawn (opt-in): the NPC stays hostile. With no behaviour (its room is not loaded on
    // this page) the config is unknown, so the per-tab keep list answers instead.
    const keep = behavior
      ? behavior.config?.hostileBase?.keepHostileOnRespawn === true || behavior.config?.hostile?.keepHostileOnRespawn === true
      : onKeepHostileList(npcId);
    if (behavior) { if (keep) addToKeepHostileList(npcId); else removeFromKeepHostileList(npcId); } // the current behaviour decides
    state.isHostile = keep || behavior?.config?.hostile?.startHostile === true;
    window.npcCombat?.cancelAttack?.(npcId, 'phase'); // closes any open record and gives the token back
    window.npcCombat?.clearHold?.(npcId);
    window.npcCombat?.resetGlancing?.(npcId);
    window.npcCombat?.clearBeat?.(npcId);
    // A hurt NPC stays hurt (and in its phase) unless it authors keepDamageOnRespawn: false; the reload that follows restores its HP.
    // Read as the KO card reads it (hostileBase, else hostile). With no behaviour (room not loaded) the opt-out is unknown and the
    // saved HP is kept; no scenario sets false today (R1 audit, 21 Dec), so a per-tab list like the keep-hostile one waits for one.
    const damageBase = behavior?.config?.hostileBase || behavior?.config?.hostile;
    if (damageBase?.keepDamageOnRespawn === false) {
      state.currentHP = startingHP(state.maxHP, state.startHP);
      // refreshHostileStats ran before this reset, so the numbers are still the old phase's: install again at the new HP
      installWorkingHostile(npcId, { behavior });
    }
    if (behavior) behavior.hostile = state.isHostile;
    if (!state.isHostile) {
      window.eventDispatcher?.emit(CombatEvents.NPC_HOSTILE_CHANGED, { npcId, isHostile: false, reset: true });
    }
    recordHostility(npcId, state);
    reset.push(npcId);
  }
  if (reset.length) console.log(`⚔️ Respawn: reset hostility for ${reset.join(', ')}`);
  return reset;
}

// NPCs kept hostile by keepHostileOnRespawn, per tab and per game (sessionStorage; never player_state). The list
// lets a second Respawn keep an NPC whose room is not loaded on the new page, where there is no behaviour to read.
const KEEP_HOSTILE_KEY = 'break_escape_keep_hostile_on_respawn';

function keepListStore() {
  try { return globalThis.sessionStorage || null; } catch (e) { return null; }
}

function keepListGameId() {
  const id = globalThis.window?.breakEscapeConfig?.gameId;
  return id === undefined || id === null ? null : String(id);
}

function readKeepHostileList() {
  const store = keepListStore();
  const gameId = keepListGameId();
  if (!store || !gameId) return [];
  try {
    const parsed = JSON.parse(store.getItem(KEEP_HOSTILE_KEY));
    if (parsed && String(parsed.gameId) === gameId && Array.isArray(parsed.ids)) {
      return parsed.ids.filter((id) => typeof id === 'string');
    }
  } catch (e) { /* no list */ }
  return [];
}

function onKeepHostileList(npcId) {
  return readKeepHostileList().includes(npcId);
}

/** Drops an id from the keep list (the NPC was calmed by the story, or its behaviour no longer keeps it hostile). */
function removeFromKeepHostileList(npcId) {
  const store = keepListStore();
  const gameId = keepListGameId();
  if (!store || !gameId) return;
  const ids = readKeepHostileList();
  if (!ids.includes(npcId)) return;
  try { store.setItem(KEEP_HOSTILE_KEY, JSON.stringify({ gameId, ids: ids.filter((id) => id !== npcId) })); } catch (e) { /* storage full or blocked */ }
}

function addToKeepHostileList(npcId) {
  const store = keepListStore();
  const gameId = keepListGameId();
  if (!store || !gameId) return;
  const ids = readKeepHostileList();
  if (ids.includes(npcId)) return;
  ids.push(npcId);
  try { store.setItem(KEEP_HOSTILE_KEY, JSON.stringify({ gameId, ids })); } catch (e) { /* storage full or blocked */ }
}

/** The direction a knocked-out NPC fell facing, or null if not known. */
export function getKOFacing(npcId) {
  const state = npcHostileStates.get(npcId);
  return state?.isKO && KO_FACINGS.has(state.koFacing) ? state.koFacing : null;
}

/** { npcId: { hostile, ko, hp?, maxHP?, facing? } } for the server (state-sync.js). */
export function exportHostility() {
  const out = Object.fromEntries(hostilityRecord);
  for (const id of koAwaitingMeet) if (out[id]) out[id] = { ...out[id], ko: false };
  return out;
}

/**
 * Restore hostility and KO saved before a reload. Runs before any NPC
 * registers, so the state is in place when sprites and behaviors are made
 * (npc-sprites.js reads isNPCKO, npc-behavior.js reads takeRestoredHostility).
 * A change made this session wins. No event is emitted here: the NPC's
 * behavior announces a restored hostile once its sprite exists.
 * @param {Object} saved - { npcId: { hostile: bool, ko: bool, hp?, maxHP? } }
 */
export function restoreHostility(saved) {
  if (!saved || typeof saved !== 'object') return 0;
  let restored = 0;
  for (const [npcId, entry] of Object.entries(saved)) {
    if (!npcId || !entry || typeof entry !== 'object') continue;
    if (hostilityRecord.has(npcId)) continue;
    const hostile = entry.hostile === true;
    const ko = entry.ko === true;
    const state = getNPCHostileState(npcId);
    state.isHostile = hostile;
    if (ko) {
      state.isKO = true;
      state.currentHP = 0;
      if (KO_FACINGS.has(entry.facing)) state.koFacing = entry.facing;
      // Carry the saved fall position back, so the re-export stays consistent (the
      // server does the actual placement from this same record). First fall wins.
      if (typeof entry.koRoom === 'string' && entry.koRoom &&
          Number.isFinite(entry.koX) && Number.isFinite(entry.koY)) {
        state.koRoom = entry.koRoom;
        state.koX = entry.koX;
        state.koY = entry.koY;
      }
    } else if (validSavedHP(entry)) {
      state.maxHP = entry.maxHP;
      state.currentHP = entry.hp;
    }
    recordHostility(npcId, state);
    restoredPending.set(npcId, { hostile, ko });
    restored++;
  }
  if (restored) console.log(`⚔️ Restored hostility for ${restored} NPC(s)`);
  return restored;
}

function validSavedHP(entry) {
  const { hp, maxHP } = entry;
  return Number.isFinite(hp) && Number.isFinite(maxHP) && hp > 0 && maxHP > 0 && hp <= maxHP;
}

/**
 * The saved entry for an NPC restored after a reload, once: { hostile, ko },
 * or null when nothing was restored for it. npc-behavior.js calls this when
 * the behavior is made, in place of its startHostile config.
 */
export function takeRestoredHostility(npcId) {
  const entry = restoredPending.get(npcId);
  if (!entry) return null;
  restoredPending.delete(npcId);
  // restoreHostility runs before any NPC registers, so it could not check nonCombatant; here the
  // NPC is known. A stale or forged hostile record comes back calm: no bar, no music, no chase.
  if ((entry.hostile || entry.ko) && isNPCNonCombatant(npcId)) {
    calmNonCombatant(npcId);
    return { ...entry, hostile: false, ko: false };
  }
  return entry;
}

/**
 * A nonCombatant NPC is never hostile and never knocked out. Clears a stale or forged restored
 * hostile or KO state (and the saved fall spot, so the NPC stands at its scenario spot) and re-records it.
 */
function calmNonCombatant(npcId) {
  const state = npcHostileStates.get(npcId);
  if (!state) return;
  state.isHostile = false;
  if (state.isKO) {
    state.isKO = false;
    state.currentHP = state.maxHP;
    delete state.koFacing;
    delete state.koRoom;
    delete state.koX;
    delete state.koY;
  }
  recordHostility(npcId, state);
}

/**
 * Save "calm" for an NPC that never turned hostile this session, so a reload does not
 * re-apply its startHostile config (a calm set while the NPC was still hidden, R3 m1).
 * No event. An NPC that already has a record keeps it.
 */
export function recordCalm(npcId) {
  if (!npcId || hostilityRecord.has(npcId)) return;
  hostilityRecord.set(npcId, { hostile: false, ko: false });
}

/**
 * Give a restored NPC its configured combat numbers (attackDamage, attackCooldown,
 * attackRange, maxHP). restoreHostility runs before any behavior exists, so the
 * state it builds carries the defaults; the behavior calls this once it has its
 * config, for every restored NPC (KO and calm included, which are never announced).
 * maxHP is the exception: it is not applied to a KO NPC, whose maxHP stays at the
 * default and whose HP stays 0, so do not trust getState(ko).maxHP.
 * Local only: nothing here is recorded or synced.
 */
export function applyRestoredStats(npcId, config, behavior) {
  const state = npcHostileStates.get(npcId);
  if (!state) return false;
  applyHostileStats(state, configuredHostileStats(npcId, config));
  if (!state.isKO) installWorkingHostile(npcId, { freshDial: true, behavior }); // the phase for the restored HP, silently
  return true;
}

/**
 * A restored hostile NPC's sprite now exists: tell the rest of the game, as
 * setNPCHostile does when an NPC turns, so its health bar, the threat music
 * and hostility eventMappings come back. Picks up the behavior's combat numbers
 * (attackDamage, maxHP, attackCooldown, attackRange), which weren't known when
 * the state was restored.
 */
export function announceRestoredHostile(npcId, config, behavior) {
  const state = npcHostileStates.get(npcId);
  if (!state || !state.isHostile || state.isKO) return false;
  applyHostileStats(state, configuredHostileStats(npcId, config));
  installWorkingHostile(npcId, { freshDial: true, behavior });
  // A reload restores it hostile without a turn: its reveal grace counts again from when its sprite appears,
  // so a restored foe does not swing the instant the player comes back into its room
  state.hostileSinceAt = hostileClockNow();
  window.eventDispatcher?.emit(CombatEvents.NPC_HOSTILE_CHANGED, { npcId, isHostile: true, restored: true });
  return true;
}

/** Scene time from the combat system (pauses with the game menu), else wall time: one clock for the grace stamp and its check. */
function hostileClockNow() {
  return window.npcCombat?.sceneNow?.() ?? Date.now();
}

function setNPCHostile(npcId, isHostile, config) {
  if (!npcId) {
    console.error('setNPCHostile: Invalid NPC ID');
    return false;
  }
  // A non-combatant is never hostile; turning it calm is harmless and still allowed
  if (isHostile && isNPCNonCombatant(npcId)) return refuseNonCombatantHostile(npcId);

  // Get or create state with config
  let state = npcHostileStates.get(npcId);
  if (!state) {
    // Combat numbers from the NPC's behavior.hostile (or the passed config):
    // attackDamage, maxHP, attackCooldown and attackRange (7.1e)
    state = createHostileState(npcId, configuredHostileStats(npcId, config));
    npcHostileStates.set(npcId, state);
  } else if (isHostile) {
    // A state can exist before the turn (any getState() call creates one with
    // defaults): turning hostile still applies the configured numbers (7.1f)
    applyHostileStats(state, configuredHostileStats(npcId, config));
  }

  // A calm set while the NPC is still pending its first reveal (startHostile, hidden at creation)
  // cancels that pending start and is saved, so neither the reveal nor a reload turns it hostile
  // (R4 m3). The behaviour's own setHostile does the same; this covers direct callers.
  if (!isHostile) {
    const pending = window.npcBehaviorManager?.getBehavior?.(npcId);
    if (pending?._startHostileOnReveal) {
      pending._startHostileOnReveal = false;
      recordCalm(npcId);
    }
  }

  const wasHostile = state.isHostile;
  state.isHostile = isHostile;
  // When it turned (scene time, the clock npc-combat.js canAttack reads): the start of hostile.revealGraceMs
  if (isHostile && !wasHostile) state.hostileSinceAt = hostileClockNow();
  if (!isHostile) removeFromKeepHostileList(npcId); // calmed through the story: no longer kept hostile across a Respawn
  if (isHostile) installWorkingHostile(npcId, { freshDial: true }); // a boss turning takes its phase, difficulty patch and dial now
  if (!isHostile) { // calm: an open wind-up is called off, which gives its attack token back (slice 5)
    window.npcCombat?.cancelAttack?.(npcId, 'phase');
    window.npcCombat?.clearHold?.(npcId);
    window.npcCombat?.clearBeat?.(npcId);
  }
  if (wasHostile !== isHostile) {
    recordHostility(npcId, state);
    // Save the turn soon rather than at the next 30 s sync, as a KO does, so a quit or
    // reload just after it cannot undo the fight. Debounced in StateSync, so several NPCs
    // turning together share one delta sync. Only a real change asks; a repeat set does not.
    window.stateSync?.requestSoon?.();
  }

  // A hostile turn while the NPC is still hidden (a mapping hid it, or its sprite is hidden)
  // is recorded but not announced: the threat cue would fire for nobody, and the reveal
  // (setNPCVisible) announces it again. Re-arm the pending start so the reveal shows its hostile health bar and
  // gives exactly one cue. A visible NPC is unchanged.
  if (isHostile && wasHostile !== isHostile) {
    // Attacked while walking out: he is on screen though already recorded hidden. End the walk
    // first (it records him shown again), so his turn is announced now.
    window.npcBehaviorManager?.endWalkOutIfHostile?.(npcId);
    const hiding = window.npcBehaviorManager?.getBehavior?.(npcId);
    if (window.npcManager?.isHiddenByMapping?.(npcId) || hiding?.sprite?.visible === false) {
      if (hiding) hiding._startHostileOnReveal = true;
      console.log(`⚔️ NPC ${npcId} hostile while hidden: recorded, announced at the reveal`);
      // A scene that brings the NPC in when it turns (a mapping that walks it in) cannot hear
      // npc_hostile_state_changed, which waits for the reveal. This separate event says only that
      // the turn happened; nothing in the engine listens to it.
      window.eventDispatcher?.emit('npc_hostile_while_hidden', { npcId, isHostile: true });
      return true;
    }
  }

  console.log(`⚔️ NPC ${npcId} hostile: ${wasHostile} → ${isHostile}`);

  // Emit event if state changed
  if (wasHostile !== isHostile && window.eventDispatcher) {
    console.log(`⚔️ Emitting NPC_HOSTILE_CHANGED for ${npcId} (isHostile=${isHostile})`);
    window.eventDispatcher.emit(CombatEvents.NPC_HOSTILE_CHANGED, {
      npcId,
      isHostile
    });
  } else if (wasHostile === isHostile) {
    console.log(`⚔️ State unchanged for ${npcId} (already ${wasHostile}), skipping event`);
  } else {
    console.warn(`⚔️ Event dispatcher not found, cannot emit NPC_HOSTILE_CHANGED`);
  }

  return true;
}

function isNPCHostile(npcId) {
  const state = npcHostileStates.get(npcId);
  return state ? state.isHostile : false;
}

function getNPCHostileState(npcId) {
  let state = npcHostileStates.get(npcId);
  if (!state) {
    state = createHostileState(npcId);
    npcHostileStates.set(npcId, state);
  }
  return state;
}

/**
 * An NPC with "koImmune": true in the scenario can't be hurt or knocked out
 * (the finale's story-critical NPCs). Player punches pass over it without
 * turning it hostile (player-combat.js), and damageNPC refuses it, so no
 * npc_ko, globalVarOnKO, taskOnKO or item drop can come from it.
 */
export function isNPCKOImmune(npcId) {
  return window.npcManager?.getNPC?.(npcId)?.koImmune === true;
}

/**
 * An NPC with "nonCombatant": true (a bed-bound patient, a child) is not a punch target at all:
 * the swing passes through it (player-combat.js skips it when it picks targets, so it also takes no
 * cleave share and does not block a hit on someone behind it), it can never turn hostile, and it
 * takes no damage, so no KO, drop or npc_attacked comes from it. Stronger than koImmune, which
 * still shrugs the punch off. Only a Boolean true counts.
 */
export function isNPCNonCombatant(npcId) {
  return window.npcManager?.getNPC?.(npcId)?.nonCombatant === true;
}

const warnedNonCombatant = new Set();
function refuseNonCombatantHostile(npcId) {
  if (!warnedNonCombatant.has(npcId)) {
    warnedNonCombatant.add(npcId);
    console.warn(`🕊️ NPC ${npcId} is nonCombatant - refusing to turn it hostile`);
  }
  return false;
}

/**
 * A boss held by hostile.wakeHoldGlobal (behavior.isWakeHeld) is dormant: it cannot be hurt or
 * knocked out, so a punch cannot skip the wave that holds it (the deep ones before Dagon).
 */
export function isNPCWakeHeld(npcId) {
  return window.npcBehaviorManager?.isWakeHeld?.(npcId) === true;
}

function damageNPC(npcId, amount) {
  if (isNPCNonCombatant(npcId)) {
    console.log(`🕊️ NPC ${npcId} is nonCombatant - no damage`);
    return false;
  }
  if (isNPCWakeHeld(npcId)) {
    console.log(`💤 NPC ${npcId} is held asleep - no damage`);
    return false;
  }
  if (isNPCKOImmune(npcId)) {
    console.log(`🛡️ NPC ${npcId} is koImmune - no damage`);
    return false;
  }
  const state = getNPCHostileState(npcId);
  if (!state) return false;

  if (state.isKO) {
    console.log(`NPC ${npcId} already KO`);
    return false;
  }

  const oldHP = state.currentHP;
  state.currentHP = Math.max(0, state.currentHP - amount);
  lastCrossing.delete(npcId);

  console.log(`NPC ${npcId} HP: ${oldHP} → ${state.currentHP}`);
  if (state.currentHP > 0) {
    recordHostility(npcId, state); // saved with hostility (7.1g)
    crossPhases(npcId, state, oldHP);
  }

  // Check for KO
  if (state.currentHP <= 0) {
    state.isKO = true;

    // Get NPC reference for death animation and server sync
    const npc = window.npcManager?.getNPC(npcId);
    const sprite = npc?._sprite || npc?.sprite;
    // The facing playNPCDeathAnimation reads below, saved with the KO
    if (sprite) {
      // A seated NPC gets off its seat now, before the position is read and before the death
      // animation lowers the origin. Left to the next behaviour tick, the unseat could come after
      // the first origin shift (its feet then read low, so the live body lies higher than the
      // reload puts it) or never (a frozen tick until the death animation turns the body off: the
      // body stays in the seated pose). isKO is already set, so unseatNPC stops the NPC where it sat.
      try {
        const koBehavior = window.npcBehaviorManager?.getBehavior?.(npcId);
        if (koBehavior?._seat || koBehavior?._seatMove) window.seating?.unseatNPC?.(koBehavior);
      } catch (e) { /* stays seated; the next tick unseats it */ }
      try { state.koFacing = getNPCDirection(npcId, sprite); } catch (e) { /* no facing */ }
      // Where it fell: the room it is physically standing in (not its home room, so
      // a cross-room KO comes back in the right room) and its world x,y (D5). First
      // fall wins: set only once.
      // Capture the body centre (the NPC's feet / world position), not the sprite
      // anchor. Every NPC's x,y is restored as its body centre on reload (npc-sprites
      // positions the body there), and roomIdAtFeet is documented to take the body
      // centre too, so the drop path (which uses body.center) and this capture now
      // resolve the same room and the body lands where it fell instead
      // of the sprite-anchor-to-body-centre offset higher (the 30 px cross-room gap).
      try { uncoverFallenBody(sprite, npc); } catch (e) { /* stays where it fell */ }
      const { x: koFx, y: koFy } = koFeet(sprite);
      if (state.koRoom === undefined && Number.isFinite(koFx) && Number.isFinite(koFy)) {
        try {
          const fellIn = roomIdAtFeet(koFx, koFy) || npc?.roomId || null;
          if (typeof fellIn === 'string' && fellIn) {
            state.koRoom = fellIn;
            state.koX = Math.round(koFx);
            state.koY = Math.round(koFy);
          }
        } catch (e) { /* no room */ }
      }
    }
    recordHostility(npcId, state);
    // Save the KO (npcHostility, globalVarOnKO) soon rather than at the next 30 s sync,
    // so a crash just after a fight keeps it. Asked for here, before the animation, drops
    // and listeners below, so a throw in any of them cannot cancel it. The sync is
    // debounced in StateSync (a timer), so it still carries the globalVarOnKO set below,
    // and several KOs in one fight share one delta sync.
    window.stateSync?.requestSoon?.();
    
    // Sync NPC KO state to server for persistence. The drop below waits for it: the server
    // accepts a drop outside the NPC's own room only once the KO is recorded. Retried with a
    // bounded backoff (review R3 m2), so one failed request does not lose the drop.
    let koSynced = null;
    // Under the scenario room: a walker's npc.roomId is the room it stands in, which the server
    // refuses for an NPC it does not list there (422)
    const koRoom = koHomeRoom(npcId);
    if (window.RoomStateSync && koRoom) {
      const post = () => postKo(koRoom, npcId);
      // Somebody out of an area not yet opened: the server meets them first. Nothing on screen waits.
      const meetFirst = async () => {
        const result = await window.firstEntry.meet(npcId);
        if (result === 'failed') return false;   // no answer: asked again on the retry delays
        if (result === 'met') koLanded(npcId);
        const answer = await post();
        if (answer === true) koLanded(npcId);
        return answer;
      };
      const unmet = window.firstEntry?.needsMeet?.(npcId, { anywhere: true }) === true;
      if (unmet) koAwaitingMeet.add(npcId);
      koSynced = withSyncRetries(unmet ? meetFirst : post, 'NPC KO state').catch(err => {
        console.error('Failed to sync NPC KO state to server:', err);
      });
      trackKoSync(npcId, koSynced);
    }
    
    // Play death animation and disable physics after it completes
    if (sprite) {
      // Disable collisions immediately so player can walk through
      if (sprite.body) {
        sprite.body.setVelocity(0, 0);
        // Disable all collision checks but keep body enabled for animation
        sprite.body.checkCollision.none = true;
        console.log(`💀 Disabled collisions for ${npcId}, starting death animation`);
      }
      
      // A KO mid stomp puts it back on its feet first: the death animation takes the origin as it finds it
      window.npcAreaAttacks?.cancel?.(npcId, sprite);
      playNPCDeathAnimation(npcId, sprite);
      
      // Disable physics body completely after death animation completes
      // Use animationcomplete event to ensure all frames play
      sprite.once('animationcomplete', (anim) => {
        console.log(`💀 Animation complete event fired for ${npcId}, anim key: ${anim.key}`);
        if (anim.key.includes('death') && sprite && sprite.body && !isGone(sprite)) {
          sprite.body.enable = false; // Disable physics body entirely
          console.log(`💀 Disabled physics body for ${npcId} after animation complete`);
        }
      });
    }

    // accusation.searchBody: the search spot goes on the body first, so the drops keep clear of it (body-search.js)
    window.bodySearch?.atKO?.(npcId);
    // Drop any items the NPC was holding
    dropNPCItems(npcId, koSynced);
    // A gated entry whose gate was already met drops now too: the KO sync answer named it
    // (koReleased, stored as koDropPending), so no room reload is needed (server trust S8, review R2 m3).
    if (koSynced) koSynced.then(() => redropPending(npcId)).catch(() => {});

    // Note: Item drops are synced to server in dropNPCItems via RoomStateSync

    // Play KO sounds: Wilhelm scream then body fall thud (a tide creature has no human scream: the thud only)
    if (window.soundManager) {
      if (window.npcManager?.getNPC?.(npcId)?.tideCreature !== true) window.soundManager.play('wilhelm_scream');
      window.soundManager.play('body_fall', { delay: 400 });
    }

    if (window.eventDispatcher) {
      window.eventDispatcher.emit(CombatEvents.NPC_KO, { npcId });
      // Also emit a specific event for this NPC so scenario event mappings can target it directly
      window.eventDispatcher.emit(`${CombatEvents.NPC_KO}:${npcId}`, { npcId });
    }

    // If the NPC config declares a globalVarOnKO, set that global variable now
    // so the debrief and other systems can track it regardless of whether the
    // player opens the agent 0x99 bark notification.
    const npcRef = window.npcManager?.getNPC(npcId);
    if (npcRef?.globalVarOnKO && window.gameState?.globalVariables) {
      const koVarName = npcRef.globalVarOnKO;
      const koOldValue = window.gameState.globalVariables[koVarName];
      window.gameState.globalVariables[koVarName] = true;
      if (window.npcConversationStateManager) {
        window.npcConversationStateManager.broadcastGlobalVariableChange(
          koVarName, true, 'npc_hostile_system'
        );
      }
      // Fire the game-wide event so eventMappings keyed on the global fire too
      window.eventDispatcher?.emit(`global_variable_changed:${koVarName}`, {
        name: koVarName, value: true, oldValue: koOldValue
      });
      console.log(`🌐 Set global variable ${npcRef.globalVarOnKO} = true (NPC ${npcId} KO'd)`);
    }

    // If the NPC config declares a taskOnKO, auto-complete that task so the
    // objective system doesn't get stuck waiting for a conversation that can't happen.
    if (npcRef?.taskOnKO && window.eventDispatcher) {
      window.eventDispatcher.emit('task_completed_by_npc', {
        taskId: npcRef.taskOnKO,
        npcId: npcId
      });
      console.log(`📋 Auto-completed task ${npcRef.taskOnKO} (NPC ${npcId} KO'd)`);
    }

  }

  return true;
}

/**
 * A hit that took a boss below one or more of its phase thresholds (never a KO hit): for each phase entered, in order,
 * install its numbers, call off a ring wind-up, let a committed melee swing resolve with the stats it started with, and
 * start the beat now or, for that swing, when it resolves, after any earned stagger (npcCombat.phaseCrossed), then
 * announce it with `npc_phase:<id>` and `npc_phase:<id>:<n>`. The punch path reads takeCrossing(npcId) afterwards.
 */
function crossPhases(npcId, state, oldHP) {
  const behavior = window.npcBehaviorManager?.getBehavior?.(npcId);
  const base = behavior?.config?.hostileBase;
  if (!base || normalisePhases(base.phases).length === 0) return;
  const max = state.maxHP > 0 ? state.maxHP : 1;
  const before = phaseForFraction(base.phases, oldHP / max);
  const after = phaseForFraction(base.phases, state.currentHP / max);
  if (after <= before) return;
  // An NPC that never had a room entry installs now, reading the live dial once and storing it
  if (behavior._hostileDial === undefined) installWorkingHostile(npcId, { behavior });
  for (let p = before + 1; p <= after; p++) {
    const working = installWorkingHostile(npcId, { phase: p, behavior });
    window.npcCombat?.phaseCrossed?.(npcId, { tint: tintToNumber(working?.tint) });
    phaseLog.push({ npcId, phase: p, at: window.npcCombat?.sceneNow?.() ?? Date.now() });
    window.eventDispatcher?.emit?.(`npc_phase:${npcId}`, { npcId, phase: p });
    window.eventDispatcher?.emit?.(`npc_phase:${npcId}:${p}`, { npcId, phase: p });
  }
  lastCrossing.set(npcId, after);
}

// A knocked-out body must be seen. Its shape is a list of points round its feet: the lying picture's own
// pixels (koLyingShape), or a box where they cannot be read. Furniture and people drawn above it hide them.
const KO_BODY_W = 48, KO_BODY_H = 20, KO_BODY_DROP = 12;
const KO_SEEN_SHARE = 0.05, KO_MOVE_MAX = 96, KO_DOOR_CLEAR = 48, KO_PERSON_CLEAR = 32, KO_SAMPLE = 4;

const KO_BOX_SHAPE = [];
for (let i = 0; i < 12; i++) {
  for (let j = 0; j < 5; j++) {
    KO_BOX_SHAPE.push({ x: ((i + 0.5) / 12 - 0.5) * KO_BODY_W, y: KO_BODY_DROP + ((j + 0.5) / 5 - 0.5) * KO_BODY_H });
  }
}

const koHides = (o, x, y) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h && (!o.hit || o.hit(x, y));

/** The share (0 to 1) of a body lying at `feet` hidden by what is drawn above `depth`. Pure. */
export function koCoveredShare(feet, depth, covers, shape = KO_BOX_SHAPE) {
  const above = covers.filter(o => o.depth > depth);
  let covered = 0;
  for (const p of shape) {
    if (above.some(o => koHides(o, feet.x + p.x, feet.y + p.y))) covered++;
  }
  return covered / shape.length;
}

/**
 * Where a body that cannot be seen whole should lie instead, or null to leave it. Of the `cells` within
 * KO_MOVE_MAX that show all of it: in front of what hid it, then beside, then behind; nearest first. With
 * none, the cell that shows most, if more than where it fell. A cell where the body would not lie over
 * any of `usable` (floor items and other things the player can use) goes before one where it would.
 * depthOffset is depth minus feet y. Pure.
 */
export function koUncoveredSpot(feet, depthOffset, covers, cells, shape = KO_BOX_SHAPE, usable = []) {
  const depth = feet.y + depthOffset;
  const now = koCoveredShare(feet, depth, covers, shape);
  if (now <= KO_SEEN_SHARE) return null;
  const hiding = covers.filter(o => o.depth > depth && shape.some(p => koHides(o, feet.x + p.x, feet.y + p.y)));
  const left = Math.min(...hiding.map(o => o.x)), right = Math.max(...hiding.map(o => o.x + o.w));
  const front = Math.max(...hiding.map(o => o.depth));
  const rank = (c) => {
    const drawnInFront = c.y + depthOffset >= front;
    const alongside = c.x + KO_BODY_W / 2 <= left || c.x - KO_BODY_W / 2 >= right;
    if (drawnInFront) return alongside ? 1 : 0;
    return alongside && c.y + depthOffset >= front - KO_BODY_H * 2 ? 1 : 2;
  };
  const near = cells
    .map(c => ({ c, d: Math.hypot(c.x - feet.x, c.y - feet.y) }))
    .filter(e => e.d <= KO_MOVE_MAX)
    .map(e => ({ ...e, r: rank(e.c) }))
    .sort((a, b) => a.r - b.r || a.d - b.d);
  const hidesUsable = (c) => usable.some(o => o.depth < c.y + depthOffset && shape.some(p => koHides(o, c.x + p.x, c.y + p.y)));
  let seenOver = null, best = null, bestShare = now, clear = null, clearShare = now;
  for (const { c } of near) {
    const share = koCoveredShare(c, c.y + depthOffset, covers, shape);
    if (share <= KO_SEEN_SHARE) {
      if (!hidesUsable(c)) return c;
      seenOver ??= c;
      continue;
    }
    if (share < bestShare) { best = c; bestShare = share; }
    if (share < clearShare && !hidesUsable(c)) { clear = c; clearShare = share; }
  }
  return seenOver || clear || best;
}

/**
 * The opaque points of the frame the body will lie in (the death animation's last), as offsets from its
 * feet, lowered as playNPCDeathAnimation lowers it. Null when the picture cannot be read.
 */
export function koLyingShape(sprite, npcId, feet) {
  try {
    const textures = sprite.scene?.textures;
    const anim = sprite.scene?.anims?.get?.(`npc-${npcId}-death-${getNPCDirection(npcId, sprite)}`);
    const last = anim?.frames?.[anim.frames.length - 1];
    const frame = last?.frame;
    if (!textures?.getPixelAlpha || !frame) return null;
    const w = frame.realWidth ?? frame.width, h = frame.realHeight ?? frame.height;
    const sx = sprite.scaleX || 1, sy = sprite.scaleY || 1;
    const drop = Number.isFinite(sprite._koDropPx) && sprite.displayHeight > 0 ? sprite._koDropPx / sprite.displayHeight : 0.5;
    const originX = sprite.originX ?? 0.5, originY = (sprite.originY ?? 0.5) - drop;
    const shape = [];
    for (let fy = KO_SAMPLE / 2; fy < h; fy += KO_SAMPLE) {
      for (let fx = KO_SAMPLE / 2; fx < w; fx += KO_SAMPLE) {
        if (!(textures.getPixelAlpha(fx, fy, last.textureKey, last.textureFrame) > 0)) continue;
        shape.push({ x: sprite.x + (fx - originX * w) * sx - feet.x, y: sprite.y + (fy - originY * h) * sy - feet.y });
      }
    }
    return shape.length ? shape : null;
  } catch (e) { return null; }
}

/** A thing drawn in the world as a cover: its box, its depth and, where readable, its own pixels. */
function koCover(o, alphaAt) {
  if (!o || isGone(o) || o.active === false || o.visible === false) return null;
  const w = o.displayWidth ?? o.width ?? 0, h = o.displayHeight ?? o.height ?? 0;
  if (!(w > 0) || !(h > 0)) return null;
  return {
    x: o.x - (o.originX ?? 0.5) * w, y: o.y - (o.originY ?? 0.5) * h, w, h, depth: o.depth,
    hit: alphaAt && window.opaqueAt ? (x, y) => window.opaqueAt(o, x, y, alphaAt) : undefined
  };
}

/**
 * A knockout that would leave the body partly out of sight (under a desk): move it to floor the player can
 * reach in the same room, before the fall position is read and saved. The depth is worked out from where the
 * sprite is, not read: one stepping off a chair still has the seat's depth, which the next tick replaces.
 */
export function uncoverFallenBody(sprite, npc) {
  const feet = koFeet(sprite);
  const roomId = roomIdAtFeet(feet.x, feet.y) || npc?.roomId;
  const room = window.rooms?.[roomId];
  const pm = window.pathfindingManager;
  if (!room || !pm?.worldGrid) return false;
  // As NPCBehavior.updateDepth draws it now, and as updateNPCDepth draws it after a reload (the lower one)
  const pad = Number.isFinite(sprite._paddingBottom) ? sprite._paddingBottom : 6;
  const sized = Number.isFinite(sprite.displayHeight);
  const liveDepth = sized ? sprite.y + sprite.displayHeight / 2 - (pad - 6) + 0.5 : sprite.depth;
  const lowDepth = sized ? liveDepth - 6 : sprite.depth;
  if (!Number.isFinite(liveDepth)) return false;
  sprite.setDepth(liveDepth);
  const textures = sprite.scene?.textures;
  // Each pixel is read from its texture once: the search asks for the same ones over and over
  const read = new Map();
  const alphaAt = textures?.getPixelAlpha ? (x, y, key, frame) => {
    const at = `${key}|${frame}|${Math.floor(x)}|${Math.floor(y)}`;
    if (!read.has(at)) read.set(at, textures.getPixelAlpha(x, y, key, frame));
    return read.get(at);
  } : null;
  const people = Object.values(window.rooms).flatMap(r => r?.npcSprites || [])
    .filter(o => o !== sprite && o && !isGone(o) && o.visible !== false);
  const covers = [...Object.values(room.objects || {}), ...people].map(o => koCover(o, alphaAt)).filter(Boolean);
  const shape = koLyingShape(sprite, npc?.id, feet) || KO_BOX_SHAPE;
  const depthOffset = lowDepth - feet.y;
  if (koCoveredShare(feet, lowDepth, covers, shape) <= KO_SEEN_SHARE) return false;
  // Flood from the player, so a spot shut in behind furniture is never picked
  const player = window.player;
  const from = player?.body?.center || player || feet;
  const floor = roomFloorRect(room);
  const doors = Object.values(window.rooms).flatMap(r => r?.doorSprites || []);
  const others = [player, ...people].filter(Boolean).map(o => (o === player ? from : koFeet(o)));
  const clearOf = (c, list, gap) => list.every(o => Math.hypot(o.x - c.x, o.y - c.y) >= gap);
  const cells = koReachableCells({ x: from.x, y: from.y }, {
    grid: pm.worldGrid,
    bounds: pm.worldGridBounds,
    maxDist: Math.hypot(from.x - feet.x, from.y - feet.y) + 256
  }).filter(c => roomIdAtFeet(c.x, c.y, window.rooms, 0) === roomId &&
    (!floor || (c.x >= floor.left && c.x <= floor.right && c.y >= floor.top && c.y <= floor.bottom)) &&
    clearOf(c, doors, KO_DOOR_CLEAR) && clearOf(c, others, KO_PERSON_CLEAR));
  const usable = Object.values(room.objects || {}).filter(o => o?.interactable).map(o => koCover(o, alphaAt)).filter(Boolean);
  const spot = koUncoveredSpot(feet, depthOffset, covers, cells, shape, usable);
  if (!spot) return false;
  sprite.setPosition(sprite.x + spot.x - feet.x, sprite.y + spot.y - feet.y);
  sprite.setDepth(liveDepth + spot.y - feet.y);
  const body = sprite.body;
  if (body?.reset) {
    body.reset(sprite.x, sprite.y);
    // reset() leaves the body at the sprite's corner until the next step; the drops read its centre now
    body.position?.set?.(spot.x - body.width / 2, spot.y - body.height / 2);
    body.updateCenter?.();
  }
  return true;
}

/**
 * The KO capture point: the body-collider centre (the feet), worked out from the sprite's
 * transform and the body's offset and size, the frame npc-sprites.js restores x,y in. Not
 * body.center read raw: Phaser 3.60's body.reset() (a nudge onto a walkable cell, the snap home)
 * leaves it at the sprite's top-left plus half the body until the next physics step, about 66 px
 * above the feet of a stock 80 px NPC, and a KO in that window would be stored that far north.
 * Falls back to body.center, then the sprite anchor, when the transform fields are missing.
 */
export function koFeet(sprite) {
  const b = sprite?.body;
  if (b && b.offset && Number.isFinite(b.offset.x) && Number.isFinite(b.offset.y) &&
      Number.isFinite(b.width) && Number.isFinite(b.height) &&
      Number.isFinite(sprite.displayOriginX) && Number.isFinite(sprite.displayOriginY)) {
    const sx = Number.isFinite(sprite.scaleX) ? sprite.scaleX : 1;
    const sy = Number.isFinite(sprite.scaleY) ? sprite.scaleY : 1;
    return {
      x: sprite.x + (b.offset.x - sprite.displayOriginX) * sx + b.width / 2,
      y: sprite.y + (b.offset.y - sprite.displayOriginY) * sy + b.height / 2
    };
  }
  const c = b?.center;
  if (Number.isFinite(c?.x) && Number.isFinite(c?.y)) return { x: c.x, y: c.y };
  return { x: sprite?.x, y: sprite?.y };
}

/**
 * Play death animation for NPC
 * @param {string} npcId - The NPC ID
 * @param {Phaser.GameObjects.Sprite} sprite - The NPC sprite
 */
function playNPCDeathAnimation(npcId, sprite) {
  if (!sprite || !sprite.scene) {
    console.warn(`⚠️ Cannot play death animation - invalid sprite for ${npcId}`);
    return;
  }

  // Get NPC's current facing direction
  const direction = getNPCDirection(npcId, sprite);
  
  // Build death animation key: npc-{npcId}-death-{direction}
  const deathAnimKey = `npc-${npcId}-death-${direction}`;
  
  if (sprite.scene.anims.exists(deathAnimKey)) {
    // Stop any current animation first
    if (sprite.anims.isPlaying) {
      sprite.anims.stop();
    }
    
    // Store original origin for restoration
    const originalOriginY = sprite.originY;
    
    // Add animation update listener to progressively shift visual display downward
    sprite.on('animationupdate', (anim, frame) => {
      if (anim.key === deathAnimKey) {
        // Calculate progress through animation (0 to 1)
        const totalFrames = anim.getTotalFrames();
        const currentFrame = frame.index;
        const progress = currentFrame / totalFrames;
        
        // Shift sprite's visual display downward by adjusting origin
        // This moves the texture down without changing sprite.y (keeps depth constant)
        // Decrease originY by ~0.5 to shift texture down by half sprite height (~40px for 80px sprite)
        const originOffset = progress * (Number.isFinite(sprite._koDropPx) && sprite.displayHeight > 0 ? sprite._koDropPx / sprite.displayHeight : 0.5);
        // (same rule as koOriginShiftFor in npc-direction.js; inlined to keep this module's imports unchanged)
        sprite.setOrigin(sprite.originX, originalOriginY - originOffset);
      }
    });
    
    // Clean up listener when animation completes
    sprite.once('animationcomplete', (anim) => {
      if (anim.key === deathAnimKey) {
        sprite.off('animationupdate');
        // Origin stays shifted - defeated body appears lower visually but sprite.y unchanged
        // Depth remains constant, naturally rendering behind standing characters at same Y
      }
    });
    
    sprite.play(deathAnimKey);
    console.log(`💀 Playing NPC death animation: ${deathAnimKey}`);
  } else {
    console.warn(`⚠️ Death animation not found: ${deathAnimKey}`);
  }
}

/**
 * Drop items around a defeated NPC
 * Items land on walkable floor round the body (koDropSpots), spread apart and clear
 * of furniture where possible.
 * Physics launches are intentionally avoided: when an NPC dies near a wall or
 * furniture, velocity-based drops collide with geometry and leave items in
 * unreachable positions. Instead each item is placed at a small static offset
 * so multiple drops are visually distinguishable while remaining pickupable.
 * @param {string} npcId - The NPC that was defeated
 */
// Review R3 m2: a KO sync or a KO drop that fails is tried again after each of these delays,
// then given up. Bounded: at most four requests per KO sync and per dropped item, nothing queued
// beyond them, nothing saved. The server makes a repeated drop a no-op, and a reload lists any
// drop that never landed (koDropPending) so it is sent again.
export const SYNC_RETRY_DELAYS_MS = [500, 1500, 4000];
let retryWait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Test seam: replace the wait between retries. Returns the previous one. */
export function setRetryWait(fn) {
  const prev = retryWait;
  retryWait = fn;
  return prev;
}

/** The answer room-state-sync.js gives a definite refusal (its SYNC_REFUSED; review R4 n1). */
export const SYNC_REFUSED = 'refused';

/**
 * Calls `send` (a function returning a promise of true on success) until it answers true or the
 * delays run out. A thrown error counts as a failure. A definite refusal (SYNC_REFUSED: a 4xx
 * such as "room not accessible" or "NPC not KO'd") is not retried (review R4 n1). Resolves to
 * true on success, false otherwise.
 */
export async function withSyncRetries(send, what = 'sync', delays = SYNC_RETRY_DELAYS_MS) {
  for (let attempt = 0; ; attempt++) {
    let answer = false;
    try {
      answer = await send();
    } catch (err) {
      console.warn(`${what} request failed:`, err);
    }
    if (answer === true) return true;
    if (answer === SYNC_REFUSED) {
      console.warn(`${what}: refused by the server, not retried`);
      return false;
    }
    if (attempt >= delays.length) {
      console.error(`${what}: gave up after ${attempt + 1} attempts`);
      return false;
    }
    await retryWait(delays[attempt]);
  }
}

/**
 * Review R3 m2: after a reload, drop again the held items of a KO'd NPC that the server says
 * never reached a room or the player (`koDropPending`, from GET /room). Called by
 * npc-sprites.js once the KO'd sprite is laid down. Returns the number of items dropped.
 */
function redropPending(npcId) {
  const npc = window.npcManager?.getNPC(npcId);
  const pending = Array.isArray(npc?.koDropPending) ? npc.koDropPending.filter(id => typeof id === 'string') : [];
  if (!npc || pending.length === 0 || !isNPCKO(npcId)) return 0;
  // An entry whose give is awaiting the server is skipped by the drop; it stays named so that a
  // refused give (redropAfterRefusedGive) still knows the server freed it.
  const inFlight = (id) => (npc.itemsHeld || []).some(i => i && i.id === id && window.NPCGameBridge?.isGiveInFlight?.(i));
  npc.koDropPending = pending.filter(inFlight);
  return dropNPCItems(npcId, null, pending);
}

/**
 * Server trust S8 follow-up: a give that was awaiting the server while its NPC was knocked out stayed
 * out of the KO drop (dropNPCItems skips an in-flight entry). When that give is refused the entry is
 * still in itemsHeld with nobody to hand it over, so settle it to the state the KO leaves: an entry the
 * KO frees (no gate, or koDrop) goes to the floor now, and one the server's KO answer already named
 * (koDropPending) goes too. A gated entry the server has not freed stays with its giver, where a
 * re-ask can still reach it. Returns the number of items dropped.
 */
function redropAfterRefusedGive(npcId, item) {
  const npc = window.npcManager?.getNPC(npcId);
  if (!npc || !item || !isNPCKO(npcId) || !Array.isArray(npc.itemsHeld) || !npc.itemsHeld.includes(item)) return 0;
  const freed = !item.giveRequires || item.koDrop === true;
  const named = Array.isArray(npc.koDropPending) && npc.koDropPending.includes(item.id);
  if (!freed && !named) return 0;
  if (named) npc.koDropPending = npc.koDropPending.filter(id => id !== item.id);
  return dropNPCItems(npcId, pendingKoSyncs.get(npcId) || null, [item.id]);
}

/**
 * The texture a dropped held item is drawn with. The same order as a reload (rooms.js draws a
 * stored object from `sprite || type`), so the drop looks the same before and after: the item's
 * own sprite, then its texture field, then its type's default picture. 'key' only when none of
 * them is a loaded texture (a USB stick used to show the key picture until a reload).
 */
export function dropTextureFor(item, exists) {
  const candidates = [item?.sprite, item?.texture, item?.type];
  for (const raw of candidates) {
    // A found note drawn with notes5 shows its loose sheet, as the room and the tray do
    const key = foundNotePictureKey(raw, item, globalThis.window?.gameScenario);
    if (typeof key === 'string' && key && exists(key)) return key;
  }
  return 'key';
}

/**
 * Where a KO'd NPC's items land (UX pass, 2026-11-12; backlog "KO item drops land on
 * top of each other"). The old 8 px ring put every item on the body, often under the
 * desk or chair the NPC fell by, where the player could not see it. Each spot here:
 *  - is a cell the player can walk to from the body without leaving the room
 *    (`reachable`, from koReachableCells: a flood fill over the world grid), so it is
 *    never inside a wall or furniture body, on the far side of a wall, in the next
 *    room or in a walled-off pocket (code review R2 M1);
 *  - is at least MIN_GAP from the body and from every other drop, when there is room;
 *  - draws clear of the shown room objects (obstacles: {x, y, w, h} rects), so a desk
 *    top or a chair does not hide it, when such a spot exists within reach: clear ring
 *    spots first, then any clear reached cell, and only then a hidden one (a desk top is
 *    often drawn over walkable floor).
 * With too few reached cells for the gap (a narrow corridor, many items), the rest
 * stack on the nearest reached cells. With no grid at all (`reachable` null or empty)
 * every item lands on the body, a few px apart, since nothing else is known to be safe.
 * Returns the centre of each spot; the caller places a sprite of size (w, h) there.
 * Pure, so it is tested in node.
 */
export const KO_DROP_MIN_GAP = 32;
export const KO_DROP_RADII = [KO_DROP_MIN_GAP, KO_DROP_MIN_GAP * 1.5, KO_DROP_MIN_GAP * 2, KO_DROP_MIN_GAP * 3];
const KO_DROP_ANGLES = [90, 45, 135, 0, 180, 270, 225, 315]; // below the body first, then round
const KO_DROP_BESIDE_MARGIN = 8; // room for the snap to an 8 px world cell

/**
 * Where a fallen body is drawn: {x, y, w, h} in world pixels. The fall draws the frame lower
 * (40 px for a stock 80 px cell, sprite._koDropPx for a large atlas) and the lying figure fills
 * about the middle 70% of the width, from 43% to 80% of the height (measured on the death frames).
 * sprite.x/y do not move with the fall, so this holds before, during and after it.
 */
export function koBodyRect(sprite) {
    const w = sprite?.displayWidth || 80, h = sprite?.displayHeight || 80;
    const drop = Number.isFinite(sprite?._koDropPx) ? sprite._koDropPx : h * 0.5;
    return { x: sprite.x - w * 0.35, y: sprite.y - h / 2 + h * 0.43 + drop, w: w * 0.7, h: h * 0.37 };
}

/** The drawn bodies of everyone knocked out, with their depth. */
function fallenBodies(isKO) {
    const bodies = [];
    for (const room of Object.values(window.rooms || {})) {
        for (const s of room?.npcSprites || []) {
            if (!s || s.visible === false || !isKO(s.npcId)) continue;
            bodies.push({ ...koBodyRect(s), depth: s.depth || 0 });
        }
    }
    return bodies;
}

/**
 * Draw every takeable room object that touches a fallen body above that body, so a drop beside
 * it (or one with nowhere else to go) is never hidden under it. Worked out from what is on screen,
 * so it runs after a drop and again when a reload builds the room (core/rooms.js).
 */
export function liftDropsAboveBodies(isKO = isNPCKO) {
    const bodies = fallenBodies(isKO);
    if (bodies.length === 0) return;
    for (const room of Object.values(window.rooms || {})) {
        for (const o of Object.values(room?.objects || {})) {
            if (!o?.takeable || isGone(o) || typeof o.setDepth !== 'function') continue;
            const w = o.displayWidth ?? o.width ?? 0, h = o.displayHeight ?? o.height ?? 0;
            const x = o.x - (o.originX ?? 0.5) * w, y = o.y - (o.originY ?? 0.5) * h;
            for (const b of bodies) {
                if (x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y && !(o.depth > b.depth)) {
                    o.koLiftDepth = b.depth + 0.1;
                    o.setDepth(o.koLiftDepth);
                }
            }
        }
    }
}

export function koDropSpots(feet, count, { reachable = null, obstacles = [], bodies = [], own = null, size = { w: 32, h: 32 }, skipAngles = null } = {}) {
  const gap = KO_DROP_MIN_GAP;
  const spots = [];
  const d2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const far = (p, q, d) => d2(p, q) >= d * d;
  const misses = (p, rects) => {
    const r = { x: p.x - size.w / 2, y: p.y - size.h / 2, w: size.w, h: size.h };
    return !rects.some(o => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
  };
  const clear = (p) => misses(p, obstacles);
  const cells = Array.isArray(reachable) ? reachable : [];
  if (cells.length === 0) {
    // Nothing is known to be walkable: on the body, a few px apart so each shows
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(count, 1)) * Math.PI * 2 + Math.PI / 2;
      const r = count > 1 ? 4 : 0;
      spots.push({ x: Math.round(feet.x + Math.cos(a) * r), y: Math.round(feet.y + Math.sin(a) * r) });
    }
    return spots;
  }
  // Ring points snapped to the nearest reached cell (within about one cell of the point)
  const snap = (list, raw) => {
    let best = null, bestD = 12 * 12;
    for (const c of cells) { const d = d2(c, raw); if (d <= bestD) { bestD = d; best = c; } }
    if (best && !list.includes(best)) list.push(best);
  };
  const candidates = [];
  for (const radius of KO_DROP_RADII) {
    for (const deg of KO_DROP_ANGLES) {
      if (skipAngles && skipAngles.includes(deg)) continue; // body-search.js: the slot facing the torso spot
      const a = deg * Math.PI / 180;
      snap(candidates, { x: feet.x + Math.cos(a) * radius, y: feet.y + Math.sin(a) * radius });
    }
  }
  // Level with the dropper's own body (every body when none is named), just off its left and
  // right ends. Every body in `bodies` is still kept off.
  const beside = [];
  for (const b of own ? [own] : bodies) {
    const y = b.y + b.h / 2, off = size.w / 2 + KO_DROP_BESIDE_MARGIN;
    snap(beside, { x: b.x + b.w + off, y });
    snap(beside, { x: b.x - off, y });
  }
  const byDistance = [...cells].sort((p, q) => d2(p, feet) - d2(q, feet));
  const pick = (list, needClear, minGap, offBody = false) => {
    for (const c of list) {
      if (spots.length >= count) return;
      if (spots.includes(c)) continue;
      if (minGap > 0 && !far(c, feet, minGap * 0.75)) continue;
      if (!spots.every(s => far(c, s, minGap))) continue;
      if (needClear && !clear(c)) continue;
      if (offBody && !misses(c, bodies)) continue;
      spots.push(c);
    }
  };
  if (bodies.length) {                // clear floor beside the body, then anywhere off it
    pick(beside, true, gap, true);
    pick(candidates, true, gap, true);
    pick(byDistance, true, gap, true);
  }
  pick(candidates, true, gap);
  pick(byDistance, true, gap);        // clear floor off the rings, before any hidden spot
  pick(candidates, false, gap);
  pick(byDistance, false, gap);       // off the rings, e.g. along a corridor
  pick(byDistance, false, gap / 2);   // tighter
  // Last resort: stack on the nearest reached cells, one 8 px cell apart, then on top
  for (let i = 0; spots.length < count; i++) {
    const c = byDistance[i % byDistance.length];
    if (i < byDistance.length && spots.includes(c)) continue;
    spots.push(c);
  }
  return spots.map(c => ({ x: Math.round(c.x), y: Math.round(c.y) }));
}

/**
 * The back walls drawn over a room's floor: the top two rows (64 px) of every room that
 * starts further down and overlaps it (a southern neighbour stacks 64 px up). The floor
 * under them is walkable, but a drop there can't be seen. Taken from every room's position,
 * built or not, so a neighbour loaded later does not cover the drop. A room whose north
 * side is open has no wall tiles there. Returns [{x, y, w, h}].
 */
export function koWallCovers(roomId, positions, dimensions, scenarioRooms) {
  const own = positions?.[roomId], size = dimensions?.[roomId];
  if (!own || !size) return [];
  const covers = [];
  for (const [id, pos] of Object.entries(positions)) {
    const dim = dimensions[id];
    if (id === roomId || !dim || !(pos.y > own.y) || pos.y >= own.y + size.heightTiles * 32) continue;
    if (scenarioRooms?.[id]?.outdoor?.openSides?.includes('north')) continue;
    const x = Math.max(pos.x, own.x), right = Math.min(pos.x + dim.widthTiles * 32, own.x + size.widthTiles * 32);
    if (right > x) covers.push({ x, y: pos.y, w: right - x, h: 64 });
  }
  return covers;
}

/**
 * The cells where a dropped picture shows: at most its bottom quarter behind a back wall.
 * With none, every cell is kept, since a hidden drop beats one on no known floor.
 */
export function koSeenCells(cells, covers) {
  const seen = cells.filter(c => !covers.some(w => c.x >= w.x && c.x <= w.x + w.w && c.y > w.y - 8 && c.y < w.y + w.h));
  return seen.length ? seen : cells;
}

/**
 * The world-grid cells a KO drop may use (code review R2 M1): a 4-way flood fill from
 * the body's cell over walkable cells (grid value 0), out to maxDist px from the feet,
 * keeping only cells inRoom(x, y) accepts (the room the NPC fell in). Walls and
 * furniture stop the fill, so a cell behind a wall or in an enclosed pocket is never
 * reached, and a door gap into the next room is cut off by inRoom.
 * floor (optional, roomFloorRect's {left, right, top, bottom}) bounds the fill as well
 * (code review R3 m1): the room's map rectangle includes its side wall tiles, and the
 * strip of a side wall tile behind its collision box reads as walkable, so without it a
 * body inside the wall's strip could fill a sealed column behind the wall. The start is
 * also pulled onto the floor first, so such a body starts from the floor beside it.
 * bounds is the pathfinder's {minX, minY, cols, rows, step}. Returns cell centres,
 * nearest first in fill order. Pure, so it is tested in node.
 */
export function clampToFloor(p, floor) {
  if (!p || !floor) return p;
  return {
    x: Math.min(Math.max(p.x, floor.left), floor.right),
    y: Math.min(Math.max(p.y, floor.top), floor.bottom)
  };
}
export function koReachableCells(feet, { grid, bounds, maxDist = KO_DROP_RADII[KO_DROP_RADII.length - 1] + KO_DROP_MIN_GAP, inRoom: inRoomId = () => true, floor = null } = {}) {
  if (!grid || !bounds || !feet) return [];
  const { minX, minY, cols, rows, step } = bounds;
  const onFloor = (x, y) => !floor || (x >= floor.left && x <= floor.right && y >= floor.top && y <= floor.bottom);
  const inRoom = (x, y) => onFloor(x, y) && inRoomId(x, y);
  const centre = (cx, cy) => ({ x: minX + cx * step + step / 2, y: minY + cy * step + step / 2 });
  const ok = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols && cy < rows && grid[cy]?.[cx] === 0;
  const within = (p) => (p.x - feet.x) ** 2 + (p.y - feet.y) ** 2 <= maxDist * maxDist;
  feet = clampToFloor(feet, floor);
  let sx = Math.floor((feet.x - minX) / step), sy = Math.floor((feet.y - minY) / step);
  if (!ok(sx, sy) || !inRoom(centre(sx, sy).x, centre(sx, sy).y)) {
    // The body's own cell is often blocked (clearance by a wall or desk): start from the
    // nearest walkable in-room cell next to it, never more than two cells away
    let found = null, bestD = Infinity;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const cx = sx + dx, cy = sy + dy;
      if (!ok(cx, cy)) continue;
      const c = centre(cx, cy);
      if (!inRoom(c.x, c.y)) continue;
      const d = (c.x - feet.x) ** 2 + (c.y - feet.y) ** 2;
      if (d < bestD) { bestD = d; found = [cx, cy]; }
    }
    if (!found) return [];
    [sx, sy] = found;
  }
  const seen = new Set([sy * cols + sx]);
  const queue = [[sx, sy]];
  const out = [];
  for (let qi = 0; qi < queue.length; qi++) {
    const [cx, cy] = queue[qi];
    out.push(centre(cx, cy));
    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
      const k = ny * cols + nx;
      if (seen.has(k) || !ok(nx, ny)) continue;
      seen.add(k);
      const c = centre(nx, ny);
      if (!within(c) || !inRoom(c.x, c.y)) continue;
      queue.push([nx, ny]);
    }
  }
  return out;
}

function dropNPCItems(npcId, afterSync = null, onlyIds = null) {
  const npc = window.npcManager?.getNPC(npcId);
  let sprite = npc?._sprite || npc?.sprite;
  if (npc && !sprite && npc.roomId) {
    sprite = window.rooms?.[npc.roomId]?.npcSprites?.find(s => s.npcId === npcId);
  }
  if (!npc || !npc.itemsHeld || npc.itemsHeld.length === 0) {
    return 0;
  }
  // A re-drop after a reload drops only the items still owed (review R3 m2)
  // A gated entry (giveRequires, no koDrop) stays with the NPC on a KO: the server refuses its room
  // add until the gate is met. When it is met the KO sync answer names it (koReleased, review R2 m3),
  // and after a reload koDropPending does.
  // An entry whose give to the player is awaiting the server stays out of the drop: that give
  // splices it from itemsHeld on success (it lands in the tray, once). If the give fails the NPC
  // still holds it, so a later drop (a re-drop after reload, or another KO) places it on the floor.
  // Reached through window so this module needs no import of the bridge.
  const inFlight = (i) => !!(i && window.NPCGameBridge?.isGiveInFlight?.(i));
  const toDrop = (Array.isArray(onlyIds)
    ? npc.itemsHeld.filter(i => i && onlyIds.includes(i.id))
    : npc.itemsHeld.filter(i => !(i && i.giveRequires && i.koDrop !== true))
  ).filter(i => !inFlight(i));
  if (toDrop.length === 0) return 0;

  // A needs-carried object (NPC_CARRIED_ITEMS_PLAN.md) is not a scenario gift: its live
  // sprite still exists, and the server holds the carry in npcCarry. It must end as a KO
  // put-down (ko_drop_carried: clears npcCarry, lands it once), never as the generic
  // npc_defeated add that would duplicate it (review R1 M1). Handled separately below.
  const carriedDrop = toDrop.filter(i => i && i._needsCarried);
  const plainDrop = toDrop.filter(i => !(i && i._needsCarried));
  if (plainDrop.length === 0 && carriedDrop.length === 0) return 0;

  // Use the sprite we already have and find its room
  if (!sprite) {
    console.warn(`⚠️ Cannot drop items - no sprite found for NPC: ${npcId}`);
    return 0;
  }

  // The room the NPC fell in, not its home room: hostile NPCs follow the player
  // through doors, and a drop registered in another room can't be picked up
  // (the same-room rule refuses it). Fall back to the home room.
  const bc = sprite.body?.center;
  const fellIn = bc ? roomIdAtFeet(bc.x, bc.y, window.rooms) : null;
  const npcRoomId = fellIn || npc.roomId;

  if (!npcRoomId || !window.rooms?.[npcRoomId]) {
    console.warn(`Could not find room for NPC ${npcId}`);
    return 0;
  }

  const room = window.rooms[npcRoomId];
  const gameRef = window.game;

  // Spread the drops round the body on walkable floor, clear of furniture and at
  // least KO_DROP_MIN_GAP apart (koDropSpots), so each one can be seen and picked.
  // Bounded by the room's floor as well as its id (code review R3 m1): a body inside a side
  // wall's collision strip would otherwise reach the sealed column behind the wall. Its
  // feet are pulled onto the floor, so the rings and the no-grid stack land there too.
  // Only when the body is in that room: a body in no room keeps the home-room fallback
  // as before (review R3 n4, logged), rather than moving its drops to that room's floor.
  const floor = fellIn ? roomFloorRect(room) : null;
  const feet = clampToFloor(bc ? { x: bc.x, y: bc.y } : { x: sprite.x, y: sprite.y }, floor);

  // Only cells reached from the body inside this room (code review R2 M1): the world grid
  // spans every loaded room, so a plain nearest-walkable snap could land behind a wall.
  // Then only those the player can see: not under a southern neighbour's back wall.
  const pm = window.pathfindingManager;
  const covers = koWallCovers(npcRoomId, window.roomPositions, window.roomDimensions, window.gameScenario?.rooms);
  const reachable = koSeenCells(koReachableCells(feet, {
    grid: pm?.worldGrid,
    bounds: pm?.worldGridBounds,
    inRoom: (x, y) => roomIdAtFeet(x, y, window.rooms, 0) === npcRoomId,
    floor
  }), covers);
  // A carried object is put down at the body, or at the nearest seen cell if the body is under a wall
  const putDown = koSeenCells([feet, ...reachable], covers)[0];

  // End any needs-carry as a KO put-down into the room the NPC fell in, at the body
  // position: the needs world re-shows the carried sprite there and clears npcCarry
  // server-side, so the object is on the floor exactly once (review R1 M1).
  if (carriedDrop.length && window.npcNeedsSystem?.world?.koDropCarried) {
    try { window.npcNeedsSystem.world.koDropCarried(npcId, npcRoomId, putDown); } catch (e) {
      console.error('Failed to KO-drop carried item:', e);
    }
  }
  if (plainDrop.length === 0) {
    // Nothing else to place; clear only what was carried (koDropCarried already pruned itemsHeld).
    npc.itemsHeld = toDrop === npc.itemsHeld ? [] : npc.itemsHeld.filter(i => !toDrop.includes(i));
    return carriedDrop.length;
  }
  const obstacles = [];
  for (const o of Object.values(room.objects || {})) {
    if (!o || isGone(o) || o.active === false || o.visible === false || o === sprite) continue;
    const w = o.displayWidth ?? o.width ?? 0, h = o.displayHeight ?? o.height ?? 0;
    if (!(w > 0) || !(h > 0)) continue;
    obstacles.push({ x: o.x - (o.originX ?? 0.5) * w, y: o.y - (o.originY ?? 0.5) * h, w, h });
  }
  const spots = koDropSpots(feet, plainDrop.length, { reachable, obstacles, bodies: fallenBodies((id) => id === npcId || isNPCKO(id)), own: koBodyRect(sprite), skipAngles: window.bodySearch?.dropSkipAngles?.(npcId) || null });

  plainDrop.forEach((item, index) => {
    // Create actual Phaser sprite for the dropped item, drawn as a reload draws it
    // (dropTextureFor: its own sprite, then its type's picture, 'key' only as a last resort)
    const texture = dropTextureFor(item, (key) => gameRef.textures.exists(key));
    console.log(`💧 Dropping item: type="${item.type}", name="${item.name}", texture="${texture}"`);

    const spriteObj = gameRef.add.sprite(0, 0, texture);

    // Set origin to match standard object creation, then centre the picture on its spot
    spriteObj.setOrigin(0, 0);
    const spot = spots[index];
    const spawnX = Math.round(spot.x - (spriteObj.width || 32) / 2);
    const spawnY = Math.round(spot.y - (spriteObj.height || 32) / 2);
    spriteObj.x = spawnX;
    spriteObj.y = spawnY;
    
    // Create scenario data from the dropped item
    const droppedItemData = {
      ...item,
      type: item.type || 'dropped_item',
      name: item.name || 'Item',
      takeable: true,
      active: true,
      visible: true,
      interactable: true
    };
    
    // DEBUG: Log key properties if this is a key
    if (item.type === 'key') {
      console.log(`🔑 Dropped key "${item.name}":`, {
        source: 'npc-hostile.js dropNPCItems',
        item_opens_lock: item.opens_lock,
        item_keyPins: item.keyPins,
        droppedItemData_opens_lock: droppedItemData.opens_lock,
        droppedItemData_keyPins: droppedItemData.keyPins
      });
    }
    
    // Apply scenario properties to sprite
    spriteObj.scenarioData = droppedItemData;
    spriteObj.interactable = true;
    spriteObj.name = droppedItemData.name;
    // Use the item's scenario id so the room-state entry, pickup, flag-station
    // ownership and collect checks all see the original id (also after a reload).
    // Fall back to a generated unique id when the item has none.
    spriteObj.objectId = item.id || `dropped_${npcId}_${index}_${Date.now()}`;
    spriteObj.takeable = true;
    spriteObj.type = droppedItemData.type;
    
    // Copy over all properties from the item
    Object.keys(droppedItemData).forEach(key => {
      spriteObj[key] = droppedItemData[key];
    });
    
    spriteObj.roomId = npcRoomId; // after the copy: the room it fell in, whatever the item data says

    // IMPORTANT: Preserve texture information for inventory display
    // Phaser sprites have a complex texture object, but inventory expects
    // a simple object with a 'key' property (matching npc-game-bridge pattern)
    // Store both the original texture reference and a simple texture key object
    const phaserTexture = spriteObj.texture; // Preserve Phaser's texture object
    spriteObj.texture = {
      key: texture,  // Use the resolved texture name for inventory
      _phaserTexture: phaserTexture  // Keep reference to original Phaser texture
    };
    
    console.log(`💧 Dropped item sprite texture set: key="${spriteObj.texture.key}", name="${spriteObj.name}"`);
    
    // Make the sprite interactive
    spriteObj.setInteractive({ useHandCursor: true });
    
    // No physics launch — items are placed statically so they can never end up
    // inside wall or furniture geometry regardless of where the NPC died.

    // Set depth using the existing depth calculation method
    // depth = objectBottomY + 0.5
    const objectBottomY = spriteObj.y + (spriteObj.height || 0);
    const objectDepth = objectBottomY + 0.5;
    spriteObj.setDepth(objectDepth);
    
    // Update depth each frame to follow Y position
    const originalUpdate = spriteObj.update?.bind(spriteObj);
    spriteObj.update = function() {
      if (originalUpdate) originalUpdate();
      const newDepth = Math.max(this.y + (this.height || 0) + 0.5, this.koLiftDepth || 0);
      this.setDepth(newDepth);
    };
    
    // Store in room.objects
    if (!room.objects) room.objects = {};
    room.objects[spriteObj.objectId] = spriteObj;
    
    console.log(`💧 Dropped item ${droppedItemData.type} from ${npcId} at (${spawnX}, ${spawnY})`);
    
    // Sync dropped item to server for persistence
    if (window.RoomStateSync) {
      // Create item data for server (without Phaser-specific properties)
      const itemForServer = {
        id: spriteObj.objectId,
        type: droppedItemData.type,
        name: droppedItemData.name,
        texture: texture,
        x: spawnX,
        y: spawnY,
        // Room-relative tile position: this is what rooms.js uses to place the
        // object on reload (raw x/y are ignored), keeping the drop spot stable.
        position: room?.position ? {
          x: (spawnX - room.position.x) / 32,
          y: (spawnY - room.position.y) / 32
        } : undefined,
        takeable: true,
        interactable: true,
        scenarioData: droppedItemData
      };
      
      // Retried with a bounded backoff (review R3 m2); the server takes a repeat as a no-op
      Promise.resolve(afterSync).catch(() => {}).then(() => withSyncRetries(() => window.RoomStateSync.addItemToRoom(npcRoomId, itemForServer, {
        npcId: npcId,
        sourceType: 'npc_defeated',
        reportRefusal: true
      }), `Drop of ${itemForServer.id}`)).catch(err => {
        console.error('Failed to sync dropped item to server:', err);
      });
    }
  });

  liftDropsAboveBodies((id) => id === npcId || isNPCKO(id));

  // Clear the NPC's inventory (a re-drop clears only what it dropped; koDropCarried
  // already pruned any needs-carried items, so filter against the full toDrop)
  npc.itemsHeld = toDrop === npc.itemsHeld ? [] : npc.itemsHeld.filter(i => !toDrop.includes(i));
  return plainDrop.length + carriedDrop.length;
}

function isNPCKO(npcId) {
  const state = npcHostileStates.get(npcId);
  if (state?.isKO && isNPCNonCombatant(npcId)) calmNonCombatant(npcId); // a stale restored KO (sprites ask first)
  return state ? state.isKO : false;
}
