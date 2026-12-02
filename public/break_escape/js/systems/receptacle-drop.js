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

const shown = (obj) => {
    if (!obj || obj.active === false || obj.visible === false || obj.destroyed) return false;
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
 */
export function receptaclesInRange(roomObjects, point, tag) {
    if (!roomObjects || !point) return [];
    const list = Array.isArray(roomObjects) ? roomObjects : Object.values(roomObjects);
    const out = [];
    for (const obj of list) {
        const r = receptacleOf(obj);
        if (!r || !shown(obj)) continue;
        if (Array.isArray(r.accepts) && !r.accepts.includes(tag)) continue;
        const radius = (Number.isFinite(r.radius) && r.radius > 0 ? r.radius : DEFAULT_RECEPTACLE_RADIUS_TILES) * TILE_PX;
        const distance = distToRect(point, rectOf(obj));
        if (distance > radius) continue;
        const id = obj.scenarioData?.id ?? obj.objectId ?? '';
        out.push({ id, label: r.label.trim(), distance, obj });
    }
    out.sort((a, b) => (a.distance - b.distance) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return out;
}
