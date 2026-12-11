/**
 * Sprite Effects System
 * Handles sprite tinting, flashing, and visual effects for combat
 */

export class SpriteEffectsSystem {
  constructor(scene) {
    this.scene = scene;
    this.activeTints = new Map(); // Track active tint tweens
    this.phaseTints = new WeakMap(); // sprite -> the tint a boss phase gives it (survives swings and flashes)

    console.log('✅ Sprite effects system initialized');
  }

  /**
   * Flash sprite with a tint color
   * @param {Phaser.GameObjects.Sprite} sprite - Sprite to flash
   * @param {number} color - Tint color
   * @param {number} duration - Flash duration in ms
   */
  flashTint(sprite, color = 0xff0000, duration = 200) {
    if (!sprite || !sprite.active) return;

    // The tint the sprite wears when no flash is on it. A second flash inside the first's
    // window keeps the first's resting tint, never the live flash colour.
    const existing = this.activeTints.get(sprite);
    const restTint = existing ? existing.restTint : this.restingTint(sprite);

    // Apply tint
    sprite.setTint(color);

    // Clear any existing tween for this sprite
    existing?.tween?.remove?.();

    // Fade back to the resting tint. Read it from the entry when the flash ends, not from this
    // closure: setRestingTint may have changed it while the flash ran.
    const entry = { tween: null, restTint };
    entry.tween = this.scene.tweens.add({
      targets: sprite,
      duration: duration,
      onComplete: () => {
        sprite.clearTint();
        if (entry.restTint !== null && entry.restTint !== 0xffffff) {
          sprite.setTint(entry.restTint);
        }
        if (this.activeTints.get(sprite) === entry) this.activeTints.delete(sprite);
      }
    });

    this.activeTints.set(sprite, entry);
  }

  /**
   * The tint a sprite wears once any hit flash ends (null when untinted). Anything that
   * saves a tint to restore later (the area-attack tell) must save this, not the live
   * tint, or it stores the flash colour and keeps it for good.
   * @param {Phaser.GameObjects.Sprite} sprite
   * @returns {number|null}
   */
  restingTint(sprite) {
    const flash = this.activeTints.get(sprite);
    if (flash) return flash.restTint;
    return sprite?.isTinted ? sprite.tintTopLeft : null;
  }

  /**
   * Change the tint a running flash puts back when it ends. Something that restores its own
   * saved tint while a flash is on the sprite (the area-attack tell ending mid-flash) calls
   * this instead of setTint, or the flash ends by restoring the stale tint it recorded.
   * Returns false (and does nothing) when no flash is running.
   * @param {Phaser.GameObjects.Sprite} sprite
   * @param {number|null} tint - null for untinted
   * @returns {boolean}
   */
  setRestingTint(sprite, tint) {
    const flash = this.activeTints.get(sprite);
    if (!flash) return false;
    flash.restTint = tint ?? null;
    return true;
  }

  /**
   * Flash sprite red (damage)
   * @param {Phaser.GameObjects.Sprite} sprite
   */
  flashDamage(sprite) {
    this.flashTint(sprite, 0xff0000, 200);
  }

  /**
   * Flash sprite white (hit landed)
   * @param {Phaser.GameObjects.Sprite} sprite
   */
  flashHit(sprite) {
    this.flashTint(sprite, 0xffffff, 150);
  }

  /**
   * Apply red tint for attack animation
   * @param {Phaser.GameObjects.Sprite} sprite
   */
  applyAttackTint(sprite) {
    if (!sprite || !sprite.active) return;
    sprite.setTint(0xff0000);
  }

  /**
   * Clear attack tint
   * @param {Phaser.GameObjects.Sprite} sprite
   */
  clearAttackTint(sprite) {
    if (!sprite || !sprite.active) return;
    sprite.clearTint();
    // A boss phase's tint is not an attack tint: it goes back on
    const phase = this.phaseTints.get(sprite);
    if (phase !== undefined) sprite.setTint(phase);
  }

  /**
   * Give a sprite the tint of its boss phase (null takes it off). It is worn at rest, survives hit flashes
   * (a running flash is told to put it back) and every clearAttackTint. Taking it off touches the sprite
   * only when this system had given it one.
   * @param {Phaser.GameObjects.Sprite} sprite
   * @param {number|null} tint
   */
  setPhaseTint(sprite, tint) {
    if (!sprite || !sprite.active) return;
    const had = this.phaseTints.has(sprite);
    if (typeof tint !== 'number') {
      if (!had) return;
      this.phaseTints.delete(sprite);
      if (!this.setRestingTint(sprite, null)) sprite.clearTint();
      return;
    }
    this.phaseTints.set(sprite, tint);
    if (!this.setRestingTint(sprite, tint)) sprite.setTint(tint);
  }

  /**
   * Make sprite semi-transparent (KO state)
   * @param {Phaser.GameObjects.Sprite} sprite
   * @param {number} alpha - Alpha value (0-1)
   */
  setKOAlpha(sprite, alpha = 0.5) {
    if (!sprite || !sprite.active) return;
    sprite.setAlpha(alpha);
  }

  /**
   * Pulse animation (for telegraphing attacks)
   * @param {Phaser.GameObjects.Sprite} sprite
   * @param {number} duration - Pulse duration
   */
  pulse(sprite, duration = 500) {
    if (!sprite || !sprite.active) return;

    this.scene.tweens.add({
      targets: sprite,
      scaleX: sprite.scaleX * 1.1,
      scaleY: sprite.scaleY * 1.1,
      duration: duration / 2,
      yoyo: true,
      ease: 'Sine.easeInOut'
    });
  }

  /**
   * Knockback animation
   * @param {Phaser.GameObjects.Sprite} sprite
   * @param {number} directionX - X direction (-1 or 1)
   * @param {number} directionY - Y direction (-1 or 1)
   * @param {number} distance - Knockback distance in pixels
   */
  knockback(sprite, directionX, directionY, distance = 10) {
    if (!sprite || !sprite.active) return;

    const startX = sprite.x;
    const startY = sprite.y;

    this.scene.tweens.add({
      targets: sprite,
      x: startX + (directionX * distance),
      y: startY + (directionY * distance),
      duration: 100,
      ease: 'Cubic.easeOut',
      yoyo: true
    });
  }

  /**
   * Clean up system
   */
  destroy() {
    // Stop all active tweens
    this.activeTints.forEach(flash => {
      if (flash?.tween) flash.tween.remove();
    });
    this.activeTints.clear();
  }
}
