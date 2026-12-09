// Pure hostile-config resolvers, moved out of npc-behavior.js and npc-hostile.js so the stats dump
// tool and later combat packets can import them without the engine. This file imports nothing: each
// function takes what it needs as an argument (deps), and the two engine files keep thin wrappers
// that pass the real COMBAT_CONFIG, resolveChaseRange, window state and evaluateGlobalCondition.

// The combat numbers a scenario can set per NPC in behavior.hostile (7.1e).
// Missing values fall back to combat-config.js in createHostileState.
// startHP (opt-in, owner pick lodge_solved_finale): the HP the NPC starts a fight with when that is below maxHP, so its
// health bar opens part-full ("starts weakened"). Ignored unless it is a positive number below maxHP.
export const HOSTILE_STAT_KEYS = ['attackDamage', 'maxHP', 'attackCooldown', 'attackRange', 'startHP'];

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
    startHostile: config.hostile?.startHostile || false,
    influenceThreshold: config.hostile?.influenceThreshold || -50,
    chaseSpeed: config.hostile?.chaseSpeed || 145,
    fleeSpeed: config.hostile?.fleeSpeed || 180,
    aggroDistance: config.hostile?.aggroDistance || 160,
    attackDamage: config.hostile?.attackDamage || 10,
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
    pauseToAttack: config.hostile?.pauseToAttack !== undefined ? config.hostile.pauseToAttack : true,
    // How it fights (fight-styles.js): brawler (default), guarded,
    // slugger or cower
    fightStyle: typeof config.hostile?.fightStyle === 'string' ? config.hostile.fightStyle : undefined,
    // Opt-in telegraphed area attack (EP3, npc-area-attack.js): kept as authored and
    // range-checked there; undefined for every NPC without it
    areaAttack: config.hostile?.areaAttack && typeof config.hostile.areaAttack === 'object'
      ? { ...config.hostile.areaAttack } : undefined,
    // Combat plan keys, passed through as authored and not read yet (later packets add the readers):
    // poise, staggerMs, bossBar, keepDamageOnRespawn, attacks. Absent stays undefined.
    poise: config.hostile?.poise,
    staggerMs: config.hostile?.staggerMs,
    bossBar: config.hostile?.bossBar,
    keepDamageOnRespawn: config.hostile?.keepDamageOnRespawn,
    attacks: config.hostile?.attacks
  };
}

/**
 * The NPC's configured combat numbers: its behavior's hostile config first
 * (npc-behavior.js parseConfig), then the config passed to setNPCHostile.
 * Only positive numbers count; anything else is left out.
 * deps: { behaviorHostile (that parsed block, or undefined), globals, evaluateGlobalCondition }.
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
  for (const key of HOSTILE_STAT_KEYS) {
    const value = [matched[key], fromBehavior[key], config?.[key]].find(v => typeof v === 'number' && v > 0);
    if (value !== undefined) stats[key] = value;
  }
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
    attackDamage: cfg.attackDamage || npc.defaultPunchDamage,
    attackRange: cfg.attackRange || npc.defaultPunchRange,
    attackCooldown: cfg.attackCooldown || npc.defaultAttackCooldown,
    lastAttackTime: 0
  };
}
