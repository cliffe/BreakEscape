/**
 * Combat feedback (slice 2 of the combat rework): hit-stop and the poise-break flash.
 * Kept free of imports. Hit-stop holds a sprite's animation still for a few frames on a landed punch. It
 * never touches body velocity and never pauses the scene or physics.
 */

const held = new WeakMap(); // sprite -> { prev, timer }

/**
 * Hold the animations of `sprites` for `ms`, then restore them and call `onEnd` once.
 * `timeApi` is the scene's clock ({ delayedCall }); `paused` skips the hold (a conversation or cutscene is up).
 * A sprite already held is left alone (its own hold restores it), so overlapping stops cannot leave a sprite frozen.
 * @returns {{ cancel: Function }|null} null when nothing was held (onEnd has already been called)
 */
export function hitStop(sprites, ms, onEnd, { timeApi, paused = false } = {}) {
  const list = (Array.isArray(sprites) ? sprites : [sprites]).filter(s => s?.anims && !held.has(s));
  if (paused || !(ms > 0) || !timeApi?.delayedCall || !list.length) {
    if (typeof onEnd === 'function') onEnd();
    return null;
  }
  for (const s of list) {
    held.set(s, { prev: s.anims.timeScale });
    s.anims.timeScale = 0;
  }
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    for (const s of list) {
      const h = held.get(s);
      held.delete(s);
      if (s.anims && h) s.anims.timeScale = h.prev ?? 1;
    }
    if (typeof onEnd === 'function') onEnd();
  };
  const timer = timeApi.delayedCall(ms, end);
  return { cancel: () => { timer?.remove?.(); end(); } };
}

/** True while a sprite is held by hitStop. */
export function isHitStopped(sprite) {
  return held.has(sprite);
}

/**
 * The poise-break feedback: a white flash, the heavy knock (the existing hit sound, played twice over the
 * cross swipe, since no dedicated break sound exists) and the damage number in its own colour (amber).
 * deps: { effects, sound, numbers, y } (the engine's spriteEffects, soundManager and damageNumbers; y is where the number appears).
 */
export function poiseBreak(sprite, damage, { effects, sound, numbers, y } = {}) {
  if (!sprite) return;
  effects?.flashTint?.(sprite, 0xffffff, 120);
  sound?.play?.('punch_swipe_cross');
  sound?.play?.('hit_impact');
  numbers?.show?.(sprite.x, y ?? sprite.y - 44, damage, 'poise');
}

/**
 * The guard-break feedback (slice 3): a grey flash, the heavy knock (the existing hit sound over the cross swipe;
 * no dedicated sound exists) and the damage number in the grey 'blocked' style.
 * deps: { effects, sound, numbers, y }, as for poiseBreak.
 */
export function guardBreak(sprite, damage, { effects, sound, numbers, y } = {}) {
  if (!sprite) return;
  effects?.flashTint?.(sprite, 0x9a9a9a, 200);
  sound?.play?.('punch_swipe_cross');
  sound?.play?.('hit_impact');
  numbers?.show?.(sprite.x, y ?? sprite.y - 44, damage, 'blocked');
}

/**
 * The parry feedback (slice 4): a white flash on the attacker, the parry sound and a white "PARRY".
 * deps: { effects, sound, numbers, y }, as for poiseBreak.
 */
export function parryFeedback(sprite, { effects, sound, numbers, y } = {}) {
  if (!sprite) return;
  effects?.flashTint?.(sprite, 0xffffff, 160);
  sound?.play?.(sound?.sounds?.combat_parry ? 'combat_parry' : 'punch_swipe_cross');
  numbers?.show?.(sprite.x, y ?? sprite.y - 44, 'PARRY', 'parry');
}
