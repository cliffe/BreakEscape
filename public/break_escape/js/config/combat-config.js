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
    // "Red means stop, ! means hit" (npc-combat.js notePress, notePunchThrown)
    counterRedGraceMs: 200,               // presses this soon after the shield turns red are forgiven
    counterRedMinMs: 550,                 // the guard stays up at least this long after turning red (grace + 350 ms to stop)
    counterAnswerAfterMs: 100,            // after the "!", the first press this long after it or later answers it
    counterAnswerMarginMs: 100,           // allowance for frame steps on top of the press time and the punch's hit delay
    counterDamageScale: 2.0,              // times the NPC's attackDamage
    counterWindowMs: 500,                 // a counter-jab not started within this long of the guard dropping is forgotten
    // Guard strain: every punch into a guard adds this; at the break point the guard breaks
    guardStrain: { jab: 10, cross: 40 },
    // guardBreakAtGuarded is a guarded style's own standing guard, on every difficulty. A covered-up guard's break point comes
    // from npcGuard below (breakAtReactive); guardBreakAtReactive is kept for the stats dump and guarding off. A fighter's own
    // hostile.guardBreakAt wins over all of them.
    guardBreakAtReactive: 30,
    guardBreakAtGuarded: 50,
    guardStrainHoldMs: 4000,              // strain is held (not drained) this long after the last punch that added to it
    guardStrainDrainPerSec: 10,
    guardBreakStaggerMs: 800,
    guardBreakDamageMult: 2               // the next punch after a break
  },
  // NPC blocking (npc-combat.js). The rhythm of a fighter that guards: wind-up, swing, OPEN (the punish window: every hit
  // lands in full), COVER UP, drop, then its next wind-up or a counter-jab. It covers up when its open window ends if it
  // took at least afterHits punches since its last swing began (hits in the open window count), or on the afterHits-th
  // cold hit (not open) within npc.guardHitWindowMs (1200) while it stands idle. A fighter nobody hits never covers up.
  // Punches while it is open never raise it, nor does the rest of a combo begun while it was open (openCarryMs), and a
  // window-end cover-up waits for that combo to finish.
  // At most one cover-up per swing cycle (from one ordinary swing starting to the next); skipEvery skips one cycle in that
  // many by a fixed pattern seeded from the NPC id, never two running (0: never skips). A fighter that has not swung for
  // cycleMaxMs since its last cover-up (waiting for an attack token in a group) starts a new cycle.
  // Who guards: a fighter whose style or own hostile.guardReactivity is above 0 (brawler, guarded). 0 opts out; sluggers,
  // cowering people, bystanders, colleagues (nonCombatant) and koImmune NPCs never guard. Only one fighter in a group is
  // covered up at a time.
  // Which row: the scenario's combat.npcGuard ("off" | "light" | "full"). Absent or "full" gives light on Story, standard
  // on Normal and hard on Tough; "light" gives light on every difficulty; "off" turns it off.
  npcGuard: {
    openCarryMs: 1000,        // hits within this long of the first open hit of a run count as open too
    caughtAfterDropMs: 150,   // a cross landing this soon after a guard drops (time or idle) with no counter owed staggers the fighter
    // afterHits: punches since the last swing began that make it cover up at the end of its open window; also the cold hit
    //   (counted within npc.guardHitWindowMs) that raises it while it stands idle
    // skipEvery, cycleMaxMs: see above. cooldownMs: least time from one raise to the next on top of the cycle rule
    // holdMs: how long the guard stays up if nobody touches it. extendMs: each punch into it adds this, up to holdMaxMs from
    //   the raise; it also drops npc.reactiveGuardIdleMs (650) after the last punch into it
    // guardDamageScale: share of a punch that gets through the covered-up guard
    // counter: whether every covered-up guard ends in a counter-jab, punched or left alone (its shield is red from the rise);
    //   counterWindupMs: its shortest wind-up; counterDamageScale: times attackDamage
    // counterAnswerMs: any punch pressed this long after the "!" still lands before the counter and breaks the guard; the
    //   wind-up is stretched to fit (this + the punch's hit delay + npc.counterAnswerMarginMs - the counter's own swing).
    //   Light throws no counter, so its value is unused unless counter is turned on
    // openAfterDropMs: after a guard drops with no counter, how long it is open before its next wind-up or cover-up. With
    //   counter true every drop counters, so this and caughtAfterDropMs do nothing on standard and hard
    // breakAtReactive: guard strain (jab 10, cross 40) that breaks a covered-up guard. Strain clears when it drops. 70 means one
    //   jab, jab, cross (60) never breaks a fresh one. A guarded style's own guard breaks at npc.guardBreakAtGuarded instead.
    // standard tuned on test/js/helpers/npc-guard-sim.mjs (one default brawler, 24 seeds): masher 12.5 s / 50 HP lost / 2.2
    // cover-ups, average 7.9 s, good 7.2 s / 6.6 HP / 1 cover-up. hard is not yet tuned: less gets through than on Normal, and it
    // is held at least as long.
    light:    { afterHits: 3, skipEvery: 2, cycleMaxMs: 5000, cooldownMs: 0, holdMs: 700, extendMs: 0,   holdMaxMs: 700,  guardDamageScale: 0.25, counter: false, counterWindupMs: 400, counterAnswerMs: 550, openAfterDropMs: 700, counterDamageScale: 1,   breakAtReactive: 30 },
    standard: { afterHits: 2, skipEvery: 3, cycleMaxMs: 3000, cooldownMs: 0, holdMs: 700, extendMs: 400, holdMaxMs: 2200, guardDamageScale: 0.15, counter: true,  counterWindupMs: 500, counterAnswerMs: 420, openAfterDropMs: 400, counterDamageScale: 1.5, breakAtReactive: 70 },
    hard:     { afterHits: 2, skipEvery: 0, cycleMaxMs: 2500, cooldownMs: 0, holdMs: 700, extendMs: 400, holdMaxMs: 2400, guardDamageScale: 0.10, counter: true,  counterWindupMs: 450, counterAnswerMs: 350, openAfterDropMs: 350, counterDamageScale: 2.0, breakAtReactive: 80 }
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
