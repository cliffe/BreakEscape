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
 *     cooldownMs: 9000,   // from one wave landing to the next wind-up (at least 6000)
 *     damage: 15,         // per ring (1 to 15, so a missed two-ring cycle costs at most 30 of 100 HP)
 *     rings: 1,           // 2: a second ring winds up as soon as the first lands
 *     maxWaves: 0,        // 0: no limit; 1: one wave only
 *     blockedBy: "var",   // a global: while true it blocks one ring that would hit, then is cleared
 *     hitMessage: null,   // optional: a short toast the first time this NPC's wave hurts you (e.g. "Get out of the ring!")
 *     tellSprite: null    // reserved for the A1/A2 art; the stand-in is the ring and a tint
 *   }
 *
 * An NPC without the key is untouched: npc-behavior.js only calls tryStart when its
 * parsed hostile config has areaAttack. Under prefers-reduced-motion the ring does not
 * grow or pulse: the inner disc jumps to a third, two thirds and the full ring, each with a
 * tick, and the landing does not shake the camera. Every landing has a sound (hit, miss,
 * ward block), so the rhythm can be learnt by ear.
 *
 * The ring and the flash draw above the floors and the NPCs and, in a lit room, above the
 * light map (areaTellDepth), so the tell can be read in the darkest room.
 *
 * The NPC is held through npcCombat.npcAttacking for the wind-up, as a punch's wind-up is,
 * and that is deliberate: it cannot punch meanwhile, a guarding style drops its guard
 * (npc-combat.js isGuarding), an armouredWindup style shrugs off hit stagger, and the
 * landing opens the style's recovery window (endAttack): the punish window after a wave.
 *
 * Events: hostile_area_windup and hostile_area_wave (also hostile_area_wave:<npcId>), with
 * { npcId, ring, outcome: 'hit' | 'miss' | 'blocked', damage }. A mapping on them must not
 * open a conversation or cutscene: those pause attacks, so every wave would fizzle. Use a
 * bark or a lighting_dip.
 *
 * Not kept across a reload (EP3 v1, plan G21 deferral): the wave count and the cooldown are
 * in memory only, so a reload re-arms a maxWaves: 1 wave once. A used ward stays used (it is
 * a synced global).
 */

import { TILE_SIZE, MOVEMENT_SPEED, LIGHT_DEPTH, overlayDepth } from '../utils/constants.js';
import { playerCanBeAttacked, attacksPausedByUI, minigameBlocksAttacks } from './npc-attack-guard.js';
import { feetClear, playerFeet } from './interaction-walls.js';
import { isGone } from '../utils/phaser-alive.js';

export const AREA_ATTACK_LIMITS = {
  radius: [1, 6],
  windUpMs: [1000, 5000],
  cooldownMs: [6000, 60000],
  damage: [1, 15],
  rings: [1, 2],
  maxWaves: [0, 50]
};
// Reaction time added to the walk out of the ring when the wind-up is floored
export const AREA_REACTION_MS = 500;
// The player sets a wave off by coming this close: the ring plus one tile (no margin when
// maxWaves caps the attack, so a capped wave starts only on a player it can hit)
export const AREA_TRIGGER_MARGIN_TILES = 1;
// Stand-in tell colours (until the A1/A2 art): a sickly violet ring
export const AREA_TELL_COLOUR = 0x9b3dff;
export const AREA_IMPACT_COLOUR = 0xd8b4ff;
// The landing flash when the wave hurts you: red, so a hit reads differently from a miss
export const AREA_HIT_COLOUR = 0xff3b3b;

// Sounds: the wind-up, the reduced-motion countdown tick, and one per landing outcome
export const AREA_SOUNDS = { windup: 'ui_alert_1', tick: 'keypad_beep', hit: 'hit_impact', miss: 'ui_reject', blocked: 'ui_confirm' };
// Above the floors and NPCs; in a lit room above the light map too (as damage numbers are)
export const AREA_TELL_BASE_DEPTH = 890;
// Unlit: just under the unlit bubbles (8500), the LOS cone (9999) and the combat screen flash
// (10000), above every floor and sprite. Damage numbers (1000) and health bars (850) are raw
// depths there, below any far floor, so the ring cannot sit under them (EP3 R2-m2).
export const AREA_TELL_UNLIT_DEPTH = 8400;
export function areaTellDepth() {
  return globalThis.window?.lightingSystem ? overlayDepth(AREA_TELL_BASE_DEPTH) : AREA_TELL_UNLIT_DEPTH;
}

const playSound = (key) => { try { globalThis.window?.soundManager?.play?.(key); } catch (e) { /* no sound */ } };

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
    hitMessage: typeof raw.hitMessage === 'string' && raw.hitMessage.trim() ? raw.hitMessage.trim().slice(0, 120) : null,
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
 * A clock that stops when the scene is paused. Phaser 3.60's scene.time.now follows real time
 * (it jumps forward on resume), so the cooldown adds up the update delta instead: a paused
 * scene gets no update events. Falls back to the wall clock without a scene.
 */
export function pauseSafeClock(scene) {
  const ev = scene?.events;
  if (!ev?.on) return () => Date.now();
  let elapsed = 0;
  const tick = (_time, delta) => { if (Number.isFinite(delta) && delta > 0) elapsed += delta; };
  ev.on('update', tick);
  ev.once?.('shutdown', () => ev.off?.('update', tick));
  return () => elapsed;
}

/**
 * The game's wiring: the clock, the timer, the guards, the player, the damage and the
 * drawing. Tests pass their own.
 */
export function defaultAreaDeps(scene) {
  const w = () => globalThis.window || {};
  return {
    // Pause-safe: a paused scene does not count down the cooldown (the wind-up timer freezes with it)
    now: pauseSafeClock(scene),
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
    // A boss phase change holds every attack for its beat
    inBeat: (npcId) => w().npcCombat?.inPhaseBeat?.(npcId) === true,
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
    sound: playSound,
    toast: (msg) => { try { globalThis.window?.gameAlert?.(msg, 'warning', '', 4000, { neverWait: true }); } catch (e) { /* no toast */ } },
    emit: (name, data) => w().eventDispatcher?.emit?.(name, data),
    view: scene ? new AreaTellView(scene) : null
  };
}

/** The player is caught by a wave: damage and the hit feedback (no knockback; no shake under reduced motion). */
export function hitPlayer(npcId, centre, amount) {
  const w = globalThis.window;
  if (!w?.playerHealth) return;
  const npc = w.npcManager?.getNPC?.(npcId);
  w.playerHealth.damage(amount, npc?.roleLabel === true ? { npcId, name: npc?.displayName || null, roleLabel: true } : { npcId, name: npc?.displayName || null });
  w.spriteEffects?.flashDamage?.(w.player);
  w.damageNumbers?.show?.(w.player.x, w.player.y - 30, amount, 'damage');
  w.screenEffects?.flashDamage?.();
  if (!prefersReducedMotion()) w.screenEffects?.shakePlayerHit?.();
}

/** Stand-in drawing (until the A2 art): a ring on the floor that fills in, then a flash. */
export class AreaTellView {
  constructor(scene, sound = playSound) {
    this.scene = scene;
    this.sound = sound;
    this.tells = new Map();
  }

  tell(npcId, sprite, centre, spec, reduced) {
    this.clear(npcId, sprite);
    const s = this.scene;
    const depth = areaTellDepth();
    const edge = s.add.circle(centre.x, centre.y, spec.radiusPx, AREA_TELL_COLOUR, 0.12);
    edge.setStrokeStyle(3, AREA_TELL_COLOUR, 0.9);
    edge.setDepth(depth);
    const fill = s.add.circle(centre.x, centre.y, spec.radiusPx, AREA_TELL_COLOUR, 0.4);
    fill.setDepth(depth);
    const parts = { edge, fill, tweens: [], timers: [], sprite };
    if (reduced) {
      // No growth or pulse: the inner disc starts at nothing (the edge only), then steps to a
      // third at T/3, two thirds at 2T/3 and full at T, the landing, each with a tick.
      // Discrete steps, not animation.
      fill.setScale(0.001);
      for (const i of [1, 2, 3]) {
        parts.timers.push(s.time.delayedCall((spec.windUpMs * i) / 3, () => {
          if (fill.active === false) return;
          fill.setScale(i / 3);
          if (i < 3) this.sound(AREA_SOUNDS.tick);
        }));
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
      const fx = globalThis.window?.spriteEffects;
      // Save the resting tint, not a punch's live red flash, or the flash colour sticks
      parts.prevTint = fx?.restingTint ? fx.restingTint(sprite) : (sprite.isTinted ? sprite.tintTopLeft : null);
      sprite.setTint(AREA_TELL_COLOUR);
    }
    this.tells.set(npcId, parts);
  }

  /** Put the tell tint back if something else (a punch's flash) cleared it mid-wind-up. */
  keepTint(npcId, sprite) {
    const parts = this.tells.get(npcId);
    if (!parts || sprite?.active === false || isGone(sprite) || !sprite.setTint) return;
    // A punch's hit flash restores the tint it found when it ends: leave it be until then
    if (globalThis.window?.spriteEffects?.activeTints?.has?.(sprite)) return;
    if (!sprite.isTinted || sprite.tintTopLeft !== AREA_TELL_COLOUR) sprite.setTint(AREA_TELL_COLOUR);
  }

  impact(npcId, sprite, centre, spec, reduced, outcome) {
    this.clear(npcId, sprite);
    const s = this.scene;
    const flash = s.add.circle(centre.x, centre.y, spec.radiusPx, outcome === 'hit' ? AREA_HIT_COLOUR : AREA_IMPACT_COLOUR, outcome === 'hit' ? 0.6 : 0.5);
    flash.setDepth(areaTellDepth());
    if (reduced) {
      s.time.delayedCall(250, () => flash.destroy());
    } else {
      s.tweens.add({ targets: flash, alpha: 0, scaleX: 1.15, scaleY: 1.15, duration: 350, onComplete: () => flash.destroy() });
    }
  }

  clear(npcId, sprite) {
    const parts = this.tells.get(npcId);
    if (!parts) return;
    parts.tweens.forEach(t => t?.stop?.());
    parts.timers.forEach(t => t?.remove?.(false));
    parts.edge?.destroy?.();
    parts.fill?.destroy?.();
    if (sprite?.active !== false && !isGone(sprite) && sprite.setTint) {
      const prev = parts.prevTint ?? null;
      // A punch flash running now recorded the tell's violet as its resting tint: hand it the
      // tint from before the tell instead, and let the flash put that back when it ends
      if (!globalThis.window?.spriteEffects?.setRestingTint?.(sprite, prev)) {
        if (prev !== null) sprite.setTint(prev);
        else sprite.clearTint?.();
      }
    }
    this.tells.delete(npcId);
  }
}

export class NPCAreaAttacks {
  constructor(deps) {
    this.deps = deps;
    this.state = new Map(); // npcId -> { lastLandedAt, waves, winding, ring, timer, centre }
    this.toasted = new Set(); // hitMessage texts already shown: several NPCs sharing one message toast it once, not once each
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
    this.specs ??= new WeakMap();
    if (!this.specs.has(raw)) this.specs.set(raw, normaliseAreaAttack(raw));
    return this.specs.get(raw);
  }

  isWindingUp(npcId) {
    return this.state.get(npcId)?.winding === true;
  }

  /**
   * The hostile update's per-tick question: is this NPC winding up (hold it still)? A gone
   * sprite calls the wave off; a tell tint wiped by a punch's flash is put back.
   */
  holding(npcId, sprite) {
    if (!this.isWindingUp(npcId)) return false;
    if (sprite?.active === false || isGone(sprite)) { this.cancel(npcId, sprite); return false; }
    this.deps.view?.keepTint?.(npcId, sprite);
    return true;
  }

  /**
   * Call wind-ups off on a KO, a hostile NPC turning calm, or a hidden NPC, so the ring
   * and the tint go at once rather than at the end of the wind-up.
   * @param {object} dispatcher - window.eventDispatcher
   * @param {(npcId: string) => object} spriteOf
   */
  watch(dispatcher, spriteOf = () => null) {
    if (!dispatcher?.on) return;
    const off = (npcId) => { if (npcId && this.isWindingUp(npcId)) this.cancel(npcId, spriteOf(npcId)); };
    dispatcher.on('npc_ko', (d) => off(d?.npcId));
    dispatcher.on('npc_hostile_state_changed', (d) => { if (d?.isHostile === false) off(d.npcId); });
    dispatcher.on('npc_hidden', (d) => off(d?.npcId));
  }

  /**
   * Start a wave if it may: hostile and standing, not mid-punch, the player close (the ring
   * plus a tile) with no wall between, nothing pausing attacks, the cooldown over and waves
   * left. Returns true when a wind-up started (the caller stops the NPC moving).
   */
  tryStart(npcId, sprite, rawSpec) {
    const spec = this.specFor(rawSpec);
    if (!spec || sprite?.active === false || isGone(sprite)) return false;
    const d = this.deps;
    const st = this.stateFor(npcId);
    if (st.winding) return false;
    if (spec.maxWaves > 0 && st.waves >= spec.maxWaves) return false;
    if (st.lastLandedAt !== null && d.now() - st.lastLandedAt < spec.cooldownMs) return false;
    if (!d.npcAble(npcId) || d.meleeBusy(npcId) || !d.strikeAllowed()) return false;
    if (d.inBeat?.(npcId)) return false;
    const feet = d.playerFeet();
    const centre = npcCentre(sprite);
    // A capped attack (maxWaves) starts only with the player inside the ring: the margin would
    // spend its only wave on a miss, the player watching from just outside (L7 live run 1, step 6)
    const margin = spec.maxWaves > 0 ? 0 : AREA_TRIGGER_MARGIN_TILES;
    const triggerPx = spec.radiusPx + margin * TILE_SIZE;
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
    d.sound?.(AREA_SOUNDS.windup);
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
    if (sprite?.active === false || isGone(sprite) || !d.npcAble(npcId) || !d.strikeAllowed()) {
      d.view?.clear(npcId, sprite);
      return 'cancelled';
    }
    const reduced = d.reducedMotion();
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
    d.view?.impact(npcId, sprite, centre, spec, reduced, outcome);
    d.sound?.(AREA_SOUNDS[outcome]);
    if (outcome === 'hit' && spec.hitMessage && !this.toasted.has(spec.hitMessage)) {
      this.toasted.add(spec.hitMessage);
      d.toast?.(spec.hitMessage);
    }
    const wave = { npcId, ring: st.ring, outcome, damage: outcome === 'hit' ? spec.damage : 0 };
    d.emit('hostile_area_wave', wave);
    d.emit(`hostile_area_wave:${npcId}`, wave);
    if (st.ring < spec.rings) {
      this.windUp(npcId, sprite, spec, npcCentre(sprite), st.ring + 1);
      return outcome;
    }
    st.waves += 1;
    st.lastLandedAt = d.now();
    return outcome;
  }

  /**
   * Call off a running wind-up (the NPC calmed down, was removed, or the player restarted).
   * `restartCooldown` (a boss phase change) also starts the cooldown over, so the next wave waits a full
   * cooldown instead of winding up again at once.
   */
  cancel(npcId, sprite, { restartCooldown = false } = {}) {
    const st = this.state.get(npcId);
    if (!st?.winding) return;
    st.timer?.cancel?.();
    st.winding = false;
    st.timer = null;
    if (restartCooldown) st.lastLandedAt = this.deps.now();
    this.deps.releaseNpc(npcId);
    this.deps.view?.clear(npcId, sprite);
  }
}
