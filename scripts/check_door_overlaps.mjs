#!/usr/bin/env node
// Door overlap check: where the game draws each door of a room, and which map pieces sit on it.
//
// Door places come from the engine itself: core/rooms.js calculateRoomPositions lays the rooms out and
// systems/doors.js calculateDoorPositionsForRoom places the doors, both run here in plain node with the
// stand-ins the position goldens use (test/js/support/position-golden-capture.mjs). Nothing of the door
// sums is copied. scripts/check_door_alignment.py keeps its Python port for the pair-alignment check and
// the room maps' type -> file list is read the same way it reads it (game.js + systems/art-sets.js).
//
// For every door it reports each map piece (a sprite on the tables / items / table_items layers, their
// conditional_* twins, or a collision rectangle on "Object Layer 1") that
//   COVERS  the door: its picture overlaps the door's picture (MIN_PX or more each way), its collision box
//           (bulk) overlaps the door, or the bulk in the doorway column one tile in front of the door
//           (MOUTH_TILES) leaves less than the player's body to walk through;
//   NEAR    the door: its picture or bulk sits in the lane (the doorway column, LANE_TILES tiles into the
//           room) or its picture comes within NEAR_PX of the door's picture, but a body still fits.
// Each finding carries the piece's rectangle, the overlap in px and the smallest shift that clears it.
// Bulk: tables use the engine's own box (systems/desk-footprints.js tableBodyBox with the map's deskBoxes
// mode and table_surfaces.json); wheeled chairs the generic chair box from core/rooms.js (bottom third,
// 5 px inset; the handful of STATIC_SWIVEL_PROPS bodies are not modelled); collision rectangles are bulk
// only. Other items have no body. Rotated pieces are measured unrotated. Scenario objects placed by
// `position` in a mission are not map pieces and are not checked.
//
// Usage:
//   node scripts/check_door_overlaps.mjs [--json] [--near] scenarios/<mission>/scenario.json.erb
//        the mission's real connections and door places
//   node scripts/check_door_overlaps.mjs [--json] [--near] --room <map type> [--room ...] | --all-rooms
//        no mission: every place a door COULD be drawn on a room of that size (single doors at both
//        grid parities, and 2 doors on a side; --max-doors N for more)
//   --near        also print the NEAR findings (the default prints COVERS only in text mode; --json has both)
//   --assets T    measure the room maps of another checkout T (its game.js/art-sets.js type list, maps and
//                 table_surfaces.json); the door places still come from this checkout's engine
//   --type-map F  a JSON { type: map file } to use instead of game.js (tests); paths relative to F
//   --help        this text
//   --ignore F    the ignore list (default scripts/door_overlap_ignore.json)
// Only ids, map names, piece names and numbers are printed: never a mission's text.
// Exit status 0 always (it is a warning check); 2 on bad usage.
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const JS = join(ROOT, 'public/break_escape/js');
const TILE = 32;
const LANE_TILES = 2;            // NEAR: the doorway column this many tiles into the room (scripts/check_door_lanes.py depth)
const MOUTH_TILES = 1;           // COVERS: a body must fit through this many tiles in front of the door; further in it can sidestep
const MIN_PX = 3;                // a picture overlap thinner than this either way is a touch (NEAR), not a cover
const BODY = { ns: 18, side: 10 }; // core/player.js body.setSize(18, 10): width for N/S doors, height for E/W
const NEAR_PX = 8;
const PIECE_LAYERS = ['tables', 'table_items', 'items', 'conditional_table_items', 'conditional_items'];
const SIDES = ['north', 'south', 'east', 'west'];
const OPP = { north: 'south', south: 'north', east: 'west', west: 'east' };

// ---- the engine, in plain node ----
const quiet = [console.log, console.warn, console.error, console.info, console.debug];
const hush = () => { console.log = console.warn = console.error = console.info = console.debug = () => {}; };
const talk = () => { [console.log, console.warn, console.error, console.info, console.debug] = quiet; };
const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.Phaser = globalThis.Phaser || mk();
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
hush();
const rooms = await import(join(JS, 'core/rooms.js'));
const doors = await import(join(JS, 'systems/doors.js'));
const desks = await import(join(JS, 'systems/desk-footprints.js'));
talk();

// ---- room maps ----
/** The tree whose room maps and table_surfaces.json are measured (--assets); the engine code is always this tree's. */
let ASSET_ROOT = ROOT;
function engineTypeMap() {
    const js = join(ASSET_ROOT, 'public/break_escape/js');
    const strip = (s) => s.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/(^|[ \t])\/\/.*$/gm, '$1');
    let src = readFileSync(join(js, 'core/game.js'), 'utf8');
    const art = join(js, 'systems/art-sets.js');
    if (existsSync(art)) src += '\n' + strip(readFileSync(art, 'utf8'));
    const out = {};
    for (const m of src.matchAll(/tilemapTiledJSON\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/g)) out[m[1]] = join(ASSET_ROOT, 'public/break_escape/assets', m[2]);
    return out;
}
let TYPE_FILE = null;
const mapCache = {};
function mapOf(type) {
    if (!(type in mapCache)) {
        const f = TYPE_FILE[type];
        mapCache[type] = f && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
    }
    return mapCache[type];
}
const instance = { cache: { tilemap: { get: (t) => (mapOf(t) ? { json: mapOf(t) } : undefined) } } };
let SURFACES = null;
const surfaces = () => (SURFACES ??= JSON.parse(readFileSync(join(ASSET_ROOT, 'public/break_escape/assets/table_surfaces.json'), 'utf8')));

// The image a gid draws (core/rooms.js processObject: an image-collection tile's image, or a per-object tileset's name).
function gidName(map, rawGid) {
    const gid = rawGid & 0x1fffffff;
    let ts = null;
    for (const t of map.tilesets || []) if (t.firstgid <= gid && (!ts || t.firstgid > ts.firstgid)) ts = t;
    if (!ts) return null;
    const local = gid - ts.firstgid;
    const tile = (ts.tiles || []).find(t => t.id === local);
    if (tile?.image) return basename(tile.image).replace(/\.png$/, '');
    if (ts.name?.includes('objects/') || ts.name?.includes('tables/')) return basename(ts.name).replace(/\.png$/, '');
    return null;
}

const isChair = (name) => (name.startsWith('chair-') && !name.startsWith('chair-waiting')) || /-rotate\d+$/.test(name);

/** Every piece of a map: { name, id, layer, conditional, pic: [x,y,w,h] | null, bulk: [x,y,w,h] | null }, room px. */
function piecesOf(map) {
    const out = [];
    const mode = desks.deskBoxModeFor(map, undefined);
    for (const layer of map.layers || []) {
        if (layer.type !== 'objectgroup') continue;
        if (PIECE_LAYERS.includes(layer.name)) {
            for (const o of layer.objects || []) {
                if (!o.gid || o.visible === false) continue;
                const name = gidName(map, o.gid);
                if (!name) continue;
                const pic = [o.x, o.y - o.height, o.width, o.height];
                let bulk = null;
                if (layer.name === 'tables') {
                    const b = desks.tableBodyBox({ texture: { key: name }, width: o.width, height: o.height, flipX: (o.gid & 0x80000000) !== 0, rotation: o.rotation ? 1 : 0 }, mode, surfaces());
                    bulk = [pic[0] + b.x, pic[1] + b.y, b.w, b.h];
                } else if (isChair(name)) {
                    bulk = [pic[0] + 5, pic[1] + o.height * 2 / 3, o.width - 10, o.height / 3];
                }
                out.push({ name, id: o.id, layer: layer.name, conditional: layer.name.startsWith('conditional_'), pic, bulk });
            }
        } else if (layer.name === 'Object Layer 1') {
            for (const o of layer.objects || []) {
                if (!((o.name || '').toLowerCase().includes('collision') || o.type === 'collision')) continue;
                out.push({ name: o.name || 'collision', id: o.id, layer: 'collision', conditional: false, pic: null, bulk: [o.x, o.y, o.width, o.height] });
            }
        }
    }
    return out;
}

// ---- geometry ----
const inter = (a, b) => {
    if (!a || !b) return null;
    const x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]);
    const x1 = Math.min(a[0] + a[2], b[0] + b[2]), y1 = Math.min(a[1] + a[3], b[1] + b[3]);
    return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null;
};
const grow = (r, d) => [r[0] - d, r[1] - d, r[2] + 2 * d, r[3] + 2 * d];
const r1 = (v) => Math.round(v * 10) / 10;
const rs = (r) => (r ? `[${r.map(r1).join(',')}]` : '-');

/** A door in room px: the picture the game draws (doors.js: N/S 1x2 tiles, E/W 1x1, centred) and the lane to walk. */
function doorShape(side, cx, cy, w, h, tiles = LANE_TILES) {
    const ns = side === 'north' || side === 'south';
    const pic = ns ? [cx - TILE / 2, cy - TILE, TILE, 2 * TILE] : [cx - TILE / 2, cy - TILE / 2, TILE, TILE];
    const depth = tiles * TILE;
    let lane;
    if (side === 'north') lane = [pic[0], 0, TILE, pic[1] + pic[3] + depth];
    else if (side === 'south') lane = [pic[0], pic[1] - depth, TILE, h - (pic[1] - depth)];
    else if (side === 'east') lane = [pic[0] - depth, pic[1], w - (pic[0] - depth), TILE];
    else lane = [0, pic[1], pic[0] + pic[2] + depth, TILE];
    return { pic, lane, ns };
}

/** Widest free stretch across the doorway that no bulk in the lane blocks (as scripts/check_door_lanes.py). */
function freeWidth(shape, bulks) {
    const { lane, ns } = shape;
    const lo = ns ? lane[0] : lane[1], hi = lo + TILE;
    const spans = bulks.map(b => inter(b, lane)).filter(Boolean).map(i => (ns ? [i[0], i[0] + i[2]] : [i[1], i[1] + i[3]])).sort((a, b) => a[0] - b[0]);
    let free = 0, cur = lo;
    for (const [a, b] of spans) { free = Math.max(free, a - cur); cur = Math.max(cur, b); }
    return Math.max(free, hi - cur);
}

/** The smallest move that takes the piece's picture and bulk out of the door and lane, kept inside the room. */
function shiftFor(piece, shape, w, h) {
    const zone = [shape.pic, shape.lane];
    const rects = [piece.pic, piece.bulk].filter(Boolean);
    const hits = rects.filter(r => zone.some(z => inter(r, z)));
    if (!hits.length) return null;
    const bx0 = Math.min(...hits.map(r => r[0])), by0 = Math.min(...hits.map(r => r[1]));
    const bx1 = Math.max(...hits.map(r => r[0] + r[2])), by1 = Math.max(...hits.map(r => r[1] + r[3]));
    const zx0 = Math.min(...zone.map(z => z[0])), zy0 = Math.min(...zone.map(z => z[1]));
    const zx1 = Math.max(...zone.map(z => z[0] + z[2])), zy1 = Math.max(...zone.map(z => z[1] + z[3]));
    const all = rects;
    const ax0 = Math.min(...all.map(r => r[0])), ay0 = Math.min(...all.map(r => r[1]));
    const ax1 = Math.max(...all.map(r => r[0] + r[2])), ay1 = Math.max(...all.map(r => r[1] + r[3]));
    const c = [];
    if (shape.ns) {
        c.push(['left', bx1 - zx0, ax0 - (bx1 - zx0) >= 0]);
        c.push(['right', zx1 - bx0, ax1 + (zx1 - bx0) <= w]);
        if (shape.lane[1] === 0) c.push(['down', zy1 - by0, ay1 + (zy1 - by0) <= h]);
        else c.push(['up', by1 - zy0, ay0 - (by1 - zy0) >= 2 * TILE]);
    } else {
        c.push(['up', by1 - zy0, ay0 - (by1 - zy0) >= 0]);
        c.push(['down', zy1 - by0, ay1 + (zy1 - by0) <= h]);
        if (shape.lane[0] === 0) c.push(['right', zx1 - bx0, ax1 + (zx1 - bx0) <= w]);
        else c.push(['left', bx1 - zx0, ax0 - (bx1 - zx0) >= 0]);
    }
    const ok = c.filter(([, d, fits]) => fits && d > 0).sort((a, b) => a[1] - b[1]);
    const best = ok[0] || c.filter(([, d]) => d > 0).sort((a, b) => a[1] - b[1])[0];
    return best ? { dir: best[0], px: Math.ceil(best[1]), fits: !!ok[0] } : null;
}

// ---- ignore list ----
function loadIgnore(file) {
    if (!file || !existsSync(file)) return [];
    const list = JSON.parse(readFileSync(file, 'utf8')).ignore || [];
    const re = (g) => new RegExp('^' + String(g ?? '*').split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
    return list.map(e => ({ ...e, _piece: re(e.piece), _map: re(e.map), _side: re(e.side) }));
}
const ignoredBy = (ign, map, side, piece) => ign.find(e => e._piece.test(piece.name) && e._map.test(map) && e._side.test(side));

/** Findings for one door: [{ level, piece, picOverlap, bulkOverlap, free, need, shift }]. */
function checkDoor(map, pieces, side, cx, cy, ign, type) {
    const w = map.width * TILE, h = map.height * TILE;
    const shape = doorShape(side, cx, cy, w, h);
    const need = shape.ns ? BODY.ns : BODY.side;
    const mouth = doorShape(side, cx, cy, w, h, MOUTH_TILES);
    const inMouth = pieces.filter(p => p.bulk && inter(p.bulk, mouth.lane));
    const free = freeWidth(mouth, inMouth.map(p => p.bulk));
    const blocked = free < need;
    const laneFree = freeWidth(shape, pieces.filter(p => p.bulk).map(p => p.bulk));
    const out = [];
    const skipped = [];
    for (const p of pieces) {
        const picHit = inter(p.pic, shape.pic);
        const picDoor = picHit && picHit[2] >= MIN_PX && picHit[3] >= MIN_PX ? picHit : null;
        const bulkMouth = inter(p.bulk, mouth.lane);
        const bulkDoor = inter(p.bulk, shape.pic);
        const bulkLane = inter(p.bulk, shape.lane);
        const picLane = inter(p.pic, shape.lane);
        const picNear = inter(p.pic, grow(shape.pic, NEAR_PX));
        let level = null, why = [];
        if (picDoor) why.push(`picture on door ${r1(picDoor[2])}x${r1(picDoor[3])}`);
        if (bulkDoor) why.push(`bulk on doorway ${r1(bulkDoor[2])}x${r1(bulkDoor[3])}`);
        if (bulkMouth && blocked) why.push(`bulk in front of the door leaves ${r1(free)} px < ${need} px body`);
        if (why.length) level = 'COVERS';
        else {
            if (bulkLane) why.push(`bulk in lane ${r1(bulkLane[2])}x${r1(bulkLane[3])}, ${r1(laneFree)} px free`);
            if (picLane && picLane[2] >= MIN_PX && picLane[3] >= MIN_PX) why.push(`picture in lane ${r1(picLane[2])}x${r1(picLane[3])}`);
            else if (picHit || picNear) why.push(`picture within ${NEAR_PX} px of door`);
            if (why.length) level = 'NEAR';
        }
        if (!level) continue;
        const ig = ignoredBy(ign, type, side, p);
        const f = { level, side, door: [r1(cx), r1(cy)], piece: p.name, id: p.id, layer: p.layer, conditional: p.conditional,
            pic: p.pic && p.pic.map(r1), bulk: p.bulk && p.bulk.map(r1),
            overlapPx: Math.round(((picDoor ? picDoor[2] * picDoor[3] : 0) || (bulkDoor ? bulkDoor[2] * bulkDoor[3] : 0) || (bulkLane ? bulkLane[2] * bulkLane[3] : 0) || (picLane ? picLane[2] * picLane[3] : 0))),
            why: why.join('; '), free: r1(free), laneFree: r1(laneFree), need, shift: shiftFor(p, shape, w, h) };
        if (ig) skipped.push({ ...f, ignoredFor: ig.reason }); else out.push(f);
    }
    return { findings: out, ignored: skipped };
}

// ---- mission mode ----
function loadScenario(path) {
    if (!path.endsWith('.erb')) return JSON.parse(readFileSync(path, 'utf8'));
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !['RUBYOPT', 'RUBYLIB'].includes(k) && !k.startsWith('BUNDLE_') && !k.startsWith('BUNDLER_')));
    const r = spawnSync('ruby', ['-r', join(ROOT, 'lib/break_escape/scenario_binding.rb'), '-e', 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]), {})', path],
        { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...env, LANG: 'C.UTF-8' } });
    if (r.status !== 0) throw new Error('ERB render failed (ruby exit ' + r.status + ')');
    return JSON.parse(r.stdout);
}

export function missionReport(sc, ign) {
    // The server sends pinned N/S door tiles as doorTiles (app/models/break_escape/game.rb); the raw file has doors[].
    for (const r of Object.values(sc.rooms || {})) {
        if (!Array.isArray(r.doors) || r.doorTiles) continue;
        const pinned = r.doors.filter(d => d && Number.isInteger(d.tile) && typeof d.connectedRoom === 'string' && ['north', 'south'].includes(d.direction))
            .map(d => ({ connectedRoom: d.connectedRoom, direction: d.direction, tile: d.tile }));
        if (pinned.length) r.doorTiles = pinned;
    }
    window.gameScenario = sc;
    hush();
    let positions, dims;
    try {
        positions = rooms.calculateRoomPositions(instance);
        dims = window.roomDimensions;
    } finally { talk(); }
    const out = { rooms: [], skipped: [] };
    for (const [id, r] of Object.entries(sc.rooms)) {
        const map = mapOf(r.type);
        if (!map) { out.skipped.push({ room: id, type: r.type, reason: 'no room map for this type' }); continue; }
        if (!positions[id]) { out.skipped.push({ room: id, type: r.type, reason: 'not reached from the start room' }); continue; }
        hush();
        let list;
        try { list = doors.calculateDoorPositionsForRoom(id, positions[id], dims[id], r.connections || {}, positions, dims, sc); } finally { talk(); }
        const pieces = piecesOf(map);
        const room = { room: id, type: r.type, size: `${map.width}x${map.height}`, doors: [] };
        for (const d of list) {
            const cx = d.x - positions[id].x, cy = d.y - positions[id].y;
            const res = checkDoor(map, pieces, d.direction, cx, cy, ign, r.type);
            room.doors.push({ side: d.direction, to: d.connectedRoom, at: [r1(cx), r1(cy)], ...res });
        }
        out.rooms.push(room);
    }
    return out;
}

// ---- maps-only mode: every door place the engine could use on a room of this size ----
export function mapReport(type, ign, maxDoors = 2) {
    const map = mapOf(type);
    if (!map) return { room: type, type, error: 'no room map for this type' };
    window.gameScenario = { startRoom: 'r', rooms: { r: { type } } };
    hush();
    let dim;
    try { rooms.calculateRoomPositions(instance); dim = window.roomDimensions.r; } finally { talk(); }
    const places = new Map();
    for (const side of SIDES) {
        for (let n = 1; n <= maxDoors; n++) {
            const to = n === 1 ? 'x1' : Array.from({ length: n }, (_, i) => `x${i + 1}`);
            for (const px of [0, 160]) {
                const sc = { startRoom: 'r', rooms: { r: { type, connections: { [side]: to } } } };
                hush();
                let list;
                try { list = doors.calculateDoorPositionsForRoom('r', { x: px, y: 0 }, dim, sc.rooms.r.connections, { r: { x: px, y: 0 } }, { r: dim }, sc); } finally { talk(); }
                for (const d of list) {
                    const cx = d.x - px, cy = d.y;
                    const key = `${side}|${cx}|${cy}`;
                    if (places.has(key)) continue;
                    const ns = side === 'north' || side === 'south';
                    const at = ns ? (cx < map.width * TILE / 2 - 1 ? 'left' : cx > map.width * TILE / 2 + 1 ? 'right' : 'middle')
                        : (cy <= 80 ? 'top' : cy >= map.height * TILE - 80 ? 'bottom' : 'middle');
                    places.set(key, { side, label: n === 1 ? at : `${at} (${n} doors)`, cx, cy });
                }
            }
        }
    }
    const pieces = piecesOf(map);
    const room = { room: type, type, size: `${map.width}x${map.height}`, doors: [] };
    for (const p of places.values()) room.doors.push({ side: p.side, to: p.label, at: [p.cx, p.cy], ...checkDoor(map, pieces, p.side, p.cx, p.cy, ign, type) });
    return room;
}

// ---- output ----
function line(room, d, f) {
    const s = f.shift ? `shift ${f.shift.dir} ${f.shift.px} px${f.shift.fits ? '' : ' (no room that way; needs a rethink)'}` : 'no shift found';
    return `${f.level.padEnd(6)} ${room.room} (${room.type} ${room.size}) ${d.side} door at ${d.at.join(',')} [${d.to}]: ` +
        `${f.piece} #${f.id} (${f.layer}${f.conditional ? ', if used' : ''}) pic ${rs(f.pic)} bulk ${rs(f.bulk)} ` +
        `overlap ${f.overlapPx} px2: ${f.why}; ${s}`;
}

export function textReport(report, near) {
    const L = [];
    let covers = 0, nears = 0;
    for (const room of report.rooms) {
        for (const d of room.doors) {
            for (const f of d.findings) {
                if (f.level === 'COVERS') covers++; else nears++;
                if (f.level === 'COVERS' || near) L.push(line(room, d, f));
            }
        }
    }
    L.push(`${covers} covering, ${nears} near${near ? '' : ' (--near lists them)'}`);
    for (const s of report.skipped || []) L.push(`SKIPPED ${s.room} (${s.type}): ${s.reason}`);
    return L.join('\n');
}

function usage(status = 2) {
    const src = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
    console.log(src.filter(l => l.startsWith('//')).slice(0, 35).map(l => l.slice(3)).join('\n'));
    process.exit(status);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    if (args.includes('--help') || args.includes('-h')) usage(0);
    const opt = (name) => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
    const flag = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
    const asJson = flag('--json'), near = flag('--near'), all = flag('--all-rooms');
    const typeMap = opt('--type-map');
    const assets = opt('--assets');
    if (assets) {
        ASSET_ROOT = resolve(assets);
        if (!existsSync(join(ASSET_ROOT, 'public/break_escape/js/core/game.js'))) { console.error('ERROR: --assets is not a Break Escape checkout: ' + assets); process.exit(2); }
    }
    const ignFile = opt('--ignore') ?? join(ROOT, 'scripts/door_overlap_ignore.json');
    const maxDoors = Number(opt('--max-doors') ?? 2);
    const roomsWanted = [];
    let r;
    while ((r = opt('--room'))) roomsWanted.push(r);
    if (typeMap) {
        const base = dirname(resolve(typeMap));
        TYPE_FILE = Object.fromEntries(Object.entries(JSON.parse(readFileSync(typeMap, 'utf8'))).map(([k, v]) => [k, resolve(base, v)]));
    } else TYPE_FILE = engineTypeMap();
    const ign = loadIgnore(ignFile);
    let report;
    try {
        if (all || roomsWanted.length) {
            const types = all ? Object.keys(TYPE_FILE).sort() : roomsWanted;
            report = { rooms: [], skipped: [] };
            for (const t of types) {
                const one = mapReport(t, ign, maxDoors);
                if (one.error) report.skipped.push({ room: t, type: t, reason: one.error }); else report.rooms.push(one);
            }
        } else if (args.length === 1) {
            report = { file: args[0], ...missionReport(loadScenario(args[0]), ign) };
        } else usage();
    } catch (e) {
        if (asJson) { console.log(JSON.stringify({ error: String(e.message || e) })); process.exit(0); }
        console.error('ERROR: ' + (e.message || e)); process.exit(1);
    }
    console.log(asJson ? JSON.stringify(report) : textReport(report, near));
}
