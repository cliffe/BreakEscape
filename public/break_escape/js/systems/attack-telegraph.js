/**
 * Attack Telegraph System
 * Visual indicators for incoming attacks to give players fair warning
 */

import { overheadLift, fightMarkDepth } from '../utils/constants.js';
import { pixelText, placePixelText, setPixelColour } from '../utils/pixel-text.js';

// GNF '!' at x3 (21 px tall, like the 24 px bold Arial) on its black outline tag (q105). The tag
// holds its size; the fill steps between red and amber every PULSE_MS (R1 m3: a size pulse
// re-centred the tag and read as a jitter)
// A short view (a phone held sideways, 844x390) draws it at x4. Same height as the compact HUD's COMPACT_MAX_HEIGHT
// (ui/hud-lanes.js); the CSS viewport, as the canvas is only 360 game pixels tall on a 1280x720 desktop too
const MARK_SCALE = 3;
const SHORT_MARK_SCALE = 4;
const SHORT_VIEW_MAX_HEIGHT = 500;
export function markScale(win = globalThis.window) {
  return win?.innerHeight > 0 && win.innerHeight <= SHORT_VIEW_MAX_HEIGHT ? SHORT_MARK_SCALE : MARK_SCALE;
}
export const PULSE_MS = 250;
const HOLD_SAFETY_MS = 3000; // a held mark that nothing hid (a record that never closed) goes anyway
export const PULSE_COLOURS = [0xff0000, 0xffd000];

/** Pure: the mark's fill colour `elapsed` ms into the telegraph. */
export const CUE_COLOUR = 0xffffff; // the white step: the parry window is open

export function telegraphColour(elapsed) {
  return PULSE_COLOURS[Math.floor(Math.max(0, elapsed) / PULSE_MS) % PULSE_COLOURS.length];
}

const MARK_TALL = 24; // world px, the outlined "!"

export class AttackTelegraphSystem {
  constructor(scene) {
    this.scene = scene;
    this.activeTelegraphs = new Map();

    console.log('✅ Attack telegraph system initialized');
  }

  /** The "!"'s centre: over the fighter's head, and out from under the bars at the top of a phone's screen. */
  markY(sprite) {
    const y = sprite.y - 50 - overheadLift(sprite);
    const top = y - MARK_TALL / 2;
    const clear = window.fightMarkTop?.(this.scene, sprite.x, top, MARK_TALL / 2, MARK_TALL, sprite.y) ?? top;
    return y + (clear - top);
  }

  /**
   * Show telegraph indicator for an NPC about to attack
   * @param {string} npcId - NPC identifier
   * @param {Phaser.GameObjects.Sprite} npcSprite - NPC sprite
   * @param {number|{holdUntilLanding: boolean}} durationOrOptions - a number hides the mark after that many ms;
   *   { holdUntilLanding: true } holds it until hide() (the landing or a cancel) and steps it to white when the parry
   *   window opens (the time left to the landing, from npcCombat.timeToLanding, is at most the player's parry window)
   */
  show(npcId, npcSprite, durationOrOptions = 500) {
    const hold = typeof durationOrOptions === 'object' && durationOrOptions?.holdUntilLanding === true;
    const duration = hold ? HOLD_SAFETY_MS : (typeof durationOrOptions === 'number' ? durationOrOptions : 500);
    if (!npcSprite || !npcSprite.active) return;

    // Remove existing telegraph if any
    this.hide(npcId);

    // Create visual indicator - exclamation mark above NPC
    const indicator = pixelText(this.scene, npcSprite.x, this.markY(npcSprite), '!', {
      scale: markScale(), outline: true, color: PULSE_COLOURS[0], origin: [0.5, 0.5], depth: fightMarkDepth()
    });

    // Create danger zone circle around NPC
    const dangerCircle = this.scene.add.circle(
      npcSprite.x,
      npcSprite.y,
      60, // Attack range radius
      0xff0000,
      0.15
    );
    dangerCircle.setStrokeStyle(2, 0xff0000, 0.5);
    dangerCircle.setDepth(1);

    // Pulse animation for circle
    this.scene.tweens.add({
      targets: dangerCircle,
      scaleX: 1.1,
      scaleY: 1.1,
      alpha: 0.3,
      duration: 250,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Store references
    this.activeTelegraphs.set(npcId, {
      indicator,
      dangerCircle,
      npcSprite,
      startTime: Date.now(),
      duration,
      hold,
      cue: false
    });

    // Auto-hide after duration. The timer is kept on the record and removed in hide(), so a stale
    // timer from an earlier telegraph can never hide a newer one.
    this.activeTelegraphs.get(npcId).hideTimer = this.scene.time.delayedCall(duration, () => {
      this.hide(npcId);
    });
  }

  /**
   * Hide telegraph indicator
   * @param {string} npcId
   */
  hide(npcId) {
    const telegraph = this.activeTelegraphs.get(npcId);
    if (!telegraph) return;

    telegraph.hideTimer?.remove?.();

    // Destroy visual elements
    if (telegraph.indicator) {
      telegraph.indicator.destroy();
    }
    if (telegraph.dangerCircle) {
      telegraph.dangerCircle.destroy();
    }

    this.activeTelegraphs.delete(npcId);
  }

  /**
   * Update telegraph positions to follow NPCs
   * Called from game update loop
   */
  update() {
    this.activeTelegraphs.forEach((telegraph, npcId) => {
      if (!telegraph.npcSprite || !telegraph.npcSprite.active) {
        // NPC sprite is gone, clean up
        this.hide(npcId);
        return;
      }

      // Update positions to follow NPC
      if (telegraph.indicator) {
        // Stepped colour pulse, same size and place
        if (telegraph.hold) {
          const left = window.npcCombat?.timeToLanding?.(npcId);
          const win = window.playerCombat?.cueWindowMs?.() ?? 350;
          if (left != null && left <= win) telegraph.cue = true;
        }
        setPixelColour(telegraph.indicator, telegraph.cue ? CUE_COLOUR : telegraphColour(Date.now() - telegraph.startTime));
        placePixelText(telegraph.indicator, telegraph.npcSprite.x, this.markY(telegraph.npcSprite));
      }
      if (telegraph.dangerCircle) {
        telegraph.dangerCircle.setPosition(
          telegraph.npcSprite.x,
          telegraph.npcSprite.y
        );
      }
    });
  }

  /**
   * Check if NPC has active telegraph
   * @param {string} npcId
   * @returns {boolean}
   */
  isCue(npcId) { return this.activeTelegraphs.get(npcId)?.cue === true; }

  isActive(npcId) {
    return this.activeTelegraphs.has(npcId);
  }

  /**
   * Clean up system
   */
  destroy() {
    // Hide all telegraphs
    this.activeTelegraphs.forEach((_, npcId) => {
      this.hide(npcId);
    });
    this.activeTelegraphs.clear();
  }
}
