/**
 * Receptacles: a world object with a `receptacle` field is somewhere an item from the
 * bag can be put ("Put in <label>"), instead of dropped on the floor (ca16's desk
 * boxes, handover folder, returns box and confidential waste).
 *
 * Object field: receptacle: { label: string, radius?: number (tiles, default 1.25),
 *                             accepts?: [needsTag] }
 * `accepts` lists the needsTag values the receptacle takes; with no `accepts`, any item.
 *
 * Pure and deterministic, no imports (like table-drop.js), so node tests load it alone.
 * The caller hands in the room's objects (window.rooms[id].objects) and the player's feet.
 */

import { isGone } from '../utils/phaser-alive.js';

export const DEFAULT_RECEPTACLE_RADIUS_TILES = 1.25;
const TILE_PX = 32;

const rectOf = (sp) => {
    const w = sp.displayWidth ?? sp.width ?? 0;
    const h = sp.displayHeight ?? sp.height ?? 0;
    return { x: sp.x - (sp.originX ?? 0.5) * w, y: sp.y - (sp.originY ?? 0.5) * h, w, h };
};
const distToRect = (p, r) => {
    const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
    const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
    return Math.hypot(dx, dy);
};

/** The receptacle field of a world object, or null when it has none (or a malformed one). */
export function receptacleOf(obj) {
    const r = obj?.scenarioData?.receptacle;
    if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
    if (typeof r.label !== 'string' || !r.label.trim()) return null;
    return r;
}

/** True when receptacle field `r` takes an item with needsTag `tag` (no `accepts`: any item). */
export function receptacleAccepts(r, tag) {
    return !Array.isArray(r?.accepts) || r.accepts.includes(tag);
}

/** What the player is told when a receptacle refuses an item. UI text. */
export const RECEPTACLE_REFUSAL_TEXT = "That doesn't go in here.";

const shown = (obj) => {
    if (!obj || obj.active === false || obj.visible === false || isGone(obj)) return false;
    const d = obj.scenarioData || {};
    return d.active !== false && d.visible !== false;
};

/**
 * Every visible, active receptacle in `roomObjects` within its radius of `point` that
 * accepts `tag`, nearest first (ties by id). Each entry is { id, label, distance, obj }.
 * [] when none.
 *
 * @param {object|Array} roomObjects - window.rooms[roomId].objects (id -> sprite) or a list
 * @param {{x:number,y:number}} point - the player's feet, room pixels
 * @param {string|null} tag - the item's needsTag
 * @param {number} [extraTiles] - widens every radius by this many tiles (the floating labels
 *   show a little before "Put in" is offered); 0 for the menu itself
 * @param {number} [atLeastTiles] - every radius WITHOUT an explicit `radius` is at least this many tiles (the
 *   near-miss snap of a floor drop, item-drop.js); a receptacle that sets its own `radius` keeps exactly that
 * @param {{anyTag?: boolean}} [opts] - anyTag: every receptacle in reach, whatever it accepts. "Put in" is
 *   offered for all of them (inventory bag review 1 M3), so the menu never marks the item that fits; a wrong
 *   one is refused when chosen (item-drop.js putInventoryItem).
 */
export function receptaclesInRange(roomObjects, point, tag, extraTiles = 0, atLeastTiles = 0, { anyTag = false } = {}) {
    if (!roomObjects || !point) return [];
    const list = Array.isArray(roomObjects) ? roomObjects : Object.values(roomObjects);
    const out = [];
    for (const obj of list) {
        const r = receptacleOf(obj);
        if (!r || !shown(obj)) continue;
        if (!anyTag && !receptacleAccepts(r, tag)) continue;
        const explicit = Number.isFinite(r.radius) && r.radius > 0;
        const own = (explicit ? r.radius : DEFAULT_RECEPTACLE_RADIUS_TILES) + (extraTiles > 0 ? extraTiles : 0);
        // An explicit per-receptacle radius is authoritative: the near-miss snap never widens it, so a
        // receptacle that sets a small radius (a box in a corner) never swallows a floor drop beside it.
        const radius = (explicit ? own : Math.max(own, atLeastTiles > 0 ? atLeastTiles : 0)) * TILE_PX;
        const distance = distToRect(point, rectOf(obj));
        if (distance > radius) continue;
        const id = obj.scenarioData?.id ?? obj.objectId ?? '';
        out.push({ id, label: r.label.trim(), distance, obj });
    }
    out.sort((a, b) => (a.distance - b.distance) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return out;
}

/**
 * Client-pixel box round a list of world-space bounds ({left,top,right,bottom}), projected
 * the way the tap menu's tappedScreenBox does (camera worldView and zoom, canvas rect against
 * canvas pixel size). null when there is nothing to box or the view cannot be worked out.
 *
 * @param {Array<{left:number,top:number,right:number,bottom:number}>} boundsList
 * @param {{view:{x:number,y:number}, zoom?:number, rect:{left:number,top:number,width:number,height:number}, canvasWidth:number, canvasHeight:number}} cam
 */
export function clientBoxOf(boundsList, cam) {
    if (!cam?.view || !cam.rect || !cam.canvasWidth || !cam.canvasHeight) return null;
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const b of boundsList || []) {
        if (!b) continue;
        box.left = Math.min(box.left, b.left); box.top = Math.min(box.top, b.top);
        box.right = Math.max(box.right, b.right); box.bottom = Math.max(box.bottom, b.bottom);
    }
    if (!Number.isFinite(box.left)) return null;
    const zoom = cam.zoom || 1;
    const sx = cam.rect.width / cam.canvasWidth;
    const sy = cam.rect.height / cam.canvasHeight;
    const toX = (wx) => cam.rect.left + (wx - cam.view.x) * zoom * sx;
    const toY = (wy) => cam.rect.top + (wy - cam.view.y) * zoom * sy;
    return { left: toX(box.left), top: toY(box.top), right: toX(box.right), bottom: toY(box.bottom) };
}

/** The camera facts clientBoxOf needs, read off the game scene; null when unavailable. */
export function cameraFactsOf(scene) {
    try {
        const cam = scene?.cameras?.main;
        const canvas = scene?.sys?.game?.canvas ?? scene?.game?.canvas;
        const rect = canvas?.getBoundingClientRect?.();
        if (!cam || !rect) return null;
        return { view: cam.worldView, zoom: cam.zoom, rect, canvasWidth: canvas.width, canvasHeight: canvas.height };
    } catch (e) { return null; }
}

/** World bounds of a receptacle entry's sprite (getBounds when the sprite has it, else its rectangle). */
export function receptacleBounds(entry) {
    const sp = entry?.obj;
    if (!sp) return null;
    const b = sp.getBounds?.();
    if (b) return { left: b.left ?? b.x, top: b.top ?? b.y, right: b.right ?? (b.x + b.width), bottom: b.bottom ?? (b.y + b.height) };
    const r = rectOf(sp);
    return { left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h };
}

/**
 * The box the tray menu keeps clear of: the union of the in-range receptacles' sprites in
 * client pixels (ca16 M-1). null when there are none or the view is unknown.
 */
export function receptacleAvoidBox(entries, cam, labelRoom = LABEL_ROOM_PX) {
    const box = clientBoxOf((entries || []).map(receptacleBounds), cam);
    // the floating labels sit above the sprites and can be wider than them
    return box ? { left: box.left - LABEL_SIDE_PX, top: box.top - labelRoom, right: box.right + LABEL_SIDE_PX, bottom: box.bottom } : null;
}

/** Client pixels above the sprites kept clear for the floating labels (two stacked rows). */
export const LABEL_ROOM_PX = 64;
/** Client pixels either side kept clear, for a label wider than its sprite. */
export const LABEL_SIDE_PX = 48;
