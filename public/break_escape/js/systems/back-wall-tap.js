// A tap (or a held cursor) on the back wall of the player's own room means "walk to the foot of
// that wall". Rooms overlap by their two wall rows, so the raw point is floor of the room to the
// north and a plain walk went out of the door to reach it.
//
// The wall strips come from object-physics.js backWallBands: door gaps are left open, read fresh
// each call. Collision, the walkable floor and the pathfinder grid are not changed: the walk behind
// a back wall (from the room to the north) still works.

import { backWallBands } from './object-physics.js';
import { roomIdAtFeet } from './interaction-walls.js';

const FEET_HALF = 5;
// Gap left between the wall's foot and the top of the player's feet collider. It also puts the
// feet in the first pathfinder cell row the wall does not block.
const CLEAR_PX = 3;

const inRect = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/**
 * Where a walk aimed at `tap` should go instead: the same x, just below the wall strip it is in.
 * `bands` are the back wall strips of the room the player's feet are in. null when the tap is in
 * none of them (a door gap, the floor, another room), or when the feet are in one themselves
 * (behind the wall: that player's taps stay as they are).
 */
export function wallFootPoint(tap, feet, bands) {
    if (!tap || !feet || !bands?.length) return null;
    const band = bands.find(b => inRect(tap, b));
    if (!band || bands.some(b => inRect(feet, b))) return null;
    const half = Number.isFinite(feet.half) ? feet.half : FEET_HALF;
    return { x: tap.x, y: band.y + band.h + half + CLEAR_PX };
}

/**
 * The room the player stands in, by roomIdAtFeet's floor test. In a doorway the feet can be on
 * two rooms' floors at once (a room's floor runs to the bottom of its map, over the wall rows of
 * the room to the south): the northern room wins, so a player still in it who taps his own floor
 * inside that strip is left alone.
 */
export function standingRoom(feet, rooms) {
    if (!feet || !rooms) return null;
    let best = null;
    for (const [id, room] of Object.entries(rooms)) {
        if (roomIdAtFeet(feet.x, feet.y, { [id]: room }, feet.half) !== id) continue;
        if (!best || room.position.y < best.position.y) best = room;
    }
    return best;
}

/**
 * wallFootPoint for the player's room. With a pathfinder (a tap, not a held cursor), furniture or
 * a seat at the wall's foot gives the nearest spot the player can reach that is still south of the
 * wall: movePlayerToPoint's own snap searches all round and can pick a cell on the far side.
 */
export function backWallFoot(tap, feet, rooms = window.rooms, pathfinder = null) {
    const room = standingRoom(feet, rooms);
    if (!room) return null;
    const foot = wallFootPoint(tap, feet, backWallBands(room));
    if (!foot || !pathfinder?.worldGrid || !pathfinder.findNearestReachableWorldCell) return foot;
    const open = (p) => !!pathfinder.findNearestWalkableWorldCell(p.x, p.y, 0, { avoidSeated: true });
    const left = room.position.x, right = left + (room.map?.widthInPixels ?? Infinity);
    const south = foot.y - CLEAR_PX; // the highest the feet's centre stands clear of the wall
    const cell = pathfinder.findNearestReachableWorldCell(feet.x, feet.y, foot.x, foot.y,
        { accept: (c) => c.y >= south && c.x >= left && c.x <= right && open(c) });
    if (!cell) return foot;
    const step = pathfinder.worldGridBounds?.step ?? 8;
    const near = Math.abs(cell.x - foot.x) <= step && Math.abs(cell.y - foot.y) <= step;
    return near && open(foot) ? foot : cell;
}

// player.js's hold-to-walk reads it from here, so that module gains no import
if (typeof window !== 'undefined') window.backWallFoot = backWallFoot;
