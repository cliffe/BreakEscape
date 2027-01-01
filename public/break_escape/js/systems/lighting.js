/**
 * Room lighting.
 *
 * A screen-sized light map (RenderTexture, MULTIPLY blend) sits above the world.
 * Each frame it is filled with every visible room's ambient colour, then lights
 * are added onto it: ceiling panels, glows from objects that give off light
 * (screens, lamps, racks, exit signs) and a small light round the player in a
 * dark room. The player's phone torch follows their switch (T key, ui/torch-button.js,
 * window.bePlayerTorch; see stampTorch): visual only, never read by sight, stealth or any clue.
 * A second, additive layer of glow sprites makes emitters bloom.
 *
 * Opt-in per scenario:
 *   "lighting": { "enabled": true, "defaultMode": "on" }
 * Per room (all optional):
 *   "lighting": {
 *     "mode": "on" | "motion" | "dark",   // motion: off until the player walks in
 *     "startOn": false,                    // motion rooms with NPCs start lit unless this is false
 *     "offAfter": 30,                      // motion: seconds after the player leaves before lights go off
 *     "flicker": true,                     // one faulty fluorescent panel; or an object, clamped for
 *                                          // photosensitivity: { "dips": 3, "dipMs": [150, 250],
 *                                          // "gapMs": [2500, 8500], "depth": 0.6 } (see resolveFlicker).
 *                                          // Omitted fields default to the stock panel: dips 2, dipMs [90, 90]
 *                                          // (raised to 100 by the clamp), gapMs [2500, 8500], depth 0.45
 *     "ambient": "#dfe3ec", "darkAmbient": "#101424",
 *     "panels": false,                     // no ceiling panel pools
 *     "lights": [{ "x": 5, "y": 4, "color": "#ffd9a0", "radius": 80, "intensity": 0.8 }],  // tile coords; "switched": true goes off with the room
 *     "emitters": {                        // per-room glow changes, keyed by object id or texture-key prefix
 *       "alarm_panel": [                   // first variant whose condition holds wins; none: the EMITTERS entry
 *         { "condition": "globalVars.alarm", "color": "#ff5050", "radius": 24, "intensity": 0.5, "effect": "pulse" },
 *         { "color": "#7dffa0" }
 *       ]                                  // also: offsetX, offsetY (px from the object's centre), ledColor, ledAlpha (0 hides LEDs),
 *                                          // leds (rack-style blinking status LEDs on the object's face, 0-1 density; 0 none), floorTint (0-1: tint
 *                                          // a lit floor with the glow's colour), above (true: stays above the light
 *                                          // map in a lit room, for small indicators, keeping its hue there unless
 *                                          // hueKeep: false); effect null|screen|blink|pulse|breathe|fire
 *                                          // (fire: an irregular warm flicker plus small rising flame tongues; flames: tongue
 *                                          // count, default 6, 0 none; steady under prefers-reduced-motion)
 *     },
 *     "variants": [                        // the room block changes with game state (e.g. day and night):
 *       { "condition": "globalVars.night === true", "mode": "dark", "ambient": "#808aa0" }
 *     ]                                    // first whose condition holds is merged over the block (emitters merge by
 *                                          // key, the rest replaces); none: the block. Re-checked every RESOLVE_MS and at
 *                                          // load, so a reload keeps it. A change applies at once, without a strike:
 *                                          // on → lit, dark → off, motion → lit only if someone is in the room.
 *   }
 * Atmosphere (all opt-in per room, off by default; a room without these keys looks exactly as before; all
 * three can sit in a "variants" block like any other key). Coordinates and rects are in tiles from the
 * room's top-left, like "lights". Under prefers-reduced-motion the lantern and glows hold steady, fog
 * freezes and shimmer glints stand still at half strength. No effect changes faster than the fire effect's
 * 0.83 Hz swell, and glints take 1.8 s or more per cycle, so nothing flashes three times a second.
 * With the player's atmosphere level Off, every light in the room (these, emitters, LEDs, a faulty panel) holds its
 * average level instead (see atmosphereLevel).
 *   "playerLantern": { "color": "#ffb066", "radius": 70, "intensity": 0.5, "flicker": true }
 *       A warm pool that follows the player (eased a little, so it swings) with the fire effect's gentle
 *       flicker, in any mode (it adds to the room's light and to the phone torch, which still shows in a
 *       dark room). `true` takes the defaults above. radius 16..200 px, intensity 0..1.5, flicker false = steady.
 *   "fog": { "color": "#9ab8d8", "alpha": 0.18, "speed": 6, "direction": 10, "rects": [[0, 2, 14, 8]], "above": false }
 *       Slow translucent wisps (a fixed set of sprites from a texture made once) drifting along
 *       `direction` (degrees, 0 east) at `speed` px a second (0..40), fading to nothing at the rect's edges.
 *       `rects` limits it (default the whole room; a list with no valid rect gives none; at most 8, and 48 wisps
 *       a room). alpha 0..0.5 is the ceiling where about three wisps overlap (a bit more in a thick rect).
 *       Drawn over the room's objects and under the light map, so lanterns and lamps light it and the dark
 *       room tints it; `above: true` draws it ADD-blended over the map so it stays visible in the dark.
 *   "shimmer": { "rects": [[9, 2, 5, 8]], "color": "#c8d8f0", "alpha": 0.4 }
 *       Soft moving highlights on water: glints (count from the rect's area) that fade in and out over
 *       1.8 to 4.2 s at a new place each cycle, ADD-blended over the light map so they read in the dark.
 *       Needs `rects` (at most 8; 80 glints a room); name only the water. The textures for fog and shimmer are
 *       made the first time a room asks for them.
 *   "glow": [ { "x": 5, "y": 2, "color": "#5cff9a", "radius": 24, "intensity": 0.8, "effect": "breathe" },
 *             { "prefix": "rune", "color": "#9a5cff", "radius": 20, "offsetY": -4 } ]
 *       Emissive glows ADD-blended ABOVE the light map, so carved runes, eyes or a sickly font stay
 *       visible in a dark room whatever the room's light does. Each entry is a point (x, y in tiles) or
 *       follows every object whose texture key starts with `prefix`, or the object with `id` (offsetX and
 *       offsetY in px from its centre). radius 4..160 px (default 24), intensity 0..1 (default 0.8),
 *       effect null | breathe | pulse | fire, and an optional `condition` (globalVars syntax) that
 *       shows the glow only while it holds (checked every RESOLVE_MS; it swells in over 0.4 s). At most 32 a
 *       room. A glow is cut off at its room's edge (it never lights a dark neighbour), is scaled by the
 *       back-wall fade (an object's behindWallK, or the room's for a point in its top two rows) and fades
 *       under a character in front of the object it follows (points have no figure fade).
 * Workstation indicators: every workstation (workstation-state.js isWorkstation) with a known owner
 * gets a small `above` dot at its top-right corner, as a second emitter record beside the screen's
 * own glow: steady blue while <id>_screen_locked, a larger warm-white breathing dot while
 * <id>_owner_away (and not locked), nothing while the owner is at the desk. A room "emitters" entry
 * on the object id with "indicators": [variant, ...] replaces the built-ins ([] turns them off) or
 * gives any other object dots of its own; by object id only, never by texture prefix.
 * Lock flash (OFFICE_LIFE_PLAN 12.2, slice 16): lightingSystem.flash(objectId, 'lock' | 'unlock', ms)
 * shows one transient glow at the object's indicator point, held in a side map keyed by object id
 * and drawn after the emitters (an emitter rebuild never drops it): `lock` a blue glow shrinking
 * from radius 18 to the steady 10 px dot, `unlock` a warm-white radius-16 glow fading out, 500 ms.
 * Under prefers-reduced-motion, one 300 ms step at the end size.
 * Objects with lockType "ransomware_display" glow red while globalVars.ransomware_deployed holds
 * (a room "emitters" variant on the object's id wins over that, e.g. a screen that has recovered).
 * Brownout: lightingSystem.dip({ level: 0.5, ms: 1600 }), the "lighting_dip" scenario action, or the
 * ink tag #lighting_dip[:level]. One slow dip of the room lights; screens and racks hold (UPS). It
 * waits until any conversation or minigame has closed, and is skipped under prefers-reduced-motion.
 * Torch on an NPC (scenario npc "behavior"): "torch": true, or { "condition": "globalVars.night", "color": "#fff0d8" }.
 * Optional "strength" (default 1) multiplies how bright the beam is once the room is dim: 1 is the
 * standard beam, 1.5 a strong torch (past full alpha the beam is stamped again, so it keeps getting
 * brighter), 0.5 a weak one. It does not make a torch show in a lit room (that still needs a dim room).
 * Optional "length" (default 1) multiplies how far the beam reaches (still cut short at the wall);
 * 1.5 is a long torch. Both are clamped (strength 0 to 3, length 0.25 to 2.5); a missing or
 * non-numeric value means the default. Example: { "condition": "...", "strength": 1.6, "length": 1.4 }.
 * The NPC carries a beam the way they face, like the player's phone torch; it shows only in a dim
 * room (strength from the room's current ambient, npcTorchStrength), so it is invisible in a lit office.
 * The beam starts at the NPC's right hand (npc-los.js torchHandOffset: about 10 px out from the body
 * axis at row ~50 of the 80 px frame; near side facing east, far side facing west, viewer's left facing
 * south, viewer's right facing north), with a faint pool at the feet. The aim is smoothed a quarter of
 * the way per frame and the hand follows the smoothed aim, so turns don't jump. The NPC's line of sight
 * and its drawn los cone start from the same hand point while the torch is held (los.origin, npc-los.js).
 * Player setting (menu, Display, "Room lighting"; ui/display-settings.js publishes window.beRoomLighting):
 *   full    as configured.
 *   steady  no flicker or movement, exactly as under prefers-reduced-motion (which always wins over full).
 *           Takes effect at once, both ways: a tube mid-dip settles lit.
 *   off     no lighting system (window.lightingSystem null) from the next load; until then it behaves as steady.
 * Also off for one player: ?lighting=off, or localStorage breakEscapeLighting=off (an old switch: the
 * next load moves it into the setting and removes it). ?lighting=on (or 1) beats both stored settings' "off" (tests and captures); "steady" still applies.
 */

import { TILE_SIZE, LIGHT_DEPTH, SPRITE_PADDING_BOTTOM_ATLAS, SPRITE_PADDING_BOTTOM_LEGACY } from '../utils/constants.js';
import { evaluateGlobalCondition } from '../utils/conditional-text.js';
import { spriteStyleLight } from './npc-sprite-style.js';
import { hearingLevel } from './room-hearing.js';
import { isWorkstation, ownerOf, isPlayerOwned } from './workstation-state.js';
import { npcTorchOrigin, stepTorchAim, TORCH_AIM_FRESH_MS } from './npc-los.js';

const LIGHT_TEX = 'be_light_soft';
const LIGHT_TEX_SIZE = 128;
// Plain white block for filling rectangles. DynamicTexture.fill() in 3.60 scales
// rects by the renderer size, which clips them once the texture is bigger than the canvas.
const BLOCK_TEX = 'be_light_block';
const BLOCK_SIZE = 16;
const LED_TEX = 'be_light_led';
const CONE_TEX = 'be_light_cone';
const FACING_ANGLES = { right: 0, 'down-right': 45, down: 90, 'down-left': 135, left: 180, 'up-left': 225, up: 270, 'up-right': 315 };
const LED_COLORS = [0x4dff7a, 0x4dff7a, 0x4dff7a, 0xffb02e, 0x5cc8ff];
// The light map is anchored in world space with a margin, so it never lags the
// camera (camera follow is applied after update()).
const MARGIN = 64;
// The light map is drawn at half resolution and scaled up: light is soft anyway,
// and it quarters the fill cost.
const RES = 0.5;
// Whole texels: at an odd game size a map left at N.5 is shown with texels a little under 2 px (Phaser rounds the
// texture up but not the frame), and light drifts from the edges it was stamped to.
const mapTexels = (px) => Math.ceil((px + MARGIN * 2) * RES);
// Redraw at most this often. The map is world-anchored, so camera movement inside
// the margin needs no redraw; lights only animate.
const REDRAW_MS = 33;

const DEFAULT_LIT_AMBIENT = 0xc4cad8;
const DEFAULT_DARK_AMBIENT = 0x101424;
// Glow sprites draw at their object's depth, under the MULTIPLY light map, so the map
// darkens them; this boost makes up for it. A character standing in front hides them.
const GLOW_BOOST = 1.3;
// Emitters closer than this share one glow (a desk of screens doesn't sum to white).
const CLUSTER_RADIUS = 32;
// Re-check variant conditions and texture swaps at most this often.
const RESOLVE_MS = 250;
// Built-in variant for ransom screens: they show a red lock (ransomware-display minigame).
// offsetY comes from the base entry (kiosk screens sit high). `ransom` keeps the glow
// above the light map in lit rooms too, and tints the floor red (see the draw loop).
const RANSOM_VARIANT = { condition: 'globalVars.ransomware_deployed', color: 0xff3b30, radius: 44, intensity: 0.8, effect: 'breathe', ransom: true, floorTint: 0.85 };
// Workstation indicators (OFFICE_LIFE_PLAN 2.3): a small `above` dot centred on the PC sprite
// while the owner is away (UX slice 15, R13: a mark is centred on what it marks). Locked: steady blue, listed first so it wins. Open (owner away,
// not locked): a larger warm-white dot that breathes. Colour is never the only cue: they differ
// in size, and in motion unless reduced motion is on or the atmosphere level is Off.
// `dotColor`: the mark's own fill, where `color` is the light it casts. The locked mark is a
// lighter blue than its light, so it reaches 3:1 on the sky-blue and striped screens (pc5,
// pc11) when a password session keeps the base picture (UX slice 15 R2 final, m1: 2.79 and
// 2.48 with 0x3d8bff; 3.16 and 3.56 with this).
const INDICATOR_LOCKED = { color: 0x3d8bff, dotColor: 0x7ab4ff, radius: 10, intensity: 1, effect: null, above: true, dotPx: 4 };
const INDICATOR_OPEN = { color: 0xfff1c8, radius: 14, intensity: 1, effect: 'breathe', above: true, dotPx: 6 };
// The indicator mark itself is a crisp whole-pixel sprite (UX slice 15 R1, m2: the pixel-art
// rule bans a soft glow as a UI mark), white so it takes the variant's tint, NEAREST filtered.
// The soft light it casts on the light map stays.
const INDICATOR_DOT_TEX = 'be_indicator_dot_ring_';
// A 1 px dark ring round the mark, so it reads on a bright or blue screen (UX slice 15 R2, m1:
// the blue mark on pc7 and pc11 was 1.2:1). The open mark breathes no lower than this, as the
// trough washed out on light screens. 0.85 since UX slice 15 R3 (m1): measured on the rendered
// lit office, the open mark on pc5 fell to 2.96:1 at 0.8 and is 3.0 at 0.81.
export const INDICATOR_RING = 0x1a1c2c;
const INDICATOR_RING_CSS = '#1a1c2c';
export const INDICATOR_BREATHE_FLOOR = 0.85;

/** The open indicator's breathe level at `time` ms: between INDICATOR_BREATHE_FLOOR and 1. */
export function indicatorBreathe(time, phase = 0) {
  return INDICATOR_BREATHE_FLOOR + (1 - INDICATOR_BREATHE_FLOOR) * (0.5 + 0.5 * Math.sin(time / 700 + phase));
}

/**
 * Depth of an emitter's glow image. An indicator mark (normal blend) draws above every glow,
 * LIGHT_DEPTH + 2: at LIGHT_DEPTH + 1 the ADD screen glows of a dark room drew over it and
 * washed the locked blue and the dark ring out to white and grey (UX slice 15 R3, m1).
 * An `above` glow sits just over the light map; any other glow just in front of its object.
 */
export function emitterGlowDepth(indicator, above, objDepth) {
  if (indicator) return LIGHT_DEPTH + 2;
  return above ? LIGHT_DEPTH + 1 : objDepth + 0.01;
}

/** Pixel size of an indicator's mark: its `dotPx`, else from its radius (10 -> 4, 14 -> 6), even. */
export function indicatorDotPx(def) {
  const n = Number(def?.dotPx);
  if (Number.isFinite(n) && n >= 2) return 2 * Math.round(n / 2);
  return Math.max(2, 2 * Math.round((Number(def?.radius) || 10) * 0.2));
}

/** Whole-pixel top-left of an indicator mark n px wide centred at (x, y). */
export function indicatorDotOrigin(x, y, n) {
  return { x: Math.round(x - n / 2), y: Math.round(y - n / 2) };
}

/**
 * Pixels of an n x n indicator mark, row by row: 1 lit, 0 clear. A square with its corner
 * pixels cut once n is 4 or more, so it reads as a small stepped dot.
 */
export function indicatorDotPixels(n) {
  const rows = [];
  for (let y = 0; y < n; y++) {
    const row = [];
    for (let x = 0; x < n; x++) {
      const corner = n >= 4 && (x === 0 || x === n - 1) && (y === 0 || y === n - 1);
      row.push(corner ? 0 : 1);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Pixels of the n px indicator mark with its ring, (n + 2) px square, row by row: 1 the dot
 * (indicatorDotPixels, one pixel in), 2 the ring (every clear pixel beside a dot pixel, by
 * edge, so the ring steps round the dot's cut corners), 0 clear.
 */
export function indicatorMarkPixels(n) {
  const dot = indicatorDotPixels(n);
  const on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && dot[y][x] === 1;
  const rows = [];
  for (let y = 0; y < n + 2; y++) {
    const row = [];
    for (let x = 0; x < n + 2; x++) {
      const dx = x - 1, dy = y - 1;
      if (on(dx, dy)) row.push(1);
      else row.push(on(dx - 1, dy) || on(dx + 1, dy) || on(dx, dy - 1) || on(dx, dy + 1) ? 2 : 0);
    }
    rows.push(row);
  }
  return rows;
}

// Screen centre of each workstation picture, as an offset in source pixels from the sprite's
// centre (UX slice 15 R1, m1: the dot sits on the screen, not between the monitor and a
// tower). Measured from the screen's inner box in each PNG. `<key>_locked` shares its base's.
// pc1_break (ca12's coffee-break picture) keeps the cup on the left, so the dot sits on the right.
export const SCREEN_ANCHORS = {
  pc: [-4, -4.5], pc_desktop: [-4, -4.5], pc1: [-1.5, -4.5], pc1_break: [2, -5.5], pc3: [0, -4], pc4: [0, -3],
  pc5: [-3, -5], pc6: [-2.5, -6], pc7: [0, -5], pc8: [-6.5, -4.5], pc9: [0, -4],
  pc10: [-2, -5], pc11: [-4.5, -3.5], pc12: [0, -4],
  laptop1: [0, -5],   // ca20 E2: the player's laptop (stand-in measure; re-measure with the art)
};

/**
 * The indicator offset from the sprite centre for a picture `key` shown at `size`
 * ({ width, height } display, { sourceWidth, sourceHeight } of the frame, flipX): the
 * screen anchor scaled to the display size, mirrored when flipped; 0, 0 for an unknown key.
 */
export function screenAnchor(key, size = {}) {
  const base = typeof key === 'string' ? key.replace(/_locked$/, '') : '';
  const a = SCREEN_ANCHORS[base];
  if (!a) return { offsetX: 0, offsetY: 0 };
  const sx = size.sourceWidth > 0 && size.width > 0 ? size.width / size.sourceWidth : 1;
  const sy = size.sourceHeight > 0 && size.height > 0 ? size.height / size.sourceHeight : 1;
  return { offsetX: a[0] * sx * (size.flipX ? -1 : 1), offsetY: a[1] * sy };
}
// Lock flashes (slice 16): one per change of a screen's locked state (WCAG 2.3.1: one flash).
const FLASH_KINDS = {
  lock: { color: INDICATOR_LOCKED.color, from: 18, to: INDICATOR_LOCKED.radius, fade: false },
  unlock: { color: INDICATOR_OPEN.color, from: 16, to: 16, fade: true },
  // Slice 19: a desk phone's ring, amber, one per ring (every 3 s), drawn on the phone itself
  ring: { color: 0xffb347, from: 18, to: 10, fade: true },
};
export const FLASH_MS = 500;
export const FLASH_REDUCED_MS = 300;

/**
 * Pure: a flash's look at progress t (0..1): { color, radius, alpha }, or null once it is over.
 * Under reduced motion: one step at the end size (a lock holds the dot's size; an unlock holds
 * its glow at full strength) for the whole of its shorter time.
 */
export function flashShape(kind, t, reduced = false) {
  const f = FLASH_KINDS[kind];
  if (!f || !(t >= 0) || t >= 1) return null;
  if (reduced) return { color: f.color, radius: f.to, alpha: 1 };
  const e = smooth(t);
  return { color: f.color, radius: f.from + (f.to - f.from) * e, alpha: f.fade ? 1 - e : 1 };
}

/**
 * Built-in indicator variants for a workstation object: none unless it is a workstation with a
 * known owner. The dot sits on the screen: the picture's screen anchor (screenAnchor, from
 * size.key) scaled to its display size, else the object's centre; the lock flash reads the same
 * offsets, so it moves with the dot.
 */
export function workstationIndicators(data, npcs, size = {}) {
  if (!isWorkstation(data) || !(ownerOf(data) || isPlayerOwned(data))) return [];
  const { offsetX, offsetY } = screenAnchor(size.key, size);
  return [
    { ...INDICATOR_LOCKED, condition: `globalVars.${data.id}_screen_locked`, offsetX, offsetY },
    { ...INDICATOR_OPEN, condition: `globalVars.${data.id}_owner_away`, offsetX, offsetY },
  ];
}

/** NPCs for owner lookup: the live manager's, else the scenario's. */
/**
 * The texture key an object's emitter is built from: the base key while screen-states.js
 * shows the locked look (`<key>_locked`, same screen, same glow), or the prop-animation sheet
 * (`<key>__anim`, systems/prop-animations.js, same prop), else the live key.
 */
export function emitterKey(obj) {
  return obj?._screenBaseKey ?? obj?._animBaseKey ?? obj?.texture?.key;
}

function knownNpcs() {
  const mgr = window.npcManager;
  const live = mgr?.npcs ? [...mgr.npcs.values()] : [];
  if (live.length) return live;
  const out = [];
  for (const room of Object.values(window.gameScenario?.rooms || {})) for (const n of room?.npcs || []) out.push(n);
  return out;
}
// Below this room level, glows draw above the light map so they bloom in the dark.
const GLOW_ABOVE_LEVEL = 0.5;
// A glow whose centre a character stands in front of fades to this.
const GLOW_COVERED = 0.3;
// Ransom red on a lit floor: MULTIPLY tint stamped into the light map (cuts G and B).
const RANSOM_FLOOR_TINT = 0xff6a5c;
// A ransom screen's glow and floor tint widen to this radius in a fully lit room.
const RANSOM_LIT_RADIUS = 56;
// Other emitters with floorTint (a room "emitters" variant) tint the floor in front of
// them with their own colour, mixed this far from white.
const FLOOR_TINT_MIX = 0.45;
// A panel's add is this times the lit ambient's distance from white (capped at 0.5).
const PANEL_HEADROOM = 0.8;
// Ceiling light: the lit ambient's hue, blended this far towards white.
const PANEL_WHITE_MIX = 0.35;
// Hue-preserving `above` glows in a lit room: ADD alone turns a red glow on pale art
// pink-white, so the glow's own hue (this far from white) is first multiplied into the
// light map under it, holding the other channels down, and the ADD then reads as its
// colour. Scales with the room's light level; saturated colours only change much.
const HUE_KEEP_MIX = 0.7;
// The multiply patch covers this share of the glow's radius.
const HUE_KEEP_RADIUS = 0.75;

function luma(c) {
  return (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255;
}

// The player's torch is offered where the room's lit ambient is darker than this: the default lit office
// (DEFAULT_LIT_AMBIENT, luma 0.79) less 0.04, the smallest step that reads as dimmer on screen. Moody lit rooms
// (0.62 to 0.74) are offered; the default office and anything brighter keep the button greyed.
export const TORCH_DIM_LUMA = luma(DEFAULT_LIT_AMBIENT) - 0.04;
// "Normal brightness": what the switched-on torch lifts the light map towards and never past (a lit office).
export const TORCH_NORMAL_LUMA = luma(DEFAULT_LIT_AMBIENT);
// The switched-on beam's colour: the old torch's warm white (0xffe6c0) dimmed to the lit office's luma.
export const TORCH_LIFT_COLOR = (() => {
  const s = TORCH_NORMAL_LUMA / luma(0xffe6c0);
  return (Math.round(255 * s) << 16) | (Math.round(0xe6 * s) << 8) | Math.round(0xc0 * s);
})();
const LIFT_CONE_TEX = 'be_light_cone_lift';
const LIFT_POOL_RADIUS = 44;
// The switched-on beam in a dim lit room (drawTorchBeamLayer): a layer over the light map that brightens the
// picture under it, each pixel becoming picture x (1 + gain). Slightly warm; black stays black.
export const TORCH_BEAM_COLOR = 0xfff0dc;
export const TORCH_BEAM_GAIN = 0.6;          // in the middle of the beam
export const TORCH_BEAM_POOL_GAIN = 0.3;     // the pool round the player
export const TORCH_BEAM_FALLBACK = 0.1;      // without WebGL: a low additive beam (it lifts black too)
const TORCH_BEAM_DEPTH = LIGHT_DEPTH + 0.5;  // over the light map; under glows (+1), vignette and markers (+10)

/** TORCH_BEAM_COLOR scaled by `gain` per channel: the beam layer's stamp tint. */
export function torchBeamTint(gain) {
  const g = Math.max(0, Math.min(1, gain));
  return [16, 8, 0].reduce((t, sh) => t | (Math.round(((TORCH_BEAM_COLOR >> sh) & 255) * g) << sh), 0);
}

/** A light's colour from a room's lit ambient: the same hue at full brightness. */
function lightColorFor(ambient) {
  const r = (ambient >> 16) & 255, g = (ambient >> 8) & 255, b = ambient & 255;
  const m = Math.max(r, g, b);
  if (!m) return 0xffffff;
  const s = 255 / m;
  return (Math.round(r * s) << 16) | (Math.round(g * s) << 8) | Math.round(b * s);
}

/** Ceiling and spill light for a room: its ambient's hue, mostly white. */
function panelColorFor(ambient) {
  return lerpColor(lightColorFor(ambient), 0xffffff, PANEL_WHITE_MIX);
}

const smooth = (t) => t * t * (3 - 2 * t);

// Fluorescent strike: [ms, level] keyframes, played per panel with a random delay.
// Kept to two flashes per tube, and the faulty panel to three dips per burst at most (starts 0.55 s apart), so
// nothing flashes more than three times a second (WCAG 2.3.1). With reduced motion
// set, tubes fade up instead and the faulty panel holds steady.
const STRIKE_SEQUENCE = [[0, 0], [60, 0.7], [160, 0.12], [420, 0.12], [460, 1]];
const FADE_MS = 400;
const DIP_MS = 90;
const DIP_LEVEL = 0.55;

// Faulty panel options. `flicker: true` is the stock panel (one or two 90 ms dips to 0.55,
// 2.5 to 8.5 s apart). An object tunes it: { dips, dipMs: [min, max], gapMs: [min, max],
// depth }. Missing fields take the stock values (see the defaults below). Everything is clamped for photosensitivity (WCAG 2.3.1): at most 3 dips a
// burst, dips of at least 100 ms with at least 100 ms between them, dip starts at least
// FLICKER_MIN_PERIOD_MS apart (so never more than 2 flashes in any second), and at least
// 2 s between bursts.
const FLICKER_MAX_DIPS = 3;
// Defaults for fields the object form leaves out, so `{ depth: 0.7 }` is the stock panel but deeper:
// 2 dips, 90 ms (raised to the 100 ms floor by the clamp), 2.5 to 8.5 s apart, depth 0.45.
const FLICKER_DEFAULT_DIPS = 2;
const STOCK_DIP_MS = 90;
const FLICKER_MIN_DIP_MS = 100;
const FLICKER_MAX_DIP_MS = 600;
const FLICKER_MIN_IN_GAP_MS = 100;
const FLICKER_MIN_PERIOD_MS = 550;
const FLICKER_MIN_BURST_GAP_MS = 2000;
const FLICKER_MAX_BURST_GAP_MS = 60000;
const FLICKER_MIN_DEPTH = 0.1;
const FLICKER_MAX_DEPTH = 0.9;

function numberOr(v, fallback) { return Number.isFinite(v) ? v : fallback; }
function clampRange(pair, lo, hi, fallback) {
  const a = Array.isArray(pair) ? pair : (Number.isFinite(pair) ? [pair, pair] : fallback);
  let min = Math.min(hi, Math.max(lo, numberOr(a[0], fallback[0])));
  let max = Math.min(hi, Math.max(lo, numberOr(a[1], numberOr(a[0], fallback[1]))));
  if (max < min) [min, max] = [max, min];
  return [min, max];
}

/**
 * Read a room's `lighting.flicker` into a clamped plan, or null when off.
 * `true` (or anything not an object) is the stock panel.
 */
export function resolveFlicker(flicker) {
  if (!flicker) return null;
  if (typeof flicker !== 'object' || Array.isArray(flicker)) return { stock: true };
  return {
    stock: false,
    dips: Math.min(FLICKER_MAX_DIPS, Math.max(1, Math.round(numberOr(flicker.dips, FLICKER_DEFAULT_DIPS)))),
    dipMs: clampRange(flicker.dipMs, FLICKER_MIN_DIP_MS, FLICKER_MAX_DIP_MS, [STOCK_DIP_MS, STOCK_DIP_MS]),
    gapMs: clampRange(flicker.gapMs, FLICKER_MIN_BURST_GAP_MS, FLICKER_MAX_BURST_GAP_MS, [2500, 8500]),
    level: 1 - Math.min(FLICKER_MAX_DEPTH, Math.max(FLICKER_MIN_DEPTH, numberOr(flicker.depth, 1 - DIP_LEVEL))),
  };
}

/** Plan the next burst from `now`: [{ at, len }] dips, the panel's level in a dip, and when the burst ends. */
export function planFlickerBurst(plan, now, rand = Math.random) {
  if (plan.stock) {
    const first = now + 2500 + rand() * 6000;
    const starts = rand() < 0.5 ? [first] : [first, first + 260 + rand() * 200];
    const dips = starts.map(at => ({ at, len: DIP_MS }));
    return { dips, level: DIP_LEVEL, end: starts[starts.length - 1] + DIP_MS };
  }
  const at0 = now + plan.gapMs[0] + rand() * (plan.gapMs[1] - plan.gapMs[0]);
  const dips = [];
  let at = at0;
  for (let i = 0; i < plan.dips; i++) {
    const len = plan.dipMs[0] + rand() * (plan.dipMs[1] - plan.dipMs[0]);
    dips.push({ at, len });
    // Gap of 150 to 350 ms, but never under the minimum gap or the minimum start-to-start period.
    const gap = Math.max(FLICKER_MIN_IN_GAP_MS, FLICKER_MIN_PERIOD_MS - len, 150 + rand() * 200);
    at += len + gap;
  }
  const last = dips[dips.length - 1];
  return { dips, level: plan.level, end: last.at + last.len };
}

// Fire (effect "fire"): the glow flickers irregularly and shifts towards yellow, and
// small flame tongues rise and fade across its width. Flash-safe: the glow's only
// large swing is under 1 Hz, the faster wobble stays under a 10% change, each tongue
// rises once per FIRE_TONGUE_MIN_MS or slower, and everything holds still under
// prefers-reduced-motion.
const FIRE_FLAMES = 6;
const FIRE_MAX_FLAMES = 12;
const FIRE_TONGUE_MIN_MS = 650;
const FIRE_TONGUE_MAX_MS = 1250;
const FIRE_YELLOW = 0xffc84a;

/**
 * The fire glow at a moment: k scales its intensity, mix how far its colour leans
 * towards yellow. Slow swell (0.83 Hz) plus a small, quicker wobble.
 */
export function fireFlicker(time, phase = 0) {
  const s = time / 1000;
  const k = 0.84 + 0.1 * Math.sin(2 * Math.PI * 0.83 * s + phase)
    + 0.03 * Math.sin(2 * Math.PI * 2.1 * s + phase * 1.7)
    + 0.015 * Math.sin(2 * Math.PI * 2.7 * s + phase * 2.3);
  const mix = 0.25 + 0.2 * Math.sin(2 * Math.PI * 0.55 * s + phase * 0.5);
  return { k, mix };
}

/**
 * One flame tongue's place in its cycle: it rises `rise` (0..1 of its travel) while
 * it swells and fades, once per `period` ms. `still` freezes it part-way up.
 */
export function fireTongue(time, period, offset, still = false) {
  const t = still ? 0.4 : ((time + offset) % period) / period;
  return { rise: t, alpha: Math.sin(Math.PI * t), scale: 1 - 0.55 * t };
}

/**
 * The average over time of each effect that moves, for the atmosphere level Off: rooms are then neither brighter nor
 * darker than with the effects running. (Reduced motion holds its own, slightly brighter, levels.)
 */
const STEADY_LEVEL = {
  screen: 0.9,
  breathe: 0.75,
  pulse: 0.7,
  blink: 0.7 + 0.3 * Math.acos(0.6) / Math.PI,   // high while the sine is over 0.6
  blinkAbove: 0.55,                               // on (1) and off (0.1) for equal times
  fire: 0.84,
  fireGlow: 0.923,                                // fire on a `glow` entry: k / 0.9, capped at 1
};
const STEADY_FIRE = { k: STEADY_LEVEL.fire, mix: 0.25 };
// A tongue held at `still` (0.4 of its rise) gives the light a moving one averages: the mean of alpha * scale^2.
const STEADY_TONGUE_ALPHA = 0.565;

/** An emitter's level at the atmosphere level Off: the average of its effect, 1 for one that never moves. */
export function steadyEmitterLevel(def, indicator = false) {
  if (def.effect === 'breathe' && indicator) return (1 + INDICATOR_BREATHE_FLOOR) / 2;
  if (def.effect === 'blink' && def.above) return STEADY_LEVEL.blinkAbove;
  return STEADY_LEVEL[def.effect] ?? 1;
}

function prefersReducedMotion() {
  try { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true; } catch (e) { return false; }
}

/**
 * The player's atmosphere level (systems/atmosphere, read through window): 'full', 'reduced' or 'off'; 'full' when
 * there is no facade. Reduced stills fog, shimmer and the fire's flame tongues, and drops the wall washes. Off also removes
 * fog and shimmer, and holds every light steady at its own average (STEADY_LEVEL): glows, emitters, LEDs, the lantern's
 * flame. A faulty panel stays lit, lights fade on without the strike's flashes, and brownout dips are skipped. Rooms that
 * are dark stay dark, and the lantern still eases after the player.
 */
function atmosphereLevel() {
  try { return window.atmosphere?.effectiveLevel?.() || 'full'; } catch (e) { return 'full'; }
}

// Dithered falloff (scenario atmosphere.ditherFalloff): light-map pools use a Bayer 4x4 ordered dither of the
// soft falloff, in `steps` alpha steps. One texture per pool radius (rounded to a whole px), made once and
// stamped at scale exactly 1 on whole light-map pixels, so a dither cell is one light-map pixel (2 game px).
// Pools under DITHER_MIN_RADIUS or over DITHER_MAX_RADIUS, and moving lights, keep the soft texture.
const DITHER_TEX = 'be_light_dither_';
const DITHER_MIN_RADIUS = 8;
const DITHER_MAX_RADIUS = 256;     // in light-map px (a 512 px texture)
const DITHER_MAX_TEXTURES = 64;    // past this a pool falls back to the soft texture
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The soft texture's falloff at t (0 centre, 1 edge): (1 - t²)^2.7, 0 past the edge. */
export function softFalloff(t) {
  return t >= 1 ? 0 : Math.pow(1 - t * t, 2.7);
}

/** `ditherFalloff` config: true (5 steps) or { steps } clamped to 4..6. */
export function ditherSteps(cfg) {
  const n = Math.round(Number(cfg?.steps));
  return Number.isFinite(n) ? clamp(n, 4, 6) : 5;
}

/** The dither texture's side, in light-map px, for a pool of `radius` world px; 0 when the pool stays soft. */
export function ditherSizeFor(radius) {
  // Whole light-map px per radius, so the side is even and the centred stamp lands on whole pixels
  const half = Math.round(radius * RES);
  return radius >= DITHER_MIN_RADIUS && half <= DITHER_MAX_RADIUS ? 2 * half : 0;
}

/**
 * Alpha (0..255) of every pixel of a size x size dithered falloff: each pixel takes one of `steps` + 1 levels,
 * picked by the Bayer threshold between the two levels round the soft value. The pixels round the centre are
 * full, past the edge are 0, so centre and edge match the soft texture.
 */
export function ditherFalloffAlphas(size, steps) {
  const out = new Uint8ClampedArray(size * size);
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      const v = d <= 1 ? 1 : softFalloff(d / c);
      const q = Math.min(steps, Math.floor(v * steps + (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16));
      out[y * size + x] = Math.round((q / steps) * 255);
    }
  }
  return out;
}

// Atmosphere (opt-in per room, all off by default): a carried lantern, drifting fog with
// water shimmer, and emissive glows above the light map. Pure maths here, sprites in the
// LightingSystem methods below. Flash-safe: nothing changes faster than the fire effect's
// 0.83 Hz swell (lantern, glows), glints take 1.8 s or more per cycle, fog only drifts, and
// under prefers-reduced-motion the lantern and glows hold steady, the fog freezes and the
// glints stand still at half strength. The atmosphere level Reduced gives fog and glints that
// same still frame; Off removes them, and holds glows and the lantern steady at their average.
export const ATMO_LANTERN = { color: 0xffb066, radius: 70, intensity: 0.5 };
const LANTERN_MIN_RADIUS = 16;
const LANTERN_MAX_RADIUS = 200;
const LANTERN_MAX_INTENSITY = 1.5;
const LANTERN_FOLLOW = 0.35;       // share of the gap to the player closed per redraw (a soft swing)
const LANTERN_SNAP_PX = 96;        // further than this and the lantern jumps (a room change)
const FOG_DEPTH = LIGHT_DEPTH - 0.5;   // over the room's objects and people, under the light map
const GLOW_LAYER_DEPTH = LIGHT_DEPTH + 1;
const FOG_PUFF_TEXTURES = 3;
const FOG_PUFF_W = 128;
const FOG_PUFF_H = 64;
const FOG_BOB = 3;
const GLINT_DRIFT = 4;
const GLINT_BIG = 1.2;
const FOG_MAX_ALPHA = 0.5;
const FOG_MAX_SPEED = 40;
const FOG_MIN_PUFFS = 3;
const FOG_MAX_PUFFS = 14;
const FOG_PUFF_AREA = 96 * 96;     // px of rect per puff
const FOG_PUFF_TEX = 'be_atmo_fog_';
const GLINT_TEX = 'be_atmo_glint';
const GLINT_W = 32;
const GLINT_H = 8;
const GLINT_MIN_PERIOD_MS = 1800;  // a glint fades in and out once per period: under 0.6 a second
const GLINT_MAX_PERIOD_MS = 4200;
const GLINT_MAX = 40;
const GLINT_AREA = 48 * 48;
const GLINT_STILL_LEVEL = 0.5;
const GLOW_MAX_RADIUS = 160;
const BACK_WALL_PX = 2 * TILE_SIZE;   // a room's top two tile rows are its back wall
// Wall surfaces (wallRegions): a 32 px wall tile is 2 px outline, 8 px top, 2 px outline, then the face.
const WALL_CAP_PX = 12;            // back wall cap rows y..y+12; west column cap x..x+12
const WALL_CAP_EAST_PX = 10;       // east column cap x+w-10..x+w
const WALL_CAP_SOUTH_PX = 12;      // bottom wall cap rows y+h-12..y+h (outline, 8 px top, outline: m01, m02, lodge maps)
const SLOPED_GAP_ABOVE = 36;       // a sloped side door's opening: rows doorY-36 .. doorY-5
const SLOPED_GAP_ROWS = 32;
const SLOPED_GAP_COLS = 20;        // ... columns 0..19 (the leaf side); 20..31 are the wall-top strip (sd2 cutKeepCols)
// The angled leaf (door_sd2_leaf.png and its recolours): column x of the 32x64 frame is opaque on rows 32-x .. 63-x in
// every frame, with a 2 px black outline. Its light is drawn in 2 px steps, one light-map pixel, each inside the outline.
const LEAF_STEP = 2, LEAF_STEP_ROWS = 30, LEAF_FOOT_ROW = 32;
const isWallTopStrip = (g) => typeof g?.texture?.key === 'string' && g.texture.key.startsWith('sd2top_');
// The lintel (doors.js paintLintel: columns 20..31, rows y-40..y-5) is the strip's own piece inside the opening, under figures.
const isDoorLintel = (g) => typeof g?.texture?.key === 'string' && g.texture.key.startsWith('sd2lin_');
const LINTEL_ABOVE = 40, LINTEL_ROWS = 36;
const LINTEL_POINTS = 10;           // its light is counted at 5 heights on each long edge (index: height * 2 + edge)
const stripShown = (g) => !!g.active && g.visible !== false && !(g.alpha <= 0);
const pointKey = (x, y) => Math.round(x) * 1000003 + Math.round(y);
const NS_DOOR_LINTEL_ROWS = 12;     // a N/S door sprite's top rows that draw wall top (door_sheet, lodge oak sheets)
const OBJ_SIG_MS = 250;            // wall-top holes recount the objects near a room at most this often
const CAP_K = 0.85;                // a wall top is this share of its colour (look A)
const DOOR_SHADE_KEEP = 0.5;       // a shut door in a darker room's wall keeps this share of the brighter room's light
const CAP_BLEND = 0.35;            // a cap lifts this far toward a brighter room beside it, never down
const SHADE_TEX = 'be_light_shade'; // a white block under its own key, for wall caps and door shades (fill counts read be_light_block)
// Back-wall faces at the Full effects level: refilled in the room ambient after the floor lights, then one wash
// per pool that crosses the face's base (faceWashes). Reduced and Off keep today's pools up the face.
// Dark room: a wash fades to one of these shares of its base light at the face's top, the least that keeps it at
// or above the pool itself (washTopIndex); 0.5 is the deepest fade. One texture per share (WASH_KEYS).
const WASH_TOPS = [0.5, 0.625, 0.75, 0.875, 1];
const WASH_FLAT_LEVEL = 0.5;       // at this room level or above a face keeps the pool's base light, no fade
const FACE_TEX = 'be_light_face';  // a white block under its own key, for the face refill
const WASH_KEYS = ['be_light_wash', 'be_light_wash_625', 'be_light_wash_75', 'be_light_wash_875', 'be_light_wash_flat'];
const WASH_FLAT_TEX = WASH_KEYS[WASH_KEYS.length - 1];
const WASH_SIZE = 64;              // wash texture rows (the face)
const WASH_COLS = 256;             // and columns (the chord): fine enough for the 2 px pieces above an angled door
const CONE_HALF = Math.PI / 7;     // the torch cone's half angle (CONE_TEX)
const GLOW_FADE_IN_MS = 400;       // a glow whose condition has just come true swells in over this
// A room variant change cross-fades its glows and `lights` over this (the new glows' own fade-in, so old and new sum
// straight from one to the other). Under reduced motion or atmosphere Off the change is a straight swap.
export const VARIANT_FADE_MS = GLOW_FADE_IN_MS;
const VARIANT_FADE_MAX = 64;       // fading glows or lights kept per room: repeated changes inside one fade stay bounded
const RECT_MAX = 8;                // rects per fog or shimmer key
const FOG_ROOM_MAX_SPRITES = 48;   // all wisps in one room
const SHIMMER_ROOM_MAX_SPRITES = 80;
const GLOW_MAX_ITEMS = 32;         // glow sprites per room (points plus every object a prefix or id finds)
// Fog `alpha` is the ceiling for FOG_STACK wisps laid over each other, at their brightest texel
// (FOG_TEX_PEAK bounds a wisp texture: five 0.42 ellipses, 1 - 0.58^5). More than that can
// overlap in a thick rect, so the practical ceiling is a little above `alpha`, never double.
const FOG_STACK = 3;
const FOG_TEX_PEAK = 0.93;
const GLOW_EFFECTS = ['breathe', 'pulse', 'fire'];

/** A deterministic number in [0, 1) from two integers (a seeded PRNG for fog and glints). */
export function hash01(a, b = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/** A small integer seed from a string (a room id). */
export function seedOf(str) {
  let h = 2166136261;
  for (let i = 0; i < String(str).length; i++) h = Math.imul(h ^ String(str).charCodeAt(i), 16777619);
  return h | 0;
}

// Each object a glow follows gets a number once, so a glow's key (and with it its phase) survives
// other objects being added or removed.
const glowUids = new WeakMap();
let glowUidNext = 1;
function glowUid(obj) {
  let id = glowUids.get(obj);
  if (!id) { id = glowUidNext++; glowUids.set(obj, id); }
  return id;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/**
 * Room lighting `playerLantern`: true (the defaults) or { color, radius, intensity, flicker }.
 * Radius is clamped to 16..200 px, intensity to 0..1.5; flicker false holds it steady.
 * Returns null when the room has no lantern.
 */
export function resolveLantern(value) {
  if (!value) return null;
  const v = value === true ? {} : value;
  if (typeof v !== 'object') return null;
  return {
    color: parseColor(v.color, ATMO_LANTERN.color),
    radius: clamp(numberOr(Number(v.radius), ATMO_LANTERN.radius), LANTERN_MIN_RADIUS, LANTERN_MAX_RADIUS),
    intensity: clamp(numberOr(Number(v.intensity), ATMO_LANTERN.intensity), 0, LANTERN_MAX_INTENSITY),
    flicker: v.flicker !== false,
  };
}

/**
 * The lantern's flame at a moment: k scales its intensity (about 0.9 to 1.1 around 1, the fire's swing at 60%),
 * mix leans its colour towards yellow. The fire effect's own swell, so it shares its
 * flash-safety. `still` (reduced motion, or flicker false) holds it steady; `average` (atmosphere level Off)
 * holds the flame's average instead.
 */
export function lanternFlicker(time, phase = 0, still = false, average = false) {
  if (average) return { k: 1, mix: STEADY_FIRE.mix };
  if (still) return { k: 1, mix: 0.2 };
  const f = fireFlicker(time, phase);
  return { k: 1 + (f.k - 0.84) * 0.6, mix: f.mix };
}

/**
 * One lantern step towards the player: eased, or a jump when it is far (a room change).
 * `dtMs` is the time since the last step: the gap closes by LANTERN_FOLLOW per REDRAW_MS, so the
 * swing looks the same at any frame rate (the default is one redraw).
 */
export function lanternFollow(cur, target, still = false, dtMs = REDRAW_MS) {
  if (!cur || still || Math.hypot(target.x - cur.x, target.y - cur.y) > LANTERN_SNAP_PX) return { x: target.x, y: target.y };
  const share = 1 - Math.pow(1 - LANTERN_FOLLOW, clamp(dtMs, 0, 250) / REDRAW_MS);
  return { x: cur.x + (target.x - cur.x) * share, y: cur.y + (target.y - cur.y) * share };
}

/**
 * Rects in tiles, [x, y, w, h], kept to those that are four finite numbers with a positive
 * size, clamped to the room, at most RECT_MAX. Returns pixel rects relative to the room's origin. No list
 * gives the whole room; a list with no valid rect gives none.
 */
export function atmosphereRects(list, mapW, mapH) {
  const out = [];
  if (Array.isArray(list)) {
    for (const r of list) {
      if (out.length >= RECT_MAX) break;
      if (!Array.isArray(r) || r.length < 4) continue;
      const [x, y, w, h] = r.map(Number);
      if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) continue;
      // Both corners are clamped to the room: a negative origin trims the rect, it never grows it.
      const px = clamp(x * TILE_SIZE, 0, mapW), py = clamp(y * TILE_SIZE, 0, mapH);
      const pw = clamp((x + w) * TILE_SIZE, 0, mapW) - px, ph = clamp((y + h) * TILE_SIZE, 0, mapH) - py;
      if (pw > 0 && ph > 0) out.push({ x: px, y: py, w: pw, h: ph });
    }
  }
  return Array.isArray(list) ? out : [{ x: 0, y: 0, w: mapW, h: mapH }];
}

/**
 * Room lighting `fog`: { color, alpha, speed, direction, rects }. alpha 0..0.5 (default 0.18),
 * speed px a second 0..40 (default 6), direction in degrees (default 10, 0 is east).
 * `rects` (tiles) limits it to those areas, default the whole room. Null without `fog`.
 */
export function resolveFog(value, mapW, mapH) {
  if (!value || typeof value !== 'object') return null;
  return {
    color: parseColor(value.color, 0x9ab8d8),
    alpha: clamp(numberOr(Number(value.alpha), 0.18), 0, FOG_MAX_ALPHA),
    speed: clamp(numberOr(Number(value.speed), 6), 0, FOG_MAX_SPEED),
    direction: numberOr(Number(value.direction), 10),
    above: value.above === true,
    rects: atmosphereRects(value.rects, mapW, mapH),
  };
}

/** Room lighting `shimmer`: { rects, color, alpha }. Null without rects (it needs named water). */
export function resolveShimmer(value, mapW, mapH) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.rects)) return null;
  const rects = atmosphereRects(value.rects, mapW, mapH);
  if (!rects.length) return null;
  return {
    color: parseColor(value.color, 0xc8d8f0),
    alpha: clamp(numberOr(Number(value.alpha), 0.4), 0, 0.8),
    rects,
  };
}

/**
 * One wisp's sprite alpha at fade `p` (0..1) for fog `alpha`: FOG_STACK of them at full fade
 * reach `alpha` and no more. Normal blending stacks as 1 - (1 - a)^n; ADD (above: true) stacks
 * as n * a, so it divides `alpha` between the wisps instead.
 */
export function fogSpriteAlpha(alpha, p = 1, add = false) {
  const a = clamp(alpha, 0, FOG_MAX_ALPHA);
  return (add ? a / FOG_STACK : 1 - Math.pow(1 - a, 1 / FOG_STACK)) / FOG_TEX_PEAK * p;
}

/** Wisps for one fog rect: fixed starting places, speeds and sizes from the seed. */
export function fogPuffs(rect, seed) {
  const n = clamp(Math.round((rect.w * rect.h) / FOG_PUFF_AREA) + 2, FOG_MIN_PUFFS, FOG_MAX_PUFFS);
  const out = [];
  for (let i = 0; i < n; i++) {
    const wide = clamp(96 + hash01(seed, i * 7 + 3) * 144, 48, Math.max(48, rect.w * 0.9));
    // A wisp always fits inside its rect (with room for the bob), so it never spills past an edge.
    const scale = Math.min(wide / FOG_PUFF_W, Math.max(1, rect.w - 2) / FOG_PUFF_W, Math.max(1, rect.h - 2 * FOG_BOB - 2) / FOG_PUFF_H);
    out.push({
      hw: (scale * FOG_PUFF_W) / 2, hh: (scale * FOG_PUFF_H) / 2,
      tex: i % FOG_PUFF_TEXTURES,
      u: hash01(seed, i * 7 + 1), v: hash01(seed, i * 7 + 2),
      speedK: 0.6 + hash01(seed, i * 7 + 4) * 0.8,
      scale,
      phase: hash01(seed, i * 7 + 5) * Math.PI * 2,
      flip: hash01(seed, i * 7 + 6) < 0.5,
    });
  }
  return out;
}

function wrap(v, size) { return ((v % size) + size) % size; }

function edgeFade(pos, size) {
  const band = size * 0.25;
  const t = clamp(Math.min(pos, size - pos) / band, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Where a wisp is at `time` ms: it drifts along `direction` at speed * speedK px a second,
 * wraps round the rect, fades to nothing at the rect's edges (so a wisp is never cut off)
 * and swells and thins slowly. `still` freezes it at its start. x and y are in the rect's
 * own space (room pixels). `out` is filled and returned, so a caller can reuse one object.
 */
export function fogPuffAt(puff, rect, time, speed, direction, still = false, out = {}) {
  const t = still ? 0 : time / 1000;
  const dir = (direction * Math.PI) / 180;
  // The wisp's centre travels (and wraps) over the rect shrunk by its half size and the bob,
  // so the whole sprite stays inside the rect, wrap included.
  const hw = puff.hw || 0, hh = (puff.hh || 0) + FOG_BOB;
  const rw = Math.max(1, rect.w - 2 * hw), rh = Math.max(1, rect.h - 2 * hh);
  const lu = wrap(puff.u * rw + Math.cos(dir) * speed * puff.speedK * t, rw);
  const lv = wrap(puff.v * rh + Math.sin(dir) * speed * puff.speedK * t, rh);
  const swell = still ? 0.9 : 0.8 + 0.2 * Math.sin(t / 3.2 + puff.phase);
  const bob = still ? 0 : Math.sin(t / 2.4 + puff.phase * 1.3) * FOG_BOB;
  out.x = rect.x + hw + lu;
  out.y = rect.y + hh + lv + bob;
  out.alpha = edgeFade(lu, rw) * edgeFade(lv, rh) * swell;
  return out;
}

/** Glints for one water rect: a count from its area, each with its own period and offset. */
export function shimmerGlints(rect, seed) {
  const n = clamp(Math.round((rect.w * rect.h) / GLINT_AREA), 3, GLINT_MAX);
  const out = [];
  for (let i = 0; i < n; i++) {
    // Sized to fit the rect, with the sideways drift and a pixel of margin.
    const scale = Math.min(0.6 + hash01(seed, i * 5 + 4) * 0.9,
      Math.max(0.1, rect.w - 2 * GLINT_DRIFT) / (GLINT_W * GLINT_BIG), Math.max(0.1, rect.h - 2) / (GLINT_H * GLINT_BIG));
    out.push({
      hw: (GLINT_W * GLINT_BIG * scale) / 2, hh: (GLINT_H * GLINT_BIG * scale) / 2,
      seed: (seed + i * 101) | 0,
      period: GLINT_MIN_PERIOD_MS + hash01(seed, i * 5 + 1) * (GLINT_MAX_PERIOD_MS - GLINT_MIN_PERIOD_MS),
      offset: hash01(seed, i * 5 + 2) * GLINT_MAX_PERIOD_MS,
      peak: 0.55 + hash01(seed, i * 5 + 3) * 0.45,
      scale,
    });
  }
  return out;
}

/**
 * A glint at `time` ms: it fades in and out once per period (a soft sine, never a cut),
 * at a place that changes each cycle and drifts a few px while it shows. `still` stands
 * the cycle-0 glint at half strength.
 */
export function shimmerGlintAt(g, rect, time, still = false, out = {}) {
  const total = still ? g.period * 0.5 : time + g.offset;
  const cycle = Math.floor(total / g.period);
  const phase = (total - cycle * g.period) / g.period;
  const s = Math.sin(Math.PI * phase);
  out.x = rect.x + (g.hw || 0) + GLINT_DRIFT + hash01(g.seed, cycle * 2) * Math.max(0, rect.w - 2 * (g.hw || 0) - 2 * GLINT_DRIFT)
    + (still ? 0 : (phase - 0.5) * 2 * GLINT_DRIFT);
  out.y = rect.y + (g.hh || 0) + 1 + hash01(g.seed, cycle * 2 + 1) * Math.max(0, rect.h - 2 * (g.hh || 0) - 2);
  out.alpha = still ? g.peak * GLINT_STILL_LEVEL : g.peak * s * s;
  return out;
}

/**
 * Room lighting `glow`: a list of { x, y } (tiles, like "lights") or { prefix } (every object
 * whose texture key starts with it) or { id } (an object id), plus color, radius (px, 4..160,
 * default 24), intensity (default 0.8), effect null|breathe|pulse|fire, offsetX/offsetY (px
 * from an object's centre) and an optional condition (globalVars syntax). Bad entries drop.
 */
export function resolveGlows(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const g of list) {
    if (!g || typeof g !== 'object') continue;
    const point = Number.isFinite(Number(g.x)) && Number.isFinite(Number(g.y)) && g.x !== null && g.y !== null;
    const prefix = typeof g.prefix === 'string' && g.prefix ? g.prefix : null;
    const id = typeof g.id === 'string' && g.id ? g.id : null;
    if (!point && !prefix && !id) continue;
    out.push({
      x: point ? Number(g.x) : null, y: point ? Number(g.y) : null, prefix, id,
      color: parseColor(g.color, 0x5cff9a),
      radius: clamp(numberOr(Number(g.radius), 24), 4, GLOW_MAX_RADIUS),
      intensity: clamp(numberOr(Number(g.intensity), 0.8), 0, 1),
      effect: GLOW_EFFECTS.includes(g.effect) ? g.effect : null,
      offsetX: numberOr(Number(g.offsetX), 0), offsetY: numberOr(Number(g.offsetY), 0),
      condition: typeof g.condition === 'string' ? g.condition : null,
    });
  }
  return out;
}

/**
 * The part of a glow sprite (a LIGHT_TEX image of `radius` px at x, y) that lies inside a room's
 * pixel rect { x, y, w, h }, in texture pixels: null when all of it does, { empty: true } when none
 * does, else { x, y, w, h }. Glows add light above the light map, so one near an edge would
 * otherwise light the dark room beside it.
 */
export function glowCrop(x, y, radius, rect) {
  const scale = radius / (LIGHT_TEX_SIZE / 2);
  const left = x - radius, top = y - radius;
  const cx = Math.max(0, (rect.x - left) / scale), cy = Math.max(0, (rect.y - top) / scale);
  const cr = Math.min(LIGHT_TEX_SIZE, (rect.x + rect.w - left) / scale);
  const cb = Math.min(LIGHT_TEX_SIZE, (rect.y + rect.h - top) / scale);
  if (cx === 0 && cy === 0 && cr >= LIGHT_TEX_SIZE && cb >= LIGHT_TEX_SIZE) return null;
  if (cr - cx <= 0.5 || cb - cy <= 0.5) return { empty: true };
  return { x: cx, y: cy, w: cr - cx, h: cb - cy };
}

/** An emissive glow's brightness (0.3..1) at `time` ms. null holds 1; `still` holds each effect at rest, `average`
 * (atmosphere level Off) at its average. */
export function glowLevel(effect, time, phase = 0, still = false, average = false) {
  if (average) return (effect === 'fire' ? STEADY_LEVEL.fireGlow : STEADY_LEVEL[effect]) ?? 1;
  if (!effect || still) return still && effect ? 0.9 : 1;
  if (effect === 'breathe') return 0.75 + 0.25 * Math.sin(time / 700 + phase);
  if (effect === 'pulse') return 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time / 300 + phase));
  if (effect === 'fire') return Math.min(1, fireFlicker(time, phase).k / 0.9);
  return 1;
}

// Objects that give off light, matched on texture key.
const EMITTERS = [
  { re: /^(pc\d*|laptop\d*|monitor|security_monitor|workstation|vm-launcher|ehr-terminal|cctv_monitors|info_screen|conference_screen|nurse_call_display|drug_library_terminal|lab-workstation|kvm_cart|log_filter_terminal|ops_log_terminal|forensic_data_platform|flag-station|backup_recovery|dual_auth|siem_dashboard|sis_config_panel|smartscreen|network_architecture|tablet)/,
    color: 0x9fd4ff, radius: 44, intensity: 0.65, offsetY: 6, effect: 'screen' },
  { re: /^checkin_kiosk/, color: 0x9fd4ff, radius: 44, intensity: 0.65, offsetY: -14, effect: 'screen' },
  { re: /^screens/, color: 0x9fd4ff, radius: 72, intensity: 0.45, offsetY: 16, effect: 'screen' },
  { re: /^projector_screen/, color: 0xe8f0ff, radius: 72, intensity: 0.5, offsetY: 24, effect: null },
  // lamp: shadows.js (style lit) counts these as steady lights while on (def.intensity > 0.05, the prop shown).
  { re: /(lamp)/, color: 0xffd9a0, radius: 80, intensity: 0.9, effect: null, lamp: true },
  { re: /^(server|network_rack|comms_cabinet|pi_cluster|rack|storage_array|tape_library)/, color: 0x6dffb0, radius: 40, intensity: 0.45, effect: 'blink', leds: 1 },
  { re: /^batrack/, color: 0x7dffa8, radius: 30, intensity: 0.35, effect: null, leds: 0.5 },
  { re: /^(ups_cabinet)/, color: 0x8dff9a, radius: 30, intensity: 0.4, effect: 'screen', leds: 0.4 },
  { re: /^(power_panel|suppression_panel)/, color: 0xffb347, radius: 22, intensity: 0.45, effect: 'pulse' },
  { re: /^exit_sign/, color: 0x5dff8a, radius: 44, intensity: 0.8, effect: null },
  { re: /(vending|medicine_fridge)/, color: 0xe0f0ff, radius: 60, intensity: 0.7, effect: null },
  { re: /^xray_lightbox/, color: 0xd8ecff, radius: 52, intensity: 0.7, offsetY: 4, effect: null },
  { re: /^vitals-monitor/, color: 0x7dffc8, radius: 30, intensity: 0.5, offsetY: -18, effect: 'screen' },  // screen on top of a pole stand
  { re: /^(bp_monitor|infusion_pump|bedhead_unit|bedhead_panel|crash_cart|crash-cart)/, color: 0x7dffc8, radius: 30, intensity: 0.5, effect: 'screen' },
  { re: /^(fire_alarm_point)/, color: 0xff5050, radius: 26, intensity: 0.6, effect: 'pulse' },
  { re: /^alarm_panel/, color: 0xffe2a0, radius: 22, intensity: 0.35, effect: null },
  { re: /^emergency-button/, color: 0xff5050, radius: 18, intensity: 0.35, effect: null },
];

/**
 * A room's lighting block with its first matching variant merged in. Variants are
 * partial blocks with an optional condition (globalVars syntax); `emitters` merge by
 * key, everything else replaces. Returns { cfg, index } (index -1: the block itself).
 */
export function resolveRoomLighting(block, globalVars = {}) {
  const { variants, ...base } = block || {};
  if (!Array.isArray(variants)) return { cfg: base, index: -1 };
  for (let i = 0; i < variants.length; i++) {
    const { condition, ...v } = variants[i] || {};
    let holds = !condition;
    if (!holds) {
      try { holds = evaluateGlobalCondition(condition, globalVars) === true; } catch (err) { holds = false; }
    }
    if (!holds) continue;
    const cfg = { ...base, ...v };
    if (base.emitters || v.emitters) cfg.emitters = { ...(base.emitters || {}), ...(v.emitters || {}) };
    return { cfg, index: i };
  }
  return { cfg: base, index: -1 };
}

/**
 * Whether the torch switch is offered in a room, from its steady state only (never the strike-up, a flicker or a
 * brownout dip, so the button does not flap): lights switched off, or switched on with a lit ambient under
 * TORCH_DIM_LUMA.
 */
export function playerTorchOffered(lightsOn, litAmbient) {
  return !lightsOn || luma(litAmbient ?? DEFAULT_LIT_AMBIENT) < TORCH_DIM_LUMA;
}

/**
 * The player's phone torch at lights level `level` (0 off to 1 on) for the player's switch `setting` (null: not
 * chosen yet, true on, false off). `offered` is playerTorchOffered for the room; `lightsOn` its switched state and
 * `lantern` whether the player carries a lantern there. Returns { k, lift, beam }: k the original additive beam's
 * strength (main's 1 - level while the lights are off); lift true for the switched-on beam in a lantern room, which
 * lifts the light map towards TORCH_NORMAL_LUMA and never past it; beam true for the switched-on beam in a dim room
 * with its lights on, which brightens the picture itself (drawTorchBeamLayer).
 * Not chosen is exactly main's beam, so released missions look as before until the player acts.
 */
export function playerTorchStrength(level, setting, offered, lightsOn = level >= 1, lantern = false) {
  const auto = level < 1 ? 1 - level : 0;
  if (setting == null) return { k: auto, lift: false, beam: false };
  if (setting !== true) return { k: 0, lift: false, beam: false };
  const lift = !!offered && !!lantern;
  const beam = !!offered && !lantern && !!lightsOn;
  return { k: lift || beam ? 0 : auto, lift, beam };
}

/**
 * Whether any room of the scenario can be dark or dim, from the lighting settings the page holds (every room's
 * `lighting` block and its variants): lights that can be off (mode other than 'on'), or a dim lit ambient. The
 * torch button keeps its slot for the whole of such a mission (ui/torch-button.js) and never shows otherwise.
 */
export function missionHasDarkRooms(scenario) {
  const global = scenario?.lighting && typeof scenario.lighting === 'object' ? scenario.lighting : {};
  return Object.values(scenario?.rooms || {}).some((room) => {
    const { variants, ...base } = room?.lighting || {};
    const all = [base, ...(Array.isArray(variants) ? variants.map(v => ({ ...base, ...v })) : [])];
    return all.some(cfg => roomCanBeDark(cfg, global));
  });
}

function roomCanBeDark(cfg, global) {
  if ((cfg.mode || global.defaultMode || 'on') !== 'on' || cfg.playerLantern) return true;
  return playerTorchOffered(true, parseColor(cfg.ambient, parseColor(global.ambient, DEFAULT_LIT_AMBIENT)));
}

/**
 * How strongly an NPC's torch shows in a room whose ambient is currently `ambient`:
 * 0 in a lit office, rising as the room darkens, 1 in a dark room.
 */
export function npcTorchStrength(ambient) {
  return Math.max(0, Math.min(1, (0.62 - luma(ambient)) / 0.4));
}

/**
 * The optional strength and length multipliers on an NPC's behavior.torch (see the header
 * comment). Anything missing or not a finite number gives 1, so an NPC that sets neither draws
 * exactly the standard beam.
 */
export function npcTorchTuning(torch) {
  const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 1);
  if (!torch || typeof torch !== 'object') return { strength: 1, length: 1 };
  const length = num(torch.length, 0.25, 2.5);
  return { strength: num(torch.strength, 0, 3), length };
}

/** A scenario emitter variant with its colours parsed. */
function normaliseVariant(v) {
  if (!v || typeof v !== 'object') return null;
  const out = { ...v };
  if ('color' in out) out.color = parseColor(out.color, 0xffffff);
  if ('ledColor' in out) out.ledColor = parseColor(out.ledColor, null);
  if ('leds' in out) out.leds = Math.max(0, Math.min(1, Number(out.leds) || 0));
  return out;
}

function parseColor(value, fallback) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const n = parseInt(value.replace('#', ''), 16);
    if (!Number.isNaN(n)) return n;
  }
  return fallback;
}

function lerpColor(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

function sampleSequence(seq, t) {
  if (t <= seq[0][0]) return seq[0][1];
  for (let i = 1; i < seq.length; i++) {
    if (t < seq[i][0]) return seq[i - 1][1];
  }
  return seq[seq.length - 1][1];
}

/** Rectangle a minus rectangle b, as up to four rectangles. */
function subtractRect(a, b) {
  const ax2 = a.x + a.w, ay2 = a.y + a.h, bx2 = b.x + b.w, by2 = b.y + b.h;
  if (b.x >= ax2 || bx2 <= a.x || b.y >= ay2 || by2 <= a.y) return [a];
  const out = [];
  if (b.y > a.y) out.push({ x: a.x, y: a.y, w: a.w, h: b.y - a.y });
  if (by2 < ay2) out.push({ x: a.x, y: by2, w: a.w, h: ay2 - by2 });
  const top = Math.max(a.y, b.y), bottom = Math.min(ay2, by2);
  if (b.x > a.x) out.push({ x: a.x, y: top, w: b.x - a.x, h: bottom - top });
  if (bx2 < ax2) out.push({ x: bx2, y: top, w: ax2 - bx2, h: bottom - top });
  return out;
}

/** subtractRect with the sides taken full height first: few pieces when b is one step of an angled leaf. */
function subtractRectCols(a, b) {
  const ax2 = a.x + a.w, ay2 = a.y + a.h, bx2 = b.x + b.w, by2 = b.y + b.h;
  if (b.x >= ax2 || bx2 <= a.x || b.y >= ay2 || by2 <= a.y) return [a];
  const out = [], left = Math.max(a.x, b.x), right = Math.min(ax2, bx2);
  if (b.x > a.x) out.push({ x: a.x, y: a.y, w: b.x - a.x, h: a.h });
  if (bx2 < ax2) out.push({ x: bx2, y: a.y, w: ax2 - bx2, h: a.h });
  if (b.y > a.y) out.push({ x: left, y: a.y, w: right - left, h: b.y - a.y });
  if (by2 < ay2) out.push({ x: left, y: by2, w: right - left, h: ay2 - by2 });
  return out;
}

/** Rectangle a clipped to rectangle b, or null when they do not overlap. */
function intersectRect(a, b) {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

/** Same key as sharedDoorwayKey in systems/doors.js (this file takes no import from doors.js). */
function doorwayKey(props) {
  return `${Math.round(props.worldX)}|${Math.round(props.worldY)}`;
}

/**
 * The wall bands of a room rect g as its art draws them, disjoint: caps (wall tops seen from above) and faces
 * (the vertical wall). Back wall: cap rows y..y+12, face y+12..y+64. West column: cap x..x+12, face x+12..x+32.
 * East column: face x+w-32..x+w-10, cap x+w-10..x+w. Bottom wall: cap rows y+h-12..y+h (seen only from above,
 * no face); the side columns stop above it. An open side (outdoor room) has no wall. A face carries its base
 * (the floor edge it stands on: y for north, x for west and east) and depth (px from base to cap).
 */
export function wallRegions(g, open = null) {
  const n = !open?.has?.('north'), w = !open?.has?.('west'), e = !open?.has?.('east'), s = !open?.has?.('south');
  const top = n ? WALL_CAP_PX : 0, faceTop = n ? BACK_WALL_PX : 0, bot = s ? WALL_CAP_SOUTH_PX : 0;
  const cw = w ? WALL_CAP_PX : 0, ce = e ? WALL_CAP_EAST_PX : 0;
  const out = [];
  // The back and bottom caps' corners over a side column are their own pieces: a corner joins two wall tops and
  // takes the darker of their colours, so one wall's lift doesn't poke round the corner (drawn caps).
  if (n) {
    if (cw) out.push({ kind: 'cap', side: 'north', corner: 'west', x: g.x, y: g.y, w: cw, h: WALL_CAP_PX });
    out.push({ kind: 'cap', side: 'north', x: g.x + cw, y: g.y, w: g.w - cw - ce, h: WALL_CAP_PX });
    if (ce) out.push({ kind: 'cap', side: 'north', corner: 'east', x: g.x + g.w - ce, y: g.y, w: ce, h: WALL_CAP_PX });
  }
  if (s) {
    const y = g.y + g.h - bot;
    if (cw) out.push({ kind: 'cap', side: 'south', corner: 'west', x: g.x, y, w: cw, h: bot });
    out.push({ kind: 'cap', side: 'south', x: g.x + cw, y, w: g.w - cw - ce, h: bot });
    if (ce) out.push({ kind: 'cap', side: 'south', corner: 'east', x: g.x + g.w - ce, y, w: ce, h: bot });
  }
  if (w) out.push({ kind: 'cap', side: 'west', x: g.x, y: g.y + top, w: WALL_CAP_PX, h: g.h - top - bot });
  if (e) out.push({ kind: 'cap', side: 'east', x: g.x + g.w - WALL_CAP_EAST_PX, y: g.y + top, w: WALL_CAP_EAST_PX, h: g.h - top - bot });
  if (n) {
    const x0 = g.x + cw, x1 = g.x + g.w - ce;
    out.push({ kind: 'face', side: 'north', base: g.y + BACK_WALL_PX, depth: BACK_WALL_PX - WALL_CAP_PX, x: x0, y: g.y + WALL_CAP_PX, w: x1 - x0, h: BACK_WALL_PX - WALL_CAP_PX });
  }
  if (w) out.push({ kind: 'face', side: 'west', base: g.x + TILE_SIZE, depth: TILE_SIZE - WALL_CAP_PX, x: g.x + WALL_CAP_PX, y: g.y + faceTop, w: TILE_SIZE - WALL_CAP_PX, h: g.h - faceTop - bot });
  if (e) out.push({ kind: 'face', side: 'east', base: g.x + g.w - TILE_SIZE, depth: TILE_SIZE - WALL_CAP_EAST_PX, x: g.x + g.w - TILE_SIZE, y: g.y + faceTop, w: TILE_SIZE - WALL_CAP_EAST_PX, h: g.h - faceTop - bot });
  return out.filter(r => r.w > 0 && r.h > 0);
}

/**
 * Fill pieces split by wallRegions into floor, face and cap pieces, appended to `out`. Together they cover the
 * pieces exactly once. Face and cap pieces keep their band's side (and a face its base and depth).
 */
export function splitWallPieces(pieces, regions, out = { floor: [], face: [], cap: [] }) {
  for (const p of pieces) {
    let rest = [p];
    for (const r of regions) {
      const c = intersectRect(p, r);
      if (!c) continue;
      c.side = r.side;
      if (r.corner) c.corner = r.corner;
      if (r.kind === 'face') { c.base = r.base; c.depth = r.depth; out.face.push(c); } else out.cap.push(c);
      rest = rest.flatMap(q => subtractRect(q, r));
    }
    for (const q of rest) out.floor.push(q);
  }
  return out;
}

/** Each channel the smaller of a and b. */
export function minColor(a, b) {
  return (Math.min((a >> 16) & 255, (b >> 16) & 255) << 16) | (Math.min((a >> 8) & 255, (b >> 8) & 255) << 8) | Math.min(a & 255, b & 255);
}

/** Each channel the larger of a and b. */
function maxColor(a, b) {
  return (Math.max((a >> 16) & 255, (b >> 16) & 255) << 16) | (Math.max((a >> 8) & 255, (b >> 8) & 255) << 8) | Math.max(a & 255, b & 255);
}

/** A colour times k, each channel. */
function scaleColor(c, k) {
  return (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);
}

/**
 * A shown object's drawn rect in whole world px (its origin applied), or null (inactive or hidden). A rotated
 * object gives the box round its rotated rect and `rotated: true` (its holes are then that whole box).
 */
export function objectRect(o) {
  if (!o?.active || o.visible === false || !(o.displayWidth > 0) || !(o.displayHeight > 0)) return null;
  const w = o.displayWidth, h = o.displayHeight, ax = w * (o.originX ?? 0.5), ay = h * (o.originY ?? 0.5);
  if (o.rotation) {
    const cs = Math.cos(o.rotation), sn = Math.sin(o.rotation);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [px, py] of [[-ax, -ay], [w - ax, -ay], [-ax, h - ay], [w - ax, h - ay]]) {
      const rx = o.x + px * cs - py * sn, ry = o.y + px * sn + py * cs;
      x0 = Math.min(x0, rx); y0 = Math.min(y0, ry); x1 = Math.max(x1, rx); y1 = Math.max(y1, ry);
    }
    const x = Math.floor(x0), y = Math.floor(y0);
    return { x, y, w: Math.ceil(x1) - x, h: Math.ceil(y1) - y, rotated: true };
  }
  return { x: Math.round(o.x - ax), y: Math.round(o.y - ay), w: Math.round(w), h: Math.round(h) };
}

const OPAQUE_ROWS = 2;   // texture rows per band of an object's silhouette
const opaqueCache = new Map();
/**
 * The opaque rows of a texture frame as bands { y0, y1, x0, x1 }, fractions of the frame's size, rows with the
 * same extent merged; read once per frame and cached. null when the pixels can't be read (trimmed atlas frame,
 * no canvas): callers then use the whole rect.
 */
export function opaqueBands(frame) {
  const key = frame?.texture?.key != null ? `${frame.texture.key}|${frame.name}` : null;
  if (key == null) return null;
  if (opaqueCache.has(key)) return opaqueCache.get(key);
  let out = null;
  try {
    const img = frame.source?.image, w = frame.cutWidth, h = frame.cutHeight;
    if (img && w > 0 && h > 0 && !frame.trimmed) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      out = [];
      for (let y0 = 0; y0 < h; y0 += OPAQUE_ROWS) {
        const y1 = Math.min(h, y0 + OPAQUE_ROWS);
        let x0 = w, x1 = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1; }
        }
        if (x1 <= x0) continue;
        const last = out[out.length - 1];
        if (last && last.y1 === y0 / h && last.x0 === x0 / w && last.x1 === x1 / w) last.y1 = y1 / h;
        else out.push({ y0: y0 / h, y1: y1 / h, x0: x0 / w, x1: x1 / w });
      }
    }
  } catch (e) { out = null; }
  opaqueCache.set(key, out);
  return out;
}

/** The world rects an object's opaque pixels cover: its silhouette bands, else its whole rect. */
export function objectHoles(o, b) {
  const bands = b.rotated ? null : opaqueBands(o.frame);
  if (!bands) return [{ x: b.x, y: b.y, w: b.w, h: b.h }];
  const out = [];
  for (const q of bands) {
    const fx0 = o.flipX ? 1 - q.x1 : q.x0, fx1 = o.flipX ? 1 - q.x0 : q.x1;
    const fy0 = o.flipY ? 1 - q.y1 : q.y0, fy1 = o.flipY ? 1 - q.y0 : q.y1;
    const x = Math.floor(b.x + fx0 * b.w), y = Math.floor(b.y + fy0 * b.h);
    out.push({ x, y, w: Math.ceil(b.x + fx1 * b.w) - x, h: Math.ceil(b.y + fy1 * b.h) - y });
  }
  return out;
}

/**
 * A wall top's colour: CAP_K x the brighter of its room's ambient and that ambient lifted toward the neighbour's.
 * The lift scales with the room's own light level (0..1): a dark room's wall tops stay at its own ambient on
 * every side, so a lit neighbour does not draw a light frame round it; a lit room (level 1) lifts in full.
 */
export function capColor(own, neighbour = null, level = 1) {
  const k = CAP_BLEND * (level >= 1 ? 1 : level > 0 ? level : 0);
  const c = neighbour == null || k === 0 ? own : maxColor(own, lerpColor(own, neighbour, k));
  return scaleColor(c, CAP_K);
}

/** Per channel, the multiply tint that takes `from` to `to` (1 where `to` is not darker). */
export function shadeTint(from, to) {
  const ch = (s) => { const f = (from >> s) & 255, t = (to >> s) & 255; return f <= 0 ? 255 : Math.min(255, Math.round((255 * t) / f)); };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * The tints for the top and bottom corner of one edge (0 left, 1 right) of a lintel, so that tint times light is the
 * cap colour. The tint runs straight between the corners and cap / light does not, so where it would pass that at a
 * height in between, the larger end comes down: a lintel is never brighter than the strip, at worst a little darker.
 */
export function lintelTint(light, edge, cap) {
  const out = [0, 0];
  for (let k = 0; k < 3; k++) {
    const want = (cap >> (16 - 8 * k)) & 255;
    const q = (h) => { const l = light[(h * 2 + edge) * 3 + k]; return l > want ? want / l : 1; };
    let t = q(0), b = q(4);
    for (let h = 1; h < 4; h++) {
      const f = h / 4, m = q(h);
      if (t * (1 - f) + b * f <= m) continue;
      if (t > b) { t = Math.max(0, (m - b * f) / (1 - f)); b = Math.min(b, m / f); }
      else { b = Math.max(0, (m - t * (1 - f)) / f); t = Math.min(t, m / (1 - f)); }
    }
    out[0] |= Math.round(t * 255) << (16 - 8 * k);
    out[1] |= Math.round(b * 255) << (16 - 8 * k);
  }
  return out;
}

/** The torch cone texture's value (0..1) at texture pixel (u, v) from its apex, u along the beam (CONE_TEX, createTextures). */
export function coneFalloff(u, v) {
  const d = Math.hypot(u, v) / LIGHT_TEX_SIZE, a = Math.abs(Math.atan2(v, u));
  if (d > 1 || a >= CONE_HALF) return 0;
  return Math.min(1, (CONE_HALF - a) / (CONE_HALF * 0.45)) * Math.pow(1 - d, 1.3) * Math.min(1, d * 6);
}

/** The switched-on torch's beam texture (LIFT_CONE_TEX) at texture pixel (u, v) from its apex: flat, soft edges. */
export function liftConeFalloff(u, v) {
  const d = Math.hypot(u, v) / LIGHT_TEX_SIZE, a = Math.abs(Math.atan2(v, u));
  if (d > 1 || a >= CONE_HALF) return 0;
  return Math.min(1, (CONE_HALF - a) / (CONE_HALF * 0.35)) * Math.min(1, (1 - d) / 0.35) * Math.min(1, d * 8);
}

/**
 * Without MAX blending, the colour an additive torch beam takes: per channel, what the room's light (and a
 * carried lantern) is short of TORCH_LIFT_COLOR, so no channel is added past it. 0 (black) when none is short.
 */
export function torchLiftFallbackTint(ambient, lanternIntensity = 0) {
  const room = ambient ?? DEFAULT_LIT_AMBIENT;
  const lantern = Math.round(Math.max(0, lanternIntensity) * 255);
  let tint = 0;
  for (const shift of [16, 8, 0]) {
    tint |= Math.max(0, ((TORCH_LIFT_COLOR >> shift) & 255) - ((room >> shift) & 255) - lantern) << shift;
  }
  return tint;
}

/** The light texture's falloff at t = distance / radius (createLightTexture). */
export function poolFalloff(t) {
  return t >= 1 ? 0 : Math.pow(1 - t * t, 2.7);
}

/**
 * Face washes (Full level): for each pool { x, y, radius, alpha } whose circle crosses the base of a north face
 * piece (centre on the floor side, within the radius), the part of the piece the pool's chord covers. Along the
 * base the pool is min(1, alpha) x poolFalloff(dy / r) x (1 - u²)^2.7 across the chord (u -1..1), so a stamp of
 * the wash texture (that profile across, WASH_COLS columns) over columns c0..c1 meets the floor, to the nearest
 * column. Records come from `spare` while it has any, so a caller that hands them back allocates nothing.
 * Returns [{ x, y, w, h, c0, c1, r0, r1, alpha, color, top }], clipped to the piece. The fade runs over the whole
 * face (the piece's base and depth), and rows r0..r1 are the piece's share of it: a face cut in pieces round an angled
 * door shows one wash, not one restarting in each piece. Face pieces leave out shared door openings but not a north
 * doorway's arch, so a wash can cover an arch; the door spill is drawn over it later.
 * top (index into WASH_TOPS) is the least fade, for a dark room, that keeps the wash at or above the pool itself at
 * eight sample heights up the face (washTopIndex), so a fixture high on the wall gets no less light than on main.
 * Between samples, for a pool centred at or just under the base, it can fall short by about 1.5% of full light
 * (about 4/255) a few px up the face: not visible.
 */
export function faceWashes(pools, faces, out = [], n = pools.length, spare = null) {
  for (let i = 0; i < n; i++) {
    const p = pools[i];
    for (const f of faces) {
      if (f.side !== 'north') continue;
      const dy = p.y - f.base;
      if (dy < 0 || dy >= p.radius) continue;
      const alpha = Math.min(1, p.alpha) * poolFalloff(dy / p.radius);
      if (alpha <= 0.01) continue;
      const c = Math.sqrt(p.radius * p.radius - dy * dy), left = p.x - c, span = 2 * c;
      const x0 = Math.max(f.x, left), x1 = Math.min(f.x + f.w, left + span);
      if (x1 - x0 < 0.5) continue;
      // Rounded, not floor and ceil: two pieces that meet take the same column or row there, so no step between them
      const c0 = Math.min(WASH_COLS - 1, Math.max(0, Math.round(((x0 - left) / span) * WASH_COLS)));
      const c1 = Math.min(WASH_COLS, Math.max(c0 + 1, Math.round(((x1 - left) / span) * WASH_COLS)));
      const up = (f.y - (f.base - f.depth)) / f.depth, down = up + f.h / f.depth;
      const r0 = Math.min(WASH_SIZE - 1, Math.max(0, Math.round(up * WASH_SIZE)));
      const r1 = Math.min(WASH_SIZE, Math.max(r0 + 1, Math.round(down * WASH_SIZE)));
      const w = spare?.pop() || {};
      w.x = x0; w.y = f.y; w.w = x1 - x0; w.h = f.h; w.c0 = c0; w.c1 = c1; w.r0 = r0; w.r1 = r1;
      w.alpha = alpha; w.color = p.color; w.top = washTopIndex(p.radius, dy, f.depth);
      out.push(w);
    }
  }
  return out;
}

/**
 * The smallest WASH_TOPS index whose straight fade (1 at the base to WASH_TOPS[i] at the top, over face height h)
 * stays at or above the pool's own fall up the face's centre line, (r² - (dy+z)²) / (r² - dy²) to the 2.7, at
 * z = h/8 .. h. Off the centre line the pool falls faster than that (the ratio is largest at the centre), so the
 * wash covers it there too. Not sampled below h/8: a pool centred at or just under the base can sit up to about
 * 1.5% of full light above the wash a few px up the face.
 */
export function washTopIndex(r, dy, h) {
  const d2 = r * r - dy * dy;
  let need = 0;
  for (let k = 1; k <= 8; k++) {
    const t = k / 8, z = h * t;
    const g = Math.pow(Math.max(0, (r * r - (dy + z) * (dy + z)) / d2), 2.7);
    need = Math.max(need, 1 - (1 - g) / t);
  }
  for (let i = 0; i < WASH_TOPS.length; i++) if (WASH_TOPS[i] >= need - 1e-9) return i;
  return WASH_TOPS.length - 1;
}

/** A wash texture's alpha at column u (-1..1 across the chord) and row v (0 top .. 1 base); top: its share at v 0. */
export function washAlpha(u, v, top) {
  return poolFalloff(Math.abs(u)) * (top + (1 - top) * v);
}

// Behind-the-wall fade (planning_notes/behind_wall_fade/DESIGN.md 8.1): while a south room's back
// wall is faded, its strip takes a blend of the north room's light. The north room's stamps are
// recorded as they are drawn and replayed into this texture, which is then blended back.
const STRIP_TEX = 'be_light_strip';
const STRIP_HEIGHT = 64;
const STAMP_OPT_KEYS = ['alpha', 'tint', 'angle', 'rotation', 'scale', 'scaleX', 'scaleY', 'originX', 'originY', 'blendMode', 'erase', 'skipBatch'];

/**
 * For each { roomId: S, weight, gaps }: S's strip { x: S.x, y: S.y, w: S.width, h: 64 } intersected with
 * the rect of every other room N that has a map and lies north of S (N.position.y < S.position.y), minus
 * [gx - 16, gx + 16) for each gx in gaps (an open doorway keeps S's light).
 * Returns [{ south, north, x, y, w, h, weight }] in world pixels, non-empty pieces only.
 */
export function stripBlendSegments(weights, rooms) {
  const out = [];
  if (!Array.isArray(weights) || !rooms) return out;
  for (const entry of weights) {
    const S = rooms[entry?.roomId];
    if (!S?.map || !S.position || !(entry.weight > 0)) continue;
    const sx = S.position.x, sy = S.position.y, sw = S.map.widthInPixels;
    for (const [nid, N] of Object.entries(rooms)) {
      if (nid === entry.roomId || !N?.map || !N.position || !(N.position.y < sy)) continue;
      const x0 = Math.max(sx, N.position.x), x1 = Math.min(sx + sw, N.position.x + N.map.widthInPixels);
      const y0 = Math.max(sy, N.position.y), y1 = Math.min(sy + STRIP_HEIGHT, N.position.y + N.map.heightInPixels);
      if (!(x1 > x0) || !(y1 > y0)) continue;
      let pieces = [[x0, x1]];
      for (const gx of entry.gaps || []) {
        const next = [];
        for (const [a, b] of pieces) {
          const ga = gx - 16, gb = gx + 16;
          if (gb <= a || ga >= b) { next.push([a, b]); continue; }
          if (ga > a) next.push([a, ga]);
          if (gb < b) next.push([gb, b]);
        }
        pieces = next;
      }
      for (const [a, b] of pieces) {
        if (b > a) out.push({ south: entry.roomId, north: nid, x: a, y: y0, w: b - a, h: y1 - y0, weight: entry.weight });
      }
    }
  }
  return out;
}

function lightingParam() {
  try { return new URLSearchParams(window.location.search).get('lighting'); } catch (e) { return null; }
}

function lightingForcedOn() {
  const param = lightingParam();
  return param === 'on' || param === '1';
}

function lightingDisabledByPlayer() {
  const param = lightingParam();
  if (param === 'off' || param === '0') return true;
  if (lightingForcedOn()) return false;
  if (window.beRoomLighting === 'off') return true;
  try {
    if (window.localStorage?.getItem('breakEscapeLighting') === 'off') return true;
  } catch (e) { /* storage blocked */ }
  return false;
}

/** A room asleep or only previewed: hidden, so it draws no fill, shows no wall and lends no light. */
function isSleeping(roomId) {
  return !!window.roomDormancy?.isDormant?.(roomId);
}

/** The loaded rooms less the sleeping ones (roomId always kept), or null when none sleeps. */
function awakeRooms(roomId) {
  const all = window.rooms || {};
  const out = {};
  let slept = false;
  for (const [id, r] of Object.entries(all)) {
    if (!r?.map) continue;
    if (id !== roomId && isSleeping(id)) slept = true;
    else out[id] = r;
  }
  return slept ? out : null;
}

/** The player's Room lighting setting asks for no flicker. 'off' counts too: it only takes the system away at the next load. */
function playerWantsSteady() {
  return window.beRoomLighting === 'steady' || (window.beRoomLighting === 'off' && !lightingForcedOn());
}

/**
 * How much of an extra light ("lights" in a room's lighting block) shows. A "switched" light is on the room's switch, so
 * it fades out with the room (level 1 lit, 0 dark); any other light stays at 60% while the room is off. Pure.
 */
export function extraLightLevel(light, on, level) {
  return light?.switched ? level : on ? 1 : 0.6;
}

/** Share (0..1) of the way through a variant cross-fade begun at `since`. Pure. */
export function variantFadeT(since, time) {
  return clamp((time - since) / VARIANT_FADE_MS, 0, 1);
}

/**
 * The lights fading out after a room variant change at `time`: `current` (the lights being replaced, at share
 * `prev`'s fade-in reached, or in full with no fade running) and whatever `prev` was still fading out, each with
 * its share `k` of its own intensity. Stamped at k * (1 - t) while the new lights go in at t, so the sum passes
 * straight from old to new, also when a second change comes inside the first's fade. Pure.
 */
export function lightsCrossFade(prev, current, time) {
  const t = prev ? variantFadeT(prev.since, time) : 1;
  const out = [];
  if (prev && t < 1) for (const o of prev.out) out.push({ l: o.l, k: o.k * (1 - t) });
  for (const l of current || []) out.push({ l, k: t });
  return { since: time, out: out.filter(o => o.k > 0.01).slice(-VARIANT_FADE_MAX) };
}

/**
 * The strength of each of a room's `lights` to stamp at `time`, as emit(light, alpha, arg): during a variant
 * cross-fade the old ones (state.lightsFade) fade out first, then the current ones (state.extraLights) come in.
 * Changes nothing and allocates nothing.
 */
export function eachExtraLight(state, time, dip, emit, arg) {
  const lf = state.lightsFade;
  const t = lf ? variantFadeT(lf.since, time) : 1;
  if (t < 1) for (const o of lf.out) emit(o.l, o.l.intensity * o.k * (1 - t) * extraLightLevel(o.l, state.on, state.level) * dip, arg);
  for (const l of state.extraLights) emit(l, l.intensity * t * extraLightLevel(l, state.on, state.level) * dip, arg);
}

/**
 * The reused object atmosphere effects draw light through (stampAtmosphereLight). World px; both ADD onto the
 * light map, so they brighten what is under the map and never what sits above it (names, labels, the HUD).
 *   soft(x, y, radius, color, alpha)                 the soft round pool texture, never dithered
 *   image(key, x, y, scaleX, scaleY, color, alpha, frame)   a texture (or a frame of it) the effect made once, top-left at x, y; scale in world px per texel
 */
export function atmosphereLightApi() {
  const add = Phaser.BlendModes.ADD;
  const softOpts = { blendMode: add, tint: 0xffffff, alpha: 1, scale: 1, skipBatch: true };
  const imgOpts = { blendMode: add, originX: 0, originY: 0, tint: 0xffffff, alpha: 1, scaleX: 1, scaleY: 1, skipBatch: true };
  const api = {
    roomId: null, state: null, target: null, ox: 0, oy: 0,
    soft(x, y, radius, color, alpha) {
      if (!api.target || !(alpha > 0.004) || !(radius > 0)) return;
      softOpts.tint = color; softOpts.alpha = Math.min(1, alpha);
      softOpts.scale = (radius * RES) / (LIGHT_TEX_SIZE / 2);
      api.target.stamp(LIGHT_TEX, null, (x - api.ox) * RES, (y - api.oy) * RES, softOpts);
    },
    image(key, x, y, scaleX, scaleY, color, alpha, frame = null) {
      if (!api.target || !(alpha > 0.004)) return;
      imgOpts.tint = color; imgOpts.alpha = Math.min(1, alpha);
      imgOpts.scaleX = scaleX * RES; imgOpts.scaleY = scaleY * RES;
      api.target.stamp(key, frame, (x - api.ox) * RES, (y - api.oy) * RES, imgOpts);
    },
  };
  return api;
}

export class LightingSystem {
  constructor(scene, config = {}) {
    this.scene = scene;
    this.config = config;
    this.defaultMode = config.defaultMode || 'on';
    this.rooms = new Map();   // roomId -> lighting state
    this.subscribed = false;
    this.osReducedMotion = prefersReducedMotion();
    this.reducedMotion = this.osReducedMotion || playerWantsSteady();
    this.onDisplaySettings = () => {
      this.applyMotionSetting();
      // The player's torch switch (window.bePlayerTorch) shows on the next frame, not after the redraw throttle
      if (window.bePlayerTorch !== this.lastTorchSetting) { this.lastTorchSetting = window.bePlayerTorch; this.redrawNow(); }
    };
    this.lastTorchSetting = window.bePlayerTorch;
    window.addEventListener?.('be:display-settings-changed', this.onDisplaySettings);
    this.flashes = new Map();   // objectId -> { kind, ms, start, img } (slice 16 lock flashes)
    this.stripCmds = [];        // recorded stamps of the north rooms and door spill (behind-wall strip blend)
    this.stripCmdCount = 0;
    this.stripNorth = new Set();
    this.stripSegments = [];
    this.stripDebug = { at: 0, segments: [] };

    this.createLightTexture();
    const cam = scene.cameras.main;
    this.lightMap = scene.add.renderTexture(0, 0, mapTexels(cam.width), mapTexels(cam.height))
      .setOrigin(0, 0)
      .setScale(1 / RES)
      .setDepth(LIGHT_DEPTH)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.lightMap.sceneWide = true;   // not part of the room under its corner (systems/room-dormancy.js)

    scene.scale.on('resize', () => this.resizeLightMap());
  }

  /** Follow the player's Room lighting setting live. A brownout under way ends when the lights go steady. */
  applyMotionSetting() {
    this.reducedMotion = this.osReducedMotion || playerWantsSteady();
    if (this.reducedMotion) this.pendingDip = this.activeDip = null;
  }

  /**
   * The indicator mark texture for an n px dot (indicatorMarkPixels: the dot in white, so it
   * takes the variant's tint, inside a 1 px dark ring), (n + 2) px square, made once, NEAREST
   * filtered. The tint multiplies the ring too, which keeps it dark under any colour.
   */
  indicatorDotTexture(n) {
    const key = INDICATOR_DOT_TEX + n;
    if (!this.scene.textures.exists(key)) {
      const tex = this.scene.textures.createCanvas(key, n + 2, n + 2);
      const ctx = tex.getContext();
      const fills = { 1: '#ffffff', 2: INDICATOR_RING_CSS };
      indicatorMarkPixels(n).forEach((row, y) => row.forEach((v, x) => {
        if (fills[v]) { ctx.fillStyle = fills[v]; ctx.fillRect(x, y, 1, 1); }
      }));
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    return key;
  }

  createLightTexture() {
    if (!this.scene.textures.exists(BLOCK_TEX)) {
      const block = this.scene.textures.createCanvas(BLOCK_TEX, BLOCK_SIZE, BLOCK_SIZE);
      const bctx = block.getContext();
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(0, 0, BLOCK_SIZE, BLOCK_SIZE);
      block.refresh();
    }
    for (const key of [SHADE_TEX, FACE_TEX]) {
      if (this.scene.textures.exists(key)) continue;
      const shade = this.scene.textures.createCanvas(key, BLOCK_SIZE, BLOCK_SIZE);
      const sctx = shade.getContext();
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, BLOCK_SIZE, BLOCK_SIZE);
      shade.refresh();
    }
    for (let t = 0; t < WASH_KEYS.length; t++) {
      const key = WASH_KEYS[t], top = WASH_TOPS[t];
      if (this.scene.textures.exists(key)) continue;
      const wash = this.scene.textures.createCanvas(key, WASH_COLS, WASH_SIZE);
      const wctx = wash.getContext();
      const img = wctx.createImageData(WASH_COLS, WASH_SIZE);
      for (let y = 0; y < WASH_SIZE; y++) {
        for (let x = 0; x < WASH_COLS; x++) {
          const i = (y * WASH_COLS + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(255 * washAlpha(((x + 0.5) / WASH_COLS) * 2 - 1, (y + 0.5) / WASH_SIZE, top));
        }
      }
      wctx.putImageData(img, 0, 0);
      wash.refresh();
      wash.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    if (!this.scene.textures.exists(LED_TEX)) {
      const led = this.scene.textures.createCanvas(LED_TEX, 3, 3);
      const lctx = led.getContext();
      lctx.fillStyle = 'rgba(255,255,255,0.45)';
      lctx.fillRect(0, 0, 3, 3);
      lctx.fillStyle = '#ffffff';
      lctx.fillRect(1, 1, 1, 1);
      led.refresh();
    }
    if (!this.scene.textures.exists(CONE_TEX)) {
      // A torch beam pointing along +x from the middle of the left edge.
      const s = LIGHT_TEX_SIZE;
      const cone = this.scene.textures.createCanvas(CONE_TEX, s, s);
      const cctx = cone.getContext();
      const img = cctx.createImageData(s, s);
      const half = CONE_HALF;
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const dx = x, dy = y - s / 2;
          const r = Math.hypot(dx, dy) / s;
          const a = Math.abs(Math.atan2(dy, dx));
          let v = 0;
          if (r <= 1 && a < half) {
            const edge = Math.min(1, (half - a) / (half * 0.45));
            v = edge * Math.pow(1 - r, 1.3) * Math.min(1, r * 6);
          }
          const i = (y * s + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(v * 255);
        }
      }
      cctx.putImageData(img, 0, 0);
      cone.refresh();
      cone.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    if (!this.scene.textures.exists(LIFT_CONE_TEX)) {
      // The switched-on torch's beam (stampTorchLift): CONE_TEX's angle, but full strength along most of its
      // length, so with MAX blending the floor it covers reaches TORCH_LIFT_COLOR, softening at the rim and tip.
      const s = LIGHT_TEX_SIZE;
      const tex = this.scene.textures.createCanvas(LIFT_CONE_TEX, s, s);
      const tctx = tex.getContext();
      const img = tctx.createImageData(s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const v = liftConeFalloff(x, y - s / 2);
          const i = (y * s + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.round(v * 255);
        }
      }
      tctx.putImageData(img, 0, 0);
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    if (this.scene.textures.exists(LIGHT_TEX)) return;
    const s = LIGHT_TEX_SIZE;
    const tex = this.scene.textures.createCanvas(LIGHT_TEX, s, s);
    const ctx = tex.getContext();
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    // Smooth falloff, (1 - t²)^2.7, sampled finely: straight-line stops left a visible
    // rim (Mach band) round each pool. The exponent keeps the same total light as the
    // old linear stops, so pools and glows are no brighter or dimmer overall.
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      g.addColorStop(t, `rgba(255,255,255,${Math.pow(1 - t * t, 2.7).toFixed(4)})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  /** A room's dither steps when the scenario sets atmosphere.ditherFalloff for it, else 0 (the soft texture). */
  ditherStepsFor(roomId) {
    let cfg = null;
    try { cfg = window.atmosphere?.effectConfig?.('ditherFalloff', window.gameScenario, roomId) ?? null; } catch (e) { cfg = null; }
    return cfg ? ditherSteps(cfg) : 0;
  }

  /**
   * The dither texture key for a pool of `radius` px, made on first use (guarded by textures.exists, so a scene
   * restart or room rebuild never makes it twice). Null for a pool that stays soft, and once this system has
   * made DITHER_MAX_TEXTURES (textures from an earlier system are reused without counting).
   */
  ditherKey(radius, steps) {
    const size = ditherSizeFor(radius);
    if (!size) return null;
    const id = steps * 2048 + size;
    const keys = this.ditherKeys || (this.ditherKeys = new Map());
    let key = keys.get(id);
    if (key === undefined) { key = `${DITHER_TEX}${steps}_${size}`; keys.set(id, key); }
    const tm = this.scene.textures;
    if (tm.exists(key)) return key;
    if ((this.ditherMade || 0) >= DITHER_MAX_TEXTURES) return null;
    this.ditherMade = (this.ditherMade || 0) + 1;
    const tex = tm.createCanvas(key, size, size);
    const ctx = tex.getContext();
    const img = ctx.createImageData(size, size);
    const alphas = ditherFalloffAlphas(size, steps);
    for (let i = 0; i < alphas.length; i++) {
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = alphas[i];
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return key;
  }

  /** Fog wisps and shimmer glints, drawn once: soft white shapes that tint to the room's colours. */
  createAtmosphereTextures() {
    const tm = this.scene.textures;
    for (let i = 0; i < FOG_PUFF_TEXTURES; i++) {
      const key = FOG_PUFF_TEX + i;
      if (tm.exists(key)) continue;
      const tex = tm.createCanvas(key, FOG_PUFF_W, FOG_PUFF_H);
      const ctx = tex.getContext();
      // Five overlapping soft ellipses laid out from the texture's index: a ragged wisp, not a disc.
      for (let b = 0; b < 5; b++) {
        const cx = FOG_PUFF_W * (0.2 + 0.6 * hash01(101 + i, b * 3));
        const cy = FOG_PUFF_H * (0.35 + 0.3 * hash01(101 + i, b * 3 + 1));
        const rx = FOG_PUFF_W * (0.22 + 0.2 * hash01(101 + i, b * 3 + 2));
        const ry = rx * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          g.addColorStop(t, `rgba(255,255,255,${(0.42 * Math.pow(1 - t * t, 2)).toFixed(4)})`);
        }
        ctx.fillStyle = g;
        ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
        ctx.restore();
      }
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    if (!tm.exists(GLINT_TEX)) {
      const tex = tm.createCanvas(GLINT_TEX, GLINT_W, GLINT_H);
      const ctx = tex.getContext();
      ctx.save();
      ctx.translate(GLINT_W / 2, GLINT_H / 2);
      ctx.scale(1, (GLINT_H / 2) / (GLINT_W / 2));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, GLINT_W / 2);
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        g.addColorStop(t, `rgba(255,255,255,${Math.pow(1 - t * t, 1.6).toFixed(4)})`);
      }
      ctx.fillStyle = g;
      ctx.fillRect(-GLINT_W / 2, -GLINT_W / 2, GLINT_W, GLINT_W);
      ctx.restore();
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }

  /** Free a room's atmosphere sprites. */
  destroyAtmosphere(state) {
    const a = state.atmo;
    if (!a) return;
    this.setAtmoFxSprites(a, false);
    a.glowItems.forEach(i => i.img.destroy());
    state.atmo = null;
  }

  /**
   * A variant change (resolveRoomVariant): hand the room's glow sprites over to fade out from where they are, so
   * buildAtmosphere does not destroy them and the new glows fade in over them (a cross-fade, never a black frame).
   */
  keepGlowsFading(state, time) {
    const a = state.atmo;
    if (!a?.glowItems.length) return;
    const list = state.glowFading || (state.glowFading = []);
    for (const i of a.glowItems) {
      if (i.img.visible && i.img.alpha > 0.004) list.push({ img: i.img, from: i.img.alpha, since: time });
      else i.img.destroy();
    }
    a.glowItems = [];
    while (list.length > VARIANT_FADE_MAX) list.shift().img.destroy();
  }

  /** Destroy a room's glows still fading out after a variant change. */
  dropFadingGlows(state) {
    for (const f of state.glowFading || []) f.img.destroy();
    state.glowFading = null;
  }

  /** Step the glows fading out after a variant change; out of view (or the room gone) they go at once. */
  stepFadingGlows(state, room, time, view) {
    const gone = !room?.map || window.roomDormancy?.isDormant?.(state.roomId)
      || room.position.x > view.right || room.position.y > view.bottom
      || room.position.x + room.map.widthInPixels < view.x || room.position.y + room.map.heightInPixels < view.y;
    const list = state.glowFading.filter(f => {
      const t = gone ? 1 : variantFadeT(f.since, time);
      if (t >= 1) { f.img.destroy(); return false; }
      f.img.setAlpha(f.from * (1 - t));
      return true;
    });
    state.glowFading = list.length ? list : null;
  }

  /**
   * Make (on) or destroy (off) a room's fog wisp and shimmer glint sprites, keeping their resolved
   * defs on `a`, so the atmosphere level can drop them at Off and bring them back. Glows are not touched.
   */
  setAtmoFxSprites(a, on) {
    a.fxOff = !on;
    const add = Phaser.BlendModes.ADD;
    for (const f of a.fog) {
      for (const i of f.items) {
        if (!on) { i.img?.destroy(); i.img = null; continue; }
        if (i.img) continue;
        i.img = this.scene.add.image(0, 0, FOG_PUFF_TEX + i.puff.tex)
          .setTint(f.fog.color).setScale(i.puff.scale).setFlipX(i.puff.flip)
          .setDepth(f.fog.above ? GLOW_LAYER_DEPTH : FOG_DEPTH).setVisible(false);
        if (f.fog.above) i.img.setBlendMode(add);
      }
    }
    for (const f of a.shimmer) {
      for (const i of f.items) {
        if (!on) { i.img?.destroy(); i.img = null; continue; }
        if (i.img) continue;
        i.img = this.scene.add.image(0, 0, GLINT_TEX)
          .setTint(f.shimmer.color).setScale(i.g.scale * GLINT_BIG).setBlendMode(add)
          .setDepth(GLOW_LAYER_DEPTH).setVisible(false);
      }
    }
  }

  /**
   * Build a room's opt-in atmosphere from its resolved config: fog wisps and shimmer glints
   * (a fixed set of sprites made once, moved each frame) and the emissive glow definitions
   * (their sprites follow the objects they name, see resolveGlowItems). A room with none of
   * the keys gets no sprites at all.
   */
  buildAtmosphere(state, room, cfg) {
    this.destroyAtmosphere(state);
    state.lantern = resolveLantern(cfg.playerLantern);
    const mapW = room.map.widthInPixels, mapH = room.map.heightInPixels;
    const fog = resolveFog(cfg.fog, mapW, mapH);
    const shimmer = resolveShimmer(cfg.shimmer, mapW, mapH);
    const glowDefs = resolveGlows(cfg.glow);
    if (!fog && !shimmer && !glowDefs.length) return;
    const seed = seedOf(state.roomId);
    // The wisp and glint textures are made the first time a room asks for fog or shimmer.
    if (fog || shimmer) this.createAtmosphereTextures();
    const a = { fog: [], shimmer: [], glowDefs, glowItems: [], lastGlow: -Infinity, shown: true, fxOff: false };
    if (fog) {
      let budget = FOG_ROOM_MAX_SPRITES;
      fog.rects.forEach((rect, ri) => {
        const puffs = fogPuffs(rect, seed + ri * 977).slice(0, budget);
        budget -= puffs.length;
        a.fog.push({ rect, fog, items: puffs.map(puff => ({ puff, img: null })) });
      });
    }
    if (shimmer) {
      let budget = SHIMMER_ROOM_MAX_SPRITES;
      shimmer.rects.forEach((rect, ri) => {
        const glints = shimmerGlints(rect, seed + ri * 1553).slice(0, budget);
        budget -= glints.length;
        a.shimmer.push({ rect, shimmer, items: glints.map(g => ({ g, img: null })) });
      });
    }
    // Atmosphere level Off: the defs are kept and the sprites made when the level comes back (updateAtmosphere).
    this.setAtmoFxSprites(a, atmosphereLevel() !== 'off');
    state.atmo = a;
  }

  /**
   * Keep the emissive glow sprites matched to what the room's `glow` entries name: one for
   * each explicit point, one for each object a prefix or id finds, none while a condition
   * fails. Checked at most every RESOLVE_MS.
   */
  resolveGlowItems(state, room, time) {
    const a = state.atmo;
    if (!a.glowDefs.length || time - a.lastGlow < RESOLVE_MS) return;
    a.lastGlow = time;
    const gv = window.gameState?.globalVariables || {};
    const objs = Object.values(room.objects || {});
    const wanted = new Map();
    a.glowDefs.forEach((def, di) => {
      if (def.condition) {
        let holds = false;
        try { holds = evaluateGlobalCondition(def.condition, gv) === true; } catch (e) { holds = false; }
        if (!holds) return;
      }
      if (def.x !== null) { wanted.set(di + ':pt', { def, obj: null }); return; }
      for (const obj of objs) {
        if (!obj?.active) continue;
        const key = emitterKey(obj) || '';
        const id = obj.scenarioData?.id ?? obj.objectId;
        if ((def.prefix && key.startsWith(def.prefix)) || (def.id && id === def.id)) {
          wanted.set(di + ':' + glowUid(obj), { def, obj });
        }
      }
    });
    a.glowItems = a.glowItems.filter(item => {
      const w = wanted.get(item.key);
      if (w && w.obj === item.obj && w.def === item.def) { wanted.delete(item.key); return true; }
      item.img.destroy();
      return false;
    });
    for (const [key, { def, obj }] of wanted) {
      if (a.glowItems.length >= GLOW_MAX_ITEMS) break;
      const img = this.scene.add.image(0, 0, LIGHT_TEX).setBlendMode(Phaser.BlendModes.ADD)
        .setTint(def.color).setScale(def.radius / (LIGHT_TEX_SIZE / 2)).setDepth(GLOW_LAYER_DEPTH).setVisible(false);
      // `instant`: the first glows after a variant swap (reduced motion, atmosphere Off) show in full at once.
      a.glowItems.push({ key, def, obj, img, born: a.instant ? -Infinity : time, fade: 1, cropSig: null, phase: hash01(seedOf(state.roomId), seedOf(key)) * Math.PI * 2 });
    }
    a.instant = false;
  }

  /**
   * Move the atmosphere sprites (every frame, ahead of the light map's own throttle, so the
   * fog drifts smoothly): wisps drift and fade, glints twinkle, emissive glows breathe.
   * Rooms out of view hide their sprites and cost nothing.
   */
  updateAtmosphere(time, level = atmosphereLevel(), only = null) {
    const view = this.scene.cameras.main.worldView;
    const still = this.reducedMotion;
    // Below Full, fog and shimmer hold the reduced-motion still frame; at Off their sprites are destroyed
    // (and made again when the level comes back) and the glows hold their average.
    const fxStill = still || level !== 'full';
    const fxOff = level === 'off';
    const scratch = this.atmoScratch || (this.atmoScratch = {});
    for (const state of this.rooms.values()) {
      if (only && state !== only) continue;   // one room, straight after its variant changed
      const a = state.atmo;
      const room = window.rooms?.[state.roomId];
      // Reduced motion or Off chosen during a variant cross-fade: end it now, the new glows in full.
      if ((still || fxOff) && (state.glowFading || state.lightsFade)) {
        this.dropFadingGlows(state);
        state.lightsFade = null;
        for (const i of a?.glowItems || []) i.born = -Infinity;
      }
      if (state.glowFading) this.stepFadingGlows(state, room, time, view);
      if (!a || !room?.map) continue;
      if (a.fxOff !== fxOff && (a.fog.length || a.shimmer.length)) this.setAtmoFxSprites(a, !fxOff);
      const rx = room.position.x, ry = room.position.y;
      const inView = !(rx > view.right || ry > view.bottom || rx + room.map.widthInPixels < view.x || ry + room.map.heightInPixels < view.y)
        && !window.roomDormancy?.isDormant?.(state.roomId);   // a previewed room is not drawn
      if (!inView) {
        if (a.shown) {
          a.fog.forEach(f => f.items.forEach(i => i.img?.setVisible(false)));
          a.shimmer.forEach(f => f.items.forEach(i => i.img?.setVisible(false)));
          a.glowItems.forEach(i => i.img.setVisible(false));
          a.shown = false;
        }
        continue;
      }
      a.shown = true;
      for (const f of a.fog) {
        if (a.fxOff) break;
        for (const { puff, img } of f.items) {
          const p = fogPuffAt(puff, f.rect, time, f.fog.speed, f.fog.direction, fxStill, scratch);
          img.setPosition(rx + p.x, ry + p.y).setAlpha(fogSpriteAlpha(f.fog.alpha, p.alpha, f.fog.above)).setVisible(p.alpha > 0.01);
        }
      }
      for (const f of a.shimmer) {
        if (a.fxOff) break;
        for (const { g, img } of f.items) {
          const p = shimmerGlintAt(g, f.rect, time, fxStill, scratch);
          img.setPosition(rx + p.x, ry + p.y).setAlpha(f.shimmer.alpha * p.alpha).setVisible(p.alpha > 0.01);
        }
      }
      this.resolveGlowItems(state, room, time);
      const roomRect = { x: rx, y: ry, w: room.map.widthInPixels, h: room.map.heightInPixels };
      let figures = null;
      for (const item of a.glowItems) {
        const { def, obj, img } = item;
        let x, y;
        if (obj) {
          if (!obj.active || !obj.visible) { img.setVisible(false); continue; }
          const c = obj.getCenter ? obj.getCenter(this.tmpCentre || (this.tmpCentre = new Phaser.Math.Vector2())) : obj;
          x = c.x + def.offsetX; y = c.y + def.offsetY;
        } else {
          x = rx + def.x * TILE_SIZE + def.offsetX; y = ry + def.y * TILE_SIZE + def.offsetY;
        }
        const k = glowLevel(def.effect, time, item.phase, still, fxOff);
        if (def.effect === 'fire') img.setTint(lerpColor(def.color, FIRE_YELLOW, still || fxOff ? STEADY_FIRE.mix : fireFlicker(time, item.phase).mix));
        // Fades like the room's other emitters: with the back wall it sits in (an object's own
        // factor, or the room's for a point in the wall rows), under a character standing in front
        // of the object it follows, and in over GLOW_FADE_IN_MS when it first appears.
        let wallK = 1;
        if (obj) wallK = obj.behindWallK ?? 1;
        else if (y < ry + BACK_WALL_PX) wallK = window.behindWallFade?.kOf?.(state.roomId) ?? 1;
        if (obj) {
          figures = figures || this.collectFigures();
          const covered = this.hiddenByFigure(x, y, obj.depth, figures);
          item.fade += ((covered ? GLOW_COVERED : 1) - item.fade) * 0.35;
        }
        const born = still ? 1 : clamp((time - item.born) / GLOW_FADE_IN_MS, 0, 1);
        // Kept inside its own room: the part past the room's edge would add light to a dark neighbour.
        const crop = glowCrop(x, y, def.radius, roomRect);
        const sig = crop ? (crop.empty ? 'e' : `${crop.x.toFixed(1)},${crop.y.toFixed(1)},${crop.w.toFixed(1)},${crop.h.toFixed(1)}`) : '';
        if (sig !== item.cropSig) {
          item.cropSig = sig;
          if (crop && !crop.empty) img.setCrop(crop.x, crop.y, crop.w, crop.h); else img.setCrop();
        }
        img.setPosition(x, y).setAlpha(def.intensity * k * item.fade * wallK * born).setVisible(!(crop && crop.empty));
      }
    }
  }

  /**
   * The carried lantern: a warm pool that follows the player, with the fire effect's gentle
   * flicker. Stamped with the player's room (like the phone torch, which it does not replace:
   * a dark room still gets the torch beam), so a darker neighbour drawn later covers any
   * light that crosses a wall. `steady` (atmosphere level Off) holds the flame at its average; the pool
   * still eases after the player, as that is movement, not flicker.
   */
  stampLantern(stamp, state, player, time, steady = false) {
    const lantern = state.lantern;
    // The lantern's easing starts afresh on entering a lantern room: it never swings in from the
    // last place it was (a door, or a room left long ago).
    if (!lantern || !player || this.lanternRoom !== state.roomId) {
      this.lanternPos = null;
      this.lanternRoom = lantern && player ? state.roomId : null;
      this.lanternAt = undefined;
    }
    if (!lantern || !player) return;
    const dt = this.lanternAt === undefined ? REDRAW_MS : time - this.lanternAt;
    this.lanternAt = time;
    const pos = this.lanternPos = lanternFollow(this.lanternPos, { x: player.x, y: player.y + 2 }, this.reducedMotion, dt);
    const f = lanternFlicker(time, 0, this.reducedMotion || !lantern.flicker, steady && lantern.flicker);
    stamp(pos.x, pos.y, lantern.radius, lerpColor(lantern.color, FIRE_YELLOW, f.mix * 0.5), lantern.intensity * f.k, true);
  }

  resizeLightMap() {
    const cam = this.scene.cameras.main;
    const w = mapTexels(cam.width), h = mapTexels(cam.height);
    if (this.lightMap.width !== w || this.lightMap.height !== h) {
      this.lightMap.resize(w, h);
    }
  }

  subscribe() {
    const dispatcher = window.eventDispatcher;
    if (!dispatcher || this.subscribed) return;
    this.subscribed = true;
    dispatcher.on('room_entered', (data) => this.onRoomEntered(data?.roomId));
    dispatcher.on('room_exited', (data) => this.onRoomExited(data?.roomId));
  }

  /** Called by createRoom once a room's tiles and objects exist. */
  registerRoom(roomId, roomData) {
    const room = window.rooms?.[roomId];
    if (!room || this.rooms.has(roomId)) return;
    const block = roomData?.lighting || {};
    const { cfg, index } = resolveRoomLighting(block, window.gameState?.globalVariables || {});
    // Only people who are actually standing in the room: not phone contacts, not
    // characters held back for a cutscene.
    const hasNpcs = (roomData?.npcs || []).some(n => n.npcType !== 'phone' && !n.behavior?.initiallyHidden);
    const state = {
      roomId,
      block,
      variantIdx: index,
      lastRoomResolve: 0,
      emitters: [],
      objectSig: '',
      lastResolve: -Infinity,
      offTimer: null,
    };
    this.configureRoom(state, room, cfg);
    const startsOn = state.mode === 'on' || (state.mode === 'motion' && hasNpcs && cfg.startOn !== false);
    state.on = startsOn;
    state.panels.forEach(p => { p.level = startsOn ? 1 : 0; p.strikeAt = null; });
    this.rooms.set(roomId, state);
    this.redrawNow();
  }

  /**
   * A room's lit extension: `rects` (world px) are filled in the room's ambient wherever no room's own rect is, and
   * `open` sides lose their wall bands. null clears it. Never set, lighting is exactly as without it.
   * `source` keeps callers apart: the Cthulhu fight's view (systems/cthulhu-view.js) uses the default 'view', the
   * outdoor surround scenery 'surround'. The readers see one merged entry per room (rects joined, open sides joined).
   * An ext with `cull: true` also widens the room's on-screen test to its rects, so scenery reaching past the room
   * keeps the room's ambient after the room itself has scrolled off ('view' never sets it, so the fight is unchanged).
   */
  setRoomExtension(roomId, ext, source = 'view') {
    if (!this.roomExt) this.roomExt = new Map();
    if (!this.roomExtSrc) this.roomExtSrc = new Map();
    let bySrc = this.roomExtSrc.get(roomId);
    if (ext) {
      if (!bySrc) this.roomExtSrc.set(roomId, bySrc = new Map());
      bySrc.set(source, { rects: (ext.rects || []).map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })), open: new Set(ext.open || []), cull: ext.cull === true });
    } else {
      if (!bySrc || !bySrc.delete(source)) return;
      if (!bySrc.size) this.roomExtSrc.delete(roomId);
    }
    if (!bySrc?.size) this.roomExt.delete(roomId);
    else {
      const merged = { rects: [], open: new Set(), cull: null };
      for (const e of bySrc.values()) {
        for (const r of e.rects) merged.rects.push(r);
        for (const o of e.open) merged.open.add(o);
        if (!e.cull) continue;
        for (const r of e.rects) {
          const c = merged.cull || (merged.cull = { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h });
          c.x0 = Math.min(c.x0, r.x); c.y0 = Math.min(c.y0, r.y);
          c.x1 = Math.max(c.x1, r.x + r.w); c.y1 = Math.max(c.y1, r.y + r.h);
        }
      }
      this.roomExt.set(roomId, merged);
    }
    this.surfCacheOf = null;
    this.lastDraw = undefined;
  }

  /** Skip the redraw throttle once: a room that has just come into view would show fully lit until the next redraw. */
  redrawNow() {
    this.lastDraw = undefined;
  }

  /**
   * Forget a room's lighting state and free what it owns (room preload: a discarded preview is built
   * again, and registerRoom ignores a room it already holds, so the stale entry would keep the old
   * room's destroyed sprites and the rebuilt room would never light). Returns true if a state existed.
   */
  unregisterRoom(roomId) {
    const state = this.rooms.get(roomId);
    if (!state) return false;
    if (state.offTimer) { clearTimeout(state.offTimer); state.offTimer = null; }
    try { this.destroyAtmosphere(state); this.dropFadingGlows(state); } catch (e) { /* sprites already gone */ }
    for (const e of state.emitters || []) {
      try { e.glow?.destroy(); e.leds?.forEach(l => l.img.destroy()); e.flames?.forEach(f => f.img.destroy()); } catch (err) { /* already destroyed */ }
    }
    this.rooms.delete(roomId);
    return true;
  }

  /** Derive a room's lighting state from its (resolved) config. */
  configureRoom(state, room, cfg) {
    const litAmbient = parseColor(cfg.ambient, parseColor(this.config.ambient, DEFAULT_LIT_AMBIENT));
    // Per-room emitter variants: { key: [variant, ...] }, key = object id or texture-key prefix.
    const emitterCfg = {};
    // Indicator lists by object id: an entry's `indicators` replaces a workstation's built-in
    // dots (an empty list turns them off) and gives any other object with that id its own.
    const indicatorCfg = {};
    for (const [key, val] of Object.entries(cfg.emitters || {})) {
      const raw = Array.isArray(val) ? val : [val];
      const ind = raw.find(v => v && Array.isArray(v.indicators));
      if (ind) indicatorCfg[key] = ind.indicators.map(normaliseVariant).filter(Boolean);
      const list = raw.map(v => {
        if (!v || !('indicators' in v)) return v;
        const { indicators, ...rest } = v;
        return Object.keys(rest).length ? rest : null;
      }).map(normaliseVariant).filter(Boolean);
      if (list.length) emitterCfg[key] = list;
    }
    Object.assign(state, {
      mode: cfg.mode || this.defaultMode,
      cfg,
      litAmbient,
      darkAmbient: parseColor(cfg.darkAmbient, parseColor(this.config.darkAmbient, DEFAULT_DARK_AMBIENT)),
      // Ceiling light and door spill take the lit ambient's hue (warm mood, warm tubes).
      panelColor: panelColorFor(litAmbient),
      // A panel adds just enough to take the floor under it to about white, so the lit
      // ambient's colour and darkness still show between and round the pools (a flat
      // 0.5 saturated most of a lit room to white).
      panelAdd: Math.min(0.5, (1 - luma(litAmbient)) * PANEL_HEADROOM),
      // Glows fade as the room lights up; a darker lit ambient leaves them more of their
      // glow (1 at the default ambient or brighter, 0 at a very dark one).
      glowLitFade: Phaser.Math.Clamp((luma(litAmbient) - 0.45) / (luma(DEFAULT_LIT_AMBIENT) - 0.45), 0, 1),
      emitterCfg,
      indicatorCfg,
      // Called on the prototype: ditherStepsFor must read no instance state (flicker-options tests call configureRoom bare)
      dither: LightingSystem.prototype.ditherStepsFor(state.roomId),
      panels: cfg.panels === false ? [] : this.layoutPanels(room),
      extraLights: (cfg.lights || []).map(l => ({
        x: room.position.x + l.x * TILE_SIZE,
        y: room.position.y + l.y * TILE_SIZE,
        color: parseColor(l.color, panelColorFor(litAmbient)),
        radius: l.radius || 80,
        intensity: l.intensity ?? 0.8,
        switched: !!l.switched,
      })),
    });
    // Only rooms that ask for it (or had it before a variant change) build any atmosphere.
    if (cfg.playerLantern || cfg.fog || cfg.shimmer || cfg.glow || state.atmo || state.lantern) this.buildAtmosphere(state, room, cfg);
    if (cfg.flicker && state.panels.length) {
      const faulty = state.panels[Math.floor(Math.random() * state.panels.length)];
      faulty.faulty = true;
      faulty.flickerPlan = resolveFlicker(cfg.flicker);
    }
  }

  /**
   * Re-check a room's `variants` (at most every RESOLVE_MS). On a change, rebuild the
   * room's lighting and apply its mode at once, without a strike: the change stands
   * for a time skip (a scene's fade), not a switch being thrown. Its glows and `lights`
   * cross-fade over VARIANT_FADE_MS (old out while new in, so the light never drops
   * through black); under reduced motion or atmosphere Off they swap in the same frame.
   */
  resolveRoomVariant(state, time) {
    if (!Array.isArray(state.block?.variants) || time - state.lastRoomResolve < RESOLVE_MS) return;
    state.lastRoomResolve = time;
    const { cfg, index } = resolveRoomLighting(state.block, window.gameState?.globalVariables || {});
    if (index === state.variantIdx) return;
    const room = window.rooms?.[state.roomId];
    if (!room?.map) return;
    state.variantIdx = index;
    if (state.offTimer) { clearTimeout(state.offTimer); state.offTimer = null; }
    const level = atmosphereLevel();
    const swap = this.reducedMotion || level === 'off';
    const oldLights = state.extraLights;
    if (swap) this.dropFadingGlows(state);
    else this.keepGlowsFading(state, time);
    this.configureRoom(state, room, cfg);
    state.lightsFade = swap ? null : lightsCrossFade(state.lightsFade, oldLights, time);
    if (swap && state.atmo) state.atmo.instant = true;
    // Make and place the new glows now: this frame's atmosphere step has run already, and waiting for
    // the next would draw one frame with neither the old glows nor the new.
    if (state.atmo || state.glowFading) this.updateAtmosphere(time, level, state);
    // A script changed this room's lighting: the torch button may be due (never taken away again)
    if (roomCanBeDark(cfg, this.config)) this.playerTorchMission = true;
    // Emitter config may have changed: rebuild the glows on the next refresh.
    state.objectSig = '';
    state.lastResolve = -Infinity;
    const on = state.mode === 'on'
      || (state.mode === 'motion' && (window.currentPlayerRoom === state.roomId || this.npcInRoom(state)));
    state.on = on;
    state.panels.forEach(p => { p.level = on ? 1 : 0; p.strikeAt = null; });
  }

  /** Ceiling panels on a regular grid over the floor (the top two tile rows are wall). */
  layoutPanels(room) {
    const w = room.map.widthInPixels;
    const h = room.map.heightInPixels;
    const floorTop = TILE_SIZE * 2;
    const floorH = h - floorTop;
    const spacing = TILE_SIZE * 4;
    const cols = Math.max(1, Math.round(w / spacing));
    const rows = Math.max(1, Math.round(floorH / spacing));
    const panels = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        panels.push({
          x: room.position.x + (c + 0.5) * (w / cols),
          y: room.position.y + floorTop + (r + 0.5) * (floorH / rows),
          radius: spacing * 0.8,
        });
      }
    }
    return panels;
  }

  /**
   * Emitters for a room's objects. Rebuilt when an object is added or removed or a
   * texture changes (spriteVariants swaps); variant conditions are re-resolved at most
   * every RESOLVE_MS. A workstation's locked-screen swap (screen-states.js) is not a
   * change: its emitter is keyed by the base texture, so a lock or unlock does not rebuild
   * the room's emitters and restart every glow and LED at a new phase.
   */
  refreshEmitters(state, time) {
    const room = window.rooms?.[state.roomId];
    if (!room?.objects) return;
    const objs = Object.values(room.objects);
    const due = time - state.lastResolve >= RESOLVE_MS;
    if (!due && objs.length === state.emitterObjCount) return;
    if (due) state.lastResolve = time;
    const sig = objs.map(o => emitterKey(o) || '').join('|');
    if (sig !== state.objectSig) {
      state.objectSig = sig;
      state.emitterObjCount = objs.length;
      this.buildEmitters(state, objs);
    } else if (!due) {
      return;
    }
    this.resolveEmitters(state);
  }

  /** Room variants for an object: by object id first, then the longest texture-key prefix. */
  variantsFor(state, obj, key) {
    const cfg = state.emitterCfg;
    const id = obj.scenarioData?.id ?? obj.objectId;
    let list = (id && cfg[id]) || null;
    if (!list) {
      let best = '';
      for (const k of Object.keys(cfg)) {
        if (key.startsWith(k) && k.length > best.length) best = k;
      }
      if (best) list = cfg[best];
    }
    const out = list ? [...list] : [];
    if (obj.scenarioData?.lockType === 'ransomware_display') out.push(RANSOM_VARIANT);
    return out;
  }

  buildEmitters(state, objs) {
    state.emitters.forEach(e => { e.glow?.destroy(); e.leds?.forEach(l => l.img.destroy()); e.flames?.forEach(f => f.img.destroy()); });
    state.emitters = [];
    let npcs = null;
    for (const obj of objs) {
      const key = emitterKey(obj);
      if (!key) continue;
      const base = EMITTERS.find(d => d.re.test(key)) || null;
      const variants = this.variantsFor(state, obj, key);
      // Without an EMITTERS match, an object glows only through a variant that says how.
      if (base || variants.some(v => v.color != null && v.radius != null)) {
        const glow = this.scene.add.image(0, 0, LIGHT_TEX)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setVisible(false);
        // LEDs for the densest setting any state asks for (a room emitter can give a
        // mission's own rack art `leds`); the current state's `leds` shows a share of them.
        const ledsMax = Math.max(base?.leds || 0, ...variants.map(v => Number(v.leds) || 0));
        state.emitters.push({
          obj, key, base, variants, def: null, variantIdx: -2, glow,
          phase: Math.random() * Math.PI * 2,
          leds: ledsMax > 0 ? this.createLeds(obj, { leds: ledsMax }) : [],
          ledsMax,
          flames: this.createFlames([base, ...variants]),
          glowK: 1, stampK: 1,
        });
      }
      // Indicator dots (workstations, or a room entry's `indicators`): a second record on the
      // same object, after the screen's so it draws on top. base null: it shows only while one
      // of its variants holds, and the screen's own record and glow are untouched.
      const id = obj.scenarioData?.id ?? obj.objectId;
      let indicators = id ? state.indicatorCfg?.[id] : null;
      if (!indicators && isWorkstation(obj.scenarioData)) {
        indicators = workstationIndicators(obj.scenarioData, npcs || (npcs = knownNpcs()), {
          key: emitterKey(obj), width: obj.displayWidth, height: obj.displayHeight,
          sourceWidth: obj.width, sourceHeight: obj.height, flipX: !!obj.flipX,
        });
      }
      if (indicators?.length) {
        state.emitters.push({
          obj, key, base: null, variants: indicators, indicator: true, def: null, variantIdx: -2,
          glow: this.scene.add.image(0, 0, this.indicatorDotTexture(indicatorDotPx(indicators[0])))
            .setOrigin(0, 0).setVisible(false),
          phase: Math.random() * Math.PI * 2, leds: [], ledsMax: 0, flames: [], glowK: 1, stampK: 1,
        });
      }
    }
  }

  /** Pick each emitter's variant against the current globals; re-tint on a change. */
  resolveEmitters(state) {
    const gv = window.gameState?.globalVariables || {};
    let changed = false;
    for (const e of state.emitters) {
      let idx = -1;
      for (let i = 0; i < e.variants.length; i++) {
        const v = e.variants[i];
        let holds = !v.condition;
        if (!holds) {
          try { holds = evaluateGlobalCondition(v.condition, gv); } catch (err) { holds = false; }
        }
        if (holds) { idx = i; break; }
      }
      if (idx === e.variantIdx) continue;
      e.variantIdx = idx;
      changed = true;
      let def = e.base;
      if (idx >= 0) {
        const merged = { ...(e.base || {}), ...e.variants[idx] };
        def = (merged.color != null && merged.radius != null) ? merged : null;
      }
      e.def = def;
      if (!def) continue;
      if (e.indicator) {
        e.dotPx = indicatorDotPx(def);
        e.glow.setTexture(this.indicatorDotTexture(e.dotPx)).setTint(def.dotColor ?? def.color).setScale(1);
      } else e.glow.setTint(def.color).setScale((def.radius * 0.6) / (LIGHT_TEX_SIZE / 2));
      e.leds.forEach(l => l.img.setTint(def.ledColor ?? l.color));
    }
    if (changed) this.clusterEmitters(state);
  }

  /** Emitters within CLUSTER_RADIUS of each other share their glow. */
  clusterEmitters(state) {
    const c = this.tmpCentre || (this.tmpCentre = new Phaser.Math.Vector2());
    // Only plain screens share a glow with other plain screens. Racks stand in rows on
    // purpose, a lamp beside a PC is a different light, and a ransom screen is the
    // story: none of those are damped.
    const live = state.emitters.filter(e => e.def && e.obj?.active && !e.leds.length
      && e.def.effect === 'screen' && !e.def.ransom);
    const pts = live.map(e => { const p = e.obj.getCenter ? e.obj.getCenter(c) : e.obj; return { x: p.x, y: p.y }; });
    state.emitters.forEach(e => { e.glowK = 1; e.stampK = 1; });
    live.forEach((e, i) => {
      let n = 0;
      for (let j = 0; j < pts.length; j++) {
        if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) <= CLUSTER_RADIUS) n++;
      }
      e.glowK = 1 / n;
      e.stampK = 1 / Math.sqrt(n);
    });
  }

  /** Flame tongues for an emitter any of whose states uses the fire effect. */
  createFlames(defs) {
    const fire = defs.filter(d => d && d.effect === 'fire');
    if (!fire.length) return [];
    const count = Math.max(...fire.map(d => Math.max(0, Math.min(FIRE_MAX_FLAMES,
      Math.round(Number(d.flames ?? FIRE_FLAMES)) || 0))));
    const flames = [];
    for (let i = 0; i < count; i++) {
      const img = this.scene.add.image(0, 0, LIGHT_TEX)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      flames.push({
        img,
        // Spread evenly across the fire's width, with a little jitter
        dx: count === 1 ? 0 : (i / (count - 1) - 0.5) + (Math.random() - 0.5) * 0.12,
        period: FIRE_TONGUE_MIN_MS + Math.random() * (FIRE_TONGUE_MAX_MS - FIRE_TONGUE_MIN_MS),
        offset: Math.random() * FIRE_TONGUE_MAX_MS,
        size: 0.8 + Math.random() * 0.4,
      });
    }
    return flames;
  }

  /** Status LEDs scattered over the face of a rack, each blinking at its own rate. */
  createLeds(obj, def) {
    if (!def.leds) return [];
    const w = obj.displayWidth, h = obj.displayHeight;
    const count = Math.round(Math.max(3, Math.min(14, (w * h) / 260)) * def.leds);
    const leds = [];
    for (let i = 0; i < count; i++) {
      const color = LED_COLORS[Math.floor(Math.random() * LED_COLORS.length)];
      const img = this.scene.add.image(0, 0, LED_TEX)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(LIGHT_DEPTH + 2)
        .setTint(color)
        .setVisible(false);
      leds.push({
        img,
        color,
        // Offsets from the sprite's top-left, kept to the front panel. Racks are drawn
        // in a slight 3/4 view, so the top ~40% is the cabinet's top surface: LEDs sit on
        // the front face below it (lower ~55%), not scattered up onto the lid.
        dx: Math.round(3 + Math.random() * Math.max(1, w - 6)),
        dy: Math.round(h * 0.42 + Math.random() * Math.max(1, h * 0.5)),
        period: 150 + Math.random() * 1800,
        duty: Math.random() < 0.3 ? 1 : 0.2 + Math.random() * 0.6,
        offset: Math.random() * 2000,
      });
    }
    return leds;
  }

  onRoomEntered(roomId) {
    const state = this.rooms.get(roomId);
    if (!state) return;
    if (state.offTimer) { clearTimeout(state.offTimer); state.offTimer = null; }
    if (state.mode === 'motion' && !state.on) this.switchOn(roomId);
  }

  onRoomExited(roomId) {
    const state = this.rooms.get(roomId);
    if (!state || state.mode !== 'motion' || !state.cfg.offAfter) return;
    if (state.offTimer) clearTimeout(state.offTimer);
    const arm = () => {
      state.offTimer = setTimeout(() => {
        state.offTimer = null;
        if (window.currentPlayerRoom === roomId) return;
        // The sensor still sees someone: wait for them to leave too.
        if (this.npcInRoom(state)) { arm(); return; }
        this.switchOff(roomId);
      }, state.cfg.offAfter * 1000);
    };
    arm();
  }

  /** Lights on with a fluorescent strike (or instantly with animate:false). */
  switchOn(roomId, { animate = true } = {}) {
    const state = this.rooms.get(roomId);
    if (!state) return;
    state.on = true;
    const now = this.scene.time.now;
    state.panels.forEach(p => {
      if (animate) {
        p.strikeAt = now + 120 + Math.random() * 380;
      } else {
        p.level = 1; p.strikeAt = null;
      }
      // Drop any burst planned before the lights went off, so none resumes right after the strike.
      p.dips = null;
      p.fading = false;
    });
  }

  switchOff(roomId) {
    const state = this.rooms.get(roomId);
    if (!state) return;
    state.on = false;
    state.panels.forEach(p => { p.level = 0; p.strikeAt = null; p.dips = null; });
  }

  /** How loud a room's sounds are where the player is: own room 1, through a door 0.4, else 0. */
  hearing(roomId) {
    return hearingLevel(roomId);
  }

  /** A fluorescent tube's tink as it strikes, synthesised (no asset). */
  playStrikeClick(final, roomId) {
    const sm = window.soundManager;
    const snd = this.scene.sound;
    const ctx = snd?.context;
    if (!ctx || snd.mute || (sm && sm.enabled === false)) return;
    const near = this.hearing(roomId);
    if (near <= 0) return;
    const now = ctx.currentTime;
    if (this.lastClick && now - this.lastClick < 0.05) return;
    this.lastClick = now;
    const volume = near * (sm ? sm.volumeSettings.effects * sm.masterVolume : 0.8) * (final ? 0.22 : 0.15);
    if (volume <= 0) return;

    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.05);
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2600 + Math.random() * 1200;
    band.Q.value = 4;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(band).connect(gain).connect(snd.destination || ctx.destination);
    src.start(now);

    if (final) {
      // A short mains hum as the tube settles.
      const hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 100;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 400;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0, now);
      hg.gain.linearRampToValueAtTime(volume * 0.18, now + 0.05);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      hum.connect(lp).connect(hg).connect(snd.destination || ctx.destination);
      hum.start(now);
      hum.stop(now + 1);
    }
  }

  roomLevel(state) {
    if (!state.panels.length) return state.on ? 1 : 0;
    let sum = 0;
    // A faulty tube's dip shows in its own pool, not as the whole room dimming.
    for (const p of state.panels) sum += (p.faulty && p.strikeAt === null && state.on) ? 1 : p.level;
    return sum / state.panels.length;
  }

  /**
   * Step the ceiling panels. `steady` (atmosphere level Off): lights coming on fade up without the strike's
   * flashes, and a faulty panel in a lit room holds full light (it is there for nearly all of its cycle).
   */
  updatePanels(state, now, steady = false) {
    for (const p of state.panels) {
      if (p.strikeAt !== null && (steady || p.fading)) {
        // Never below where the strike had got to; a fade once begun finishes as one if the level changes.
        p.fading = true;
        p.level = Math.max(p.level, Phaser.Math.Clamp((now - p.strikeAt) / FADE_MS, 0, 1));
        if (p.level >= 1) { p.strikeAt = null; p.fading = false; this.playStrikeClick(true, state.roomId); }
      } else if (p.strikeAt !== null) {
        const t = now - p.strikeAt;
        const before = p.level;
        if (this.reducedMotion) {
          p.level = Phaser.Math.Clamp(t / FADE_MS, 0, 1);
          if (p.level >= 1) { p.strikeAt = null; this.playStrikeClick(true, state.roomId); }
          continue;
        }
        p.level = t < 0 ? 0 : sampleSequence(STRIKE_SEQUENCE, t);
        if (before < 0.5 && p.level >= 0.5) this.playStrikeClick(p.level >= 1, state.roomId);
        if (t >= STRIKE_SEQUENCE[STRIKE_SEQUENCE.length - 1][0]) p.strikeAt = null;
      } else if (state.on && p.faulty && steady) {
        p.level = 1;
        p.dips = null;   // planned afresh when the level comes back, so it never resumes part-way through a dip
      } else if (state.on && p.faulty && !this.reducedMotion) {
        // Mostly steady; every few seconds, one or two short dips.
        if (!p.dips || now > p.nextBurst) {
          const burst = planFlickerBurst(p.flickerPlan || { stock: true }, now);
          p.dips = burst.dips;
          p.dipLevel = burst.level;
          p.nextBurst = burst.end;
        }
        p.level = p.dips.some(d => now >= d.at && now < d.at + d.len) ? p.dipLevel : 1;
      } else if (state.on && p.faulty) {
        // Steady: a tube caught mid-dip comes back lit, and no planned burst is kept for later.
        p.level = 1;
        p.dips = null;
      }
    }
  }

  /** Motion sensors see NPCs too: a patrol walking into a dark room switches it on. */
  checkNpcMotion(time) {
    if (this.nextNpcCheck && time < this.nextNpcCheck) return;
    this.nextNpcCheck = time + 300;
    const npcs = window.npcManager?.npcs;
    if (!npcs) return;
    for (const state of this.rooms.values()) {
      if (state.mode !== 'motion' || state.on) continue;
      if (this.npcInRoom(state)) this.switchOn(state.roomId);
    }
  }

  /**
   * Is a visible NPC standing on this room's floor? Judged by their feet (the physics
   * body, which sits at the feet), below the room's own back wall, and inside the part
   * of the map this room owns (fillAreas with byOwner): a room's map overlaps the room to its south
   * by two tiles, and an NPC standing against that south room's back wall belongs to
   * the south room, not this one. Used by the NPC motion trigger and the offAfter wait;
   * which rooms start lit for people is decided from the scenario, not positions.
   */
  npcInRoom(state) {
    const npcs = window.npcManager?.npcs;
    const room = window.rooms?.[state.roomId];
    if (!npcs || !room?.map) return false;
    const y0 = room.position.y + TILE_SIZE * 2;
    // By owner (the east room holds a shared column), not by light: this is logic, and the light follows the art.
    const areas = this.fillAreas(state.roomId, { byOwner: true });
    for (const npc of npcs.values()) {
      const sp = npc._sprite;
      if (!sp?.active || !sp.visible) continue;
      const fx = sp.body?.center?.x ?? sp.x, fy = sp.body?.center?.y ?? sp.y;
      if (fy < y0) continue;
      // A stacked room's pieces are half-open on the east side: a centre exactly on the shared column's
      // edge belongs to the east room only, not to both rooms' motion lights.
      const eastOpen = (room.map.width ?? 0) % 5 === 1;
      if (areas.some(a => fx >= a.x && (eastOpen ? fx < a.x + a.w : fx <= a.x + a.w) && fy >= a.y && fy <= a.y + a.h)) return true;
    }
    return false;
  }

  /** Characters' figures (frame padding trimmed) and depths, for hiding LEDs behind them. */
  collectFigures() {
    const out = this.figures || (this.figures = []);
    out.length = 0;
    const add = (sp, padBottom) => {
      // hiddenForPose: the player under a gun-only pose frame (player-poses.js) still stands there
      if (!sp?.active || (!sp.visible && !sp.hiddenForPose)) return;
      const w = sp.displayWidth, h = sp.displayHeight;
      const left = sp.x - w * sp.originX, top = sp.y - h * sp.originY;
      out.push({ x0: left + w * 0.2, x1: left + w * 0.8, y0: top + h * 0.1, y1: top + h - padBottom, depth: sp.depth });
    };
    add(window.player, SPRITE_PADDING_BOTTOM_ATLAS);
    for (const npc of window.npcManager?.npcs?.values() || []) {
      const sp = npc._sprite;
      add(sp, Number.isFinite(sp?._paddingBottom) ? sp._paddingBottom : (sp?.isAtlas ? SPRITE_PADDING_BOTTOM_ATLAS : SPRITE_PADDING_BOTTOM_LEGACY));
    }
    return out;
  }

  /** A point on an object (at objDepth) is hidden if a character stands in front of it. */
  hiddenByFigure(x, y, objDepth, figures) {
    for (const f of figures) {
      if (f.depth > objDepth && x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1) return true;
    }
    return false;
  }

  /** Does a character in front of the object (at objDepth) overlap this circle? */
  figureOverlapsCircle(cx, cy, r, objDepth, figures) {
    for (const f of figures) {
      if (f.depth <= objDepth) continue;
      const nx = Math.max(f.x0, Math.min(cx, f.x1)), ny = Math.max(f.y0, Math.min(cy, f.y1));
      if ((cx - nx) ** 2 + (cy - ny) ** 2 <= r * r) return true;
    }
    return false;
  }

  /**
   * Brownout: one slow dip of every room's ceiling light and ambient (generators
   * changing load). Screens and racks hold. Waits for any conversation or minigame to
   * close, so the player sees it. Skipped under prefers-reduced-motion and at the atmosphere level Off.
   */
  dip({ level = 0.5, ms = 1600 } = {}) {
    if (this.reducedMotion || atmosphereLevel() === 'off') return false;
    this.pendingDip = {
      level: Phaser.Math.Clamp(Number(level) || 0.5, 0.2, 1),
      ms: Phaser.Math.Clamp(Number(ms) || 1600, 800, 4000),
      waited: false,
    };
    return true;
  }

  /** The dip's light multiplier now (1 = no dip). `steady` (atmosphere level Off) drops any dip. */
  dipFactor(time, steady = false) {
    if (steady) { this.pendingDip = this.activeDip = null; return 1; }
    if (this.pendingDip) {
      const overlay = window.MinigameFramework?.currentMinigame;
      if (overlay) { this.pendingDip.waited = true; return 1; }
      const d = this.pendingDip;
      this.pendingDip = null;
      this.activeDip = { level: d.level, ms: d.ms, start: time + (d.waited ? 700 : 0) };
    }
    const a = this.activeDip;
    if (!a) return 1;
    const t = (time - a.start) / a.ms;
    if (t < 0) return 1;
    if (t >= 1) { this.activeDip = null; return 1; }
    // Sag over the first quarter, hold, recover over the second half.
    const shape = t < 0.25 ? smooth(t / 0.25) : t < 0.5 ? 1 : 1 - smooth((t - 0.5) / 0.5);
    return 1 - (1 - a.level) * shape;
  }

  update(time) {
    this.nowMs = time;
    const level = atmosphereLevel();     // read once per update
    const steady = level === 'off';      // every light holds its average
    this.subscribe();
    this.checkNpcMotion(time);
    const cam = this.scene.cameras.main;
    const rt = this.lightMap;
    const view = cam.worldView;
    this.updateAtmosphere(time, level);
    const covered = view.x >= rt.x && view.y >= rt.y &&
      view.right <= rt.x + rt.displayWidth && view.bottom <= rt.y + rt.displayHeight;
    if (covered && this.lastDraw !== undefined && time - this.lastDraw < REDRAW_MS) return;
    this.lastDraw = time;
    // Set once the rooms and door cells are known: it snaps to even world px while a dither or a shaped door needs it.
    let ox = 0, oy = 0;

    // Every draw below goes into one batch (skipBatch) between beginDraw and endDraw.
    // Coordinates are world positions relative to the map's origin, scaled by RES.
    const blockOpts = { originX: 0, originY: 0, tint: 0xffffff, scaleX: 1, scaleY: 1, skipBatch: true };
    // Where stamps go: the light map, or a tee that also records them (a north room's pass and door
    // spill while a south room's strip is blended). Not called `target`: update() has one already.
    let drawTarget = rt;
    const fillRect = (x, y, w, h, color) => {
      blockOpts.tint = color;
      blockOpts.scaleX = (w * RES) / BLOCK_SIZE;
      blockOpts.scaleY = (h * RES) / BLOCK_SIZE;
      drawTarget.stamp(BLOCK_TEX, null, x * RES, y * RES, blockOpts);
    };

    // stampTorch sets these again when it draws the beam (player-torch.js reads them every frame)
    this.playerTorchBeam = false;
    this.playerTorchOn = false;
    this.playerTorchOffered = false;
    this.playerTorchLift = false;
    rt.clear();
    rt.beginDraw();
    fillRect(0, 0, rt.width / RES, rt.height / RES, 0xffffff);

    const visible = [];
    for (const state of this.rooms.values()) {
      const room = window.rooms?.[state.roomId];
      if (!room?.map) continue;
      const rx = room.position.x, ry = room.position.y;
      const rw = room.map.widthInPixels, rh = room.map.heightInPixels;
      this.resolveRoomVariant(state, time);
      this.updatePanels(state, time, steady);
      this.refreshEmitters(state, time);
      state.level = this.roomLevel(state);
      // Out to the map's MARGIN, not just the view: a dark room that scrolls in before the next redraw must not show lit.
      // A culling extension (outdoor surround scenery) widens the test to the union of the room and its scenery.
      const cull = this.roomExt?.get(state.roomId)?.cull;
      const cx0 = cull ? Math.min(rx, cull.x0) : rx, cy0 = cull ? Math.min(ry, cull.y0) : ry;
      const cx1 = cull ? Math.max(rx + rw, cull.x1) : rx + rw, cy1 = cull ? Math.max(ry + rh, cull.y1) : ry + rh;
      if (cx0 > view.right + MARGIN || cy0 > view.bottom + MARGIN || cx1 < view.x - MARGIN || cy1 < view.y - MARGIN ||
          window.roomDormancy?.isDormant?.(state.roomId)) {
        state.emitters.forEach(e => { e.glow.setVisible(false); e.leds.forEach(l => l.img.setVisible(false)); e.flames.forEach(f => f.img.setVisible(false)); });
        continue;
      }
      visible.push(state);
    }
    // Behind-wall strip blend: which north rooms' stamps to record this redraw.
    this.stripCmdCount = 0;
    this.stripNorth.clear();
    let segments = this.stripSegments;
    segments.length = 0;
    try {
      const weights = window.behindWallFade?.lightWeights?.();
      if (Array.isArray(weights) && weights.length) {
        for (const seg of stripBlendSegments(weights, window.rooms)) {
          const sOk = visible.some(v => v.roomId === seg.south), nOk = visible.some(v => v.roomId === seg.north);
          if (sOk && nOk) { segments.push(seg); this.stripNorth.add(seg.north); }
        }
      }
    } catch (e) { segments.length = 0; this.stripNorth.clear(); }

    const stampOpts = { blendMode: Phaser.BlendModes.ADD, skipBatch: true };
    const multOpts = { blendMode: Phaser.BlendModes.MULTIPLY, skipBatch: true, tint: 0xffffff, alpha: 1, scale: 1 };
    let dither = 0;   // the dither steps of the room being drawn; 0 is the soft texture
    const multStamp = (tint, alpha, radius, x, y) => {
      multOpts.tint = tint;
      multOpts.alpha = alpha;
      multOpts.scale = (radius * RES) / (LIGHT_TEX_SIZE / 2);
      drawTarget.stamp(LIGHT_TEX, null, (x - ox) * RES, (y - oy) * RES, multOpts);
      if (this.litLintels.length) this.lintelPool(x, y, radius, tint, alpha, true);
    };
    const washOpts = this.washOpts || (this.washOpts = { blendMode: Phaser.BlendModes.ADD, originX: 0, originY: 0, tint: 0xffffff, alpha: 1, scaleX: 1, scaleY: 1, skipBatch: true });
    const faceFillOpts = this.faceFillOpts || (this.faceFillOpts = { originX: 0, originY: 0, tint: 0xffffff, alpha: 1, scaleX: 1, scaleY: 1, skipBatch: true });
    // Full effects level: while a room's floor lights are drawn, each pool is also recorded (pools[0..poolCount))
    // for its face washes. poolCount -1: not recording.
    const faceFull = level === 'full';
    const pools = this.washPools || (this.washPools = []);
    let poolCount = -1;
    // Back-wall lights held until after the face refill: pooled records (mul false: ADD stamp, true: MULTIPLY).
    const deferred = this.wallDeferred || (this.wallDeferred = []);
    let deferCount = 0;
    const defer = (mul, x, y, radius, color, alpha) => {
      const d = deferred[deferCount] || (deferred[deferCount] = { mul: false, x: 0, y: 0, radius: 0, color: 0, alpha: 0 });
      d.mul = mul; d.x = x; d.y = y; d.radius = radius; d.color = color; d.alpha = alpha;
      deferCount++;
    };
    // Main's order holds wherever a MULTIPLY meets an ADD: a later light whose circle meets a held record waits
    // with it (an ADD waits for a held MULTIPLY; a MULTIPLY for any held record). ADD/ADD and MULTIPLY/MULTIPLY
    // pairs commute, so a floor pool by a held wall lamp still washes.
    const meetsDeferred = (x, y, radius, mulOnly) => {
      for (let i = 0; i < deferCount; i++) {
        const d = deferred[i];
        if (mulOnly && !d.mul) continue;
        const dx = x - d.x, dy = y - d.y, rr = radius + d.radius;
        if (dx * dx + dy * dy < rr * rr) return true;
      }
      return false;
    };
    // `moving` lights (torches, lantern, NPC glows) keep the soft texture: a dither cell would slide over the floor.
    const stamp = (x, y, radius, color, alpha, moving) => {
      if (alpha <= 0.01) return;
      if (poolCount >= 0 && deferCount > 0 && meetsDeferred(x, y, radius, true)) { defer(false, x, y, radius, color, alpha); return; }
      if (poolCount >= 0) {
        const p = pools[poolCount] || (pools[poolCount] = { x: 0, y: 0, radius: 0, color: 0, alpha: 0 });
        p.x = x; p.y = y; p.radius = radius; p.color = color; p.alpha = alpha;
        poolCount++;
      }
      stampOpts.tint = color;
      stampOpts.alpha = Math.min(1, alpha);
      if (this.litLintels.length) this.lintelPool(x, y, radius, color, stampOpts.alpha, false);
      const dKey = dither && !moving ? this.ditherKey(radius, dither) : null;
      if (dKey) {
        // Scale exactly 1 on a whole light-map pixel (ox, oy are even), so the cells keep their size and stay on the floor
        stampOpts.scale = 1;
        drawTarget.stamp(dKey, null, Math.round((x - ox) * RES), Math.round((y - oy) * RES), stampOpts);
        return;
      }
      stampOpts.scale = (radius * RES) / (LIGHT_TEX_SIZE / 2);
      drawTarget.stamp(LIGHT_TEX, null, (x - ox) * RES, (y - oy) * RES, stampOpts);
    };
    // One of a room's `lights` (eachExtraLight).
    const stampExtra = (l, alpha, faceY) => {
      if (l.y < faceY) defer(false, l.x, l.y, l.radius, l.color, alpha);
      else stamp(l.x, l.y, l.radius, l.color, alpha);
    };

    const player = window.player;
    const here = this.rooms.get(window.currentPlayerRoom);
    if (player) {
      const target = FACING_ANGLES[player.direction] ?? 90;
      if (this.torchAngle === undefined) this.torchAngle = target;
      const diff = ((target - this.torchAngle + 540) % 360) - 180;
      this.torchAngle = (this.torchAngle + diff * 0.25 + 360) % 360;
    }

    const dip = this.dipFactor(time, steady);
    const ambientOf = (st) => lerpColor(st.darkAmbient, st.litAmbient, st.level * dip);
    const liveIds = new Set(visible.map(st => st.roomId));
    const doorCells = this.sharedDoorCells(visible, ambientOf);
    // Even world px while a visible room dithers, so its cells stay on the floor as the camera scrolls, and while a
    // shaped door cell is drawn: the leaf's 2 px steps then fall on whole light-map pixels, where an odd origin lights
    // a rim in the west room's wall outside the leaf's outline. A light-map pixel is then fixed in the world, so
    // nothing shimmers with the scroll. The origin moves up to 1 px, which MARGIN covers; otherwise main's origin.
    const snap = visible.some(st => st.dither) || doorCells.some(c => c.shaped) ? 2 : 1;
    ox = Math.floor(view.x / snap) * snap - MARGIN;
    oy = Math.floor(view.y / snap) * snap - MARGIN;
    rt.setPosition(ox, oy);
    this.litLintels = [];   // open sloped doorways' lintels, from their cell's fill on (lintelPool, lintelCone)
    const figures = this.collectFigures();
    const still = this.reducedMotion;

    // Brightest rooms first: a darker room's fill then covers light that bled
    // through the wall from its lit neighbour. Among fully lit rooms, north before
    // south: a room's map overlaps the room to its south by two tiles (the south room's
    // back wall, which takes the south room's light, see fillAreas), so drawing the
    // south room later covers anything the north room stamped onto that strip (e.g. a
    // ransom floor tint). Among equally lit rooms that aren't fully lit, the player's
    // room goes first, so its torch, drawn with it, is covered where it crosses into a
    // neighbour (the torch only draws below level 1).
    const posY = (s) => window.rooms[s.roomId].position.y;
    visible.sort((a, b) => (b.level - a.level)
      || (a.level >= 1 ? posY(a) - posY(b) : (b === here) - (a === here)));
    // An open-join pair draws one after the other: a room that sorts between them would otherwise stamp its
    // lights after the mate's fill (drawn early, below) and bleed onto the mate, where before the join logic the
    // mate's own later fill wiped them. The first of the pair moves to sit just before its mate.
    for (let i = 0; i < visible.length; i++) {
      const j = visible.indexOf(this.openJoinMate(visible[i].roomId, visible));
      if (j > i + 1) visible.splice(j - 1, 0, ...visible.splice(i, 1));
    }
    const centre = this.tmpCentre || (this.tmpCentre = new Phaser.Math.Vector2());
    const filledJoin = new Set();
    const joinMate = (st) => this.openJoinMate(st.roomId, visible);
    // Rooms' lit extensions (setRoomExtension) first, outside every room's rect, so no room's fill or light is wiped.
    if (this.roomExt?.size) {
      const own = Object.entries(window.rooms || {}).filter(([, r]) => r?.position && r?.map?.widthInPixels > 0)
        .map(([id, r]) => ({ id, x: r.position.x, y: r.position.y, w: r.map.widthInPixels, h: r.map.heightInPixels || 0 }));
      // Surround scenery (a culling extension) also fills a sleeping room's rect: that room is hidden and gets no
      // fill of its own, so the scenery behind it would otherwise stay white and show the room's place and size
      const awake = own.filter(o => !isSleeping(o.id));
      for (const st of visible) {
        const ext = this.roomExt.get(st.roomId);
        if (!ext) continue;
        let pieces = ext.rects;
        for (const o of (ext.cull ? awake : own)) pieces = pieces.flatMap(p => subtractRect(p, o));
        for (const r of pieces) fillRect(Math.round(r.x - ox), Math.round(r.y - oy), r.w, r.h, ambientOf(st));
      }
    }
    for (const state of visible) {
      // Ceiling light, ambient and extra lights run off the mains (and sag in a dip);
      // screens and racks are on UPS and hold.
      const lv = state.level * dip;
      state.drawLevel = lv;
      dither = state.dither || 0;
      drawTarget = this.stripNorth.has(state.roomId) ? this.teeFor(state.roomId) : rt;
      const ambient = lerpColor(state.darkAmbient, state.litAmbient, lv);
      state.drawAmbient = ambient;
      // Two rooms with an open join (an outdoor quayside and its porch) are one lit space: both fills go down
      // before either room's lights, or the later fill wipes the earlier room's light across the join and
      // leaves a hard step at the later room's edge.
      const mate = joinMate(state);
      const pair = [state, mate].filter(st => st && !filledJoin.has(st.roomId));
      for (const st of pair) {
        filledJoin.add(st.roomId);
        const amb = st === state ? ambient : lerpColor(st.darkAmbient, st.litAmbient, st.level * dip);
        if (st !== state) st.drawAmbient = amb;
        const tgt = drawTarget;
        if (st !== state) drawTarget = this.stripNorth.has(st.roomId) ? this.teeFor(st.roomId) : rt;
        // A shared doorway goes down with the first fill of its pair, in the brighter room's ambient, ahead of
        // every light on it; the rooms' own fills leave it out (drawnAreas), so nothing paints over it later.
        // If this pass is a strip-north room's tee, the door fill is replayed into the
        // south strip too (only for a doorway inside a back-wall segment).
        for (const c of doorCells) {
          if (c.done || !c.rooms.includes(st.roomId)) continue;
          c.done = true;
          for (const r of c.pieces) fillRect(Math.round(r.x - ox), Math.round(r.y - oy), r.w, r.h, c.color);
          if (c.lintel) {
            for (let i = 0; i < c.light.length; i++) c.light[i] = (c.color >> (16 - 8 * (i % 3))) & 255;
            this.litLintels.push(c);
          }
        }
        // The room's fill, as drawnAreas (cached with its wall surfaces). Pools still run up the wall face;
        // the wall tops (caps) are painted over after the door spill, so no light stays on them.
        const surf = st.wallSurf = this.wallSurfaces(st.roomId, liveIds, doorCells);
        for (const r of surf.fill) fillRect(Math.round(r.x - ox), Math.round(r.y - oy), r.w, r.h, amb);
        drawTarget = tgt;
      }
      // Full level: the floor lights are recorded, the back-wall faces refilled after them and each pool that
      // crosses a face's base washes up it (faceWashes), so no round pool edge climbs the wall. Lights on the
      // back wall itself (centre in its top two tile rows) wait until after the refill and light it as before.
      const faces = faceFull ? state.wallSurf?.face : null;
      let faceMode = false;
      if (faces) for (let i = 0; i < faces.length && !faceMode; i++) faceMode = faces[i].side === 'north';
      const wallY = window.rooms[state.roomId].position.y + BACK_WALL_PX;
      deferCount = 0;
      poolCount = faceMode ? 0 : -1;
      for (const p of state.panels) stamp(p.x, p.y, p.radius, state.panelColor, state.panelAdd * p.level * dip);
      // `lights`, cross-fading after a variant change. Those below faceY (on the back wall) wait for the refill.
      if (state.lightsFade && variantFadeT(state.lightsFade.since, this.nowMs) >= 1) state.lightsFade = null;
      eachExtraLight(state, this.nowMs, dip, stampExtra, faceMode ? wallY : -Infinity);
      const glowFade = 0.6 - 0.35 * state.level * state.glowLitFade;
      const ledLevel = 0.95 - 0.35 * state.level;
      const darkRoom = state.level < GLOW_ABOVE_LEVEL;
      for (const e of state.emitters) {
        const obj = e.obj;
        const def = e.def;
        const alive = obj?.active && obj.visible && def;
        if (!alive) { e.glow.setVisible(false); e.leds.forEach(l => l.img.setVisible(false)); e.flames.forEach(f => f.img.setVisible(false)); continue; }
        const left = obj.x - obj.displayWidth * obj.originX;
        const top = obj.y - obj.displayHeight * obj.originY;
        const ledA = ledLevel * (def.ledAlpha ?? 1);
        // Steady: every LED is lit, dimmed to the share of its cycle it is normally on for
        const ledsShown = e.ledsMax > 0 ? Math.round(e.leds.length * Math.min(1, (def.leds || 0) / e.ledsMax)) : 0;
        for (let li = 0; li < e.leds.length; li++) {
          const l = e.leds[li];
          const lx = left + l.dx, ly = top + l.dy;
          const lit = li < ledsShown && ledA > 0.01 && (still || steady || ((time + l.offset) % l.period) / l.period < l.duty)
            && !this.hiddenByFigure(lx, ly, obj.depth, figures);
          l.img.setPosition(lx, ly).setVisible(lit).setAlpha(ledA * (steady ? l.duty : 1) * (obj.behindWallK ?? 1));
        }
        const c = obj.getCenter ? obj.getCenter(centre) : obj;
        const x = c.x + (def.offsetX || 0), y = c.y + (def.offsetY || 0);
        let k = 1;
        if (steady) k = steadyEmitterLevel(def, e.indicator);
        else if (!still) {
          if (def.effect === 'screen') k = 0.9 + 0.1 * Math.sin(time / 90 + e.phase);
          // An `above` indicator (a phone's message light) blinks truly on and off, about
          // once a second (well under 3 flashes/s); racks keep their subtle flicker.
          else if (def.effect === 'blink') k = def.above
            ? (Math.sin(time / 159 + e.phase) > 0 ? 1 : 0.1)
            : 0.7 + 0.3 * (Math.sin(time / 140 + e.phase) > 0.6 ? 1 : 0);
          else if (def.effect === 'pulse') k = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time / 300 + e.phase));
          else if (def.effect === 'breathe') k = e.indicator ? indicatorBreathe(time, e.phase) : 0.75 + 0.25 * Math.sin(time / 700 + e.phase);
        }
        let glowColor = def.color;
        if (def.effect === 'fire') {
          const f = steady ? STEADY_FIRE : still ? { k: 0.9, mix: 0.25 } : fireFlicker(time, e.phase);
          k = f.k;
          glowColor = lerpColor(def.color, FIRE_YELLOW, f.mix);
          e.glow.setTint(glowColor);
        }
        const radius = def.ransom ? def.radius + (RANSOM_LIT_RADIUS - def.radius) * state.level : def.radius;
        const onWall = faceMode && y < wallY;
        const sa = def.intensity * k * e.stampK;
        if (onWall) defer(false, x, y, radius, glowColor, sa);
        else stamp(x, y, radius, glowColor, sa);
        // In a dark room (and for ransom screens) the glow draws above the light map so
        // it blooms, and fades when a character stands in front of it: screens when the
        // figure covers their centre (so the screen you're using stays lit), racks when
        // the figure overlaps the glow's inner circle (it's a big glow behind you).
        // In a lit room the glow sits just in front of its object, under the map, so
        // anyone in front covers it.
        // `above` (a variant flag): a small indicator that must stay visible in a lit
        // room takes the ransom path (above the map, figure fade, steady lit factor) but
        // keeps its own radius and gets no floor tint unless it sets floorTint.
        const above = darkRoom || def.ransom || def.above;
        if (def.ransom) e.glow.setScale((radius * 0.6) / (LIGHT_TEX_SIZE / 2));
        const covered = e.leds.length
          ? this.figureOverlapsCircle(x, y, radius * 0.3, obj.depth, figures)
          : this.hiddenByFigure(x, y, obj.depth, figures);
        e.fade = (e.fade ?? 1) + ((covered ? GLOW_COVERED : 1) - (e.fade ?? 1)) * 0.35;
        // Indicator records (workstation dots) are small and must read across a lit room: full
        // strength, where other `above` glows are held at 0.6.
        const fade = e.indicator ? 1 : (def.ransom || def.above) ? 0.6 : glowFade;
        // An indicator mark sits at whole pixels, its top-left from the anchor point, one
        // pixel up and left for the ring round the dot
        const dotAt = e.indicator ? indicatorDotOrigin(x, y, e.dotPx || indicatorDotPx(def)) : null;
        const at = dotAt ? { x: dotAt.x - 1, y: dotAt.y - 1 } : { x, y };
        e.glow.setPosition(at.x, at.y).setDepth(emitterGlowDepth(e.indicator, above, obj.depth)).setVisible(true)
          .setAlpha(Math.min(1, def.intensity * k * e.glowK * fade * (above ? e.fade : GLOW_BOOST)) * (obj.behindWallK ?? 1));
        // Keep an `above` glow's hue in a lit room (reds stayed red, not pink): multiply
        // its colour into the map under it first. Ransom screens have their own tint.
        if (def.above && !def.ransom && def.hueKeep !== false && this.preserveHue !== false && state.level > 0.05) {
          const mt = lerpColor(0xffffff, lightColorFor(glowColor), HUE_KEEP_MIX);
          const ma = Math.min(1, state.level * Math.min(1, def.intensity * k) * e.fade);
          // A MULTIPLY whose circle reaches the face waits for the refill too, so its hue stays on the wall.
          const hr = radius * HUE_KEEP_RADIUS;
          if (faceMode && (y - hr < wallY || (deferCount > 0 && meetsDeferred(x, y, hr, false)))) defer(true, x, y, hr, mt, ma);
          else multStamp(mt, ma, hr, x, y);
        }
        // Flame tongues: small yellow-orange blooms rising across the fire's width
        const burning = def.effect === 'fire';
        for (const fl of e.flames) {
          if (!burning) { fl.img.setVisible(false); continue; }
          const tg = fireTongue(time, fl.period, fl.offset, still || level !== 'full');
          if (steady) tg.alpha = STEADY_TONGUE_ALPHA;
          const tr = radius * 0.22 * fl.size * tg.scale;
          fl.img.setPosition(x + fl.dx * radius * 0.9, y + radius * 0.15 - tg.rise * radius * 0.45)
            .setTint(lerpColor(FIRE_YELLOW, def.color, tg.rise))
            .setScale(tr / (LIGHT_TEX_SIZE / 2))
            .setDepth(above ? LIGHT_DEPTH + 1 : obj.depth + 0.02)
            .setAlpha(Math.min(1, def.intensity * 0.9 * tg.alpha * (above ? e.fade : GLOW_BOOST)) * (obj.behindWallK ?? 1))
            .setVisible(true);
        }
        // ADD can't colour a near-white light map, so in a lit room an emitter with
        // floorTint (ransom screens; racks in a server room) also multiplies its colour
        // into the map: red round a ransom screen, green on the floor in front of a rack.
        if (def.floorTint && state.level > 0.05) {
          const fy = def.ransom ? y : top + obj.displayHeight + 4;
          const mt = def.ransom ? RANSOM_FLOOR_TINT : lerpColor(0xffffff, def.color, FLOOR_TINT_MIX);
          const ma = Math.min(1, def.floorTint * state.level * (def.ransom ? 0.8 + 0.2 * k : 1));
          const tr = radius * 1.2;
          if (faceMode && (fy - tr < wallY || (deferCount > 0 && meetsDeferred(x, fy, tr, false)))) defer(true, x, fy, tr, mt, ma);
          else multStamp(mt, ma, tr, x, fy);
        }
      }
      if (faceMode) {
        const n = poolCount;
        poolCount = -1;
        // Own key (not BLOCK_TEX or the caps' key): a refill over the room's one ambient fill, not a second fill.
        faceFillOpts.tint = ambient;
        for (const f of faces) {
          if (f.side !== 'north') continue;
          faceFillOpts.scaleX = (f.w * RES) / BLOCK_SIZE;
          faceFillOpts.scaleY = (f.h * RES) / BLOCK_SIZE;
          drawTarget.stamp(FACE_TEX, null, Math.round(f.x - ox) * RES, Math.round(f.y - oy) * RES, faceFillOpts);
        }
        const spare = this.washSpare || (this.washSpare = []);
        const washes = faceWashes(pools, faces, this.washOut || (this.washOut = []), n, spare);
        const flatFace = lv >= WASH_FLAT_LEVEL;
        for (const w of washes) {
          const key = flatFace ? WASH_FLAT_TEX : WASH_KEYS[w.top];
          const frame = this.washFrame(key, w.c0, w.c1, w.r0, w.r1);
          washOpts.tint = w.color;
          washOpts.alpha = w.alpha;
          washOpts.scaleX = (w.w * RES) / (w.c1 - w.c0);
          washOpts.scaleY = (w.h * RES) / (w.r1 - w.r0);
          drawTarget.stamp(key, frame, (w.x - ox) * RES, (w.y - oy) * RES, washOpts);
        }
        while (washes.length) spare.push(washes.pop());
        for (let i = 0; i < deferCount; i++) {
          const d = deferred[i];
          if (d.mul) multStamp(d.color, d.alpha, d.radius, d.x, d.y);
          else stamp(d.x, d.y, d.radius, d.color, d.alpha);
        }
        deferCount = 0;
      }
      if (this.flashes.size) this.drawFlashes(state, time, drawTarget, multOpts, ox, oy);
      if (state === here) this.stampTorch(drawTarget, stamp, ox, oy, here, player, ambient);
      if (state === here) this.stampLantern(stamp, state, player, time, steady);
      if (state === here && this.playerTorchLift) this.stampTorchLift(drawTarget, ox, oy, here, player, ambient);
      this.stampNpcTorches(drawTarget, stamp, ox, oy, state, ambient, time);
      // NPC glows are figure lights: after the face refill at every level (main's order), so a hologram by the
      // back wall keeps its glow on the face rows its body covers.
      this.stampNpcGlows(stamp, state);
      // Atmosphere effects with a light hook (window daylight). Nothing when none is live.
      this.stampAtmosphereLight(state, drawTarget, ox, oy);
    }
    // A shut shared door in a darker west room's wall comes down to that wall's level. Before the spill, so
    // the leak strip on the dark side still marks the door.
    this.drawDoorShades(doorCells, rt, ox, oy);
    // Spill goes on after every fill, since it is meant to cross the doorway.
    drawTarget = segments.length ? this.teeFor('__spill') : rt;
    for (const state of visible) { dither = state.dither || 0; this.stampDoorSpill(state, stamp, drawTarget, ox, oy); }
    dither = 0;
    drawTarget = rt;
    // Wall tops last, on the light map only (a strip segment blends over them like any wall pixel): no lamp,
    // pool, torch or spill lights a cap. Its colour lifts toward a brighter room it separates, never past it,
    // by the room's own panel level (state.level, no mains dip): a switched-off room's wall tops do not lift.
    // Own key (not BLOCK_TEX): a cap is an overlay on the room's one ambient fill, not a second fill.
    const capOpts = this.capOpts || (this.capOpts = { originX: 0, originY: 0, tint: 0xffffff, alpha: 1, scaleX: 1, scaleY: 1, skipBatch: true });
    const capTint = (state, c) => {
      const nb = c.nb && !isSleeping(c.nb) ? this.rooms.get(c.nb) : null;
      const tint = capColor(state.drawAmbient, nb ? ambientOf(nb) : null, state.level);
      if (!c.corner) return tint;
      const nb2 = c.nb2 && !isSleeping(c.nb2) ? this.rooms.get(c.nb2) : null;
      return minColor(tint, capColor(state.drawAmbient, nb2 ? ambientOf(nb2) : null, state.level));
    };
    this.tintLintels(visible, capTint);
    for (const state of visible) {
      const surf = state.wallSurf;
      if (!surf) continue;
      for (const c of surf.cap) {
        capOpts.tint = capTint(state, c);
        capOpts.scaleX = (c.w * RES) / BLOCK_SIZE;
        capOpts.scaleY = (c.h * RES) / BLOCK_SIZE;
        rt.stamp(SHADE_TEX, null, Math.round(c.x - ox) * RES, Math.round(c.y - oy) * RES, capOpts);
      }
    }
    // Phaser 3.60: a batch whose last stamp is a MULTIPLY one (an emitter's floorTint)
    // is lost at endDraw and the whole map comes out white (every room unlit). Ending
    // on an ADD stamp avoids it; a black ADD adds nothing.
    stampOpts.tint = 0x000000;
    stampOpts.alpha = 1;
    stampOpts.scale = 1;
    rt.stamp(BLOCK_TEX, null, 0, 0, stampOpts);
    rt.endDraw();
    if (segments.length) this.drawStripBlend(segments, visible, ox, oy);
    this.drawTorchBeamLayer(ox, oy, here, player);
    if (segments.length || this.stripDebug.segments.length) this.stripDebug = { at: time, segments: segments.map(g => ({ south: g.south, north: g.north, x: g.x, y: g.y, w: g.w, h: g.h, weight: g.weight, rect: g.rect || null })) };
  }

  /** A stamp target that draws to the light map and records the stamp for the strip batch. */
  teeFor(roomId) {
    const tees = this.tees || (this.tees = new Map());
    let tee = tees.get(roomId);
    if (!tee) {
      tee = {
        stamp: (key, frame, x, y, opts) => {
          const res = this.lightMap.stamp(key, frame, x, y, opts);
          const n = this.stripCmdCount++;
          const cmd = this.stripCmds[n] || (this.stripCmds[n] = { roomId: null, key: null, frame: null, x: 0, y: 0, opts: {} });
          cmd.roomId = roomId; cmd.key = key; cmd.frame = frame; cmd.x = x; cmd.y = y;
          // Every key, so a pooled command last used for a cone doesn't keep its angle for a light stamp.
          for (let i = 0; i < STAMP_OPT_KEYS.length; i++) cmd.opts[STAMP_OPT_KEYS[i]] = opts ? opts[STAMP_OPT_KEYS[i]] : undefined;
          return res;
        },
      };
      tees.set(roomId, tee);
    }
    return tee;
  }

  /** The strip texture, made on first use and resized with the light map. */
  getStripTexture() {
    const rt = this.lightMap, tm = this.scene.textures;
    if (!this.stripTex) this.stripTex = tm.exists(STRIP_TEX) ? tm.get(STRIP_TEX) : tm.addDynamicTexture(STRIP_TEX, rt.width, rt.height);
    if (this.stripTex.width !== rt.width || this.stripTex.height !== rt.height) this.stripTex.setSize(rt.width, rt.height);
    return this.stripTex;
  }

  /**
   * Draw each north room's light into the strip texture (its ambient under each segment, then its
   * recorded stamps, then door spill), and blend it onto the light map at the segment's weight:
   * w * L_N + (1 - w) * L_S. The second batch has no clear and holds NORMAL stamps only: the
   * copy back uses the batch's last blend mode, so it must end NORMAL (a black ADD would add nothing).
   */
  drawStripBlend(segments, visible, ox, oy) {
    const rt = this.lightMap;
    const rw = Math.floor(rt.width), rh = Math.floor(rt.height);
    const rects = [];
    for (const g of segments) {
      const x0 = Math.max(0, Math.round((g.x - ox) * RES)), x1 = Math.min(rw, Math.round((g.x + g.w - ox) * RES));
      const y0 = Math.max(0, Math.round((g.y - oy) * RES)), y1 = Math.min(rh, Math.round((g.y + g.h - oy) * RES));
      if (x1 <= x0 || y1 <= y0) { g.rect = null; continue; }
      g.rect = [x0, y0, x1, y1];
      rects.push(g);
    }
    if (!rects.length) return;
    const strip = this.getStripTexture();
    const fillOpts = this.stripFillOpts || (this.stripFillOpts = { originX: 0, originY: 0, tint: 0xffffff, scaleX: 1, scaleY: 1, skipBatch: true });
    const addOpts = this.stripAddOpts || (this.stripAddOpts = { blendMode: Phaser.BlendModes.ADD, tint: 0x000000, alpha: 1, scale: 1, skipBatch: true });
    const cmds = this.stripCmds, n = this.stripCmdCount;
    strip.clear();
    strip.beginDraw();
    for (const state of visible) {
      if (!this.stripNorth.has(state.roomId)) continue;
      for (const g of rects) {
        if (g.north !== state.roomId) continue;
        fillOpts.tint = state.drawAmbient ?? 0xffffff;
        fillOpts.scaleX = (g.rect[2] - g.rect[0]) / BLOCK_SIZE;
        fillOpts.scaleY = (g.rect[3] - g.rect[1]) / BLOCK_SIZE;
        strip.stamp(BLOCK_TEX, null, g.rect[0], g.rect[1], fillOpts);
      }
      for (let i = 0; i < n; i++) if (cmds[i].roomId === state.roomId) strip.stamp(cmds[i].key, cmds[i].frame, cmds[i].x, cmds[i].y, cmds[i].opts);
    }
    for (let i = 0; i < n; i++) if (cmds[i].roomId === '__spill') strip.stamp(cmds[i].key, cmds[i].frame, cmds[i].x, cmds[i].y, cmds[i].opts);
    strip.stamp(BLOCK_TEX, null, 0, 0, addOpts);
    strip.endDraw();

    const cropOpts = this.stripCropOpts || (this.stripCropOpts = { originX: 0, originY: 0, alpha: 1, tint: 0xffffff, blendMode: Phaser.BlendModes.NORMAL, skipBatch: true });
    rt.beginDraw();   // no clear: the light map keeps L_S outside the stamps. Every stamp here is NORMAL.
    for (let i = 0; i < rects.length; i++) {
      const g = rects[i], [x0, y0, x1, y1] = g.rect;
      const name = 'seg' + i;
      let frame;
      if (!strip.has(name)) frame = strip.add(name, 0, x0, y0, x1 - x0, y1 - y0);
      else { frame = strip.get(name); frame.setSize(x1 - x0, y1 - y0, x0, y0); }
      // A window resize replaces the texture's WebGL handle; a frame made earlier keeps the deleted one.
      frame.glTexture = strip.getWebGLTexture();
      cropOpts.alpha = g.weight;
      rt.stamp(STRIP_TEX, name, x0, y0, cropOpts);
    }
    rt.endDraw();
  }

  /** The last redraw's strip blend segments (world rect and the rounded, clipped light-map rect). */
  stripBlendDebug() {
    return JSON.parse(JSON.stringify(this.stripDebug || { at: 0, segments: [] }));
  }

  /**
   * In a dark room the player carries a phone torch: a faint pool round them and a
   * beam the way they face, cut short at the wall it points at. Drawn with the
   * player's room, so darker neighbours drawn later cover any beam that crosses a wall.
   * The player's switch (window.bePlayerTorch, ui/torch-button.js, key T): null until they first use it,
   * meaning the original behaviour (on by itself while the room's lights are off, off in a dim room whose
   * lights are on); true or false after that, in every dark room. Sets playerTorchOffered when the room is
   * dark enough for the switch to matter. Visual only: no clue, sight or stealth check reads it.
   */
  stampTorch(rt, stamp, ox, oy, here, player, ambient) {
    this.playerTorchLift = false;
    this.playerTorchBeam = false;
    if (!player) return;
    // From the room's switched state and lit ambient only: a strike-up, flicker or dip never flaps the button
    const lightsOn = here.on === true;
    this.playerTorchOffered = playerTorchOffered(lightsOn, here.litAmbient);
    const setting = window.bePlayerTorch;
    const t = playerTorchStrength(here.level, setting, this.playerTorchOffered, lightsOn, !!here.lantern);
    // Switched off: main's small pool round the player stays where main has it (lights off), without phone or beam
    if (setting === false) {
      if (here.level < 1) this.stampTorchPool(stamp, player, 1 - here.level);
      return;
    }
    if (t.beam) {
      // Drawn by drawTorchBeamLayer once the light map is done, on its own layer over it
      this.playerTorchBeam = true;
      this.playerTorchOn = true;
      this.playerTorchK = 1;
      this.playerTorchLantern = false;
      return;
    }
    if (t.lift) {
      // Drawn by stampTorchLift after the lantern, so nothing adds on top of it in the player's own light
      this.playerTorchLift = true;
      this.playerTorchOn = true;
      this.playerTorchK = 1;
      this.playerTorchLantern = !!here.lantern;
      return;
    }
    if (!(t.k > 0)) return;
    return this.stampTorchBeam(rt, stamp, ox, oy, here, player, t.k);
  }

  /** Where the beam starts and how far it reaches before the wall it points at (main's geometry). */
  torchBeamGeometry(here, player) {
    const room = window.rooms[here.roomId];
    // The beam starts at the phone light in the player's hand when one shows, else at the player as before.
    // The pool stays round the player. Visual only: sight and stealth never read this.
    const o = !here.lantern && window.playerTorch?.beamOrigin?.();
    const px = o ? player.x + o.dx : player.x, py = o ? player.y + o.dy : player.y + 4;
    const rad = Phaser.Math.DegToRad(this.torchAngle);
    const dx = Math.cos(rad), dy = Math.sin(rad);
    let reach = Infinity;
    if (dx > 0.01) reach = Math.min(reach, (room.position.x + room.map.widthInPixels - px) / dx);
    if (dx < -0.01) reach = Math.min(reach, (room.position.x - px) / dx);
    if (dy > 0.01) reach = Math.min(reach, (room.position.y + room.map.heightInPixels - py) / dy);
    if (dy < -0.01) reach = Math.min(reach, (room.position.y + TILE_SIZE - py) / dy);
    return { px, py, reach };
  }

  /**
   * The custom blend mode the switched-on torch uses: the light map keeps the brighter of what it has and the beam
   * (WebGL MAX), so the beam lifts dim floor and walls to TORCH_LIFT_COLOR and leaves anything already brighter
   * alone: no burn-out. Registered once per renderer, and again if its blend table is rebuilt or its context
   * restored; null where the renderer has no MAX (canvas, old WebGL).
   */
  liftBlendMode() {
    return this.customBlendMode('__beTorchLiftBlend', (gl) => {
      const max = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext
        ? gl.MAX : gl.getExtension?.('EXT_blend_minmax')?.MAX_EXT;
      return max ? [[gl.ONE, gl.ONE], max] : null;
    });
  }

  /**
   * The beam layer's blend (drawTorchBeamLayer): source DST_COLOR, destination ONE, so each pixel under it becomes
   * picture x (1 + beam). Null without WebGL.
   */
  beamBlendMode() {
    return this.customBlendMode('__beTorchBeamBlend', (gl) => (gl.DST_COLOR != null && gl.ONE != null
      ? [[gl.DST_COLOR, gl.ONE], gl.FUNC_ADD] : null));
  }

  /**
   * A custom WebGL blend mode kept on the renderer under `key`, from `make(gl)` ([func, equation] or null):
   * registered once per renderer, and again if its blend table is rebuilt or its context restored. Null where
   * the renderer has no WebGL or `make` gives none.
   */
  customBlendMode(key, make) {
    const r = this.scene?.sys?.renderer;
    if (!r) return null;
    const known = r[key];
    if (known && known.table === r.blendModes) return known.mode;
    if (known === undefined) r.on?.('restorewebgl', () => { r[key] = null; });
    let mode = null;
    try {
      const gl = r.gl;
      const spec = gl && typeof r.addBlendMode === 'function' ? make(gl) : null;
      if (spec) mode = r.addBlendMode(spec[0], spec[1]);
    } catch { mode = null; }
    r[key] = { mode, table: r.blendModes };
    return mode;
  }

  /**
   * The switched-on torch in a dim room with its lights on (playerTorchBeam, set by stampTorch): a layer the size of
   * the light map, over it, drawn with beamBlendMode so the picture under the beam is brightened (picture x
   * (1 + beam)): textures stay, black stays black. A warm pool and beam on black, cut to the player's room fill
   * (fillAreas) with its wall tops blacked out, as the light map's beam is. Hidden when not on. Without WebGL the
   * layer adds a low beam instead (TORCH_BEAM_FALLBACK).
   */
  drawTorchBeamLayer(ox, oy, here, player) {
    let layer = this.beamLayer;
    if (!this.playerTorchBeam || !player || !here || !window.rooms?.[here.roomId]?.map) {
      layer?.setVisible(false);
      return;
    }
    const map = this.lightMap;
    if (!layer) {
      layer = this.beamLayer = this.scene.add.renderTexture(0, 0, map.width, map.height)
        .setOrigin(0, 0).setScale(1 / RES).setDepth(TORCH_BEAM_DEPTH);
      layer.sceneWide = true;   // not part of the room under its corner (systems/room-dormancy.js)
    }
    if (layer.width !== map.width || layer.height !== map.height) layer.resize(map.width, map.height);
    const mode = this.beamBlendMode();
    const gain = mode != null ? 1 : TORCH_BEAM_FALLBACK;
    layer.setBlendMode(mode != null ? mode : Phaser.BlendModes.ADD).setPosition(ox, oy).setVisible(true);
    const NORMAL = Phaser.BlendModes.NORMAL ?? 0;
    const black = this.beamBlackOpts || (this.beamBlackOpts = { originX: 0, originY: 0, tint: 0, alpha: 1, scaleX: 1, scaleY: 1, skipBatch: true });
    black.blendMode = NORMAL;
    const fill = (x, y, w, h) => {
      if (!(w > 0 && h > 0)) return;
      black.scaleX = (w * RES) / BLOCK_SIZE;
      black.scaleY = (h * RES) / BLOCK_SIZE;
      layer.stamp(BLOCK_TEX, null, (x - ox) * RES, (y - oy) * RES, black);
    };
    const W = map.width / RES, H = map.height / RES;
    layer.clear();
    layer.beginDraw();
    fill(ox, oy, W, H);
    const { px, py, reach } = this.torchBeamGeometry(here, player);
    const pool = this.beamPoolOpts || (this.beamPoolOpts = { tint: 0, alpha: 1, scale: 1, skipBatch: true });
    pool.blendMode = Phaser.BlendModes.ADD;
    pool.tint = torchBeamTint(TORCH_BEAM_POOL_GAIN * gain);
    pool.scale = (LIFT_POOL_RADIUS * RES) / (LIGHT_TEX_SIZE / 2);
    layer.stamp(LIGHT_TEX, null, (player.x - ox) * RES, (player.y + 6 - oy) * RES, pool);
    const cone = this.beamConeOpts || (this.beamConeOpts = { originX: 0, originY: 0.5, tint: 0, scaleX: 1, scaleY: 1, angle: 0, alpha: 1, skipBatch: true });
    cone.blendMode = Phaser.BlendModes.ADD;
    cone.tint = torchBeamTint(TORCH_BEAM_GAIN * gain);
    cone.angle = this.torchAngle;
    cone.scaleX = Phaser.Math.Clamp((reach + 24) / LIGHT_TEX_SIZE, 0.35, 1.1) * RES;
    cone.scaleY = 1.2 * RES;
    layer.stamp(LIFT_CONE_TEX, null, (px - ox) * RES, (py - oy) * RES, cone);
    // Only the player's room: everything outside its fill (neighbours, a south room's back wall) goes black,
    // and so do its wall tops, which no light reaches
    let outside = [{ x: ox, y: oy, w: W, h: H }];
    for (const p of this.fillAreas(here.roomId)) outside = outside.flatMap(r => subtractRect(r, p));
    for (const r of outside) fill(r.x, r.y, r.w, r.h);
    for (const c of here.wallSurf?.cap || []) fill(c.x, c.y, c.w, c.h);
    layer.endDraw();
  }

  /**
   * The switched-on torch in a lantern room (playerTorchLift, set by stampTorch): a warm pool and
   * a full beam that bring what they fall on up to the lit office's brightness and never past it, after every other
   * light of the player's room bar NPC torches and glows. The rest of the room keeps its mood. Without MAX blending
   * it falls back to an additive beam tinted with what each channel of the room's light is short of the beam's.
   */
  stampTorchLift(rt, ox, oy, here, player, ambient) {
    if (!this.playerTorchLift || !player) return;
    const mode = this.liftBlendMode();
    const tint = mode != null ? TORCH_LIFT_COLOR : torchLiftFallbackTint(ambient, here.lantern?.intensity || 0);
    if (!tint) return;
    const blendMode = mode != null ? mode : Phaser.BlendModes.ADD;
    const { px, py, reach } = this.torchBeamGeometry(here, player);
    const pool = this.liftPoolOpts || (this.liftPoolOpts = { tint: TORCH_LIFT_COLOR, alpha: 1, scale: 1, skipBatch: true });
    pool.blendMode = blendMode; pool.tint = tint;
    pool.scale = (LIFT_POOL_RADIUS * RES) / (LIGHT_TEX_SIZE / 2);
    rt.stamp(LIGHT_TEX, null, (player.x - ox) * RES, (player.y + 6 - oy) * RES, pool);
    const cone = this.liftConeOpts || (this.liftConeOpts = { originX: 0, originY: 0.5, tint: TORCH_LIFT_COLOR, scaleX: 1, scaleY: 1, angle: 0, alpha: 1, skipBatch: true });
    cone.blendMode = blendMode; cone.tint = tint; cone.angle = this.torchAngle;
    cone.scaleX = Phaser.Math.Clamp((reach + 24) / LIGHT_TEX_SIZE, 0.35, 1.1) * RES;
    cone.scaleY = 1.2 * RES;
    rt.stamp(LIFT_CONE_TEX, null, (px - ox) * RES, (py - oy) * RES, cone);
  }

  stampTorchPool(stamp, player, k) {
    stamp(player.x, player.y + 6, 40, 0xffe6c0, 0.55 * k, true);
  }

  stampTorchBeam(rt, stamp, ox, oy, here, player, k) {
    // player-torch.js draws the phone the beam comes from while this is on (not in playerLantern rooms)
    this.playerTorchOn = true;
    this.playerTorchK = k;
    this.playerTorchLantern = !!here.lantern;
    const { px, py, reach } = this.torchBeamGeometry(here, player);
    this.stampTorchPool(stamp, player, k);
    const coneOpts = this.coneOpts || (this.coneOpts = { blendMode: Phaser.BlendModes.ADD, originX: 0, originY: 0.5, tint: 0xfff0d8, scaleX: 1.1, scaleY: 1.1, angle: 0, alpha: 1, skipBatch: true });
    coneOpts.angle = this.torchAngle;
    coneOpts.scaleX = Phaser.Math.Clamp((reach + 24) / LIGHT_TEX_SIZE, 0.35, 1.1) * RES;
    coneOpts.scaleY = 1.1 * RES;
    coneOpts.alpha = Math.min(1, 0.95 * k);
    rt.stamp(CONE_TEX, null, (px - ox) * RES, (py - oy) * RES, coneOpts);
    this.lintelCone(px, py, coneOpts);
  }

  /**
   * NPCs with a torch (behavior.torch) standing in this room carry a beam the way they
   * face. Drawn with their room, so darker neighbours drawn later cover any leak, and
   * scaled by how dark the room is now, so it doesn't show in a lit office.
   */
  stampNpcTorches(rt, stamp, ox, oy, state, ambient, time) {
    const npcs = window.npcManager?.npcs;
    if (!npcs) return;
    const k = npcTorchStrength(ambient);
    if (k <= 0.01) return;
    const room = window.rooms[state.roomId];
    const gv = window.gameState?.globalVariables || {};
    const angles = this.npcTorchAngles || (this.npcTorchAngles = new Map());
    if (window.roomDormancy?.isDormant?.(state.roomId)) return;   // no beams in a previewed room
    let areas = null;
    for (const npc of npcs.values()) {
      const torch = npc.behavior?.torch;
      if (!torch) continue;
      if (window.roomDormancy?.isNpcDormant?.(npc.id)) continue;
      const sp = npc._sprite;
      if (!sp?.active || !sp.visible) continue;
      if (typeof torch === 'object' && torch.condition) {
        let holds = false;
        try { holds = evaluateGlobalCondition(torch.condition, gv); } catch (err) { holds = false; }
        if (!holds) continue;
      }
      const fx = sp.body?.center?.x ?? sp.x, fy = sp.body?.center?.y ?? sp.y;
      // By owner, not by light: a guard's torch must not blink out when he crosses a shared doorway into the room next door.
      areas = areas || this.awakeAreas(state.roomId, { byOwner: true });
      if (!areas.some(a => fx >= a.x && fx <= a.x + a.w && fy >= a.y && fy <= a.y + a.h)) continue;
      const beh = window.npcBehaviorManager?.getBehavior?.(npc.id);
      if (window.npcHostileSystem?.isNPCKO?.(npc.id)) continue;  // a guard on the floor drops his torch
      const target = FACING_ANGLES[beh?.direction] ?? 90;
      // A beam not drawn for a while (lit room, another room) starts at the facing again
      const now = Date.now();
      const last = npc._torchAim;
      const fresh = last && now - (last.at ?? 0) <= TORCH_AIM_FRESH_MS;
      const angle = stepTorchAim(fresh ? angles.get(npc.id) ?? last.angle : NaN, target);
      angles.set(npc.id, angle);
      // npc-los.js reads this, so sight from the torch starts where the beam does
      npc._torchAim = { angle, at: now };
      // The beam leaves the right hand (npc-los.js torchHandOffset); the angle is
      // smoothed, and the hand follows it round the body, so turns don't jump.
      const hand = npcTorchOrigin(npc, now) || { x: sp.x, y: fy - 4 };
      const color = parseColor(typeof torch === 'object' ? torch.color : null, 0xfff0d8);
      const tune = npcTorchTuning(torch);
      this.stampBeam(rt, stamp, ox, oy, room, hand.x, hand.y, angle, k * 0.85 * tune.strength, color, sp.x, fy - 4, tune.length);
    }
  }

  /**
   * True when the NPC's torch is on now: behavior.torch set and its condition (if
   * any) holding. npc-los.js asks this for conditional torches.
   */
  npcTorchHeld(npc) {
    const torch = npc?.behavior?.torch;
    if (!torch) return false;
    if (typeof torch !== 'object' || !torch.condition) return true;
    try { return !!evaluateGlobalCondition(torch.condition, window.gameState?.globalVariables || {}); } catch (err) { return false; }
  }

  /**
   * Let atmosphere effects add light to this room's map (registry.stampRoomLight). Returns at once, drawing
   * nothing, when no effect with a light hook is live in the room, so the map is unchanged without one.
   */
  stampAtmosphereLight(state, drawTarget, ox, oy) {
    const atmo = window.atmosphere;
    if (!atmo?.stampRoomLight || !atmo.hasRoomLight?.(state.roomId)) return;
    const api = this.atmoLightApi || (this.atmoLightApi = atmosphereLightApi());
    api.roomId = state.roomId; api.state = state; api.target = drawTarget; api.ox = ox; api.oy = oy;
    atmo.stampRoomLight(state.roomId, api);
    api.target = null;
  }

  /**
   * NPCs with a glowing spriteStyle (npc-sprite-style.js, e.g. ATHENA's hologram) light
   * the map round them in their glow colour. The ADD lifts the MULTIPLY map over the
   * figure, so a hologram isn't darkened in a dim room, and casts a soft pool on the
   * floor. Drawn with their room, like torches, so darker neighbours cover any leak.
   */
  stampNpcGlows(stamp, state) {
    const npcs = window.npcManager?.npcs;
    if (!npcs) return;
    let areas = null;
    for (const npc of npcs.values()) {
      const sp = npc._sprite;
      if (!sp?._spriteStyle) continue;
      if (window.roomDormancy?.isFiltered?.(sp)) continue;   // hidden with its sleeping room, though `visible` is true
      const l = spriteStyleLight(sp, { knockedOut: !!window.npcHostileSystem?.isNPCKO?.(npc.id) });
      if (!l) continue;
      areas = areas || this.awakeAreas(state.roomId);
      if (!areas.some(a => l.x >= a.x && l.x <= a.x + a.w && l.y >= a.y && l.y <= a.y + a.h)) continue;
      stamp(l.x, l.y, l.radius, l.color, l.intensity, true);
      // A tighter, brighter core over the figure itself, so in a dark room she reads
      // clearly while the wider pool stays soft on the floor.
      stamp(l.x, l.y - 12, l.radius * 0.6, l.color, Math.min(1, l.intensity * 1.6), true);
    }
  }

  /**
   * A torch: a beam from (px, py) along `angle`, cut short at the wall it points at, and a
   * faint pool at (poolX, poolY), default the beam's start (NPCs: the pool is at their feet).
   */
  stampBeam(rt, stamp, ox, oy, room, px, py, angle, k, color, poolX = px, poolY = py, length = 1) {
    const rad = Phaser.Math.DegToRad(angle);
    const dx = Math.cos(rad), dy = Math.sin(rad);
    let reach = Infinity;
    if (dx > 0.01) reach = Math.min(reach, (room.position.x + room.map.widthInPixels - px) / dx);
    if (dx < -0.01) reach = Math.min(reach, (room.position.x - px) / dx);
    if (dy > 0.01) reach = Math.min(reach, (room.position.y + room.map.heightInPixels - py) / dy);
    if (dy < -0.01) reach = Math.min(reach, (room.position.y + TILE_SIZE - py) / dy);
    stamp(poolX, poolY + 2, 30, color, 0.4 * Math.min(k, 1), true);
    const opts = this.beamOpts || (this.beamOpts = { blendMode: Phaser.BlendModes.ADD, originX: 0, originY: 0.5, tint: 0xfff0d8, scaleX: 1.1, scaleY: 1.1, angle: 0, alpha: 1, skipBatch: true });
    opts.tint = color;
    opts.angle = angle;
    // length 1 is the standard beam; a longer torch lengthens the beam and keeps the cap at the wall
    opts.scaleX = Phaser.Math.Clamp((reach + 24) / LIGHT_TEX_SIZE, 0.35, 1.1 * length) * RES;
    opts.scaleY = 1.1 * RES;
    // Up to full alpha in one stamp (the standard beam); a strength past that adds more stamps
    let left = 0.95 * k;
    for (let pass = 0; pass < 3 && left > 0.01; pass++) {
      opts.alpha = Math.min(1, left);
      rt.stamp(CONE_TEX, null, (px - ox) * RES, (py - oy) * RES, opts);
      this.lintelCone(px, py, opts);
      left -= 1;
    }
  }

  /**
   * The visible room this one shares an open north/south join with (systems/outdoor-rooms.js), or null.
   * Asks window.outdoorRooms.openJoinPair about this room's south side, then its north side, and returns the
   * first answer that is in `visible`. Without window.outdoorRooms or window.gameScenario it returns null;
   * in a scenario with no openSides every openJoinPair call answers null, so it finds no mate.
   */
  openJoinMate(roomId, visible) {
    const oj = window.outdoorRooms?.openJoinPair;
    const sc = window.gameScenario?.rooms;
    if (!oj || !sc) return null;
    // Most scenarios have no openSides: answer null without a per-frame openJoinPair call (cached per rooms object).
    const seen = LightingSystem.openSidesSeen || (LightingSystem.openSidesSeen = new WeakMap());
    if (!seen.has(sc)) seen.set(sc, Object.values(sc).some(r => Array.isArray(r?.outdoor?.openSides) && r.outdoor.openSides.length));
    if (!seen.get(sc)) return null;
    for (const side of ['south', 'north']) {
      const to = oj(sc, roomId, side);
      if (to) { const st = visible.find(v => v.roomId === to); if (st) return st; }
    }
    return null;
  }

  /**
   * The part of the world a room's ambient fill covers. A room's map overlaps the
   * room to its south by two tiles: that strip is the south room's back wall, so
   * it takes the south room's light, and the north room's fill leaves it out.
   *
   * A sheet 11, 16 or 21 tiles wide (the west room, W) shares its last wall column with the room to its
   * east (E). The light follows the art that shows: W's frame is painted over the column wherever W's
   * rect covers it (E's tiles there are hidden by seamHideRows), so W's fill keeps the column and E's
   * fill gives up the part W covers. Rows only E covers stay E's. A south room's back wall still
   * takes its two rows, as above. ownsPoint (utils/room-stacking.js) keeps its own rule, E owns the
   * column, and that is what `byOwner` returns: the pieces as ownership has them, for logic (an NPC
   * in a doorway counts for E, not W). Light placement uses the default.
   * Cached until a room is added.
   */
  fillAreas(roomId, { byOwner = false } = {}) {
    const all = window.rooms || {};
    const count = Object.keys(all).length;
    if (this.fillCacheCount !== count) {
      this.fillCache = new Map();
      this.ownerFillCache = new Map();
      this.fillCacheCount = count;
    }
    const cache = byOwner ? this.ownerFillCache : this.fillCache;
    if (cache.has(roomId)) return cache.get(roomId);
    const pieces = LightingSystem.prototype.cutFill.call(this, roomId, all, byOwner);
    cache.set(roomId, pieces);
    return pieces;
  }

  /** fillAreas as if sleeping rooms were not there: where an NPC's own light may be drawn. */
  awakeAreas(roomId, { byOwner = false } = {}) {
    const awake = awakeRooms(roomId);
    return awake ? this.cutFill(roomId, awake, byOwner) : this.fillAreas(roomId, { byOwner });
  }

  /** fillAreas, uncached, reckoned among the rooms in `all` (which must hold roomId). */
  cutFill(roomId, all, byOwner = false) {
    const rectOf = (r) => ({ x: r.position.x, y: r.position.y, w: r.map.widthInPixels, h: r.map.heightInPixels });
    const stackedOf = (r) => ((r.map.width ?? Math.round(r.map.widthInPixels / TILE_SIZE)) % 5) === 1;
    const me = rectOf(all[roomId]);
    let pieces = [me];
    const stacked = stackedOf(all[roomId]);
    for (const [otherId, other] of Object.entries(all)) {
      if (otherId === roomId || !other?.map) continue;
      const o = rectOf(other);
      const overlapsY = Math.min(me.y + me.h, o.y + o.h) - Math.max(me.y, o.y) > 0;
      if (byOwner) {
        // Ownership: E takes the column off W's fill, except where E is strictly north (the south room, W, keeps it).
        if (stacked && o.x === me.x + me.w - TILE_SIZE && o.y >= me.y && overlapsY) {
          pieces = pieces.flatMap(p => subtractRect(p, o));
          continue;
        }
      } else if (overlapsY) {
        // Light: W keeps its east column wherever its rect covers it, whether E is level, shorter, taller, north or south.
        if (stacked && o.x === me.x + me.w - TILE_SIZE) continue;
        // E gives up the part of the column W covers. Rows only E covers stay in E's fill (subtractRect clips to W's rect).
        if (stackedOf(other) && me.x === o.x + o.w - TILE_SIZE) {
          pieces = pieces.flatMap(p => subtractRect(p, o));
          continue;
        }
      }
      if (o.y <= me.y) continue; // only rooms further south claim the overlap
      pieces = pieces.flatMap(p => subtractRect(p, o));
    }
    return pieces;
  }

  /**
   * Shared doorways to light this redraw: each E/W door in a column two stacked rooms share, once (found by
   * its doorway key, since a shut doorway sits in both rooms' doorSprites and an opened one keeps only the
   * opener's), with the cells it covers and the visible room whose ambient lights it. Only rooms in
   * `visible` count. The brighter of the two (luma of the ambient now) lights the door so it is never a dark
   * slot in a lit room's wall; a tie goes to W, whose frame shows. A plain door is its 32x32 cell. A sloped one is
   * the shape of its opening while W is visible (doorPieces): the rest of its 32x64 frame is W's wall and floor, and
   * keeps W's own fill, so no box shows round the door when E is brighter. With W not visible it is the whole frame.
   * The pieces come out of both rooms' fills (drawnAreas) and are filled once, before any light is drawn.
   * Returns [{ pieces, foot, shaped, rooms, by, color, done, westId, open }]: `by` is the room whose ambient (`color`)
   * it takes; `shaped`: the pieces are an opening's shape inside `foot`.
   */
  sharedDoorCells(visible, ambientOf) {
    const out = [];
    const seen = new Set();
    const live = new Map(visible.map(st => [st.roomId, st]));
    for (const r of Object.values(window.rooms || {})) {
      for (const d of r?.doorSprites || []) {
        const p = d?.doorProperties;
        if (!p?.shared || (p.direction !== 'west' && p.direction !== 'east')) continue;
        const key = doorwayKey(p);
        if (seen.has(key)) continue;
        const westId = p.direction === 'west' ? p.connectedRoom : p.roomId;
        const eastId = p.direction === 'west' ? p.roomId : p.connectedRoom;
        const ids = [westId, eastId].filter(id => live.has(id));
        if (!ids.length) continue;
        seen.add(key);
        const foot = p.sloped
          ? { x: p.worldX - TILE_SIZE / 2, y: p.worldY - TILE_SIZE * 1.5, w: TILE_SIZE, h: TILE_SIZE * 2 }
          : { x: p.worldX - TILE_SIZE / 2, y: p.worldY - TILE_SIZE / 2, w: TILE_SIZE, h: TILE_SIZE };
        // First, as it replaces fillCache when a room is added, which the strip and shape caches below go by.
        for (const id of ids) if (window.rooms[id]?.map) this.fillAreas(id);
        let best = ids[0], bestLuma = luma(ambientOf(live.get(best)));
        for (const id of ids.slice(1)) {
          const l = luma(ambientOf(live.get(id)));
          if (l > bestLuma) { best = id; bestLuma = l; }
        }
        // The opening: a flat door's whole cell; a sloped door's square block, rows y-36..y-5 (SD2_SQUARE_BLOCK
        // rows 12-43 of the leaf frame whose top is y-48, door-styles.js), on its leaf side only: the strip's columns
        // run on through it (the lintel and frame top), so they are capped like the strip above and below.
        // The rest of the frame is the west room's wall.
        // Without its strip shown (far room not loaded, seam given back) the door's own frame shows there: all gap.
        // Open, a figure can stand under those columns, and the light map lies over figures: the opening is all gap
        // then too, and the lintel image, which is under figures, carries the cap as a tint (tintLintels).
        const open = !!(p.open || d.open);
        const strip = p.sloped && this.stripShownAt(p.worldX, p.worldY);
        const lintel = strip && open ? this.lintelAt(p.worldX, p.worldY) : null;
        const gap = p.sloped ? { x: foot.x, y: p.worldY - SLOPED_GAP_ABOVE, w: strip && !lintel ? SLOPED_GAP_COLS : TILE_SIZE, h: SLOPED_GAP_ROWS } : foot;
        const shaped = !!p.sloped && live.has(westId);
        const cell = { pieces: null, foot, shaped, rooms: ids, by: best, color: ambientOf(live.get(best)), done: false, westId, open, gap };
        if (lintel) {
          cell.lintel = lintel;
          cell.lx = foot.x + SLOPED_GAP_COLS; cell.ly = p.worldY - LINTEL_ABOVE;
          cell.light = new Array(LINTEL_POINTS * 3).fill(0);   // r, g, b at each point
          // The lintel starts 4 rows above the opening, under the strip. Where the strip starts lower (a room lies
          // north of the pair) those rows show, so their cap goes too, or they would be darkened twice.
          const g = this.doorStrips.get(pointKey(p.worldX, p.worldY));
          if (g.y - g.displayHeight * (g.originY ?? 0.5) > cell.ly) cell.gapTop = { x: cell.lx, y: cell.ly, w: TILE_SIZE - SLOPED_GAP_COLS, h: LINTEL_ABOVE - SLOPED_GAP_ABOVE };
        }
        cell.pieces = this.doorPieces(pointKey(p.worldX, p.worldY), cell, westId, eastId);
        if (cell.pieces.length) out.push(cell);
      }
    }
    return out;
  }

  /**
   * The rects a shared doorway's own light covers, clipped to the two rooms' fills: the whole frame, or for a shaped
   * cell the angled leaf in LEAF_STEP columns plus, where the opening (gap, gapTop) runs under the strip's columns,
   * those too. The shape does not depend on which room is brighter, so a flickering light never re-cuts the walls.
   * Kept per doorway until a room is added or its variant (W visible, strip, lintel) changes.
   */
  doorPieces(key, cell, westId, eastId) {
    const { foot, gap, gapTop, shaped } = cell;
    const hasW = !!window.rooms?.[westId]?.map, hasE = !!window.rooms?.[eastId]?.map;
    if (!this.doorShapes || this.doorShapesOf !== this.fillCache) {
      this.doorShapes = new Map();
      this.doorShapesOf = this.fillCache;
    }
    const variant = (shaped ? 1 : 0) + (gap.w > SLOPED_GAP_COLS ? 2 : 0) + (gapTop ? 4 : 0) + (hasW ? 8 : 0) + (hasE ? 16 : 0) + foot.h * 32;
    const hit = this.doorShapes.get(key);
    if (hit && hit.variant === variant) return hit.pieces;
    let shape = [foot];
    if (shaped) {
      shape = [];
      for (let x = 0; x < SLOPED_GAP_COLS; x += LEAF_STEP) shape.push({ x: foot.x + x, y: foot.y + LEAF_FOOT_ROW - x, w: LEAF_STEP, h: LEAF_STEP_ROWS });
      if (gap.w > SLOPED_GAP_COLS) {
        const y = gapTop ? gapTop.y : gap.y;
        shape.push({ x: foot.x + SLOPED_GAP_COLS, y, w: gap.w - SLOPED_GAP_COLS, h: gap.y + gap.h - y });
      }
    }
    const pieces = [];
    for (const id of [hasW && westId, hasE && eastId]) {
      if (!id) continue;
      for (const a of this.fillAreas(id)) for (const q of shape) { const c = intersectRect(a, q); if (c) pieces.push(c); }
    }
    this.doorShapes.set(key, { variant, pieces });
    return pieces;
  }

  /**
   * Whether the sloped doorway at (x, y) has its wall-top strip on screen (doors.js ensureWallTopStrip places the
   * sd2top_ image at the door point). The strips are found again when a room is added, as in wallSurfaces, and while
   * this one is missing or destroyed (a strip built late, by a repaint), at most every OBJ_SIG_MS.
   */
  stripShownAt(x, y) {
    const k = pointKey(x, y), now = this.nowMs;
    const late = !this.doorStrips?.get(k)?.active && now != null && !(now - this.doorStripsAt < OBJ_SIG_MS && now >= this.doorStripsAt);
    if (!this.doorStrips || this.doorStripsOf !== this.fillCache || late) {
      this.doorStrips = new Map();
      this.doorLintels = new Map();
      for (const g of this.scene?.sys?.displayList?.list || []) {
        if (isWallTopStrip(g)) this.doorStrips.set(pointKey(g.x, g.y), g);
        else if (isDoorLintel(g)) this.doorLintels.set(pointKey(g.x, g.y), g);
      }
      this.doorStripsOf = this.fillCache;
      this.doorStripsAt = now;
    }
    const g = this.doorStrips.get(k);
    return !!g && stripShown(g);
  }

  /** The shown lintel image of the sloped doorway at (x, y), or null. Call after stripShownAt, which finds both. */
  lintelAt(x, y) {
    const g = this.doorLintels?.get(pointKey(x, y));
    return g && stripShown(g) && g.setTint ? g : null;
  }

  /**
   * Keeps count of the light that a radial stamp puts on the open doorways' lintels, at each lintel's sample points,
   * as the light map gets it: added and clipped, or (mul) multiplied. Dithered pools count as their smooth shape.
   */
  lintelPool(x, y, radius, color, alpha, mul) {
    for (const c of this.litLintels) {
      const nx = Math.max(c.lx - x, 0, x - c.lx - 12), ny = Math.max(c.ly - y, 0, y - c.ly - LINTEL_ROWS);
      if (nx * nx + ny * ny >= radius * radius) continue;
      for (let i = 0; i < LINTEL_POINTS; i++) {
        const a = alpha * poolFalloff(Math.hypot(c.lx + (i & 1) * 12 - x, c.ly + (i >> 1) * (LINTEL_ROWS / 4) - y) / radius);
        if (a > 0) this.lintelLight(c, i, color, a, mul);
      }
    }
  }

  /** The same for a torch beam: a CONE_TEX stamp from (x, y) with these stamp options. */
  lintelCone(x, y, o) {
    if (!this.litLintels?.length) return;
    const rad = o.angle * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    for (const c of this.litLintels) {
      for (let i = 0; i < LINTEL_POINTS; i++) {
        const dx = c.lx + (i & 1) * 12 - x, dy = c.ly + (i >> 1) * (LINTEL_ROWS / 4) - y;
        const a = o.alpha * coneFalloff((dx * cos + dy * sin) * RES / o.scaleX, (dy * cos - dx * sin) * RES / o.scaleY);
        if (a > 0) this.lintelLight(c, i, o.tint, a, false);
      }
    }
  }

  lintelLight(c, i, color, a, mul) {
    for (let k = 0; k < 3; k++) {
      const v = (color >> (16 - 8 * k)) & 255, at = i * 3 + k;
      c.light[at] = mul ? c.light[at] * (1 - a + a * v / 255) : Math.min(255, c.light[at] + v * a);
    }
  }

  /**
   * Tints each open doorway's lintel by the strip's cap colour over the light on it, so under the light map it shows
   * as the strip does. The colour is the cap just below the opening (else just above); with none there, no tint.
   */
  tintLintels(visible, capTint) {
    const was = this.tintedLintels || (this.tintedLintels = new Set());
    const now = new Set();
    for (const c of this.litLintels) {
      const x = c.lx + 6;
      let cap = null;
      for (const y of [c.gap.y + c.gap.h, c.gap.y - 5]) {
        for (const state of visible) {
          const q = cap === null && state.wallSurf?.cap.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
          if (q) cap = capTint(state, q);
        }
      }
      if (cap === null) continue;
      const l = lintelTint(c.light, 0, cap), r = lintelTint(c.light, 1, cap);
      c.lintel.setTint(l[0], r[0], l[1], r[1]);
      now.add(c.lintel);
    }
    for (const g of was) if (!now.has(g) && g.active) g.clearTint();
    this.tintedLintels = now;
  }

  /**
   * What a visible room's fill pass draws: fillAreas, minus the shared-doorway pieces filled by sharedDoorCells,
   * plus, for an east room whose west neighbour is not drawn (dormant, previewed), the cells that neighbour's
   * fill would have covered inside the shared column. Without those the column would stay unlit, white. Never
   * the neighbour's other cells, so a visible south room's back wall in the column is left alone.
   * While a room sleeps, the awake rooms share out the map as if it were not there: a sleeping south room's back
   * wall is hidden, this room's own floor and wall show in those two rows, and nobody else would fill them. Every
   * cell an awake room covers is still filled once.
   */
  drawnAreas(roomId, liveIds, doorCells) {
    const all = window.rooms || {};
    let pieces = this.fillAreas(roomId);
    const me = all[roomId];
    let unlit = [];   // cells of a west neighbour that is awake but not drawn
    if (me?.map) {
      const mx = me.position.x, my = me.position.y;
      const col = { x: mx, y: my, w: TILE_SIZE, h: me.map.heightInPixels };
      for (const [wid, w] of Object.entries(all)) {
        if (wid === roomId || liveIds.has(wid) || !w?.map || ((w.map.width ?? Math.round(w.map.widthInPixels / TILE_SIZE)) % 5) !== 1) continue;
        if (w.position.x + w.map.widthInPixels - TILE_SIZE !== mx) continue;
        const extra = this.fillAreas(wid).map(a => intersectRect(a, col)).filter(Boolean);
        if (isSleeping(wid)) pieces = pieces.concat(extra);
        else unlit = unlit.concat(extra);
      }
      const awake = awakeRooms(roomId);
      if (awake) {
        // Kept cut where the pieces above were cut: wallSurfaces reads the west neighbour's cells by their piece.
        const share = this.cutFill(roomId, awake);
        const kept = pieces.flatMap(p => share.map(q => intersectRect(p, q)).filter(Boolean));
        let rest = share;
        for (const k of kept) rest = rest.flatMap(p => subtractRect(p, k));
        pieces = kept.concat(rest);
      }
    }
    pieces = pieces.concat(unlit);
    for (const c of doorCells) {
      if (!c.shaped) { for (const q of c.pieces) pieces = pieces.flatMap(p => subtractRect(p, q)); continue; }
      // Cut the frame out first, then the opening from that part only, so the steps don't slice the whole room.
      pieces = pieces.flatMap(p => {
        const inFrame = intersectRect(p, c.foot);
        if (!inFrame) return [p];
        let rest = [inFrame];
        for (const q of c.pieces) rest = rest.flatMap(t => subtractRectCols(t, q));
        return subtractRect(p, c.foot).concat(rest);
      });
    }
    return pieces;
  }

  /**
   * drawnAreas (`fill`) and the same cut into floor, face and cap pieces (together exactly `fill`). Each piece
   * is cut by the wall bands of the room whose art shows there: a stacked west neighbour's for the shared-column
   * cells it would have drawn, else this room's. Caps leave out north/south doorways (the arch keeps today's
   * light) and carry `nb`, the room on the far side of that wall top, or null. Cached per room until the rooms,
   * the door cells touching the room, the liveness of a stacked west neighbour or a touching room's sleep change.
   */
  wallSurfaces(roomId, liveIds, doorCells) {
    this.fillAreas(roomId);   // replaces fillCache when a room is added
    if (this.surfCacheOf !== this.fillCache) {
      this.surfCache = new Map();
      this.westCache = new Map();
      this.nearCache = new Map();
      this.stripCache = new Map();
      this.surfCacheOf = this.fillCache;
    }
    const all = window.rooms || {};
    const me = all[roomId];
    const rect = (r) => ({ x: r.position.x, y: r.position.y, w: r.map.widthInPixels, h: r.map.heightInPixels });
    let west = this.westCache.get(roomId);
    if (!west) {
      west = [];
      for (const [wid, w] of Object.entries(all)) {
        if (wid === roomId || !w?.map || ((w.map.width ?? Math.round(w.map.widthInPixels / TILE_SIZE)) % 5) !== 1) continue;
        if (w.position.x + w.map.widthInPixels - TILE_SIZE === me.position.x) west.push(wid);
      }
      this.westCache.set(roomId, west);
    }
    const mx = me.position.x, my = me.position.y, mw = me.map.widthInPixels, mh = me.map.heightInPixels;
    // Rooms whose rect touches this one (itself included): their objects may hang on this room's wall tops.
    let near = this.nearCache.get(roomId);
    if (!near) {
      near = [];
      for (const [nid, n] of Object.entries(all)) {
        if (!n?.map) continue;
        const nx = n.position.x, ny = n.position.y;
        if (nx > mx + mw || nx + n.map.widthInPixels < mx || ny > my + mh || ny + n.map.heightInPixels < my) continue;
        near.push(nid);
      }
      this.nearCache.set(roomId, near);
    }
    // Sloped doorways' wall-top strips over this room's rect (doors.js ensureWallTopStrip: an image, texture
    // sd2top_*, on the shared column at that wall's depth). Found once per room, as its neighbours are: a strip is
    // made in the same step as the room that brings it. It is shown or hidden as rooms load and seams are given
    // back, so its shown flag is part of the cache check.
    let strips = this.stripCache.get(roomId);
    if (!strips) {
      strips = [];
      for (const g of this.scene?.sys?.displayList?.list || []) {
        if (!isWallTopStrip(g) || !(g.displayWidth > 0) || !(g.displayHeight > 0)) continue;
        const gx = g.x - g.displayWidth * (g.originX ?? 0.5), gy = g.y - g.displayHeight * (g.originY ?? 0.5);
        if (gx >= mx + mw || gx + g.displayWidth <= mx || gy >= my + mh || gy + g.displayHeight <= my) continue;
        strips.push(g);
      }
      this.stripCache.set(roomId, strips);
    }
    let sig = 1 + (me.doorSprites?.length || 0);   // doors are made after the room joins window.rooms
    for (let i = 0; i < west.length; i++) sig = (sig * 3 + (liveIds.has(west[i]) ? 1 : 2)) % 2147483647;
    for (let i = 0; i < near.length; i++) sig = (sig * 3 + (isSleeping(near[i]) ? 1 : 2)) % 2147483647;
    for (let i = 0; i < strips.length; i++) sig = (sig * 3 + (stripShown(strips[i]) ? 1 : 2)) % 2147483647;
    // Objects are made after their room joins window.rooms too, and can be picked up, hidden or removed: count
    // the shown ones. Recounted at most every OBJ_SIG_MS per room (this.nowMs, set by update), since a change
    // is a few times a minute and the walk over every touching room's objects is the cost; with no clock
    // (tests calling wallSurfaces alone) it is recounted on every call.
    const os = (this.objSigs || (this.objSigs = new Map())).get(roomId);
    const now = this.nowMs;
    let osig;
    if (os && now != null && os.at != null && now - os.at < OBJ_SIG_MS && now >= os.at) osig = os.v;
    else {
      osig = 0;
      for (let i = 0; i < near.length; i++) {
        const objs = all[near[i]]?.objects;
        let n = 0;
        for (const k in objs) if (objs[k]?.active && objs[k].visible !== false) n++;
        osig = (osig * 37 + n) % 2147483647;
      }
      if (os) { os.at = now; os.v = osig; } else this.objSigs.set(roomId, { at: now, v: osig });
    }
    sig = (sig * 37 + osig) % 2147483647;
    for (const c of doorCells) {
      for (const q of c.pieces) {
        if (q.x >= mx + mw || q.x + q.w <= mx || q.y >= my + mh || q.y + q.h <= my) continue;
        sig = (sig * 31 + q.x * 7 + q.y * 13 + q.w * 3 + q.h + (c.gap?.w || 0) * 17 + (c.gapTop ? 19 : 0)) % 2147483647;
      }
    }
    const hit = this.surfCache.get(roomId);
    if (hit && hit.sig === sig) return hit;

    const openOf = (id) => {
      const sides = window.gameScenario?.rooms?.[id]?.outdoor?.openSides;
      const ext = this.roomExt?.get(id)?.open;
      if (ext?.size) return new Set([...(Array.isArray(sides) ? sides : []), ...ext]);
      return Array.isArray(sides) && sides.length ? new Set(sides) : null;
    };
    const fill = this.drawnAreas(roomId, liveIds, doorCells);
    const out = { sig, fill, floor: [], face: [], cap: [] };
    const split = (p, into) => {
      let gid = roomId;
      for (const wid of west) {
        const g = rect(all[wid]);
        if (p.x >= g.x && p.y >= g.y && p.x + p.w <= g.x + g.w && p.y + p.h <= g.y + g.h) { gid = wid; break; }
      }
      const from = into.cap.length;
      splitWallPieces([p], wallRegions(rect(all[gid]), openOf(gid)), into);
      for (let i = from; i < into.cap.length; i++) into.cap[i].room = gid;
    };
    for (const p of fill) split(p, out);
    // A shared door's pieces are filled once by sharedDoorCells, not by a room, but outside its opening (c.gap) they
    // are still wall top: the room that would have drawn it caps it there, so the column's shade runs up to the gap.
    let own = null;
    for (const c of doorCells) {
      if (!c.gap) continue;
      for (const q of c.pieces) {
        if (q.x >= mx + mw || q.x + q.w <= mx || q.y >= my + mh || q.y + q.h <= my) continue;
        own = own || this.drawnAreas(roomId, liveIds, []);
        for (const a of own) {
          const r = intersectRect(a, q);
          if (!r) continue;
          const tmp = { floor: [], face: [], cap: [] };
          for (const s of subtractRect(r, c.gap)) {
            if (c.gapTop) for (const t of subtractRect(s, c.gapTop)) split(t, tmp);
            else split(s, tmp);
          }
          for (const k of tmp.cap) out.cap.push(k);
        }
      }
    }
    // North/south doorways (32x64 on worldX, worldY) keep their light: no cap over the arch below its lintel.
    // The door sprite's top NS_DOOR_LINTEL_ROWS rows are wall top (every N/S door sheet, every frame), so they
    // are capped like the wall tops either side; the leaf and its lock light start below them.
    const arches = [];
    for (const r of Object.values(all)) {
      for (const d of r?.doorSprites || []) {
        const dp = d?.doorProperties;
        if (!dp || (dp.direction !== 'north' && dp.direction !== 'south') || !Number.isFinite(dp.worldX)) continue;
        arches.push({ x: dp.worldX - TILE_SIZE / 2, y: dp.worldY - TILE_SIZE + NS_DOOR_LINTEL_ROWS, w: TILE_SIZE, h: TILE_SIZE * 2 - NS_DOOR_LINTEL_ROWS });
      }
    }
    let caps = out.cap;
    for (const a of arches) {
      caps = caps.flatMap(c => subtractRect(c, a).map(q => Object.assign(q, { side: c.side, corner: c.corner, room: c.room })));
    }
    // An object hung on a wall top (a robe on a pillar between two rooms) keeps the light under it, as before
    // caps: no cap under its opaque pixels (row bands of its silhouette, so no bright box round it). Only where
    // it is drawn over the wall that paints that cap (its depth above the cap room's wall layers): an object of
    // the room to the north standing in the rows this room's back wall covers is hidden, so it cuts no hole.
    // With either depth unknown the hole is cut.
    const wallDepths = new Map();
    const wallDepthOf = (id) => {
      if (wallDepths.has(id)) return wallDepths.get(id);
      let d = null;
      for (const l of all[id]?.wallsLayers || []) if (Number.isFinite(l?.depth) && (d == null || l.depth > d)) d = l.depth;
      wallDepths.set(id, d);
      return d;
    };
    const drawnOver = (o, c) => {
      const d = c.room != null ? wallDepthOf(c.room) : null;
      return d == null || !Number.isFinite(o.depth) || o.depth > d;
    };
    // A shown wall-top strip hides an object drawn under it (the lodge foyer coat rack under the strip on the
    // foyer/office column): no hole where the strip is opaque. Its pixels are read afresh on each rebuild, as its
    // canvas is repainted under the same key.
    const stripRects = [];
    for (const g of strips) {
      const b = stripShown(g) && Number.isFinite(g.depth) ? objectRect(g) : null;
      if (!b) continue;
      if (g.frame?.texture?.key != null) opaqueCache.delete(`${g.frame.texture.key}|${g.frame.name}`);
      stripRects.push({ depth: g.depth, rects: objectHoles(g, b) });
    }
    const holesOf = (o, b) => {
      let hs = objectHoles(o, b);
      if (!Number.isFinite(o.depth)) return hs;
      for (const s of stripRects) {
        if (s.depth <= o.depth) continue;
        for (const r of s.rects) hs = hs.flatMap(h => subtractRect(h, r));
      }
      return hs;
    };
    for (const id of near) {
      const objs = all[id].objects;
      for (const k in objs) {
        const o = objs[k];
        if (window.roomDormancy?.isFiltered?.(o)) continue;   // hidden with its sleeping room, though `visible` is true
        const b = objectRect(o);
        if (!b) continue;
        let on = false;
        for (let i = 0; i < caps.length && !on; i++) {
          const c = caps[i];
          on = b.x < c.x + c.w && b.x + b.w > c.x && b.y < c.y + c.h && b.y + b.h > c.y && drawnOver(o, c);
        }
        if (!on) continue;
        for (const h of holesOf(o, b)) caps = caps.flatMap(c => (drawnOver(o, c) ? subtractRect(c, h).map(q => Object.assign(q, { side: c.side, corner: c.corner, room: c.room })) : [c]));
      }
    }
    // The room across each cap: one whose rect holds the cap's centre, else the one just past its outer edge.
    const holder = (x, y, not, not2 = null) => {
      for (const [id, r] of Object.entries(all)) {
        if (id === not || id === not2 || !r?.map) continue;
        const g = rect(r);
        if (x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h) return id;
      }
      return null;
    };
    // As holder, but where two rooms hold the point (a north room overlaps the room below by its back wall) the
    // lower one wins: a room owns its back-wall rows. Of two at the same height (two rooms side by side sharing a
    // seam column) the west one wins, as it paints that column. So the answer does not depend on room load order.
    const owner = (x, y, not, not2 = null) => {
      let best = null, bestY = -Infinity, bestX = Infinity;
      for (const [id, r] of Object.entries(all)) {
        if (id === not || id === not2 || !r?.map) continue;
        const g = rect(r);
        if (!(x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h)) continue;
        if (g.y > bestY || (g.y === bestY && g.x < bestX)) { best = id; bestY = g.y; bestX = g.x; }
      }
      return best;
    };
    for (const c of caps) {
      const g = rect(all[c.room]);
      const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      if (c.corner) {
        // A corner's centre can lie in two rooms (one stacked beside, one over the back wall), so each
        // neighbour is asked at its own point, whatever order the rooms loaded in: nb just above the room,
        // nb2 just past the side, skipping nb (a wide north room can reach past the side too); of two rooms
        // there (a room beside and its own north room), the one that owns those rows. Both use owner().
        // A bottom corner asks just below the room instead of just above.
        c.nb = owner(cx, c.side === 'south' ? g.y + g.h : g.y - 1, c.room);
        c.nb2 = owner(c.corner === 'west' ? g.x - 1 : g.x + g.w + 1, cy, c.room, c.nb);
        continue;
      }
      c.nb = holder(cx, cy, c.room);
      if (!c.nb) {
        if (c.side === 'north') c.nb = holder(cx, g.y - 1, c.room);
        else if (c.side === 'south') c.nb = owner(cx, g.y + g.h, c.room);
        else if (c.side === 'west') c.nb = holder(g.x - 1, cy, c.room);
        else c.nb = holder(g.x + g.w + 1, cy, c.room);
      }
      c.nb2 = null;
    }
    out.cap = caps;
    this.surfCache.set(roomId, out);
    return out;
  }

  /** The frame of wash texture `key` holding columns c0..c1 and rows r0..r1, added on first use. */
  washFrame(key, c0, c1, r0 = 0, r1 = WASH_SIZE) {
    // Names cached per key and span: a string is built (and the frame added) once, not per redraw.
    const all = this.washNames || (this.washNames = {});
    const names = all[key] || (all[key] = new Map());
    const n = WASH_SIZE + 1, m = WASH_COLS + 1, i = ((r0 * n + r1) * m + c0) * m + c1;
    let name = names.get(i);
    if (name === undefined) {
      name = r0 === 0 && r1 === WASH_SIZE ? `c${c0}_${c1}` : `c${c0}_${c1}_r${r0}_${r1}`;
      names.set(i, name);
      const tex = this.scene?.textures?.get?.(key);
      if (tex?.has && !tex.has(name)) tex.add(name, 0, c0, r0, c1 - c0, r1 - r0);
    }
    return name;
  }

  /**
   * A shut shared door whose west room W (the column's painter) is visible and darker than the door's fill: one
   * MULTIPLY over each cell piece takes it part way to W's ambient (DOOR_SHADE_KEEP), so it is not a bright slot
   * in W's dark wall and the leaf can still be found from the lit side. The fill itself stays the brighter ambient, once, before any light (sharedDoorCells). Open doors are left alone.
   */
  drawDoorShades(doorCells, rt, ox, oy) {
    const o = this.shadeOpts || (this.shadeOpts = { blendMode: Phaser.BlendModes.MULTIPLY, originX: 0, originY: 0, tint: 0xffffff, alpha: 1, scaleX: 1, scaleY: 1, skipBatch: true });
    for (const c of doorCells) {
      if (c.open || c.by === c.westId || !c.rooms.includes(c.westId)) continue;
      const w = this.rooms.get(c.westId);
      if (w?.drawAmbient == null || luma(w.drawAmbient) >= luma(c.color)) continue;
      o.tint = shadeTint(c.color, lerpColor(w.drawAmbient, c.color, DOOR_SHADE_KEEP));
      for (const r of c.pieces) {
        o.scaleX = (r.w * RES) / BLOCK_SIZE;
        o.scaleY = (r.h * RES) / BLOCK_SIZE;
        rt.stamp(SHADE_TEX, null, Math.round(r.x - ox) * RES, Math.round(r.y - oy) * RES, o);
      }
    }
  }

  /**
   * Light from a brighter room falls through an open door into a darker one.
   * Opening a door removes the matching sprite in the room beyond, so only the room
   * it was opened from keeps the open door: when that is the darker room, the
   * brighter one's light is drawn back through it here.
   */
  stampDoorSpill(state, stamp, rt, ox, oy) {
    const room = window.rooms?.[state.roomId];
    const myLevel = state.drawLevel ?? state.level;
    const stripOpts = this.stripOpts || (this.stripOpts = { blendMode: Phaser.BlendModes.ADD, skipBatch: true });
    for (const door of room?.doorSprites || []) {
      const props = door.doorProperties;
      if (!props) continue;
      const other = this.rooms.get(props.connectedRoom);
      const otherLevel = other ? (other.drawLevel ?? other.level) : 0;
      // Closed door into a brighter room: a thin strip of light leaks through the gap along
      // the edge of the doorway that faces this (darker) room. Drawn only from the darker
      // room's side (where it's seen). The brighter room's intended light is read from the
      // scenario when it isn't loaded yet, so an always-lit room glows at the door before
      // the player reaches it.
      if (!props.open) {
        const src = this.connectedRoomLight(props.connectedRoom);
        const leak = (src?.level ?? 0) - myLevel;
        if (!src || leak <= 0.08) continue;
        const long = TILE_SIZE * 0.5, thin = 5;
        let sx, sy, halfW, halfH;
        if (props.isSideDoor) {
          // E/W door: it sits in a side wall, so the gap faces into the room, away from
          // that wall. A vertical strip on the door's inner (room-facing) edge.
          const away = props.direction === 'east' ? -1 : 1; // toward this room, off the wall
          sx = door.x + away * (TILE_SIZE / 2 - 2);
          sy = door.y;
          halfW = thin; halfH = long;
        } else {
          // N/S door: two tiles tall; the gap is along the bottom of the doorway.
          sx = door.x;
          sy = door.y + TILE_SIZE - 2;
          halfW = long; halfH = thin;
        }
        stripOpts.tint = src.panelColor;
        stripOpts.alpha = Math.min(1, 0.5 * leak);
        stripOpts.scaleX = (halfW * RES) / (LIGHT_TEX_SIZE / 2);
        stripOpts.scaleY = (halfH * RES) / (LIGHT_TEX_SIZE / 2);
        rt.stamp(LIGHT_TEX, null, (sx - ox) * RES, (sy - oy) * RES, stripOpts);
        continue;
      }
      const push = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[props.direction] || [0, 0];
      const d = TILE_SIZE * 1.2;
      let diff = myLevel - otherLevel;
      let source = state;
      if (diff < -0.05 && other && !this.hasOpenDoorTo(props.connectedRoom, state.roomId)) {
        diff = -diff;
        source = other;
        push[0] = -push[0];
        push[1] = -push[1];
      }
      if (diff <= 0.05) continue;
      stamp(door.x + push[0] * d, door.y + push[1] * d, TILE_SIZE * 2.2, source.panelColor, 0.55 * diff);
      // A N/S doorway is two tiles tall through the back wall: light its frame and the
      // wall either side up to the door's top, which the floor pool barely reaches.
      if (push[0] === 0) stamp(door.x, door.y + 8, TILE_SIZE * 1.4, source.panelColor, 0.45 * diff);
    }
  }

  /**
   * A room's intended lit level (0..1) and panel colour, for light leaking from it.
   * Uses the live lighting state when the room is loaded; otherwise falls back to the
   * scenario's lighting config, so a closed door into an always-lit (or NPC-occupied)
   * room still glows underneath before the room itself has been loaded.
   */
  connectedRoomLight(roomId) {
    const other = this.rooms.get(roomId);
    if (other) return { level: other.level, panelColor: other.panelColor };
    // Room not loaded yet: derive its intended light from the lazy-load metadata (the room's
    // lighting block and a `hasPresentNpc` flag the server sends, since NPCs are stripped). A
    // motion room with nobody in it is dark, so no light leaks under a door into it.
    const data = window.gameScenario?.rooms?.[roomId];
    if (!data) return null;
    const { cfg } = resolveRoomLighting(data.lighting || {}, window.gameState?.globalVariables || {});
    const mode = cfg.mode || this.defaultMode;
    const on = mode === 'on' || (mode === 'motion' && data.hasPresentNpc && cfg.startOn !== false);
    const litAmbient = parseColor(cfg.ambient, parseColor(this.config.ambient, DEFAULT_LIT_AMBIENT));
    return { level: on ? 1 : 0, panelColor: panelColorFor(litAmbient) };
  }

  /** Whether a room still holds its own open door into another (it then spills through it itself). */
  hasOpenDoorTo(roomId, toRoomId) {
    return (window.rooms?.[roomId]?.doorSprites || [])
      .some(d => d.doorProperties?.open && d.doorProperties.connectedRoom === toRoomId);
  }

  /**
   * One transient glow on a workstation's indicator point (slice 16): 'lock' or 'unlock'. A new
   * flash on the same object replaces the old. Returns false for an unknown kind.
   */
  flash(objectId, kind, ms = FLASH_MS, at = null) {
    if (!objectId || !FLASH_KINDS[kind]) return false;
    const prev = this.flashes.get(objectId);
    const img = prev?.img || this.scene.add.image(0, 0, LIGHT_TEX).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    const dur = this.reducedMotion ? FLASH_REDUCED_MS : (Number(ms) > 0 ? Number(ms) : FLASH_MS);
    // at: { sprite, roomId } for an object with no indicator record (slice 19: a desk phone); drawn at its centre
    this.flashes.set(objectId, { kind, ms: dur, start: null, img, at: at && at.sprite ? at : null });
    return true;
  }

  /**
   * Draw the flashes whose object has an indicator record in this room, at that record's point
   * (the dot's offset from the object's centre), above the light map. The clock starts on the
   * first draw, so a flash raised in a room off screen is not spent before it is seen; it ends
   * after its time and its image is destroyed. Emitter records are read, never changed.
   */
  drawFlashes(state, time, rt, multOpts, ox, oy) {
    const c = this.tmpFlashCentre || (this.tmpFlashCentre = new Phaser.Math.Vector2());
    for (const [id, f] of this.flashes) {
      const e = state.emitters.find(r => r.indicator && (r.obj?.scenarioData?.id ?? r.obj?.objectId) === id)
        || (f.at && f.at.roomId === state.roomId ? { obj: f.at.sprite, variants: [] } : null);
      if (!e) continue;
      const obj = e.obj;
      if (!obj?.active || !obj.visible) { f.img.setVisible(false); continue; }
      if (f.start === null) f.start = time;
      const shape = flashShape(f.kind, (time - f.start) / f.ms, this.reducedMotion);
      if (!shape) { f.img.destroy(); this.flashes.delete(id); continue; }
      const v = e.variants[0] || {};
      const p = obj.getCenter ? obj.getCenter(c) : obj;
      const x = p.x + (v.offsetX || 0), y = p.y + (v.offsetY || 0);
      f.img.setTint(shape.color).setScale((shape.radius * 0.6) / (LIGHT_TEX_SIZE / 2))
        .setPosition(x, y).setDepth(LIGHT_DEPTH + 2).setAlpha(shape.alpha * (obj.behindWallK ?? 1)).setVisible(true);
      // Keep the hue in a lit room, as the indicator dots do
      if (rt && multOpts && state.level > 0.05 && this.preserveHue !== false) {
        multOpts.tint = lerpColor(0xffffff, lightColorFor(shape.color), HUE_KEEP_MIX);
        multOpts.alpha = Math.min(1, state.level * shape.alpha);
        multOpts.scale = (shape.radius * HUE_KEEP_RADIUS * RES) / (LIGHT_TEX_SIZE / 2);
        rt.stamp(LIGHT_TEX, null, (x - ox) * RES, (y - oy) * RES, multOpts);
        if (this.litLintels?.length) this.lintelPool(x, y, multOpts.scale * (LIGHT_TEX_SIZE / 2) / RES, multOpts.tint, multOpts.alpha, true);
      }
    }
  }

  destroy() {
    for (const g of this.tintedLintels || []) if (g.active) g.clearTint();
    this.tintedLintels = null;
    window.removeEventListener?.('be:display-settings-changed', this.onDisplaySettings);
    for (const f of this.flashes?.values() || []) f.img?.destroy();
    this.flashes?.clear();
    for (const state of this.rooms.values()) { this.destroyAtmosphere(state); this.dropFadingGlows(state); }
    this.lightMap?.destroy();
    this.beamLayer?.destroy();
    this.beamLayer = null;
    try { const tm = this.scene?.textures; if (tm?.exists(STRIP_TEX)) tm.remove(STRIP_TEX); } catch (e) { /* scene gone */ }
    this.stripTex = null;
    for (const state of this.rooms.values()) {
      state.emitters.forEach(e => { e.glow?.destroy(); e.leds?.forEach(l => l.img.destroy()); e.flames?.forEach(f => f.img.destroy()); });
    }
    this.rooms.clear();
  }
}

/** Create the lighting system if the scenario opts in. Returns null otherwise. */
export function initLighting(scene, scenario) {
  const cfg = scenario?.lighting;
  // The Canvas renderer can't tint, so the light map would do nothing and the glows
  // would be white blobs: lighting is WebGL only.
  const webgl = scene.sys.game.renderer?.type === Phaser.WEBGL;
  if (cfg && cfg.enabled !== false && !webgl) {
    console.warn('💡 Lighting disabled: the browser fell back to the Canvas renderer (no WebGL). Check hardware acceleration / chrome://gpu.');
  }
  if (!cfg || cfg.enabled === false || !webgl || lightingDisabledByPlayer()) {
    window.lightingSystem = null;
    return null;
  }
  window.lightingSystem?.destroy?.();
  window.lightingSystem = new LightingSystem(scene, cfg === true ? {} : cfg);
  window.lightingSystem.playerTorchMission = missionHasDarkRooms(scenario);
  return window.lightingSystem;
}
