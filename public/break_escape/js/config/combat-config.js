export const COMBAT_CONFIG = {
  // Interaction modes - defines how the player interacts with objects/NPCs
  interactionModes: {
    interact: {
      name: 'Interact',
      icon: 'hand_frames', // Frame 0 (open hand)
      frame: 0,
      canPunch: false,
      description: 'Normal interaction mode - talk, examine, use items'
    },
    jab: {
      name: 'Jab',
      icon: 'hand_frames', // Frame 6 (fist)
      frame: 6,
      canPunch: true,
      damage: 10,
      cooldown: 400,
      animationKey: 'lead-jab',
      description: 'Fast, weak punch attack'
    },
    cross: {
      name: 'Cross',
      icon: 'hand_frames', // Frame 11 (punch fist)
      frame: 11,
      canPunch: true,
      damage: 25,
      cooldown: 1100,
      animationKey: 'cross-punch',
      description: 'Slow, powerful punch attack'
    }
  },

  // The cycle order the old mode toggle used. The toggle is gone (click and
  // tap always move or interact; punches have their own button and keys),
  // but jab and cross above still give each punch its damage and cooldown.
  modeOrder: ['interact', 'jab', 'cross'],

  // Holding block (Q, or the on-screen block button): the player stands in
  // guard and can't walk or punch. A hit from the front does this share of
  // its damage and doesn't knock the player back.
  block: {
    damageScale: 0.2,
    coverHalfAngle: 70,  // degrees either side of facing that the guard covers
    autoFaceRange: 96,   // on raising the guard, turn to a hostile this close
    // Parry (slice 4): a press this long before a landing parries it. The white step of the "!" opens the window, so it doubles as the cue.
    parryWindowMs: 350,
    parryWindowTouchMs: 450,
    parryStaggerMs: 1200,         // the parried attacker is staggered this long (ignores poise and armour)
    parryRiposteMult: 2,          // the player's next punch inside that stagger
    parryEarlyQuietMs: 1500,      // an early guess needs this long with no press before it
    parryLockoutResetMs: 4000,    // the lock level is forgotten after this long without a miss
    parryTopLockMult: 5,          // the top lock step is at least this many windows: a steady tapper then parries about window/period, 20% at most (4 measured 25.7%, over the cap)
    parryHitStopMs: 110,
    // Player guard strain: held blocks wear the guard out, parries never do
    strainPerBlock: 10,
    strainDamageShare: 0.5,       // plus this share of the raw damage
    strainMax: 100,
    strainHoldMs: 1000,           // strain starts to drain this long after the last blocked hit, while the block is not held
    strainDrainPerSec: 20,
    guardBreakStunMs: 700
  },

  player: {
    maxHP: 100,
    punchDamage: 20,
    punchRange: 32,
    punchCooldown: 1000,
    // Half-angle of the punch cone either side of the facing direction (7.1h:
    // widened from 30°, which missed an attacker standing a little off-axis)
    punchConeHalfAngle: 40,
    punchAnimationDuration: 500,
    // Open hits and glancing hits (systems/glancing-hits.js). A punch on an authored foe that is open does full
    // damage; any other glances and falls off along the dial's glanceScales.
    glancing: {
      chainGapMs: 1350,          // a foe's glancing chain resets when a punch lands after this long with no landed punch on it (cross cooldown + 100 .. 1350)
      minDamage: 1,
      openAfterSwingMs: 700,     // punish window after a swing or a stagger; the style's recoveryMs wins when longer (the dial row overrides)
      glanceSoundVolume: 0.35,
      glanceHitStopMs: 30
    },
    // Slow regen out of combat (player-regen.js): once nothing has hurt the
    // player for delayMs, +hpPerTick every tickMs, up to capFraction of max
    // HP. A scenario's top-level playerRegen overrides any of these, or turns
    // it off with false. Kept low so coffee and snacks still matter.
    regen: {
      delayMs: 10000,
      tickMs: 2000,
      hpPerTick: 1,
      capFraction: 0.5
    }
  },
  npc: {
    defaultMaxHP: 100,
    defaultPunchDamage: 10,
    defaultPunchRange: 32,
    defaultAttackCooldown: 2000,
    attackWindupDuration: 500,
    chaseSpeed: 120,
    chaseRange: 400,
    attackStopDistance: 32,
    // Committed swings, poise and stagger (slice 2 of the combat rework)
    poiseDamage: { jab: 10, cross: 30 },  // added to an NPC's poise meter by a punch that lands in its wind-up
    poiseDrainPerSec: 25,                 // the meter drains at this rate, in scene time
    firstSwingDelayMs: 300,               // an NPC's first wind-up waits this long after it first arrives in range
    restFloorMs: 400,                     // shortest rest between the end of a swing and the next wind-up
    restJitter: 0.15,                     // +-15% on each rest, seeded by npcId and attack count
    phaseBeatMs: 700,                     // a boss phase change: it holds this long (no swing, no ring, no chase), never open
    phaseHitStopMs: 150,                  // hit-stop on a boss as its phase changes
    phaseBeatDamageScale: 0.2,            // a punch landing during that beat is a guarded hit at this share (min 1 damage)
    pushCooldownMs: 1000,                 // a hostile NPC is pushed by a punch at most once per this long
    // Reactive guard and counter-jab (slice 3)
    guardAfterHits: 2,                    // hits within guardHitWindowMs that can raise a reactive guard
    guardHitWindowMs: 1200,
    reactiveGuardMs: 700,                 // longest the guard stays up
    reactiveGuardIdleMs: 650,             // guard drops this long after the player's last punch (plan 500, +150 for the 50 ms step at 20 fps and a landing that arrives a frame late)
    reactiveGuardCooldownMs: 3000,        // at most one reactive guard per this long
    reactiveGuardDamageScale: 0.25,       // share of a punch that gets through a reactive guard
    counterWindupMs: 400,                 // the counter-jab's wind-up
    counterDamageScale: 2.0,              // times the NPC's attackDamage
    counterWindowMs: 500,                 // a counter-jab not started within this long of the guard dropping is forgotten
    // Guard strain: every punch into a guard adds this; at the break point the guard breaks
    guardStrain: { jab: 10, cross: 40 },
    guardBreakAtReactive: 30,
    guardBreakAtGuarded: 50,
    guardStrainHoldMs: 4000,              // strain is held (not drained) this long after the last punch that added to it
    guardStrainDrainPerSec: 10,
    guardBreakStaggerMs: 800,
    guardBreakDamageMult: 2               // the next punch after a break
  },
  // Hit-stop: the sprite's animation holds still for this long on a landed punch (never body velocity)
  hitStop: { jabMs: 50, crossMs: 80, breakMs: 110 },
  // Fight difficulty presets (slice 1 of the combat rework). `damage` scales an authored NPC attackDamage only
  // (never HP, never a bystander). The other columns are data for the slices that add their knobs and have no
  // effect until then.
  fightDifficulty: {
    story:    { damage: 0.6, poise: 0.5, guardReactivity: 0,   parryWindow: 1.5,  parryLockoutMs: [400, 600, 900],  playerStrain: 0.5, maxAttackers: 1, glanceScales: [1, 0.85, 0.7],      cleaveShare: 0.75, openAfterSwingMs: 900, lonePressMs: 500 },
    standard: { damage: 1,   poise: 1,   guardReactivity: 1,   parryWindow: 1,    parryLockoutMs: [600, 900, 1350], playerStrain: 1,   maxAttackers: 2, glanceScales: [1, 0.6, 0.4, 0.25], cleaveShare: 0.5,  openAfterSwingMs: 700, lonePressMs: 400 },
    hard:     { damage: 1.4, poise: 1.3, guardReactivity: 1.3, parryWindow: 0.85, parryLockoutMs: [600, 900, 1350], playerStrain: 1.2, maxAttackers: 2, glanceScales: [1, 0.5, 0.3, 0.2],  cleaveShare: 0.5,  openAfterSwingMs: 600, lonePressMs: 400 }
  },
  ui: {
    maxHearts: 5,
    healthBarWidth: 60,
    healthBarHeight: 6,
    healthBarOffsetY: -40,
    damageNumberDuration: 1000,
    damageNumberRise: 50
  },
  feedback: {
    enableScreenFlash: true,
    enableScreenShake: true,
    enableDamageNumbers: true,
    enableSounds: true
  },

  validate() {
    console.log('✅ Combat config loaded');
    return true;
  }
};
