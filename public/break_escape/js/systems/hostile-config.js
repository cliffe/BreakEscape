// Pure hostile-config resolvers, moved out of npc-behavior.js and npc-hostile.js so the stats dump
// tool and later combat packets can import them without the engine. This file imports nothing: each
// function takes what it needs as an argument (deps), and the two engine files keep thin wrappers
// that pass the real COMBAT_CONFIG, resolveChaseRange, window state and evaluateGlobalCondition.

// The combat numbers a scenario can set per NPC in behavior.hostile (7.1e).
// Missing values fall back to combat-config.js in createHostileState.
// startHP (opt-in, owner pick lodge_solved_finale): the HP the NPC starts a fight with when that is below maxHP, so its
// health bar opens part-full ("starts weakened"). Ignored unless it is a positive number below maxHP.
export const HOSTILE_STAT_KEYS = ['attackDamage', 'maxHP', 'attackCooldown', 'attackRange', 'startHP'];

export const FIGHT_DIFFICULTIES = ['story', 'standard', 'hard'];

/** True for a raw behavior.hostile block that makes its NPC a fighter: any object without bystander: true. */
export function isAuthoredFighter(hostile) {
  return !!hostile && typeof hostile === 'object' && hostile.bystander !== true;
}

/**
 * True when the scenario has at least one NPC with a raw behavior.hostile object (an authored fight).
 * The live bootstrap scenario carries no room NPCs (each room's NPCs arrive with the room, through the lazy
 * loader), so loadedNpcs (the NPC manager's records so far) is read as well.
 */
export function scenarioAuthorsHostiles(scenario, loadedNpcs) {
  const lists = [];
  if (loadedNpcs && typeof loadedNpcs[Symbol.iterator] === 'function') lists.push([...loadedNpcs]);
  if (Array.isArray(scenario?.npcs)) lists.push(scenario.npcs);
  for (const room of Object.values(scenario?.rooms || {})) {
    if (Array.isArray(room?.npcs)) lists.push(room.npcs);
  }
  return lists.some(list => list.some(n => isAuthoredFighter(n?.behavior?.hostile)));
}

/**
 * The fight difficulty in force: the Story toggle first, then combat.fightDifficulty, then story when no
 * NPC authors a hostile block (every ca* episode and lab), else standard.
 * input: { storyToggle, scenarioValue, authorsHostiles }.
 */
export function resolveFightDifficulty({ storyToggle, scenarioValue, authorsHostiles } = {}) {
  if (storyToggle === true) return 'story';
  if (FIGHT_DIFFICULTIES.includes(scenarioValue)) return scenarioValue;
  return authorsHostiles ? 'standard' : 'story';
}

/** The HP a fresh (unhurt) NPC begins with: startHP when it is a positive number below maxHP, else maxHP. */
export function startingHP(maxHP, startHP) {
  return (typeof startHP === 'number' && startHP > 0 && startHP < maxHP) ? startHP : maxHP;
}

/**
 * The merged `hostile` block of an NPC's behavior config (the part of npc-behavior.js parseConfig
 * that builds it). deps: { combatConfig, resolveChaseRange }.
 */
export function parseHostileConfig(config, deps) {
  const { combatConfig, resolveChaseRange } = deps;
  return {
    // The raw scenario had a behavior.hostile object: an authored NPC. Without it the NPC is a bystander
    // (a calm NPC punched into a fight) and the fight difficulty dial leaves its numbers alone.
    // hostile.bystander: true keeps it one, so an untrained NPC can take a chase leash without turning into a fighter.
    authored: isAuthoredFighter(config.hostile),
    // attackDamage was written in the scenario (attackDamage below is 10 by default for everyone)
    attackDamageAuthored: typeof config.hostile?.attackDamage === 'number' && config.hostile.attackDamage > 0,
    startHostile: config.hostile?.startHostile || false,
    influenceThreshold: config.hostile?.influenceThreshold || -50,
    chaseSpeed: config.hostile?.chaseSpeed || 145,
    fleeSpeed: config.hostile?.fleeSpeed || 180,
    aggroDistance: config.hostile?.aggroDistance || 160,
    // An explicit 0 means no damage (a number >= 0 is kept); anything else is the default 10
    attackDamage: (typeof config.hostile?.attackDamage === 'number' && config.hostile.attackDamage >= 0) ? config.hostile.attackDamage : 10,
    // Optional per-NPC combat numbers (7.1e); undefined falls back to
    // combat-config.js in npc-hostile.js createHostileState
    maxHP: config.hostile?.maxHP,
    // Optional starting HP below maxHP (npc-hostile.js startingHP): the bar opens part-full
    startHP: config.hostile?.startHP,
    attackCooldown: config.hostile?.attackCooldown,
    attackRange: config.hostile?.attackRange,
    // Optional [{ condition, attackDamage, maxHP, ... }], first match wins
    // (npc-hostile.js configuredHostileStats; doom DB-J)
    statsWhen: Array.isArray(config.hostile?.statsWhen) ? config.hostile.statsWhen : undefined,
    // Optional wake hold: while this global is true the NPC does not wake or chase on aggroDistance, cannot be
    // hurt, and is sent back to its post (a boss that waits for its wave to be put down). Absent leaves every NPC as before.
    wakeHoldGlobal: typeof config.hostile?.wakeHoldGlobal === 'string' && config.hostile.wakeHoldGlobal.trim() ? config.hostile.wakeHoldGlobal.trim() : undefined,
    // Chase leash (7.1a), opt-in with leash: true: px from the
    // NPC's post, and whether it still follows the player out of
    // its room (npc-chase-leash.js). Unleashed NPCs ignore both.
    leash: config.hostile?.leash === true,
    chaseRange: resolveChaseRange(config.hostile?.chaseRange, combatConfig.npc.chaseRange),
    chaseAcrossRooms: config.hostile?.chaseAcrossRooms === true,
    // Opt-in calm-down (npc-chase-leash.js stepLeashCalm): ms the player must stay outside the leash
    // before this hostile NPC turns calm again and goes back to its post. Needs leash: true. 0 (absent) = never.
    calmAfterLeashMs: (typeof config.hostile?.calmAfterLeashMs === 'number' && config.hostile.calmAfterLeashMs > 0) ? config.hostile.calmAfterLeashMs : 0,
    // Room tether (npc-chase-leash.js): "stay" keeps it in its home room (no damage from a player outside it, and
    // the player's regen held outside while its fight is on); "follow" keeps a started chase through doors. Absent: undefined.
    roomTether: config.hostile?.roomTether === 'stay' || config.hostile?.roomTether === 'follow' ? config.hostile.roomTether : undefined,
    // With roomTether "follow": the NPC it fights beside; when that one is knocked out this one turns calm
    followsBoss: typeof config.hostile?.followsBoss === 'string' && config.hostile.followsBoss.trim() ? config.hostile.followsBoss.trim() : undefined,
    // A short on-screen tip on how to win, shown when its chase first starts (Tough: only after a lost attempt). Max 160 chars.
    fightTip: typeof config.hostile?.fightTip === 'string' && config.hostile.fightTip.trim()
      ? config.hostile.fightTip.trim().slice(0, 160).trimEnd() : undefined,
    pauseToAttack: config.hostile?.pauseToAttack !== undefined ? config.hostile.pauseToAttack : true,
    // How it fights (fight-styles.js): brawler (default), guarded,
    // slugger or cower
    fightStyle: typeof config.hostile?.fightStyle === 'string' ? config.hostile.fightStyle : undefined,
    // Opt-in telegraphed area attack (EP3, npc-area-attack.js): kept as authored and
    // range-checked there; undefined for every NPC without it
    areaAttack: config.hostile?.areaAttack && typeof config.hostile.areaAttack === 'object'
      ? { ...config.hostile.areaAttack } : undefined,
    // Combat plan keys: poise, staggerMs, guardReactivity and guardBreakAt are read; bossBar, keepDamageOnRespawn and
    // attacks are passed through as authored and not read here (bossBar, phases, byDifficulty and keptDamageLine are read by slice 7 elsewhere; later packets add the other readers). Absent stays undefined.
    poise: config.hostile?.poise,
    staggerMs: config.hostile?.staggerMs,
    // Reactive guard (slice 3): chance 0 to 1, and the strain that breaks a guard
    guardReactivity: config.hostile?.guardReactivity,
    guardBreakAt: config.hostile?.guardBreakAt,
    // Open hits and glancing hits (glancing-hits.js): a per-NPC punish window and a floor on the glancing scale
    // Opt-in cap (HP) on what a blocked hit from this NPC lets through; npc-combat.js blockedHit. Absent: undefined.
    blockChip: typeof config.hostile?.blockChip === 'number' && config.hostile.blockChip > 0 ? config.hostile.blockChip : undefined,
    openAfterSwingMs: config.hostile?.openAfterSwingMs,
    glanceFloor: config.hostile?.glanceFloor,
    bossBar: config.hostile?.bossBar,
    keepDamageOnRespawn: config.hostile?.keepDamageOnRespawn,
    // Stay hostile after the player's Respawn (default: calm, back at the post)
    keepHostileOnRespawn: config.hostile?.keepHostileOnRespawn,
    // Boss phases (hostile-phases.js): kept as authored. The resolver reads them; this parsed block stays the
    // untouched base (behavior.config.hostileBase) and the engine installs a working copy as config.hostile.
    phases: Array.isArray(config.hostile?.phases) ? config.hostile.phases : undefined,
    byDifficulty: config.hostile?.byDifficulty && typeof config.hostile.byDifficulty === 'object' && !Array.isArray(config.hostile.byDifficulty)
      ? config.hostile.byDifficulty : undefined,
    // The line the KO card shows when an NPC keeps its damage over a Respawn (the default; keepDamageOnRespawn: false opts out) and is still hurt (scenario text, not voiced)
    keptDamageLine: typeof config.hostile?.keptDamageLine === 'string' ? config.hostile.keptDamageLine : undefined,
    attacks: config.hostile?.attacks
  };
}

/**
 * The NPC's configured combat numbers: its behavior's hostile config first
 * (npc-behavior.js parseConfig), then the config passed to setNPCHostile.
 * Only positive numbers count (attackDamage also takes 0, meaning no damage); anything else is left out.
 * deps: { behaviorHostile (that parsed block, or undefined), globals, evaluateGlobalCondition, damageScale }.
 * damageScale (the fight difficulty's damage factor, default 1) scales only an authored attackDamage (min 1,
 * never HP). stats.bystander is true unless the NPC's raw config had a hostile block
 * (one with bystander: true still counts as none).
 */
export function configuredHostileStats(npcId, config, deps) {
  const fromBehavior = deps.behaviorHostile || {};
  // Optional statsWhen (doom DB-J): the first row whose condition holds now
  // overrides the base numbers it names. Read each time stats are applied, so
  // a reload re-reads it. No key, or no match, leaves the base numbers alone.
  let matched = {};
  if (Array.isArray(fromBehavior.statsWhen)) {
    const globals = deps.globals || {};
    const row = fromBehavior.statsWhen.find(r => r && typeof r === 'object' && deps.evaluateGlobalCondition(r.condition, globals));
    if (row) matched = row;
  }
  const stats = {};
  const authored = fromBehavior.authored === true || config?.authored === true;
  for (const key of HOSTILE_STAT_KEYS) {
    const sources = [matched[key], fromBehavior[key], config?.[key]];
    // attackDamage 0 is a real value (no damage); every other key needs a positive number
    const at = sources.findIndex(v => typeof v === 'number' && (v > 0 || (key === 'attackDamage' && v === 0)));
    if (at < 0) continue;
    let value = sources[at];
    if (key === 'attackDamage' && authored) {
      const written = at === 0 || (at === 1 && fromBehavior.attackDamageAuthored === true)
        || (at === 2 && config?.attackDamageAuthored === true);
      const scale = deps.damageScale;
      if (written && value > 0 && typeof scale === 'number' && scale > 0 && scale !== 1) value = Math.max(1, Math.round(value * scale));
    }
    stats[key] = value;
  }
  stats.bystander = !authored;
  return stats;
}

/** A fresh hostile state from configured numbers. deps: { combatConfig }. */
export function createHostileState(npcId, config, deps) {
  const cfg = config || {};
  const npc = deps.combatConfig.npc;
  return {
    isHostile: false,
    currentHP: startingHP(cfg.maxHP || npc.defaultMaxHP, cfg.startHP),
    maxHP: cfg.maxHP || npc.defaultMaxHP,
    startHP: cfg.startHP > 0 ? cfg.startHP : undefined,
    startApplied: cfg.startHP > 0,
    isKO: false,
    attackDamage: (typeof cfg.attackDamage === 'number' && cfg.attackDamage >= 0) ? cfg.attackDamage : npc.defaultPunchDamage,
    attackRange: cfg.attackRange || npc.defaultPunchRange,
    attackCooldown: cfg.attackCooldown || npc.defaultAttackCooldown,
    lastAttackTime: 0,
    // No hostile block authored: today's behaviour under every fight difficulty (see COMBAT_PLAN slice 1)
    bystander: cfg.bystander !== false
  };
}
