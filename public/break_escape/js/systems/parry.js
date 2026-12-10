/**
 * Parry, lockout and player guard strain: the pure rules (slice 4 of the combat rework). No imports, so a test loads it
 * directly. The engine (player-combat.js, npc-combat.js, attack-telegraph.js) passes in times and config.
 */

/** Parry window in ms for a press source ('key', 'mouse' or 'touch') and the dial's multiplier. */
export function parryWindowFor(source, cfg, dialMult = 1) {
  const base = source === 'touch' ? cfg.parryWindowTouchMs : cfg.parryWindowMs;
  return Math.round(base * (dialMult || 1));
}

/** Is a press at `pressAt` a parry for a landing at `landAt`? (inclusive at the window's edge, never after the landing.) */
export function inParryWindow(pressAt, landAt, windowMs) {
  const lead = landAt - pressAt;
  return lead >= 0 && lead <= windowMs;
}

/**
 * Classify a fresh press. `pending` is the soonest attack aimed at the player ({ recId, toLandMs }) or null.
 * 'candidate': an attack is pending and the window is open, so the landing decides (not a miss).
 * 'early': an isolated early guess: attack pending, window not yet open, first press for that record, and no press in `quietMs`.
 * 'miss': anything else.
 */
export function classifyPress({ now, lastPressAt, pending, windowMs, earlyRecId, quietMs = 1500 }) {
  if (pending && pending.toLandMs <= windowMs) return 'candidate';
  if (pending && earlyRecId !== pending.recId && !(lastPressAt != null && now - lastPressAt < quietMs)) return 'early';
  return 'miss';
}

/**
 * Register a miss: the new lock level and the end of the lock. `lock` is { level, lastMissAt, until }; the level is forgotten
 * after resetMs without a miss. The lock runs from the press, and a miss while locked extends it.
 */
export function registerMiss(lock, now, ladder, resetMs = 4000, topFloorMs = 0) {
  const level = lock && lock.lastMissAt != null && now - lock.lastMissAt <= resetMs ? Math.min(lock.level + 1, ladder.length - 1) : 0;
  // The top step is at least topFloorMs (a multiple of the window in force): a steady tapper slower than the top step would
  // otherwise never be locked at a press and would parry about window / period of the swings (R1 M1)
  const ms = level === ladder.length - 1 ? Math.max(ladder[level], topFloorMs) : ladder[level];
  const until = Math.max(lock?.until || 0, now + ms);
  return { level, lastMissAt: now, until };
}

/**
 * The least the top lock step may be for a window of `windowMs`: window x mult (5 keeps a steady tapper near 20%; 4 measured 25.7%).
 * Only a true miss restarts a lock (R2 M1): a press at the cue while locked is judged a candidate, cannot parry, and leaves the lock
 * alone, so an honest reader locked at the top step is free after at most one lock length, not after the lock keeps being renewed.
 */
export const topLockFloor = (windowMs, mult) => Math.round(windowMs * (mult || 0));

export const isLocked = (lock, now) => !!lock && now < lock.until;

/** Strain from one blocked hit: strainPerBlock plus half the raw damage, times the dial. */
export function strainGain(rawDamage, cfg, dialMult = 1) {
  return (cfg.strainPerBlock + (cfg.strainDamageShare ?? 0.5) * rawDamage) * (dialMult || 1);
}

/** Strain after draining: nothing drains while the block is held, nor in the hold after the last blocked hit. */
export function strainDrained({ value, from, now, lastBlockedAt, blocking, cfg }) {
  if (blocking || !(value > 0)) return Math.max(0, value);
  const start = Math.max(from, (lastBlockedAt ?? -Infinity) + cfg.strainHoldMs);
  if (now <= start) return value;
  return Math.max(0, value - cfg.strainDrainPerSec * (now - start) / 1000);
}

/**
 * Time left in the animation playing on a sprite's `anims` (Phaser's AnimationState), in scene ms: the rest of the current
 * frame plus the frames still to play, divided by the time scale (a hit-stop sets it to 0: counted as 1, the swing is frozen,
 * not nearer). Null when no animation is playing or the fields are missing.
 */
export function animRemainingMs(anims) {
  if (!anims?.currentAnim || !anims.currentFrame || !(anims.msPerFrame > 0)) return null;
  const frames = anims.currentAnim.frames;
  const idx = frames.indexOf(anims.currentFrame);
  if (idx < 0) return null;
  const into = (typeof anims.nextTick === 'number' && typeof anims.accumulator === 'number') ? Math.max(0, anims.nextTick - anims.accumulator) : anims.msPerFrame;
  return (into + (frames.length - 1 - idx) * anims.msPerFrame) / (anims.timeScale || 1);
}
