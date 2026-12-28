// outdoor.surround: pure maths for painted scenery beyond an outdoor room.
//
// No imports and no Phaser, so plain node tests can load it. The drawing lives in
// outdoor-surround-layers.js. Contract: tmp/handover/be0-surround/CONTRACT.md ("Engine").
//
// Each entry is { image, x, y, parallax }: x and y in tiles from the room's top-left
// (negative or fractional allowed), parallax 0 (fixed to the ground) to 0.3 (furthest).
// The layer follows the camera by `parallax` of the camera's distance from the room
// centre, landed on whole pixels. A room too big for that has all its parallax values
// scaled down together (parallaxScale), so no layer passes MAX_SHIFT px while the camera
// crosses it; the MAX_SHIFT clamp is only a safety net.

export const TILE = 32;
export const MAX_SHIFT = 48;
export const MAX_PARALLAX = 0.3;
export const MAX_LAYERS = 8;
export const SURROUND_DEPTH = -1e6;
export const HYSTERESIS = 0.15;

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * The room's valid surround layers. Drops bad entries, clamps parallax, caps the list,
 * and returns [] when the room has no open side.
 * @param {object} outdoor  room.outdoor ({ openSides, surround })
 * @param {string[]} [openSides]  overrides outdoor.openSides when given
 */
export function surroundOf(outdoor, openSides) {
  if (!outdoor || typeof outdoor !== 'object') return [];
  const sides = Array.isArray(openSides) ? openSides : outdoor.openSides;
  if (!Array.isArray(sides) || sides.length === 0) return [];
  const list = outdoor.surround;
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const e of list) {
    if (out.length >= MAX_LAYERS) break;
    if (!e || typeof e !== 'object') continue;
    if (typeof e.image !== 'string' || e.image === '') continue;
    if (!finite(e.x) || !finite(e.y)) continue;
    let p = finite(e.parallax) ? e.parallax : 0;
    if (p < 0) p = 0;
    if (p > MAX_PARALLAX) p = MAX_PARALLAX;
    out.push({ image: e.image, x: e.x, y: e.y, parallax: p });
  }
  return out;
}

/** World position of a layer's top-left at rest, in whole px. */
export function layerRest(roomPos, entry) {
  return {
    x: Math.round(roomPos.x + entry.x * TILE),
    y: Math.round(roomPos.y + entry.y * TILE)
  };
}

/**
 * One factor for all of a room's layers: the furthest mover shifts MAX_SHIFT px at most at the camera's largest
 * travel from the room centre, so the movement stays even right across the room and the layers keep their order of
 * depth. The camera follows the player with no bounds or deadzone, so that travel is half the room's larger side,
 * whatever the window size or zoom.
 */
export function parallaxScale(roomW, roomH, maxParallax) {
  const reach = (Math.max(roomW, roomH) / 2) * maxParallax;
  return reach > MAX_SHIFT ? MAX_SHIFT / reach : 1;
}

/** Unrounded offset on one axis: the layer follows the camera by p. */
export function rawOffset(camMid, roomCentre, p) {
  return p * (camMid - roomCentre);
}

/**
 * Whole-px offset on one axis, clamped to +-cap. Keeps prevInt while the raw value is
 * within 0.5 + hyst of it, so a layer does not shimmer at a rounding boundary.
 * A NaN prevInt (first frame) gives the plain rounded value.
 */
export function stepOffset(prevInt, raw, cap = MAX_SHIFT, hyst = HYSTERESIS) {
  let r = raw;
  if (r > cap) r = cap;
  if (r < -cap) r = -cap;
  if (finite(prevInt) && Math.abs(r - prevInt) < 0.5 + hyst) return prevInt;
  const n = Math.round(r);
  return n === 0 ? 0 : n; // no -0
}

/** Bounds of a layer, grown by MAX_SHIFT on every side when it moves. */
export function boundsOf(rest, w, h, moving) {
  const g = moving ? MAX_SHIFT : 0;
  return { x: rest.x - g, y: rest.y - g, width: w + 2 * g, height: h + 2 * g };
}

/**
 * Depth under every room. Listed order is back to front (i), and south rooms sit over
 * north ones on ties. Rooms never use a negative depth in the world scene.
 */
export function layerDepth(i, roomY) {
  let y = finite(roomY) ? roomY : 0;
  if (y > 1e5) y = 1e5;
  if (y < -1e5) y = -1e5;
  return SURROUND_DEPTH + i + y * 1e-6;
}

/** True when rect a and rect b overlap ({x,y,width,height}). */
export function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Alpha for a fade-in of `ms` after the art arrived (t0), at time now. */
export function fadeAlpha(now, t0, ms) {
  if (!(ms > 0)) return 1;
  const a = (now - t0) / ms;
  return a <= 0 ? 0 : a >= 1 ? 1 : a;
}
