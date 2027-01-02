/**
 * DOOR SYSTEM
 * ===========
 *
 * Handles door sprites, interactions, transitions, and visibility management.
 * Separated from rooms.js for better modularity and maintainability.
 *
 * NEW: Includes comprehensive door placement with asymmetric alignment fix
 * for variable room sizes using the grid unit system.
 */

import {
    TILE_SIZE,
    GRID_UNIT_WIDTH_PX,
    GRID_UNIT_HEIGHT_PX,
    DOOR_INTERACTION_RANGE
} from '../utils/constants.js';
import { handleUnlock, notifyServerUnlock, playerHoldsRfidCredentialFor } from './unlock-system.js';
import { appendLockedHint, lockedHintDuration, doorRefusalTitle, refusalOptions } from '../utils/locked-hint.js';
import { isRepeatInteraction } from './interaction-repeat.js';
import { waitForRoomReady } from './room-ready.js';

// Door styles (systems/door-styles.js) are reached through window so this file gains no import.
// Without the catalogue (node harnesses) the default parts apply, which are today's keys and frames.
const FALLBACK_PARTS = {
    ns: { closed: 'door_32', sheet: 'door_sheet', openAnim: 'door_open', topAnim: 'door_top', staticOpenFrame: 5, staticTopFrame: 4, tint: null },
    side: { closed: 'door_side_sheet_32', sheet: 'door_side_sheet_32', closedFrame: 0, openAnim: 'door_side_open', openFrame: 4, tint: null }
};
const warnedMissingStyle = new Set();
/**
 * Depth of an N/S door sprite: `usual`, unless the style is `underPlayer` (an opaque doorway with no leaf or arch to
 * walk under). Then it is 8 px less than the doorway's top: below every figure whose art reaches the doorway, and above
 * the north room's layers. The layers of both rooms that sort higher have their tiles cut at these cells.
 */
const nsDoorDepth = (parts, doorY, usual) => (parts?.underPlayer ? doorY - TILE_SIZE - 8 : usual);
/** The spec itself, or the default style when a texture of either axis failed to load (never a missing-texture box). */
function withLoadedTextures(spec) {
    const ds = window.DoorStyles;
    const exists = gameRef?.textures?.exists;
    if (!ds || typeof exists !== 'function' || !spec || spec.style === 'default') return spec;
    for (const axis of ['ns', 'side']) {
        const own = ds.DOOR_STYLES?.[spec.style]?.[axis];
        if (!own) continue; // an axis the style leaves to the default draws the default's art
        if (own.kind === 'sloped') continue; // slopedDecisionFor already draws a sloped door flat when its sheets are missing
        const p = ds.doorParts(spec, axis);
        const absent = [p.closed, p.sheet, p.leaf, p.square].filter(Boolean).find(k => !exists.call(gameRef.textures, k));
        if (absent) {
            if (!warnedMissingStyle.has(spec.style)) {
                warnedMissingStyle.add(spec.style);
                console.warn(`Door style '${spec.style}': texture '${absent}' is not loaded; using the default door`);
            }
            // The tint is dropped on purpose: a stone-room grey on the white default door looks odd.
            return { style: 'default', tint: null };
        }
    }
    return spec;
}
function resolveStyleFor(roomId, connectedRoom, direction) {
    const ds = window.DoorStyles;
    return ds ? withLoadedTextures(ds.resolveDoorStyle(window.gameScenario, roomId, connectedRoom, direction)) : { style: 'default', tint: null };
}
/** Multiply a door part by the style's tint (#rrggbb, already validated by door-styles.js). Wall art is never tinted. */
function applyDoorTint(sprite, tint) {
    if (tint && sprite && typeof sprite.setTint === 'function') {
        const c = parseInt(tint.slice(1), 16);
        sprite.setTint(c);
        // the proximity highlight (interactions.js) puts this back instead of clearing the tint
        sprite._restTint = c;
    }
}
function partsFor(styleSpec, axis) {
    const ds = window.DoorStyles;
    return ds ? ds.doorParts(styleSpec, axis) : FALLBACK_PARTS[axis];
}

// ---------------------------------------------------------------------------------------------
// Sloped doorways (door style sd2, R4 plan section 6). One decision per doorway, taken from the owner
// room's side so both rooms agree; a door that fails a rule draws flat, with a console warning.
// ---------------------------------------------------------------------------------------------

/** doorway key "x|y" -> { sloped, ownerId, otherId, x, y, tint, rule, reason }. */
export const slopedDecisions = new Map();
/**
 * doorway key -> { square, cut, cutKey, cutTex, squareKey, top, topKey, topTex, topH, lintel, lintelKey, lintelTex, thresholdKey, thresholdTex, voidImg, voidKey }:
 * built once, never destroyed when the door opens (the square shows the threshold then); destroyed at scene shutdown.
 */
export const doorwayStyleParts = new Map();
let sd2Profile = null; // lowest opaque row per column, union over every leaf frame and the square

/**
 * Not "cut": doorway key -> { off } while a leaf there is swinging. The black lies behind a moving leaf, so
 * it shows only through the gap the leaf leaves (holdSlopedVoidBehindLeaf).
 */
const swingingDoorways = new Map();

/** Forget every decision, part, opened doorway and profile (tests; disposeSlopedState after destroying the parts). */
export function resetSlopedState() {
    slopedDecisions.clear();
    doorwayStyleParts.clear();
    suppressedCuts.clear();
    openedDoorways.clear();
    frameTopToneCache.clear();
    crossingFade.clear();
    crossingLastNow = null;
    sd2Profile = null;
}

function rawMapJson(type) {
    const m = gameRef?.cache?.tilemap?.get?.(type);
    return m ? (m.json || m.data || null) : null;
}

function roomDoorList(id) {
    const sc = window.gameScenario;
    const pos = window.roomPositions?.[id];
    const dim = window.roomDimensions?.[id];
    const room = sc?.rooms?.[id];
    if (!pos || !dim || !room?.connections) return [];
    return calculateDoorPositionsForRoom(id, pos, dim, room.connections, window.roomPositions || {}, window.roomDimensions || {}, sc);
}

function isSlopedStyleSpec(spec) {
    const parts = partsFor(spec, 'side');
    return parts?.kind === 'sloped';
}

/**
 * The wall cut's draw list for a doorway { ownerId, otherId, x, y }: the painter (west) room's column, which is what
 * the screen shows, for every canvas row it paints. A row only the owner covers (rooms at different y, rare) comes
 * from the owner's map. Room positions are known before either room loads, so load order does not matter.
 */
export function cutDrawListFor(ds, d, canvasTop = d.y - ds.SD2_CUT_ROWS_ABOVE, rows = ds.SD2_CUT_ROWS, colShift = 0) {
    const sc = window.gameScenario;
    const painterPos = window.roomPositions?.[d.otherId];
    const painterH = window.roomDimensions?.[d.otherId]?.heightPx;
    const paints = (worldTop) => !!painterPos && worldTop >= painterPos.y && worldTop + TILE_SIZE <= painterPos.y + painterH;
    const out = [];
    for (const [id, isPainter] of [[d.otherId, true], [d.ownerId, false]]) {
        const pos = window.roomPositions?.[id];
        const json = rawMapJson(sc?.rooms?.[id]?.type);
        if (!pos || !json) continue;
        // Either map can feed the cut, and wallCutDrawList reads layer data directly: a map the wall-cut builder cannot
        // read (chunked, compressed, no layers) is skipped, not thrown on. The painter's own failure is rule 6.
        if (!ds.checkTiledFormat(json, sc.rooms[id].type).ok) continue;
        const col = Math.round((d.x - 16 - pos.x) / TILE_SIZE) + colShift;
        const opened = colShift === 0 ? openedSpans(id, d) : [];
        for (const t of ds.wallCutDrawList(json, col, canvasTop - pos.y, rows)) {
            if (paints(canvasTop + t.dy) !== isPainter) continue;
            // A tile another door on this column took away at runtime (collision.js removeTilesUnderDoor) is an open
            // gap on screen: the cut must not paint it back
            const top = canvasTop + t.dy;
            if (opened.some(([a, b]) => top < b && top + t.sh > a)) continue;
            // The texture the room's layers draw with (a painted wall top may have replaced the sheet)
            out.push({ ...t, key: liveTilesetKey(id, t.key) });
        }
    }
    return out;
}

/**
 * The texture key a room's layers use for the tileset `name`: the loaded tilemap's own binding first, then the
 * wall-top swap rooms.js would make (WallTops.textureFor, given the Scene), then the sheet itself.
 */
export function liveTilesetKey(roomId, name) {
    const sets = window.rooms?.[roomId]?.map?.tilesets;
    const bound = Array.isArray(sets) ? sets.find(t => t?.name === name)?.image?.key : null;
    if (bound && gameRef?.textures?.exists?.(bound)) return bound;
    const swapped = window.WallTops?.textureFor?.(roomId, name, gameRef);
    if (swapped && gameRef?.textures?.exists?.(swapped)) return swapped;
    return name;
}

/**
 * Centre y of every side door on doorway d's column, from both rooms' lists: { sloped: [...], flat: [...],
 * slopedDoors: [{ y, style, tint }] } (style and tint from the decision, or the resolved style before one is taken).
 */
function columnDoorYs(d) {
    const seen = new Set(), sloped = [], flat = [], slopedDoors = [];
    for (const id of [d.otherId, d.ownerId]) {
        for (const o of roomDoorList(id)) {
            if ((o.direction !== 'east' && o.direction !== 'west') || Math.abs(o.x - d.x) >= 2) continue;
            const key = `${Math.round(o.x)}|${Math.round(o.y)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const decided = slopedDecisions.get(key);
            const spec = decided ? { style: decided.style, tint: decided.tint } : resolveStyleFor(id, o.connectedRoom, o.direction);
            const isSloped = decided ? decided.sloped : isSlopedStyleSpec(spec);
            (isSloped ? sloped : flat).push(o.y);
            if (isSloped) slopedDoors.push({ y: o.y, style: spec.style, tint: spec.tint });
        }
    }
    const dk = `${Math.round(d.x)}|${Math.round(d.y)}`;
    if (!seen.has(dk)) { sloped.push(d.y); slopedDoors.push({ y: d.y, style: d.style, tint: d.tint }); }
    return { sloped, flat, slopedDoors };
}

/** Frame-top tones per square texture key, read once (DoorStyles.frameTopTones); null when the sheet gives none. */
const frameTopToneCache = new Map();
function frameTopTonesFor(squareKey) {
    if (frameTopToneCache.has(squareKey)) return frameTopToneCache.get(squareKey);
    const ds = window.DoorStyles;
    let tones = null;
    const tmp = `sd2_tones_${squareKey}`;
    try {
        if (gameRef.textures.exists?.(squareKey)) {
            const tex = gameRef.textures.createCanvas(tmp, 32, 64);
            const ctx = tex.context || tex.getContext?.();
            ctx.drawImage(gameRef.textures.get(squareKey).getSourceImage(), 0, 0);
            const data = ctx.getImageData(0, 0, 32, 64).data;
            const t = ds.frameTopTones((x, y) => Array.from(data.slice((y * 32 + x) * 4, (y * 32 + x) * 4 + 4)));
            // A clear sample pixel means the sheet has no frame there: no band rather than a hole
            if (t.a[3] > 0 && t.b[3] > 0 && t.c[3] > 0) tones = t;
        }
    } catch (e) {
        console.warn(`Sloped door frame top: could not read '${squareKey}':`, e);
    } finally {
        try { gameRef.textures.remove?.(tmp); } catch (_) { /* best effort */ }
    }
    frameTopToneCache.set(squareKey, tones);
    return tones;
}

/**
 * Draw the frame-top band (and near-end bar) of every sloped door on a canvas whose top is world row `top` (h rows)
 * and whose column 0 is column `x0` of the 32-wide wall column: the strip (x0 0) or a lintel (x0 its first column).
 * A door with `open` set also gets its wood jambs (frameJambRects); only the lintel passes it.
 */
function paintFrameTops(ctx, top, h, keepCols, slopedDoors, x0 = 0) {
    const ds = window.DoorStyles;
    if (typeof ctx.fillRect !== 'function') return;
    const sd2Square = ds.doorParts('sd2', 'side')?.square;
    for (const door of slopedDoors) {
        const tones = frameTopTonesFor(ds.doorParts(door.style, 'side')?.square || sd2Square);
        if (!tones) continue;
        const rects = ds.frameTopRects(top, h, [door.y], keepCols, ds.SD2_SQUARE_BLOCK);
        if (door.open) rects.push(...ds.frameJambRects(top, h, [door.y], keepCols, ds.SD2_SQUARE_BLOCK));
        for (const [x, y, w, rh, tone] of rects) {
            const [r, g, b, a] = ds.tintTone(tones[tone], door.tint);
            ctx.fillStyle = `rgba(${r},${g},${b},${a / 255})`;
            ctx.fillRect(x - x0, y, w, rh);
        }
    }
}

/** Scenario key "sideWallDoorway": "through" (DoorStyles.sideDoorwayThrough): the shared wall's object rules. */
const doorwayThrough = () => window.DoorStyles.sideDoorwayThrough?.(window.gameScenario) === true;
/**
 * Scenario key "sideWallDoorway": "cut" (DoorStyles.sideDoorwayCutOut): the old look, a square gap in the wall top with
 * a lintel under figures. Every other scenario runs the wall top unbroken over the doorway, black between the slants.
 */
const doorwayCutOut = () => window.DoorStyles.sideDoorwayCutOut?.(window.gameScenario) === true;

/** Rows and depth of doorway d's wall-top strip (DoorStyles.slopedWallTopSpan), or null. */
function wallTopSpanFor(ds, d) {
    const rect = (id) => {
        const p = window.roomPositions?.[id], m = window.roomDimensions?.[id];
        return p && m ? { x: p.x, y: p.y, w: m.widthPx, h: m.heightPx } : null;
    };
    const a = rect(d.otherId), b = rect(d.ownerId);
    if (!a || !b) return null;
    const others = Object.keys(window.roomPositions || {}).filter(id => id !== d.otherId && id !== d.ownerId).map(rect).filter(Boolean);
    // Every slanted doorway on the column keeps its rows: a third room trims the strip only outside them. "cut" (the
    // old look, a gap and a lintel under figures) trims as before.
    let slopedYs = [];
    if (!doorwayCutOut()) {
        slopedYs = [d.y];
        try { slopedYs = columnDoorYs(d).sloped; } catch (_) { /* rooms not listed yet: d alone */ }
    }
    return ds.slopedWallTopSpan(d.x, [a, b], others, slopedYs);
}

/**
 * World y spans [from, to) of the cells of room `id` that a door other than the doorway `d` opens on the same
 * column: removeTilesUnderDoor takes the 1 x 1 tile under every door that is not a sloped doorway (a sloped one only
 * gives up its hidden walls tile, which the cut never draws). The same door list collision.js walks, so the two
 * agree. A door whose sloped decision is not taken yet counts as sloped when its style says so (rule 4 keeps
 * such neighbours out of the band unless they are 140 px or more away).
 */
function openedSpans(id, d) {
    const spans = [];
    for (const o of roomDoorList(id)) {
        if ((o.direction !== 'east' && o.direction !== 'west') || Math.abs(o.x - d.x) >= 2 || Math.abs(o.y - d.y) < 1) continue;
        const decided = slopedDecisions.get(`${Math.round(o.x)}|${Math.round(o.y)}`);
        const sloped = decided ? decided.sloped : isSlopedStyleSpec(resolveStyleFor(id, o.connectedRoom, o.direction));
        if (!sloped) spans.push([o.y - TILE_SIZE / 2, o.y + TILE_SIZE / 2]);
    }
    return spans;
}

/**
 * Decide, once per doorway, whether a side door whose style is sloped may draw sloped. Returns the decision.
 * `doorInfo` is one calculateDoorPositionsForRoom entry of `roomId`.
 */
function slopedDecisionFor(roomId, doorInfo, tint, style) {
    const { x, y, direction, connectedRoom } = doorInfo;
    const key = `${Math.round(x)}|${Math.round(y)}`;
    const known = slopedDecisions.get(key);
    if (known) return known;
    const ds = window.DoorStyles;
    const ownerId = direction === 'west' ? roomId : connectedRoom;
    const otherId = ownerId === roomId ? connectedRoom : roomId;
    const decision = { sloped: false, ownerId, otherId, x, y, tint, style, rule: 0, reason: '' };
    slopedDecisions.set(key, decision);
    if (!ds?.slopedEligible) { decision.reason = 'no door-style catalogue'; return decision; }
    const sc = window.gameScenario;
    const ownerPos = window.roomPositions?.[ownerId];
    const otherPos = window.roomPositions?.[otherId];
    const mirror = roomDoorList(connectedRoom).find(d => d.connectedRoom === roomId && d.direction === getOppositeDirection(direction));
    const neighbourYs = [roomId, connectedRoom]
        .flatMap(id => roomDoorList(id).map(d => ({ d, id })))
        .filter(({ d }) => (d.direction === 'east' || d.direction === 'west') && Math.abs(d.x - x) < 2 && Math.abs(d.y - y) >= 1)
        .filter(({ d, id }) => isSlopedStyleSpec(resolveStyleFor(id, d.connectedRoom, d.direction)))
        .map(({ d }) => d.y);
    // The painter room (the west room) paints the shared column the player sees, so its map and column feed the cut
    const json = rawMapJson(sc?.rooms?.[otherId]?.type);
    const fmt = json ? ds.checkTiledFormat(json, sc.rooms[otherId].type) : { ok: false, reason: `${sc?.rooms?.[otherId]?.type}: map data is not loaded` };
    const col = otherPos ? Math.round((x - 16 - otherPos.x) / TILE_SIZE) : -1;
    const row = otherPos ? Math.floor((y - otherPos.y) / TILE_SIZE) : -1;
    // A tileset texture the cut needs must be loaded: otherwise the cut would have a hole, so the door draws flat
    if (fmt.ok && otherPos && ownerPos) {
        const missing = cutDrawListFor(ds, decision).find(t => !gameRef?.textures?.exists?.(t.key));
        if (missing) {
            fmt.ok = false;
            fmt.reason = `${sc.rooms[otherId].type}: tileset texture '${missing.key}' is not loaded`;
        }
    }
    // The leaf and square sheets of the style (and the sd2 pair the cut profile is read from) must be loaded: otherwise
    // the doorway would draw a missing-texture box, so the door draws flat
    if (fmt.ok) {
        const sp = partsFor(style, 'side');
        const sd2 = ds.DOOR_STYLES?.sd2?.side;
        const absent = [sp?.sheet, sp?.square, sd2?.leaf, sd2?.square].filter(Boolean).find(k => !gameRef?.textures?.exists?.(k));
        if (absent) {
            fmt.ok = false;
            fmt.reason = `sloped door texture '${absent}' is not loaded`;
        }
    }
    const res = ds.slopedEligible({
        shared: doorInfo.shared === true,
        doorYA: y,
        doorYB: mirror ? mirror.y : NaN,
        posYA: ownerPos ? ownerPos.y : 0,
        posYB: otherPos ? otherPos.y : 0,
        neighbourYs,
        ownerHasTile: !fmt.ok || !!(json && ds.hasVisibleTileAt(json, col, row)), // an unreadable map is reported by rule 6, not rule 5
        formatOk: fmt.ok,
        formatReason: fmt.reason
    });
    decision.sloped = res.ok;
    decision.rule = res.rule;
    decision.reason = res.reason;
    if (!res.ok) console.warn(`Door ${ownerId} <-> ${otherId} uses sd2 but ${res.reason}; it draws flat`);
    return decision;
}

/** Is the doorway at this world point a sloped one? (collision.js asks, through window, to keep the sheet tile.) */
export function isSlopedDoorway(x, y) {
    return slopedDecisions.get(`${Math.round(x)}|${Math.round(y)}`)?.sloped === true;
}
window.isSlopedDoorway = isSlopedDoorway;

/** Alpha of one texture frame region as a flat w*h array, read through the scene's own canvas texture. */
function readAlpha(textureKey, w, h, frameCount) {
    const tex = gameRef.textures.createCanvas(`sd2_profile_${textureKey}`, w * frameCount, h);
    const ctx = tex.context || tex.getContext?.();
    ctx.drawImage(gameRef.textures.get(textureKey).getSourceImage(), 0, 0);
    const data = ctx.getImageData(0, 0, w * frameCount, h).data;
    gameRef.textures.remove?.(`sd2_profile_${textureKey}`);
    const frames = [];
    for (let f = 0; f < frameCount; f++) {
        const a = new Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = data[(y * w * frameCount + f * w + x) * 4 + 3];
        frames.push(a);
    }
    return frames;
}

/** The union cut profile (frame rows) over every leaf frame and the square; cached. */
function cutProfile() {
    if (sd2Profile) return sd2Profile;
    const ds = window.DoorStyles;
    const side = ds.DOOR_STYLES.sd2.side;
    const leaf = readAlpha(side.leaf, 32, 64, 5).map(a => ds.cutProfileFromAlpha(a, 32, 64));
    const square = readAlpha(side.square, 32, 64, 1).map(a => ds.cutProfileFromAlpha(a, 32, 64));
    sd2Profile = ds.unionProfiles([...leaf, ...square]);
    return sd2Profile;
}

function buildWallCut(decision) {
    const ds = window.DoorStyles;
    const key = `sd2cut_${Math.round(decision.x)}_${Math.round(decision.y)}`;
    // The canvas is SD2_CUT_ROWS tall: SD2_CUT_ROWS_ABOVE above the doorway centre and 48 below. The art frame's top
    // (the leaf's origin is (0.5, 0.75) of 64 rows) is canvas row SD2_CUT_ART_TOP.
    const list = cutDrawListFor(ds, decision);
    // A missing tileset texture would leave a hole in the cut: refuse (the caller cleans up; the decision step has
    // already made the door flat when it saw one missing)
    const missing = list.find(t => !gameRef.textures.exists?.(t.key));
    if (missing) {
        console.error(`Sloped door cut ${key}: tileset texture '${missing.key}' is not loaded; the cut is not built`);
        throw new Error(`tileset texture '${missing.key}' is not loaded`);
    }
    if (gameRef.textures.exists?.(key)) gameRef.textures.remove?.(key); // a leftover from an earlier failed build
    const tex = gameRef.textures.createCanvas(key, 32, ds.SD2_CUT_ROWS);
    if (!tex) throw new Error(`could not create the canvas texture ${key}`);
    try {
        paintWallCut(tex, decision, list, false);
    } catch (e) {
        gameRef.textures.remove?.(key);
        throw e;
    }
    return { key, tex };
}

/** Draw the wall cut onto its canvas (repaint: clear it first). */
function paintWallCut(tex, decision, list, repaint) {
    const ds = window.DoorStyles;
    const ctx = tex.context || tex.getContext?.();
    if (repaint) ctx.clearRect(0, 0, 32, ds.SD2_CUT_ROWS);
    for (const t of list) {
        ctx.drawImage(gameRef.textures.get(t.key).getSourceImage(), t.sx, t.sy, t.sw, t.sh, t.dx, t.dy, t.sw, t.sh);
    }
    const profile = cutProfile();
    // Door columns are cut down to the profile (rows above the top slope too, so the north frame stays behind a
    // figure); columns the art does not cover are cleared whole (no wood patch). The cut is the wedge only:
    // cutKeepCols (sd2: the cap stripe, X20-31) belong to the wall-top strip, so the cut clears them whole too.
    // cutClearCols is the opt-in to clear more. Both come from the resolved style's side; sd2's own only when that
    // style has none.
    const side = ds.doorParts(decision.style, 'side');
    const clearCols = side?.cutClearCols || ds.sd2CutClearCols();
    const keepCols = side?.cutKeepCols || ds.sd2CutKeepCols();
    for (const r of ds.wallCutClearRects(profile, ds.SD2_CUT_ROWS, [...clearCols, ...keepCols], ds.SD2_CUT_ART_TOP)) ctx.clearRect(...r);
    // Nothing of the wedge over a room stacked below: its back wall draws over this wall (and fades)
    const span = wallTopSpanFor(ds, decision);
    const cutTop = decision.y - ds.SD2_CUT_ROWS_ABOVE;
    if (span && span.bottom < cutTop + ds.SD2_CUT_ROWS) {
        const from = Math.max(0, span.bottom - cutTop);
        ctx.clearRect(0, from, 32, ds.SD2_CUT_ROWS - from);
    }
    tex.refresh?.();
}

/**
 * The wall-top strip of doorway d: the cap columns of the shared column over the strip's rows (slopedWallTopSpan),
 * with the frame-top band of every sloped door on the column drawn over it, then every sloped gap (the square
 * block's rows, all the lintel's columns) and the rows around flat doors on the column cleared. d's lintel canvas
 * (sd2lin_, lintelRect with the kept columns: sd2 12 x 36) is painted from the column's own rows with d's frame top,
 * and draws under figures in the gap. That is the "cut" look (doorwayCutOut()); otherwise the strip has no frame tops
 * and no sloped gaps, and no lintel image is made.
 * Returns { key, tex, span, h, lintelKey, lintelTex, lintelRect } or null.
 */
function buildWallTopStrip(d, existing = null, existingH = 0, existingLintel = null) {
    const ds = window.DoorStyles;
    const span = wallTopSpanFor(ds, d);
    if (!span) return null;
    const h = Math.round(span.bottom - span.top);
    const key = `sd2top_${Math.round(d.x)}_${Math.round(d.y)}`;
    const list = cutDrawListFor(ds, d, span.top, h).filter(t => gameRef.textures.exists?.(t.key));
    let tex = existing;
    if (!tex || existingH !== h) {
        if (gameRef.textures.exists?.(key)) gameRef.textures.remove?.(key);
        tex = gameRef.textures.createCanvas(key, 32, h);
        if (!tex) throw new Error(`could not create the canvas texture ${key}`);
    }
    const B = ds.SD2_SQUARE_BLOCK;
    const side = ds.doorParts(d.style, 'side');
    const keepCols = side?.cutKeepCols || ds.sd2CutKeepCols();
    const lr = ds.lintelRect(d.x, d.y, B, keepCols), lx0 = lr.x - (d.x - 16);
    const lintelKey = `sd2lin_${Math.round(d.x)}_${Math.round(d.y)}`;
    let lintelTex = existingLintel;
    if (!lintelTex) {
        if (gameRef.textures.exists?.(lintelKey)) gameRef.textures.remove?.(lintelKey); // a leftover from an earlier failed build
        lintelTex = gameRef.textures.createCanvas(lintelKey, lr.w, lr.h);
        if (!lintelTex) throw new Error(`could not create the canvas texture ${lintelKey}`);
    }
    const ctx = tex.context || tex.getContext?.();
    if (tex === existing) ctx.clearRect(0, 0, 32, h);
    for (const t of list) {
        ctx.drawImage(gameRef.textures.get(t.key).getSourceImage(), t.sx, t.sy, t.sw, t.sh, t.dx, t.dy, t.sw, t.sh);
    }
    const ys = columnDoorYs(d);
    const cutOut = doorwayCutOut();
    if (cutOut) paintFrameTops(ctx, span.top, h, keepCols, ys.slopedDoors);
    // The columns outside the cap and the rows around flat doors, then the sloped gaps (all 32 columns kept in that
    // call, so it gives only the gap rects). A gap is cleared as wide as the lintel, which draws those columns behind
    // the figure: a cap column left here would run down the face of anyone standing in the open doorway.
    const gap = { ...B, x0: lx0, x1: lx0 + lr.w - 1 };
    for (const r of ds.wallTopStripClearRects(span.top, h, keepCols, [], ys.flat, B, cutOut ? [] : ys.sloped)) ctx.clearRect(...r);
    // Not "cut": no sloped gaps, so the cap runs unbroken over the doorway and over anyone in it
    if (cutOut) for (const r of ds.wallTopStripClearRects(span.top, h, [[0, 31]], ys.sloped, [], gap)) ctx.clearRect(...r);
    tex.refresh?.();
    paintLintel(d, lintelTex, lr, keepCols, span);
    // Rows of the strip inside the pair's back-wall band (updateWallTopBand)
    const pairTop = Math.max(window.roomPositions[d.otherId].y, window.roomPositions[d.ownerId].y);
    const bandH = cutOut ? 0 : Math.max(0, pairTop + ds.BACK_WALL_PX - span.top);
    return { key, tex, span, h, bandH, lintelKey, lintelTex, lintelRect: lr };
}

/**
 * The lintel: the column's own rows over its rect and d's frame top (with the wood jambs while the doorway is open),
 * whatever rows the strip spans (a room north of the pair starts the strip below the back-wall band, which may hold
 * part of the block). Rows from a room stacked below (span.bottom) are cleared, as the strip ends there.
 */
function paintLintel(d, lintelTex, lr, keepCols, span) {
    const ds = window.DoorStyles;
    const lx0 = lr.x - (d.x - 16);
    const lctx = lintelTex.context || lintelTex.getContext?.();
    lctx.clearRect(0, 0, lr.w, lr.h);
    for (const t of cutDrawListFor(ds, d, lr.y, lr.h)) {
        if (!gameRef.textures.exists?.(t.key)) continue;
        lctx.drawImage(gameRef.textures.get(t.key).getSourceImage(), t.sx, t.sy, t.sw, t.sh, t.dx - lx0, t.dy, t.sw, t.sh);
    }
    const open = openedDoorways.has(`${Math.round(d.x)}|${Math.round(d.y)}`);
    paintFrameTops(lctx, lr.y, lr.h, keepCols, [{ y: d.y, style: d.style, tint: d.tint, open }], lx0);
    if (span.bottom < lr.y + lr.h) {
        const cut = Math.max(0, span.bottom - lr.y);
        lctx.clearRect(0, cut, lr.w, lr.h - cut);
    }
    lintelTex.refresh?.();
}

/**
 * The threshold that replaces the square once the doorway is open: the square, then the painter room's floor from
 * the cell west of the column over the square block's inner rows, so the gap reads as floor edged by the square.
 */
function buildThreshold(d, squareKey, existing = null) {
    const ds = window.DoorStyles;
    const key = `sd2thr_${Math.round(d.x)}_${Math.round(d.y)}`;
    let tex = existing;
    if (!tex) {
        if (gameRef.textures.exists?.(key)) gameRef.textures.remove?.(key); // a leftover from an earlier failed build
        tex = gameRef.textures.createCanvas(key, 32, 64);
        if (!tex) return null;
    }
    const ctx = tex.context || tex.getContext?.();
    if (tex === existing) ctx.clearRect(0, 0, 32, 64);
    const sq = gameRef.textures.get(squareKey)?.getSourceImage?.();
    if (sq) {
        ctx.drawImage(sq, 0, 0);
        // The sprite tint is cleared once open (the floor must not take it), so the style's tint is multiplied into the square's own pixels here
        if (d.tint && typeof ctx.fillRect === 'function') {
            ctx.globalCompositeOperation = 'multiply';
            ctx.fillStyle = d.tint;
            ctx.fillRect(0, 0, 32, 64);
            ctx.globalCompositeOperation = 'destination-in';
            ctx.drawImage(sq, 0, 0);
            ctx.globalCompositeOperation = 'source-over';
        }
    }
    const B = ds.SD2_SQUARE_BLOCK;
    const r0 = B.y0 + 1, r1 = B.y1; // canvas rows [r0, r1): the block without its top and bottom rows
    const frameTop = d.y - 48;
    for (const t of cutDrawListFor(ds, d, frameTop, 64, -1)) {
        if (!gameRef.textures.exists?.(t.key)) continue;
        const a = Math.max(r0, t.dy), b = Math.min(r1, t.dy + t.sh);
        if (b <= a) continue;
        ctx.drawImage(gameRef.textures.get(t.key).getSourceImage(), t.sx + B.x0, t.sy + (a - t.dy), B.x1 - B.x0 + 1, b - a, B.x0, a, B.x1 - B.x0 + 1, b - a);
    }
    tex.refresh?.();
    return { key, tex };
}

/**
 * Depth of the open threshold: floor, so no figure is hidden by it where the room's own floor layers would not
 * already hide it. min(leaf depth, max(highest tile layer of the two rooms + 0.02, doorY - 38.5)); the layers come
 * from roomLayerDepths, the one place their depths are worked out. With neither room loaded it is the leaf depth.
 */
export function openThresholdDepth(d) {
    const leaf = window.DoorStyles.slopedDoorDepths(d.y).leaf;
    let top = -Infinity;
    for (const id of [d.ownerId, d.otherId]) {
        const depths = window.rooms?.[id] ? window.roomLayerDepthsFor?.(id) : null;
        if (depths) top = Math.max(top, ...Object.values(depths));
    }
    if (top === -Infinity) return leaf;
    return Math.min(leaf, Math.max(top + 0.02, d.y - 38.5));
}

/** Doorway keys opened at least once: their square shows the threshold. */
const openedDoorways = new Set();

/**
 * Not "cut": the black between the slants of an open sloped doorway (sd2void_, 32x64, placed like the leaf),
 * made on the first open and shown while the doorway is in openedDoorways or its leaf is swinging. Under figures:
 * just above a leaf that has stopped open, just below one that is moving.
 */
function showDoorwayVoid(key, d, parts) {
    if (!(openedDoorways.has(key) || swingingDoorways.has(key)) || !parts || doorwayCutOut()) return;
    try {
        if (!parts.voidImg) {
            const ds = window.DoorStyles;
            const { leaf, openFrame } = ds.doorParts(d.style, 'side'); // every sloped side names its own leaf
            const alpha = readAlpha(leaf, 32, 64, openFrame + 1)[openFrame];
            const voidKey = `sd2void_${Math.round(d.x)}_${Math.round(d.y)}`;
            if (gameRef.textures.exists?.(voidKey)) gameRef.textures.remove?.(voidKey); // a leftover from an earlier failed build
            const tex = gameRef.textures.createCanvas(voidKey, 32, 64);
            if (!tex) throw new Error(`could not create the canvas texture ${voidKey}`);
            parts.voidKey = voidKey; // recorded first, so destroyDoorwayParts can remove it
            const ctx = tex.context || tex.getContext?.();
            ctx.fillStyle = '#000';
            for (const r of ds.openLeafVoidRects(alpha, 32, 64)) ctx.fillRect(...r);
            tex.refresh?.();
            parts.voidImg = gameRef.add.image(d.x, d.y, voidKey);
            parts.voidImg.setOrigin(0.5, 0.75);
            parts.voidImg.doorPart = doorPartOf(d);
        }
        parts.voidImg.setDepth(window.DoorStyles.slopedDoorDepths(d.y).leaf + (swingingDoorways.has(key) ? -0.004 : 0.004));
        parts.voidImg.setVisible(true);
        parts.voidImg.setAlpha(1);
    } catch (e) {
        console.warn(`Sloped door void at ${key} failed:`, e);
    }
}

function hideDoorwayVoid(key) {
    const img = doorwayStyleParts.get(key)?.voidImg;
    img?.setVisible(false);
    img?.setAlpha(0);
}

function endSwing(key) {
    swingingDoorways.get(key)?.off();
    swingingDoorways.delete(key);
}

/**
 * Not "cut": the leaf at this doorway has just started to swing, either way. The black goes behind it until
 * the animation ends, then in front of an open leaf, or away from a shut one. A leaf destroyed mid-swing takes the
 * black with it (a later room load repaints an open doorway). A suppressed twin is not the leaf on screen.
 */
export function holdSlopedVoidBehindLeaf(x, y, leaf) {
    if (doorwayCutOut()) return;
    const key = `${Math.round(x)}|${Math.round(y)}`;
    const d = slopedDecisions.get(key);
    if (!d?.sloped || leaf?.visualSuppressed || typeof leaf?.on !== 'function') return;
    endSwing(key);
    const settle = () => {
        endSwing(key);
        if (openedDoorways.has(key)) showDoorwayVoid(key, d, doorwayStyleParts.get(key));
        else hideDoorwayVoid(key);
    };
    const gone = () => { endSwing(key); hideDoorwayVoid(key); };
    const events = [['animationcomplete', settle], ['animationstop', settle], ['destroy', gone]];
    for (const [name, fn] of events) leaf.on(name, fn);
    swingingDoorways.set(key, { off: () => { for (const [name, fn] of events) leaf.off?.(name, fn); } });
    showDoorwayVoid(key, d, doorwayStyleParts.get(key));
}

/**
 * Outside the "cut" look the square (shut) and the threshold (open) lie wholly under the wall-top strip's columns
 * (SD2_SQUARE_BLOCK, x 22-29). Cropped to the columns left of the block, they can never show as a block where the
 * strip should be, even with the strip missing (far room not loaded, a repaint failed). "cut" keeps them whole.
 */
function cropSquareUnderStrip(square) {
    if (!square || typeof square.setCrop !== 'function') return;
    if (doorwayCutOut()) { if (square.isCropped) square.setCrop(); return; }
    square.setCrop(0, 0, window.DoorStyles.SD2_SQUARE_BLOCK.x0, 64);
}

/** Show the threshold in place of the square (doorway opened, or its parts built after it opened). */
function applyThreshold(key, d, parts) {
    showDoorwayVoid(key, d, parts);
    if (!openedDoorways.has(key) || !parts?.square) return;
    try {
        // One canvas per doorway, repainted in place on every later call
        const thr = buildThreshold(d, parts.squareKey, parts.thresholdTex || null);
        if (!thr) return;
        const fresh = parts.thresholdKey !== thr.key || parts.thresholdTex !== thr.tex;
        parts.thresholdKey = thr.key;
        parts.thresholdTex = thr.tex;
        if (fresh) parts.square.setTexture?.(thr.key);
        parts.square.clearTint?.();
        parts.square._restTint = undefined;
        parts.square.setDepth(openThresholdDepth(d));
        cropSquareUnderStrip(parts.square);
    } catch (e) {
        console.warn(`Sloped door threshold at ${key} failed:`, e);
    }
}

/** A sloped doorway opened (createAnimatedDoorOnOppositeSide): its square becomes the threshold. */
export function markSlopedDoorwayOpen(x, y) {
    const key = `${Math.round(x)}|${Math.round(y)}`;
    const d = slopedDecisions.get(key);
    if (!d?.sloped) return;
    openedDoorways.add(key);
    applyThreshold(key, d, doorwayStyleParts.get(key));
    repaintFrame(key, d);
}

/**
 * Repaint doorway d's lintel in place, so the open jambs come or go; the strip does not change with the door. Nothing
 * before the lintel is built: its first paint (ensureWallTopStrip, on a room load) reads openedDoorways itself.
 */
function repaintFrame(key, d) {
    const parts = doorwayStyleParts.get(key);
    if (!parts?.lintelTex) return;
    try {
        const ds = window.DoorStyles;
        const span = wallTopSpanFor(ds, d);
        if (!span) return;
        const keepCols = ds.doorParts(d.style, 'side')?.cutKeepCols || ds.sd2CutKeepCols();
        paintLintel(d, parts.lintelTex, ds.lintelRect(d.x, d.y, ds.SD2_SQUARE_BLOCK, keepCols), keepCols, span);
    } catch (e) { console.warn(`Sloped door lintel repaint at ${key} failed:`, e); }
}

/** A sloped gate shut again (door-gates.js): the threshold goes back to the shut square. */
export function markSlopedDoorwayClosed(x, y) {
    const key = `${Math.round(x)}|${Math.round(y)}`;
    const d = slopedDecisions.get(key);
    if (!d?.sloped || !openedDoorways.delete(key)) return;
    repaintFrame(key, d);
    const parts = doorwayStyleParts.get(key);
    endSwing(key);
    hideDoorwayVoid(key);
    if (!parts?.square) return;
    try {
        parts.square.setTexture?.(parts.squareKey);
        parts.square.setDepth(window.DoorStyles.slopedDoorDepths(d.y).square);
        applyDoorTint(parts.square, d.tint);
        cropSquareUnderStrip(parts.square);
        parts.thresholdKey = null;   // the next open repaints the texture swap
    } catch (e) {
        console.warn(`Sloped door square restore at ${key} failed:`, e);
    }
}
if (typeof window !== 'undefined') {
    window.markSlopedDoorwayOpen = markSlopedDoorwayOpen;
    window.markSlopedDoorwayClosed = markSlopedDoorwayClosed;
    window.holdSlopedVoidBehindLeaf = holdSlopedVoidBehindLeaf;
}

/** Repaint the cut and the strip from the rooms' live textures (a painted wall top swapped in at load). */
function repaintDoorwayParts(key, d, parts) {
    const ds = window.DoorStyles;
    try {
        const list = cutDrawListFor(ds, d);
        if (parts.cutTex && !list.some(t => !gameRef.textures.exists?.(t.key))) paintWallCut(parts.cutTex, d, list, true);
    } catch (e) { console.warn(`Sloped door cut repaint at ${key} failed:`, e); }
    try {
        ensureWallTopStrip(d, parts);
    } catch (e) { console.warn(`Sloped door wall-top repaint at ${key} failed:`, e); }
    applyThreshold(key, d, parts);
}

/** The two rooms a doorway's pieces belong to: room-dormancy.js shows them while either room is awake. */
const doorPartOf = (d) => ({ roomId: d.ownerId, connectedRoom: d.otherId });

/**
 * Build or repaint doorway d's wall-top strip and its image: placed at the door point (room dormancy keeps door
 * parts awake by that point), origin so its top is span.top, depth span.depth. Hidden until showCutIfPainted.
 */
function ensureWallTopStrip(d, parts) {
    const built = buildWallTopStrip(d, parts.topTex || null, parts.topH || 0, parts.lintelTex || null);
    if (!built) return;
    const swapped = built.tex !== parts.topTex;
    // Recorded first, so a failure below still lets destroyDoorwayParts remove the canvases
    parts.topKey = built.key;
    parts.topTex = built.tex;
    parts.topH = built.h;
    parts.bandH = built.bandH;
    parts.bandCut = false;
    parts.top?.setCrop?.();
    parts.lintelKey = built.lintelKey;
    parts.lintelTex = built.lintelTex;
    if (!parts.top) {
        parts.top = gameRef.add.image(d.x, d.y, built.key);
        parts.top.setVisible(false);
        parts.top.setAlpha(0);
        parts.top.doorPart = doorPartOf(d);
    } else if (swapped) {
        parts.top.setTexture?.(built.key);
    }
    parts.top.setOrigin(0.5, (d.y - built.span.top) / built.h);
    parts.top.setDepth(built.span.depth);
    // The lintel: placed at the door point too, origin so its top-left is its rect's (lintelRect with the kept columns)
    if (!parts.lintel && doorwayCutOut()) {
        const ds = window.DoorStyles;
        const r = built.lintelRect;
        parts.lintel = gameRef.add.image(d.x, d.y, built.lintelKey);
        parts.lintel.setOrigin((d.x - r.x) / r.w, (d.y - r.y) / r.h);
        parts.lintel.setDepth(ds.slopedDoorDepths(d.y).lintel);
        parts.lintel.setVisible(false);
        parts.lintel.setAlpha(0);
        parts.lintel.doorPart = doorPartOf(d);
    }
}

/** Destroy a doorway's images and remove its canvas textures (scene shutdown, a failed build). */
function destroyDoorwayParts(parts) {
    if (!parts) return;
    for (const o of [parts.square, parts.cut, parts.top, parts.lintel, parts.voidImg]) {
        try { o?.destroy?.(); } catch (_) { /* already gone with the scene */ }
    }
    for (const k of [parts.cutKey, parts.topKey, parts.lintelKey, parts.thresholdKey, parts.voidKey]) {
        try { if (k && gameRef?.textures?.exists?.(k)) gameRef.textures.remove?.(k); } catch (_) { /* best effort */ }
    }
    parts.square = parts.cut = parts.top = parts.lintel = parts.voidImg = null;
    parts.cutTex = parts.topTex = parts.lintelTex = parts.thresholdTex = null;
}

/** Destroy every doorway's parts and forget the sloped state (scene shutdown). */
export function disposeSlopedState() {
    for (const key of [...swingingDoorways.keys()]) endSwing(key);
    for (const parts of doorwayStyleParts.values()) destroyDoorwayParts(parts);
    resetSlopedState();
}

/**
 * Build, once per sloped doorway, the square and the wall cut, and show them as the rooms load. Called from
 * rooms.js after a room's layers exist. The square shows as soon as either room has built it; the wall cut
 * shows once both rooms are loaded (it is built from the painter room's map, so either load order gives the same pixels).
 */
export function buildDoorStyleParts(roomId) {
    if (!gameRef || !window.DoorStyles) return;
    const side = window.DoorStyles.DOOR_STYLES.sd2?.side;
    for (const [key, d] of slopedDecisions) {
        if (!d.sloped || (d.ownerId !== roomId && d.otherId !== roomId)) continue;
        let parts = doorwayStyleParts.get(key);
        if (!parts) {
            parts = { square: null, cut: null, cutKey: null, cutTex: null, squareKey: null, top: null, topKey: null, topTex: null, topH: 0, lintel: null, lintelKey: null, lintelTex: null, thresholdKey: null, thresholdTex: null, voidImg: null, voidKey: null, ownerId: d.ownerId };
            try {
                const depths = window.DoorStyles.slopedDoorDepths(d.y);
                // The cut first: it is the part that can fail, and it leaves nothing behind when it does
                const built = buildWallCut(d);
                parts.cutKey = built.key;
                parts.cutTex = built.tex;
                // The square's texture is the resolved style's (eh_lodge_light_sd2 has a light one); sd2's when it has none
                parts.squareKey = window.DoorStyles.doorParts(d.style, 'side')?.square || side.square;
                // The cut is the wedge over figures; the square lies on the floor of the gap, under figures
                parts.cut = gameRef.add.image(d.x, d.y, parts.cutKey);
                parts.cut.setOrigin(0.5, window.DoorStyles.SD2_CUT_ORIGIN_Y);
                parts.cut.setDepth(depths.cut);
                parts.cut.setVisible(false);
                parts.cut.setAlpha(0);
                parts.cut.doorPart = doorPartOf(d);
                parts.square = gameRef.add.image(d.x, d.y, parts.squareKey);
                parts.square.setOrigin(0.5, 0.75);
                parts.square.setDepth(depths.square);
                parts.square.doorPart = doorPartOf(d);
                applyDoorTint(parts.square, d.tint);
                cropSquareUnderStrip(parts.square);
                // The wall top over the whole shared wall, shown with the cut
                ensureWallTopStrip(d, parts);
                doorwayStyleParts.set(key, parts);
            } catch (e) {
                // No stray image and no canvas key left, so the next room load can try again cleanly
                destroyDoorwayParts(parts);
                console.error(`Could not build the sloped door parts at ${key}:`, e);
                continue;
            }
            applyThreshold(key, d, parts); // opened before either room built its parts
        } else {
            // A later load of either room: pick up a painted wall top and the doors decided since
            repaintDoorwayParts(key, d, parts);
        }
        if (d.otherId === roomId) suppressedCuts.delete(key); // the painter room (re)loaded
        showCutIfPainted(key, d, parts);
    }
}
window.buildDoorStyleParts = buildDoorStyleParts;

/** Doorway keys whose painter room was given back (restoreSeamHiding): the cut stays hidden until it loads again. */
const suppressedCuts = new Set();

/**
 * The cut copies the painter room's column, so it shows only while the painter room is loaded and the owner's copy of
 * that column is hidden (the two rooms are paired as a seam). Without the seam facts (node harnesses) both rooms
 * existing is enough. The wall-top strip follows DoorStyles.wallTopStripShown.
 */
function showCutIfPainted(key, d, parts) {
    const rooms = window.rooms;
    let show = !!(rooms?.[d.ownerId] && rooms?.[d.otherId]) && !suppressedCuts.has(key);
    if (show && typeof window.seamPairsForRoom === 'function') {
        show = window.seamPairsForRoom(d.ownerId).some(p => p.westId === d.otherId && p.eastId === d.ownerId);
    }
    const showTop = window.DoorStyles.wallTopStripShown(!doorwayCutOut(), !!rooms?.[d.ownerId], !!rooms?.[d.otherId], show);
    for (const [o, on] of [[parts.cut, show], [parts.top, showTop], [parts.lintel, show]]) {
        if (!o) continue;
        o.setVisible(on);
        o.setAlpha(on ? 1 : 0);
    }
}

/** The painter (west) room's seam is given back (rooms.js restoreSeamHiding): hide the cuts that copy its column. */
export function hideSlopedCutsFor(westId) {
    for (const [key, d] of slopedDecisions) {
        const parts = doorwayStyleParts.get(key);
        if (!d.sloped || d.otherId !== westId || !parts) continue;
        suppressedCuts.add(key);
        showCutIfPainted(key, d, parts);
    }
}
window.hideSlopedCutsFor = hideSlopedCutsFor;

/**
 * A room was dropped from window.rooms (rooms.js discardFailedRoom, a preview build left half-built): hide every cut
 * that copies it or sits on it. The painter's cut stays hidden until that room loads again (buildDoorStyleParts lifts
 * it); an owner's cut is re-evaluated, which hides it while the owner is missing.
 */
export function hideSlopedCutsForDiscarded(roomId) {
    hideSlopedCutsFor(roomId);
    for (const [key, d] of slopedDecisions) {
        const parts = doorwayStyleParts.get(key);
        if (d.sloped && d.ownerId === roomId && parts) showCutIfPainted(key, d, parts);
    }
}
window.hideSlopedCutsForDiscarded = hideSlopedCutsForDiscarded;

/** "through" only: doorway key -> crossing fade k, kept only while k < 1 (the parts draw at full alpha otherwise). */
const crossingFade = new Map();
let crossingLastNow = null;
const CROSSING_MAX_DT = 250;

/** A figure's collision body as { left, right, feetY }, or null (no body, hidden, gone). */
function crossingBody(s) {
    const b = s?.body;
    if (!b || s.visible === false || s.active === false) return null;
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) return null;
    return { left: b.x, right: b.x + (b.width ?? 0), feetY: b.y + (b.height ?? 0) };
}

function prefersReducedMotion() {
    try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch (e) { return false; }
}

/**
 * Per frame (core/game.js update, after behindWallFade): while either room's back wall is faded for a player behind
 * it, the wall-top strip leaves out its rows in that band, so the room layers there fade as they should.
 */
export function updateWallTopBand() {
    const fade = window.behindWallFade;
    if (!fade?.kOf) return;
    for (const [key, d] of slopedDecisions) {
        const parts = doorwayStyleParts.get(key);
        if (!parts?.top || !parts.bandH) continue;
        const cut = fade.kOf(d.ownerId) < 1 || fade.kOf(d.otherId) < 1;
        if (cut === !!parts.bandCut) continue;
        parts.bandCut = cut;
        if (cut) parts.top.setCrop(0, parts.bandH, 32, parts.topH - parts.bandH);
        else parts.top.setCrop();
    }
}
window.updateWallTopBand = updateWallTopBand;

/**
 * "through" only, per frame (core/game.js update): the wall-top strip and the wall cut of every sloped doorway ease to
 * DoorStyles.CROSSING_FADE_ALPHA while the doorway is open and the player or an NPC is in its crossing, and back once
 * it is clear or shut. Otherwise (the
 * default look and "cut": nothing fades), or with no sloped doorway, it returns before any work. npcSprites is a function giving the NPC sprites, called only past that check.
 * Parts are written only while shown (showCutIfPainted sets 1 or 0; the next frame puts k back).
 */
export function updateSideWallThrough(now, npcSprites = null) {
    if (!doorwayThrough() || slopedDecisions.size === 0) return;
    const ds = window.DoorStyles;
    let dt = 0;
    if (crossingLastNow !== null && Number.isFinite(now) && now > crossingLastNow) dt = Math.min(CROSSING_MAX_DT, now - crossingLastNow);
    if (Number.isFinite(now)) crossingLastNow = now;
    let bodies = null;
    const reduced = prefersReducedMotion();
    for (const [key, d] of slopedDecisions) {
        const parts = doorwayStyleParts.get(key);
        if (!d.sloped || !parts) continue;
        const shown = [parts.top, parts.cut].filter(o => o && o.visible);
        if (!shown.length && !crossingFade.has(key)) continue;
        if (!bodies) {
            bodies = [crossingBody(window.player)];
            const npcs = typeof npcSprites === 'function' ? npcSprites() : npcSprites;
            for (const s of npcs || []) bodies.push(crossingBody(s));
            bodies = bodies.filter(Boolean);
        }
        const target = shown.length && openedDoorways.has(key) && ds.crossingOccupied(d, bodies) ? ds.CROSSING_FADE_ALPHA : 1;
        const before = crossingFade.get(key) ?? 1;
        if (before >= 1 && target === 1) continue;
        const k = ds.stepCrossingFade(before, target, dt, reduced);
        if (k >= 1) crossingFade.delete(key);
        else crossingFade.set(key, k);
        for (const o of shown) o.setAlpha(Math.min(1, k));
    }
}
window.updateSideWallThrough = updateSideWallThrough;

/**
 * "through" only: the shared wall column of every sloped doorway as { x, y, w, h } (world px, the wall-top strip's
 * rows), for item-drop.js, which never lands a drop there. [] without the key.
 */
export function sharedSideWallColumns() {
    if (!doorwayThrough()) return [];
    const ds = window.DoorStyles;
    const out = [];
    for (const d of slopedDecisions.values()) {
        if (!d.sloped) continue;
        const span = wallTopSpanFor(ds, d);
        if (span) out.push({ x: d.x - 16, y: span.top, w: 32, h: span.bottom - span.top });
    }
    return out;
}
window.sharedSideWallColumns = sharedSideWallColumns;


let gameRef = null;
let rooms = null;

// Global toggle for disabling locks during testing
window.DISABLE_LOCKS = false; // Set to true in console to bypass all lock checks (doors and items)

// Console helper functions for testing
window.toggleLocks = function() {
    window.DISABLE_LOCKS = !window.DISABLE_LOCKS;
    console.log(`Locks ${window.DISABLE_LOCKS ? 'DISABLED' : 'ENABLED'} for testing (affects doors and items)`);
    return window.DISABLE_LOCKS;
};

window.disableLocks = function() {
    window.DISABLE_LOCKS = true;
    console.log('Locks DISABLED for testing - all doors and items will open/unlock without minigames');
};

window.enableLocks = function() {
    window.DISABLE_LOCKS = false;
    console.log('Locks ENABLED - doors and items will require proper unlocking');
};

// Door transition cooldown system
let lastDoorTransitionTime = 0;
const DOOR_TRANSITION_COOLDOWN = 1000; // 1 second cooldown between transitions
let lastDoorTransition = null; // Track the last door transition to prevent repeats

// ============================================================================
// DOOR PLACEMENT FUNCTIONS WITH ASYMMETRIC ALIGNMENT FIX
// ============================================================================

/**
 * Helper to convert world position to grid coordinates
 */
function worldToGrid(worldX, worldY) {
    return {
        gridX: Math.floor(worldX / GRID_UNIT_WIDTH_PX),
        gridY: Math.floor(worldY / GRID_UNIT_HEIGHT_PX)
    };
}

/**
 * The width a room takes up when placed: its sheet width, less the shared wall column of an 11/16/21 wide
 * sheet. N/S single doors sit at x + this - 48 on the right, so two rooms of mixed stacking (11 over 10)
 * put their doors at the same x. Less than widthPx for 11/16/21 wide sheets (e.g. the m04 and
 * Eldritch Hacker lodge rooms), equal to it otherwise.
 */
function stackingWidthOf(dim) {
    return dim.stackingWidthPx ?? dim.widthPx;
}

/**
 * The world x a scenario pins a single N/S doorway to, or null (then the usual left/right placement stands).
 * `tile` on a doors[] entry is the door's column, counted in tiles from that room's left edge. Either room of the
 * pair may carry it and both sides read the same entry, so the two doors always meet. The server sends the entries
 * as `doorTiles` ({ connectedRoom, direction, tile }), because the first page load leaves `doors` out.
 */
function pinnedDoorX(roomId, connectedRoom, direction, gameScenario, allPositions) {
    const opposite = direction === 'north' ? 'south' : 'north';
    for (const [id, to, dir] of [[roomId, connectedRoom, direction], [connectedRoom, roomId, opposite]]) {
        const tile = gameScenario?.rooms?.[id]?.doorTiles?.find?.(d => d?.connectedRoom === to && d.direction === dir)?.tile;
        const pos = allPositions?.[id];
        if (Number.isInteger(tile) && pos) return pos.x + (tile + 0.5) * TILE_SIZE;
    }
    return null;
}

/**
 * Place a single north door with asymmetric alignment fix
 * CRITICAL: Handles negative modulo correctly and aligns with multi-door rooms
 */
function placeNorthDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom, gameScenario, allPositions, allDimensions) {

    // CRITICAL: Check if connected room has multiple connections in opposite direction
    const connectedRoomData = gameScenario.rooms[connectedRoom];
    const connectedSouthConnections = connectedRoomData?.connections?.south;

    if (Array.isArray(connectedSouthConnections) && connectedSouthConnections.length > 1) {
        // Connected room has multiple south doors - align with the correct one
        const indexInArray = connectedSouthConnections.indexOf(roomId);

        if (indexInArray >= 0) {
            // Calculate where the connected room's door is positioned
            const connectedPos = allPositions[connectedRoom];
            const connectedDim = allDimensions[connectedRoom];

            // Use same spacing logic as placeNorthDoorsMultiple
            const edgeInset = TILE_SIZE * 1.5;
            const availableWidth = stackingWidthOf(connectedDim) - (edgeInset * 2);
            const doorCount = connectedSouthConnections.length;
            const spacing = availableWidth / (doorCount - 1);

            const alignedDoorX = snapToTileCentre(connectedPos.x, connectedPos.x + edgeInset + (spacing * indexInArray));
            const doorY = roomPosition.y + TILE_SIZE;

            return { x: alignedDoorX, y: doorY, connectedRoom };
        }
    }

    const pinnedX = pinnedDoorX(roomId, connectedRoom, 'north', gameScenario, allPositions);
    if (pinnedX !== null) return { x: pinnedX, y: roomPosition.y + TILE_SIZE, connectedRoom };

    // Default: Deterministic left/right placement based on the SHARED WALL y-coordinate.
    // For a north door the shared wall IS roomPosition.y (the room's top edge), so
    // this is already anchored correctly. The south-door counterpart uses
    // roomPosition.y + stackingHeightPx for the same reason.
    // CRITICAL FIX: Handle negative grid coordinates correctly
    // JavaScript modulo with negatives: -5 % 2 = -1 (not 1)
    const gridCoords = worldToGrid(roomPosition.x, roomPosition.y);
    const sum = gridCoords.gridX + gridCoords.gridY;
    const useRightSide = ((sum % 2) + 2) % 2 === 1;

    let doorX;
    if (useRightSide) {
        // Northeast corner. Measured to the stacking width: an 11/16/21 wide sheet's last column is shared with
        // its east neighbour, and a 10/15/20 wide room beside it must get the same door x (R4 plan, 4.x)
        doorX = roomPosition.x + stackingWidthOf(roomDimensions) - (TILE_SIZE * 1.5);
    } else {
        // Northwest corner
        doorX = roomPosition.x + (TILE_SIZE * 1.5);
    }

    const doorY = roomPosition.y + TILE_SIZE;
    return { x: doorX, y: doorY, connectedRoom };
}

/**
 * Snap a N/S door's x to the centre of the wall tile it falls in. Even spacing
 * can land a door on a tile boundary (three doors on a 10-wide wall), but the
 * gap cut in the wall is one whole tile (removeTilesUnderDoor), so the door must
 * sit mid-tile.
 * floor() picks the centre of the tile holding x; an x exactly on a boundary (the
 * middle of three doors on a 10-wide wall, x=160) goes to the right-hand tile.
 */
export function snapToTileCentre(roomX, x) {
    return roomX + (Math.floor((x - roomX) / TILE_SIZE) + 0.5) * TILE_SIZE;
}

/**
 * Place multiple north doors with even spacing
 */
function placeNorthDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms) {
    const doorPositions = [];

    // Available width after edge insets
    const edgeInset = TILE_SIZE * 1.5;
    const availableWidth = stackingWidthOf(roomDimensions) - (edgeInset * 2);

    // Space between doors
    const doorCount = connectedRooms.length;
    const doorSpacing = availableWidth / (doorCount - 1);

    connectedRooms.forEach((connectedRoom, index) => {
        const doorX = snapToTileCentre(roomPosition.x, roomPosition.x + edgeInset + (doorSpacing * index));
        const doorY = roomPosition.y + TILE_SIZE;

        doorPositions.push({
            x: doorX,
            y: doorY,
            connectedRoom
        });
    });

    return doorPositions;
}

/**
 * Place a single south door with asymmetric alignment fix
 */
function placeSouthDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom, gameScenario, allPositions, allDimensions) {
    const roomHeightPx = roomDimensions.heightPx;

    // CRITICAL: Check if connected room has multiple north connections
    const connectedRoomData = gameScenario.rooms[connectedRoom];
    const connectedNorthConnections = connectedRoomData?.connections?.north;

    if (Array.isArray(connectedNorthConnections) && connectedNorthConnections.length > 1) {
        // Connected room has multiple north doors - align with the correct one
        const indexInArray = connectedNorthConnections.indexOf(roomId);

        if (indexInArray >= 0) {
            const connectedPos = allPositions[connectedRoom];
            const connectedDim = allDimensions[connectedRoom];

            const edgeInset = TILE_SIZE * 1.5;
            const availableWidth = stackingWidthOf(connectedDim) - (edgeInset * 2);
            const doorCount = connectedNorthConnections.length;
            const spacing = availableWidth / (doorCount - 1);

            const alignedDoorX = snapToTileCentre(connectedPos.x, connectedPos.x + edgeInset + (spacing * indexInArray));
            const doorY = roomPosition.y + roomHeightPx - TILE_SIZE;

            return { x: alignedDoorX, y: doorY, connectedRoom };
        }
    }

    const pinnedX = pinnedDoorX(roomId, connectedRoom, 'south', gameScenario, allPositions);
    if (pinnedX !== null) return { x: pinnedX, y: roomPosition.y + roomHeightPx - TILE_SIZE, connectedRoom };

    // Default: Deterministic placement based on the SHARED WALL y-coordinate.
    // Using the room origin would flip parity for rooms with different stacking heights
    // (e.g. a 2-GU-tall south room + 1-GU-tall north room), so we anchor to the wall
    // that both rooms share — the bottom of this room / top of the room to the south.
    const sharedWallY = roomPosition.y + roomDimensions.stackingHeightPx;
    const gridCoords = worldToGrid(roomPosition.x, sharedWallY);
    const sum = gridCoords.gridX + gridCoords.gridY;
    const useRightSide = ((sum % 2) + 2) % 2 === 1;

    let doorX;
    if (useRightSide) {
        doorX = roomPosition.x + stackingWidthOf(roomDimensions) - (TILE_SIZE * 1.5);
    } else {
        doorX = roomPosition.x + (TILE_SIZE * 1.5);
    }

    const doorY = roomPosition.y + roomHeightPx - TILE_SIZE;
    return { x: doorX, y: doorY, connectedRoom };
}

/**
 * Place multiple south doors with even spacing
 */
function placeSouthDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms) {
    const roomHeightPx = roomDimensions.heightPx;
    const doorPositions = [];

    const edgeInset = TILE_SIZE * 1.5;
    const availableWidth = stackingWidthOf(roomDimensions) - (edgeInset * 2);
    const doorCount = connectedRooms.length;
    const doorSpacing = availableWidth / (doorCount - 1);

    connectedRooms.forEach((connectedRoom, index) => {
        const doorX = snapToTileCentre(roomPosition.x, roomPosition.x + edgeInset + (doorSpacing * index));
        const doorY = roomPosition.y + roomHeightPx - TILE_SIZE;

        doorPositions.push({
            x: doorX,
            y: doorY,
            connectedRoom
        });
    });

    return doorPositions;
}

/**
 * Place a single east door
 */
function placeEastDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom) {
    const roomWidthPx = roomDimensions.widthPx;

    // Use center-based positioning like N/S doors for consistency
    // Position 0.5 tiles from right edge + 0.5 tiles into room for visual positioning
    const doorX = roomPosition.x + roomWidthPx - (TILE_SIZE / 2); // 0.5 tiles from right edge (towards wall)
    const doorY = roomPosition.y + (TILE_SIZE * 2.5); // 2.5 tiles from top corner (center of door)

    return { x: doorX, y: doorY, connectedRoom };
}

/**
 * Place multiple east doors with vertical spacing
 */
function placeEastDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms) {
    const roomWidthPx = roomDimensions.widthPx;
    const roomHeightPx = roomDimensions.heightPx;
    const doorPositions = [];

    // Use center-based positioning like N/S doors for consistency
    // Position 0.5 tiles from right edge for visual display (slightly into room from wall)
    const doorX = roomPosition.x + roomWidthPx - (TILE_SIZE / 2); // 0.5 tiles from right edge (towards wall)

    if (connectedRooms.length === 1) {
        const doorY = roomPosition.y + (TILE_SIZE * 2.5);
        doorPositions.push({ x: doorX, y: doorY, connectedRoom: connectedRooms[0] });
    } else {
        // Multiple doors - space vertically
        const topY = roomPosition.y + (TILE_SIZE * 2.5);
        const bottomY = roomPosition.y + roomHeightPx - (TILE_SIZE * 2.5);
        const spacing = (bottomY - topY) / (connectedRooms.length - 1);

        connectedRooms.forEach((connectedRoom, index) => {
            const doorY = topY + (spacing * index);
            doorPositions.push({ x: doorX, y: doorY, connectedRoom });
        });
    }

    return doorPositions;
}

/**
 * Place a single west door
 */
function placeWestDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom) {
    // Use center-based positioning like N/S doors for consistency
    const doorX = roomPosition.x + (TILE_SIZE / 2); // 0.5 tiles from left edge (towards wall)
    const doorY = roomPosition.y + (TILE_SIZE * 2.5); // 2.5 tiles from top corner (center of door)

    return { x: doorX, y: doorY, connectedRoom };
}

/**
 * Place multiple west doors with vertical spacing
 */
function placeWestDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms) {
    const roomHeightPx = roomDimensions.heightPx;
    const doorPositions = [];

    // Use center-based positioning like N/S doors for consistency
    const doorX = roomPosition.x + (TILE_SIZE / 2); // 0.5 tiles from left edge (towards wall)

    if (connectedRooms.length === 1) {
        const doorY = roomPosition.y + (TILE_SIZE * 2.5);
        doorPositions.push({ x: doorX, y: doorY, connectedRoom: connectedRooms[0] });
    } else {
        // Multiple doors - space vertically
        const topY = roomPosition.y + (TILE_SIZE * 2.5);
        const bottomY = roomPosition.y + roomHeightPx - (TILE_SIZE * 2.5);
        const spacing = (bottomY - topY) / (connectedRooms.length - 1);

        connectedRooms.forEach((connectedRoom, index) => {
            const doorY = topY + (spacing * index);
            doorPositions.push({ x: doorX, y: doorY, connectedRoom });
        });
    }

    return doorPositions;
}

/**
 * `{ shared: true }` for an E/W door that stands in a wall column two rooms share (an 11/16/21 wide
 * sheet's last column is its east neighbour's first, R4 plan section 5), else `{}`: the key is absent
 * for every unshared door, so m01-m10 door objects are unchanged. An east door is shared when this
 * room's sheet is stacked; a west door when the west neighbour's sheet is.
 */
function sharedFlag(direction, connectedRoom, roomDimensions, allDimensions) {
    if (direction === 'east') return roomDimensions?.sharedEastWall ? { shared: true } : {};
    if (direction === 'west') return allDimensions?.[connectedRoom]?.sharedEastWall ? { shared: true } : {};
    return {};
}

/**
 * Calculate all door positions for a room
 * This is the main entry point for door placement
 * EXPORTED for use by collision.js to ensure wall removal matches door placement
 */
export function calculateDoorPositionsForRoom(roomId, roomPosition, roomDimensions, connections, allPositions, allDimensions, gameScenario) {
    const doorPositions = [];

    ['north', 'south', 'east', 'west'].forEach(direction => {
        const connected = connections[direction];
        if (!connected) return;

        // Outdoor rooms (systems/outdoor-rooms.js): an open join has no door and no wall cut.
        // window.outdoorRooms is set by core/rooms.js; without it (or without `outdoor`) this never fires.
        if (typeof window !== 'undefined' && window.outdoorRooms?.openJoinPair?.(gameScenario?.rooms, roomId, direction)) return;

        const connectedRooms = Array.isArray(connected) ? connected : [connected];

        let positions;
        if (connectedRooms.length === 1) {
            // Single connection
            const connectedRoom = connectedRooms[0];
            let doorPos;

            switch (direction) {
                case 'north':
                    doorPos = placeNorthDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom, gameScenario, allPositions, allDimensions);
                    break;
                case 'south':
                    doorPos = placeSouthDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom, gameScenario, allPositions, allDimensions);
                    break;
                case 'east':
                    doorPos = placeEastDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom);
                    break;
                case 'west':
                    doorPos = placeWestDoorSingle(roomId, roomPosition, roomDimensions, connectedRoom);
                    break;
            }

            if (doorPos) {
                doorPositions.push({ ...doorPos, direction, ...sharedFlag(direction, connectedRoom, roomDimensions, allDimensions) });
            }
        } else {
            // Multiple connections
            switch (direction) {
                case 'north':
                    positions = placeNorthDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms);
                    break;
                case 'south':
                    positions = placeSouthDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms);
                    break;
                case 'east':
                    positions = placeEastDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms);
                    break;
                case 'west':
                    positions = placeWestDoorsMultiple(roomId, roomPosition, roomDimensions, connectedRooms);
                    break;
            }

            if (positions) {
                positions.forEach(pos => doorPositions.push({ ...pos, direction, ...sharedFlag(direction, pos.connectedRoom, roomDimensions, allDimensions) }));
            }
        }
    });

    return doorPositions;
}

// ---------------------------------------------------------------------------------------------
// Shared doorways (R4 plan section 5). Where an 11/16/21 wide sheet's last wall column is its east
// neighbour's first, both rooms build a closed sprite at the same point. The east room owns the
// doorway (the door stands in its west wall), so its sprite is the one drawn, whatever order the
// rooms load in; the other keeps its body and zone, so both rooms' collision, clicks and gate
// handling work as before, but is hidden (`visualSuppressed`) and skipped by the reveal passes.
// ---------------------------------------------------------------------------------------------

/** doorway key "x|y" -> { ownerRoomId, sprite, owns, parts }. `sprite` is the one drawn; `owns` is true when it is the owner's. */
export const doorwayVisuals = new Map();

export function sharedDoorwayKey(props) {
    return `${Math.round(props.worldX)}|${Math.round(props.worldY)}`;
}

const spriteIsLive = (s) => !!s && s.active !== false && s.scene !== null;

/** The registry entry a sprite holds for its doorway: the one definition claim and restore both write. */
function doorwayEntryFor(sprite) {
    const props = sprite.doorProperties;
    const owns = props.direction === 'west';
    return { ownerRoomId: owns ? props.roomId : props.connectedRoom, sprite, owns, parts: [sprite] };
}

function suppressDoorVisual(sprite) {
    if (!sprite) return;
    sprite.sdBacking?.setVisible?.(false);
    sprite.visualSuppressed = true;
    sprite.setVisible?.(false);
    sprite.setAlpha?.(0);
}

/**
 * A room made a closed sprite for a shared doorway. The owner is the room whose WEST door it is.
 * If nothing is registered yet (or the registered sprite is gone), this sprite is registered and drawn,
 * whichever room it belongs to. If the owner's sprite arrives after a non-owner's, the owner's takes the
 * visuals and the earlier one is suppressed; a non-owner arriving after the owner is suppressed.
 * Returns 'registered', 'took-over' or 'suppressed'.
 */
export function claimDoorwayVisual(sprite) {
    const props = sprite?.doorProperties;
    if (!props) return null;
    const key = sharedDoorwayKey(props);
    const owns = props.direction === 'west';
    const ownerRoomId = owns ? props.roomId : props.connectedRoom;
    const entry = doorwayVisuals.get(key);
    if (!entry || !spriteIsLive(entry.sprite)) {
        doorwayVisuals.set(key, doorwayEntryFor(sprite));
        return 'registered';
    }
    if (entry.sprite === sprite) return 'registered';
    if (owns && !entry.owns) {
        suppressDoorVisual(entry.sprite);
        // Kept so a discard of the new owner gives the twin back exactly what it held (restoreSuppressedTwin)
        entry.sprite.suppressedEntry = entry;
        doorwayVisuals.set(key, doorwayEntryFor(sprite));
        return 'took-over';
    }
    suppressDoorVisual(sprite);
    return 'suppressed';
}

/**
 * A door sprite that held a shared doorway is being destroyed (room preload: a discarded half-built
 * room). Drop its registry entry and give the doorway back to a live twin the claim had suppressed,
 * so the awake room's door is not left invisible. Returns the restored twin, or null.
 */
export function restoreSuppressedTwin(sprite, rooms = (typeof window !== 'undefined' ? window.rooms : null)) {
    const props = sprite?.doorProperties;
    if (!props) return null;
    const key = sharedDoorwayKey(props);
    const entry = doorwayVisuals.get(key);
    if (!entry || entry.sprite !== sprite) return null;
    doorwayVisuals.delete(key);
    for (const r of Object.values(rooms || {})) {
        for (const d of r?.doorSprites || []) {
            if (d === sprite || !d?.doorProperties || !d.visualSuppressed || !spriteIsLive(d)) continue;
            if (sharedDoorwayKey(d.doorProperties) !== key) continue;
            d.visualSuppressed = false;
            d.setAlpha?.(1);
            d.setVisible?.(true);
            if (d.doorProperties.open) d.sdBacking?.setVisible?.(true);
            // The twin's own registration comes back whole: what it held before it was suppressed (its live
            // parts included), else the entry its claim would have made
            const kept = d.suppressedEntry;
            delete d.suppressedEntry;
            const entry = doorwayEntryFor(d);
            if (kept && kept.sprite === d && Array.isArray(kept.parts)) {
                entry.parts = [d, ...kept.parts.filter(p => p !== d && spriteIsLive(p))];
            }
            doorwayVisuals.set(key, entry);
            return d;
        }
    }
    return null;
}
if (typeof window !== 'undefined') window.restoreSuppressedTwin = restoreSuppressedTwin;

// ---------------------------------------------------------------------------------------------
// Backing under an open side door (eh/side-door-backing). createRoom cuts every non-sloped layer at a side
// doorway, the floor too (removeTilesUnderDoor), and the open frames of door_side_sheet_32 (2 to 4) are partly
// transparent, so the doorway showed the black canvas. The backing is one 32x32 image of the room's own floor
// tile next to the doorway, drawn just below the door sprite. A closed door is frame 0, fully opaque, so it
// needs none. N/S doors have their own image, only for a style with `through` (ensureNsDoorBacking below).
// ---------------------------------------------------------------------------------------------

/** Depth of the backing below its door sprite: above the room's floor layer (+0.1), below its walls and the door (+0.2). */
export const SIDE_DOOR_BACKING_DEPTH_GAP = 0.04;

/**
 * Pure. Where the backing for a side door at world (x, y) goes, in a room whose tile layers start at `origin`
 * and which is `widthTiles` wide: the cut cell, and the floor cell next to it (inward, same row).
 * Returns null when the point is outside the room's columns.
 */
export function sideDoorBackingPlan(x, y, origin, widthTiles) {
    const col = Math.floor((x - origin.x) / TILE_SIZE);
    const row = Math.floor((y - origin.y) / TILE_SIZE);
    if (!(col >= 0 && col < widthTiles) || row < 0) return null;
    const inward = col < widthTiles / 2 ? 1 : -1;
    return { col, row, srcCol: col + inward, srcRow: row };
}

/** The room's own floor tile (not a wall layer) at a cell, or null. */
function floorTileAt(room, col, row) {
    const walls = new Set(room.wallsLayers || []);
    const layers = Object.values(room.layers || {}).filter(l => l && l.getTileAt && !walls.has(l));
    // Layers named floor first, then any other non-wall layer
    layers.sort((a, b) => (/floor/i.test(b.name || '') ? 1 : 0) - (/floor/i.test(a.name || '') ? 1 : 0));
    for (const layer of layers) {
        if (/walls/i.test(layer.name || '')) continue;
        const tile = layer.getTileAt(col, row);
        if (tile && tile.index !== -1 && tile.index != null) return { tile, layer };
    }
    return null;
}

/**
 * Make (once) the backing under an open side door sprite and tie it to the sprite's life. `roomIds` are the
 * rooms whose floor the cut cell belongs to, most likely first. Returns the backing or null.
 */
export function ensureSideDoorBacking(sprite, roomIds = []) {
    if (!sprite || sprite.sdBacking || sprite.visualSuppressed) return sprite?.sdBacking || null;
    const props = sprite.doorProperties;
    if (props && (props.sloped === true || !(props.direction === 'east' || props.direction === 'west'))) return null;
    if (!gameRef?.add?.image) return null;
    for (const id of roomIds) {
        const room = window.rooms?.[id];
        const pos = room?.position || window.roomPositions?.[id];
        const widthTiles = room?.map?.width ?? (window.roomDimensions?.[id]?.width ? window.roomDimensions[id].width / TILE_SIZE : 0);
        if (!room || !pos || !widthTiles) continue;
        const sample = Object.values(room.layers || {}).find(l => l && typeof l.x === 'number');
        const origin = sample ? { x: sample.x, y: sample.y } : { x: Math.round(pos.x), y: Math.round(pos.y) };
        const plan = sideDoorBackingPlan(sprite.x, sprite.y, origin, widthTiles);
        if (!plan) continue;
        let found = floorTileAt(room, plan.srcCol, plan.srcRow) || floorTileAt(room, plan.srcCol, plan.srcRow + 1);
        if (!found) continue;
        const { tile } = found;
        let img = null;
        try {
            const ts = tile.tileset || found.layer.gidMap?.[tile.index] || found.layer.tileset?.[0];
            const c = ts?.getTileTextureCoordinates?.(tile.index);
            const key = ts?.image?.key || ts?.name;
            const tex = key ? gameRef.textures?.get?.(key) : null;
            if (c && tex?.add) {
                const frame = `sdback_${c.x}_${c.y}`;
                if (!tex.has?.(frame)) tex.add(frame, 0, c.x, c.y, TILE_SIZE, TILE_SIZE);
                img = gameRef.add.image(sprite.x, sprite.y, key, frame);
            }
        } catch (e) { img = null; }
        if (!img) {
            // No tile art to copy: a dark floor-tone block, so the doorway is still never the black canvas
            img = gameRef.add.rectangle(sprite.x, sprite.y, TILE_SIZE, TILE_SIZE, 0x2a2a32, 1);
        }
        img.setOrigin?.(0.5, 0.5);
        img.setDepth?.(sprite.depth - SIDE_DOOR_BACKING_DEPTH_GAP);
        img.setVisible?.(sprite.visible !== false);
        sprite.sdBacking = img;
        sprite.once?.('destroy', () => { if (sprite.sdBacking) { sprite.sdBacking.destroy?.(); sprite.sdBacking = null; } });
        return img;
    }
    return null;
}
window.ensureSideDoorBacking = ensureSideDoorBacking;

/**
 * Make (once) the image under an open north or south doorway, for a style with `through` (createRoom cuts the room's
 * tiles under a door, so an open frame shows the black canvas). It draws below any figure in the doorway, as an
 * `underPlayer` door does, and lives on `sprite.sdBacking`, so the side backing's hide, show and destroy rules apply.
 */
export function ensureNsDoorBacking(sprite, parts) {
    if (!sprite || sprite.sdBacking || sprite.visualSuppressed) return sprite?.sdBacking || null;
    if (!parts?.through || !gameRef?.textures?.exists?.(parts.through) || !gameRef.add?.image) return null;
    const img = gameRef.add.image(sprite.x, sprite.y, parts.through);
    img.setOrigin?.(0.5, 0.5);
    img.setDepth?.(sprite.y - TILE_SIZE - 8 - SIDE_DOOR_BACKING_DEPTH_GAP);
    applyDoorTint(img, parts.tint);
    img.setVisible?.(sprite.visible !== false);
    sprite.sdBacking = img;
    sprite.once?.('destroy', () => { if (sprite.sdBacking) { sprite.sdBacking.destroy?.(); sprite.sdBacking = null; } });
    return img;
}
window.ensureNsDoorBacking = ensureNsDoorBacking;

/** A shared doorway opened: its registry entry goes (the animated door now stands there). */
function releaseDoorwayVisual(props) {
    if (props?.shared) doorwayVisuals.delete(sharedDoorwayKey(props));
}

/**
 * Pure: the point an NPC's door-open sound is placed at. A side door's sprite sits in one room's wall
 * column and the doorway on the boundary a half tile away (x +- 16); a shared doorway is the column itself.
 */
export function npcDoorSoundCentre(props, sprite) {
    const side = props.direction === 'east' || props.direction === 'west';
    const off = side && !props.shared ? (props.direction === 'east' ? 16 : -16) : 0;
    return { cx: (props.worldX ?? sprite.x) + off, cy: props.worldY ?? sprite.y };
}

// Initialize door system
export function initializeDoors(gameInstance, roomsRef) {
    // A new scene: the last one's sloped parts and their canvas textures (game-wide) go first
    if (gameRef && gameRef !== gameInstance) disposeSlopedState();
    gameRef = gameInstance;
    rooms = roomsRef;
    clearOpeningNotices();
    try { gameInstance?.events?.once?.('shutdown', clearOpeningNotices); } catch (e) { /* no events (node harnesses) */ }
    // Scene restart or shutdown: destroy the sloped parts and remove their canvases (textures outlive the scene)
    try { gameInstance?.events?.once?.('shutdown', disposeSlopedState); } catch (e) { /* no events (node harnesses) */ }
}

// Function to create door sprites based on gameScenario connections
export function createDoorSpritesForRoom(roomId, position, fullRoomData = null) {
    const gameScenario = window.gameScenario;
    const roomData = gameScenario.rooms[roomId];
    if (!roomData || !roomData.connections) {
        console.log(`No connections found for room ${roomId}`);
        return [];
    }

    const doorSprites = [];

    // Get room dimensions from global cache (set by calculateRoomPositions)
    const roomDimensions = window.roomDimensions?.[roomId];
    if (!roomDimensions) {
        console.error(`Room dimensions not found for ${roomId}. Did calculateRoomPositions run?`);
        return [];
    }

    console.log(`Creating doors for ${roomId} at (${position.x}, ${position.y}), dimensions: ${roomDimensions.widthTiles}×${roomDimensions.heightTiles} tiles`);

    // Get all positions and dimensions for door alignment
    const allPositions = window.roomPositions || {};
    const allDimensions = window.roomDimensions || {};

    // Calculate door positions using the new system
    const doorPositions = calculateDoorPositionsForRoom(
        roomId,
        position,
        roomDimensions,
        roomData.connections,
        allPositions,
        allDimensions,
        gameScenario
    );

    console.log(`Calculated ${doorPositions.length} door positions for ${roomId}`);

    // Create door sprites for each calculated position
    doorPositions.forEach(doorInfo => {
        const { x: doorX, y: doorY, direction, connectedRoom, shared = false } = doorInfo;

        // Set door size and texture based on direction
        let doorWidth, doorHeight, doorTexture, flipX, isSideDoor;
        let doorStyleSpec = resolveStyleFor(roomId, connectedRoom, direction);
        let doorAxisParts = partsFor(doorStyleSpec, (direction === 'north' || direction === 'south') ? 'ns' : 'side');
        // A sloped (sd2) side door that fails a rule draws flat: the default style (oak side in a lodge mission), same tint
        let sloped = false;
        if ((direction === 'east' || direction === 'west') && doorAxisParts.kind === 'sloped') {
            sloped = slopedDecisionFor(roomId, doorInfo, doorAxisParts.tint, doorAxisParts.style).sloped;
            if (!sloped) {
                const flat = window.DoorStyles.flatFallbackStyle(window.gameScenario, doorAxisParts.style);
                doorStyleSpec = withLoadedTextures({ style: flat, tint: doorAxisParts.tint });
                doorAxisParts = partsFor(doorStyleSpec, 'side');
            }
        }

        if (direction === 'north' || direction === 'south') {
            // North/South doors: 1 tile wide, 2 tiles tall
            doorWidth = TILE_SIZE;
            doorHeight = TILE_SIZE * 2;
            doorTexture = doorAxisParts.closed;
            flipX = false;
            isSideDoor = false;
        } else {
            // East/West doors: 1 tile wide, 1 tile tall (single tile per room)
            doorWidth = TILE_SIZE;
            doorHeight = TILE_SIZE;
            doorTexture = doorAxisParts.closed;
            // East-facing doors (right room) should be flipped horizontally
            // West-facing doors use the default orientation. A sloped door is never flipped: one doorway, one art
            flipX = (direction === 'east') && !sloped;
            isSideDoor = true;
        }

        console.log(`Creating door sprite at (${doorX}, ${doorY}) for ${roomId} -> ${connectedRoom} (${direction})`);

        // Create door sprite with appropriate texture
        let doorSprite;
        try {
            doorSprite = gameRef.add.sprite(doorX, doorY, doorTexture);
            // Start on the shut frame (closedFrame, 0 by default); a sloped leaf is opened later by
            // createAnimatedDoorOnOppositeSide, which plays the style's openAnim (or sets openFrame)
            doorSprite.setFrame(doorAxisParts.closedFrame || 0);
            // Apply horizontal flip for west-facing doors
            if (flipX) {
                doorSprite.setFlipX(true);
            }
        } catch (error) {
            console.warn(`Failed to create door sprite with '${doorTexture}' texture, creating colored rectangle instead:`, error);
            // Create a colored rectangle as fallback
            const graphics = gameRef.add.graphics();
            graphics.fillStyle(0xff0000, 1); // Red color
            if (direction === 'north' || direction === 'south') {
                graphics.fillRect(-TILE_SIZE/2, -TILE_SIZE, TILE_SIZE, TILE_SIZE * 2);
            } else {
                graphics.fillRect(-TILE_SIZE/2, -TILE_SIZE/2, TILE_SIZE, TILE_SIZE);
            }
            graphics.setPosition(doorX, doorY);
            doorSprite = graphics;
        }
        doorSprite.setOrigin(0.5, sloped ? 0.75 : 0.5);
        applyDoorTint(doorSprite, doorAxisParts.tint);
        // A wall-topped room's band carries over the door's white cap (systems/door-caps.js). Not the
        // rectangle fallback, which has no frame.
        if (!sloped && doorSprite.frame) window.DoorCaps?.bind?.(doorSprite, { axis: isSideDoor ? 'side' : 'ns', tint: doorAxisParts.tint });
        const doorBottomY = doorY + doorHeight / 2;
        // E/W side doors sit flush in the wall and should always render behind the player,
        // so pin them to the wall-layer depth (roomWorldY + 0.2) — identical to how the
        // surrounding wall tiles are sorted.  N/S doors use their bottom-Y so the arch
        // can render in front of the player when they walk under it.
        const roomWallDepth = position.y + TILE_SIZE * 2 + (window.roomSeamBias?.(roomId) ?? 0) + 0.2;
        doorSprite.setDepth(sloped ? window.DoorStyles.slopedDoorDepths(doorY).leaf : (isSideDoor ? roomWallDepth : nsDoorDepth(doorAxisParts, doorY, doorBottomY + 0.45)));
        doorSprite.setAlpha(1); // Visible by default
        doorSprite.setVisible(true); // Ensure visibility

        // Get lock properties from either the door object or the destination room
        // First check if this door has explicit lock properties in the scenario
        const doorDefinition = roomData.doors?.find(d =>
            d.connectedRoom === connectedRoom && d.direction === direction
        );

        // Lock properties can come from the door definition or the connected room
        const lockProps = doorDefinition || {};
        const connectedRoomData = gameScenario.rooms[connectedRoom];

        // Check for both keyPins (camelCase) and key_pins (snake_case) in the room data
        const keyPinsArray = lockProps.keyPins || lockProps.key_pins ||
                             connectedRoomData?.keyPins || connectedRoomData?.key_pins;

        // DEBUG: Log what we're finding
        if (connectedRoomData?.locked) {
            console.log(`🔍 Door keyPins lookup for ${connectedRoom}:`, {
                connectedRoomData_keyPins: connectedRoomData?.keyPins,
                connectedRoomData_key_pins: connectedRoomData?.key_pins,
                finalKeyPinsArray: keyPinsArray,
                locked: connectedRoomData?.locked,
                lockType: connectedRoomData?.lockType,
                requires: connectedRoomData?.requires
            });
        }

        // Set up door properties
        doorSprite.doorProperties = {
            doorStyle: doorStyleSpec,
            roomId: roomId,
            connectedRoom: connectedRoom,
            direction: direction,
            worldX: doorX,
            worldY: doorY,
            open: false,
            locked: lockProps.locked !== undefined ? lockProps.locked : (connectedRoomData?.locked || false),
            lockType: lockProps.lockType || connectedRoomData?.lockType || null,
            requires: lockProps.requires || connectedRoomData?.requires || null,
            // An rfid door's access list (roles and people) and whether a UID-only copy
            // opens it (access model 4.1). Neither is secret; the server decides the list.
            access: lockProps.access ?? connectedRoomData?.access ?? null,
            acceptsUIDOnly: lockProps.acceptsUIDOnly ?? connectedRoomData?.acceptsUIDOnly ?? null,
            keyPins: keyPinsArray,  // Include keyPins from scenario (supports both cases)
            // E-NP: a warded key lock (pickable: false) is offered no pick; wardedMessage is the line shown
            pickable: lockProps.pickable ?? connectedRoomData?.pickable ?? null,
            wardedMessage: lockProps.wardedMessage ?? connectedRoomData?.wardedMessage ?? null,
            difficulty: lockProps.difficulty || connectedRoomData?.difficulty,  // Include difficulty from scenario
            isSideDoor: isSideDoor,  // Track if this is a side (E/W) door for animation purposes
            // An E/W door in a wall column two stacked rooms share: one doorway, drawn once (R4 plan 5)
            ...(shared ? { shared: true } : {}),
            // A sloped (sd2) doorway: this leaf is the animated part; the square and wall cut stand with it, shut or open
            ...(sloped ? { sloped: true } : {}),
            door_sign: connectedRoomData?.door_sign || null,
            // Opt-in locked-door hint (SE lab): tells the player where the key comes from.
            // Doors/rooms without the field get null, so unlock-system.js keeps the plain
            // "Requires key" line and shipped missions behave exactly as before.
            lockedHint: lockProps.lockedHint ?? connectedRoomData?.lockedHint ?? null,
            // Opt-in line after a wrong PIN on this door's pad (pin-minigame.js reads it from doorProperties); never a code
            wrongPinHint: lockProps.wrongPinHint ?? connectedRoomData?.wrongPinHint ?? null,
            requiresSample: lockProps.requiresSample ?? connectedRoomData?.requiresSample ?? null,
            biometricMatchThreshold: lockProps.biometricMatchThreshold ?? connectedRoomData?.biometricMatchThreshold ?? null,
            // Password/PIN pad options (the answer in `requires` is never sent to the client)
            maxAttempts: lockProps.maxAttempts ?? connectedRoomData?.maxAttempts ?? null,
            // Opt-in password lockout (room value only; door entries never reach the client): seconds the pad stays shut after maxAttempts wrong guesses
            lockoutSeconds: connectedRoomData?.lockoutSeconds ?? null,
            passwordHint: lockProps.passwordHint ?? connectedRoomData?.passwordHint ?? null,
            showHint: lockProps.showHint ?? connectedRoomData?.showHint ?? null,
            postitNote: lockProps.postitNote ?? connectedRoomData?.postitNote ?? null,
            showPostit: lockProps.showPostit ?? connectedRoomData?.showPostit ?? null,
            showKeyboard: lockProps.showKeyboard ?? connectedRoomData?.showKeyboard ?? null,
            // A cryptex door's wheels (never its answer: the server strips that)
            cryptexConfig: lockProps.cryptexConfig ?? connectedRoomData?.cryptexConfig ?? null,
            // Digits on the PIN pad: the server sends the PIN's length, never the PIN
            pinLength: lockProps.pinLength ?? connectedRoomData?.pinLength ?? null,
            // Fingerprint-kit dusting of the PIN pad: opt in with dustable true, or give a hint line (neither is secret)
            dustable: lockProps.dustable ?? connectedRoomData?.dustable ?? null,
            dustHint: lockProps.dustHint ?? connectedRoomData?.dustHint ?? null,
            // This door's lock panel may open with a hostile on the player (unlock-system.js refuseForFight).
            // Room value only, as authored on the room the door leads into; door entries never reach the client.
            combatOpen: connectedRoomData?.combatOpen === true,
            // A second step on this door ({ kind, owner }, as authored) and the NPC who opened
            // it, when one did (S8c). The server sends both only for a room still locked.
            secondStep: lockProps.secondStep ?? connectedRoomData?.secondStep ?? null,
            npcStepOpener: lockProps.npcStepOpener ?? connectedRoomData?.npcStepOpener ?? null
        };

        // A shared doorway is drawn once, by the east room's sprite (see claimDoorwayVisual)
        if (shared) claimDoorwayVisual(doorSprite);

        // Debug door properties
        console.log(`🚪 Door properties set for ${roomId} -> ${connectedRoom}:`, {
            locked: doorSprite.doorProperties.locked,
            lockType: doorSprite.doorProperties.lockType,
            requires: doorSprite.doorProperties.requires,
            keyPins: doorSprite.doorProperties.keyPins,
            difficulty: doorSprite.doorProperties.difficulty
        });

        // Gate door (systems/door-gates.js): `gate` on the door definition. The bootstrap
        // scenario drops `doors`, so read the full room data from /room/:id too. The far
        // room's sprite joins the doorway's gate by position (register with null).
        const fullDoorDefinition = fullRoomData?.doors?.find?.(d =>
            d.connectedRoom === connectedRoom && d.direction === direction
        );
        const gateRaw = lockProps.gate || fullDoorDefinition?.gate || null;

        // Set up door info for transition detection
        doorSprite.doorInfo = {
            roomId: roomId,
            connectedRoom: connectedRoom,
            direction: direction
        };

        // Set up collision
        gameRef.physics.add.existing(doorSprite);
        if (!isSideDoor) {
            // North/South doors: thin collision strip at bottom of sprite, matching wall profile
            doorSprite.body.setSize(doorWidth, 8);
            doorSprite.body.setOffset(0, doorHeight - 8);
        } else {
            doorSprite.body.setSize(doorWidth, doorHeight);
            // The sloped leaf frame is 64 tall with its origin at 0.75: the 32 px body is the bottom half-frame
            if (sloped) doorSprite.body.setOffset(0, 32);
        }
        doorSprite.body.setImmovable(true);

        // Add collision with player. On a gate that shows open but is solid for him, the
        // bump answers like a refused click (handleGateBump)
        if (window.player && window.player.body) {
            gameRef.physics.add.collider(window.player, doorSprite, () => handleGateBump(doorSprite));
        }

        // Set up interaction zone
        const zone = gameRef.add.zone(doorX, doorY, doorWidth, doorHeight);
        // The zone only shows the hand cursor: the scene's pointerdown (game.js) owns door clicks,
        // so a click acts once and an NPC on a door in reach gives the menu (overlap plan D10)
        zone.setInteractive({ useHandCursor: true });

        doorSprite.interactionZone = zone;
        doorSprites.push(doorSprite);

        // Register after the body exists: a sprite made while its doorway's gate is
        // open (the far room loading mid-hold) must start with its body disabled
        const isGate = !!window.doorGates?.register?.(doorSprite, gateRaw);

        // If door starts unlocked, mark it as walkable in pathfinding (a gate starts shut;
        // door-gates.js marks it when it opens)
        if (!isGate && !doorSprite.doorProperties.locked && window.pathfindingManager) {
            window.pathfindingManager.markDoorWalkable(
                roomId,
                doorSprite.doorProperties.worldX,
                doorSprite.doorProperties.worldY,
                doorSprite.doorProperties.direction,
                true // unlocked but shut: the body is solid until openDoor (the player's door catch ignores it)
            );
        }

        console.log(`Created door sprite for ${roomId} -> ${connectedRoom} (${direction}) at (${doorX}, ${doorY})`);
    });

    console.log(`Created ${doorSprites.length} door sprites for room ${roomId}`);

    return doorSprites;
}

// Function to handle door interactions
async function handleDoorInteraction(doorSprite) {
    const player = window.player;
    if (!player) return;
    window.noteInteractionSource?.(doorSprite); // the info label latches off what a minigame opens from
    // The move-request count at this tap or E press: a walk through a gate this action opens (below)
    // runs only if he has made no newer move since, however long the far room or the server took
    const walkToken = window.gateWalkToken?.();

    const distance = Phaser.Math.Distance.Between(
        player.x, player.y,
        doorSprite.x, doorSprite.y
    );

    if (distance > DOOR_INTERACTION_RANGE) {
        console.log('Door too far to interact');
        return;
    }

    // A near miss of an armed Mythos tap lands here: ask about the lock, don't try it (mythos-cast.js)
    if (window.mythosCast?.takeUse?.(doorSprite)) return;

    // One click reaches two handlers: the door's own zone (above) and game.js's
    // scene pointerdown, which gathers the door as the one interactable near the
    // tap. If the first call opens no minigame at once (a lockpick catch, a
    // server check, a refusal) the second ran too: two unlock attempts, and the
    // second could open the lockpick under a catch. Ignore a repeat on the same door.
    if (isRepeatInteraction(doorSprite)) {
        console.log('Door interaction already handled for this click');
        return;
    }

    const props = doorSprite.doorProperties;
    // His tap is being answered: a doorway must not open by itself under it (previewOutdoorDoorways)
    doorSprite.playerTappedAt = Date.now();
    console.log(`Interacting with door: ${props.roomId} -> ${props.connectedRoom}`);
    // An ordinary door he tapped, in reach: it opens and he stays where he stands, whatever the lock. A tap
    // past it into the next room (door-tap-through.js) walks him through once it opens (door-walk-in.js).
    // Begun here so its move-request count is the tap's; a gate takes its own path and drops it below.
    window.doorWalkBegin?.(doorSprite);

    // Already opening, waiting on its far room: say so again, ask the server nothing
    if (props.opening === true) {
        window.doorWalkOpening?.(doorSprite);
        showOpeningNotice(props);
        return;
    }

    // A gate door (door-gates.js). The player never reaches handleUnlock -> openDoor
    // (which would destroy the sprite for good) by clicking. A gate is a CLIENT-SIDE
    // access control: a bare click never opens it, even when the room has been
    // server-unlocked (an NPC's cross-room route unlocks it only so the room can
    // load — that must not grant the PLAYER passage). Detect the gate robustly, by
    // doorProperties or by a registered group at the doorway position, so this holds
    // even for a sprite that lost its `gate` field on a room reload.
    const findGateGroup = () => window.doorGates?.groups?.get?.(props.gateKey)
        || window.doorGates?.groupAtPosition?.(props.worldX ?? doorSprite.x, props.worldY ?? doorSprite.y, props.direction)
        || null;
    let gateGroup = findGateGroup();
    let preLoaded = false;     // this click loaded the far room (the gate registered just now)
    let preHandshake = null;   // the 'unlocked' handshake the pre-load below already sent (E1 R2 m3)
    // An unlocked, ungated doorway the player is opening: stamp it so an NPC that wants the same
    // door defers (openRoomForNpc step 3), and wait for an NPC already opening it. The wait is
    // taken only when a claim exists, so an ordinary click gains no extra tick.
    let opEntry = null;
    let clickSounded = false;
    if (!props.gate && !gateGroup && props.locked === false) {
        opEntry = doorwayEntry(props);
        // A second click while one is already waiting joins that wait: no second sound, no second unlock,
        // and no new stamp (the first click's walk-off clear must still match its own stamp)
        if (opEntry.npcClaim && doorSprite._claimWaitInFlight) return;
        const myStamp = Date.now();
        opEntry.playerAt = myStamp;
        if (opEntry.npcClaim) {
            doorSprite._claimWaitInFlight = true;
            // Feedback first: the wait can be long. Bounded: a stalled request must not kill the doorway.
            try { window.playUISound?.('lock'); clickSounded = true; } catch (e) { /* no audio */ }
            try { await raceWait(opEntry.npcClaim, PLAYER_OPEN_WAIT_MS); }
            finally { doorSprite._claimWaitInFlight = false; }
            // the NPC opened it (this sprite or its twin): no second handshake, no second open
            if (doorSprite.doorProperties?.open === true || doorSprite.active === false) {
                window.doorWalkCancel?.(doorSprite);   // no open of his to walk through (door-walk-in.js)
                return;
            }
            // he may have walked off while he waited
            if (Phaser.Math.Distance.Between(player.x, player.y, doorSprite.x, doorSprite.y) > DOOR_INTERACTION_RANGE) {
                console.log('Door too far to interact (after waiting on an NPC)');
                // drop this click's stamp so NPCs stop deferring to a click that went nowhere
                if (opEntry.playerAt === myStamp) opEntry.playerAt = 0;
                window.doorWalkCancel?.(doorSprite);
                return;
            }
            // the NPC's run may have adopted this sprite into a gate: take the gate path below
            gateGroup = findGateGroup();
            if (props.gate || gateGroup) opEntry = null;
            else {
                // the entry may have been pruned while he waited; stamp afresh so NPCs keep deferring
                opEntry = doorwayEntry(props);
                opEntry.playerAt = Date.now();
            }
        }
    }
    // A gate's config is on the outer room's door entry, so this sprite (the secured room's
    // own, when the learner starts inside it) cannot know the doorway is a gate until the room
    // on the other side has loaded and adopted it. Load that room first when it is unlocked
    // (the ordinary path loads it anyway), then look again: otherwise this click would take the
    // ordinary path and openDoor would destroy the gate's sprite for good.
    if (!props.gate && !gateGroup && props.locked !== true && props.connectedRoom &&
        !window.rooms?.[props.connectedRoom] && window.loadRoom) {
        // A second click while the load is in flight starts nothing (E1 R3 m3)
        if (doorSprite._preLoadInFlight) {
            showOpeningNotice(props);
            return;
        }
        doorSprite._preLoadInFlight = true;
        let preP = null;
        const endNotice = startOpeningNotice(props);
        try {
            // The click's feedback comes first; the load can take a while
            if (!clickSounded) { try { window.playUISound?.('lock'); } catch (e) { /* no audio */ } }
            preP = loadRoomBehindDoor(doorSprite, props.connectedRoom);
            if (opEntry) opEntry.preLoad = preP;
            // Bounded: a stalled request leaves the door shut and says so
            const waited = await waitForRoomReady(() => window.rooms?.[props.connectedRoom], preP);
            if (waited.timedOut) {
                failDoorOpen(doorSprite, true);
                return;
            }
            const pre = await preP;
            if (pre.sent) preHandshake = { response: pre.response };
            gateGroup = findGateGroup();
            preLoaded = true;
        } finally {
            endNotice();
            doorSprite._preLoadInFlight = false;
            if (opEntry && opEntry.preLoad === preP) opEntry.preLoad = null;
            pruneDoorwayOps();
        }
    }
    if (props.gate || gateGroup) {
        // A gate has its own rule (only an open one walks him through), so the tap's walk-in entry is
        // dropped, except for a way out below
        // Both rooms' sprites of the doorway take the same click: answer once
        if (gateGroup && isRepeatInteraction(gateGroup)) { window.doorWalkCancel?.(); return; }
        // Asked once, before the credential test. A player inside the secured room gets
        // 'exit' (the gate opens for him to leave) or 'leave' (it is open: he walks out):
        // either ends the click, with no credential, request, toast or event. A player
        // outside gets 'pass' or 'denied', used below once the credential is answered.
        const outcome = window.doorGates?.clickOutcome?.(gateGroup, {
            holdsCredential: false, connectedRoom: props.connectedRoom
        }) || 'denied';
        // He tapped a floor spot past a gate this click has only just registered (inside the secured
        // room, outer room not loaded until now): keep the spot and carry on to it once it is open
        if (outcome === 'exit' && preLoaded) {
            window.doorWalkOpened?.(doorSprite);
            return;
        }
        window.doorWalkCancel?.();
        if (outcome === 'inert_enter') {
            // Outside its live window the gate is an ordinary door from outside too. The room
            // behind it may never have loaded or been unlocked for him, so make it exist first
            // and open the gate only then (a refusal leaves it shut: no walking into empty space).
            // Either way he stays where he is; a tap on the open gate walks him through.
            await enterThroughInertGate(gateGroup, gateHintSource(props, gateGroup));
            return;
        }
        // 'exit' opened the shut gate for one hold window: he stays where he is. 'leave': it was
        // already open, so walk him on through it (core/game.js)
        if (outcome === 'exit') return;
        if (outcome === 'leave') {
            window.walkThroughOpenedGate?.(doorSprite, walkToken);
            return;
        }
        // Clone-as-entry: a held credential satisfying the locked room's `requires`
        // (physical keycard or a clone saved on the rfid cloner) opens the gate — the
        // taught alternative to tailgating. It behaves exactly like an ordinary
        // RFID-locked door: the unlock request goes to the server, the server validates
        // the credential and unlocks the room, and the client loads the room — reusing
        // the rfid door path (notifyServerUnlock, then the roomDataCache/loadRoom load
        // that openDoor runs) so window.rooms[connectedRoom] actually exists before the
        // player walks through. The gate behaviour then layers on top: playerOpen holds
        // the door open for one window (door_gate_player_opened), then it shuts and
        // relocks. A bare playerOpen (the old path) toggled the doorway walkable into a
        // room that was never loaded and never told the server, so the player could not
        // enter and verify-run showed no progress.
        const hintSource = gateHintSource(props, gateGroup);
        const requires = props.requires || gateGroup?.requires || null;
        if (playerHoldsRfidCredentialFor(requires)) {
            // Whether the gate was open, asked before anything is sent: an open one walks him through
            const wasOpen = !!gateGroup?.open;
            // His badge has already been accepted here and the gate lets him by: walk, with no second
            // request or toast
            if (outcome === 'pass' && gateGroup?.cloneAccepted) {
                window.walkThroughOpenedGate?.(doorSprite, walkToken);
                return;
            }
            const connectedRoom = props.connectedRoom;
            let serverResponse;
            try {
                serverResponse = await notifyServerUnlock(doorSprite, 'door', 'rfid');
            } catch (error) {
                console.error('Clone-as-entry server unlock failed:', error);
            }
            if (!serverResponse || !serverResponse.success) {
                // S8c: a cancelled second step is silent here (lockStep gave its own feedback)
                if (serverResponse?.secondStepCancelled) return;
                // No answer (a dropped request or a server fault): the card was never judged, so
                // don't call it denied. The gate stays shut and the next tap asks again.
                if (!serverResponse || serverResponse.networkError) {
                    window.gameAlert?.("Couldn't reach the lock. Try again.", 'error', 'No connection', 3000);
                    return;
                }
                window.gameAlert?.('Access denied', 'error', doorRefusalTitle(hintSource, 'Door'), lockedHintDuration(hintSource, 3000, 'Access denied'), refusalOptions(hintSource, gateGroup));
                return;
            }
            // Cache the room the server returned and load it if it is not loaded yet
            // (the same step openDoor runs via unlockDoor), so the room exists before
            // the gate opens.
            const roomData = serverResponse.roomData;
            if (roomData && window.roomDataCache) {
                window.roomDataCache.set(connectedRoom, roomData);
            }
            if (!window.rooms || !window.rooms[connectedRoom]) {
                if (window.loadRoom) {
                    try {
                        await window.loadRoom(connectedRoom);
                    } catch (err) {
                        console.error(`Failed to load room ${connectedRoom}:`, err);
                    }
                }
            }
            // An own room opened by his card is his from now on
            window.doorGates?.markEarned?.(connectedRoom);
            // Open the gate for the player and hold it; the gate shuts and relocks later.
            // The door release sounds from playerOpen (door-gates.js), once, for an RFID door
            if (window.doorGates?.playerOpen?.(connectedRoom)) {
                if (gateGroup) gateGroup.cloneAccepted = true;
                window.gameAlert?.('Access granted: cloned staff badge accepted.', 'success', 'Door', 3000);
                // A gate that was shut: he stays, and a tap on it open walks him through. One already open
                // walks him through now, unless an in-reach tap has already taken him inside
                if (wasOpen && window.currentPlayerRoom !== gateGroup.securedRoom) {
                    window.walkThroughOpenedGate?.(doorSprite, walkToken);
                }
            }
            return;
        }
        // An own room (gate.ownRoom): a guest going in never lets him through. Once he has
        // opened its lock himself it is his to use; until then the click is an ordinary
        // locked door (key, pick, password, PIN), which earns it in unlockDoor below.
        if (gateGroup?.cfg?.ownRoom || props.gate?.ownRoom) {
            if (outcome === 'pass') {
                window.walkThroughOpenedGate?.(doorSprite, walkToken);
                return;
            }
            const room = props.connectedRoom;
            // Open for a guest: no lock screen into the open doorway. A tap once it has shut gets it
            if (gateGroup?.open && !window.doorGates?.isEarned?.(room)) {
                refuseAtGate(props, gateGroup);
                return;
            }
            if (window.doorGates?.isEarned?.(room)) {
                if (!window.rooms?.[room]) await loadRoomBehindDoor(doorSprite, room);
                if (window.rooms?.[room]) window.doorGates?.playerOpen?.(room);
                return;
            }
            // gate.knock (BRIEF_CALLOUT): the lock screen or refusal toast this tap raises offers Knock
            if (gateGroup?.cfg?.knock) window.npcOwnRooms?.armKnock?.(gateGroup);
            handleUnlock(doorSprite, 'door');
            return;
        }
        // The gate is open and the player may pass (staff holding it, hi-vis on): the
        // way is clear, so there is nothing to refuse (playtest E2). The credential
        // case is answered above (it goes through the server).
        if (outcome === 'pass') {
            // E at an open gate, or a far tap's arrival: walk him on through it
            window.walkThroughOpenedGate?.(doorSprite, walkToken);
            return;
        }
        refuseAtGate(props, gateGroup);
        return;
    }

    // Check if locks are disabled for testing
    if (window.DISABLE_LOCKS) {
        console.log('LOCKS DISABLED FOR TESTING - Opening door directly');
        openDoor(doorSprite);
        return;
    }

    // SECURITY: Always use server-side validation
    // Client cannot be trusted to determine lock state
    // The server will check its scenario data and validate accordingly
    console.log('Checking door access with server...');
    // A pre-load that already sent the handshake answers the click with its response, so an
    // ordinary door sends one unlock request, not two
    handleUnlock(doorSprite, 'door', preHandshake ? { handshake: preHandshake } : undefined);
}

/**
 * Load a room the player has not been to. A door that is not locked first goes through the
 * ordinary 'unlocked' handshake, which is what makes the server serve the room (it adds it to
 * unlockedRooms); a locked one is only asked for, and the server refuses it unless it is
 * already open to him. Never throws: the caller checks window.rooms[room].
 */
async function loadRoomBehindDoor(doorSprite, room, { skipLoad = false, opener = null } = {}) {
    const out = { sent: false, response: null };
    if (doorSprite && doorSprite.doorProperties?.locked === false) {
        out.sent = true;
        try {
            // opener (room preload S3b): { opener: 'npc', npcId } when an NPC opens it, so the server may answer with a preview
            const resp = opener
                ? await notifyServerUnlock(doorSprite, 'door', 'unlocked', undefined, opener)
                : await notifyServerUnlock(doorSprite, 'door', 'unlocked');
            out.response = resp || null;
            if (resp?.success && resp.roomData && window.roomDataCache && !window.rooms?.[room]) window.roomDataCache.set(room, resp.roomData);
        } catch (err) {
            console.warn('Unlock handshake failed:', err);
        }
    }
    if (!skipLoad && window.loadRoom) {
        try {
            await window.loadRoom(room);
        } catch (err) {
            console.warn(`Failed to load room ${room}:`, err);
        }
    }
    return out;
}

/**
 * Open an outdoor join (systems/outdoor-rooms.js): returns true only once the neighbour is built.
 * Load the neighbour behind an open side through the ordinary 'unlocked' handshake, then say so with
 * outdoor_join_opened (never door_opened: objective mappings read that as a player opening a door).
 * There is no door sprite; the join guard that held the shared span shut is released by core/rooms.js
 * once the room exists.
 */
export async function openOutdoorJoin(roomId, join) {
    const pseudoDoor = { doorProperties: { roomId, connectedRoom: join.to, direction: join.side, locked: false } };
    // Already loaded and finished: nothing to do. Otherwise the handshake must be accepted and the room built;
    // a refused handshake, a failed fetch or a half-built room all answer false, so the caller retries and keeps its guard.
    // A neighbour built dormant by room preload counts as not done: it is confirmed and woken here (S3b), so the guard
    // is never released onto an invisible floor.
    const dormantNeighbour = window.roomDormancy?.isDormant?.(join.to) === true;
    if (!window.rooms?.[join.to]?.buildComplete || dormantNeighbour) {
        const built = !!window.rooms?.[join.to]?.buildComplete;
        const out = await loadRoomBehindDoor(pseudoDoor, join.to, { skipLoad: built });
        if (out?.sent && !out.response?.success) return false;
        if (!window.rooms?.[join.to]?.buildComplete) return false;
        if (dormantNeighbour) window.roomDormancy.wake(join.to, { by: 'join' });
    }
    window.eventDispatcher?.emit?.('outdoor_join_opened', { roomId, connectedRoom: join.to, direction: join.side });
    return true;
}

/**
 * A player outside a gate that is outside its live window clicks it (clickOutcome
 * 'inert_enter'). An unlocked room that is not loaded goes through the ordinary 'unlocked'
 * handshake (which is what puts it in the server's unlockedRooms), then any room is loaded.
 * The gate opens (exitOpen) only if the room now exists; otherwise the normal refusal.
 * @returns {Promise<boolean>} whether the gate is open for him
 */
async function enterThroughInertGate(g, hintSource) {
    const doors = window.doorGates;
    const room = g.securedRoom;
    // The handshake runs for any unlocked entry, loaded room or not: a route NPC can load a
    // room into the world without unlocking it for him (E1 R2 m2)
    const entry = [...(g.sprites || [])].find(s => s?.doorProperties?.connectedRoom === room && s.active !== false);
    await loadRoomBehindDoor(entry, room, { skipLoad: !!window.rooms?.[room] });
    // The window may have gone live while the room loaded: then it is a live gate again
    if (window.rooms?.[room] && doors.isInert(g)) {
        if (!g.open) doors.exitOpen(g);
        return true;
    }
    if (window.rooms?.[room]) {
        // Live again: refused as any live click is (the guard's bark, door_gate_denied)
        refuseAtGate(entry?.doorProperties || { roomId: g.roomId, connectedRoom: room, direction: g.direction }, g);
        return false;
    }
    window.gameAlert?.('Access denied', 'error', doorRefusalTitle(hintSource, 'Door'), lockedHintDuration(hintSource, 3000, 'Access denied'), refusalOptions(hintSource, g));
    return false;
}

/**
 * The hint and sign a gate's refusal shows. The hint lives on the locked room's side of
 * the doorway; the group shares it. So does the sign, which titles a refusal ("Server
 * Riser" in place of "Door").
 */
function gateHintSource(props, gateGroup) {
    return { doorProperties: {
        lockedHint: props.lockedHint || gateGroup?.lockedHint || null,
        door_sign: gateGroup?.doorSign || (props.requires ? props.door_sign : null) || null
    } };
}

const OWN_ROOM_PRIVATE_LINE = "That's a private room. You'll need your own way in.";

/**
 * A gate's refusal, for a refused click and for the bump: door_gate_denied, then the toast.
 * The event goes first: when a person NPC in view answers it with a bark that has text now (the
 * NPC manager marks the event data `answeredInView` as the mapping fires), the guard's speech
 * bubble is the refusal and the generic notification, which covered it, is not shown (UX slice 5
 * R1 M2, R2 m4). A gate's lockedHint is information, so it is never lost: with an answer in view
 * it goes in the guard's bubble, as pages after her line (`answerFollowUp`, R2 m3). As a toast
 * of its own it covered her and her bubble at 800x600, where the toast column is most of the
 * screen's width and cannot be moved off her. An answer out of view, in the dark, inside the
 * mapping's cooldown, from a knot whose ink is not loaded or gives nothing, or from no one keeps
 * the notification, hint included; it then closes the guard's bubble from an earlier refusal,
 * which would say the same thing beside it (R2 n1).
 */
function refuseAtGate(props, gateGroup) {
    const hintSource = gateHintSource(props, gateGroup);
    // The gate's own line (gate.deniedText) in place of the staff-only default; the lockedHint
    // still follows either one
    const own = gateGroup?.cfg?.deniedText ?? props?.gate?.deniedText;
    const ownRoom = !!(gateGroup?.cfg?.ownRoom || props?.gate?.ownRoom);
    // An own room (gate.ownRoom): shut it refuses as a plain locked door; open for a guest, it says so
    const denied = typeof own === 'string' && own.trim()
        ? own.trim()
        : ownRoom ? (gateGroup?.open ? (window.npcOwnRooms?.heldDoorLine?.(gateGroup) || OWN_ROOM_PRIVATE_LINE) : 'Locked.')
        : 'Access denied: this door only opens for authorised staff.';
    const data = { roomId: props.roomId, connectedRoom: props.connectedRoom, direction: props.direction };
    const hint = hintSource.doorProperties.lockedHint;
    if (typeof hint === 'string' && hint.trim()) data.answerFollowUp = hint.trim();
    window.eventDispatcher?.emit?.('door_gate_denied', data);
    if (data.answeredInView) return;
    // The notification carries this gate's hint: a bubble showing the same one closes quietly,
    // one with another gate's hint hands it on (R3 m1)
    window.npcWorldBubbles?.closeTagged?.('door_gate_denied', { followUp: data.answerFollowUp || null });
    const title = doorRefusalTitle(hintSource, 'Door');
    window.gameAlert?.(appendLockedHint(denied, hintSource), 'error', title, lockedHintDuration(hintSource, 3000, denied), { whole: true, ...refusalOptions(hintSource, gateGroup) });
}

/**
 * The bump: the player walked into a gate that shows open but is solid for him (open for
 * a guard, and he is barred). Click-to-walk follows the path grid, which follows `open`,
 * so a click into the room routes him through the gate: stop the walk, then answer as a
 * refused click does, at most once every few seconds per gate (door-gates.js bumpDue).
 * A bump on a shut gate stays silent, as at any shut door.
 */
export function handleGateBump(doorSprite, now = Date.now()) {
    const props = doorSprite?.doorProperties;
    const gates = window.doorGates;
    const g = props?.gateKey ? gates?.groups?.get?.(props.gateKey) : null;
    if (!g || !g.open || g.bodyOff) return false;
    // Walking up to talk to whoever stands in their own door: that is the person, not the door
    const to = window.walkingToTalkTo?.();
    if (to && g.cfg?.ownRoom && to.npcId === gates.holderOf?.(g)) return false;
    window.cancelClickToMove?.();
    // A player carrying a credential this gate accepts is about to present it: no refusal.
    if (g.requires && playerHoldsRfidCredentialFor(g.requires)) return false;
    if (!gates.bumpDue?.(g, now)) return false;
    refuseAtGate(props, g);
    return true;
}

// Function to unlock a door (called after successful unlock)
function unlockDoor(doorSprite, roomData, opts = {}) {
    const props = doorSprite.doorProperties;
    console.log(`Unlocking door: ${props.roomId} -> ${props.connectedRoom}`);

    // Mark door as unlocked
    props.locked = false;

    // If roomData was provided from server unlock response, cache it
    if (roomData && window.roomDataCache) {
        console.log(`📦 Caching room data for ${props.connectedRoom} from unlock response`);
        window.roomDataCache.set(props.connectedRoom, roomData);
    }

    // The door's room is open: a speculative load refused earlier may ask again. Covers sprites
    // opened with no unlock answer (a propped door restored after a reload). Cold path, one call.
    try { window.ApiClient?.clearRoomRefusal?.(props.connectedRoom); } catch (e) { /* never block the open */ }

    // TODO: Implement unlock animation/effect

    // An own room (gate.ownRoom) the player unlocked himself: it is his now. A gate never
    // opens through openDoor, so load the room and open the gate for him instead
    const ownGate = window.doorGates?.groupAtPosition?.(props.worldX ?? doorSprite.x, props.worldY ?? doorSprite.y, props.direction);
    const byPlayer = !opts?.byNpc && !opts?.byWorkaround;
    // Earned through any door, a second ungated one too, is earned at every own gate of the room
    if (byPlayer && (props.gate?.ownRoom || window.doorGates?.isOwnRoom?.(props.connectedRoom))) {
        window.doorGates?.markEarned?.(props.connectedRoom);
    }
    if (byPlayer && (ownGate?.cfg?.ownRoom || props.gate?.ownRoom)) {
        const room = props.connectedRoom;
        const open = () => { if (window.rooms?.[room]) window.doorGates?.playerOpen?.(room); };
        if (!window.rooms?.[room] && typeof window.loadRoom === 'function') {
            Promise.resolve().then(() => window.loadRoom(room)).then(open, (err) => console.error(`Failed to load room ${room}:`, err));
        } else open();
        return;
    }

    // Open the door, unless it is already open (an NPC opened it first: openProppedDoor
    // unlocks every sprite into a room, one of them already gone). Strict tests only.
    if (props.open === true || doorSprite.active === false) return;
    openDoor(doorSprite, opts);
}

// For unlock-system.js: run fn once the room behind this door has loaded
window.whenDoorRoomShown = (doorSprite, fn) => {
    const far = doorSprite?.doorProperties?.connectedRoom;
    const room = () => window.rooms?.[far];
    if (!far || room()?.doorSprites !== undefined) return fn();
    // No load promise: poll, so a room that never arrives (a failed load) says nothing
    return waitForRoomReady(room, null).then(({ ready }) => { if (ready) fn(); });
};

// Make unlockDoor globally available for NPC unlock handlers
window.unlockDoor = unlockDoor;

// Function to open a door. opts.byNpc (openDoorForNpc): an NPC walking through. The far
// room is not loaded (the walk has loaded it, or the NPC fades at the doorway), and the
// event is door_opened_by_npc, never door_opened, which mappings read as a player action.
// opts.byWorkaround (npc-workarounds openProppedDoor): an NPC's prop opens it, not the player.
// opts.auto (openLeaflessDoorway): a doorway with no door opens by itself, as outdoor_join_opened.
function openDoor(doorSprite, opts = {}) {
    const props = doorSprite.doorProperties;
    const byNpc = opts?.byNpc || null;
    const byPlayer = !byNpc && !opts?.byWorkaround && !opts?.auto;   // only his own open carries a tap past the door on through
    console.log(`Opening door: ${props.roomId} -> ${props.connectedRoom}${byNpc ? ` (by NPC ${byNpc})` : ''}`);
    
    // Wait for game scene to be ready before proceeding
    // This prevents crashes when called immediately after minigame cleanup
    const finishOpeningDoor = () => {
        // Already open (or its sprite gone): a second open builds no second animated door and
        // emits no second event. Strict tests: a fake sprite may carry no `active` field.
        if (props.open === true || doorSprite.active === false) return;
        // A gate opens through door-gates.js only: this destroys the sprite for good
        if (window.doorGates?.isGate?.(doorSprite)) {
            // unlockDoor/openDoor on a gate does nothing: it opens through door-gates.js only
            console.warn(`openDoor ignored on gate sprite ${props.roomId} -> ${props.connectedRoom}; use window.doorGates.playerOpen`);
            return;
        }
        // Opening for him: the far room may take a while (a slow server, a big room), so a tap past it waits for it
        if (byPlayer) window.doorWalkOpening?.(doorSprite);
        // The far room cannot be built without its map (loadRoom gives up): load it before anything about the
        // door changes, so a failure leaves it shut and the next tap tries again
        const farType = window.gameScenario?.rooms?.[props.connectedRoom]?.type;
        if (!byNpc && !window.rooms?.[props.connectedRoom] && window.RoomMaps?.roomMapUrl?.(farType) &&
            !window.game.cache?.tilemap?.exists(farType)) {
            window.RoomMaps.ensureRoomMap({ type: farType }).then((ok) => {
                if (ok) finishOpeningDoor();
                else window.doorWalkCancel?.(doorSprite);
            });
            return;
        }
        // A far room still to load: the door stays shut and solid until it is built, or a slow load
        // leaves a shut-looking door he can walk through into black. `opening` lets line of sight
        // through it as before (npc-sight-occlusion doorBlocksSight); a second press waits for this one.
        const needsLoading = !byNpc && (!window.rooms || !window.rooms[props.connectedRoom]);
        if (needsLoading && props.opening === true) {
            if (byPlayer) showOpeningNotice(props);
            return;
        }
        // Far room built: the body goes now, as it always has (no delay at the doorway)
        if (doorSprite.body && !needsLoading) doorSprite.body.enable = false;
        const heldBody = needsLoading;
        if (heldBody) {
            props.opening = true;
            if (byPlayer) props.endOpeningNotice = startOpeningNotice(props);
        }

        // East/West (side) doors sit inside the shared wall geometry.  Carve a walkable corridor through the grid right away so
        // the player can path towards the door.  The corridor is re-applied
        // automatically after every future rebuildWorldGrid call.
        if (props.isSideDoor && window.pathfindingManager) {
            window.pathfindingManager.markSideDoorCorridor(props.worldX, props.worldY, props.direction, props.shared);
        }

        // Update pathfinding grid to mark door tiles as walkable
        if (window.pathfindingManager) {
            // Mark door walkable in the current room
            window.pathfindingManager.markDoorWalkable(
                props.roomId, 
                props.worldX, 
                props.worldY, 
                props.direction
            );
            
            // Also mark door walkable in the connected room (opposite direction)
            const oppositeDirections = {
                'north': 'south',
                'south': 'north',
                'east': 'west',
                'west': 'east'
            };
            window.pathfindingManager.markDoorWalkable(
                props.connectedRoom,
                props.worldX,
                props.worldY,
                oppositeDirections[props.direction]
            );
        }
        
        // Load the connected room if it doesn't exist (needsLoading, above)
        let roomLoadPromise = null;
        if (needsLoading) {
            console.log(`Loading room: ${props.connectedRoom}`);
            if (window.loadRoom) {
                // loadRoom is now async - fire and forget for door transitions
                roomLoadPromise = window.loadRoom(props.connectedRoom).catch(err => {
                    console.error(`Failed to load room ${props.connectedRoom}:`, err);
                });
            }
        }
        
        // Process door sprites after room is ready
        const processRoomDoors = () => {
            // Another open finished while this one waited for the room
            if (props.open === true || doorSprite.active === false) return;
            console.log('Processing room doors after load');
            props.opening = false;
            props.endOpeningNotice?.();
            if (heldBody) {
                // The far room is built: the body held through the load goes now, and the near door
                // tile's grid padding (blocked while the body stood) is copied again
                if (doorSprite.body) doorSprite.body.enable = false;
                window.pathfindingManager?.markDoorWalkable?.(props.roomId, props.worldX, props.worldY, props.direction);
            }

            // The room just loaded may have adopted this sprite into a gate (it was an ordinary
            // door while pending). Destroying it, or the gate's sprite in the room, would leave
            // the doorway open for good: put the gate back as it was and stop
            if (window.doorGates?.isGate?.(doorSprite)) {
                window.doorGates.reassert?.(doorSprite);
                // The player who clicked from inside the secured room leaves through the gate he
                // has just unlocked: the click ends as a click on a gate does (E1 R2 m1)
                const rg = window.doorGates.groups?.get?.(props.gateKey);
                if (rg && !byNpc) {
                    window.doorGates.clickOutcome?.(rg, { holdsCredential: false, connectedRoom: props.connectedRoom });
                }
                return;
            }
            
            // Remove wall tiles from the connected room under the door position
            if (window.removeWallTilesForDoorInRoom) {
                window.removeWallTilesForDoorInRoom(props.connectedRoom, props.roomId, props.direction, doorSprite.x, doorSprite.y);
            }
            
            releaseDoorwayVisual(props);

            // Remove the matching door sprite from the connected room
            const twin = removeMatchingDoorSprite(props.connectedRoom, props.roomId, props.direction, doorSprite.x, doorSprite.y);
            // A side door's twin had a 32 x 32 body on its tile, still there when markDoorWalkable copied the door
            // tiles' cells from a fresh build, so its one-cell padding stayed blocked beside the corridor. Copy the
            // twin's tile again now it is gone: the walk through below plans on this grid before the delayed rebuild.
            if (twin && props.isSideDoor && window.pathfindingManager) {
                window.pathfindingManager.markDoorWalkable(props.connectedRoom, twin.x, twin.y, twin.direction);
            }

            // Create animated door sprite on the opposite side
            createAnimatedDoorOnOppositeSide(props.connectedRoom, props.roomId, props.direction, doorSprite.x, doorSprite.y, props.doorStyle, props.shared === true, props.sloped === true, !!doorSprite.proppedOpening);
            
            // Mark door as inactive immediately to prevent interaction checks from processing it
            doorSprite.setActive(false);
            
            // Clean up interaction indicator before destroying the sprite
            if (doorSprite.interactionIndicator) {
                // Stop any animations on the indicator first
                if (doorSprite.interactionIndicator.anims && doorSprite.interactionIndicator.anims.isPlaying) {
                    doorSprite.interactionIndicator.anims.stop();
                }
                // Stop any tweens on the indicator
                if (doorSprite.scene && doorSprite.scene.tweens) {
                    doorSprite.scene.tweens.killTweensOf(doorSprite.interactionIndicator);
                }
                doorSprite.interactionIndicator.destroy();
                delete doorSprite.interactionIndicator;
            }
            
            // Clean up proximity ghost (created by interaction system when door was in range)
            if (doorSprite.proximityGhost) {
                if (doorSprite.scene && doorSprite.scene.tweens) {
                    doorSprite.scene.tweens.killTweensOf(doorSprite.proximityGhost);
                }
                doorSprite.proximityGhost.destroy();
                delete doorSprite.proximityGhost;
            }
            
            // Remove the door sprite
            doorSprite.destroy();
            if (doorSprite.interactionZone) {
                doorSprite.interactionZone.destroy();
            }

            // Rebuild the world grid now that the door body is fully gone.
            // Use a 250ms delay so any table/wall delayedCall(0,...) callbacks
            // from the newly-loaded connected room have already fired.
            if (window.pathfindingManager) {
                const pm = window.pathfindingManager;
                const scene = pm.scene;
                if (scene?.time) {
                    scene.time.delayedCall(250, () => pm.rebuildWorldGrid());
                }
            }

            props.open = true;
            if (byNpc) {
                window.eventDispatcher?.emit?.('door_opened_by_npc', {
                    roomId: props.roomId,
                    connectedRoom: props.connectedRoom,
                    direction: props.direction,
                    npcId: byNpc
                });
            } else if (opts?.auto) {
                // Nobody opened a door (objective mappings read door_opened as the player's doing)
                window.eventDispatcher?.emit?.('outdoor_join_opened', {
                    roomId: props.roomId,
                    connectedRoom: props.connectedRoom,
                    direction: props.direction,
                    doorway: true
                });
            } else if (window.eventDispatcher) {
                // restored: re-opened by the workaround runner as the room was built (a propped
                // door after a reload, or the far side of one), so a mapping can skip it (9.2 B R1 m7)
                window.eventDispatcher.emit('door_opened', {
                    roomId: props.roomId,
                    connectedRoom: props.connectedRoom,
                    direction: props.direction,
                    ...(doorSprite.proppedOpening ? { restored: true } : {})
                });
            }
            // His own tap past it opened it and the far room exists: walk him on through (a no-op for any other open)
            if (byPlayer) window.doorWalkOpened?.(doorSprite);
        };
        
        // If we just loaded the room, wait for it to be fully created
        // before manipulating its door sprites
        if (needsLoading) {
            console.log('Room just loaded, waiting for creation to complete...');
            // Wait on loadRoom's own promise (resolves once createRoom has run),
            // not a fixed delay: big rooms (ink story, many textures) take longer.
            waitForRoomReady(
                () => (window.rooms ? window.rooms[props.connectedRoom] : null),
                roomLoadPromise
            ).then(({ ready, timedOut, waitedMs, room }) => {
                if (ready) {
                    console.log(`Room ${props.connectedRoom} is now fully initialized (after ${waitedMs}ms)`);
                } else {
                    console.error(`Room ${props.connectedRoom} failed to fully initialize after ${waitedMs}ms${timedOut ? ' (timeout)' : ''}`);
                    console.error('Room state:', room);
                    // Opening anyway left a gap into nothing for the rest of the game: the door stays
                    // shut and solid, and the next press tries again
                    failDoorOpen(doorSprite, byPlayer);
                    return;
                }
                processRoomDoors();
            });
        } else {
            console.log('Room already exists, processing doors immediately');
            processRoomDoors();
        }
    };
    
    // Check if game scene is ready using the global window.game reference
    // This is critical because rooms.js uses its own gameRef that must also be ready
    if (window.game && window.game.scene && window.game.scene.isActive('default')) {
        console.log('Game scene ready, opening door immediately');
        finishOpeningDoor();
    } else {
        console.log('Game scene not ready, waiting...');
        const waitForGameReady = () => {
            if (window.game && window.game.scene && window.game.scene.isActive('default')) {
                console.log('Game scene now ready, opening door');
                finishOpeningDoor();
            } else {
                setTimeout(waitForGameReady, 50);
            }
        };
        waitForGameReady();
    }
}

/**
 * A doorway drawn as an opening, whose far room is built: open it with nobody acting (core/rooms.js
 * previewOutdoorDoorways). No unlock is sent, so nobody beyond is met until the player steps through.
 */
export function openLeaflessDoorway(doorSprite) {
    openDoor(doorSprite, { auto: true });
}
window.openLeaflessDoorway = openLeaflessDoorway;

// A player's open still waiting on its far room this long shows "Opening…" (a quick load shows nothing)
export const DOOR_OPENING_NOTICE_MS = 600;
const OPENING_NOTICE_SHOWN_MS = 1500;
const openingNoticeTimers = new Set();

// At most one "Opening…" on screen for a door
function showOpeningNotice(props) {
    if (Date.now() - (props.openingNoticeAt || 0) < OPENING_NOTICE_SHOWN_MS) return;
    props.openingNoticeAt = Date.now();
    window.gameAlert?.('Opening…', 'info', 'Door', OPENING_NOTICE_SHOWN_MS);
}

// Starts the delayed notice; the function returned ends it (success or failure)
function startOpeningNotice(props) {
    const timer = setTimeout(() => {
        openingNoticeTimers.delete(timer);
        showOpeningNotice(props);
    }, DOOR_OPENING_NOTICE_MS);
    openingNoticeTimers.add(timer);
    return () => {
        clearTimeout(timer);
        openingNoticeTimers.delete(timer);
    };
}

// Scene reset or shutdown: no notice from the old scene
function clearOpeningNotices() {
    openingNoticeTimers.forEach(clearTimeout);
    openingNoticeTimers.clear();
}

// The far room did not load (refused, server error, dropped connection): the door stays shut with
// its body on (openDoor held it), the doorway carved for the walk is filled in again, his walk through
// is cancelled and he is told. The unlock stands, so his next press asks for the room again.
function failDoorOpen(doorSprite, byPlayer) {
    const props = doorSprite.doorProperties;
    props.opening = false;
    props.endOpeningNotice?.();
    if (props.open === true || doorSprite.active === false) return;   // something else opened it meanwhile
    const pm = window.pathfindingManager;
    if (pm) {
        pm.unmarkDoor?.(props.worldX, props.worldY, props.direction);
        pm.rebuildWorldGrid?.();
        // An unlocked shut door is listed as walkable again, as when the door was made
        if (!props.locked) pm.markDoorWalkable?.(props.roomId, props.worldX, props.worldY, props.direction, true);
    }
    // A refusal remembered by the API client would make the next press fail without asking
    try { window.ApiClient?.clearRoomRefusal?.(props.connectedRoom); } catch (e) { /* never block the door */ }
    window.doorWalkCancel?.(doorSprite);
    if (byPlayer) window.gameAlert?.("The door won't open just now. Try again.", 'error', 'Door', 3000);
}

/**
 * An NPC opens a closed, unlocked door it is walking through (systems/npc-walk.js).
 * Closed doors do not block NPC bodies, so this is the open animation and the grid only:
 * no far-room load, no player transition, and door_opened_by_npc { roomId, connectedRoom,
 * direction, npcId } instead of door_opened.
 * opts.passedByHook: the npc-walk door-pass hook (setNpcDoorPassHook) let this NPC through,
 * so a locked door opens for it too; the lock state is left as it is. A gate still opens
 * only through door-gates.js.
 * @returns {boolean} true if the door started opening
 */
export function openDoorForNpc(doorSprite, npcId, opts = {}) {
    const props = doorSprite?.doorProperties;
    if (!props || props.open || doorSprite.active === false) return false;
    if (props.locked && !opts?.passedByHook) return false;
    if (!window.rooms?.[props.connectedRoom]) return false;     // the far room is not loaded: the walk must load it first (E1 R3 m1)
    if (window.doorGates?.isGate?.(doorSprite)) return false;   // gates open by proximity (door-gates.js)
    openDoor(doorSprite, { byNpc: npcId || true });
    return true;
}
window.openDoorForNpc = openDoorForNpc;

// ---------------------------------------------------------------------------------------------
// An NPC opens a closed room to reach a need source (needs system, window.openRoomForNpc).
// ---------------------------------------------------------------------------------------------

// Doorway state, keyed by the room pair so both twin sprites of a doorway share an entry.
// The click path (handleDoorInteraction) writes playerAt and preLoad; the opener writes npcClaim.
// Entry: { playerAt, preLoad, npcClaim }. An idle entry (no claim, no pre-load, no fresh stamp) is
// deleted by pruneDoorwayOps, which runs when a claim or a pre-load ends and when an entry is created.
export const doorwayOps = new Map();
export function doorwayKey(props) {
    return [props?.roomId, props?.connectedRoom].sort().join('|');
}
function pruneDoorwayOps() {
    const now = Date.now();
    for (const [k, e] of doorwayOps) {
        if (!e.npcClaim && !e.preLoad && (!e.playerAt || now - e.playerAt >= PLAYER_OPEN_WAIT_MS)) doorwayOps.delete(k);
    }
}
function doorwayEntry(props) {
    const key = doorwayKey(props);
    let entry = doorwayOps.get(key);
    if (!entry) { pruneDoorwayOps(); entry = { playerAt: 0, preLoad: null, npcClaim: null }; doorwayOps.set(key, entry); }
    return entry;
}
// How long a player's click on a doorway holds an NPC's open back (openRoomForNpc step 3), and the
// longest a click or an NPC waits on another's claim before carrying on (the handshake is idempotent).
export const PLAYER_OPEN_WAIT_MS = 5000;
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
// Resolves true when p settles (either way), false after ms. The timer is always cleared.
function raceWait(p, ms) {
    let timer;
    const timeout = new Promise((r) => { timer = setTimeout(() => r(false), ms); });
    return Promise.race([Promise.resolve(p).then(() => true, () => true), timeout]).finally(() => clearTimeout(timer));
}

export const NPC_DOOR_SOUND_NEAR_PX = 96;
export const NPC_DOOR_SOUND_FAR_PX = 384;
export const NPC_DOOR_SOUND_VOLUME = 0.9;
export const NPC_DOOR_ONSCREEN_MIN = 0.3;

/**
 * Pure: the volume of an NPC's door-open sound. Heard from a doorway room it follows the gate
 * falloff (full to 96 px, silent from 384 px); on screen it plays at no less than
 * NPC_DOOR_ONSCREEN_MIN. The larger of the two; 0 means silent.
 */
export function npcDoorSoundVolume({ distancePx, inDoorwayRoom = false, onScreen = false } = {}) {
    let v = 0;
    const d = Number(distancePx);
    if (inDoorwayRoom && Number.isFinite(d)) {
        if (d <= NPC_DOOR_SOUND_NEAR_PX) v = NPC_DOOR_SOUND_VOLUME;
        else if (d < NPC_DOOR_SOUND_FAR_PX) {
            v = NPC_DOOR_SOUND_VOLUME * (NPC_DOOR_SOUND_FAR_PX - d) / (NPC_DOOR_SOUND_FAR_PX - NPC_DOOR_SOUND_NEAR_PX);
        }
    }
    if (onScreen) v = Math.max(v, NPC_DOOR_ONSCREEN_MIN);
    return v;
}

/** Pure: which of lock_interact_1..4 an NPC's open plays, 0-3 (32-bit FNV-1a over npcId|roomId). */
export function npcDoorSoundIndex(npcId, roomId) {
    const str = `${npcId}|${roomId}`;
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0) % 4;
}

function playNpcDoorSound(doorSprite, npcId) {
    try {
        const props = doorSprite.doorProperties;
        const { cx, cy } = npcDoorSoundCentre(props, doorSprite);
        const room = window.currentPlayerRoom || window.lastPlayerRoom;
        const inDoorwayRoom = !!room && (room === props.roomId || room === props.connectedRoom);
        let distancePx = Infinity;
        const p = window.player;
        if (inDoorwayRoom && p) distancePx = Math.hypot((p.x ?? 0) - cx, (p.y ?? 0) - cy);
        const view = (gameRef?.cameras?.main || window.game?.scene?.getScene?.('default')?.cameras?.main)?.worldView;
        const onScreen = !!view && cx >= view.x && cx <= view.x + view.width && cy >= view.y && cy <= view.y + view.height;
        const volume = npcDoorSoundVolume({ distancePx, inDoorwayRoom, onScreen });
        if (volume <= 0) return null;
        const key = `lock_interact_${npcDoorSoundIndex(npcId, props.connectedRoom) + 1}`;
        if (typeof window.playUISound === 'function') window.playUISound('door_release', { key, volume });
        else window.soundManager?.play?.(key, { volume });
        return { key, volume };
    } catch (e) { /* a sound never breaks a door */ return null; }
}

// The door's gate test, wherever it shows up: its own flag, a registered group, or a group at the doorway.
function npcDoorIsGate(doorSprite) {
    const props = doorSprite.doorProperties;
    return !!(props.gate || window.doorGates?.isGate?.(doorSprite)
        || window.doorGates?.groupAtPosition?.(props.worldX ?? doorSprite.x, props.worldY ?? doorSprite.y, props.direction));
}

const doorIsOpen = (s) => s.doorProperties?.open === true || s.active === false;

/**
 * An NPC opens a closed, unlocked, ungated, single-step room's door so the room loads, then
 * opens the door. Resolves { ok, why }: ok with 'opened', 'already_open'; not ok with 'locked',
 * 'step', 'gate', 'server', 'load', 'no_door'. Reuses loadRoomBehindDoor and openDoorForNpc.
 * opts.loadOnly: stop after the handshake and load (ok, why 'loaded'); the door stays shut, for a
 * walker that opens it itself as it walks through (npc-walk.js walk-in).
 */
export async function openRoomForNpc(doorSprite, npcId, { loadOnly = false } = {}) {
    const props = doorSprite?.doorProperties;
    if (!props) return { ok: false, why: 'no_door' };
    // 1. already open
    if (doorIsOpen(doorSprite)) return { ok: true, why: 'already_open' };
    const room = props.connectedRoom;
    // 2. refusals before any request
    if (props.locked !== false) return { ok: false, why: 'locked' };
    if (props.secondStep || window.gameScenario?.rooms?.[room]?.secondStep) return { ok: false, why: 'step' };
    if (npcDoorIsGate(doorSprite)) return { ok: false, why: 'gate' };

    // 3-4. Loop over the checks: the player's stamp, then a claim already on the doorway. A waiter on a
    // claim that failed comes back here and re-checks everything, so only one of them runs the handshake.
    let entry;
    for (;;) {
        if (doorIsOpen(doorSprite)) return { ok: true, why: 'already_open' };
        entry = doorwayEntry(props);   // fetched afresh: an idle entry may have been pruned meanwhile
        // 3. the player is opening this doorway: defer to him for up to PLAYER_OPEN_WAIT_MS from his
        // click. Nothing is cooled by 'player_pending' (the caller just tries again later).
        if (entry.playerAt && Date.now() - entry.playerAt < PLAYER_OPEN_WAIT_MS) {
            const deadline = entry.playerAt + PLAYER_OPEN_WAIT_MS;
            if (entry.preLoad) { try { await entry.preLoad; } catch (e) { /* his failure is his own */ } }
            while (!doorIsOpen(doorSprite) && Date.now() < deadline) await sleepMs(100);
            return doorIsOpen(doorSprite) ? { ok: true, why: 'player_opened' } : { ok: false, why: 'player_pending' };
        }
        // 4. another NPC is opening it: wait (bounded), then look again
        if (!entry.npcClaim) break;
        const claim = entry.npcClaim;
        const settled = await raceWait(claim, PLAYER_OPEN_WAIT_MS);
        // a claim stuck past the bound is dropped so it cannot hold the doorway for ever
        if (!settled && entry.npcClaim === claim) entry.npcClaim = null;
    }
    const run = (async () => {
        // 5. handshake, always, even for a loaded room
        // A refused handshake loads nothing: the room is loaded only after the server has granted it.
        // Preload on: say it is an NPC, so the server may answer with a preview and write nothing (downgrade-only)
        const opener = window.roomPreload?.plans?.() && npcId ? { opener: 'npc', npcId } : null;
        const pre = await loadRoomBehindDoor(doorSprite, room, { skipLoad: true, opener });
        if (pre.sent && !pre.response?.success) return { ok: false, why: 'server' };
        if (!window.rooms?.[room] && window.loadRoom) {
            try { await window.loadRoom(room); } catch (err) { console.warn(`Failed to load room ${room}:`, err); }
        }
        if (!window.rooms?.[room]) return { ok: false, why: 'load' };
        // 6. the far room may have adopted the sprite into a gate
        if (npcDoorIsGate(doorSprite)) return { ok: false, why: 'gate' };
        // 7. test hold point after_handshake (window._npcOpenHolds is written by the test bridge only)
        const hold = window._npcOpenHolds?.get?.(room);
        if (hold) {
            hold.waiting = true;
            console.log(`[open-hold] NPC open parked at after_handshake for ${room}`);
            await hold.promise;
        }
        if (loadOnly) return { ok: true, why: 'loaded' };
        // 8. open
        if (!openDoorForNpc(doorSprite, npcId)) {
            return doorIsOpen(doorSprite) ? { ok: true, why: 'already_open' } : { ok: false, why: 'no_door' };
        }
        // 9. sound
        playNpcDoorSound(doorSprite, npcId);
        return { ok: true, why: 'opened' };
    })();
    entry.npcClaim = run;
    try {
        return await run;
    } finally {
        // 10. clear the claim if it is still this call's
        if (entry.npcClaim === run) entry.npcClaim = null;
        pruneDoorwayOps();
    }
}
window.openRoomForNpc = openRoomForNpc;

// Function to remove the matching door sprite from the connected room.
// Returns { x, y, direction } of the one removed when its body was enabled (its grid cells need clearing), else null.
function removeMatchingDoorSprite(roomId, fromRoomId, direction, doorWorldX, doorWorldY) {
    console.log(`Removing matching door sprite in room ${roomId} for door from ${fromRoomId} (${direction}) at (${doorWorldX}, ${doorWorldY})`);

    // Use window.rooms to ensure we see the latest state
    const room = window.rooms ? window.rooms[roomId] : null;
    if (!room || !room.doorSprites) {
        console.log(`No door sprites found for room ${roomId}`);
        return null;
    }

    // Calculate the opposite direction to find the matching door
    const oppositeDirection = getOppositeDirection(direction);

    // Position tolerance for matching doors (in pixels)
    const POSITION_TOLERANCE = TILE_SIZE;

    // Find the door sprite that connects to the fromRoomId
    // For multiple doors between same rooms, also check position and direction
    const matchingDoorSprite = room.doorSprites.find(doorSprite => {
        // A gate's sprite is never removed here (it opens through door-gates.js)
        if (window.doorGates?.isGate?.(doorSprite)) return false;
        const props = doorSprite.doorProperties;
        if (!props || props.connectedRoom !== fromRoomId) {
            return false;
        }

        // Check if direction matches (opposite direction)
        if (props.direction !== oppositeDirection) {
            return false;
        }

        // For N/S doors, check X position matches (within tolerance)
        // For E/W doors, check Y position matches (within tolerance)
        if (direction === 'north' || direction === 'south') {
            const xDiff = Math.abs(props.worldX - doorWorldX);
            if (xDiff > POSITION_TOLERANCE) {
                return false;
            }
        } else if (direction === 'east' || direction === 'west') {
            const yDiff = Math.abs(props.worldY - doorWorldY);
            if (yDiff > POSITION_TOLERANCE) {
                return false;
            }
        }

        return true;
    });

    if (matchingDoorSprite) {
        console.log(`Found matching door sprite in room ${roomId} at (${matchingDoorSprite.x}, ${matchingDoorSprite.y}), removing it`);
        const mp = matchingDoorSprite.doorProperties;
        const hadBody = matchingDoorSprite.body?.enable
            ? { x: mp.worldX ?? matchingDoorSprite.x, y: mp.worldY ?? matchingDoorSprite.y, direction: mp.direction } : null;

        // Clean up lock icon indicator before destroying
        if (matchingDoorSprite.interactionIndicator) {
            if (matchingDoorSprite.interactionIndicator.anims?.isPlaying) {
                matchingDoorSprite.interactionIndicator.anims.stop();
            }
            if (matchingDoorSprite.scene?.tweens) {
                matchingDoorSprite.scene.tweens.killTweensOf(matchingDoorSprite.interactionIndicator);
            }
            matchingDoorSprite.interactionIndicator.destroy();
            delete matchingDoorSprite.interactionIndicator;
        }

        // Clean up proximity ghost if present
        if (matchingDoorSprite.proximityGhost) {
            if (matchingDoorSprite.scene?.tweens) {
                matchingDoorSprite.scene.tweens.killTweensOf(matchingDoorSprite.proximityGhost);
            }
            matchingDoorSprite.proximityGhost.destroy();
            delete matchingDoorSprite.proximityGhost;
        }

        matchingDoorSprite.destroy();
        if (matchingDoorSprite.interactionZone) {
            matchingDoorSprite.interactionZone.destroy();
        }

        // Remove from the doorSprites array
        const index = room.doorSprites.indexOf(matchingDoorSprite);
        if (index > -1) {
            room.doorSprites.splice(index, 1);
        }
        return hadBody;
    } else {
        console.log(`No matching door sprite found in room ${roomId} for direction ${oppositeDirection} at position (${doorWorldX}, ${doorWorldY})`);
    }
    return null;
}

// Function to create animated door sprite on the opposite side
function createAnimatedDoorOnOppositeSide(roomId, fromRoomId, direction, doorWorldX, doorWorldY, doorStyleSpec = null, shared = false, sloped = false, restored = false) {
    const styleSpec = doorStyleSpec || resolveStyleFor(fromRoomId, roomId, direction);
    console.log(`Creating animated door on opposite side in room ${roomId} for door from ${fromRoomId} (${direction}) at world position (${doorWorldX}, ${doorWorldY})`);
    // A sloped doorway's square becomes the threshold now, or when either room builds its parts (room not loaded yet)
    if (sloped) markSlopedDoorwayOpen(doorWorldX, doorWorldY);

    // Use window.rooms to ensure we see the latest state
    const room = window.rooms ? window.rooms[roomId] : null;
    if (!room) {
        console.log(`Room ${roomId} not found, cannot create animated door`);
        return;
    }
    
    // Calculate the door position in the connected room
    const oppositeDirection = getOppositeDirection(direction);
    const roomPosition = window.roomPositions[roomId];
    const roomData = window.gameScenario.rooms[roomId];
    
    if (!roomPosition || !roomData) {
        console.log(`Missing position or data for room ${roomId}`);
        return;
    }

    // Wall-layer depth for E/W doors — matches the surrounding tilemap wall tiles so
    // the door frame always renders behind the player regardless of their Y position.
    const roomWallDepth = roomPosition.y + TILE_SIZE * 2 + (window.roomSeamBias?.(roomId) ?? 0) + 0.2;
    
    // Get room dimensions from tilemap (same as door sprite creation)
    const map = gameRef.cache.tilemap.get(roomData.type);
    let roomWidth = 320, roomHeight = 288; // fallback (10x9 tiles at 32px)
    
    if (map) {
        if (map.json) {
            roomWidth = map.json.width * TILE_SIZE;
            roomHeight = map.json.height * TILE_SIZE;
        } else if (map.data) {
            roomWidth = map.data.width * TILE_SIZE;
            roomHeight = map.data.height * TILE_SIZE;
        }
    }
    
    // Calculate the animated door position and the opposite side door position
    let animatedDoorX = doorWorldX;
    let animatedDoorY = doorWorldY;
    let oppositeDoorX, oppositeDoorY, doorWidth, doorHeight;
    
    if (direction === 'east' || direction === 'west') {
        // For side doors: animated door stays at original position, opposite door goes next to it
        doorHeight = TILE_SIZE;
        doorWidth = TILE_SIZE;
        
        if (direction === 'east') {
            // Original door was on east side at 0.5 tiles from right edge
            // Animated door stays at doorWorldX, doorWorldY
            // Opposite door goes on west side of new room at 0.5 tiles from left edge
            oppositeDoorX = roomPosition.x + (TILE_SIZE / 2); // 0.5 tiles from left edge
            oppositeDoorY = doorWorldY; // Same Y as animated door
        } else {
            // Original door was on west side at 0.5 tiles from left edge
            // Animated door stays at doorWorldX, doorWorldY
            // Opposite door goes on east side of new room at 0.5 tiles from right edge
            oppositeDoorX = roomPosition.x + roomWidth - (TILE_SIZE / 2); // 0.5 tiles from right edge
            oppositeDoorY = doorWorldY; // Same Y as animated door
        }
    } else if (direction === 'north' || direction === 'south') {
        // For N/S doors: similar logic
        doorWidth = TILE_SIZE * 2;
        doorHeight = TILE_SIZE;
        
        if (direction === 'north') {
            // Original door was on north side
            // Animated door stays at original position
            // Opposite door goes on south side of new room
            oppositeDoorX = doorWorldX; // Same X as animated door
            oppositeDoorY = roomPosition.y + roomHeight - TILE_SIZE;
        } else {
            // Original door was on south side
            // Animated door stays at original position
            // Opposite door goes on north side of new room
            oppositeDoorX = doorWorldX; // Same X as animated door
            oppositeDoorY = roomPosition.y + TILE_SIZE;
        }
    } else {
        console.log(`Unknown direction: ${direction}`);
        return;
    }
    
    // Create the animated door sprite (plays opening animation)
    let animatedDoorSprite;
    let doorTopSprite;
    const isSideDoor = (direction === 'east' || direction === 'west');
    const parts = partsFor(styleSpec, isSideDoor ? 'side' : 'ns');
    // A shared doorway (R4 plan section 5) is the doorProperties.shared flag; the opposite point is then the
    // animated door's own point. The geometry is only a check on the flag.
    const sharedDoorway = isSideDoor && shared === true;
    if (isSideDoor && sharedDoorway !== (Math.abs(oppositeDoorX - animatedDoorX) < 2 && Math.abs(oppositeDoorY - animatedDoorY) < 2)) {
        console.warn(`Door flag and geometry disagree at (${animatedDoorX}, ${animatedDoorY}): shared=${shared}`);
    }

    // Flat doors only: the painted wall top over the cap (systems/door-caps.js). Call after flip and frame are set.
    const bindCap = (s) => window.DoorCaps?.bind?.(s, { axis: isSideDoor ? 'side' : 'ns', tint: parts.tint });

    try {
        if (isSideDoor && sloped) {
            // A sloped doorway: the same leaf plays the style's openAnim (door_sd2_open for sd2, frames 1-4 of the
            // sheet) and rests on its last frame; with no animation registered it is set to openFrame. It never flips.
            // The square and wall cut already stand (buildDoorStyleParts) and stay.
            animatedDoorSprite = gameRef.add.sprite(animatedDoorX, animatedDoorY, parts.sheet);
            animatedDoorSprite.setOrigin(0.5, 0.75);
            applyDoorTint(animatedDoorSprite, parts.tint);
            animatedDoorSprite.setDepth(window.DoorStyles.slopedDoorDepths(animatedDoorY).leaf);
            animatedDoorSprite.setFrame(parts.closedFrame || 0);
            animatedDoorSprite.setVisible(true);
            // Not "cut": a door restored open (a reload's propped door) stands open at once
            if (!(restored && !doorwayCutOut()) && gameRef.anims?.exists?.(parts.openAnim)) {
                animatedDoorSprite.play(parts.openAnim);
                holdSlopedVoidBehindLeaf(animatedDoorX, animatedDoorY, animatedDoorSprite);
            } else animatedDoorSprite.setFrame(parts.openFrame); // no animation registered: rest open
            if (!room.animatedDoors) room.animatedDoors = [];
            room.animatedDoors.push(animatedDoorSprite);
            return;
        } else if (isSideDoor) {
            // Create side door sprite (E/W doors) - animated
            animatedDoorSprite = gameRef.add.sprite(animatedDoorX, animatedDoorY, parts.sheet);
            animatedDoorSprite.setOrigin(0.5, 0.5);
            applyDoorTint(animatedDoorSprite, parts.tint);
            animatedDoorSprite.setDepth(roomWallDepth); // Wall-layer depth — always behind player sprites
            animatedDoorSprite.setVisible(true);

            // Apply flip based on the OPPOSITE direction to show the door opening away.
            // A shared doorway always opens as the east room's west door, the one that was drawn.
            if (oppositeDirection === 'west' && !sharedDoorway) {
                animatedDoorSprite.setFlipX(true);
            }

            // Play the side door opening animation
            animatedDoorSprite.play(parts.openAnim);
            bindCap(animatedDoorSprite);

            // The cut floor cell under it must not show the black canvas through the open frames
            ensureSideDoorBacking(animatedDoorSprite, sharedDoorway ? [roomId, fromRoomId] : [fromRoomId, roomId]);

            // Store reference to the animated door in the room
            if (!room.animatedDoors) {
                room.animatedDoors = [];
            }
            room.animatedDoors.push(animatedDoorSprite);

            console.log(`Created animated side door sprite at (${animatedDoorX}, ${animatedDoorY}) in room ${roomId}`);

            // Create static open door sprite on opposite side. A shared doorway has no opposite
            // side: the opposite point is the animated door's own, so one animation plays there.
            if (sharedDoorway) {
                console.log(`Shared doorway at (${animatedDoorX}, ${animatedDoorY}): no static opposite door`);
                return;
            }
            let staticDoorSprite = gameRef.add.sprite(oppositeDoorX, oppositeDoorY, parts.sheet);
            staticDoorSprite.setOrigin(0.5, 0.5);
            applyDoorTint(staticDoorSprite, parts.tint);
            staticDoorSprite.setDepth(roomWallDepth); // Wall-layer depth — always behind player sprites
            staticDoorSprite.setVisible(true);
            
            // Set to frame 5 (open state) for side doors
            staticDoorSprite.setFrame(parts.openFrame);
            
            // Apply opposite flip for the static door
            if (direction === 'west') {
                staticDoorSprite.setFlipX(true);
            }
            bindCap(staticDoorSprite);

            if (!room.animatedDoors) {
                room.animatedDoors = [];
            }
            room.animatedDoors.push(staticDoorSprite);
            ensureSideDoorBacking(staticDoorSprite, [roomId, fromRoomId]);

            console.log(`Created static open door sprite at (${oppositeDoorX}, ${oppositeDoorY}) in room ${roomId}`);
        } else {
            // Create main door sprite (N/S doors) - animated
            animatedDoorSprite = gameRef.add.sprite(animatedDoorX, animatedDoorY, parts.sheet);

            // Calculate the bottom of the door (where it meets the ground)
            const doorBottomY = animatedDoorY + (TILE_SIZE * 2) / 2; // doorY is center, so add half height to get bottom

            // Set sprite properties
            animatedDoorSprite.setOrigin(0.5, 0.5);
            applyDoorTint(animatedDoorSprite, parts.tint);
            animatedDoorSprite.setDepth(nsDoorDepth(parts, animatedDoorY, doorBottomY + 0.45)); // Bottom Y + door layer offset
            animatedDoorSprite.setVisible(true);

            // Play the opening animation
            animatedDoorSprite.play(parts.openAnim);
            bindCap(animatedDoorSprite);
            ensureNsDoorBacking(animatedDoorSprite, parts);

            // Create door top sprite (6th frame) at high z-index
            doorTopSprite = gameRef.add.sprite(animatedDoorX, animatedDoorY, parts.sheet);
            doorTopSprite.setOrigin(0.5, 0.5);
            applyDoorTint(doorTopSprite, parts.tint);
            doorTopSprite.setDepth(nsDoorDepth(parts, animatedDoorY, doorBottomY + 0.55)); // Bottom Y + door top layer offset
            doorTopSprite.setVisible(true);
            doorTopSprite.play(parts.topAnim);
            bindCap(doorTopSprite);

            // Store references to the animated doors in the room
            if (!room.animatedDoors) {
                room.animatedDoors = [];
            }
            room.animatedDoors.push(animatedDoorSprite);
            room.animatedDoors.push(doorTopSprite);

            console.log(`Created animated door sprite at (${animatedDoorX}, ${animatedDoorY}) in room ${roomId} with door top`);

            // Create static open door sprite on opposite side
            const oppositeDoorBottomY = oppositeDoorY + (TILE_SIZE * 2) / 2;
            let staticDoorSprite = gameRef.add.sprite(oppositeDoorX, oppositeDoorY, parts.sheet);
            staticDoorSprite.setOrigin(0.5, 0.5);
            applyDoorTint(staticDoorSprite, parts.tint);
            staticDoorSprite.setDepth(nsDoorDepth(parts, oppositeDoorY, oppositeDoorBottomY + 0.45));
            staticDoorSprite.setVisible(true);
            
            // Set to frame 5 (open state) for N/S doors
            staticDoorSprite.setFrame(parts.staticOpenFrame);
            bindCap(staticDoorSprite);
            ensureNsDoorBacking(staticDoorSprite, parts);

            // Create static door top sprite
            let staticDoorTopSprite = gameRef.add.sprite(oppositeDoorX, oppositeDoorY, parts.sheet);
            staticDoorTopSprite.setOrigin(0.5, 0.5);
            applyDoorTint(staticDoorTopSprite, parts.tint);
            staticDoorTopSprite.setDepth(nsDoorDepth(parts, oppositeDoorY, oppositeDoorBottomY + 0.55));
            staticDoorTopSprite.setVisible(true);
            staticDoorTopSprite.setFrame(parts.staticTopFrame);
            bindCap(staticDoorTopSprite);

            if (!room.animatedDoors) {
                room.animatedDoors = [];
            }
            room.animatedDoors.push(staticDoorSprite);
            room.animatedDoors.push(staticDoorTopSprite);

            console.log(`Created static open door sprite at (${oppositeDoorX}, ${oppositeDoorY}) in room ${roomId}`);
        }
        
    } catch (error) {
        console.warn(`Failed to create door sprites:`, error);
        // Fallback to colored rectangles
        const graphics = gameRef.add.graphics();
        graphics.fillStyle(0xff00ff, 1); // Magenta for animated door
        graphics.fillRect(-doorWidth/2, -doorHeight/2, doorWidth, doorHeight);
        graphics.setPosition(animatedDoorX, animatedDoorY);

        if (isSideDoor) {
            graphics.setDepth(roomWallDepth); // Wall-layer depth — always behind player sprites
        } else {
            const doorBottomY = animatedDoorY + (TILE_SIZE * 2) / 2;
            graphics.setDepth(doorBottomY + 0.45);
        }

        if (!room.animatedDoors) {
            room.animatedDoors = [];
        }
        room.animatedDoors.push(graphics);

        // Fallback for opposite door
        const graphicsOpposite = gameRef.add.graphics();
        graphicsOpposite.fillStyle(0x00ff00, 1); // Green for static open door
        graphicsOpposite.fillRect(-doorWidth/2, -doorHeight/2, doorWidth, doorHeight);
        graphicsOpposite.setPosition(oppositeDoorX, oppositeDoorY);

        if (isSideDoor) {
            graphicsOpposite.setDepth(roomWallDepth); // Wall-layer depth — always behind player sprites
        } else {
            const doorBottomY = oppositeDoorY + (TILE_SIZE * 2) / 2;
            graphicsOpposite.setDepth(doorBottomY + 0.45);
        }

        room.animatedDoors.push(graphicsOpposite);

        console.log(`Created fallback door sprites at (${animatedDoorX}, ${animatedDoorY}) and (${oppositeDoorX}, ${oppositeDoorY})`);
    }
}

// Helper function to get the opposite direction
export function getOppositeDirection(direction) {
    switch (direction) {
        case 'north': return 'south';
        case 'south': return 'north';
        case 'east': return 'west';
        case 'west': return 'east';
        default: return direction;
    }
}

// Function to check if player has crossed a door threshold
export function checkDoorTransitions(player) {
    // Check cooldown first
    const currentTime = Date.now();
    if (currentTime - lastDoorTransitionTime < DOOR_TRANSITION_COOLDOWN) {
        return null; // Still in cooldown
    }
    
    const playerBottomY = player.y + (player.height * player.scaleY) / 2;
    let closestTransition = null;
    let closestDistance = Infinity;
    
    // Only check doors in the current room
    const currentRoom = rooms[window.currentPlayerRoom];
    if (!currentRoom || !currentRoom.doorSprites) {
        return null; // No doors in current room
    }
    
    currentRoom.doorSprites.forEach(doorSprite => {
        // Get door information from the sprite's custom properties
        const doorInfo = doorSprite.doorInfo;
        if (!doorInfo) return;
        
        const { direction, connectedRoom } = doorInfo;
        
        // Skip if this would transition to the current room (shouldn't happen, but safety check)
        if (connectedRoom === window.currentPlayerRoom) {
            return;
        }
        
        // Skip if this is the same transition we just made
        if (lastDoorTransition === `${window.currentPlayerRoom}->${connectedRoom}`) {
            return;
        }
        
        // Calculate door threshold based on direction
        let doorThreshold = null;
        const roomPosition = currentRoom.position;
        const roomHeight = currentRoom.map.heightInPixels;
        
        if (direction === 'north') {
            // North door: threshold is 2 tiles down from top (bottom of door)
            doorThreshold = roomPosition.y + TILE_SIZE * 2; // 1 tile from top + 1 more tile for door height
        } else if (direction === 'south') {
            // South door: threshold is 2 tiles up from bottom (top of door)
            doorThreshold = roomPosition.y + roomHeight - TILE_SIZE * 2; // 1 tile from bottom + 1 more tile for door height
        }
        
        if (doorThreshold !== null) {
            // Check if player has crossed the threshold
            let shouldTransition = false;
            if (direction === 'north' && playerBottomY <= doorThreshold) {
                shouldTransition = true;
            } else if (direction === 'south' && playerBottomY >= doorThreshold) {
                shouldTransition = true;
            }
            
            if (shouldTransition) {
                // Calculate distance to this door threshold
                const distanceToThreshold = Math.abs(playerBottomY - doorThreshold);
                
                // Only consider this transition if it's closer than any previous one
                if (distanceToThreshold < closestDistance) {
                    closestDistance = distanceToThreshold;
                    closestTransition = connectedRoom;
                    // console.log(`Player crossed ${direction} door threshold in ${window.currentPlayerRoom} -> ${connectedRoom} (current: ${window.currentPlayerRoom}, distance: ${distanceToThreshold.toFixed(2)})`);
                }
            }
        }
    });
    
    // If a transition was detected, set the cooldown and track the transition
    if (closestTransition) {
        lastDoorTransitionTime = currentTime;
        lastDoorTransition = `${window.currentPlayerRoom}->${closestTransition}`;
    }
    
    return closestTransition;
}

// Update door sprites visibility based on which rooms are revealed
export function updateDoorSpritesVisibility() {
    const discoveredRooms = window.discoveredRooms || new Set();
    console.log(`updateDoorSpritesVisibility called. Discovered rooms:`, Array.from(discoveredRooms));
    
    Object.entries(rooms).forEach(([roomId, room]) => {
        if (!room.doorSprites) return;
        
        room.doorSprites.forEach(doorSprite => {
            // The hidden twin of a shared doorway stays hidden (the east room's sprite is the one drawn)
            if (doorSprite.visualSuppressed) return;
            // Get the door sprite's bounds (it covers 2 tiles vertically)
            const doorSpriteBounds = {
                x: doorSprite.x - TILE_SIZE/2, // Left edge of door sprite (center origin)
                y: doorSprite.y - TILE_SIZE,   // Top edge of door sprite (center origin)
                width: TILE_SIZE,              // Door sprite width
                height: TILE_SIZE * 2          // Door sprite height (2 tiles)
            };
            
            // Check if this room is revealed (doors should be visible if their room is visible)
            const thisRoomRevealed = discoveredRooms.has(roomId);
            
            // Check how many other revealed rooms this door overlaps with
            let overlappingRevealedRooms = 0;
            
            Object.entries(rooms).forEach(([otherRoomId, otherRoom]) => {
                if (!discoveredRooms.has(otherRoomId)) return; // Skip unrevealed rooms
                
                const otherRoomBounds = {
                    x: otherRoom.position.x,
                    y: otherRoom.position.y,
                    width: otherRoom.map.widthInPixels,
                    height: otherRoom.map.heightInPixels
                };
                
                // Check if door sprite bounds overlap with this revealed room
                if (boundsOverlap(doorSpriteBounds, otherRoomBounds)) {
                    overlappingRevealedRooms++;
                }
            });
            
            // Door should be visible if its room is revealed OR if it overlaps with any revealed room
            const shouldBeVisible = thisRoomRevealed || overlappingRevealedRooms > 0;
            
            console.log(`Door sprite at (${doorSprite.x}, ${doorSprite.y}) in room ${roomId}:`);
            console.log(`  This room revealed: ${thisRoomRevealed}`);
            console.log(`  Overlapping revealed rooms: ${overlappingRevealedRooms}`);
            console.log(`  Should be visible: ${shouldBeVisible}`);
            
            if (shouldBeVisible) {
                doorSprite.setVisible(true);
                doorSprite.setAlpha(1);
            } else {
                doorSprite.setVisible(false);
                doorSprite.setAlpha(0);
            }
            doorSprite.sdBacking?.setVisible?.(shouldBeVisible);
        });
    });
}

// Helper function to check if two rectangles overlap
function boundsOverlap(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// Process all door collisions
export function processAllDoorCollisions() {
    console.log('Processing door collisions');
    
    Object.entries(rooms).forEach(([roomId, room]) => {
        if (room.doorsLayer) {
            const doorTiles = room.doorsLayer.getTilesWithin()
                .filter(tile => tile.index !== -1);

            // Find all rooms that overlap with this room
            Object.entries(rooms).forEach(([otherId, otherRoom]) => {
                if (roomsOverlap(room.position, otherRoom.position)) {
                    otherRoom.wallsLayers.forEach(wallLayer => {
                        processDoorCollisions(doorTiles, wallLayer, room.doorsLayer);
                    });
                }
            });
        }
    });
}

function processDoorCollisions(doorTiles, wallLayer, doorsLayer) {
    doorTiles.forEach(doorTile => {
        // Convert door tile coordinates to world coordinates
        const worldX = doorsLayer.x + (doorTile.x * doorsLayer.tilemap.tileWidth);
        const worldY = doorsLayer.y + (doorTile.y * doorsLayer.tilemap.tileHeight);
        
        // Convert world coordinates back to the wall layer's local coordinates
        const wallX = Math.floor((worldX - wallLayer.x) / wallLayer.tilemap.tileWidth);
        const wallY = Math.floor((worldY - wallLayer.y) / wallLayer.tilemap.tileHeight);
        
        const wallTile = wallLayer.getTileAt(wallX, wallY);
        if (wallTile) {
            if (doorTile.properties?.locked) {
                wallTile.setCollision(true);
            } else {
                wallTile.setCollision(false);
            }
        }
    });
}

function roomsOverlap(pos1, pos2) {
    // Add some tolerance for overlap detection
    const OVERLAP_TOLERANCE = 48; // One tile width
    const ROOM_WIDTH = 800;
    const ROOM_HEIGHT = 600;
    
    return !(pos1.x + ROOM_WIDTH - OVERLAP_TOLERANCE < pos2.x || 
             pos1.x > pos2.x + ROOM_WIDTH - OVERLAP_TOLERANCE || 
             pos1.y + ROOM_HEIGHT - OVERLAP_TOLERANCE < pos2.y || 
             pos1.y > pos2.y + ROOM_HEIGHT - OVERLAP_TOLERANCE);
}

// Store door zones globally so we can manage them
window.doorZones = window.doorZones || new Map();

export function setupDoorOverlapChecks() {
    if (!gameRef) {
        console.error('Game reference not set in doors.js');
        return;
    }
    
    // Clear existing door zones
    if (window.doorZones) {
        window.doorZones.forEach(zone => {
            if (zone && zone.destroy) {
                zone.destroy();
            }
        });
        window.doorZones.clear();
    }
    
    Object.entries(rooms).forEach(([roomId, room]) => {
        if (!room.doorSprites) return;

        const doorSprites = room.doorSprites;
        
        // Get room data to check if this room should be locked
        const gameScenario = window.gameScenario;
        const roomData = gameScenario?.rooms?.[roomId];
        
        doorSprites.forEach(doorSprite => {
            const zone = gameRef.add.zone(doorSprite.x, doorSprite.y, TILE_SIZE, TILE_SIZE * 2);
            zone.setInteractive({ useHandCursor: true });
            
            // Store zone reference for later management
            const zoneKey = `${roomId}_${doorSprite.doorProperties.topTile.x}_${doorSprite.doorProperties.topTile.y}`;
            window.doorZones.set(zoneKey, zone);
            
            zone.on('pointerdown', () => {
                console.log('Door clicked:', { doorSprite, room });
                console.log('Door properties:', doorSprite.doorProperties);
                console.log('Door open state:', doorSprite.doorProperties?.open);
                console.log('Door sprite position:', { x: doorSprite.x, y: doorSprite.y });
                
                const player = window.player;
                if (!player) return;
                
                const distance = Phaser.Math.Distance.Between(
                    player.x, player.y,
                    doorSprite.x, doorSprite.y
                );
                
                if (distance <= DOOR_INTERACTION_RANGE) {
                    handleDoorInteraction(doorSprite);
                } else {
                    console.log('DOOR TOO FAR TO INTERACT');
                }
            });

            gameRef.physics.world.enable(zone);
        });
    });
}

// Function to update door zone visibility based on room visibility
export function updateDoorZoneVisibility() {
    if (!window.doorZones || !gameRef) return;
    
    const discoveredRooms = window.discoveredRooms || new Set();
    
    window.doorZones.forEach((zone, zoneKey) => {
        const [roomId] = zoneKey.split('_');
        
        // Show zone if this room is discovered
        if (discoveredRooms.has(roomId)) {
            zone.setVisible(true);
            zone.setInteractive({ useHandCursor: true });
        } else {
            zone.setVisible(false);
            zone.setInteractive(false);
        }
    });
}

// Update sign label visibility based on player proximity (called each frame)
// Export for global access
window.updateDoorSpritesVisibility = updateDoorSpritesVisibility;
window.checkDoorTransitions = checkDoorTransitions;
window.setupDoorOverlapChecks = setupDoorOverlapChecks;
window.updateDoorZoneVisibility = updateDoorZoneVisibility;
window.processAllDoorCollisions = processAllDoorCollisions;
window.handleDoorInteraction = handleDoorInteraction;

// Export functions for use by other modules
export { unlockDoor, handleDoorInteraction };
