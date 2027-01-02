/**
 * NPC walk-in / walk-out (docs/agents/NPC_WALK_IN_OUT_PLAN.md).
 *
 * An NPC who appears mid-scene walks in from out of view; one who leaves walks out of
 * frame and is hidden once nobody can see it. A fade is only the fallback.
 *
 * core/game.js installs this on the behaviour manager with a dynamic import, so no test
 * harness copy list has to carry it:
 *   manager.walkNPCIn(npcId, opts)  -> Promise<how>   how: 'walked' | 'faded' | 'instant' | 'already' | 'cancelled'
 *   manager.walkNPCOut(npcId, opts) -> Promise<how>   how: 'walked' | 'faded' | 'instant' | 'noop'
 *   manager.isWalkingOut(npcId)     -> bool
 *   manager.walks                   Map npcId -> walk
 *   manager._walkTick(time, playerPos)   (NPCBehaviorManager.update calls it)
 * A promise that settled at the call carries `.immediate = true` (npc-manager.js speaks at once).
 *
 * Events: a walk-in ends with npc_arrived:<id> { npcId, x, y, owner: 'walk', walk: 'in', how };
 * a walk-in on an NPC already visible emits nothing, unless the mapping sets walkIn.arriveIfPresent (then how 'already');
 * a walk-out ends with npc_left:<id> { npcId, to, how } after the NPC is hidden, never npc_arrived.
 * walkOut.endInView with `to` a tile: on reaching that tile the walk ends there even on camera, how 'handover', for
 * a mapping that shows another record of the same character on the same tile (setVisible) in its place. true, or a
 * condition string read on arrival: when it does not hold, the walk goes on to an exit out of view.
 * walkOut.openDoor (true, opt-in) with `to` a room next door ({room, x, y} or a room id): when the player has not
 * opened that lockless room, the walker's own load-only handshake (doors.js openRoomForNpc) gets it served, then it
 * walks to the door, opens it and goes on. A locked or gated door, or a refused handshake: doorway or in-place fade.
 * walkIn.face (opt-in, a compass name such as "south"): on arrival the NPC turns that way (idle), e.g. a sleepwalker
 * staring out to sea. Without it the NPC keeps the direction it last walked in, as before.
 * walkOut.stepOff (opt-in, { dx, dy, ms }): the NPC walks to `to` (a tile; without one, its scenario home), then, with
 * no path search, steps dx,dy px on (its body off, so a quay edge or a parapet does not stop it) while it fades out
 * over ms, and is hidden: npc_left how 'walked'. Nobody watching: hidden at once. It never re-plans to a door, and a
 * hide (setVisible false) on camera lets the step finish. For someone who walks off a quay into the sea.
 * A walker knocked out mid walk stays on the floor where it fell: the promise settles 'ko', with no event.
 * One attacked mid walk, so that it turns hostile, stays in the fight where it stands: 'hostile', with no event
 * (a walk-in never reaches its target). Its home becomes that spot, so the leash and the walk back after the
 * fight stay in the room it is in.
 *
 * The only import is constants.js (no imports of its own), so node tests load this file
 * straight from the repo.
 */
import { TILE_SIZE, PATHFINDING_STEP, VISUAL_TOP_TILES } from '../utils/constants.js';

export const WALK_DEFAULT_TIMEOUT_MS = 20000;
export const WALK_FADE_MS = 400;
export const WALK_FADE_STUCK_MS = 3000;   // a fade-out this much past its length is stuck: end the walk
export const WALK_VIEW_MARGIN = TILE_SIZE;
export const WALK_LOAD_WAIT_MS = 3000;
// In a preload game the walk's preview joins the paced build queue behind the planner's previews (one build per
// idle callback), so it is given the time to reach the front. The wait still ends the moment the load settles.
export const WALK_PREVIEW_WAIT_MS = 20000;
// A walk-in waits for the preview only while the NPC is hidden, and stops this long before the walk's own timeout so
// the doorway-fade fallback still has time to run. A walk-out keeps the 3 s wait: the NPC is on screen, standing still.
export const WALK_FALLBACK_MARGIN_MS = 2000;
export const WALK_STALL_MS = 3000;       // no movement for this long: re-plan, then fall back to the fade
export const WALK_PLAYER_BLOCK_MS = 800;   // held still this long with the player against it: re-path round the player
export const WALK_PLAYER_REPATH_MAX = 3;   // re-paths per walk; then the stall rule takes over
export const WALK_PLAYER_BLOCK_PX = 44;    // centre to centre: the player's body is what holds it
export const WALK_MAX_REPLANS = 4;        // walk-out re-plans after arriving in view
export const WALK_RESPAWN_GAP_PX = 48;     // a stall re-spawn lands at least this far from the spawns already tried
export const WALK_ARRIVE_PX = 10;         // a walk-in ends within this of its position (goToAndStay stops at 1 tile otherwise)
// Walk-out exit cells: prefer one this far clear of the view edge (beyond WALK_VIEW_MARGIN). Best
// effort, never a requirement: with no such cell the deepest out-of-view cell is used. The nearest
// out-of-view cell sits on the view edge, so a walker stopping WALK_ARRIVE_PX short of it, or a
// camera that moves a few px, put it back in view (case e: 4 re-plans, then a fade).
export const WALK_PICK_DEPTH_PX = 2 * TILE_SIZE;
// walkIn.face: compass name -> the behaviour's direction names
const FACE_DIRS = Object.freeze({ south: 'down', north: 'up', east: 'right', west: 'left',
    'south-east': 'down-right', 'south-west': 'down-left', 'north-east': 'up-right', 'north-west': 'up-left' });
const PLAYER_DOOR_PX = 2 * TILE_SIZE;   // never step out of the door the player stands in
const DOOR_OPEN_PX = 1.5 * TILE_SIZE;   // a walker this close to a closed door opens it
export const DOOR_PASS_HOOK_TIMEOUT_MS = 2000;

// ── Door-pass hook (CA0: gate rules decide whether a walker may pass) ───────
//
// setNpcDoorPassHook(fn): before a walk plans the locked-door fade for a door on its route
// (a locked door, or a gate without the NPC on openFor), it calls
//   fn({ roomId, connectedRoom, direction, npcId })
// true, or a promise that resolves true, makes the door passable: the walker opens it with
// openDoorForNpc(sprite, npcId, { passedByHook: true }) and walks through. Anything else is
// false (today's fade): a throw, a rejection, a non-true value or no answer within
// DOOR_PASS_HOOK_TIMEOUT_MS. One hook at a time: a second registration replaces the first
// with a console.warn; null clears it. The answer is never cached: every plan asks again.
// Also on window.npcWalk.setDoorPassHook.

let doorPassHook = null;

export function setNpcDoorPassHook(fn) {
    if (fn != null && typeof fn !== 'function') {
        console.warn('⚠️ [npc-walk] setNpcDoorPassHook: not a function, ignored');
        return;
    }
    if (fn && doorPassHook && doorPassHook !== fn) {
        console.warn('⚠️ [npc-walk] setNpcDoorPassHook: a door-pass hook was already set; replacing it');
    }
    doorPassHook = fn || null;
}

export function getNpcDoorPassHook() { return doorPassHook; }

/** Ask the hook about a door: resolves true only for true (or a promise of true) in time. */
export function askDoorPassHook(info, timeoutMs = DOOR_PASS_HOOK_TIMEOUT_MS) {
    const fn = doorPassHook;
    if (!fn) return Promise.resolve(false);
    let r;
    try { r = fn(info); } catch (e) {
        console.warn('⚠️ [npc-walk] door-pass hook threw; treating the door as shut', e);
        return Promise.resolve(false);
    }
    if (r === true) return Promise.resolve(true);
    if (!r || typeof r.then !== 'function') return Promise.resolve(false);
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            console.warn(`⚠️ [npc-walk] door-pass hook gave no answer in ${timeoutMs} ms; treating the door as shut`);
            resolve(false);
        }, timeoutMs);
        Promise.resolve(r).then(
            (v) => { clearTimeout(timer); resolve(v === true); },
            (e) => { clearTimeout(timer); console.warn('⚠️ [npc-walk] door-pass hook rejected; treating the door as shut', e); resolve(false); }
        );
    });
}

if (typeof window !== 'undefined') {
    window.npcWalk = Object.assign(window.npcWalk || {}, { setDoorPassHook: setNpcDoorPassHook });
}

// ── Pure helpers ────────────────────────────────────────────────────────────

/** A sprite rectangle with its feet (body centre) at (x, y): the frame's height above. */
export function npcRectAt(x, y, w = TILE_SIZE, h = 2 * TILE_SIZE) {
    return { x: x - w / 2, y: y - h, w, h };
}

/** True when rect overlaps the view grown by margin. No view (no camera): out of view. */
export function rectInView(rect, view, margin = WALK_VIEW_MARGIN) {
    if (!rect || !view) return false;
    const vx = view.x - margin;
    const vy = view.y - margin;
    const vw = view.width + 2 * margin;
    const vh = view.height + 2 * margin;
    return rect.x < vx + vw && rect.x + rect.w > vx && rect.y < vy + vh && rect.y + rect.h > vy;
}

/**
 * How far rect lies outside the view grown by margin: the largest gap on any side, in px.
 * 0 or less: in view (touching counts as in). No view: Infinity.
 */
export function viewGap(rect, view, margin = WALK_VIEW_MARGIN) {
    if (!rect) return -Infinity;
    if (!view) return Infinity;
    const vx = view.x - margin, vy = view.y - margin;
    const vr = view.x + view.width + margin, vb = view.y + view.height + margin;
    return Math.max(vx - (rect.x + rect.w), rect.x - vr, vy - (rect.y + rect.h), rect.y - vb);
}

/** Is a point inside a pathfinding roomBounds entry (worldX/worldY px, mapWidth/mapHeight tiles)? */
export function inRoomBounds(b, x, y) {
    if (!b) return false;
    return x >= b.worldX && x <= b.worldX + b.mapWidth * TILE_SIZE
        && y >= b.worldY && y <= b.worldY + b.mapHeight * TILE_SIZE;
}

/** Is a point on a room's floor: inside its bounds and clear of the wall bands (top VISUAL_TOP_TILES rows, one tile elsewhere)? */
export function inRoomFloor(b, x, y) {
    if (!b) return false;
    return x >= b.worldX + TILE_SIZE && x <= b.worldX + (b.mapWidth - 1) * TILE_SIZE
        && y >= b.worldY + VISUAL_TOP_TILES * TILE_SIZE && y <= b.worldY + (b.mapHeight - 1) * TILE_SIZE;
}

/** The room id whose bounds hold (x, y), or null. roomBounds: Map id -> bounds. */
export function roomAt(roomBounds, x, y) {
    if (!roomBounds?.entries) return null;
    // A shared wall column (11/16/21 wide sheets) belongs to the east room whatever order rooms loaded in:
    // prefer the room window.roomOwnsPoint names, else the first match as before (hook absent, or room unknown to it)
    const own = typeof window !== 'undefined' ? window.roomOwnsPoint : null;
    let first = null;
    for (const [id, b] of roomBounds) {
        if (!inRoomBounds(b, x, y)) continue;
        if (!own || own(id, x, y)) return id;
        if (first === null) first = id;
    }
    return first;
}

/**
 * Breadth-first search over the world grid (grid[cy][cx] === 0 is walkable) from start,
 * through walkable cells inside roomBounds (plus a doorway slack round start, so a search
 * seeded on the near side of a door can step through it), for the first cell inside
 * roomBounds that isOutOfView(x, y) accepts. The cell is connected to start by
 * construction. Returns the cell centre { x, y } or null.
 * With depthOf(x, y) (px clear of the view edge) and preferDepth: the nearest out-of-view cell
 * at least preferDepth clear, else the out-of-view cell furthest clear (nearest on a tie).
 * clear (cells): only accept a cell whose neighbours within that many cells are walkable too, so
 * the NPC's whole body fits there (the body is wider than one grid cell). skip(x, y): refuse cells
 * it returns true for (spawns already tried).
 * avoidWalls: only accept a cell on the room's floor, clear of its wall bands (VISUAL_TOP_TILES rows
 * along the north edge, one tile along the other three). The grid has walkable cells inside those
 * bands (the north wall's collider is a strip on its south edge), and a body spawned there stalls.
 */
export function bfsOutOfView({ grid, gridBounds, start, roomBounds = null, isOutOfView, depthOf = null, preferDepth = 0, clear = 0, skip = null, avoidWalls = false, slackPx = 2 * TILE_SIZE, maxCells = 40000 }) {
    if (!grid || !gridBounds || !start || typeof isOutOfView !== 'function') return null;
    const step = gridBounds.step || PATHFINDING_STEP;
    const cols = gridBounds.cols;
    const rows = gridBounds.rows;
    const toWorld = (cx, cy) => ({ x: gridBounds.minX + cx * step + step / 2, y: gridBounds.minY + cy * step + step / 2 });
    const walkable = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols && cy < rows && grid[cy]?.[cx] === 0;
    const fits = (cx, cy) => {
        for (let dy = -clear; dy <= clear; dy++) for (let dx = -clear; dx <= clear; dx++) if (!walkable(cx + dx, cy + dy)) return false;
        return true;
    };
    const inRoom = (p) => !roomBounds || inRoomBounds(roomBounds, p.x, p.y);
    const onFloor = (p) => !avoidWalls || !roomBounds || inRoomFloor(roomBounds, p.x, p.y);
    const allowed = (p) => inRoom(p) || (Math.abs(p.x - start.x) <= slackPx && Math.abs(p.y - start.y) <= slackPx);
    const sx = Math.floor((start.x - gridBounds.minX) / step);
    const sy = Math.floor((start.y - gridBounds.minY) / step);
    if (sx < 0 || sy < 0 || sx >= cols || sy >= rows) return null;
    const seen = new Set([sy * cols + sx]);
    const queue = [[sx, sy]];
    let best = null, bestDepth = -Infinity;
    for (let qi = 0; qi < queue.length && qi < maxCells; qi++) {
        const [cx, cy] = queue[qi];
        const p = toWorld(cx, cy);
        if (walkable(cx, cy) && inRoom(p) && onFloor(p) && isOutOfView(p.x, p.y) && (!clear || fits(cx, cy)) && !(skip && skip(p.x, p.y))) {
            if (typeof depthOf !== 'function') return p;
            const d = depthOf(p.x, p.y);
            if (d >= preferDepth) return p;
            if (d > bestDepth) { best = p; bestDepth = d; }
        }
        if (qi > 0 && !walkable(cx, cy)) continue;   // the start cell may sit on a door edge
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
            const key = ny * cols + nx;
            if (seen.has(key) || !walkable(nx, ny)) continue;
            if (!allowed(toWorld(nx, ny))) continue;
            seen.add(key);
            queue.push([nx, ny]);
        }
    }
    return best;
}

/**
 * The walkable grid cell nearest (x, y) that lies on roomBounds' floor (inRoomFloor: the wall bands, where the seam pockets are, are out), or null within radiusPx.
 * A shut door or gate blocks its lane on the grid, so the nearest walkable cell to the doorway is
 * often the dead-end seam between the two rooms' walls (ca12 Camila: (308,108), walled in on both
 * sides, 6 s until the stall rule moved her). The spawn search starts from the far room's side
 * instead, where the search can reach floor.
 */
export function nearestWalkableInRoom({ grid, gridBounds, x, y, roomBounds, radiusPx = (VISUAL_TOP_TILES + 3) * TILE_SIZE, reach = null }) {
    if (!grid || !gridBounds || !roomBounds) return null;
    const step = gridBounds.step || PATHFINDING_STEP;
    const r = Math.ceil(radiusPx / step);
    const cx0 = Math.floor((x - gridBounds.minX) / step), cy0 = Math.floor((y - gridBounds.minY) / step);
    let best = null, bestD = Infinity;
    for (let cy = cy0 - r; cy <= cy0 + r; cy++) {
        for (let cx = cx0 - r; cx <= cx0 + r; cx++) {
            if (cx < 0 || cy < 0 || cx >= gridBounds.cols || cy >= gridBounds.rows || grid[cy]?.[cx] !== 0) continue;
            if (reach && !reach.has(cy * gridBounds.cols + cx)) continue;
            const px = gridBounds.minX + cx * step + step / 2, py = gridBounds.minY + cy * step + step / 2;
            if (!inRoomFloor(roomBounds, px, py)) continue;
            const d = Math.hypot(px - x, py - y);
            if (d < bestD && d <= radiusPx) { best = { x: px, y: py }; bestD = d; }
        }
    }
    return best;
}

/**
 * The walkable grid cells connected to start (8-connected, as the pathfinder moves) inside roomBounds,
 * as a Set of cy * cols + cx keys; null when there is no grid or start is off it. The start cell itself is
 * always in the set (a walker's feet can sit in a blocked cell beside a wall).
 */
export function reachableCells({ grid, gridBounds, start, roomBounds, maxCells = 40000 }) {
    if (!grid || !gridBounds || !start) return null;
    const step = gridBounds.step || PATHFINDING_STEP;
    const { cols, rows } = gridBounds;
    const sx = Math.floor((start.x - gridBounds.minX) / step), sy = Math.floor((start.y - gridBounds.minY) / step);
    if (sx < 0 || sy < 0 || sx >= cols || sy >= rows) return null;
    const seen = new Set([sy * cols + sx]);
    const queue = [[sx, sy]];
    for (let qi = 0; qi < queue.length && qi < maxCells; qi++) {
        const [cx, cy] = queue[qi];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = cx + dx, ny = cy + dy, key = ny * cols + nx;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(key) || grid[ny]?.[nx] !== 0) continue;
            if (roomBounds && !inRoomBounds(roomBounds, gridBounds.minX + nx * step + step / 2, gridBounds.minY + ny * step + step / 2)) continue;
            seen.add(key);
            queue.push([nx, ny]);
        }
    }
    return seen;
}

/**
 * Where a walker stands to open a shut door: one tile from the door centre along the line to the walker,
 * snapped to the walk grid. For a walker far off the door's axis that point can fall in the wall band and
 * snap to the void on the wrong side of the wall (test_phone_calls leaver at (8,8): no path, stall, fade in
 * place). So when the snapped point is not on roomBounds' floor, take the nearest walkable floor cell to the
 * ideal point instead. No floor cell in reach: warn and return the snapped point (the old behaviour).
 * (The same bug can also send a walker a long way round through other rooms.) The floor cell must be one
 * the walker can reach: a cabinet against the wall can fence off a small walkable pocket, which would be a
 * goal with no path, so the cells come from a flood fill (8-connected, as the pathfinder moves) from the walker.
 * snapFn is the pathfinder's nearest-walkable lookup; the result is { x, y }.
 */
export function doorApproachPoint({ door, here, snapFn, grid, gridBounds, roomBounds, warn }) {
    const gap = Math.hypot(here.x - door.x, here.y - door.y) || 1;
    const ideal = { x: door.x + (here.x - door.x) / gap * TILE_SIZE, y: door.y + (here.y - door.y) / gap * TILE_SIZE };
    const snapped = snapFn ? snapFn(ideal.x, ideal.y) : ideal;
    if (!roomBounds) return snapped;
    // null when the walker's own cell cannot be found: then floor alone is checked, as before
    const reach = reachableCells({ grid, gridBounds, start: snapFn ? snapFn(here.x, here.y) : here, roomBounds });
    const cellOf = (p) => Math.floor((p.y - gridBounds.minY) / (gridBounds.step || PATHFINDING_STEP)) * gridBounds.cols + Math.floor((p.x - gridBounds.minX) / (gridBounds.step || PATHFINDING_STEP));
    if (inRoomFloor(roomBounds, snapped.x, snapped.y) && (!reach || reach.has(cellOf(snapped)))) return snapped;
    const floor = nearestWalkableInRoom({ grid, gridBounds, x: ideal.x, y: ideal.y, roomBounds, reach });
    if (floor) return floor;
    if (warn) warn(`no floor tile near the shut door at (${Math.round(door.x)},${Math.round(door.y)}): approaching (${Math.round(snapped.x)},${Math.round(snapped.y)}) as before`);
    return snapped;
}

/**
 * Is start a pocket: a walkable region (the seam between two rooms' wall bands, behind a shut
 * door's blocked lane) that reaches the floor of none of floors? An open door joins the seam to
 * the near room, so a mouth on the far side of an obstacle is not a pocket. The search stays inside
 * the two rooms' bounds plus a doorway slack (as bfsOutOfView does), so a seam that leaks into the
 * void is still a pocket and the search is bounded by the rooms, not a cell count.
 */
export function mouthIsPocket({ grid, gridBounds, start, floors }) {
    if (!grid || !gridBounds || !start) return false;
    const step = gridBounds.step || PATHFINDING_STEP;
    const cols = gridBounds.cols, rows = gridBounds.rows;
    const sx = Math.floor((start.x - gridBounds.minX) / step), sy = Math.floor((start.y - gridBounds.minY) / step);
    if (sx < 0 || sy < 0 || sx >= cols || sy >= rows) return false;
    const list = (floors || []).filter(Boolean);
    if (!list.length) return false;
    const slack = 2 * TILE_SIZE;
    const lo = { x: Math.min(...list.map(b => b.worldX)) - slack, y: Math.min(...list.map(b => b.worldY)) - slack };
    const hi = { x: Math.max(...list.map(b => b.worldX + b.mapWidth * TILE_SIZE)) + slack, y: Math.max(...list.map(b => b.worldY + b.mapHeight * TILE_SIZE)) + slack };
    const inBox = (cx, cy) => {
        const px = gridBounds.minX + cx * step + step / 2, py = gridBounds.minY + cy * step + step / 2;
        return px >= lo.x && px <= hi.x && py >= lo.y && py <= hi.y;
    };
    const seen = new Set([sy * cols + sx]);
    const queue = [[sx, sy]];
    for (let qi = 0; qi < queue.length; qi++) {
        const [cx, cy] = queue[qi];
        const px = gridBounds.minX + cx * step + step / 2, py = gridBounds.minY + cy * step + step / 2;
        if (list.some(b => inRoomFloor(b, px, py))) return false;
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
            const key = ny * cols + nx;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(key) || grid[ny]?.[nx] !== 0 || !inBox(nx, ny)) continue;
            seen.add(key);
            queue.push([nx, ny]);
        }
    }
    return true;
}

/**
 * Doors of a room: each { sprite, props, far } from the room's own doorSprites and from
 * any loaded room's doors that lead into it, one per far room (own side first).
 */
export function doorsOfRoom(rooms, roomId) {
    const out = [];
    const seenFar = new Set();
    const add = (sprite, far) => {
        if (!far || seenFar.has(far)) return;
        seenFar.add(far);
        out.push({ sprite, props: sprite.doorProperties, far });
    };
    for (const s of rooms?.[roomId]?.doorSprites || []) {
        const p = s?.doorProperties;
        if (!p) continue;
        add(s, p.roomId === roomId ? p.connectedRoom : p.roomId);
    }
    for (const [rid, room] of Object.entries(rooms || {})) {
        if (rid === roomId) continue;
        for (const s of room?.doorSprites || []) {
            const p = s?.doorProperties;
            if (p?.connectedRoom === roomId) add(s, p.roomId);
        }
    }
    return out;
}

/** Can npcId walk through this door? A gate needs the NPC on its openFor; a plain door must be unlocked. */
export function doorUsable(door, npcId, doorGates) {
    const props = door?.props;
    if (!props) return false;
    if (doorGates?.isGate?.(door.sprite)) {
        const cfg = doorGates.groups?.get?.(props.gateKey)?.cfg;
        const openFor = cfg?.openFor || [];
        return Array.isArray(openFor) && openFor.includes(npcId);
    }
    return !props.locked;
}

/** A promise already settled at the call (npc-manager.js runs deferred speech at once). */
function settled(how) {
    const p = Promise.resolve(how);
    p.immediate = true;
    return p;
}

/**
 * Move a sprite so its body centre (feet) is at (x, y). Enables the body.
 * Phaser 3.60's body.reset() puts the body at the sprite's top-left, ignoring the body offset,
 * until the next physics step re-adds the offset. Measuring the offset from that stale body and
 * leaving it unsynced moved every spawn by the offset (live case f: (116,260) became (146,326),
 * through the lobby's south wall). So re-sync after each reset, as seating.js placeBody does.
 */
export function placeBody(sprite, x, y) {
    const body = sprite?.body;
    if (!body || typeof body.reset !== 'function') {
        sprite?.setPosition?.(x, y);
        return;
    }
    const sync = () => {
        if (typeof body.updateFromGameObject !== 'function') return;
        body.updateFromGameObject();
        body.prev?.copy?.(body.position);
        body.prevFrame?.copy?.(body.position);
        body.updateCenter?.();
    };
    body.enable = true;
    body.reset(sprite.x, sprite.y);
    sync();
    const dx = sprite.x - (body.center?.x ?? sprite.x);
    const dy = sprite.y - (body.center?.y ?? sprite.y);
    body.reset(x + dx, y + dy);
    sync();
}

// ── Environment (overridable for node tests) ────────────────────────────────

/** npc-own-rooms.js, when installed (window.npcOwnRooms). */
function ownRooms() {
    return (typeof window !== 'undefined' ? window : globalThis).npcOwnRooms || null;
}

function makeEnv(manager, env) {
    const w = typeof window !== 'undefined' ? window : {};
    const scene = () => manager?.scene || w.pathfindingManager?.scene || w.game?.scene?.manager?.scenes?.[0] || w.game?.scene?.scenes?.[0] || null;
    const base = {
        rooms: () => w.rooms || {},
        pfm: () => w.pathfindingManager || manager?.pathfindingManager || null,
        view: () => scene()?.cameras?.main?.worldView || null,
        player: () => {
            const p = w.player;
            if (!p) return null;
            return { x: p.body?.center?.x ?? p.x, y: p.body?.center?.y ?? p.y };
        },
        npcManager: () => w.npcManager || null,
        dispatcher: () => w.eventDispatcher || null,
        doorGates: () => w.doorGates || null,
        hostile: () => w.npcHostileSystem || null,
        loadRoom: (id, opts) => w.loadRoom?.(id, opts),
        preloadOn: () => w.roomPreload?.enabled?.() === true,
        isDormant: (id) => w.roomDormancy?.isNpcDormant?.(id) === true,
        openDoorForNpc: (sprite, id, o) => w.openDoorForNpc?.(sprite, id, o),
        openRoomForNpc: (sprite, id, o) => w.openRoomForNpc?.(sprite, id, o),
        requestSync: () => w.stateSync?.requestSoon?.(),
        now: () => Date.now(),
        wait: (ms) => new Promise(r => setTimeout(r, ms)),
        stopFade: (sprite) => { if (sprite) scene()?.tweens?.killTweensOf?.(sprite); },
        // extra (optional): more tweened props, e.g. { x, y } for walkOut.stepOff
        fade:(sprite, to, ms, extra = null) => new Promise((resolve) => {
            const tweens = scene()?.tweens;
            if (!sprite || !tweens?.add) { if (sprite && extra) Object.assign(sprite, extra); sprite?.setAlpha?.(to); resolve(); return; }
            tweens.killTweensOf?.(sprite);
            tweens.add({
                targets: sprite, alpha: to, duration: ms, ...(extra || {}),
                // npc-sprite-style.js adopts an outside alpha as its base: end exactly on it
                onComplete: () => { sprite.setAlpha?.(to); resolve(); }
            });
        })
    };
    return { ...base, ...(env || {}) };
}

// ── Installer ───────────────────────────────────────────────────────────────

export function installNpcWalk(manager, env = {}) {
    if (!manager || manager.walks) return manager;
    const E = makeEnv(manager, env);
    const walks = new Map();
    manager.walks = walks;
    manager._walkEnv = E;
    // npcId -> the walk-in a hide cancelled on camera, while its fade-out runs (see cancelWalk)
    const cancelledIn = new Map();

    const log = (...a) => console.log('🚶‍➡️ [npc-walk]', ...a);

    const getNpc = (id) => E.npcManager()?.getNPC?.(id) || E.npcManager()?.npcs?.get?.(id) || null;
    const roomBounds = (id) => E.pfm()?.roomBounds?.get?.(id) || null;
    const inView = (x, y, sprite) => rectInView(
        npcRectAt(x, y, sprite?.displayWidth || TILE_SIZE, sprite?.displayHeight || 2 * TILE_SIZE),
        E.view());
    // The out-of-view test and the depth preference for spawn and exit searches
    const viewOpts = (sprite) => ({
        isOutOfView: (x, y) => !inView(x, y, sprite),
        depthOf: (x, y) => viewGap(npcRectAt(x, y, sprite?.displayWidth || TILE_SIZE, sprite?.displayHeight || 2 * TILE_SIZE), E.view()),
        preferDepth: WALK_PICK_DEPTH_PX
    });
    const snap = (x, y) => E.pfm()?.findNearestWalkableWorldCell?.(x, y) || { x, y };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    /**
     * Where a door's mouth really starts a search. The snapped mouth of a shut door can sit in the wall
     * seam (a pocket: no route out). Then: far = the far room's floor beside the door (start the spawn or
     * exit search there), fadeAt = the near room's floor beside the door (a fade-in that needs no door),
     * else the mouth itself. Computed on demand, per door.
     */
    function doorStart(d, nearId) {
        const p = E.pfm();
        const nb = roomBounds(nearId), fb = roomBounds(d.far);
        const base = { grid: p?.worldGrid, gridBounds: p?.worldGridBounds };
        if (!mouthIsPocket({ ...base, start: d.mouth, floors: [nb, fb] })) return { pocket: false, far: null, fadeAt: d.mouth };
        const at = { ...base, x: d.props.worldX, y: d.props.worldY };
        return { pocket: true, far: nearestWalkableInRoom({ ...at, roomBounds: fb }), fadeAt: nearestWalkableInRoom({ ...at, roomBounds: nb }) || d.mouth };
    }
    const emit = (name, data) => E.dispatcher()?.emit?.(name, data);
    const bodyPos = (behavior) => behavior?.npcBodyPos?.()
        || { x: behavior?.sprite?.body?.center?.x ?? behavior?.sprite?.x ?? 0, y: behavior?.sprite?.body?.center?.y ?? behavior?.sprite?.y ?? 0 };
    const homeRoomOf = (id, behavior) => behavior?.homeRoomId || getNpc(id)?.roomId || behavior?.roomId || null;

    function tileToWorld(roomId, t) {
        const room = E.rooms()[roomId];
        if (!room?.position || typeof t?.x !== 'number' || typeof t?.y !== 'number') return null;
        return { x: room.position.x + t.x * TILE_SIZE, y: room.position.y + t.y * TILE_SIZE };
    }

    /** The NPC's scenario position in its home room (where a reload puts it). */
    function homeWorld(id, behavior) {
        const npc = getNpc(id);
        const pos = npc?.position;
        if (pos && pos.px !== undefined && pos.py !== undefined) return { x: pos.px, y: pos.py };
        const w = tileToWorld(homeRoomOf(id, behavior), pos);
        if (w) return w;
        const hp = behavior?.homePosition;
        return hp ? { x: hp.x, y: hp.y } : null;
    }

    /** How long a walk waits for a far room's load: see WALK_FALLBACK_MARGIN_MS. Never shorter than the plain wait. */
    function loadWaitMs(w) {
        if (!E.preloadOn?.() || w?.dir !== 'in') return WALK_LOAD_WAIT_MS;
        const left = w.timeoutMs - (E.now() - w.startedAt) - WALK_FALLBACK_MARGIN_MS;
        return Math.max(WALK_LOAD_WAIT_MS, Math.min(WALK_PREVIEW_WAIT_MS, left));
    }

    async function ensureLoaded(roomId, w) {
        const ready = () => !!E.rooms()[roomId] && !!roomBounds(roomId);
        if (ready()) return true;
        // loadRoom settles when the load is over. It resolves without a room when the server
        // refuses (403 for a room the player never unlocked): stop then, do not wait out the 3 s.
        let settled = false;
        // In a preload game the room is built as a dormant preview (a plain load would build it live and skip the
        // first-entry handshake; the walker wakes it as it crosses). Preload off: the plain speculative load, unchanged.
        const preview = !!E.preloadOn?.();
        const loadOpts = preview ? { preview: true } : { speculative: true };
        const waitMs = loadWaitMs(w);
        try { const p = E.loadRoom(roomId, loadOpts); Promise.resolve(p).catch(() => {}).then(() => { settled = true; }); } catch (e) { return false; }
        const t0 = E.now();
        while (E.now() - t0 < waitMs) {
            await E.wait(100);
            if (ready()) return true;
            if (settled) { await E.wait(0); return ready(); }
        }
        return ready();
    }

    function playerNear(door) {
        const p = E.player();
        if (!p || !door?.props) return false;
        return dist(p, { x: door.props.worldX, y: door.props.worldY }) <= PLAYER_DOOR_PX;
    }

    /** Doors of roomId, filtered to `named` (a room id) or all, ordered by distance to `from`. */
    function candidateDoors(roomId, named, from) {
        let doors = doorsOfRoom(E.rooms(), roomId);
        if (named) doors = doors.filter(d => d.far === named);
        else doors = doors.filter(d => !playerNear(d));
        if (from) doors.sort((a, b) => dist(a.props, from) - dist(b.props, from));
        return doors.map(d => ({ ...d, props: d.props, mouth: snap(d.props.worldX, d.props.worldY) }));
    }

    /**
     * true: usable by the current rule; 'hook': the door-pass hook said yes (asked afresh on
     * every plan, never cached); false: not usable, so the walk falls back to the fade.
     */
    async function doorPassable(w, d) {
        if (doorUsable(d, w.id, E.doorGates())) return true;
        if (!getNpcDoorPassHook()) return false;
        const p = d.props || {};
        const yes = await askDoorPassHook(
            { roomId: p.roomId, connectedRoom: p.connectedRoom, direction: p.direction, npcId: w.id },
            E.hookTimeoutMs ?? DOOR_PASS_HOOK_TIMEOUT_MS);
        if (yes) log(`${w.id}: door-pass hook lets the walk through the door to ${d.far}`);
        return yes ? 'hook' : false;
    }

    function openByHook(w, d) {
        if (d.props?.open) return;
        E.openDoorForNpc(d.sprite, w.id, { passedByHook: true });
    }

    /**
     * Something showed the NPC or started a new walk while a cancelled walk-in's fade-out was running: kill
     * the fade (it would end him at alpha 0 though shown) and put back the home the cancel parked.
     */
    function dropCancelledFade(id) {
        const c = cancelledIn.get(id);
        if (!c) return;
        cancelledIn.delete(id);
        const { behavior } = c.w;
        E.stopFade?.(behavior.sprite);
        behavior.sprite?.setAlpha?.(1);
        if (c.home) behavior.homePosition = c.home;
    }

    function startWalk(id, dir, opts, behavior) {
        dropCancelledFade(id);
        let resolve;
        const promise = new Promise(r => { resolve = r; });
        const w = {
            id, dir, opts: opts || {}, behavior, promise, resolve,
            startedAt: E.now(),
            timeoutMs: Number(opts?.timeoutMs) > 0 ? Number(opts.timeoutMs) : WALK_DEFAULT_TIMEOUT_MS,
            homeRoom: homeRoomOf(id, behavior),
            koAtStart: E.hostile()?.isNPCKO?.(id) === true,
            hostileAtStart: E.hostile()?.isNPCHostile?.(id) === true,
            farRoom: null, how: 'walked', phase: 'choosing', done: false
        };
        walks.set(id, w);
        behavior._walk = w;
        return w;
    }

    function endWalk(w, how) {
        if (w.done) return;
        w.done = true;
        if (walks.get(w.id) === w) walks.delete(w.id);
        if (w.behavior?._walk === w) w.behavior._walk = null;
        w.resolve(how);
    }

    function setRoom(w, roomId) {
        if (!roomId) return;
        w.behavior.roomId = roomId;
        const npc = getNpc(w.id);
        if (npc) npc.roomId = roomId;
        // A collect completion may be waiting for this NPC to reach the player's room
        try { (typeof window !== 'undefined' ? window : null)?.objectivesManager?.onNpcRoomChanged?.(w.id); } catch (_e) { /* never block a walk */ }
    }

    // ── Moving, through a closed door if need be ───────────────────────────

    function doorClosed(d) { return !!d?.props && d.props.open === false && !d.props.locked; }

    function openWalkerDoor(w) {
        const d = w.door;
        if (doorClosed(d)) E.openDoorForNpc(d.sprite, w.id);
    }

    /**
     * Walk to (x, y) with finalOpts. A closed door on the route blocks the path grid until it
     * is open, and a walker that has no path never gets close enough for the tick to open it
     * (m09 Dillard stalled 20 s): so go up to the door first, open it, then make the real move.
     */
    function goTo(w, x, y, finalOpts) {
        const { behavior } = w;
        const d = w.door;
        const here = bodyPos(behavior);
        // A shut gate (door-gates.js): the lock the door sprite reads is the far room's, so
        // doorClosed is false and the walk would head straight for a path that does not exist
        // until the gate opens. An openFor walker goes to the spot in front of the doorway first;
        // proximity opens the gate, then the real move is made (E1 R1 M2).
        const gates = E.doorGates();
        if (d?.sprite && gates?.isGate?.(d.sprite) && typeof gates.approachPoint === 'function') {
            const rooms = [behavior.roomId, w.farRoom].filter(Boolean);
            const spot = gates.approachPoint(w.id, here, rooms);
            if (spot) {
                const approach = snap(spot.x, spot.y);
                behavior.goToAndStay(approach.x, approach.y, w.opts.speed, {
                    owner: 'walk',
                    silentArrival: true,
                    onArrive: () => {
                        if (w.done) return;
                        behavior.goToAndStay(x, y, w.opts.speed, finalOpts);
                    }
                });
                return;
            }
        }
        if (doorClosed(d)) {
            const dc = { x: d.props.worldX, y: d.props.worldY };
            const gap = dist(here, dc);
            if (gap > DOOR_OPEN_PX) {
                const p = E.pfm();
                const rbs = p?.roomBounds;
                const approach = doorApproachPoint({
                    door: dc, here, snapFn: snap,
                    grid: p?.worldGrid, gridBounds: p?.worldGridBounds,
                    roomBounds: (rbs?.get && (rbs.get(roomAt(rbs, here.x, here.y)) || rbs.get(behavior.roomId))) || null,
                    warn: (m) => console.warn('🚶‍➡️ [npc-walk]', w.id, m)
                });
                behavior.goToAndStay(approach.x, approach.y, w.opts.speed, {
                    owner: 'walk',
                    silentArrival: true,
                    onArrive: () => {
                        if (w.done) return;
                        openWalkerDoor(w);
                        behavior.goToAndStay(x, y, w.opts.speed, finalOpts);
                    }
                });
                return;
            }
            openWalkerDoor(w);
        }
        behavior.goToAndStay(x, y, w.opts.speed, finalOpts);
    }

    // ── Walk-in ─────────────────────────────────────────────────────────────

    function finishIn(w, how, emitted = false) {
        if (w.done) return;
        faceOnArrival(w);
        if (!emitted) {
            const p = bodyPos(w.behavior);
            emit(`npc_arrived:${w.id}`, { npcId: w.id, x: p.x, y: p.y, owner: 'walk', walk: 'in', how });
        }
        log(`${w.id} walked in (${how})`);
        endWalk(w, how);
    }

    /** walkIn.face: turn the arrived NPC that way (idle). Not a knocked-out or hostile one. */
    function faceOnArrival(w) {
        const dir = FACE_DIRS[w.opts?.face];
        if (!dir) return;
        const hs = E.hostile();
        if (hs?.isNPCKO?.(w.id) || hs?.isNPCHostile?.(w.id)) return;
        w.behavior.direction = dir;
        w.behavior.playAnimation?.('idle', dir);
    }

    async function chooseSpawn(w, exclude = null, skipAt = null) {
        const { opts, behavior } = w;
        const near = w.homeRoom;
        const sprite = behavior.sprite;
        const from = opts.from;
        const target = w.target;
        // Spawns take the nearest out-of-view cell: a deep pick lands against the far wall, where
        // the body sticks (live cases a and f stalled 20 s). recheckSpawn covers a moving camera.
        const skip = skipAt?.length ? (x, y) => skipAt.some(c => dist(c, { x, y }) < WALK_RESPAWN_GAP_PX) : null;
        const vo = { isOutOfView: (x, y) => !inView(x, y, sprite), skip };
        // A cell whose whole body fits (the body is wider than a grid cell), else any walkable one.
        const pick = (args) => bfsOutOfView({ ...args, clear: 1, avoidWalls: true }) || bfsOutOfView({ ...args, avoidWalls: true });
        if (from && typeof from === 'object') {
            const room = from.room || near;
            if (room !== near && !(await ensureLoaded(room, w))) return null;
            const pt = tileToWorld(room, from);
            if (!pt) return null;
            const shown = inView(pt.x, pt.y, sprite);
            return { ...pt, how: shown ? 'faded' : 'walked', fade: shown, farRoom: room !== near ? room : null };
        }
        const pfm = E.pfm();
        if (from === 'offscreen') {
            const cell = target && pick({ grid: pfm?.worldGrid, gridBounds: pfm?.worldGridBounds, start: target, roomBounds: roomBounds(near), ...vo });
            return cell ? { ...cell, how: 'walked' } : null;
        }
        let doors = candidateDoors(near, typeof from === 'string' ? from : null, target).filter(d => !exclude?.has(d.far));
        if (!doors.length && skip) doors = candidateDoors(near, typeof from === 'string' ? from : null, target);   // one door: another cell behind it
        let fallback = null;
        for (const d of doors) {
            if (!fallback) fallback = d;
            const pass = await doorPassable(w, d);
            if (w.done) return null;
            if (!pass) { log(`${w.id}: door to ${d.far} not usable (locked, or a gate without the NPC)`); continue; }
            // An unlocked room the player has not opened yet is not served by GET /room (403): the
            // lockless door's ordinary handshake is what lets the server serve it, and an NPC does it
            // the way the needs system does (openRoomForNpc), so a customer can come in by the front door.
            // Only for a room the walk names (opts.from): a from-less walk-in tries the nearest door, and
            // must not open a side room the NPC never came from. loadOnly: the door stays shut here and the
            // walker opens it as it walks through (openWalkerDoor), so a cancelled walk or one with no spawn
            // cell never swings a door, and it opens with the NPC in sight. The room is granted by the
            // handshake, as for a click on the same door. A gate defined only in the far room is learned
            // after the grant (the door is then left shut), as in the needs system.
            if (pass === true && d.props?.locked === false && typeof from === 'string' && d.far === from
                && !E.rooms()[d.far] && typeof E.openRoomForNpc === 'function') {
                if (w.done) return null;
                try {
                    const r = await E.openRoomForNpc(d.sprite, w.id, { loadOnly: true });
                    if (!r?.ok && r?.why !== 'gate' && r?.why !== 'step') log(`${w.id}: could not open ${d.far} (${r?.why || 'no answer'})`);
                } catch (e) { log(`${w.id}: opening ${d.far} failed: ${e?.message || e}`); }
                if (w.done) return null;
            }
            const ok = await ensureLoaded(d.far, w);
            if (w.done) return null;
            if (!ok) { log(`${w.id}: ${d.far} did not load (refused, or not there in time)`); continue; }
            if (pass === 'hook') openByHook(w, d);
            const p2 = E.pfm();
            const farB = roomBounds(d.far);
            let cell = pick({ grid: p2?.worldGrid, gridBounds: p2?.worldGridBounds, start: d.mouth, roomBounds: farB, ...vo });
            // The snapped mouth can sit in a pocket (the seam between two walls behind a shut door's blocked lane)
            if (!cell) {
                const farSide = doorStart(d, near).far;
                if (farSide) cell = pick({ grid: p2?.worldGrid, gridBounds: p2?.worldGridBounds, start: farSide, roomBounds: farB, ...vo });
            }
            if (cell) return { ...cell, how: 'walked', farRoom: d.far, door: d };
        }
        if (fallback) { log(`${w.id}: doorway fade at the door to ${fallback.far}`); return { ...doorStart(fallback, near).fadeAt, how: 'faded', fade: true, door: fallback }; }
        return null;
    }

    function beginIn(w, spawn) {
        if (w.done) return;
        const { behavior } = w;
        const sprite = behavior.sprite;
        const target = w.target;
        if (!spawn) spawn = target ? { ...target, how: 'faded', fade: true } : null;
        if (!spawn) {   // nowhere to stand: show it where it is
            E.npcManager()?.recordNpcVisibility?.(w.id, true);
            manager.setNPCVisible(w.id, true);
            finishIn(w, 'instant');
            return;
        }
        w.farRoom = spawn.farRoom || null;
        w.how = spawn.how;
        w.triedAt = [{ x: spawn.x, y: spawn.y }];
        w.door = spawn.door || null;
        if (w.farRoom) behavior._ensureWallCollidersFor?.([w.farRoom]);
        manager.setNPCVisible(w.id, true);
        placeBody(sprite, spawn.x, spawn.y);
        setRoom(w, roomAt(E.pfm()?.roomBounds, spawn.x, spawn.y) || w.homeRoom);
        behavior.updateDepth?.();
        if (spawn.fade) {
            sprite.setAlpha?.(0);
            E.fade(sprite, 1, WALK_FADE_MS);
        }
        if (!target || dist(spawn, target) < 4) {
            if (target) behavior.homePosition = { x: target.x, y: target.y };   // see onTimeout
            finishIn(w, w.how);
            return;
        }
        w.phase = 'walking';
        w.resume = () => goTo(w, target.x, target.y, inGoOpts(w));
        w.resume();
    }

    /**
     * The camera follows the player, so a spawn cell picked out of view can be in view by the
     * time the NPC is shown. Look again just before showing: pick again (twice), then fade in
     * at the doorway (or the cell) rather than let the NPC pop.
     */
    async function recheckSpawn(w, spawn) {
        const sprite = w.behavior.sprite;
        for (let i = 0; spawn && spawn.how === 'walked' && !spawn.fade && inView(spawn.x, spawn.y, sprite); i++) {
            if (i >= 2) {
                log(`${w.id}: spawn cell came into view, fading in at the doorway`);
                const at = (spawn.door && doorStart(spawn.door, w.homeRoom).fadeAt) || spawn;
                return { ...at, how: 'faded', fade: true, farRoom: spawn.farRoom || null, door: spawn.door || null };
            }
            log(`${w.id}: spawn cell came into view, choosing again (${i + 1})`);
            spawn = await chooseSpawn(w);
            if (w.done) return null;
        }
        return spawn;
    }

    function inGoOpts(w) {
        return {
            owner: 'walk',
            arrivalData: { walk: 'in', how: w.how },
            arriveWithin: WALK_ARRIVE_PX,
            onArrive: () => finishIn(w, w.how, true)
        };
    }

    function walkNPCIn(id, opts = {}) {
        opts = (opts && typeof opts === 'object') ? opts : {};
        ownRooms()?.release?.(id, 'walk_in');   // an offstage guest (npc-own-rooms.js) walks in from out of view
        const behavior = manager.behaviors?.get?.(id);
        const sprite = behavior?.sprite;
        const nm = E.npcManager();
        const cur = walks.get(id);
        if (cur?.dir === 'in') return cur.promise;
        const home = homeRoomOf(id, behavior);
        if (!behavior || !sprite || !E.rooms()[home]) {
            manager.setNPCVisible(id, true);
            emit(`npc_arrived:${id}`, { npcId: id, owner: 'walk', walk: 'in', how: 'instant' });
            return settled('instant');
        }
        const target = opts.to ? tileToWorld(home, opts.to) : homeWorld(id, behavior);
        if (cur?.dir === 'out') {
            // Turn back: cancel the walk-out and walk back to `to`
            behavior.cancelMove?.();
            endWalk(cur, 'cancelled');
            nm?.recordNpcVisibility?.(id, true);
            E.fade(sprite, 1, WALK_FADE_MS / 2);   // stops a fade-out already running
            const w = startWalk(id, 'in', opts, behavior);
            w.target = target;
            w.phase = 'walking';
            if (!target) { finishIn(w, 'walked'); return w.promise; }
            behavior.goToAndStay(target.x, target.y, opts.speed, {
                owner: 'walk', arrivalData: { walk: 'in', how: 'walked' }, arriveWithin: WALK_ARRIVE_PX, onArrive: () => finishIn(w, 'walked', true)
            });
            return w.promise;
        }
        if (sprite.visible && !nm?.isHiddenByMapping?.(id) && getNpc(id)?.isVisible !== false) {
            // Already on screen, usually from a walk-in the page reload cut short (the visible record is
            // saved at the trigger, so the NPC is restored standing at its position). A chain that waits
            // for npc_arrived (m05 vault: arrival sets vault_walkin_done, then the forced chat) would
            // never start, so a walk-in that asks for it (arriveIfPresent) reports the arrival at once.
            if (opts.arriveIfPresent === true && !cur) {
                const p = bodyPos(behavior);
                emit(`npc_arrived:${id}`, { npcId: id, x: p.x, y: p.y, owner: 'walk', walk: 'in', how: 'already' });
            }
            return settled('already');
        }
        const w = startWalk(id, 'in', opts, behavior);
        w.target = target;
        // Recorded at the trigger (a reload mid-walk shows the NPC at its position); the
        // sprite stays hidden until the spawn is chosen
        nm?.recordNpcVisibility?.(id, true, { persistOnly: true });
        E.requestSync();
        chooseSpawn(w)
            .then(spawn => recheckSpawn(w, spawn))
            .then(spawn => { if (!w.done) beginIn(w, spawn); })
            .catch(e => { console.warn(`⚠️ walkIn ${id}: spawn search failed`, e); beginIn(w, null); });
        return w.promise;
    }

    // ── Walk-out ────────────────────────────────────────────────────────────

    function hideAndHome(w, how) {
        if (w.done) return;
        const { behavior, id } = w;
        const sprite = behavior.sprite;
        behavior.cancelMove?.();
        const home = homeWorld(id, behavior);
        if (home && sprite) placeBody(sprite, home.x, home.y);
        manager.setNPCVisible(id, false);   // records hidden in full, body off
        if (sprite?.body) sprite.body.enable = false;
        setRoom(w, w.homeRoom);
        if (home) behavior.homePosition = { x: home.x, y: home.y };
        const to = w.farRoom || (typeof w.opts.to === 'string' ? w.opts.to : null);
        log(`${id} walked out (${how})`);
        endWalk(w, how);
        emit(`npc_left:${id}`, { npcId: id, to, how });
    }

    /** Body back at home, in its home room, as hideAndHome leaves it (a cancelled walk-in stops mid path, in the spawn room). */
    function sendHome(w) {
        const { behavior, id } = w;
        const home = homeWorld(id, behavior);
        if (home && behavior.sprite) placeBody(behavior.sprite, home.x, home.y);
        setRoom(w, w.homeRoom);
        if (home) behavior.homePosition = { x: home.x, y: home.y };
    }

    /** The fade of a walk-in cancelled on camera is over: hide it, unless something showed it or started a walk meanwhile. */
    function finishCancelledIn(w) {
        const { behavior, id } = w;
        if (cancelledIn.get(id)?.w !== w) return;   // killed: something showed him or started a walk
        cancelledIn.delete(id);
        if (walks.has(id) || !E.npcManager()?.isHiddenByMapping?.(id)) return;
        manager.setNPCVisible(id, false);
        if (behavior.sprite?.body) behavior.sprite.body.enable = false;
        sendHome(w);
    }

    function fadeOutAndEnd(w, how) {
        if (w.done || w.phase === 'fading') return;
        w.phase = 'fading';
        w.fadingAt = E.now();
        const sprite = w.behavior.sprite;
        const p = bodyPos(w.behavior);
        if (!inView(p.x, p.y, sprite)) {
            // Nobody sees it go. A walker already through its door (or anywhere, for 'offscreen')
            // left by walking, exactly as the tick's early end would have reported it.
            const past = w.anyOutOfView || (w.farRoom && inRoomBounds(roomBounds(w.farRoom), p.x, p.y));
            hideAndHome(w, past && w.how === 'walked' ? 'walked' : how);
            return;
        }
        w.behavior.cancelMove?.();
        // The tick runs every 50 ms: a KO or a punch can land after the last tick and before the fade ends
        E.fade(sprite, 0, WALK_FADE_MS).then(() => { if (!endIfDownOrHostile(w)) hideAndHome(w, how); });
    }

    /** Over, or fading out (a hide cut the walk while an async exit search was running): start nothing more. */
    const stopped = (w) => w.done || w.phase === 'fading';

    /**
     * walkOut openDoor: the lockless-door handshake for an unloaded far room (the walk-in's step in chooseSpawn).
     * Refuses a door locked for the player, a gate or one the hook alone lets through: nothing opens that the
     * player could not open by a click. Failures are logged. True when refused (a gate the far room adopted included):
     * the door stays shut, so the caller fades in the doorway at once. The player mid-open is not a refusal.
     */
    async function handshakeDoor(w, d) {
        if (d?.props?.locked !== false || E.rooms()[d.far] || typeof E.openRoomForNpc !== 'function') return;
        try {
            const r = await E.openRoomForNpc(d.sprite, w.id, { loadOnly: true });
            if (r?.ok) return false;
            log(`${w.id}: walk-out could not open ${d.far} (${r?.why || 'no answer'})`);
            return r?.why !== 'player_pending';
        } catch (e) { log(`${w.id}: walk-out opening ${d.far} failed: ${e?.message || e}`); return true; }
    }

    /** The usable, unlocked door from near to room after the handshake, or null (today's behaviour then). */
    async function openDoorTo(w, near, room, here) {
        const d = candidateDoors(near, room, here)[0];
        if (!d) { log(`${w.id}: walk-out openDoor: no door from ${near} to ${room}`); return null; }
        const pass = await doorPassable(w, d);
        if (stopped(w)) return null;
        if (pass !== true || d.props?.locked !== false) { log(`${w.id}: walk-out openDoor: door to ${room} not usable (locked or gated)`); return null; }
        const refused = await handshakeDoor(w, d);
        return { ...d, refused };
    }

    async function chooseExit(w, ov = {}) {
        const { opts, behavior } = w;
        const near = ov.near || behavior.roomId || w.homeRoom;
        const sprite = behavior.sprite;
        const to = ov.ignoreTo ? undefined : opts.to;
        const here = ov.here || bodyPos(behavior);
        const vo = viewOpts(sprite);
        if (to && typeof to === 'object') {
            const room = to.room || near;
            // openDoor: true (opt-in) — a tile in a room next door goes by the connecting door: the walker's
            // own handshake (openRoomForNpc, loadOnly, as the walk-in) lets the server serve a lockless room
            // the player has not opened yet, then goTo walks to the door, opens it and carries on.
            let viaDoor = null;
            if (room !== near && opts.openDoor === true) {
                viaDoor = await openDoorTo(w, near, room, here);
                if (stopped(w)) return null;
            }
            if (room !== near && (viaDoor?.refused || !(await ensureLoaded(room, w)))) {
                if (stopped(w)) return null;
                // A keyed walk whose door is usable but whose room did not load: walk to the door and fade
                // in the doorway (the string-`to` fallback), never in place on camera.
                return viaDoor ? { ...doorStart(viaDoor, near).fadeAt, how: 'faded', door: null } : { fadeInPlace: true };
            }
            const pt = tileToWorld(room, to);
            return pt ? { ...pt, how: 'walked', farRoom: room !== near ? room : null, handover: !!opts.endInView, door: viaDoor } : { fadeInPlace: true };
        }
        const pfm = E.pfm();
        if (to === 'offscreen') {
            const cell = bfsOutOfView({ grid: pfm?.worldGrid, gridBounds: pfm?.worldGridBounds, start: here, roomBounds: roomBounds(near), ...vo });
            return cell ? { ...cell, how: 'walked', anyOutOfView: true } : { fadeInPlace: true };
        }
        const doors = candidateDoors(near, typeof to === 'string' ? to : null, here).filter(d => !ov.exclude?.has(d.far));
        let fallback = null;
        for (const d of doors) {
            if (!fallback) fallback = d;
            const pass = await doorPassable(w, d);
            if (stopped(w)) return null;
            if (!pass) continue;
            // openDoor: true and a named room the player has not opened: the walker's handshake first
            if (opts.openDoor === true && pass === true && typeof to === 'string' && d.far === to) {
                const refused = await handshakeDoor(w, d);
                if (stopped(w)) return null;
                if (refused) return { ...doorStart(d, near).fadeAt, how: 'faded', door: null };
            }
            const ok = await ensureLoaded(d.far, w);
            if (stopped(w)) return null;
            if (!ok) continue;
            if (pass === 'hook') openByHook(w, d);
            const p2 = E.pfm();
            // Floor cells only, as the walk-in spawn search (chooseSpawn pick): from the seam beside a shut door the
            // search can climb the far room's wall band to a walkable cell no body can reach (goto-floor R1 live
            // trace: she opened the door, then stalled for good on a goal in the store's north wall).
            const search = (start) => {
                const args = { grid: p2?.worldGrid, gridBounds: p2?.worldGridBounds, start, roomBounds: roomBounds(d.far), avoidWalls: true, ...vo };
                return bfsOutOfView({ ...args, clear: 1 }) || bfsOutOfView(args);
            };
            let cell = search(d.mouth);
            let ds = null;   // doorStart only when the mouth finds nothing
            if (!cell) { ds = doorStart(d, near); cell = ds.far && search(ds.far); }
            if (cell) return { ...cell, how: 'walked', farRoom: d.far, door: d };
            // The far room is all in view: walk through the door and fade there
            return { ...(ds || doorStart(d, near)).fadeAt, how: 'faded', farRoom: null, door: d };
        }
        if (fallback) return { ...doorStart(fallback, near).fadeAt, how: 'faded', door: fallback };
        return { fadeInPlace: true };
    }

    function beginOut(w, exit) {
        if (stopped(w) || !exit) return;
        if (exit.fadeInPlace) { fadeOutAndEnd(w, 'faded'); return; }
        startOutLeg(w, exit);
    }

    function startOutLeg(w, exit) {
        const { behavior } = w;
        w.farRoom = exit.farRoom || null;
        w.how = exit.how;
        w.door = exit.door || null;
        w.anyOutOfView = !!exit.anyOutOfView;
        w.handover = !!exit.handover;   // only the leg to the authored tile: a re-planned exit is an ordinary one
        if (w.farRoom) behavior._ensureWallCollidersFor?.([w.farRoom]);
        w.phase = 'walking';
        w.lastPos = null;
        goTo(w, exit.x, exit.y, {
            owner: 'walk',
            silentArrival: true,
            arriveWithin: WALK_ARRIVE_PX,
            onArrive: () => onOutArrive(w)
        });
    }

    /** The camera follows the player, so the exit cell planned out of view may be in view now. */
    function onOutArrive(w) {
        if (w.done) return;
        const p = bodyPos(w.behavior);
        // Judged on arrival: if nobody will take over (the phase moved on meanwhile), he leaves as usual
        if (w.handover && E.npcManager()?.callConditionHolds?.(w.opts.endInView) !== false) { hideAndHome(w, 'handover'); return; }
        if (w.how === 'faded' || !inView(p.x, p.y, w.behavior.sprite)) { fadeOutAndEnd(w, w.how); return; }
        replanOut(w);
    }

    /**
     * Another out-of-view cell, nearest first: in the room the walker stands in, then through
     * that room's other doors (never back into the room it left). Fades, reporting 'faded',
     * only when none can be reached.
     */
    async function replanOut(w) {
        if (w.done) return;
        w.replans = (w.replans || 0) + 1;
        w.phase = 'replanning';
        if (w.replans <= WALK_MAX_REPLANS) {
            const { behavior } = w;
            const sprite = behavior.sprite;
            const p = bodyPos(behavior);
            const room = roomAt(E.pfm()?.roomBounds, p.x, p.y) || behavior.roomId || w.homeRoom;
            const pfm = E.pfm();
            const cell = bfsOutOfView({ grid: pfm?.worldGrid, gridBounds: pfm?.worldGridBounds, start: p, roomBounds: roomBounds(room), ...viewOpts(sprite) });
            if (cell && dist(cell, p) > 8) {
                log(`${w.id}: exit cell in view on arrival, re-planning to another out of view (${w.replans})`);
                startOutLeg(w, { ...cell, how: 'walked', farRoom: room !== w.homeRoom ? room : w.farRoom, anyOutOfView: room === w.homeRoom && !w.farRoom, door: null });
                return;
            }
            const exit = await chooseExit(w, { near: room, here: p, exclude: new Set(room !== w.homeRoom ? [w.homeRoom] : []), ignoreTo: true });
            if (stopped(w)) return;
            if (exit && !exit.fadeInPlace && exit.how === 'walked') {
                log(`${w.id}: re-planning through the door to ${exit.farRoom} (${w.replans})`);
                startOutLeg(w, exit);
                return;
            }
        }
        w.phase = 'walking';
        fadeOutAndEnd(w, 'faded');
    }

    // ── walkOut.stepOff: walk to the edge, then step off it while fading ──

    function stepOffOpts(opts) {
        const s = opts?.stepOff;
        return s && typeof s === 'object' ? s : null;
    }

    function beginStepOff(w) {
        const { behavior, id } = w;
        w.stepOff = stepOffOpts(w.opts);
        const to = w.opts.to;
        const target = (to && typeof to === 'object') ? tileToWorld(to.room || w.homeRoom, to) : homeWorld(id, behavior);
        const here = bodyPos(behavior);
        if (!inView(here.x, here.y, behavior.sprite)) { hideAndHome(w, 'walked'); return; }   // nobody sees it go
        if (!target || dist(here, target) <= WALK_ARRIVE_PX) { stepOffNow(w); return; }
        w.how = 'walked';
        w.phase = 'walking';
        w.lastPos = null;
        goTo(w, target.x, target.y, { owner: 'walk', silentArrival: true, arriveWithin: WALK_ARRIVE_PX, onArrive: () => stepOffNow(w) });
    }

    function stepOffNow(w) {
        if (stopped(w)) return;
        const { behavior } = w;
        const sprite = behavior.sprite;
        behavior.cancelMove?.();
        const p = bodyPos(behavior);
        if (!sprite?.visible || !inView(p.x, p.y, sprite)) { hideAndHome(w, 'walked'); return; }
        const dx = Number(w.stepOff.dx) || 0, dy = Number(w.stepOff.dy) || 0;
        const ms = Number(w.stepOff.ms) > 0 ? Number(w.stepOff.ms) : WALK_FADE_MS;
        w.phase = 'fading';
        w.fadingAt = E.now();
        w.stepFrom = { x: p.x, y: p.y };   // where it goes back to if it is knocked out or turns mid step
        if (sprite.body) sprite.body.enable = false;   // the edge's collider must not hold it back
        if ((dx || dy) && typeof behavior.calculateDirection === 'function') behavior.direction = behavior.calculateDirection(dx, dy);
        if (dx || dy) behavior.playAnimation?.('walk', behavior.direction);
        E.fade(sprite, 0, ms, { x: sprite.x + dx, y: sprite.y + dy }).then(() => { if (!endIfDownOrHostile(w)) hideAndHome(w, 'walked'); });
    }

    function walkNPCOut(id, opts = {}) {
        opts = (opts && typeof opts === 'object') ? opts : {};
        // Offstage in an own room: already out of sight, so hidden at once (a 'noop' would lose the walkOut)
        if (ownRooms()?.isOffstage?.(id)) {
            const rec = ownRooms().release(id, 'walk_out');
            manager.setNPCVisible(id, false);
            emit(`npc_left_own_room:${id}`, { npcId: id, roomId: rec?.roomId ?? null, how: 'instant' });
            emit(`npc_left:${id}`, { npcId: id, to: typeof opts.to === 'string' ? opts.to : null, how: 'instant' });
            return settled('instant');
        }
        ownRooms()?.release?.(id, 'walk_out');   // approaching or stepping out: walk out from where they stand
        const behavior = manager.behaviors?.get?.(id);
        const sprite = behavior?.sprite;
        const nm = E.npcManager();
        const cur = walks.get(id);
        if (cur?.dir === 'out') {
            // Attacked since this walk-out began: mappings run inside the punch, before the tick ends the
            // walk. Returning it would lose this walkOut, so end it here and take the hostile away below.
            const turned = !cur.hostileAtStart && E.hostile()?.isNPCHostile?.(id) && !E.hostile()?.isNPCKO?.(id);
            if (!turned || !endIfDownOrHostile(cur)) return cur.promise;
        }
        if (cur?.dir === 'in') {
            behavior?.cancelMove?.();
            endWalk(cur, 'cancelled');
        }
        const home = homeRoomOf(id, behavior);
        // An NPC in a dormant preview room is, in a plain game, an NPC in an unloaded room: hidden at once.
        // Walking it out would open a door and wake the room early (preload must not change that).
        const instantWhy = !behavior ? 'no behaviour' : !sprite ? 'no sprite' : !E.rooms()[home] ? `home room ${home} not loaded`
            : (cur?.dir === 'in' && !sprite.visible) ? 'walk-in not shown yet' : E.isDormant?.(id) ? 'dormant room' : null;
        if (instantWhy) {
            const p = sprite ? bodyPos(behavior) : null;
            if (instantWhy === 'dormant room' && sprite.visible && p && inView(p.x, p.y, sprite)) {
                // m01 R6 (C): never blink out in place on screen. A dormant walker on camera fades
                // where it stands: still no door opened and no room woken.
                log(`${id}: walk-out on camera from a dormant room, fading in place`);
                const w = startWalk(id, 'out', opts, behavior);
                nm?.recordNpcVisibility?.(id, false, { persistOnly: true });
                E.requestSync();
                fadeOutAndEnd(w, 'faded');
                return w.promise;
            }
            log(`${id}: walk-out hidden at once (${instantWhy})`);
            manager.setNPCVisible(id, false);
            emit(`npc_left:${id}`, { npcId: id, to: typeof opts.to === 'string' ? opts.to : null, how: 'instant' });
            return settled('instant');
        }
        if (!cur && (!sprite.visible || nm?.isHiddenByMapping?.(id))) return settled('noop');
        const w = startWalk(id, 'out', opts, behavior);
        // Saved hidden at the trigger; entry.isVisible stays true until the NPC is hidden
        nm?.recordNpcVisibility?.(id, false, { persistOnly: true });
        E.requestSync();
        const hs = E.hostile();
        if (hs?.isNPCHostile?.(id) && !hs?.isNPCKO?.(id)) {   // chase logic owns a hostile: fade in place
            fadeOutAndEnd(w, 'faded');
            return w.promise;
        }
        if (stepOffOpts(opts)) { beginStepOff(w); return w.promise; }
        chooseExit(w)
            .then(exit => beginOut(w, exit))
            .catch(e => { console.warn(`⚠️ walkOut ${id}: exit search failed`, e); fadeOutAndEnd(w, 'faded'); });
        return w.promise;
    }

    // ── Tick ────────────────────────────────────────────────────────────────

    function openDoorsNear(w) {
        const p = bodyPos(w.behavior);
        const rooms = E.rooms();
        for (const rid of new Set([w.behavior.roomId, w.farRoom, w.homeRoom])) {
            for (const s of rooms[rid]?.doorSprites || []) {
                const props = s?.doorProperties;
                if (!props || props.open || props.locked || s.active === false) continue;
                if (E.doorGates()?.isGate?.(s)) continue;
                if (dist(p, { x: props.worldX, y: props.worldY }) > DOOR_OPEN_PX) continue;
                E.openDoorForNpc(s, w.id);
            }
        }
    }

    /**
     * m01 R6 (B): a walk-in whose NPC a mapping has hidden since it started. Its body is off, so it
     * stalls, and the stall or timeout used to show it at the target and report npc_arrived: the
     * walker (and its held line) came back wherever the player had gone. End it 'cancelled' instead.
     * Walk-ins only: a walk-out records hidden at its trigger, so this is true during every walk-out.
     */
    function cancelIfHiddenIn(w) {
        if (w.dir !== 'in' || !E.npcManager()?.isHiddenByMapping?.(w.id)) return false;
        log(`${w.id}: walk-in hidden by a mapping, cancelled (no arrival)`);
        w.behavior.cancelMove?.();
        sendHome(w);
        endWalk(w, 'cancelled');
        return true;
    }

    /**
     * Stop an NPC's walk because a mapping hides it (npc-manager setVisible false). In: cancelled, no
     * npc_arrived. Out: npc_left still fires; on camera it fades where it stands, so it never blinks out.
     * Returns 'cancelled' | 'fading' | 'left' | null (no walk). After 'fading' the fade hides the NPC.
     */
    function cancelWalk(id) {
        const w = walks.get(id);
        if (!w && cancelledIn.has(id)) return 'fading';   // a second hide mid-fade must not blink him out
        if (!w || w.done) return null;
        const sprite = w.behavior.sprite;
        const p = bodyPos(w.behavior);
        const hs = E.hostile();
        // A hostile is hidden at once: setNPCVisible(false) calls off its attack and wind-up, and a fade would let them land
        const hostile = !!(hs?.isNPCHostile?.(id) && !hs?.isNPCKO?.(id));
        const onCamera = !hostile && sprite?.visible && inView(p.x, p.y, sprite);
        if (w.dir === 'in') {
            w.behavior.cancelMove?.();
            endWalk(w, 'cancelled');   // no arrival, and the held line is dropped
            if (onCamera) {
                log(`${id}: walk-in cancelled by a hide on camera (no arrival), fading out`);
                E.npcManager()?.recordNpcVisibility?.(id, false, { persistOnly: true });
                E.requestSync();
                // Park his home where he stands until sendHome, or the home push turns him round to walk while he fades
                const home = w.behavior.homePosition ? { ...w.behavior.homePosition } : null;
                w.behavior.homePosition = { x: p.x, y: p.y };
                cancelledIn.set(id, { w, home });
                E.fade(sprite, 0, WALK_FADE_MS).then(() => finishCancelledIn(w));
                return 'fading';
            }
            log(`${id}: walk-in cancelled by a hide (no arrival)`);
            sendHome(w);   // the caller hides it
            return 'cancelled';
        }
        if (hostile) {
            log(`${id}: walk-out cut short by a hide on a hostile, hidden at once`);
            hideAndHome(w, w.how === 'walked' ? 'walked' : 'faded');
            return 'left';
        }
        w.hideAsked = true;
        if (w.phase === 'fading') return 'fading';
        if (onCamera && w.stepOff) { log(`${id}: hide asked mid step-off, the step goes on`); return 'fading'; }
        if (onCamera) {
            log(`${id}: walk-out cut short by a hide, fading where it stands`);
            w.behavior.cancelMove?.();
            fadeOutAndEnd(w, 'faded');
            return 'fading';
        }
        log(`${id}: walk-out cut short by a hide, out of view`);
        hideAndHome(w, w.how === 'walked' ? 'walked' : 'faded');
        return 'left';
    }

    function onTimeout(w) {
        const { behavior } = w;
        const sprite = behavior.sprite;
        log(`${w.id}: walk-${w.dir} timed out after ${w.timeoutMs} ms`);
        if (cancelIfHiddenIn(w)) return;
        if (w.dir === 'out' && w.stepOff) { stepOffNow(w); return; }
        if (w.dir === 'out') { behavior.cancelMove?.(); w.phase = 'timeout'; fadeOutAndEnd(w, 'faded'); return; }
        behavior.cancelMove?.();
        if (w.phase === 'choosing') manager.setNPCVisible(w.id, true);
        const t = w.target;
        if (!t) { finishIn(w, 'instant'); return; }
        const shown = inView(t.x, t.y, sprite);
        placeBody(sprite, t.x, t.y);
        setRoom(w, w.homeRoom);
        behavior.homePosition = { x: t.x, y: t.y };   // as goToAndStay does on arrival: the home push must not drag him back
        if (shown) { sprite.setAlpha?.(0); E.fade(sprite, 1, WALK_FADE_MS); }
        finishIn(w, shown ? 'faded' : 'instant');
    }

    /**
     * No movement for WALK_STALL_MS: re-plan, then try the next door, and only then the fade
     * (the timeout). Out: another exit cell or door (replanOut). In: re-issue the move (this
     * opens a closed door on the route), then, still out of view, spawn at another door.
     */
    async function onStall(w) {
        w.stalls = (w.stalls || 0) + 1;
        const { behavior } = w;
        const p = bodyPos(behavior);
        log(`${w.id}: no progress for ${WALK_STALL_MS} ms (stall ${w.stalls}), re-planning`);
        if (cancelIfHiddenIn(w)) return;
        if (w.dir === 'out' && w.stepOff) { stepOffNow(w); return; }   // short of the edge: step off from here
        if (w.dir === 'out') { behavior.cancelMove?.(); replanOut(w); return; }
        if (w.stalls === 1 && w.resume) { behavior.cancelMove?.(); openWalkerDoor(w); w.resume(); return; }
        if (w.stalls <= 3 && w.how === 'walked' && !inView(p.x, p.y, behavior.sprite)) {
            // Still unseen: spawn again at the next clear out-of-view cell (another door first, else
            // another cell behind the same one), and fade only when none is left.
            const tried = (w.triedFar ||= new Set());
            if (w.door) tried.add(w.door.far);
            (w.triedAt ||= []).push({ x: p.x, y: p.y });
            w.phase = 'replanning';
            const spawn = await chooseSpawn(w, tried, w.triedAt);
            if (w.done) return;
            if (spawn && spawn.how === 'walked' && !inView(spawn.x, spawn.y, behavior.sprite)
                && !w.triedAt.some(c => dist(c, spawn) < WALK_RESPAWN_GAP_PX)) {
                w.triedAt.push({ x: spawn.x, y: spawn.y });
                behavior.cancelMove?.();
                w.farRoom = spawn.farRoom || null;
                w.door = spawn.door || null;
                if (w.farRoom) behavior._ensureWallCollidersFor?.([w.farRoom]);
                placeBody(behavior.sprite, spawn.x, spawn.y);
                w.phase = 'walking';
                w.lastPos = null;
                w.resume = () => goTo(w, w.target.x, w.target.y, inGoOpts(w));
                w.resume();
                return;
            }
            w.phase = 'walking';
        }
        onTimeout(w);   // the fade, reported as 'faded'
    }

    /**
     * A walker held still by the player's body (parked on its path) re-plans round the player
     * after WALK_PLAYER_BLOCK_MS instead of waiting out the stall timer: otherwise the player's
     * next tap lands on the visitor. The player's tile is avoided by the search; nobody passes
     * through the player. Rate limited to one re-plan per WALK_PLAYER_BLOCK_MS and WALK_PLAYER_REPATH_MAX per walk.
     */
    /** Only a walker walking normally is re-pathed: not a hostile, KO'd, staggered or fighting one,
     *  not one already handled by the hold-for-detour or backing off a non-player blocker. */
    function canRepathRound(w, b) {
        if ((w.playerRepaths || 0) >= WALK_PLAYER_REPATH_MAX) return false;
        if (b.currentState !== 'patrol' || b._moveOwner !== 'walk') return false;
        const hs = E.hostile();
        if (hs?.isNPCHostile?.(w.id) || hs?.isNPCKO?.(w.id)) return false;
        if (window.npcCombat?.isStaggered?.(w.id)) return false;
        if (b._playerDetour && !b._playerDetour.failed) return false;   // _holdForPlayerDetour has it
        if (b._avoid) return false;                                      // backing off or squeezing past an NPC
        return true;
    }

    function watchPlayerBlock(w, here, now) {
        const b = w.behavior;
        const pl = E.player();
        const moving = b?.currentPath?.length > 0 || b?.pathFollowingActive;
        if (!pl || !moving || !canRepathRound(w, b) || typeof b.repathAroundPlayer !== 'function' || dist(here, pl) > WALK_PLAYER_BLOCK_PX) { w.blockRef = null; return; }
        if (!w.blockRef || dist(here, w.blockRef.pos) > 3) { w.blockRef = { pos: here, since: now }; return; }
        if (now - w.blockRef.since < WALK_PLAYER_BLOCK_MS) return;
        w.blockRef.since = now;
        w.playerRepaths = (w.playerRepaths || 0) + 1;
        log(`${w.id}: held by the player for ${WALK_PLAYER_BLOCK_MS} ms, re-pathing round them (${w.playerRepaths})`);
        b.repathAroundPlayer();
    }

    /**
     * Knocked out mid walk: the walk is over and the body stays where it fell. Without this the
     * still body reads as a stall, and the walk fades it away and reports npc_left. The same for a
     * walker that is attacked and turns on the player: the chase owns it from here, and it must not
     * fade out of the fight or be placed at a walk-in's target. Not for a walk authored on an NPC
     * already in that state, nor once a mapping has asked for the hide. A walk already ended (by the
     * tick, in the frame the fade finished) counts as ended here, so it is not ended twice.
     */
    function endIfDownOrHostile(w) {
        if (w.done) return true;
        if (w.koAtStart || w.hideAsked) return false;
        const hs = E.hostile();
        const how = hs?.isNPCKO?.(w.id) === true ? 'ko'
            : (!w.hostileAtStart && hs?.isNPCHostile?.(w.id) === true ? 'hostile' : null);
        if (!how) return false;
        const { behavior, id } = w;
        const sprite = behavior.sprite;
        if (!sprite?.visible) return false;
        E.stopFade?.(sprite);
        sprite.setAlpha?.(1);
        // Mid step-off the body is off and part way over the edge: back to the edge, body on
        if (w.stepFrom) placeBody(sprite, w.stepFrom.x, w.stepFrom.y);
        if (how === 'hostile') {
            // Drop the walk's move, or the leash is measured from its exit cell and he walks on there
            // when he gives up. His home is where he stands, in the room he is in, so the leash and the
            // walk back after the fight stay here. homePosition.roomId is read by _chasePost; a
            // later home replaces it: an arrival names the room it ended in, and a home set by a walk has
            // none, being in his scenario room (or, for a walk-in cancelled on camera, only while he fades).
            behavior.cancelMove?.();
            const p = bodyPos(behavior);
            behavior.homePosition = { x: p.x, y: p.y, roomId: behavior.roomId || w.homeRoom };
            behavior._chaseAnchor = null;
        } else {
            // No cancelMove: it plays the idle animation over the fall. A KO'd NPC does not move anyway.
            behavior._moveOnArrive = null;
            behavior._moveId = null;
        }
        // A walk-out recorded it hidden at the trigger: a reload must find the body. A walk-in recorded it
        // shown already; the KO path records it anyway, as it always has.
        if (how === 'ko' || w.dir === 'out') {
            E.npcManager()?.recordNpcVisibility?.(id, true, { persistOnly: true });
            E.requestSync();
        }
        log(`${id}: ${how} mid walk-${w.dir}, the walk ends here`);
        endWalk(w, how);
        return true;
    }

    // only: while the player is on the VM (npc-behavior.js update), the set of walk ids that may
    // tick. Any other walk is frozen, so its stall clock must not run either: a stall would
    // respawn it and a timeout would end it with npc_arrived. null = every walk (normal play).
    function tick(_time, _playerPos, only = null) {
        if (!walks.size) return;
        const now = E.now();
        for (const w of [...walks.values()]) {
            if (w.done) continue;
            if (only && !only.has(w.id)) continue;
            if (endIfDownOrHostile(w)) continue;
            // The timeout skips a fading walk (the fade ends it). If the fade never resolves (its
            // sprite or tween went away), end the walk here so it cannot stay in the walks map for good.
            if (w.phase === 'fading') {
                if (w.fadingAt != null && now - w.fadingAt > WALK_FADE_MS + WALK_FADE_STUCK_MS) hideAndHome(w, w.how);
                continue;
            }
            if (now - w.startedAt > w.timeoutMs) { onTimeout(w); continue; }
            if (w.phase !== 'walking') continue;
            openDoorsNear(w);
            const here = bodyPos(w.behavior);
            watchPlayerBlock(w, here, now);
            if (!w.lastPos || dist(here, w.lastPos) > 3) { w.lastPos = here; w.lastMoveAt = now; }
            else if (now - w.lastMoveAt > WALK_STALL_MS) { w.lastMoveAt = now; onStall(w); continue; }
            if (w.dir !== 'out') continue;
            const p = bodyPos(w.behavior);
            const past = w.anyOutOfView || (w.farRoom && inRoomBounds(roomBounds(w.farRoom), p.x, p.y));
            // The camera follows the player, so the exit cell is only a cap: end as soon as
            // the walker is through the door and out of view
            if (past && !inView(p.x, p.y, w.behavior.sprite)) hideAndHome(w, w.how);
        }
    }

    // A show ends a cancelled walk-in's fade (npc-manager and the walks both come through here)
    const baseSetNPCVisible = manager.setNPCVisible;
    if (typeof baseSetNPCVisible === 'function') {
        manager.setNPCVisible = function (id, visible, ...rest) {
            if (visible) dropCancelledFade(id);
            return baseSetNPCVisible.call(this, id, visible, ...rest);
        };
    }
    manager.walkNPCIn = walkNPCIn;
    manager.walkNPCOut = walkNPCOut;
    manager.isWalkingOut = (id) => walks.get(id)?.dir === 'out';
    manager.cancelWalk = cancelWalk;
    // npc-hostile.js calls this as the walker turns, before it announces the turn: a walk-out has
    // recorded him hidden, and a hidden NPC's turn is held back until a reveal that would never come.
    manager.endWalkOutIfHostile = (id) => {
        const w = walks.get(id);
        return w?.dir === 'out' && endIfDownOrHostile(w);
    };
    manager._walkTick = tick;
    return manager;
}

export default installNpcWalk;
