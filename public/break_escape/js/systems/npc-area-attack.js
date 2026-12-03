/**
 * NPC area attack (EP3, lodge d20): an opt-in, telegraphed blast around a hostile NPC.
 *
 * A hostile with behavior.hostile.areaAttack winds up (a ring on the floor fills in for
 * windUpMs, and the NPC holds still), then the wave lands: the player takes `damage` only
 * if their feet are inside `radius` tiles of where the ring was drawn and no wall stands
 * between. The ring stays where it was drawn, so stepping out of it dodges the wave.
 *
 *   areaAttack: {
 *     radius: 3,          // tiles (1 to 6)
 *     windUpMs: 1500,     // the telegraph; never shorter than the time to walk out of the ring
 *     cooldownMs: 9000,   // from one wave landing to the next wind-up
 *     damage: 15,         // per ring (1 to 40)
 *     rings: 1,           // 2: a second ring winds up as soon as the first lands
 *     maxWaves: 0,        // 0: no limit; 1: one wave only
 *     blockedBy: "var",   // a global: while true it blocks one ring that would hit, then is cleared
 *     tellSprite: null    // reserved for the A1/A2 art; the stand-in is the ring and a tint
 *   }
 *
 * An NPC without the key is untouched: npc-behavior.js only calls tryStart when its
 * parsed hostile config has areaAttack. Under prefers-reduced-motion the ring does not
 * grow or pulse (its fill steps darker instead) and the landing does not shake the camera.
 */

import { TILE_SIZE, MOVEMENT_SPEED } from '../utils/constants.js';
import { playerCanBeAttacked, attacksPausedByUI, minigameBlocksAttacks } from './npc-attack-guard.js';
import { feetClear, playerFeet } from './interaction-walls.js';

export const AREA_ATTACK_LIMITS = {
  radius: [1, 6],
  windUpMs: [1000, 5000],
  cooldownMs: [1500, 60000],
  damage: [1, 40],
  rings: [1, 2],
  maxWaves: [0, 50]
};
// Reaction time added to the walk out of the ring when the wind-up is floored
export const AREA_REACTION_MS = 500;
// The player sets a wave off by coming this close: the ring plus one tile
export const AREA_TRIGGER_MARGIN_TILES = 1;
// Stand-in tell colours (until the A1/A2 art): a sickly violet ring
export const AREA_TELL_COLOUR = 0x9b3dff;
export const AREA_IMPACT_COLOUR = 0xd8b4ff;

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** The shortest fair wind-up for a ring of `radiusTiles`: walk out from its centre, plus reaction time. */
export function minimumWindUpMs(radiusTiles) {
  return Math.ceil((radiusTiles * TILE_SIZE / MOVEMENT_SPEED) * 1000 + AREA_REACTION_MS);
}

/**
 * Pure: the scenario's areaAttack block as numbers in range, or null when it is absent
 * or has no usable radius and damage. Accepts windupMs as a spelling of windUpMs.
 */
export function normaliseAreaAttack(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const radius = num(raw.radius);
  const damage = num(raw.damage);
  if (!(radius > 0) || !(damage > 0)) return null;
  const r = clamp(radius, AREA_ATTACK_LIMITS.radius);
  const wind = num(raw.windUpMs) ?? num(raw.windupMs) ?? 1500;
  return {
    radius: r,
    radiusPx: r * TILE_SIZE,
    windUpMs: Math.max(clamp(wind, AREA_ATTACK_LIMITS.windUpMs), minimumWindUpMs(r)),
    cooldownMs: clamp(num(raw.cooldownMs) ?? 9000, AREA_ATTACK_LIMITS.cooldownMs),
    damage: Math.round(clamp(damage, AREA_ATTACK_LIMITS.damage)),
    rings: Math.round(clamp(num(raw.rings) ?? 1, AREA_ATTACK_LIMITS.rings)),
    maxWaves: Math.round(clamp(num(raw.maxWaves) ?? 0, AREA_ATTACK_LIMITS.maxWaves)),
    blockedBy: typeof raw.blockedBy === 'string' && raw.blockedBy.trim() ? raw.blockedBy.trim() : null,
    tellSprite: typeof raw.tellSprite === 'string' && raw.tellSprite ? raw.tellSprite : null
  };
}

/** Pure: is point `p` inside the ring of `radiusPx` around `centre`? (the edge counts as inside) */
export function insideArea(centre, p, radiusPx) {
  if (!centre || !p) return false;
  const dx = p.x - centre.x;
  const dy = p.y - centre.y;
  return dx * dx + dy * dy <= radiusPx * radiusPx;
}

function prefersReducedMotion() {
  try { return globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; }
}

/** Where the NPC stands (feet / body centre), as the melee code measures it. */
function npcCentre(sprite) {
  const bc = sprite?.body?.center;
  if (bc && Number.isFinite(bc.x)) return { x: bc.x, y: bc.y, half: sprite.body.halfHeight, fallback: sprite.roomId };
  return { x: sprite.x, y: sprite.y, fallback: sprite.roomId };
}

/**
 * The game's wiring: the clock, the timer, the guards, the player, the damage and the
 * drawing. Tests pass their own.
 */
export function defaultAreaDeps(scene) {
  const w = () => globalThis.window || {};
  return {
    now: () => Date.now(),
    delay: (ms, fn) => {
      const t = scene?.time?.delayedCall?.(ms, fn);
      return { cancel: () => t?.remove?.(false) };
    },
    reducedMotion: prefersReducedMotion,
    playerFeet: () => (w().player ? playerFeet(w().player) : null),
    // No wave through a wall or into another room
    reaches: (centre, feet) => feetClear(centre, feet),
    strikeAllowed: () => playerCanBeAttacked() && !attacksPausedByUI() && !minigameBlocksAttacks(),
    npcAble: (npcId) => {
      const s = w().npcHostileSystem?.getState?.(npcId);
      return !!(s && s.isHostile && !s.isKO);
    },
    meleeBusy: (npcId) => w().npcCombat?.npcAttacking?.has?.(npcId) === true,
    holdNpc: (npcId) => w().npcCombat?.npcAttacking?.add?.(npcId),
    releaseNpc: (npcId) => w().npcCombat?.endAttack?.(npcId),
    getGlobal: (name) => w().gameState?.globalVariables?.[name],
    clearGlobal: (name) => {
      const gv = w().gameState?.globalVariables;
      if (!gv) return;
      const oldValue = gv[name];
      gv[name] = false;
      w().npcConversationStateManager?.broadcastGlobalVariableChange?.(name, false, 'hostile_area_wave');
      w().eventDispatcher?.emit?.(`global_variable_changed:${name}`, { name, value: false, oldValue });
      w().stateSync?.requestSoon?.();
    },
    hitPlayer: (npcId, centre, amount) => hitPlayer(npcId, centre, amount),
    emit: (name, data) => w().eventDispatcher?.emit?.(name, data),
    view: scene ? new AreaTellView(scene) : null
  };
}

/** The player is caught by a wave: damage, the hit feedback, a knockback away from the centre. */
function hitPlayer(npcId, centre, amount) {
  const w = globalThis.window;
  if (!w?.playerHealth) return;
  const npc = w.npcManager?.getNPC?.(npcId);
  w.playerHealth.damage(amount, { npcId, name: npc?.displayName || null });
  w.spriteEffects?.flashDamage?.(w.player);
  w.soundManager?.play?.('hit_impact');
  w.damageNumbers?.show?.(w.player.x, w.player.y - 30, amount, 'damage');
  w.screenEffects?.flashDamage?.();
  if (!prefersReducedMotion()) w.screenEffects?.shakePlayerHit?.();
}

/** Stand-in drawing (until the A2 art): a ring on the floor that fills in, then a flash. */
export class AreaTellView {
  constructor(scene) {
    this.scene = scene;
    this.tells = new Map();
  }

  tell(npcId, sprite, centre, spec, reduced) {
    this.clear(npcId, sprite);
    const s = this.scene;
    const edge = s.add.circle(centre.x, centre.y, spec.radiusPx, AREA_TELL_COLOUR, 0.12);
    edge.setStrokeStyle(3, AREA_TELL_COLOUR, 0.9);
    edge.setDepth(2);
    const fill = s.add.circle(centre.x, centre.y, spec.radiusPx, AREA_TELL_COLOUR, 0.28);
    fill.setDepth(2);
    const parts = { edge, fill, tweens: [], timers: [] };
    if (reduced) {
      // No growth or pulse: the fill steps darker in three even steps
      for (const [i, a] of [[1, 0.36], [2, 0.46]]) {
        parts.timers.push(s.time.delayedCall((spec.windUpMs * i) / 3, () => fill.active && fill.setFillStyle(AREA_TELL_COLOUR, a)));
      }
    } else {
      // The inner disc grows to the edge: when it meets it, the wave lands
      fill.setScale(0.05);
      parts.tweens.push(s.tweens.add({ targets: fill, scaleX: 1, scaleY: 1, alpha: 0.55, duration: spec.windUpMs, ease: 'Quad.easeIn' }));
      parts.tweens.push(s.tweens.add({ targets: edge, alpha: 0.6, duration: 200, yoyo: true, repeat: -1 }));
    }
    // Stand-in for the tell animation: tint the creature while it gathers itself
    // (the tint it had, from lighting or a scenario action, comes back after)
    if (sprite?.setTint) {
      parts.prevTint = sprite.isTinted ? sprite.tintTopLeft : null;
      sprite.setTint(AREA_TELL_COLOUR);
    }
    this.tells.set(npcId, parts);
  }

  impact(npcId, sprite, centre, spec, reduced) {
    this.clear(npcId, sprite);
    const s = this.scene;
    const flash = s.add.circle(centre.x, centre.y, spec.radiusPx, AREA_IMPACT_COLOUR, 0.5);
    flash.setDepth(2);
    if (reduced) {
      s.time.delayedCall(250, () => flash.destroy());
    } else {
      s.tweens.add({ targets: flash, alpha: 0, scaleX: 1.15, scaleY: 1.15, duration: 350, onComplete: () => flash.destroy() });
    }
  }

  clear(npcId, sprite) {
    const parts = this.tells.get(npcId);
    if (!parts) return;
    parts.tweens.forEach(t => t?.remove?.());
    parts.timers.forEach(t => t?.remove?.(false));
    parts.edge?.destroy?.();
    parts.fill?.destroy?.();
    if (sprite && !sprite.destroyed && sprite.setTint) {
      if (parts.prevTint !== null && parts.prevTint !== undefined) sprite.setTint(parts.prevTint);
      else sprite.clearTint?.();
    }
    this.tells.delete(npcId);
  }
}

export class NPCAreaAttacks {
  constructor(deps) {
    this.deps = deps;
    this.state = new Map(); // npcId -> { lastLandedAt, waves, winding, ring, timer, centre }
  }

  stateFor(npcId) {
    let st = this.state.get(npcId);
    if (!st) {
      st = { lastLandedAt: null, waves: 0, winding: false, ring: 0, timer: null, centre: null };
      this.state.set(npcId, st);
    }
    return st;
  }

  /** The authored block, range-checked once per object (tryStart runs every frame). */
  specFor(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.radiusPx) return raw;
    this.specs ??= new WeakMap();
    if (!this.specs.has(raw)) this.specs.set(raw, normaliseAreaAttack(raw));
    return this.specs.get(raw);
  }

  isWindingUp(npcId) {
    return this.state.get(npcId)?.winding === true;
  }

  /**
   * Start a wave if it may: hostile and standing, not mid-punch, the player close (the ring
   * plus a tile) with no wall between, nothing pausing attacks, the cooldown over and waves
   * left. Returns true when a wind-up started (the caller stops the NPC moving).
   */
  tryStart(npcId, sprite, rawSpec) {
    const spec = this.specFor(rawSpec);
    if (!spec || !sprite || sprite.destroyed) return false;
    const d = this.deps;
    const st = this.stateFor(npcId);
    if (st.winding) return false;
    if (spec.maxWaves > 0 && st.waves >= spec.maxWaves) return false;
    if (st.lastLandedAt !== null && d.now() - st.lastLandedAt < spec.cooldownMs) return false;
    if (!d.npcAble(npcId) || d.meleeBusy(npcId) || !d.strikeAllowed()) return false;
    const feet = d.playerFeet();
    const centre = npcCentre(sprite);
    const triggerPx = spec.radiusPx + AREA_TRIGGER_MARGIN_TILES * TILE_SIZE;
    if (!feet || !insideArea(centre, feet, triggerPx) || !d.reaches(centre, feet)) return false;
    this.windUp(npcId, sprite, spec, centre, 1);
    return true;
  }

  windUp(npcId, sprite, spec, centre, ring) {
    const d = this.deps;
    const st = this.stateFor(npcId);
    st.winding = true;
    st.ring = ring;
    st.centre = centre;
    d.holdNpc(npcId);
    const reduced = d.reducedMotion();
    d.view?.tell(npcId, sprite, centre, spec, reduced);
    globalThis.window?.soundManager?.play?.('ui_alert_1');
    d.emit('hostile_area_windup', { npcId, ring, radius: spec.radius, windUpMs: spec.windUpMs });
    st.timer = d.delay(spec.windUpMs, () => this.land(npcId, sprite, spec));
  }

  /** The wave lands. Returns 'hit', 'blocked', 'miss' or 'cancelled'. */
  land(npcId, sprite, spec) {
    const d = this.deps;
    const st = this.stateFor(npcId);
    if (!st.winding) return 'cancelled';
    st.winding = false;
    st.timer = null;
    const centre = st.centre;
    d.releaseNpc(npcId);
    // Knocked out, gone, or a conversation/cutscene opened: the wave fizzles, uncounted
    if (!sprite || sprite.destroyed || !d.npcAble(npcId) || !d.strikeAllowed()) {
      d.view?.clear(npcId, sprite);
      return 'cancelled';
    }
    const reduced = d.reducedMotion();
    d.view?.impact(npcId, sprite, centre, spec, reduced);
    const feet = d.playerFeet();
    let outcome = 'miss';
    if (feet && insideArea(centre, feet, spec.radiusPx) && d.reaches(centre, feet)) {
      if (spec.blockedBy && d.getGlobal(spec.blockedBy) === true) {
        d.clearGlobal(spec.blockedBy);
        outcome = 'blocked';
      } else {
        d.hitPlayer(npcId, centre, spec.damage);
        outcome = 'hit';
      }
    }
    d.emit('hostile_area_wave', { npcId, ring: st.ring, outcome, damage: outcome === 'hit' ? spec.damage : 0 });
    if (st.ring < spec.rings) {
      this.windUp(npcId, sprite, spec, npcCentre(sprite), st.ring + 1);
      return outcome;
    }
    st.waves += 1;
    st.lastLandedAt = d.now();
    return outcome;
  }

  /** Call off a running wind-up (the NPC calmed down, was removed, or the player restarted). */
  cancel(npcId, sprite) {
    const st = this.state.get(npcId);
    if (!st?.winding) return;
    st.timer?.cancel?.();
    st.winding = false;
    st.timer = null;
    this.deps.releaseNpc(npcId);
    this.deps.view?.clear(npcId, sprite);
  }
}
