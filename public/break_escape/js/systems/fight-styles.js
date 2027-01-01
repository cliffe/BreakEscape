/**
 * Fight styles and the small rules behind blocking, the punch combo and
 * fleeing. A scenario picks a style per NPC with behavior.hostile.fightStyle:
 *
 *   brawler (default) - walks up, telegraphs, throws a cross. What every NPC
 *                       did before fight styles existed.
 *   guarded (boss)    - guards whenever it isn't swinging: punches into the
 *                       guard do a fifth of their damage and don't push it
 *                       back. It does not guard while it winds up, swings and
 *                       recovers, and while it walks in, but only its
 *                       recovery and a guard break are open hits (full
 *                       damage); its armoured wind-up and swing glance
 *                       (glancing-hits.js). Hits during the windup don't
 *                       stop the swing (it has armour then).
 *   slugger           - a long, clear telegraph, then a heavy cross and a
 *                       long recovery. Never guards: easy once its timing is
 *                       learned.
 *   cower             - runs from the player and only throws quick jabs when
 *                       cornered or caught.
 *
 * Kept free of imports so it can be tested in isolation.
 */

export const DEFAULT_FIGHT_STYLE = 'brawler';

export const FIGHT_STYLES = {
  brawler: {
    attack: 'cross',      // NPC animation: 'cross' (cross-punch) or 'jab' (lead-jab)
    windupMs: 500,        // telegraph shown before the swing
    recoveryMs: 0,        // open after the swing before guarding again
    guards: false,        // guards while not winding up or recovering
    guardDamageScale: 1,  // share of a punch's damage that gets through the guard
    armouredWindup: false, // player hits during the windup don't push it back
    flees: false,         // keeps its distance; attacks only when the player is close
    poise: 25,            // a cross (30) in the windup breaks it; jabs alone never do
    staggerMs: 700,
    guardReactivity: 0.5  // chance a second quick hit raises a reactive guard and earns a counter-jab (slice 3)
  },
  guarded: {
    attack: 'cross',
    windupMs: 650,
    recoveryMs: 1000,     // room for the full jab, jab, cross (about 0.8 s) after blocking the swing
    guards: true,
    guardDamageScale: 0.2,
    armouredWindup: true,
    flees: false,
    poise: 0,             // not used: its windup is armoured (a guard break opens it, slice 3)
    staggerMs: 900,
    guardReactivity: 1
  },
  slugger: {
    attack: 'cross',
    windupMs: 900,
    recoveryMs: 1200,
    guards: false,
    guardDamageScale: 1,
    armouredWindup: false,
    flees: false,
    poise: 30,            // exactly one cross breaks it
    staggerMs: 1000,
    guardReactivity: 0
  },
  cower: {
    attack: 'jab',
    windupMs: 250,
    recoveryMs: 0,
    guards: false,
    guardDamageScale: 1,
    armouredWindup: false,
    flees: true,
    poise: 0,             // every hit in the windup flinches it, as before
    staggerMs: 400,
    guardReactivity: 0,
    fleeDistance: 150     // px it tries to keep between itself and the player (aggroDistance is 160)
  }
};

/** The style's settings; an unknown or missing name gives the brawler. */
export function resolveFightStyle(name) {
  const key = typeof name === 'string' && FIGHT_STYLES[name] ? name : DEFAULT_FIGHT_STYLE;
  return { name: key, ...FIGHT_STYLES[DEFAULT_FIGHT_STYLE], ...FIGHT_STYLES[key] };
}

/**
 * The poise an NPC's wind-up can take before it breaks: behavior.hostile.poise (0 or more) if set, else the
 * style's, times the fight difficulty's poise scale. 0 means no meter: every hit in the wind-up flinches it.
 * A guarded style's wind-up is armoured, so its poise is always 0.
 */
export function resolvePoise(style, hostile, scale = 1) {
  if (style?.armouredWindup) return 0;
  const own = hostile?.poise;
  const base = (typeof own === 'number' && Number.isFinite(own) && own >= 0) ? own : (style?.poise ?? 0);
  const s = (typeof scale === 'number' && scale > 0) ? scale : 1;
  return Math.round(base * s * 100) / 100;
}

/** How long a poise break (or later a guard break or parry) staggers: hostile.staggerMs if set, else the style's. */
export function resolveStaggerMs(style, hostile) {
  const own = hostile?.staggerMs;
  if (typeof own === 'number' && Number.isFinite(own) && own > 0) return own;
  return style?.staggerMs ?? 700;
}

/**
 * The chance a reactive guard rises: behavior.hostile.guardReactivity (0 to 1) if set, else the style's, times the
 * fight difficulty's scale (Story 0), capped at 1.
 */
export function resolveGuardReactivity(style, hostile, scale = 1) {
  const own = hostile?.guardReactivity;
  const base = (typeof own === 'number' && Number.isFinite(own) && own >= 0) ? Math.min(own, 1) : (style?.guardReactivity ?? 0);
  const s = (typeof scale === 'number' && scale >= 0) ? scale : 1;
  return Math.min(1, Math.round(base * s * 1000) / 1000);
}

/**
 * Which COMBAT_CONFIG.npcGuard row applies: 'off', 'light', 'standard' or 'hard'.
 * setting is the scenario's combat.npcGuard ('off' | 'light' | 'full', anything else counts as absent); dial is the live
 * fight difficulty. Story always gets light unless the scenario says off.
 */
export function npcGuardMode(dial, setting) {
  if (setting === 'off') return 'off';
  if (dial === 'story' || setting === 'light') return 'light';
  return dial === 'hard' ? 'hard' : 'standard';
}

/**
 * Does this fighter cover up at all? Its own hostile.guardReactivity if set (0 opts out, anything above 0 opts in),
 * else its style's (brawler and guarded yes, slugger and cower no). The difficulty's scale is ignored here.
 */
export function guardsAtAll(style, hostile) {
  const own = hostile?.guardReactivity;
  if (typeof own === 'number' && Number.isFinite(own)) return own > 0;
  return (style?.guardReactivity ?? 0) > 0;
}

/**
 * Does this swing cycle skip its cover-up? One cycle in every skipEvery, at a fixed place seeded from the NPC id, so two
 * running are never skipped (skipEvery 2 skips every second one). Cycle 0 (before its first swing) is never skipped, so
 * the first fight always shows a cover-up. 1 or less never skips.
 */
export function coverUpSkipped(npcId, cycle, skipEvery) {
  if (!(skipEvery > 1)) return false;
  const offset = 1 + Math.floor(seededUnit(npcId, 'cycle') * (skipEvery - 1));
  return ((cycle % skipEvery) + skipEvery) % skipEvery === offset;
}

/** Strain that breaks a guard: hostile.guardBreakAt if set (20 to 400), else 30 for a reactive guard or 50 for a guarded style's own. */
export function resolveGuardBreakAt(style, hostile, cfg, ownGuard) {
  const own = hostile?.guardBreakAt;
  if (typeof own === 'number' && Number.isFinite(own) && own > 0) return own;
  return ownGuard ? cfg.guardBreakAtGuarded : cfg.guardBreakAtReactive;
}

/** A deterministic number in [0, 1) from an NPC id and a count (the seed of the reactive-guard roll). */
export function seededUnit(npcId, count) {
  let h = 2166136261;
  const key = `guard:${npcId}:${count}`;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * Should a hit raise a reactive guard? `hits` are the scene times of recent hits on the NPC, including this one.
 * Returns 'wait' (too few hits in the window, or the guard is cooling down), 'raise' or 'miss' (enough hits but the
 * roll said no: the caller clears the history, so another two hits are needed).
 * input: { hits, now, afterHits, windowMs, reactivity, cooldownUntil, rng } (rng is a number in [0, 1))
 */
export function shouldReactGuard({ hits, now, afterHits = 2, windowMs = 1200, reactivity = 0, cooldownUntil = 0, rng = 0 }) {
  if (!(reactivity > 0)) return 'wait';
  if (now < cooldownUntil) return 'wait';
  const recent = (hits || []).filter((t) => now - t <= windowMs);
  if (recent.length < afterHits) return 'wait';
  return rng < reactivity ? 'raise' : 'miss';
}

/** Strain left after the hold and the drain: held for holdMs after the last add, then drains per second. */
export function strainAfter({ value, lastAddAt, now, holdMs = 4000, drainPerSec = 10 }) {
  const idle = now - lastAddAt - holdMs;
  if (idle <= 0) return value;
  return Math.max(0, value - drainPerSec * idle / 1000);
}

/** A deterministic factor in [1 - spread, 1 + spread] from the NPC's id and its attack count. */
export function restJitterFactor(npcId, count, spread = 0.15) {
  let h = 2166136261;
  const key = `${npcId}:${count}`;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  const unit = ((h >>> 0) % 10001) / 10000; // 0..1
  return 1 + (unit * 2 - 1) * spread;
}

/**
 * The rest between the end of a swing and the NPC's next wind-up. Authored cooldowns are start to start, so
 * the rest is what is left of the cooldown after the wind-up and the swing, never under the floor. A guarding
 * style rests at least its open recovery plus 600 ms, so its guard is up for 600 ms or more in every cycle.
 * input: { attackCooldown, windupMs, swingMs, style, floorMs, jitter } (jitter is a factor, default 1)
 */
export function restAfterSwing({ attackCooldown, windupMs, swingMs, style, floorMs = 400, jitter = 1 }) {
  // A phase that widens the open time after a swing (recoveryMs) keeps the rest it had: restRecoveryMs is the style's own
  const floor = style?.guards ? (style.restRecoveryMs ?? style.recoveryMs ?? 0) + 600 : floorMs;
  const raw = Math.max(floor, (attackCooldown || 0) - (windupMs || 0) - (swingMs || 0));
  // jitter first, floor last: a 0.85 roll must never cut a guard window or rest below its floor
  return Math.max(floor, Math.round(raw * jitter));
}

/**
 * Whether an NPC of this style has its guard up: never while it winds up or
 * swings, nor before `openUntil` (its recovery), nor while it walks.
 */
export function npcIsGuarding({ style, attacking, moving, now, openUntil = 0 }) {
  if (!style?.guards) return false;
  if (attacking || moving) return false;
  return now >= openUntil;
}

/** Damage that gets through a guard or a block: at least 1 if any was dealt. */
export function blockedDamage(damage, scale) {
  if (!(damage > 0)) return 0;
  const s = typeof scale === 'number' && scale >= 0 ? scale : 1;
  return Math.max(1, Math.round(damage * s));
}

/**
 * What a player's block takes from one hit: the damage that gets through and the raw damage the strain gain uses.
 * `chip` is the NPC's opt-in hostile.blockChip, a cap in HP on what a blocked hit lets through. Without it (undefined,
 * not a positive number) the result is exactly blockedDamage(damage, scale) and the raw hit, as before. With it, the
 * strain reads the hit whose normal chip would equal the cap, so a bigger attackDamage punishes a masher
 * without shortening a careful blocker's guard.
 */
export function blockedHit(damage, scale, chip) {
  const through = blockedDamage(damage, scale);
  if (!(typeof chip === 'number' && chip > 0) || !(through > chip)) return { through, strainRaw: damage };
  const s = typeof scale === 'number' && scale >= 0 ? scale : 1;
  return { through: chip, strainRaw: s > 0 ? Math.min(damage, chip / s) : damage };
}

const FACING_DEGREES = {
  'right': 0, 'down-right': 45, 'down': 90, 'down-left': 135,
  'left': 180, 'up-left': 225, 'up': 270, 'up-right': 315
};

/**
 * Whether a defender facing `direction` covers an attacker at (dx, dy) from it:
 * the attacker is within `halfAngle` degrees of the way it faces. A block
 * only stops punches from the front.
 */
export function facingCovers(direction, dx, dy, halfAngle = 70) {
  if (dx === 0 && dy === 0) return true;
  const facing = FACING_DEGREES[direction] ?? 90;
  const target = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  let diff = Math.abs(target - facing);
  if (diff > 180) diff = 360 - diff;
  return diff <= halfAngle;
}

/** The eight-way facing ('down-left' etc.) that points along (dx, dy). */
export function directionToward(dx, dy) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax > ay * 2) return dx > 0 ? 'right' : 'left';
  if (ay > ax * 2) return dy > 0 ? 'down' : 'up';
  if (dy > 0) return dx > 0 ? 'down-right' : 'down-left';
  return dx > 0 ? 'up-right' : 'up-left';
}

// The player's punch combo: three presses in a row give jab, jab, cross.
export const PUNCH_COMBO = ['jab', 'jab', 'cross'];
// A press within this long of the last punch ending carries the combo on.
export const COMBO_WINDOW_MS = 700;

/**
 * Which step of the combo the next press throws.
 * @param {number} lastStep - index of the last punch thrown, or -1 for none
 * @param {number} msSinceLastEnded - time since that punch finished
 */
export function nextComboStep(lastStep, msSinceLastEnded, windowMs = COMBO_WINDOW_MS) {
  if (lastStep < 0 || lastStep >= PUNCH_COMBO.length - 1) return 0;
  if (!(msSinceLastEnded <= windowMs)) return 0;
  return lastStep + 1;
}

/**
 * Pick a way to run from the player: the open heading that points most
 * directly away. `isClear(ux, uy)` says whether a short run that way is free
 * of walls. Returns a unit vector { x, y }, or null when every way out is
 * blocked or leads back towards the player (cornered).
 * @param {number} awayX - NPC x minus player x
 * @param {number} awayY - NPC y minus player y
 */
export function pickFleeHeading(awayX, awayY, isClear) {
  const len = Math.hypot(awayX, awayY);
  const ax = len > 0 ? awayX / len : 0;
  const ay = len > 0 ? awayY / len : 1;
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const score = ux * ax + uy * ay;
    // Sideways is fine (slipping along a wall); back towards the player isn't
    if (score < -0.2) continue;
    if (score <= bestScore) continue;
    if (!isClear(ux, uy)) continue;
    best = { x: ux, y: uy };
    bestScore = score;
  }
  return best;
}
