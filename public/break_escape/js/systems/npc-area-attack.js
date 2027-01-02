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
 *     tellSprite: null,   // reserved for the A1/A2 art; the stand-in is the ring and a tint
 *     tell: "ring",       // "stomp": the NPC rears and stamps down in time with the ring (below)
 *     cracks: null        // stomp only, optional: a floor image (path under assets/) left at the landing
 *   }
 *
 * tell "stomp" (point 32, Dagon): the ring, sounds, radius, damage and timings are the same as
 * "ring"; only the NPC's body language changes. With an atlas animation "stomp_<direction>"
 * (npc-<id>-stomp-<dir>) the first frame is held, then the rest run at the animation's own speed
 * (faster if windUpMs is too short for them), so that the LAST frame begins as the wave lands
 * (stompFrameAt, read off the wind-up timer that does the damage). Without one, a stand-in in code: late in the wind-up the sprite jumps 28 px at normal
 * scale (its physics body stays put), hangs a moment and drops fast, landing on the hit. While
 * he is up a dark oval on the floor shrinks under him (in place of his drop shadow, if the
 * mission has them). On landing: a short squash, a dust ring and a small camera shake (none once the player has left the room).
 * Under reduced motion: a 4 px rise in two steps, no squash, dust or shake. No violet tint. A
 * KO, calm-down or anything else that cancels the wind-up puts him straight back on his feet.
 * Rest (restMs, stomp default 1500): a slow pale tint pulses twice (steady under reduced motion),
 * and with stomp frames the landing frame is held until the last 200 ms, when the first two
 * frames play backwards to stand him up.
 * Cracks: dark lines drawn from the feet to the ring's edge during the warning, fading after
 * the hit, on the floor under everybody. A `cracks` picture that loads is used instead.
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

import { TILE_SIZE, MOVEMENT_SPEED, overlayDepth } from '../utils/constants.js';
import { playerCanBeAttacked, attacksPausedByUI, minigameBlocksAttacks } from './npc-attack-guard.js';
import { feetClear, playerFeet, roomIdAtFeet } from './interaction-walls.js';
import { isGone } from '../utils/phaser-alive.js';

export const AREA_ATTACK_LIMITS = {
  radius: [1, 6],
  windUpMs: [1000, 5000],
  cooldownMs: [6000, 60000],
  damage: [1, 15],
  rings: [1, 2],
  maxWaves: [0, 50],
  restMs: [0, 3000]
};
// How long a stomp rests after landing unless restMs says otherwise (other tells: no rest)
export const STOMP_REST_MS = 1500;
// With stomp frames: the first two, backwards, in the last part of the rest
export const STOMP_STAND_MS = 200;
// A second ring: the first ring's landing frame stays this long into the next wind-up
export const STOMP_LANDING_SHOW_MS = 120;
// The rest's tint (multiplied over the sprite), and how often it swells during one rest
export const REST_TINT = 0x9fd4ff;
export const REST_PULSES = 2;
// The stand-in's crouch during a rest: down, held, then up, finishing just before the rest ends
// so that nothing is left to snap back when he walks
export const STOMP_CROUCH = { downMs: 70, riseMs: 200, endGapMs: 40 };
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
// Stomp stand-in: the rise in px at sprite scale 1, then the jump's rise, hang and drop, ending on the hit
export const STOMP_RISE_PX = 28;
export const STOMP_RISE_REDUCED_PX = 4;
export const STOMP_RISE_MS = 220;
export const STOMP_HANG_MS = 260;
export const STOMP_DROP_MS = 120;
// The floor oval under him while he is up, at sprite scale 1
export const STOMP_SHADOW = { w: 28, h: 10, colour: 0x07040c, alpha: 0.92 };
export const STOMP_SQUASH = { ms: 140, x: 0.08, y: 0.12 };
export const STOMP_DUST_MS = 420;
export const STOMP_DUST = { puffs: 44, from: 10, to: 64, colours: [0xf4ecd8, 0xd9ccb0] };
export const CRACK_COLOUR = 0x140c1c;
// Room-local y where the floor starts (two wall rows above it), as atmosphere/shadows.js has it
export const FLOOR_TOP_PX = 2 * TILE_SIZE;
// Depth steps over the cracks: the stomp ring's inner disc, then the oval under him
export const STOMP_FILL_ABOVE_CRACKS = 0.01;
export const STOMP_OVAL_ABOVE_CRACKS = 0.02;
// The landing shake (not under reduced motion), and how long the cracks image stays
export const STOMP_SHAKE = { ms: 160, intensity: 0.004 };
export const STOMP_CRACKS_MS = 1500;
export const AREA_TELLS = ['ring', 'stomp'];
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
    tellSprite: typeof raw.tellSprite === 'string' && raw.tellSprite ? raw.tellSprite : null,
    tell: raw.tell === 'stomp' ? 'stomp' : 'ring',
    cracks: raw.tell === 'stomp' ? cracksPath(raw.cracks) : null,
    restMs: Math.round(clamp(num(raw.restMs) ?? (raw.tell === 'stomp' ? STOMP_REST_MS : 0), AREA_ATTACK_LIMITS.restMs))
  };
}

/** Pure: a safe image path under assets/ ("vfx/stomp_cracks.png"), or null. */
export function cracksPath(v) {
  if (typeof v !== 'string') return null;
  const p = v.trim();
  return /^[A-Za-z0-9_\-]+(\/[A-Za-z0-9_\-]+)*\.png$/.test(p) ? p : null;
}

/** The texture key a cracks image loads under. */
export function cracksTextureKey(path) {
  return `area-cracks:${path}`;
}

/** Every distinct cracks path in a scenario (any areaAttack block, byDifficulty patches included). */
export function collectCracksPaths(scenario) {
  const out = new Set();
  const seen = new Set();
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 40 || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) { node.forEach(n => walk(n, depth + 1)); return; }
    const aa = node.areaAttack;
    if (aa && typeof aa === 'object' && aa.tell === 'stomp') {
      const p = cracksPath(aa.cracks);
      if (p) out.add(p);
    }
    for (const v of Object.values(node)) walk(v, depth + 1);
  };
  walk(scenario, 0);
  return [...out];
}

/**
 * Queue the scenario's cracks images in the loader pass (only those named, so a scenario
 * without one asks for nothing). A missing file is skipped: the landing checks the texture.
 */
export function queueAreaCracks(scene, scenario) {
  const load = scene?.load;
  if (!load?.image) return;
  for (const p of collectCracksPaths(scenario)) {
    const key = cracksTextureKey(p);
    if (!scene.textures?.exists?.(key)) load.image(key, p);
  }
}

/** Pure: the stand-in's height (px) at wind-up progress t (0..1): on the ground, a quick rise, a hang, a fast drop to 0 at t = 1. */
export function stompLiftAt(t, rise, windUpMs = 1500) {
  if (!(t > 0) || t >= 1) return 0;
  const air = t * windUpMs - (windUpMs - STOMP_RISE_MS - STOMP_HANG_MS - STOMP_DROP_MS);   // ms since take-off
  if (air <= 0) return 0;
  if (air < STOMP_RISE_MS) return rise * Math.sin((air / STOMP_RISE_MS) * Math.PI / 2);
  if (air <= STOMP_RISE_MS + STOMP_HANG_MS) return rise;
  const k = (air - STOMP_RISE_MS - STOMP_HANG_MS) / STOMP_DROP_MS;
  return rise * Math.max(0, 1 - k * k);
}

/**
 * Pure: which of `count` stomp frames shows `ms` into the wind-up. The last begins at windUpMs (the
 * damage), those before it run back from there at `frameMs` each, and the first fills what is left.
 */
export function stompFrameAt(ms, windUpMs, count, frameMs) {
  if (!(count > 1)) return 0;
  if (ms >= windUpMs) return count - 1;
  const each = Math.min(frameMs, windUpMs / count);
  return Math.max(0, count - 1 - Math.ceil((windUpMs - ms) / each));
}

/** Pure: how strong the rest's tint is (0..1) `ms` into it: two swells, or steady under reduced motion. */
export function restTintAt(ms, restMs, reduced = false) {
  if (!(restMs > 0) || !(ms >= 0) || ms >= restMs) return 0;
  return reduced ? 1 : Math.sin((ms / restMs) * REST_PULSES * Math.PI) ** 2;
}

/** Pure: the colour `amount` (0..1) of the way from `from` to `to`. */
export function mixColour(from, to, amount) {
  const part = (shift) => Math.round(((from >> shift) & 255) + (((to >> shift) & 255) - ((from >> shift) & 255)) * amount) << shift;
  return part(16) | part(8) | part(0);
}

/** Show one frame of a stomp, held: the animation is current but not running on its own clock. */
function holdStompFrame(sprite, key, frame) {
  if (frame == null || !sprite?.anims) return;
  if (sprite.anims.currentAnim?.key !== key) sprite.anims.play?.({ key, repeat: 0 });
  sprite.anims.stop?.();
  sprite.anims.setCurrentFrame?.(frame);
}

/** Pure: how far the stand-in rears for a sprite at this scale. */
export function stompRisePx(scale) {
  const s = Number.isFinite(scale) && scale !== 0 ? Math.abs(scale) : 1;
  return Math.round(STOMP_RISE_PX * s);
}

/**
 * Squash the drawn sprite towards its feet (scale ky down, kx wide) while its body keeps the same world box.
 * Returns the function that puts everything back.
 */
export function applyStompSquash(sprite) {
  const body = sprite?.body;
  if (!sprite?.setScale || !sprite.setOrigin || !body?.offset || !(sprite.height > 0)) return null;
  const was = { sx: sprite.scaleX, sy: sprite.scaleY, ox: sprite.originX, oy: sprite.originY,
    offX: body.offset.x, offY: body.offset.y, w: body.sourceWidth, h: body.sourceHeight };
  const W = sprite.width, H = sprite.height;
  const feet = was.offY + was.h;                       // the feet row, in frame pixels
  const set = (kx, ky) => {
    const oy = feet - (feet - was.oy * H) / ky;        // the origin that leaves the feet where they are
    const ox = was.ox * W;
    sprite.setScale(was.sx * kx, was.sy * ky);
    sprite.setOrigin(was.ox, oy / H);
    body.offset.x = ox + (was.offX - ox) / kx;
    body.offset.y = oy + (was.offY - was.oy * H) / ky;
    body.sourceWidth = was.w / kx;
    body.sourceHeight = was.h / ky;
  };
  return {
    step: (amount) => set(1 + STOMP_SQUASH.x * amount, 1 - STOMP_SQUASH.y * amount),
    restore: () => {
      if (sprite.active === false || isGone(sprite)) return;
      sprite.setScale(was.sx, was.sy);
      sprite.setOrigin(was.ox, was.oy);
      body.offset.x = was.offX; body.offset.y = was.offY;
      body.sourceWidth = was.w; body.sourceHeight = was.h;
    }
  };
}

/** Pure: how deep the crouch is (0..1) at `ms` into a rest of `restMs`. */
export function stompCrouchAt(ms, restMs) {
  const riseEnd = Math.max(0, restMs - STOMP_CROUCH.endGapMs);
  const riseFrom = Math.max(0, riseEnd - STOMP_CROUCH.riseMs);
  const downMs = Math.min(STOMP_CROUCH.downMs, riseFrom);
  if (ms >= riseEnd) return 0;
  if (ms > riseFrom) return (1 + Math.cos(Math.PI * (ms - riseFrom) / (riseEnd - riseFrom))) / 2;
  if (ms < downMs) return Math.sin((Math.PI / 2) * (ms / downMs));
  return 1;
}

/** Pure: 6 to 8 jagged lines from the centre to the ring's edge, as whole-pixel points ordered outwards. */
export function crackLines(centre, radiusPx) {
  let seed = (Math.round(centre.x) * 73 + Math.round(centre.y) * 151) >>> 0;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const count = 6 + Math.floor(rand() * 3);
  const lines = [];
  for (let i = 0; i < count; i++) {
    const a = ((i + (rand() - 0.5) * 0.5) / count) * Math.PI * 2;
    const pts = [];
    const steps = Math.max(3, Math.round(radiusPx / 10));
    for (let k = 0; k <= steps; k++) {
      const r = (radiusPx * k) / steps;
      const side = k === 0 || k === steps ? 0 : (k % 2 ? 1 : -1) * (1 + rand() * 4);
      pts.push({ x: Math.round(centre.x + Math.cos(a) * r - Math.sin(a) * side), y: Math.round(centre.y + Math.sin(a) * r + Math.cos(a) * side), r });
    }
    lines.push(pts);
  }
  return lines;
}

/** The floor between the walls of a room: its top under the back wall, and one tile in at each side. Null when unknown. */
export function floorBounds(roomId) {
  const room = globalThis.window?.rooms?.[roomId];
  const width = room?.map?.widthInPixels;
  if (!room?.position || !(width > 2 * TILE_SIZE)) return null;
  const { x, y } = room.position;
  return { top: y + FLOOR_TOP_PX, left: x + TILE_SIZE, right: x + width - TILE_SIZE };
}

/** Cut each line where its 2x2 blocks would leave the floor; what stays keeps its shape and its `r`, so its timing. */
export function clipCracks(lines, bounds) {
  if (!bounds) return lines;
  const on = (p) => p.y >= bounds.top && p.x >= bounds.left && p.x + 2 <= bounds.right;
  return lines.map((pts) => {
    const out = [];
    for (let k = 0; k < pts.length; k++) {
      const b = pts[k];
      if (on(b)) { out.push(b); continue; }
      const a = out[out.length - 1];
      if (a) {
        // The last whole pixel on the floor along the step that leaves it
        const n = Math.max(1, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        let last = null;
        for (let i = 1; i < n; i++) {
          const q = { x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n), r: a.r + ((b.r - a.r) * i) / n };
          if (!on(q)) break;
          last = q;
        }
        if (last) out.push(last);
      }
      break;
    }
    return out;
  });
}

/** Draw the lines out to `reach` px from the centre, in 2x2 pixel blocks. */
export function drawCracks(g, lines, reach) {
  g.clear();
  g.fillStyle(CRACK_COLOUR, 0.9);
  for (const pts of lines) {
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k];
      if (a.r >= reach) break;
      const part = Math.min(1, (reach - a.r) / (b.r - a.r));
      const n = Math.max(1, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      for (let i = 0; i <= Math.floor(n * part); i++) {
        g.fillRect(Math.round(a.x + ((b.x - a.x) * i) / n), Math.round(a.y + ((b.y - a.y) * i) / n), 2, 2);
      }
    }
  }
}

/** On the floor: over the room's painted layers (and daylight), under every shadow, object and person. */
function floorDepth(roomId, centre, radiusPx) {
  const top = globalThis.window?.roomLayerDepthsFor?.(roomId)?.other;
  return Number.isFinite(top) ? top + 0.03 : centre.y - radiusPx - TILE_SIZE * 2;
}

/** The stomp animation key for the NPC's facing, when its atlas has frames for it. */
export function stompAnimKey(scene, npcId, direction) {
  if (!direction) return null;
  const key = `npc-${npcId}-stomp-${direction}`;
  return (scene?.anims?.get?.(key)?.frames?.length || 0) > 0 ? key : null;
}

/**
 * Draw the sprite `px` (whole pixels) higher than usual by moving its origin, never its
 * position: sprite.y is what depth sorting, the health bar and a teleport use, so none of
 * them see the rise. The body offset moves with the origin, so feet, collisions and the
 * melee centre do not shift either.
 */
export function applyStompLift(sprite, lift, px) {
  const v = Math.round(px);
  const d = v - lift.applied;
  if (!d) return;
  lift.applied = v;
  if (sprite) sprite._stompLiftPx = v;   // the shadow stays on the floor (atmosphere/shadows.js charRow)
  if (!sprite || sprite.active === false || isGone(sprite) || !sprite.setOrigin || !(sprite.displayHeight > 0)) return;
  sprite.setOrigin(sprite.originX, sprite.originY + d / sprite.displayHeight);
  if (sprite.body?.offset) sprite.body.offset.y += d / (sprite.scaleY || 1);
}

/** The oval on the floor under a jumping NPC: smaller the higher he is, nothing when he is down. Rows of whole pixels. */
export function drawStompShadow(g, feet, height, rise, scale = 1) {
  if (!g || g.active === false) return;
  g.clear();
  if (!(height > 0) || !(rise > 0)) return;
  const k = (1 - 0.5 * Math.min(1, height / rise)) * (Math.abs(scale) || 1);
  const a = Math.round((STOMP_SHADOW.w * k) / 2), b = Math.round((STOMP_SHADOW.h * k) / 2);
  g.fillStyle(STOMP_SHADOW.colour, STOMP_SHADOW.alpha);
  for (let y = -b; y < b; y++) {
    const half = Math.round(a * Math.sqrt(1 - ((y + 0.5) / b) ** 2));
    g.fillRect(Math.round(feet.x) - half, Math.round(feet.y) + y, half * 2, 1);
  }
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

/**
 * The room the NPC is in. An NPC sprite usually carries no roomId (only objects are stamped), so it is read from
 * the NPC's own record (behaviour first: a walk-out moves it), and failing that from the floor under `centre`.
 */
export function npcRoomId(sprite, centre = null) {
  const w = globalThis.window;
  const id = sprite?.npcId;
  const known = (r) => (r && r !== 'unknown' ? r : null);
  return (id ? known(w?.npcBehaviorManager?.getBehavior?.(id)?.roomId) || known(w?.npcManager?.getNPC?.(id)?.roomId) : null)
    || known(sprite?.roomId)
    || (centre ? roomIdAtFeet(centre.x, centre.y, w?.rooms || {}, centre.half) : null);
}

/** Where the NPC stands (feet / body centre), as the melee code measures it. */
function npcCentre(sprite) {
  const bc = sprite?.body?.center;
  const c = bc && Number.isFinite(bc.x) ? { x: bc.x, y: bc.y, half: sprite.body.halfHeight } : { x: sprite.x, y: sprite.y };
  c.fallback = npcRoomId(sprite, c);
  return c;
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
      // elapsed: the stomp frames are read off the same timer that lands the wave
      return { cancel: () => t?.remove?.(false), elapsed: () => t?.getElapsed?.() ?? 0 };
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
    counterOwed: (npcId) => w().npcCombat?.counterOwed?.(npcId) === true,
    holdNpc: (npcId) => w().npcCombat?.npcAttacking?.add?.(npcId),
    releaseNpc: (npcId) => w().npcCombat?.endAttack?.(npcId),
    openForRest: (npcId, ms) => w().npcCombat?.openForRest?.(npcId, ms),
    // A pause or a conversation ends a rest
    interrupted: () => attacksPausedByUI() || minigameBlocksAttacks(),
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
    this.squashes = new Map();
    this.rests = new Map(); // npcId -> the pose and tint of a rest after a landing
    this.landed = new Set(); // npcIds whose next wind-up follows straight on a landing (a second ring)
    if (scene?.events?.on) {
      const step = () => this.step();
      scene.events.on('update', step);
      scene.events.once?.('shutdown', () => scene.events.off?.('update', step));
    }
  }

  /** Every game frame: stomp frames, the stand-in's height and the rest tint, each from its own timer's clock. */
  step() {
    for (const parts of this.tells.values()) parts.step?.();
    for (const rest of this.rests.values()) this.stepRest(rest);
  }

  stepRest(rest) {
    const { sprite, stompAnim, frames, restMs } = rest;
    if (sprite.active === false || isGone(sprite)) return;
    const ms = rest.elapsed();
    // Stand up before he acts: the second frame, then the first
    const standFrom = restMs - Math.min(STOMP_STAND_MS, restMs);
    if (stompAnim && frames.length > 2 && ms >= standFrom && sprite.anims?.currentAnim?.key === stompAnim) {
      const i = ms < standFrom + (restMs - standFrom) / 2 ? 1 : 0;
      if (rest.shown !== i) { rest.shown = i; holdStompFrame(sprite, stompAnim, frames[i]); }
    }
    this.paintRest(rest, restTintAt(ms, restMs, rest.reduced));
  }

  /** The rest's tint over whatever he wears at rest (a boss phase's tint); a hit flash runs untouched. */
  paintRest(rest, amount) {
    const { sprite } = rest;
    if (!sprite.setTint) return;
    const fx = globalThis.window?.spriteEffects;
    const base = fx?.phaseTints?.get?.(sprite) ?? rest.base;
    // A flash records the live tint to put back: give it the untinted one, so none is left behind
    if (fx?.setRestingTint?.(sprite, base)) return;
    const colour = mixColour(base ?? 0xffffff, REST_TINT, amount);
    if (amount > 0 && colour !== (base ?? 0xffffff)) sprite.setTint(colour);
    else if (base !== null) sprite.setTint(base);
    else sprite.clearTint?.();
  }

  tell(npcId, sprite, centre, spec, reduced, elapsed = () => 0) {
    const followsLanding = this.landed.has(npcId);   // read before clear() forgets it
    this.clear(npcId, sprite);
    const s = this.scene;
    const depth = areaTellDepth();
    const edge = s.add.circle(centre.x, centre.y, spec.radiusPx, AREA_TELL_COLOUR, 0.12);
    edge.setStrokeStyle(3, AREA_TELL_COLOUR, 0.9);
    edge.setDepth(depth);
    const fill = s.add.circle(centre.x, centre.y, spec.radiusPx, AREA_TELL_COLOUR, 0.4);
    fill.setDepth(depth);
    const parts = { edge, fill, tweens: [], timers: [], sprite, stomp: spec.tell === 'stomp', elapsed, followsLanding };
    if (reduced) {
      // No growth or pulse: the inner disc starts at nothing (the edge only), then steps to a
      // third at T/3, two thirds at 2T/3 and full at T, the landing, each with a tick.
      // Discrete steps, not animation.
      fill.setScale(0.001);
      for (const i of [1, 2, 3]) {
        parts.timers.push(s.time.delayedCall((spec.windUpMs * i) / 3, () => {
          if (fill.active === false) return;
          fill.setScale(i / 3);
          this.growCracks(parts.cracks, i / 3);
          if (i < 3) this.sound(AREA_SOUNDS.tick);
        }));
      }
    } else {
      // The inner disc grows to the edge: when it meets it, the wave lands
      fill.setScale(0.05);
      parts.tweens.push(s.tweens.add({ targets: fill, scaleX: 1, scaleY: 1, alpha: 0.55, duration: spec.windUpMs, ease: 'Quad.easeIn' }));
      parts.tweens.push(s.tweens.add({ targets: edge, alpha: 0.6, duration: 200, yoyo: true, repeat: -1 }));
    }
    // Stomp: the inner disc lies on the floor, so the oval can sit over it and still be under people
    if (parts.stomp) fill.setDepth(floorDepth(npcRoomId(sprite, centre), centre, spec.radiusPx) + STOMP_FILL_ABOVE_CRACKS);
    if (parts.stomp) {
      parts.cracks = this.startCracks(sprite, centre, spec, reduced, parts);
      this.stomp(npcId, sprite, centre, spec, reduced, parts);
    } else if (sprite?.setTint) {
      // Stand-in for the tell animation: tint the creature while it gathers itself
      // (the tint it had, from lighting or a scenario action, comes back after)
      const fx = globalThis.window?.spriteEffects;
      // Save the resting tint, not a punch's live red flash, or the flash colour sticks
      parts.prevTint = fx?.restingTint ? fx.restingTint(sprite) : (sprite.isTinted ? sprite.tintTopLeft : null);
      sprite.setTint(AREA_TELL_COLOUR);
      parts.tinted = true;
    }
    this.tells.set(npcId, parts);
  }

  /** The drawn cracks, growing with the warning. None when the cracks picture loaded (used at the landing). */
  startCracks(sprite, centre, spec, reduced, parts) {
    const s = this.scene;
    if (!s.add?.graphics || (spec.cracks && s.textures?.exists?.(cracksTextureKey(spec.cracks)))) return null;
    const g = s.add.graphics();
    g.setDepth(floorDepth(npcRoomId(sprite, centre), centre, spec.radiusPx));
    const lines = clipCracks(crackLines(centre, spec.radiusPx), floorBounds(npcRoomId(sprite, centre)));
    const cracks = { g, lines, radiusPx: spec.radiusPx };
    if (!reduced) {
      parts.tweens.push(s.tweens.addCounter({ from: 0, to: 1, duration: spec.windUpMs, onUpdate: (tw) => this.growCracks(cracks, tw.getValue()) }));
    }
    return cracks;
  }

  growCracks(cracks, t) {
    if (!cracks?.g || cracks.g.active === false) return;
    drawCracks(cracks.g, cracks.lines, cracks.radiusPx * t);
  }

  /** The stomp wind-up: the atlas frames or the stand-in rise, both landing as the wave does. */
  stomp(npcId, sprite, centre, spec, reduced, parts) {
    if (!sprite || sprite.active === false || isGone(sprite)) return;
    const s = this.scene;
    const dir = globalThis.window?.npcBehaviorManager?.getBehavior?.(npcId)?.direction;
    const key = stompAnimKey(s, npcId, dir);
    if (key && sprite.anims?.play) {
      const anim = s.anims.get(key);
      const frames = anim.frames;
      const frameMs = 1000 / (anim.frameRate > 0 ? anim.frameRate : 8);
      parts.stompAnim = key;
      parts.frames = frames;
      let shown = null;
      parts.step = () => {
        const ms = parts.elapsed();
        const i = parts.followsLanding && ms < STOMP_LANDING_SHOW_MS
          ? frames.length - 1 : stompFrameAt(ms, spec.windUpMs, frames.length, frameMs);
        if (i === shown) return;
        shown = i;
        holdStompFrame(sprite, key, frames[i]);
      };
      parts.step();
      return;
    }
    const rise = reduced ? STOMP_RISE_REDUCED_PX : stompRisePx(sprite.scaleY);
    parts.lift = { applied: 0 };
    const feet = { x: sprite.body?.center?.x ?? sprite.x, y: (sprite.body?.bottom ?? sprite.y) - 2 };
    if (s.add.graphics) {
      parts.shadow = s.add.graphics();
      parts.shadow.setDepth(floorDepth(npcRoomId(sprite, centre), centre, spec.radiusPx) + STOMP_OVAL_ABOVE_CRACKS);
    }
    const lift = (px) => {
      if (!parts.lift) return;
      applyStompLift(sprite, parts.lift, px);
      drawStompShadow(parts.shadow, feet, parts.lift.applied, rise, sprite.scaleY);
    };
    if (reduced) {
      // Two steps, no glide: half up at T/3, full at 2T/3; the landing drops him
      for (const i of [1, 2]) {
        parts.timers.push(s.time.delayedCall((spec.windUpMs * i) / 3, () => lift((rise * i) / 2)));
      }
      return;
    }
    parts.step = () => lift(stompLiftAt(parts.elapsed() / spec.windUpMs, rise, spec.windUpMs));
  }

  /** Put the tell tint back if something else (a punch's flash) cleared it mid-wind-up. */
  keepTint(npcId, sprite) {
    const parts = this.tells.get(npcId);
    if (!parts || !parts.tinted || sprite?.active === false || isGone(sprite) || !sprite.setTint) return;
    // A punch's hit flash restores the tint it found when it ends: leave it be until then
    if (globalThis.window?.spriteEffects?.activeTints?.has?.(sprite)) return;
    if (!sprite.isTinted || sprite.tintTopLeft !== AREA_TELL_COLOUR) sprite.setTint(AREA_TELL_COLOUR);
  }

  impact(npcId, sprite, centre, spec, reduced, outcome, elapsed = () => 0) {
    const parts = this.tells.get(npcId);
    const cracks = parts?.cracks;
    if (cracks) parts.cracks = null;   // they outlive the tell, and fade
    // The landing frame begins here, in the same call as the damage. A rest keeps it until endRest.
    const restMs = outcome && spec.restMs > 0 ? spec.restMs : 0;
    const alive = sprite?.active !== false && !isGone(sprite);
    const frames = parts?.frames || [];
    const stompAnim = parts?.stompAnim || null;
    if (stompAnim) parts.stompAnim = null;   // clear() must not stop it before the landing frame shows
    this.clear(npcId, sprite);
    if (stompAnim && alive) {
      holdStompFrame(sprite, stompAnim, frames[frames.length - 1]);
      if (spec.anotherRing) this.landed.add(npcId);
    }
    if (restMs && alive) {
      const fx = globalThis.window?.spriteEffects;
      const base = fx?.restingTint ? fx.restingTint(sprite) : (sprite.isTinted ? sprite.tintTopLeft : null);
      const rest = { sprite, stompAnim, frames, restMs, reduced, elapsed, base };
      this.rests.set(npcId, rest);
      this.paintRest(rest, restTintAt(0, restMs, reduced));
    }
    const s = this.scene;
    const flash = s.add.circle(centre.x, centre.y, spec.radiusPx, outcome === 'hit' ? AREA_HIT_COLOUR : AREA_IMPACT_COLOUR, outcome === 'hit' ? 0.6 : 0.5);
    flash.setDepth(areaTellDepth());
    if (reduced) {
      s.time.delayedCall(250, () => flash.destroy());
    } else {
      s.tweens.add({ targets: flash, alpha: 0, scaleX: 1.15, scaleY: 1.15, duration: 350, onComplete: () => flash.destroy() });
    }
    if (spec.tell === 'stomp') this.stompLanding(npcId, sprite, centre, spec, reduced, cracks, restMs && stompAnim ? 0 : restMs);
  }

  /** The stomp's landing: squash, dust and a small shake (none under reduced motion), and the cracks fading. */
  stompLanding(npcId, sprite, centre, spec, reduced, cracks, holdMs = 0) {
    const s = this.scene;
    if (cracks) {
      this.growCracks(cracks, 1);
      if (reduced) s.time.delayedCall(STOMP_CRACKS_MS, () => cracks.g.destroy());
      else s.tweens.add({ targets: cracks.g, alpha: 0, duration: STOMP_CRACKS_MS, onComplete: () => cracks.g.destroy() });
    }
    if (!reduced) {
      this.squash(npcId, sprite, holdMs);
      this.dust(sprite, centre);
      // No jolt for something the player has walked out on
      const room = globalThis.window?.currentPlayerRoom;
      const his = npcRoomId(sprite, centre);
      if (!room || !his || room === his) {
        try { s.cameras?.main?.shake?.(STOMP_SHAKE.ms, STOMP_SHAKE.intensity); } catch (e) { /* no shake */ }
      }
    }
    if (!spec.cracks) return;
    const key = cracksTextureKey(spec.cracks);
    if (!s.textures?.exists?.(key) || !s.add?.image) return;
    try {
      const img = s.add.image(Math.round(centre.x), Math.round(centre.y), key);
      img.setDepth(floorDepth(npcRoomId(sprite, centre), centre, spec.radiusPx));
      if (reduced) {
        s.time.delayedCall(STOMP_CRACKS_MS, () => img.destroy());
      } else {
        s.tweens.add({ targets: img, alpha: 0, delay: STOMP_CRACKS_MS * 0.6, duration: STOMP_CRACKS_MS * 0.4, onComplete: () => img.destroy() });
      }
    } catch (e) { /* a bad image is skipped */ }
  }

  /** The landing squash: a quick bounce, or with `holdMs` a crouch held that long (stompCrouchAt). */
  squash(npcId, sprite, holdMs = 0) {
    if (!sprite || sprite.active === false || isGone(sprite) || !this.scene.tweens.addCounter) return;
    const squash = applyStompSquash(sprite);
    if (!squash) return;
    const done = () => { if (this.squashes.get(npcId)?.squash === squash) { this.squashes.delete(npcId); squash.restore(); } };
    const entry = { squash };
    this.squashes.set(npcId, entry);
    entry.tween = this.scene.tweens.addCounter({
      from: 0, to: 1, duration: holdMs || STOMP_SQUASH.ms,
      onUpdate: (tw) => {
        if (this.squashes.get(npcId) !== entry) return;
        const t = tw.getValue();
        squash.step(holdMs ? stompCrouchAt(t * holdMs, holdMs) : Math.sin(Math.PI * t));
      },
      onComplete: done
    });
  }

  /** Small pale puffs of dust moving out from the feet and fading, over the landing flash. */
  dust(sprite, centre) {
    const s = this.scene;
    if (!s.add?.graphics || !s.tweens.addCounter) return;
    const g = s.add.graphics();
    g.setDepth(areaTellDepth() + 1);   // under the red flash they were lost
    const feet = { x: centre.x, y: sprite?.body?.bottom ?? centre.y };
    s.tweens.addCounter({
      from: 0, to: 1, duration: STOMP_DUST_MS,
      onUpdate: (tw) => {
        const t = tw.getValue();
        const { puffs, from, to, colours } = STOMP_DUST;
        g.clear();
        for (let c = 0; c < colours.length; c++) {
          g.fillStyle(colours[c], 1 - t * t);
          for (let i = c; i < puffs; i += colours.length) {
            const a = (i / puffs) * Math.PI * 2;
            const r = from + (to - from) * t * (0.6 + 0.1 * (i % 5));   // uneven speeds: a cloud, not a ring
            const size = 2 + (i % 3);
            g.fillRect(Math.round(feet.x + Math.cos(a) * r - size / 2), Math.round(feet.y + Math.sin(a) * r * 0.5 - 8 * t - size / 2), size, size);
          }
        }
      },
      onComplete: () => g.destroy()
    });
  }

  /** The rest is over, or cut short: on his feet, and the behaviour's next idle or walk plays. */
  endRest(npcId) {
    const rest = this.rests.get(npcId);
    this.rests.delete(npcId);
    this.standUp(npcId);
    if (!rest) return;
    if (rest.sprite.active !== false && !isGone(rest.sprite)) this.paintRest(rest, 0);
    if (rest.stompAnim) this.stopStompAnim(npcId, rest.sprite, rest.stompAnim);
  }

  standUp(npcId) {
    const squashed = this.squashes.get(npcId);
    if (squashed) {
      this.squashes.delete(npcId);
      squashed.tween?.stop?.();
      squashed.squash.restore();
    }
  }

  stopStompAnim(npcId, sprite, key) {
    if (!sprite || sprite.active === false || isGone(sprite) || sprite.anims?.currentAnim?.key !== key) return;
    sprite.anims.stop?.();
    const b = globalThis.window?.npcBehaviorManager?.getBehavior?.(npcId);
    if (b) b.lastAnimationKey = null;
  }

  clear(npcId, sprite) {
    this.landed.delete(npcId);
    this.standUp(npcId);
    const parts = this.tells.get(npcId);
    if (!parts) return;
    parts.tweens.forEach(t => t?.stop?.());
    parts.timers.forEach(t => t?.remove?.(false));
    parts.edge?.destroy?.();
    parts.fill?.destroy?.();
    parts.cracks?.g?.destroy?.();
    parts.shadow?.destroy?.();
    // A stomp puts him back on his feet: the rise undone, the stomp frames stopped so the
    // behaviour's next idle or walk plays (it skips an animation it thinks is already on)
    if (parts.lift) { applyStompLift(sprite, parts.lift, 0); parts.lift = null; }
    if (parts.stompAnim) this.stopStompAnim(npcId, sprite, parts.stompAnim);
    if (parts.tinted && sprite?.active !== false && !isGone(sprite) && sprite.setTint) {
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
      st = { lastLandedAt: null, waves: 0, winding: false, resting: false, ring: 0, timer: null, centre: null };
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

  /** Standing still after a landing (areaAttack.restMs): no attack, no walking. */
  isResting(npcId) {
    return this.state.get(npcId)?.resting === true;
  }

  /**
   * The hostile update's per-tick question: is this NPC winding up or resting (hold it still)? A gone
   * sprite calls the wave off; a tell tint wiped by a punch's flash is put back.
   */
  holding(npcId, sprite) {
    if (this.isResting(npcId)) {
      if (sprite?.active !== false && !isGone(sprite) && !this.deps.interrupted?.()) return true;
      this.endRest(npcId);
      return false;
    }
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
    const off = (npcId) => { if (npcId && (this.isWindingUp(npcId) || this.isResting(npcId))) this.cancel(npcId, spriteOf(npcId)); };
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
    if (st.winding || st.resting) return false;
    if (spec.maxWaves > 0 && st.waves >= spec.maxWaves) return false;
    if (st.lastLandedAt !== null && d.now() - st.lastLandedAt < spec.cooldownMs) return false;
    if (!d.npcAble(npcId) || d.meleeBusy(npcId) || !d.strikeAllowed()) return false;
    if (d.inBeat?.(npcId)) return false;
    if (d.counterOwed?.(npcId)) return false; // a red shield promises a counter, not a stomp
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
    d.view?.tell(npcId, sprite, centre, spec, reduced, () => st.timer?.elapsed?.() ?? 0);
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
    // He rests once the last ring has landed (a crossing's beat holds him instead)
    const last = st.ring >= spec.rings;
    const restMs = last && !d.inBeat?.(npcId) ? spec.restMs : 0;
    d.view?.impact(npcId, sprite, centre, { ...spec, restMs, anotherRing: !last }, reduced, outcome, () => st.timer?.elapsed?.() ?? 0);
    d.sound?.(AREA_SOUNDS[outcome]);
    if (outcome === 'hit' && spec.hitMessage && !this.toasted.has(spec.hitMessage)) {
      this.toasted.add(spec.hitMessage);
      d.toast?.(spec.hitMessage);
    }
    // Counted and resting before the wave is announced, so a listener that calms him ends the rest
    if (last) {
      st.waves += 1;
      st.lastLandedAt = d.now();
      if (restMs > 0) this.startRest(npcId, restMs);
    }
    const wave = { npcId, ring: st.ring, outcome, damage: outcome === 'hit' ? spec.damage : 0 };
    d.emit('hostile_area_wave', wave);
    d.emit(`hostile_area_wave:${npcId}`, wave);
    if (st.ring < spec.rings) {
      this.windUp(npcId, sprite, spec, npcCentre(sprite), st.ring + 1);
      return outcome;
    }
    return outcome;
  }

  startRest(npcId, ms) {
    const st = this.stateFor(npcId);
    st.resting = true;
    this.deps.openForRest?.(npcId, ms);
    st.timer = this.deps.delay(ms, () => this.endRest(npcId));
  }

  endRest(npcId) {
    const st = this.state.get(npcId);
    if (!st?.resting) return;
    st.timer?.cancel?.();
    st.timer = null;
    st.resting = false;
    this.deps.view?.endRest?.(npcId);
  }

  /**
   * Call off a running wind-up or rest (the NPC calmed down, was removed, or the player restarted).
   * `restartCooldown` (a boss phase change) also starts the cooldown over, so the next wave waits a full
   * cooldown instead of winding up again at once.
   */
  cancel(npcId, sprite, { restartCooldown = false } = {}) {
    const st = this.state.get(npcId);
    if (st?.resting) { this.endRest(npcId); return; }
    if (!st?.winding) return;
    st.timer?.cancel?.();
    st.winding = false;
    st.timer = null;
    if (restartCooldown) st.lastLandedAt = this.deps.now();
    this.deps.releaseNpc(npcId);
    this.deps.view?.clear(npcId, sprite);
  }
}
