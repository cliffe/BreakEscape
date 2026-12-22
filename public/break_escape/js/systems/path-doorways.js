/**
 * Doorway waypoints for click-to-move paths (pure functions, no imports, so
 * they can be unit-tested in node: test/js/path-doorways.test.mjs).
 *
 * The player's feet collider is 18x10. A side (E/W) doorway leaves a gap only
 * 24px tall (collision.js puts 8px bars on the top and bottom faces of the
 * opening), and an N/S doorway is one tile (32px) wide and two tiles deep. A
 * path that reaches the opening on a diagonal, or that the player starts
 * turning onto early, clips the frame; once the body is touching the frame
 * the straight-line leg of a move stops dead (player.js cancels straight-line
 * movement on any contact).
 *
 * So when a path crosses a doorway, three waypoints are pinned into it, all on
 * the opening's centre line: one square in front of the opening, one at its
 * centre, one past it. Smoothing may not skip them and the player has to reach
 * each one, so the body always enters and leaves the doorway straight.
 */

/**
 * Distance of the near and far points from the opening's centre.
 * E/W: the opening is both rooms' wall columns (64px deep, centred on the
 * boundary), so 44 = 32 + 12 puts the 18px-wide body 3px clear of it. A
 * `shared` side door's opening is one column, 32px deep.
 * N/S: the opening is the two-tile doorway (64px deep), so 42 = 32 + 10 puts
 * the 10px-tall body 5px clear of it.
 */
const SIDE_OFFSET = 44;
const NS_OFFSET = 42;

/**
 * Canonical doorway from a door as the engine places it (doors.js
 * calculateDoorPositionsForRoom: the door sprite's centre and the side of the
 * room it is on). The two rooms' doors on one opening give the same doorway.
 *
 * - E/W: the opening spans the wall column of both rooms; its centre line is
 *   the door's y, and it crosses the boundary between the rooms at
 *   x = door.x ± 16 (at x itself when `shared`: both rooms' doors are in one column).
 * - N/S: the rooms overlap by the two-tile doorway; the door sprite's centre
 *   (x, y) is the middle of the opening on both sides.
 */
export function canonicalDoorway(door) {
    const { x, y, direction, shared } = door;
    // A shared doorway stands in one wall column that belongs to both rooms (an 11/16/21 wide sheet's
    // last column): its centre is the door's own x, so the two rooms' doors give the same doorway.
    // `shared` is kept on the doorway: its opening is one wall column deep (openHalf), not two.
    if (shared && (direction === 'east' || direction === 'west')) return { axis: 'x', cx: x, cy: y, shared: true };
    if (direction === 'east') return { axis: 'x', cx: x + 16, cy: y };
    if (direction === 'west') return { axis: 'x', cx: x - 16, cy: y };
    if (direction === 'north' || direction === 'south') return { axis: 'y', cx: x, cy: y };
    return null;
}

export function addDoorway(list, door) {
    const d = canonicalDoorway(door);
    if (!d) return list;
    const have = list.find(o => o.axis === d.axis && Math.abs(o.cx - d.cx) < 2 && Math.abs(o.cy - d.cy) < 2);
    if (!have) {
        if (door.shut) d.shut = true;
        list.push(d);
    } else if (!door.shut) {
        delete have.shut; // the door has been opened since it was listed
    }
    return list;
}

/**
 * The three pinned points for crossing `doorway` in the direction of travel
 * (sign +1 = towards +x or +y): near side, centre, far side.
 */
export function crossingPoints(doorway, sign) {
    const off = doorway.axis === 'x' ? SIDE_OFFSET : NS_OFFSET;
    const at = (k) => doorway.axis === 'x'
        ? { x: doorway.cx + k, y: doorway.cy, pinned: true }
        : { x: doorway.cx, y: doorway.cy + k, pinned: true };
    return [at(-sign * off), at(0), at(sign * off)];
}

/**
 * The opening's footprint: half its depth along the crossing axis (both wall
 * columns for E/W; the two-tile doorway for N/S, plus the wall strips at its
 * ends), and half its width across, with room for raw grid points that run a
 * cell or two off the centre line.
 */
const FOOT_ALONG = 40;
/** Half the depth of the walls an opening cuts: both rooms' wall columns (32), or one shared column (16). */
export function openHalf(d) { return d.shared ? 16 : 32; }
/** The feet are lined up on an opening when the body fits its gap with 1 px to spare (gap half 12 E/W, 16 N/S, minus body half). */
const LINED_UP = { x: 12 - 5 - 1, y: 16 - 9 - 1 };
/** A line-up pin keeps the body at least this far from the wall face before the opening (half body 9 plus 1). */
const LINE_UP_CLEAR = 10;
const FOOT_ACROSS = 24;
function inOpening(p, d) {
    const along = d.axis === 'x' ? Math.abs(p.x - d.cx) : Math.abs(p.y - d.cy);
    const across = d.axis === 'x' ? Math.abs(p.y - d.cy) : Math.abs(p.x - d.cx);
    return along <= FOOT_ALONG && across <= FOOT_ACROSS;
}
function side(p, d) {
    const v = d.axis === 'x' ? p.x - d.cx : p.y - d.cy;
    return v < 0 ? -1 : (v > 0 ? 1 : 0);
}

/**
 * Insert pinned doorway waypoints into a raw grid path (before smoothing).
 * `start` is the feet position.
 *
 * Every run of raw points inside an opening's footprint that is entered on
 * one side and left on the other is a crossing: the run is replaced by the
 * three pins, so the player does not wander about inside the opening on
 * whatever cells the grid search happened to pick. Pins the player is
 * already past are left out (it never walks backwards), and so is the far
 * pin when the destination is inside the opening.
 */
export function insertDoorwayWaypoints(start, path, doorways) {
    if (!path || !path.length || !doorways || !doorways.length) return path;
    let pts = path.slice();
    for (const d of doorways) {
        const out = [];
        const all = [start, ...pts];
        let i = 1;
        while (i < all.length) {
            if (!inOpening(all[i], d) || all[i].pinned) { out.push(all[i]); i++; continue; }
            // A run of raw points inside the opening: all[i..j-1].
            let j = i;
            while (j < all.length && inOpening(all[j], d) && !all[j].pinned) j++;
            const before = all[i - 1];
            const after = j < all.length ? all[j] : null;
            const goalInside = !after;
            const s0 = side(before, d);
            const s1 = after ? side(after, d) : side(all[j - 1], d);
            const sign = s1 > s0 ? 1 : (s1 < s0 ? -1 : 0);
            if (!sign) { for (let k = i; k < j; k++) out.push(all[k]); i = j; continue; }
            const along = d.axis === 'x' ? 'x' : 'y';
            const [near, centre, far] = crossingPoints(d, sign);
            if ((near[along] - start[along]) * sign > 0) out.push(near);
            else if (d.axis === 'x') {
                // Side doors only. Already closer to the opening than the near pin, but off its centre line: a shared side door's wall
                // face is only 16 px from the line, so feet up to 19 px past the near pin still stand in the room. Going
                // straight for the centre pin from there drove the body into the corner of the frame and the bar, where
                // it wedged (EH1 side door stick, eh_lodge vestry). Line up first, square to the opening, without
                // stepping back more than to LINE_UP_CLEAR off the wall face.
                const dist = (d.cx - start.x) * sign;
                const half = openHalf(d);
                if (dist > half && Math.abs(start.y - near.y) > LINED_UP.x) {
                    const k = Math.min(Math.abs(near.x - centre.x), Math.max(dist, half + LINE_UP_CLEAR));
                    out.push({ ...near, x: centre.x - sign * k });
                }
            }
            if ((centre[along] - start[along]) * sign > 0) out.push(centre);
            if (goalInside) {
                out.push(all[j - 1]); // the destination itself, inside the opening
            } else {
                out.push(far);
            }
            i = j;
        }
        pts = out;
    }
    return pts;
}

/** How far past an open doorway's centre line a tap on it walks (a gate's walkThroughTarget uses 64 N/S, 48 E/W). */
export const THROUGH_PX = { x: 48, y: 64 };
const TAP_ALONG = 32;
const TAP_ACROSS = { x: 12, y: 16 };

/** Whether a world point lies in a doorway's tap zone (the opening itself). */
export function inDoorwayTapZone(d, point) {
    const ew = d.axis === 'x';
    const along = ew ? point.x - d.cx : point.y - d.cy;
    const across = ew ? point.y - d.cy : point.x - d.cx;
    return Math.abs(along) <= TAP_ALONG && Math.abs(across) <= TAP_ACROSS[d.axis];
}

/**
 * Tap on an open doorway (tap-to-walk). An open ordinary doorway has no sprite (opening destroys it), so
 * a tap on it was a plain walk to that spot: the feet stopped at the doorway's centre line, still in the
 * room the player came from (the room changes only once the feet pass its far wall edge, 32 px further).
 * It read as a stall 15 to 35 px short of the door, and a second tap on the same spot went nowhere.
 * Like a tap on an open gate (door-gates.js walkThroughTarget), a tap inside the opening now walks on
 * through it: to a point THROUGH_PX past the centre line on the far side from the feet.
 *
 * @param {Array<{axis:'x'|'y',cx:number,cy:number,shut?:boolean}>} doorways - openDoorways
 * @param {{x:number,y:number}} tap - world point tapped
 * @param {{x:number,y:number}} feet - feet position
 * @returns {{x:number,y:number}|null} the walk-through point, or null when the tap is not in an open doorway
 *   (or the feet already stand on its centre line, where the way on is ambiguous)
 */
export function openDoorwayWalkThrough(doorways, tap, feet) {
    if (!doorways?.length || !tap || !feet) return null;
    for (const d of doorways) {
        if (d.shut) continue;
        const ew = d.axis === 'x';
        if (!inDoorwayTapZone(d, tap)) continue;
        const from = ew ? feet.x - d.cx : feet.y - d.cy;
        if (Math.abs(from) < 4) return null;
        const sign = from < 0 ? 1 : -1;
        const far = (ew ? THROUGH_PX.x : THROUGH_PX.y) * sign;
        return ew ? { x: d.cx + far, y: d.cy } : { x: d.cx, y: d.cy + far };
    }
    return null;
}

/** Index of the last pinned waypoint at or after `from`, or -1. */
export function lastPinnedIndex(path, from = 0) {
    for (let i = path.length - 1; i >= from; i--) if (path[i] && path[i].pinned) return i;
    return -1;
}

/** Window (ms) over which a direct (straight-line) player walk must gain ground before it counts as stalled. */
export const DIRECT_WALK_STALL_MS = 180;
/** Walking speed the stall watch compares against (core/constants MOVEMENT_SPEED), px per second. */
export const DIRECT_WALK_SPEED = 150;
/** A walk is stalled when it gained less than this share of what free walking would have gained. */
export const DIRECT_WALK_STALL_SHARE = 1 / 3;

/**
 * One frame of a direct player walk's stall watch (sims tidy R1 m4, R2 m1). The straight walk is
 * chosen once, on line of sight, and line of sight ignores movable bodies: a wheeled chair turns solid
 * when its sitter mounts, so the walk can meet it later (game 5793, Amara's chair). `st` is per walk
 * ({ replanned }, plus the (time, distance) history it keeps in `hist`). The window is time, not
 * frames: physics steps are fixed at 60 a second, so the ground gained per render frame falls as the
 * refresh rate rises, and a free walk at 360 Hz gains well under a pixel a frame. A stall is a real
 * one: over the last `windowMs` the distance to the target fell by less than `share` of
 * `speed * elapsed`. Being blocked on one axis while sliding along a wall towards the target gains
 * ground, so it is not a stall.
 * Returns:
 *  'ok'     moving freely;
 *  'wait'   blocked but not (yet) stalled: keep pushing (a slide along a wall goes on);
 *  'replan' stalled: route through the grid, once per walk;
 *  'stop'   blocked after the replan was used (the old stop on contact).
 */
export function directWalkStall(st, { blocked, dist, now }, { windowMs = DIRECT_WALK_STALL_MS, speed = DIRECT_WALK_SPEED, share = DIRECT_WALK_STALL_SHARE } = {}) {
    const h = st.hist || (st.hist = []);
    h.push({ t: now, d: dist });
    // keep one sample at or before the window start, drop the rest
    while (h.length > 1 && h[1].t <= now - windowMs) h.shift();
    if (st.replanned) return blocked ? 'stop' : 'ok';
    const elapsed = now - h[0].t;
    if (elapsed >= windowMs && h[0].d - dist < share * speed * elapsed / 1000) {
        st.replanned = true;
        st.replans = (st.replans || 0) + 1;
        return 'replan';
    }
    return blocked ? 'wait' : 'ok';
}

/** Stall replans one tap may spend across all its straight legs (the cap that keeps a fresh leg's reset from looping). */
export const DIRECT_WALK_MAX_REPLANS = 3;

/**
 * The stall watch for a fresh straight leg (the line-of-sight shortcut after a replan routed through the
 * grid). The replan belongs to the leg that stalled, not to the rest of the tap: carrying `replanned: true`
 * made the next contact on the new leg 'stop' the walk with no message (far-tap hop, EH1). A new leg gets
 * its own replan until the tap has spent DIRECT_WALK_MAX_REPLANS in all, then it behaves as before.
 */
export function directWalkNextLeg(st, max = DIRECT_WALK_MAX_REPLANS) {
    const replans = st?.replans || 0;
    return { armed: true, hist: [], replanned: replans >= max, replans };
}

/**
 * The stall-watch state a movePlayerToPoint call starts with. A fresh tap starts at zero replans; a
 * replan (opts.replan) is the same tap, so it carries the count the stalled leg just raised.
 */
export function directWalkForMove(prev, replan) {
    return { armed: false, hist: [], replanned: !!replan, replans: replan ? (prev?.replans || 0) : 0 };
}

/**
 * Line-of-sight options for the shortcut check while following a route. After the tap has replanned the
 * route was built round bodies, so the shortcut must not cut back through them (the fresh leg would walk
 * straight into the NPC the replan avoided). The first leg keeps the walk's own options.
 */
export function shortcutLosOpts(st, losOpts) {
    return (st?.replans || 0) > 0 ? { ...(losOpts || {}), avoidNpcs: true } : losOpts;
}

/**
 * The tight arrival's no-progress stop (movePlayerToPoint opts.arrival, R2 m2). A walk with an arrival radius
 * under the normal one can sit inside one frame step at 30 fps or less (7.5px a frame at the 20 fps headless
 * throttle), so the feet overshoot and re-aim for ever. It ends once the distance to the FINAL target stops
 * shrinking while the feet are inside the normal radius.
 *
 * @param {{arrival:number, threshold:number, closing:boolean, moreWaypoints:boolean, distSq:number}} o
 * @returns {boolean} true when the walk should count as arrived
 */
export function walkNoProgressArrived({ arrival, threshold, closing, moreWaypoints, distSq }) {
    return arrival < threshold && !closing && !moreWaypoints && distSq < threshold * threshold;
}

/**
 * The arrival radius for the point being walked to now. A tight arrival is for the end of the walk only: at 30 fps
 * or less the feet can hop back and forth over a 2px circle for ever, and only the final target has the
 * no-progress stop, so a corner or doorway waypoint keeps the normal radius (and its own tight-turn rules).
 */
export function arrivalRadiusNow({ arrival, threshold, moreWaypoints }) {
    return moreWaypoints ? threshold : arrival;
}

/**
 * True when a tight arrival may put the feet exactly on the target as the walk ends: the last few px are less than
 * one frame's step, and a stand point can have as little as 1px of reach to spare. Never when the body is against
 * a wall, furniture or a person, which is what stopped it short, and never across anything in between or onto someone
 * who has stepped into the spot (`lineClear`: the contact flags only cover the last physics step).
 *
 * @param {{arrival:number, threshold:number, distSq:number, blocked:?object, touching:?object, lineClear:function():boolean}} o
 */
export function finishTightArrival({ arrival, threshold, distSq, blocked, touching, lineClear }) {
    return arrival < threshold && distSq < threshold * threshold && !!blocked?.none && !!touching?.none
        && !!lineClear?.();
}

/**
 * Door catch: a player pushing into the wall a little to one side of an open doorway slides
 * along the wall onto the opening's centre line, so the push carries on through it. Without
 * it, steering at a side door's sprite centre put the 10px feet box under the 24px gap and
 * the wall pinned the player (combat slice 6, eh_lodge vestry: 25 s pinned, KO).
 *
 * Only genuinely open doorways count (pathfinding's openDoorways, minus entries flagged
 * `shut`: an unlocked N/S door is listed from creation so paths can cross it, but its
 * sprite body is solid until it is opened, and pushing at it is not a doorway), and this
 * only sets velocity, so the physics colliders still decide where the body can go. It acts
 * only while the body is blocked on the side it is pushing towards AND stopped at the wall
 * itself (DOOR_CONTACT, measured live; a desk or NPC a few px off the wall does not count),
 * with the body's near edge no more than DOOR_CATCH_RANGE beyond the gap's edge.
 *
 * Gap half-widths: E/W openings are 24px tall (collision.js puts 8px bars on a 32px cut),
 * N/S openings one tile (32px) wide.
 */
export const DOOR_CATCH_RANGE = 16;
/**
 * Where the body centre rests against the wall, as the distance AHEAD of the doorway line in
 * the push direction (negative = already past the line). Live proofs (10 Dec, 20 fps
 * headless, test_vertical_layout / test_horizontal_layout):
 * E/W 41 (wall face 32 + half body 9), pushing up into a north wall 37 (two collider rows),
 * pushing down into a south wall -19 (one row, the feet pass the sprite line first).
 */
export const DOOR_CONTACT = { x: 41, up: 37, down: -19 };
/**
 * DOOR_CONTACT for a body of half sizes halfW x halfH: the wall faces sit 32 px ahead of the line
 * (E/W, and the N push), and 24 px past it (the S push). For the 18 x 10 walking box this gives
 * exactly DOOR_CONTACT; a seated or scaled body keeps working.
 */
export function doorContact(halfW, halfH) {
    return { x: 32 + halfW, up: 32 + halfH, down: halfH - 24 };
}
export const DOOR_CONTACT_TOL = 3;
/** The body counts as lined up once it fits the gap with this much to spare (px). */
const FIT_MARGIN = 1;
/** A walk steering away from the door at least this fraction of its into-wall part keeps its course. */
const AWAY_KEEP = 0.5;
const GAP_HALF = { x: 12, y: 16 };

/**
 * @param {{x:number,y:number,halfW:number,halfH:number}} body - feet collider centre and half sizes
 * @param {{x:number,y:number}} vel - the velocity movement has just chosen
 * @param {{left?:boolean,right?:boolean,up?:boolean,down?:boolean}} blocked - last step's contacts
 * @param {Array<{axis:'x'|'y',cx:number,cy:number,shut?:boolean}>} doorways - open doorways (canonicalDoorway)
 * @param {object|null} latch - the doorway the last frame slid towards: the slide carries on
 *   without contact (a pure slide leaves the wall, so blocked clears)
 * @param {number} dt - seconds one velocity is applied for (render frame time); the slide never
 *   asks for more than the remaining offset in one frame, so a low frame rate cannot overshoot
 * @returns {{x:number,y:number,doorway:object}|null} the velocity to use instead, or null to leave it
 */
export function doorCatchVelocity(body, vel, blocked, doorways, latch = null, dt = 1 / 60) {
    const speed = Math.hypot(vel.x, vel.y);
    if (!speed || !blocked || !doorways?.length) return null;
    const dc = doorContact(body.halfW, body.halfH);
    let best = null;
    for (const d of doorways) {
        if (d.shut) continue;
        const ew = d.axis === 'x';
        const vAlong = ew ? vel.x : vel.y;
        const vAcross = ew ? vel.y : vel.x;
        if (!vAlong) continue;
        // Blocked on the side the push goes towards
        const hit = ew ? (vAlong > 0 ? blocked.right : blocked.left) : (vAlong > 0 ? blocked.down : blocked.up);
        if (!hit && d !== latch) continue;
        // At the wall itself: distance of the line ahead, in the push direction
        const ahead = (ew ? d.cx - body.x : d.cy - body.y) * Math.sign(vAlong);
        // A shared side door's wall face is 16 px from the line, not 32 (one wall column)
        const contact = ew ? dc.x - 32 + openHalf(d) : (vAlong < 0 ? dc.up : dc.down);
        if (Math.abs(ahead - contact) > DOOR_CONTACT_TOL) continue;
        const across = ew ? d.cy - body.y : d.cx - body.x;
        const half = ew ? body.halfH : body.halfW;
        const reach = GAP_HALF[d.axis] + half + DOOR_CATCH_RANGE;
        // Already fits the gap: the walk's own push carries the body through (this also ends the
        // catch before a coarse step could overshoot back and forth across the line)
        if (Math.abs(across) <= GAP_HALF[d.axis] - half - FIT_MARGIN || Math.abs(across) > reach) continue;
        // Steering away from the door along the wall (a keyboard diagonal, a hold-walk aimed off
        // the wall normal) keeps the walk the player chose; only a mostly-into-the-wall push,
        // or one already steering towards the door, is helped.
        if (Math.sign(vAcross) === -Math.sign(across) && Math.abs(vAcross) >= AWAY_KEEP * Math.abs(vAlong)) continue;
        if (!best || Math.abs(across) < Math.abs(best.across)) best = { ew, across, d };
    }
    if (!best) return null;
    // Slide straight along the wall, not into it: a push into the wall while sliding snags on
    // the corner of the doorway's 8px bar (with no gravity, arcade physics separates Y first).
    // Slow over the last few pixels so it settles on the line instead of overshooting; then
    // the walk's own push carries the body through.
    const mag = Math.min(1, Math.abs(best.across) / 6) * speed;
    const across = Math.sign(best.across) * Math.min(mag, Math.abs(best.across) / Math.max(dt, 1 / 240));
    return best.ew ? { x: 0, y: across, doorway: best.d } : { x: across, y: 0, doorway: best.d };
}

/**
 * A person standing in the only gap (an open doorway, BL1). The player's search avoids people, so with
 * the gap taken it found nothing and the walk fell back to a straight line at a cell past the door,
 * which from an angle ran into the wall beside it and stopped with no word. routeThroughPeople searches
 * once more without avoiding people: the route goes through the gap and the walk nudges the person
 * aside, as a straight walk at them already does. It refuses (callback(null), so the old fallback runs):
 *  - when the goal itself is in a person's berth (a stand point beside someone: the old fallback owns it);
 *  - when the route runs through (body plus one cell each side) anyone the player cannot shove today
 *    (an immovable or unpushable body, or a hostile, per `holdsGround`): the route must not lead into a
 *    guard. A seated or fixed person beside the doorway, clear of the route, does not refuse it;
 *  - when the route crosses an open doorway whose gate bars the player (`barsDoorway(doorway)`, the
 *    door-gates blocksPlayer rule, passed in by player.js): the gate's own answer is the only one.
 * `people` (the list handed back, and the goal check above) use the berth, which matches
 * npc-pathfinding.js _npcBerthBoxes (two cells each side, one above and below).
 * pm: the pathfinding manager (real findWorldPath). sprites: every NPC sprite.
 * callback(path, people): people are the sprites the route passes.
 */
export function routeThroughPeople(pm, from, to, sprites, holdsGround, callback, barsDoorway = null) {
    const g = pm?.worldGridBounds;
    if (!g || typeof pm.findWorldPath !== 'function') { callback(null, []); return; }
    if (pm.isPlayerAvoidedCell?.(to.x, to.y, from.x, from.y)) { callback(null, []); return; }
    const live = (sprites || []).filter(s => s?.body && s.body.enable !== false && s.visible !== false && s.active !== false);
    if (!live.length) { callback(null, []); return; }
    pm.findWorldPath(from.x, from.y, to.x, to.y, (path) => {
        if (!(path?.length > 0)) { callback(null, []); return; }
        const people = live.filter(s => path.some(p => inBerth(s.body, p, g)));
        if (live.some(s => holdsGround(s) && path.some(p => inBerth(s.body, p, g, 1)))) { callback(null, people); return; }
        if (barsDoorway && (pm.openDoorways || []).some(d => path.some(p => inOpening(p, d)) && barsDoorway(d))) { callback(null, people); return; }
        callback(path, people);
    }, false);
}

// cellsX: cells each side of the body along x (2 is the berth; the holds-ground refusal uses 1)
function inBerth(body, p, { minX, minY, step }, cellsX = 2) {
    const cx = Math.floor((p.x - minX) / step), cy = Math.floor((p.y - minY) / step);
    return cx >= Math.floor((body.left - minX) / step) - cellsX && cx <= Math.floor((body.right - minX - 1) / step) + cellsX
        && cy >= Math.floor((body.top - minY) / step) - 1 && cy <= Math.floor((body.bottom - minY - 1) / step) + 1;
}

/**
 * Whether a person's body is against the player's (within `margin` px on both axes) and lies ahead: on
 * the side the walk was heading when it stopped. `heading` is that direction ({x, y}; the walk's last
 * velocity or the way to its target, captured before the walk is stopped). Someone behind or alongside
 * is not the reason (a desk stop with a colleague seated beside). On a diagonal walk a person ahead on
 * either axis counts. Without a heading any contact counts, as before.
 * sprites: every NPC sprite; down(sprite): knocked out (a body on the floor is not "someone" in the
 * way, as game.js npcBesidePlayer has it).
 */
export function personAgainst(playerBody, sprites, down = () => false, margin = 3, heading = null) {
    if (!playerBody) return false;
    const len = heading ? Math.hypot(heading.x, heading.y) : 0;
    const aheadX = len > 0 && Math.abs(heading.x) >= 0.3 * len ? Math.sign(heading.x) : 0;
    const aheadY = len > 0 && Math.abs(heading.y) >= 0.3 * len ? Math.sign(heading.y) : 0;
    return (sprites || []).some(s => {
        const b = s?.body;
        if (!b || b.enable === false || s.visible === false || s.active === false || down(s)) return false;
        const touching = playerBody.left < b.right + margin && playerBody.right > b.left - margin
            && playerBody.top < b.bottom + margin && playerBody.bottom > b.top - margin;
        if (!touching) return false;
        if (!len) return true;
        return (aheadX > 0 && b.left >= playerBody.right - margin) || (aheadX < 0 && b.right <= playerBody.left + margin)
            || (aheadY > 0 && b.top >= playerBody.bottom - margin) || (aheadY < 0 && b.bottom <= playerBody.top + margin);
    });
}

/** No progress for this long (wall time) on a route through people ends the walk: someone holds the gap. */
export const THROUGH_PEOPLE_STALL_MS = 1000;
/** After that stall the walk stands and waits this long (performance.now(), each gap capped) for a way round, asking every PEOPLE_WAIT_RETRY_MS. */
export const THROUGH_PEOPLE_WAIT_MS = 2500;
export const PEOPLE_WAIT_RETRY_MS = 250;
/** A stall within this of where the last wait began (one tile) is the same block, not a new one. */
export const PEOPLE_SAME_BLOCK_PX = 32;
/** A nudge that moves the body at a sixth of walking speed or more is still working (a long push dips below a quarter, R1 m5). */
export const THROUGH_PEOPLE_STALL_SHARE = 1 / 6;
/** More than this between two samples of the stall watch means the walk was not updated (a dialog, KO, seating): the history starts again. */
export const THROUGH_PEOPLE_GAP_MS = 250;
