/**
 * "Prefer to route around" objects for click-to-move.
 *
 * Some objects can be walked through or pushed (wheeled chairs and trolleys,
 * props with no collision such as a vending machine on the items layer). The
 * player's click-to-move path should go round them when there is a sensible
 * way round, and only go through when there isn't.
 *
 * The world grid keeps these cells walkable. For a player path request their
 * cells get an extra EasyStar point cost (AVOID_CELL_COST per cell instead of
 * 1), so A* takes a detour unless it is longer than the cost of crossing. The
 * direct-line and smoothing shortcuts also refuse a straight line through one,
 * unless the raw route itself goes through it. WASD movement is unaffected.
 *
 * Which objects:
 *   - a scenario object's `preferAvoid: true|false` always wins;
 *   - otherwise a floor-standing prop (not hung on the back wall) whose sprite
 *     key matches ROUTE_AROUND_PROP_PATTERN and is at least
 *     ROUTE_AROUND_MIN_HEIGHT px tall: vending machines, kiosks, photocopiers,
 *     water coolers, fridges, lockers, cabinets, shelving, racks, servers;
 *   - never by default: wheeled props and plants (user, 2026-10-22): bumping a
 *     chair or brushing through an animated plant is a satisfying moment.
 * Objects with a solid immovable body are already walls on the grid and are
 * skipped, so the name list only matters for props the player can walk through.
 */

// Cost of entering one 8px cell of an avoided object (a free cell costs 1).
// Crossing a vending machine's footprint (3 padded cells) costs ~60, so any
// detour up to ~55 cells (~440px, more than a room's width) is taken first.
export const AVOID_CELL_COST = 20;

export const ROUTE_AROUND_MIN_HEIGHT = 40;
export const ROUTE_AROUND_PROP_PATTERN =
    /vending|kiosk|atm|photocopier|water_cooler|fridge|locker|filing|cabinet|shel(f|ves)|bookcase|rack|server/;
// Plants (walked through), signs ("server_sign") and the PIN cracker ("rack" in "cracker").
const NEVER_AVOID_PATTERN = /plant|planter|fig|_sign|pin-cracker/;

/** Sprite key without frame digits or extension: "vending_machine2" -> "vending_machine". */
export function avoidBaseKey(sprite) {
    const key = sprite?.texture?.key ?? sprite?.textureKey ?? sprite?.key ?? '';
    return String(key).replace(/\.png$/i, '').replace(/\d+$/, '');
}

/** Does this sprite ask click-to-move to route round it? See the header for the rules. */
export function prefersAvoid(sprite) {
    if (!sprite || sprite.active === false || sprite.visible === false) return false;
    const flag = sprite.scenarioData?.preferAvoid;
    if (typeof flag === 'boolean') return flag;
    if (sprite.hasWheels) return false;
    if (sprite.elevation > 0) return false;          // hung on the back wall
    const key = avoidBaseKey(sprite);
    if (!key || NEVER_AVOID_PATTERN.test(key) || !ROUTE_AROUND_PROP_PATTERN.test(key)) return false;
    return (sprite.displayHeight ?? sprite.height ?? 0) >= ROUTE_AROUND_MIN_HEIGHT;
}

/**
 * Floor footprint of an avoided sprite in world pixels {left, top, right, bottom},
 * or null. A dynamic body gives its own box; a body-less sprite uses the bottom
 * third of its bounds (the same rule as the default chair body). A solid body
 * (static or immovable) returns null: the grid already blocks it.
 */
export function avoidFootprint(sprite) {
    const body = sprite.body;
    if (body && body.enable !== false) {
        if (body.immovable || body.physicsType === 1 /* STATIC_BODY */) return null;
        return { left: body.left, top: body.top, right: body.right, bottom: body.bottom };
    }
    const b = typeof sprite.getBounds === 'function'
        ? sprite.getBounds()
        : { x: sprite.x, y: sprite.y, width: sprite.displayWidth ?? sprite.width, height: sprite.displayHeight ?? sprite.height };
    if (!(b.width > 0 && b.height > 0)) return null;
    const h = b.height / 3;
    return { left: b.x, top: b.y + b.height - h, right: b.x + b.width, bottom: b.y + b.height };
}

/** Footprints of every avoided sprite in `sprites` (any iterable, duplicates ignored). */
export function collectAvoidRects(sprites) {
    const rects = [];
    const seen = new Set();
    for (const s of sprites) {
        if (!s || seen.has(s)) continue;
        seen.add(s);
        if (!prefersAvoid(s)) continue;
        const r = avoidFootprint(s);
        if (r) rects.push(r);
    }
    return rects;
}

/**
 * Grid cells covered by the rects, padded the way rebuildWorldGrid pads solid
 * bodies (one cell either side horizontally, 2px vertically) so a path round
 * the object clears it with the feet collider. Only walkable cells are listed.
 */
export function avoidCells(rects, gridBounds, grid) {
    const { minX, minY, cols, rows, step } = gridBounds;
    const out = [];
    const seen = new Set();
    const padY = 2;
    for (const r of rects) {
        const cx1 = Math.max(0, Math.floor((r.left - minX) / step) - 1);
        const cx2 = Math.min(cols - 1, Math.floor((r.right - minX - 1) / step) + 1);
        const cy1 = Math.max(0, Math.floor((r.top - padY - minY) / step));
        const cy2 = Math.min(rows - 1, Math.floor((r.bottom + padY - minY - 1) / step));
        for (let cy = cy1; cy <= cy2; cy++) {
            for (let cx = cx1; cx <= cx2; cx++) {
                const k = cy * cols + cx;
                if (seen.has(k) || grid[cy]?.[cx] !== 0) continue;
                seen.add(k);
                out.push({ cx, cy });
            }
        }
    }
    return out;
}

function segHitsBox(ax, ay, bx, by, l, t, r, b) {
    // Liang-Barsky clip of segment A->B against the box.
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dy = by - ay;
    const p = [-dx, dx, -dy, dy];
    const q = [ax - l, r - ax, ay - t, b - ay];
    for (let i = 0; i < 4; i++) {
        if (p[i] === 0) { if (q[i] < 0) return false; continue; }
        const u = q[i] / p[i];
        if (p[i] < 0) { if (u > t1) return false; if (u > t0) t0 = u; }
        else { if (u < t0) return false; if (u < t1) t1 = u; }
    }
    return true;
}

const inRect = (x, y, r, m) => x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;

/**
 * Does the direction (dx,dy) from (x,y) head into rect r? The outward normal is the vector from
 * the rect's nearest point to the start; a negative dot product means the line closes on the
 * rect. A start inside the rect, or a line along its edge, does not head into it.
 */
function headsInto(x, y, dx, dy, r) {
    const nx = x - Math.min(Math.max(x, r.left), r.right);
    const ny = y - Math.min(Math.max(y, r.top), r.bottom);
    return nx * dx + ny * dy < -1e-6;
}

/**
 * Does a walk from (x1,y1) to (x2,y2) by a body `halfWidth` wide cross an
 * avoided rect? Rects holding either end are ignored (the player is already
 * in it, or is walking up to it), as are rects that hold any point in `via`
 * (the raw route goes through them anyway, so a shortcut across is fine).
 */
export function crossesAvoidRect(x1, y1, x2, y2, rects, { halfWidth = 9, margin = 2, via = null, startAway = false } = {}) {
    if (!rects || rects.length === 0) return false;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const px = len > 0.001 ? -dy / len : 1;
    const py = len > 0.001 ? dx / len : 0;
    const rays = [0, halfWidth, -halfWidth].map(o => [x1 + px * o, y1 + py * o, x2 + px * o, y2 + py * o]);
    for (const r of rects) {
        // 6px: the feet centre of a player pushing a cart sits ~5px off its body.
        // With `startAway` (NPC bodies) the start exemption holds only while the line moves away
        // from the rect or along it: a line heading into a body the start is pressed against
        // still crosses it (far tap from directly north/south of a standing NPC, whose body edge
        // is 5px off the feet). Without it (carts, desks) the player may push into the rect.
        if ((inRect(x1, y1, r, 6) && !(startAway && headsInto(x1, y1, dx, dy, r))) || inRect(x2, y2, r, 6)) continue;
        // 4px: half a grid cell, so a route cell that skirts the object (its
        // centre 6px+ off the edge, see avoidCells) doesn't count as through it.
        if (via && via.some(p => inRect(p.x, p.y, r, 4))) continue;
        const l = r.left - margin, t = r.top - margin, rt = r.right + margin, b = r.bottom + margin;
        if (rays.some(([ax, ay, bx, by]) => segHitsBox(ax, ay, bx, by, l, t, rt, b))) return true;
    }
    return false;
}

// ── Room leash (OFFICE_LIFE_PLAN 7.2, slice 2a) ─────────────────────────────

/**
 * Cells a path search avoids round seated chairs (sims tidy item 1). A seated NPC's chair is held
 * still but is left out of the world grid (it moves once they stand), so each search avoids it
 * instead, padded as avoidCells pads. ends: [start, goal] world points. A rect within one cell of
 * the start is skipped whole (the walker is in or against it already). One within a cell of the
 * goal is skipped only when it is in `keep` (the seat being walked to): a goal inside someone
 * else's seated chair keeps that chair avoided (sims tidy R1 m3). The end cells, and padding cells
 * within two cells of an end, stay open (a home beside a seated colleague).
 */
export function seatedAvoidCells(rects, gridBounds, grid, ends = [], { keep = [] } = {}) {
    const { minX, minY, step } = gridBounds;
    const at = (v, m) => Math.floor((v - m) / step);
    const endCells = ends.map(p => ({ cx: at(p.x, minX), cy: at(p.y, minY) }));
    const out = [];
    for (const r of rects) {
        if (ends.some((p, i) => inRect(p.x, p.y, r, step) && (i === 0 || keep.includes(r)))) continue;
        const bx1 = at(r.left, minX), bx2 = at(r.right - 1, minX), by1 = at(r.top, minY), by2 = at(r.bottom - 1, minY);
        for (const c of avoidCells([r], gridBounds, grid)) {
            const pad = c.cx < bx1 || c.cx > bx2 || c.cy < by1 || c.cy > by2;
            if (endCells.some(e => (e.cx === c.cx && e.cy === c.cy)
                || (pad && Math.abs(e.cx - c.cx) <= 2 && Math.abs(e.cy - c.cy) <= 2))) continue;
            out.push({ cx: c.cx, cy: c.cy, pad });
        }
    }
    return out;
}

/**
 * The grid cells a seated chair's body covers (no padding), as "cx,cy" keys: a goal snap treats
 * them as blocked, since the live grid leaves seated chairs out (sims tidy R1 m3).
 */
export function seatedBodyCellKeys(rects, gridBounds) {
    const { minX, minY, step } = gridBounds;
    const at = (v, m) => Math.floor((v - m) / step);
    const out = new Set();
    for (const r of rects) {
        for (let cy = at(r.top, minY); cy <= at(r.bottom - 1, minY); cy++) {
            for (let cx = at(r.left, minX); cx <= at(r.right - 1, minX); cx++) out.add(`${cx},${cy}`);
        }
    }
    return out;
}

/**
 * A room's floor by the player's room rule (core/rooms.js updatePlayerRoom): the full width, from
 * two tiles below the top (the wall rows) to the bottom edge. `room` is a window.rooms entry
 * ({ position, map: { widthInPixels, heightInPixels } }). Null when the room has no map yet.
 */
export function roomFloorRect(room, tile = 32) {
    if (!room?.map || !room.position) return null;
    const left = room.position.x, top = room.position.y + tile * 2;
    return { left, top, right: left + room.map.widthInPixels, bottom: room.position.y + room.map.heightInPixels };
}

/** Whether a world point lies on a floor rect (edges inclusive, as updatePlayerRoom tests it). */
export function onFloor(rect, x, y) {
    return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * The inner ring of a floor: the outermost grid cells whose centres lie on the floor, corners
 * included, blocked cells included. A path into the room must land on one of them: every step
 * changes x and y by at most one, and EasyStar checks avoid points on the cell being entered (its
 * no-corner-cutting test reads only the grid, so the corners must be in the ring). Returns
 * [{cx, cy}], clamped to the grid.
 */
export function floorRingCells(rect, gridBounds) {
    if (!rect || !gridBounds) return [];
    const { minX, minY, cols, rows, step } = gridBounds;
    // Cell c's centre is min + c*step + step/2; keep the centres in [left, right) x [top, bottom)
    const lo = (v, m) => Math.ceil((v - m) / step - 0.5);
    const hi = (v, m) => Math.ceil((v - m) / step - 0.5) - 1;
    const x1 = Math.max(0, lo(rect.left, minX)), x2 = Math.min(cols - 1, hi(rect.right, minX));
    const y1 = Math.max(0, lo(rect.top, minY)), y2 = Math.min(rows - 1, hi(rect.bottom, minY));
    if (x1 > x2 || y1 > y2) return [];
    const out = [];
    for (let cx = x1; cx <= x2; cx++) {
        out.push({ cx, cy: y1 });
        if (y2 !== y1) out.push({ cx, cy: y2 });
    }
    for (let cy = y1 + 1; cy < y2; cy++) {
        out.push({ cx: x1, cy });
        if (x2 !== x1) out.push({ cx: x2, cy });
    }
    return out;
}

// ── Start inside an NPC's berth (far tap past a standing NPC) ───────────────

/** Is cell (cx, cy) inside any of the berth boxes ({cx1, cy1, cx2, cy2}, inclusive)? */
export function cellInBoxes(cx, cy, boxes) {
    return !!boxes && boxes.some(b => cx >= b.cx1 && cx <= b.cx2 && cy >= b.cy1 && cy <= b.cy2);
}

/**
 * Walkable cells outside every berth box near a start cell, nearest first. The player's search avoids
 * every cell of a standing NPC's berth except the start cell itself, so a player pressed against her
 * (inside the berth) has all eight neighbours avoided and EasyStar finds nothing. The search starts
 * from the first of these the player can walk to instead. `isOpen(cx, cy)` says whether the world grid
 * cell is walkable and on the grid.
 * @returns {{cx:number, cy:number}[]}
 */
export function cellsOutsideBoxes(startCX, startCY, boxes, isOpen, maxRadius = 8) {
    const out = [];
    for (let dy = -maxRadius; dy <= maxRadius; dy++) {
        for (let dx = -maxRadius; dx <= maxRadius; dx++) {
            const cx = startCX + dx, cy = startCY + dy;
            if (!isOpen(cx, cy) || cellInBoxes(cx, cy, boxes)) continue;
            out.push({ cx, cy, d: dx * dx + dy * dy });
        }
    }
    out.sort((a, b) => a.d - b.d);
    return out.map(({ cx, cy }) => ({ cx, cy }));
}
