/**
 * Player drop action: an inventory item with `"droppable": true` is placed in the
 * world at the player's feet when clicked in the inventory. It becomes an
 * ordinary takeable world object (the player can pick it up again), and an NPC
 * with a matching `interests` tag can notice, collect and use it
 * (npc-needs.js). The item only carries its `needsTag`; what it is and what
 * using it means is up to the scenario.
 *
 * A magnet (affordance.magnet) dropped within a tile of a table lands on the table
 * top instead (slice 23, table-drop.js), drawn over the table. The server keeps
 * position x and y only, so the needs system re-raises a magnet on a table when it
 * registers it after a reload (settleOnTable).
 *
 * Emits `item_dropped:<itemId>` { itemId, tag, roomId, x, y, onTable }.
 *
 * Persistence: the drop is saved as a room object (update_room add_object,
 * sourceType 'player_drop', which the server only accepts for a held droppable
 * item) and then removed from the server inventory, so the world item and the
 * emptied slot both survive a reload. A pickup removes it the usual way
 * (inventory.js -> RoomStateSync.removeItemFromRoom); an NPC consuming it does
 * the same (npc-needs.js consumeHeld).
 *
 * Picture: the item's own, chosen as the tray and a reload choose it (its
 * `sprite`, else its `type`; inventory.js inventoryImageKey, rooms.js). The picture
 * is resolved before the drop is placed, because its size decides where it sits
 * (table-drop.js snaps by sprite size). One that is not loaded yet is loaded on
 * demand: the neutral `dropped_item` picture stands in at the feet while it loads,
 * and the placement, the save and the item_dropped event wait for it. Only a
 * missing file keeps the neutral picture, never a key.
 *
 * Reached as window.dropInventoryItem (interactions.js); game.js imports it
 * dynamically. Its one static import, table-drop.js, has none of its own, so it
 * can be tested in node.
 */

import { receptaclesInRange, receptacleAccepts, receptacleOf, RECEPTACLE_REFUSAL_TEXT } from './receptacle-drop.js';
import { snapToTable, spriteRect, savedPosition, placedDepth, tableUnder, edgeCell, TABLE_DEPTH_STEP } from './table-drop.js';
import { isGone } from '../utils/phaser-alive.js';
import { foundNotePictureKey } from './found-note-sprite.js';
import { displayNameForOwner } from './biometric-samples.js';

const TILE = 32;

/** The room's tables as plain rectangles for table-drop.js (front from table_surfaces.json when listed). */
export function roomTables(room, surfaces) {
    const out = [];
    for (const [key, sp] of Object.entries(room?.objects || {})) {
        if (!sp || isGone(sp) || sp.active === false || sp.scenarioData?.type !== 'table') continue;
        const r = spriteRect(sp);
        if (!(r.w > 0) || !(r.h > 0)) continue;
        const front = surfaces?.sprites?.[sp.texture?.key]?.front;
        out.push({ id: sp.objectId || key, ...r, depth: sp.depth ?? (r.y + r.h + 0.5), front });
    }
    return out.sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

/** Rectangles of the other shown objects in the room (not tables, not `except`). */
function roomObstacles(room, except) {
    const out = [];
    for (const sp of Object.values(room?.objects || {})) {
        if (!sp || sp === except || isGone(sp) || sp.active === false || sp.visible === false) continue;
        if (sp.scenarioData?.type === 'table') continue;
        const r = spriteRect(sp);
        if (r.w > 0 && r.h > 0) out.push(r);
    }
    return out;
}

/** A magnet: the same test the npc-needs system uses (affordance.magnet is an object, see magnetOf). */
export const isMagnet = data => !!(data?.affordance && typeof data.affordance.magnet === 'object' && data.affordance.magnet);

/** The neutral picture of a dropped item whose own picture file is missing. */
export const DROPPED_ITEM_TEXTURE = 'dropped_item';

/**
 * The picture a dropped item shows: its `sprite`, else its `type`. The same rule
 * as inventory.js inventoryImageKey and the room builder (rooms.js), so the
 * tray, the floor and a reload agree.
 */
export function dropTextureKey(data) {
    const named = data?.sprite;
    const key = (typeof named === 'string' && named) ? named
        : ((typeof data?.type === 'string' && data.type) ? data.type : DROPPED_ITEM_TEXTURE);
    // A found note drawn with notes5 keeps its loose sheet on the floor (found-note-sprite.js)
    return foundNotePictureKey(key, data, globalThis.window?.gameScenario);
}

/**
 * Make sure `key` is a loaded texture, then call apply(textureKey) once: at once
 * when it is loaded, after an on-demand load of objects/<key>.png otherwise (the
 * pattern of rooms.js for a variant picture), and with DROPPED_ITEM_TEXTURE
 * (loaded the same way) when that file is missing. Returns 'ready' when apply ran
 * at once, 'loading' otherwise.
 */
export function ensureDropTexture(scene, key, apply) {
    const textures = scene?.textures;
    const load = scene?.load;
    if (textures?.exists(key)) { apply(key); return 'ready'; }
    if (!load) { apply(DROPPED_ITEM_TEXTURE); return 'ready'; }
    let done = false;
    const loadOne = (k, onOk, onFail) => {
        const onError = (file) => {
            if (file?.key !== k) return;
            load.off('loaderror', onError);
            load.off(`filecomplete-image-${k}`, onComplete);
            onFail?.();
        };
        const onComplete = () => {
            load.off('loaderror', onError);
            onOk();
        };
        load.on('loaderror', onError);
        load.once(`filecomplete-image-${k}`, onComplete);
        load.image(k, `objects/${k}.png`);
        load.start();
    };
    const finish = (k) => { if (!done) { done = true; apply(k); } };
    const fallback = () => {
        if (textures?.exists(DROPPED_ITEM_TEXTURE)) { finish(DROPPED_ITEM_TEXTURE); return; }
        loadOne(DROPPED_ITEM_TEXTURE, () => finish(DROPPED_ITEM_TEXTURE), () => finish('__DEFAULT'));
    };
    if (key === DROPPED_ITEM_TEXTURE) { fallback(); return 'loading'; }
    loadOne(key, () => finish(key), fallback);
    return 'loading';
}

/** True when a clicked inventory element should be dropped rather than used. */
export function isDroppableInventoryItem(sprite, inventoryItems) {
    if (!sprite?.scenarioData || sprite.scenarioData.droppable !== true) return false;
    return Array.isArray(inventoryItems) && inventoryItems.includes(sprite);
}

/**
 * How far below the feet (body centre) a drop is aimed, px: one pathfinding cell. The item
 * lands in front of the player's feet, its bottom below theirs, so it draws in front of
 * the player and shows (UX slice 15, R15: main3-12 had a stick hidden under the head).
 */
export const DROP_AHEAD_PX = 8;

/**
 * How much of a drop's box another thing may cover before the spot is refused: a quarter.
 * A desk's collision strip or a chair drawn over a corner of the item leaves it readable;
 * more than that hides it (UX slice 15 R1, M1).
 */
export const DROP_COVER_LIMIT = 0.25;

const overlapArea = (a, b) =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The item-sized box (whole-pixel top-left, as the drop is placed) of a drop centred at p. */
export function dropBox(p, size) {
    return { x: Math.round(p.x - size.w / 2), y: Math.round(p.y - size.h / 2), w: size.w, h: size.h };
}

/**
 * True when a drop of `size` centred at `p` shows: its box lies inside `roomRect` (when
 * given), no rectangle in `bodies` (static and immovable physics bodies) covers more than
 * DROP_COVER_LIMIT of it, and no prop in `props` drawn over it (depth above the item's
 * floor depth, table-drop.js placedDepth) covers more than that.
 */
export function dropSpotClear(p, size, { roomRect = null, bodies = [], props = [] } = {}) {
    const box = dropBox(p, size);
    const area = box.w * box.h;
    if (!(area > 0)) return true;
    if (roomRect && (box.x < roomRect.x || box.y < roomRect.y ||
        box.x + box.w > roomRect.x + roomRect.w || box.y + box.h > roomRect.y + roomRect.h)) return false;
    const limit = area * DROP_COVER_LIMIT;
    if (bodies.some(b => overlapArea(box, b) > limit)) return false;
    const depth = placedDepth(box.y, box.h, 0, roomRect?.y ?? 0);
    return !props.some(o => o.depth > depth && overlapArea(box, o) > limit);
}

/** How far a drop's box may sit from a door sprite, or inside the strip two rooms share, and still count as a doorway drop. */
export const DOORWAY_MARGIN_PX = 16;

/**
 * F-089 (opt-in): true when the item-sized `box` lies in or beside a doorway: it overlaps, grown by `margin`,
 * a door sprite or another loaded room's rectangle (`clearance.avoid`, see dropClearance). Pure.
 */
export function isDoorwayDrop(box, clearance, margin = DOORWAY_MARGIN_PX) {
    if (!box || !(box.w > 0) || !(box.h > 0)) return false;
    const grown = { x: box.x - margin, y: box.y - margin, w: box.w + 2 * margin, h: box.h + 2 * margin };
    return (clearance?.avoid || []).some(r => overlapArea(grown, r) > 0);
}

/**
 * The scenario's own sentence for a doorway drop (`itemDrop.doorwayNotice`), or null. Absent, not a string or
 * blank: null, so a scenario that does not opt in sees no change at all.
 */
export function doorwayNoticeText(scenario) {
    const t = scenario?.itemDrop?.doorwayNotice;
    return typeof t === 'string' && t.trim() ? t.trim() : null;
}

const insideRect = (p, r) => !r || (p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h);

/**
 * The wider drop candidates, as [dx, dy] in cells from the feet (y grows south), after the
 * aim, the feet and the two side cells (UX slice 15 R1 ruling): first the four diagonals,
 * then the 16 cells two steps out. Within each ring: in front (south) before level before
 * behind, then nearer, then further south, then the side the player faces (`facing` containing 'left' or
 * 'right'; with neither, left first).
 */
export function dropRingOffsets(facing = null) {
    const side = /left/.test(facing || '') ? -1 : /right/.test(facing || '') ? 1 : -1;
    const rank = ([dx, dy]) => [dy > 0 ? 0 : dy === 0 ? 1 : 2, dx * dx + dy * dy, -dy, dx * side > 0 ? 0 : dx === 0 ? 1 : 2];
    const byRank = (a, b) => {
        const ra = rank(a), rb = rank(b);
        for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
        return 0;
    };
    const ring1 = [[-1, 1], [1, 1], [-1, -1], [1, -1]].sort(byRank);
    const ring2 = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === 2) ring2.push([dx, dy]);
    }
    return [...ring1, ...ring2.sort(byRank)];
}

/**
 * Where the drop lands, so that it always shows (R15; UX slice 15 R1, M1, m4, n3).
 * Candidates in order: the aim (one cell below the feet, so the item draws in front of
 * the player), the feet, then one cell left and right of the feet; then the cells one step
 * diagonally, then the ring two steps out (DROP_RING_OFFSETS: in front before behind, then
 * nearer, then the side the player faces). Each is its own pathfinding cell (no wider
 * snap: a wider snap lands on a desk top or in the next room), and the first that is
 * walkable, inside the room and clear (dropSpotClear) wins. When none is, the player is
 * standing behind the same prop (the walk-behind convention) and the drop stays with
 * them: the feet snapped to a walkable cell in the room, else the raw feet, never the raw
 * aim (which can be inside a wall or a desk's strip). That fallback's box is shifted into
 * the room when it sticks out (UX slice 15 R2, n1).
 *
 * A candidate whose box touches a rectangle in `opts.avoid` (a door sprite, another loaded
 * room's rectangle: the doorway strips where two rooms overlap, dropClearance) is skipped on
 * a first pass and taken only when no other candidate is clear (UX slice 15 R2, M1): an
 * item dropped there is drawn on a door gap or over the next room's wall.
 *
 * A candidate whose box covers a rectangle in `opts.items` (the other interactable objects) is
 * also passed over while one is free; when none is, the least covering one wins. Doorways rank
 * below this.
 *
 * A candidate that `opts.reachable` refuses (pickupReachable: no walkable feet point in the
 * drop's own room has it within pick-up range) is never taken (UX slice 15 R2 final, M1): in
 * the strip where a room's floor overlaps the next room's back wall, the cell below the feet
 * is in reach only from the other room, where the pick-up is refused. The final fallback
 * (the feet cell) is not checked: the player stands there.
 *
 * A candidate whose box touches a rectangle in `opts.refuse` (a shared side wall column of a "sideWallDoorway":
 * "through" scenario, dropClearance) is never taken: the wall draws over anything lying there.
 *
 * `opts`: { size: {w, h}, roomRect, bodies, props, avoid, items, facing, reachable, refuse } (dropClearance
 * gathers roomRect to items; `facing` is the player's direction, e.g. 'left', 'down-right').
 * With no pathfinder, candidates count as walkable.
 */
export function dropPoint(playerFeet, pathfindingManager, opts = {}) {
    const pm = pathfindingManager;
    const size = opts.size || { w: 16, h: 16 };
    const roomRect = opts.roomRect || null;
    const avoid = Array.isArray(opts.avoid) ? opts.avoid : [];
    const items = Array.isArray(opts.items) ? opts.items : [];
    const reachable = typeof opts.reachable === 'function' ? opts.reachable : () => true;
    const refuse = Array.isArray(opts.refuse) ? opts.refuse : [];
    const step = pm?.worldGridBounds?.step || DROP_AHEAD_PX;
    const feet = { x: playerFeet.x, y: playerFeet.y };
    const candidates = [
        { x: feet.x, y: feet.y + DROP_AHEAD_PX },
        feet,
        { x: feet.x - step, y: feet.y },
        { x: feet.x + step, y: feet.y },
        ...dropRingOffsets(opts.facing).map(([dx, dy]) => ({ x: feet.x + dx * step, y: feet.y + dy * step }))
    ];
    const snap = typeof pm?.findNearestWalkableWorldCell === 'function'
        ? (p, r) => pm.findNearestWalkableWorldCell(p.x, p.y, r)
        : (p) => ({ x: p.x, y: p.y });
    // Best clear cell so far off the doorways, and in one: the least item area under the box
    let open = null, doorway = null;
    for (const c of candidates) {
        const cell = snap(c, 0);
        const ok = !!cell && insideRect(cell, roomRect) && dropSpotClear(cell, size, { ...opts, roomRect }) && reachable(cell);
        if (!ok) continue;
        const box = dropBox(cell, size);
        if (refuse.some(r => overlapArea(box, r) > 0)) continue;
        const covered = items.reduce((sum, r) => sum + overlapArea(box, r), 0);
        const found = { x: cell.x, y: cell.y, covered };
        if (avoid.some(r => overlapArea(box, r) > 0)) {
            if (!doorway || covered < doorway.covered) doorway = found;
        } else if (!covered) {
            return { x: cell.x, y: cell.y };
        } else if (!open || covered < open.covered) {
            open = found;
        }
    }
    const best = open || doorway;
    if (best) return { x: best.x, y: best.y };
    const near = snap(feet, 2);
    return clampIntoRoom(near && insideRect(near, roomRect) ? { x: near.x, y: near.y } : feet, size, roomRect);
}

/**
 * True when some walkable feet point in room `roomId` has the drop centred at `cell` within
 * pick-up range (UX slice 15 R2 final, M1). The rule: the plain distance from the player's
 * sprite centre (`footOffset` above the feet) to the drop's centre is within `range` less
 * `margin` (30 px by default).
 *
 * How it compares with the real pick-up (interactions.js isObjectInInteractionRange): that
 * check measures x to the nearest point of the item's sprite (reachX), allows the full
 * range (32 px), and also needs interactionLineClear (same room, no wall between). Using
 * the centre and a 2 px margin here is deliberately stricter than reachX. Walls between the
 * stand point and the drop are not checked, and nor is whether the stand point can be
 * walked to from where the player is now; a sweep of every room's feet cells found no drop
 * that either gap lets through (UX slice 15 R3, n1).
 *
 * `deps`: { findCell(x, y, r) (the pathfinder's nearest walkable cell), roomAt(x, y) (the
 * room id of feet there, interaction-walls.js roomIdAtFeet), roomId, footOffset {x, y},
 * range (INTERACTION_RANGE), step (the grid step), margin (px kept inside the range, 2) }.
 * With no findCell or roomAt, every cell counts as reachable.
 */
export function pickupReachable(cell, deps = {}) {
    const { findCell, roomAt, roomId } = deps;
    if (typeof findCell !== 'function' || typeof roomAt !== 'function' || !roomId) return true;
    const off = deps.footOffset || { x: 0, y: 0 };
    const range = (deps.range ?? TILE) - (deps.margin ?? 2);
    const step = deps.step || DROP_AHEAD_PX;
    // The feet points whose sprite centre is within range: a disc round cell + footOffset
    const cx = cell.x + off.x, cy = cell.y + off.y;
    const n = Math.ceil(range / step);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
        const f = findCell(cx + i * step, cy + j * step, 0);
        if (!f) continue;
        if (Math.hypot(f.x - off.x - cell.x, f.y - off.y - cell.y) > range) continue;
        if (roomAt(f.x, f.y) === roomId) return true;
    }
    return false;
}

/** `p` moved so that the box of `size` centred on it lies inside `roomRect` (when it fits). */
export function clampIntoRoom(p, size, roomRect) {
    if (!roomRect) return p;
    const box = dropBox(p, size);
    let { x, y } = p;
    if (box.w <= roomRect.w) {
        if (box.x < roomRect.x) x += roomRect.x - box.x;
        else if (box.x + box.w > roomRect.x + roomRect.w) x -= box.x + box.w - (roomRect.x + roomRect.w);
    }
    if (box.h <= roomRect.h) {
        if (box.y < roomRect.y) y += roomRect.y - box.y;
        else if (box.y + box.h > roomRect.y + roomRect.h) y -= box.y + box.h - (roomRect.y + roomRect.h);
    }
    return { x, y };
}

/** How much of a person's 80px frame the figure fills, from the feet up. */
const NPC_FIGURE_HEIGHT_PX = 56;

/**
 * What a drop in `room` must keep clear of, for dropPoint: the room's rectangle, the
 * static and immovable physics bodies near the room (not the player's or an NPC's), and
 * the shown non-takeable room objects other than `except` (the drop itself), with their
 * depths. `items` (ranked behind free spots): every shown interactable object but tables and
 * `except`. and the figure of every shown person (an 18px body is narrower than the shoulders). `avoid` (ranked last, not refused): the door sprites of the loaded rooms and the
 * other loaded rooms' rectangles that touch this room (`rooms`, default window.rooms).
 */
export function dropClearance(scene, room, except = null, player = null, rooms = (typeof window !== 'undefined' ? window.rooms : null)) {
    const out = { roomRect: null, bodies: [], props: [], avoid: [], items: [] };
    const rectOf = r => {
        const pos = r?.position;
        const wpx = r?.map?.widthInPixels, hpx = r?.map?.heightInPixels;
        return pos && wpx > 0 && hpx > 0 ? { x: pos.x, y: pos.y, w: wpx, h: hpx } : null;
    };
    out.roomRect = rectOf(room);
    // Only what can touch a drop box (inside the room) counts: the room grown by two cells
    // (UX slice 15 R2, n2: every static body in the world was 980 rectangles in a 23-room map)
    const reach = out.roomRect ? { x: out.roomRect.x - 16, y: out.roomRect.y - 16, w: out.roomRect.w + 32, h: out.roomRect.h + 32 } : null;
    const near = r => !reach || overlapArea(r, reach) > 0;
    const keep = body => body && body.enable !== false && body.gameObject !== player && !body.gameObject?.npcId;
    const add = body => {
        const r = { x: body.left, y: body.top, w: body.right - body.left, h: body.bottom - body.top };
        if (near(r)) out.bodies.push(r);
    };
    for (const other of Object.values(rooms || {})) {
        if (!other) continue;
        for (const d of other.doorSprites || []) {
            if (!d || isGone(d) || d.active === false) continue;
            const r = spriteRect(d);
            if (r.w > 0 && r.h > 0 && near(r)) out.avoid.push(r);
        }
        if (other === room || !out.roomRect) continue;
        const r = rectOf(other);
        if (r && overlapArea(r, out.roomRect) > 0) out.avoid.push(r);
    }
    const world = scene?.physics?.world;
    world?.staticBodies?.iterate?.(body => { if (keep(body)) add(body); });
    world?.bodies?.iterate?.(body => { if (keep(body) && body.immovable) add(body); });
    for (const sp of Object.values(room?.objects || {})) {
        if (!sp || sp === except || isGone(sp) || sp.active === false || sp.visible === false) continue;
        const r = spriteRect(sp);
        if (!(r.w > 0 && r.h > 0)) continue;
        if (sp.interactable === true && sp.scenarioData?.type !== 'table') out.items.push(r);
        if (sp.scenarioData?.takeable === true || sp.takeable === true) continue;
        if (Number.isFinite(sp.depth)) out.props.push({ ...r, depth: sp.depth });
    }
    // "through" side walls (doors.js): the shared wall column draws over anything lying on it. Absent otherwise.
    const refuse = typeof window !== 'undefined' ? window.sharedSideWallColumns?.() : null;
    if (Array.isArray(refuse) && refuse.length) out.refuse = refuse;
    // A person standing there hides a small item completely, and a tap on it talks to them
    for (const sp of room?.npcSprites || []) {
        const b = sp?.body;
        if (!b || isGone(sp) || sp.active === false || sp.visible === false) continue;
        const r = { x: b.left - 4, y: b.bottom - NPC_FIGURE_HEIGHT_PX, w: b.right - b.left + 8, h: NPC_FIGURE_HEIGHT_PX };
        if (r.w > 8) out.items.push(r);
    }
    return out;
}

/**
 * Save the drop on the server: add the room object, then remove the inventory
 * entry (in that order: the server validates the add against the held item).
 * Resolves true when both succeeded. Never throws; a failed sync leaves the
 * local drop in place and the server still holding the item in the inventory.
 */
export async function persistDrop(w, roomId, room, obj, worldData, at, position) {
    const gameId = w.breakEscapeConfig?.gameId;
    if (!gameId || !w.RoomStateSync || !worldData.id) return false;
    try {
        const added = await w.RoomStateSync.addItemToRoom(roomId, {
            id: worldData.id,
            type: worldData.type,
            name: worldData.name,
            // No texture: the saved drop is drawn from the item's own sprite or type on a
            // reload (rooms.js), and the server keeps no client texture (game.rb).
            x: at.x,
            y: at.y,
            // Room-relative tile position of the top-left (and elevation on a table):
            // what rooms.js uses to place it on reload (table-drop.js savedPosition)
            position,
            takeable: worldData.takeable !== false,
            interactable: true
        }, { sourceType: 'player_drop' });
        if (!added) return false;
        const resp = await fetch(`/break_escape/games/${gameId}/inventory`, {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || ''
            },
            body: JSON.stringify({ action_type: 'remove', item: { id: worldData.heldId || worldData.id } })
        });
        const result = await resp.json();
        // EH1: a removal can change server-written globals (heldItemGlobals)
        if (result.serverGlobals) window.stateSync?.applyServerWrites?.(result, window.stateSync.nextClientTs?.());
        // The server evicted its own oldest copies (and servings) on the add; the sprites go too
        if (worldData.heldId) evictOldDrops(w, room);
        return !!result.success;
    } catch (err) {
        console.error('[drop] failed to sync the drop to the server:', err);
        return false;
    }
}

/** Dropped dispensed copies kept per room; the server holds the same cap (Dispensers::MAX_DROP_COPIES_PER_ROOM). */
export const MAX_DROP_COPIES_PER_ROOM = 5;
const DROP_ID_SEPARATOR = '__drop_';

/**
 * Keep at most MAX_DROP_COPIES_PER_ROOM dropped dispensed copies in a room, oldest first (insertion
 * order of room.objects, which a reload rebuilds from the server's objects_added order). An evicted
 * copy's sprite goes and so does its <id>_servings global, so neither is re-sent or comes back.
 * Returns the evicted ids.
 */
export function evictOldDrops(w, room, keep = MAX_DROP_COPIES_PER_ROOM) {
    const objects = room?.objects || {};
    const ids = Object.keys(objects).filter(id => id.includes(DROP_ID_SEPARATOR));
    const evicted = ids.slice(0, Math.max(0, ids.length - keep));
    for (const id of evicted) {
        const sp = objects[id];
        delete objects[id];
        try { sp?.proximityGhost?.destroy?.(); } catch (e) { /* already gone */ }
        try { sp?.destroy?.(); } catch (e) { /* already gone */ }
        if (w?.gameState?.globalVariables) delete w.gameState.globalVariables[`${id}_servings`];
    }
    return evicted;
}

/**
 * Put a drop that never landed back in the tray. The server still holds the item
 * (nothing was saved), so the stand-in is marked _restoredFromSave: addToInventory
 * then neither asks the server again nor re-runs its pickup actions, as for an item
 * restored on a reload. An item already back in the tray (picked up before the
 * sprite went) is not added twice. Returns true when it was put back.
 */
export function returnToTray(w, data) {
    if (!data || typeof w?.addToInventory !== 'function') return false;
    const held = (w.inventory?.items || []).some(it => it?.scenarioData && (
        it.scenarioData === data || (data.id && it.scenarioData.id === data.id)));
    if (held) return false;
    const key = dropTextureKey(data);
    w.addToInventory({
        name: data.type,
        objectId: `inventory_${data.id || data.type || 'item'}_${Date.now()}`,
        scenarioData: { ...data, takeable: false },
        texture: { key },
        _restoredFromSave: true,
        setVisible() { return this; }
    });
    return true;
}

/** Reach of "Put in" (menu and put), and the range in which a plain "Drop here" next to exactly one
 *  receptacle that takes the item becomes a "Put in" (ca16: a drop a few tiles from the returns tray
 *  lost the credit). inventory-menu.js keeps a matching literal 3. */
export const NEAR_RECEPTACLE_SNAP_TILES = 3;

/**
 * The person a written card is for, when they cannot notice it where `at` puts it ({ x, y,
 * roomId }, or `into` a receptacle): { name, sameRoom }, else null. Null too when they cannot
 * be named or have left the game (npc-needs.js itemNotice).
 */
function missedPerson(w, data, at) {
    const notice = w.npcNeedsSystem?.itemNotice?.(data.needsTag, at);
    if (!notice || (notice.sees && !at.into)) return null;
    return { name: displayNameForOwner(notice.npcId), sameRoom: notice.sameRoom };
}

export function dropInventoryItem(sprite) {
    const w = window;
    const scene = w.game;
    const player = w.player;
    const roomId = w.currentPlayerRoom;
    const room = roomId ? w.rooms?.[roomId] : null;
    if (!scene || !player || !room) {
        console.warn('[drop] no scene, player or room to drop into');
        return null;
    }
    const data = { ...(sprite.scenarioData || {}) };
    const feet = { x: player.body?.center?.x ?? player.x, y: player.body?.center?.y ?? player.y };

    // Near ONE receptacle that takes it: this is "Put in", not a floor drop. Near two or more the
    // learner picks one from the menu (a guess could sort the item wrongly), so it stays on the floor.
    let chooseNotice = false;
    if (room.objects) {
        const tag0 = typeof data.needsTag === 'string' ? data.needsTag : null;
        const near = receptaclesInRange(room.objects, feet, tag0, 0, NEAR_RECEPTACLE_SNAP_TILES);
        if (near.length === 1) {
            const put = putInventoryItem(sprite, near[0].id, { snapTiles: NEAR_RECEPTACLE_SNAP_TILES });
            if (put) return put;
        } else if (near.length > 1) chooseNotice = true;
    }

    // The item's own picture (see dropTextureKey). The tray element is a DOM <img>
    // with no texture, and its `type` (for a device, "usb") is often no picture at all.
    const textureKey = dropTextureKey(data);
    const loaded = scene.textures.exists(textureKey);
    const firstTexture = loaded ? textureKey
        : (scene.textures.exists(DROPPED_ITEM_TEXTURE) ? DROPPED_ITEM_TEXTURE : '__DEFAULT');
    // Only a spot the player can pick up again from this room (pickupReachable)
    const pm0 = w.pathfindingManager;
    const iw = w.interactionWalls;
    const half = Number.isFinite(player.body?.halfHeight) ? player.body.halfHeight : undefined;
    const reachDeps = {
        findCell: pm0?.findNearestWalkableWorldCell ? (x, y, r) => pm0.findNearestWalkableWorldCell(x, y, r) : null,
        roomAt: iw?.roomIdAtFeet ? (x, y) => iw.roomIdAtFeet(x, y, w.rooms, half) : null,
        roomId,
        footOffset: { x: feet.x - player.x, y: feet.y - player.y },
        range: TILE,   // INTERACTION_RANGE
        step: pm0?.worldGridBounds?.step
    };
    const reachable = cell => pickupReachable(cell, reachDeps);
    // A first spot for the stand-in; place() picks again with the item's own size
    const at0 = dropPoint(feet, w.pathfindingManager, { size: { w: TILE / 2, h: TILE / 2 }, facing: player.direction, reachable, ...dropClearance(scene, room, null, player) });

    if (!w.removeFromInventory?.(sprite)) {
        console.warn('[drop] item was not in the inventory');
        return null;
    }

    const obj = scene.add.sprite(at0.x, at0.y, firstTexture);
    obj.setOrigin(0.5, 0.5);
    // A dispensed food stands under its own id (the server's "<held id>__drop_<token>") and is
    // not picked up again: the server refuses a dispensed id in the inventory, so only NPCs
    // eat it. heldId is the inventory id the drop's remove names.
    const dispensed = data.dispensed === true && typeof data.id === 'string';
    const worldData = { ...data, takeable: !dispensed, active: true, visible: true, interactable: true };
    if (dispensed) {
        worldData.heldId = data.id;
        worldData.id = `${data.id}__drop_${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
    }
    obj.scenarioData = worldData;
    if (worldData.writtenFor) obj._droppedAt = Date.now();   // picked up again in one tap (interaction-reach.js)
    obj.objectId = worldData.id || `dropped_${data.type || 'item'}_${Date.now()}`;
    obj.name = worldData.name || worldData.type;
    obj.type = worldData.type;
    obj.takeable = !dispensed;
    obj.interactable = true;
    obj.roomId = roomId;
    obj.setInteractive({ useHandCursor: true });
    obj.elevation = 0;
    obj.setDepth(at0.y + (obj.displayHeight || TILE) / 2 + 0.5);
    room.objects = room.objects || {};
    room.objects[obj.objectId] = obj;

    const payload = {
        itemId: obj.objectId,
        tag: typeof worldData.needsTag === 'string' ? worldData.needsTag : null,
        roomId,
        x: Math.round(at0.x),
        y: Math.round(at0.y),
        onTable: null
    };

    // Place, save and announce the drop once its own picture is on, since the table snap
    // and the saved top-left go by the sprite's size. At once for a loaded picture.
    let droppedToastShown = false;
    let pendingNotice = null;
    const place = (key) => {
        if (key !== firstTexture) obj.setTexture(key);
        const size = { w: obj.displayWidth || TILE, h: obj.displayHeight || TILE };
        // Slice 23: a magnet beside a table goes on the table top
        let snap = null;
        if (isMagnet(data)) {
            const tables = roomTables(room, scene.cache?.json?.get?.('tableSurfaces'));
            const pm = w.pathfindingManager;
            const nw = pm?.findNearestWalkableWorldCell ? (x, y, r) => pm.findNearestWalkableWorldCell(x, y, r) : null;
            // Only a table someone can stand at (eaters use it from its edge)
            const usable = nw ? (t => !!edgeCell({ x: feet.x, y: t.y }, t, tables, nw)) : null;
            snap = snapToTable(feet, tables, size, roomObstacles(room, obj), usable);
        }
        // On the floor: the first clear spot for this size (dropPoint), so it shows
        const clearance = dropClearance(scene, room, obj, player);
        const spot = snap ? null : dropPoint(feet, w.pathfindingManager, { size, facing: player.direction, reachable, ...clearance });
        // Whole-pixel top-left, so the saved position reloads to the same place
        const left = snap ? snap.left : Math.round(spot.x - size.w / 2);
        const top = snap ? snap.top : Math.round(spot.y - size.h / 2);
        const elevation = snap ? snap.elevation : 0;
        obj.setPosition(left + size.w / 2, top + size.h / 2);
        const at = { x: obj.x, y: obj.y };
        obj.elevation = elevation;
        obj.setDepth(placedDepth(top, size.h, elevation, room.position?.y ?? 0));
        Object.assign(payload, { x: Math.round(at.x), y: Math.round(at.y), onTable: snap ? snap.tableId : null });
        const position = room.position ? savedPosition(left, top, room.position, elevation) : undefined;
        const sync = persistDrop(w, roomId, room, obj, worldData, at, position);
        w.eventDispatcher?.emit(`item_dropped:${obj.objectId}`, payload);
        console.log('[drop] dropped', payload);
        // F-089, opt-in (`itemDrop.doorwayNotice`): say why an item left in a doorway goes unnoticed
        const notice = doorwayNoticeText(w.gameScenario);
        if (notice && !snap && isDoorwayDrop(dropBox(at, size), clearance)) {
            if (droppedToastShown) w.gameAlert?.(notice, 'warning', '', 5000);
            else pendingNotice = notice;   // after the "Dropped" toast
        }
        return sync;
    };

    if (loaded) {
        obj._dropSync = place(textureKey);
    } else {
        // Load the picture now, then place it. An item picked up again before then is
        // left alone: nothing is saved, so the server still holds it in the inventory.
        // A sprite torn down before then (the room unloaded, the scene restarted) was
        // not picked up, so the item would be in neither the tray nor the world for the
        // rest of the session: it goes back in the tray (returnToTray).
        obj._dropSync = new Promise((resolve) => {
            ensureDropTexture(scene, textureKey, (key) => {
                if (isGone(obj)) { // torn down; active false alone means picked up (inventory.js), which isGone ignores
                    if (room.objects?.[obj.objectId] === obj) delete room.objects[obj.objectId];
                    returnToTray(w, data);
                    resolve(false);
                    return;
                }
                if (obj.active === false) { resolve(false); return; }
                resolve(place(key));
            });
        });
    }
    // A written card (blank cards): say it is out, for any page, so the line gives nothing away.
    // Where its person cannot notice it, say that instead (missedPerson).
    const missed = data?.writtenFor ? missedPerson(w, data, payload) : null;
    if (missed) {
        const why = missed.sameRoom ? `${missed.name} can't see it from there.` : `${missed.name} isn't in here.`;
        w.gameAlert?.(`${why} Pick it up and leave it near them.`, 'warning', '', 5000, { low: true, plainText: true });
    } else if (data?.writtenFor) w.gameAlert?.(`${obj.name} is out. You'll hear if somebody scans it.`, 'info', '', 4000, { low: true, plainText: true });
    else w.gameAlert?.(`Dropped ${obj.name}`, 'info', '', 1500, { low: true });
    droppedToastShown = true;
    if (pendingNotice) w.gameAlert?.(pendingNotice, 'warning', '', 5000);
    if (chooseNotice) w.gameAlert?.('Choose where it goes: use Put in.', 'warning', '', 3000, { low: true, plainText: true });
    return payload;
}

/**
 * "Put in <label>": the held item goes into a receptacle (receptacle-drop.js) instead of
 * onto the floor. It leaves the bag through sendInventoryRemove (no `usedOn`; the server
 * takes it straight to remove_inventory_item!), places no world object and registers no
 * needs magnet. Emits `item_dropped:<itemId>` { itemId, tag, roomId, into, x, y } so a
 * mapping can read `data.into`. Best effort under the cheat policy: unscored.
 * Returns the payload, or null when nothing was put (no longer in range, not held).
 */
export function putInventoryItem(sprite, receptacleId, deps = {}) {
    const w = deps.window ?? window;
    const player = w.player;
    const roomId = w.currentPlayerRoom;
    const room = roomId ? w.rooms?.[roomId] : null;
    if (!player || !room?.objects || !sprite?.scenarioData) return null;
    const data = sprite.scenarioData;
    const tag = typeof data.needsTag === 'string' ? data.needsTag : null;
    const feet = { x: player.body?.center?.x ?? player.x, y: player.body?.center?.y ?? player.y };
    const target = receptaclesInRange(room.objects, feet, tag, 0, deps.snapTiles ?? NEAR_RECEPTACLE_SNAP_TILES, { anyTag: true })
        .find(r => r.id === receptacleId);
    if (!target) {
        w.gameAlert?.('Too far away to put that there.', 'warning', '', 2000, { low: true, plainText: true });
        return null;
    }
    // "Put in" is offered for every receptacle in reach (review 1 M3): one that does not take this
    // item says so, and the item stays held. Nothing is sent and no event fires.
    if (!receptacleAccepts(receptacleOf(target.obj), tag)) {
        w.gameAlert?.(RECEPTACLE_REFUSAL_TEXT, 'info', '', 2500, { low: true, plainText: true });
        w.dismissCaptionFor?.(target.obj);
        return null;
    }
    if (!w.removeFromInventory?.(sprite)) return null;
    const itemId = data.id;
    if (itemId) w.sendInventoryRemove?.(itemId);
    try { w.playUISound?.('item'); } catch { /* sound is optional */ }
    const payload = { itemId, tag, roomId, into: target.id, x: Math.round(feet.x), y: Math.round(feet.y) };
    // A written card put away is never noticed, wherever its person is, and cannot be picked up
    const missed = data.writtenFor ? missedPerson(w, data, { roomId, ...payload }) : null;
    if (missed) w.gameAlert?.(`Put in ${target.label}. ${missed.name} won't find it in there.`, 'warning', '', 5000, { low: true, plainText: true });
    else w.gameAlert?.(`Put in ${target.label}.`, 'info', '', 1500, { low: true, plainText: true });
    w.eventDispatcher?.emit(`item_dropped:${itemId}`, payload);
    return payload;
}

/**
 * For npc-needs.js approachCell (no static imports there): where an NPC stands to use
 * an item standing on a table, or null when it is not on one.
 */
export function tableApproach(sprite, room, nearestWalkable, surfaces) {
    if (!sprite || !room) return null;
    const tables = roomTables(room, surfaces);
    const r = spriteRect(sprite);
    const t = tableUnder(r, tables);
    if (!t) return null;
    return edgeCell({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, t, tables, nearestWalkable);
}

/**
 * Draw an item standing on a table over it: the depth snapToTable gives, from the table
 * under the item's base. The server keeps only position x and y (games_controller
 * item_add_params), so a reloaded drop comes back with no elevation; the needs system
 * calls this when it registers a magnet (on a drop and on a room load). Returns the
 * elevation, or null when the item is not on a table (left as it is).
 */
export function settleOnTable(sprite, room, surfaces) {
    if (!sprite || !room || typeof sprite.setDepth !== 'function') return null;
    const r = spriteRect(sprite);
    const t = tableUnder(r, roomTables(room, surfaces));
    if (!t) return null;
    const elevation = Math.round((t.depth + TABLE_DEPTH_STEP - (r.y + r.h + 0.5)) * 1000) / 1000;
    // Centre origin, as at the drop: reach is measured to sprite.y, and from in front of
    // the table the top-left a reload gives (origin 0) is out of reach (38 px in game 981)
    if ((sprite.originX ?? 0.5) !== 0.5 || (sprite.originY ?? 0.5) !== 0.5) {
        sprite.setOrigin?.(0.5, 0.5);
        sprite.setPosition?.(r.x + r.w / 2, r.y + r.h / 2);
    }
    sprite.elevation = elevation;
    sprite.setDepth(placedDepth(r.y, r.h, elevation, room.position?.y ?? 0));
    return elevation;
}

if (typeof window !== 'undefined') {
    window.tableDrop = {
        settle: (sprite, roomId) => settleOnTable(sprite, window.rooms?.[roomId], window.game?.cache?.json?.get?.('tableSurfaces')),
        approach: (sprite, roomId, nearestWalkable) => tableApproach(sprite, window.rooms?.[roomId], nearestWalkable,
            window.game?.cache?.json?.get?.('tableSurfaces'))
    };
    window.dropInventoryItem = dropInventoryItem;
    window.isDroppableInventoryItem = isDroppableInventoryItem;
}
