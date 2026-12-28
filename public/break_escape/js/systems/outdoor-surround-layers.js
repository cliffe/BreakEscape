// outdoor.surround: draws the painted scenery beyond an outdoor room's open sides.
// The maths is in outdoor-surround.js (node-tested). Contract: tmp/handover/be0-surround/CONTRACT.md.
//
// window.outdoorSurround = { build(scene, roomId, room, position, entries), reset(), debug() }
// core/rooms.js calls build() from buildOutdoorGuards and reset() from resetOutdoorState, through window, so
// the harnesses that stub or copy rooms.js need nothing new.
//
// Each layer is one Image in room.layers (`${roomId}_surround_${i}`), so revealRoom, hideRoom, room dormancy and
// discardRoom treat it like the room's tiles: it shows only once its room has loaded and been revealed.
// Lighting: each layer's bounds are the room's lit extension (source 'surround'), so the scenery takes the room's
// ambient and stays in it after the room scrolls off.
//
// Parallax timing. The scene's postupdate runs before the camera's preRender, so it sees last frame's scroll: on
// its own that is a one-frame lag. The camera emits 'followupdate' at the end of preRender, after scroll and
// midPoint are final for this frame, and the layers are placed again there. If that event never fires (a wrong
// assumption about Phaser 3.60), the only symptom is the one-frame lag; debug().ticks shows which path ran.

import {
  surroundOf, layerRest, rawOffset, stepOffset, boundsOf, layerDepth, overlaps, parallaxScale, TILE
} from './outdoor-surround.js';

const FADE_MS = 250;

let scene = null;          // the scene the listeners are on
let cam = null;            // its main camera
let layers = [];           // { roomId, key, img, restX, restY, p, offX, offY, bounds, roomCx, roomCy }
let pending = [];          // { roomId, room, i, entry, position, scale } waiting for a texture
let warned = new Set();
let lightingRef = null;    // the lighting system the extensions went to
const ticks = { post: 0, follow: 0 };
let reduceMql = null;
const VIEW = { x: 0, y: 0, width: 0, height: 0 };

function reducedMotion() {
  try {
    if (!reduceMql && typeof window.matchMedia === 'function') reduceMql = window.matchMedia('(prefers-reduced-motion: reduce)');
  } catch (e) { reduceMql = null; }
  return !!reduceMql?.matches;
}

// Parallax is a common motion trigger, so the game's own settings hold it still too: Room lighting "steady" (read
// from the lighting system, or the setting itself in a scenario without lighting) and Atmosphere effects "off".
function holdStill() {
  if (reducedMotion() || window.lightingSystem?.reducedMotion || window.beRoomLighting === 'steady') return true;
  try { return window.atmosphere?.effectiveLevel?.() === 'off'; } catch (e) { return false; }
}

function place(L) {
  L.img.setPosition(L.restX + L.offX, L.restY + L.offY);
}

function tick(fromFollow) {
  if (fromFollow) ticks.follow++; else ticks.post++;
  if (!layers.length || !cam) return;
  if (window.lightingSystem !== lightingRef) registerLighting();
  const still = holdStill();
  const wv = cam.worldView;
  VIEW.x = wv.x; VIEW.y = wv.y; VIEW.width = wv.width; VIEW.height = wv.height;
  const mx = cam.midPoint.x, my = cam.midPoint.y;
  let dead = false;
  for (let i = 0; i < layers.length; i++) {
    const L = layers[i];
    if (!L.img.scene) { dead = true; continue; }
    if (L.p === 0) continue;
    if (!overlaps(L.bounds, VIEW)) continue;
    const ox = still ? 0 : stepOffset(L.offX, rawOffset(mx, L.roomCx, L.p));
    const oy = still ? 0 : stepOffset(L.offY, rawOffset(my, L.roomCy, L.p));
    if (ox === L.offX && oy === L.offY) continue;
    L.offX = ox; L.offY = oy;
    place(L);
  }
  if (dead) prune();
}

const onPost = () => tick(false);
const onFollow = () => tick(true);

function listen(s) {
  if (scene === s && cam === s.cameras?.main) return;
  unlisten();
  scene = s;
  cam = s.cameras?.main || null;
  s.events?.on?.('postupdate', onPost);
  cam?.on?.('followupdate', onFollow);
  s.textures?.on?.('addtexture', onTexture);
}

function unlisten() {
  try { scene?.events?.off?.('postupdate', onPost); } catch (e) { /* scene gone */ }
  try { cam?.off?.('followupdate', onFollow); } catch (e) { /* camera gone */ }
  try { scene?.textures?.off?.('addtexture', onTexture); } catch (e) { /* gone */ }
  scene = null; cam = null;
}

function roomOf(roomId) { return window.rooms?.[roomId]; }

function roomRevealed(room) {
  return Object.values(room.layers || {}).some(l => l && typeof l.getTileAt === 'function' && l.visible);
}

function makeLayer(roomId, room, i, entry, position, scale, fadeIn) {
  const rest = layerRest(position, entry);
  const img = scene.add.image(rest.x, rest.y, entry.image).setOrigin(0, 0);
  img.setDepth(layerDepth(i, position.y));
  const p = entry.parallax * scale;
  const moving = p > 0;
  const L = {
    roomId, key: entry.image, img, restX: rest.x, restY: rest.y, p, offX: 0, offY: 0,
    bounds: boundsOf(rest, img.width, img.height, moving),
    roomCx: position.x + (room.map?.widthInPixels || 0) / 2,
    roomCy: position.y + (room.map?.heightInPixels || 0) / 2
  };
  if (fadeIn && roomRevealed(room)) {
    img.setVisible(true);
    img.setAlpha(0);
    try { scene.tweens.add({ targets: img, alpha: 1, duration: FADE_MS }); } catch (e) { img.setAlpha(1); }
  } else {
    img.setVisible(false);
    img.setAlpha(0);
  }
  room.layers[`${roomId}_surround_${i}`] = img;
  // The room owns its scenery wherever it lies, so dormancy never files it under a neighbour; adopting it keeps a
  // dormant room's layer filtered (a late one too) and takes it down with the room
  img.dormancyRoom = roomId;
  try { window.roomDormancy?.adopt?.(img, roomId); } catch (e) { /* no dormancy */ }
  layers.push(L);
  return L;
}

function extOf(roomId) {
  const rects = [];
  for (const L of layers) {
    if (L.roomId !== roomId) continue;
    rects.push({ x: L.bounds.x, y: L.bounds.y, w: L.bounds.width, h: L.bounds.height });
  }
  return rects.length ? { rects, cull: true } : null;
}

function setLighting(roomId) {
  try { window.lightingSystem?.setRoomExtension?.(roomId, extOf(roomId), 'surround'); } catch (e) { /* no lighting */ }
}

function registerLighting() {
  lightingRef = window.lightingSystem;
  const ids = new Set(layers.map(L => L.roomId));
  ids.forEach(setLighting);
}

function prune() {
  const gone = new Set();
  layers = layers.filter(L => { if (L.img.scene) return true; gone.add(L.roomId); return false; });
  gone.forEach(setLighting);
}

function onTexture(key) {
  if (!pending.length) return;
  const ready = pending.filter(q => q.entry.image === key);
  if (!ready.length) return;
  pending = pending.filter(q => q.entry.image !== key);
  const touched = new Set();
  for (const q of ready) {
    const room = roomOf(q.roomId);
    if (room !== q.room || !room.layers) continue; // discarded or rebuilt meanwhile
    makeLayer(q.roomId, room, q.i, q.entry, q.position, q.scale, true);
    touched.add(q.roomId);
  }
  touched.forEach(setLighting);
  if (touched.size) tick(false);
}

function build(s, roomId, room, position, list) {
  const entries = surroundOf({ openSides: ['_'], surround: list });
  if (!s || !room || !entries.length) return 0;
  listen(s);
  // A rebuilt room: drop the old room's entries
  layers = layers.filter(L => L.roomId !== roomId);
  pending = pending.filter(q => q.roomId !== roomId);
  // From the whole list, so a layer whose art arrives late moves by the same factor
  const scale = parallaxScale(room.map?.widthInPixels || 0, room.map?.heightInPixels || 0,
    Math.max(...entries.map(e => e.parallax)));
  let made = 0;
  entries.forEach((entry, i) => {
    if (s.textures.exists(entry.image)) { makeLayer(roomId, room, i, entry, position, scale, false); made++; return; }
    if (!warned.has(entry.image)) {
      warned.add(entry.image);
      console.warn(`Outdoor room ${roomId}: surround image "${entry.image}" not loaded yet; it fades in if it arrives`);
    }
    pending.push({ roomId, room, i, entry, position: { x: position.x, y: position.y }, scale });
  });
  lightingRef = window.lightingSystem;
  setLighting(roomId);
  tick(false);
  return made;
}

function reset() {
  const ids = new Set(layers.map(L => L.roomId));
  ids.forEach(id => { try { window.lightingSystem?.setRoomExtension?.(id, null, 'surround'); } catch (e) { /* none */ } });
  unlisten();
  layers = [];
  pending = [];
  warned = new Set();
  lightingRef = null;
  ticks.post = 0; ticks.follow = 0;
}

// For the browser proof: each layer's offset now and what the maths says it should be for this frame's camera.
function debug() {
  const mx = cam?.midPoint?.x, my = cam?.midPoint?.y;
  return {
    ticks: { ...ticks },
    reducedMotion: reducedMotion(),
    still: holdStill(),
    pending: pending.map(q => ({ roomId: q.roomId, key: q.entry.image })),
    layers: layers.map(L => ({
      roomId: L.roomId, key: L.key, x: L.img.x, y: L.img.y, restX: L.restX, restY: L.restY,
      parallax: L.p, offX: L.offX, offY: L.offY, depth: L.img.depth, visible: L.img.visible, alpha: L.img.alpha,
      expectX: L.p && Number.isFinite(mx) ? rawOffset(mx, L.roomCx, L.p) : 0,
      expectY: L.p && Number.isFinite(my) ? rawOffset(my, L.roomCy, L.p) : 0
    }))
  };
}

if (typeof window !== 'undefined') {
  window.outdoorSurround = { build, reset, debug, TILE };
}
