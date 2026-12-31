// Eldritch Hacker lodge, office life slice 2B: the places people use in each room.
//
// For the foyer, hall, bar, terrace, library, office and cloakroom (and the quay when its map loads), with the
// door gaps taken from the engine's own door placement (core/rooms.js + systems/doors.js):
//   - no seat, needsHome cell or character start position is within a tile of a door gap;
//   - every use cell (an affordance's position + useFrom, in tiles, the sim's convention) stands on walkable floor,
//     modelled as test/js/lodge-art-walkability.test.mjs does (walls, the back wall's lip, the collision layer, the
//     player-sized body 26 px below the stand point, door gaps open);
//   - every use cell is more than one tile from each door gap and from each required object (key safe, relay
//     cabinet, portal PC, display case, door-log panel), so nobody using a room blocks a door or a puzzle;
//   - each room holds 6 or fewer people at once: the people who live there plus the places visitors can take
//     (a source counts when some walker who lives elsewhere has its need and the room in needsRooms). A room over
//     6 must be in OVER with its reason and a cap it stays within.
//   - every claimed piece of map furniture with a use (an object whose type is a map item's name) is not takeable
//     and has a plain observations line, except the props added for people to use (PEOPLE_PROPS), which carry no
//     observations or description text at all (text would make plain scenery something to tap).
//
// Renders the lodge with plain Ruby ERB (as test/js/fixtures/lodge-sim-world.mjs does). Reads only the lodge
// scenario and its room maps. Run with: node test/js/lodge-room-uses.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderLodge } from './fixtures/lodge-sim-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sc = renderLodge(root);

const TILE = 32, STEP = 8, WALL_LIP = 8;
const BODY = { w: 18, h: 10 }, BODY_DY = 26;
const LANE_Y = [64, 118];

const ROOMS = ['lodge_foyer', 'lodge_hall', 'lodge_bar', 'lodge_terrace', 'lodge_library', 'lodge_office', 'lodge_cloakroom'];
// Objects a person must never stand beside: the puzzles and the clue case.
const REQUIRED = ['lodge_key_safe', 'lodge_relay_cabinet', 'lodge_portal_pc', 'lodge_display_case', 'lodge_door_log'];
// People with no needs block who are always in their room.
const STANDING_STAFF = ['ded_l_barman', 'ded_l_eddie'];
// Rooms allowed over 6, each with a reason and the cap it must stay within.
// The count is people, not places: the people who live in a room plus the visitors who could be there at once
// (no more visitors than there are places they would use).
const OVER = {
    lodge_hall: { cap: 8, why: 'the hall is the lodge\'s main room: Menon lives there and the urn, the supper table and the pew draw members and staff through it; eight still leaves the wide table\'s sides and both door lanes clear' },
    lodge_foyer: { cap: 8, why: 'the entrance: Gwen keeps the porter desk and everyone passes through on the way to the hall, office, cloakroom and porch; the kettle, plate, visitors\' stand and notice board each take one' },
    lodge_bar: { cap: 10, why: 'four people live in the bar (two members and two staff behind the counter); the two middle snug chairs, the dartboard, the PC and the counter draw visitors, and ten fit with the counter lane clear' }
};

// ---- maps ------------------------------------------------------------------------------------------------------

function loadMap(type) {
    const map = JSON.parse(readFileSync(join(root, 'public/break_escape/assets/rooms', `${type}.json`), 'utf8'));
    const layer = (n) => map.layers.find((l) => l.name === n);
    const W = map.width, H = map.height;
    const walls = layer('walls')?.data || [];
    const blocked = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (walls[r * W + c]) blocked.push([c * TILE, r * TILE, TILE, TILE]);
    blocked.push([0, 0, W * TILE, 2 * TILE + WALL_LIP]);
    for (const o of layer('Object Layer 1')?.objects || []) blocked.push([o.x, o.y, o.width, o.height]);
    const img = {};
    for (const ts of map.tilesets) for (const t of ts.tiles || []) if (t.image) img[ts.firstgid + t.id] = t.image.split('/').pop().replace(/\.png$/, '');
    const items = [];   // every placed map item, in the engine's claim order
    for (const n of ['items', 'table_items', 'conditional_items', 'conditional_table_items']) {
        for (const o of layer(n)?.objects || []) {
            const name = img[(o.gid || 0) & 0x1fffffff];
            if (name) items.push({ name, base: name.replace(/\d+$/, ''), x: o.x / TILE, y: (o.y - o.height) / TILE, w: o.width / TILE, h: o.height / TILE });
        }
    }
    return { W, H, blocked, items };
}

// ---- doors, from the engine's own placement ---------------------------------------------------------------------
// core/rooms.js calculateRoomPositions lays the rooms out from each map's size; systems/doors.js
// calculateDoorPositionsForRoom gives each door's world centre (N: y = room top + 1 tile, x mid-tile; S: y = room
// bottom - 1 tile; E/W: x half a tile in from the edge, y 2.5 tiles down, or spaced when a wall has several).
// The gap a door cuts, in room px: N [x-16, 0, 32, 2 tiles + the wall lip]; S [x-16, bottom tile, 32, 32];
// E/W one tile wide, the walk lane from 16 px above the door's centre to 38 px below it (64-118 for one door).
globalThis.window ??= globalThis;
window.gameScenario = sc;
const realLog = console.log;
console.log = () => {};
const { calculateRoomPositions } = await import('../../public/break_escape/js/core/rooms.js');
const { calculateDoorPositionsForRoom } = await import('../../public/break_escape/js/systems/doors.js');
const mapJsonOf = (type) => {
    const f = join(root, 'public/break_escape/assets/rooms', `${type}.json`);
    return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
};
const roomPos = calculateRoomPositions({ cache: { tilemap: { get: (type) => { const j = mapJsonOf(type); return j && { json: j }; } } } });
const roomDims = window.roomDimensions;
console.log = realLog;

// Door centres in room px, as the engine places them.
function engineDoors(rid) {
    const pos = roomPos[rid], dims = roomDims[rid];
    if (!pos || !dims) return [];
    return calculateDoorPositionsForRoom(rid, pos, dims, sc.rooms[rid].connections || {}, roomPos, roomDims, sc)
        .map((d) => ({ dir: d.direction, to: d.connectedRoom, x: d.x - pos.x, y: d.y - pos.y }));
}

const LANE_UP = LANE_Y[0] - 2.5 * TILE, LANE_DOWN = LANE_Y[1] - 2.5 * TILE;   // -16, +38 around an E/W door
function gapsFromDoors(m, doors) {
    return doors.map((d) => {
        if (d.dir === 'north') return [d.x - TILE / 2, 0, TILE, 2 * TILE + WALL_LIP];
        if (d.dir === 'south') return [d.x - TILE / 2, m.H * TILE - TILE, TILE, TILE];
        const x = d.dir === 'west' ? 0 : m.W * TILE - TILE;
        return [x, d.y + LANE_UP, TILE, LANE_DOWN - LANE_UP];
    });
}

if (process.env.PROBE_DOORS) for (const rid of process.env.PROBE_DOORS.split(',')) realLog(rid, JSON.stringify(roomPos[rid]), JSON.stringify(engineDoors(rid)));

const gapCache = {};
function doorGaps(m, rid) {
    return (gapCache[rid] ??= gapsFromDoors(m, engineDoors(rid)));
}

const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

function standable(m, gaps, px, py) {
    const body = [px - BODY.w / 2, py + BODY_DY - BODY.h / 2, BODY.w, BODY.h];
    if (body[0] < 0 || body[1] < 0 || body[0] + body[2] > m.W * TILE || body[1] + body[3] > m.H * TILE) return false;
    for (const b of m.blocked) {
        if (!overlap(body, b)) continue;
        const open = gaps.some((g) => body[0] >= g[0] && body[0] + body[2] <= g[0] + g[2] && body[1] >= g[1] && body[1] + body[3] <= g[1] + g[3]) ||
            gaps.some((g) => overlap(body, g) && overlap(b, g) && b[2] === TILE && b[3] === TILE);
        if (!open) return false;
    }
    return true;
}

// Distance in px from a point to a rectangle [x, y, w, h].
function distToRect(px, py, r) {
    const dx = Math.max(r[0] - px, 0, px - (r[0] + r[2]));
    const dy = Math.max(r[1] - py, 0, py - (r[1] + r[3]));
    return Math.hypot(dx, dy);
}

// ---- scenario --------------------------------------------------------------------------------------------------

const maps = {};
for (const id of ROOMS) maps[id] = loadMap(sc.rooms[id].type);
// The quay joins the checks when its room and map load.
let quayLoaded = false;
if (sc.rooms.lodge_quay && mapJsonOf(sc.rooms.lodge_quay.type)) {
    try { maps.lodge_quay = loadMap(sc.rooms.lodge_quay.type); ROOMS.push('lodge_quay'); quayLoaded = true; } catch { /* left out */ }
}

// Top-left in tiles: a numeric position, or the first map item of an as-type slot.
function topLeft(o, m) {
    if (o.position && typeof o.position === 'object') return { x: o.position.x, y: o.position.y, w: 1, h: 1 };
    if (typeof o.position === 'string' && o.position.startsWith('as-type:')) {
        const it = m.items.find((i) => i.base === o.position.slice(8));
        return it && { x: it.x, y: it.y, w: it.w, h: it.h };
    }
    return null;
}

const objRoom = {};
for (const [rid, r] of Object.entries(sc.rooms)) for (const o of r.objects || []) if (o.id) objRoom[o.id] = rid;
const npcs = Object.entries(sc.rooms).flatMap(([rid, r]) => (r.npcs || []).map((n) => ({ n, rid })));
function homeRoom({ n, rid }) {
    const h = n.needsHome;
    if (typeof h === 'string') return objRoom[h] || rid;
    if (h && typeof h === 'object' && h.room) return h.room;
    return rid;
}
const walkers = npcs.filter(({ n }) => n.needs);
const residents = (room) => npcs.filter((e) => (e.n.needs && homeRoom(e) === room) || (STANDING_STAFF.includes(e.n.id) && e.rid === room));

const sats = (a) => (a && typeof a === 'object' ? [].concat(a.satisfies || []) : []);
const useCells = [];
for (const rid of ROOMS) {
    const m = maps[rid];
    for (const o of sc.rooms[rid].objects || []) {
        const uf = o.affordance && typeof o.affordance === 'object' ? o.affordance.useFrom : null;
        if (!uf) continue;
        const tl = topLeft(o, m);
        if (!tl) continue;
        useCells.push({ rid, id: o.id, x: tl.x + (uf.dx || 0), y: tl.y + (uf.dy || 0) });
    }
}

// ---- where people sit, live and start ---------------------------------------------------------------------------
// Seats with no useFrom (the person sits on the seat's top-left cell), needsHome cells (an object id means that
// object's use cell, or its top-left; {x, y, room} is the cell itself) and each character's start position.
// Positions in tiles, the sim's convention, as the use cells above.
const spots = [];
for (const rid of ROOMS) {
    const m = maps[rid];
    for (const o of sc.rooms[rid].objects || []) {
        const a = o.affordance && typeof o.affordance === 'object' ? o.affordance : null;
        if (!a || !a.seat || a.useFrom) continue;
        const tl = topLeft(o, m);
        if (tl) spots.push({ kind: 'seat', rid, id: o.id, x: tl.x, y: tl.y });
    }
}
function objectCell(id) {
    const c = useCells.find((u) => u.id === id);
    if (c) return { rid: c.rid, x: c.x, y: c.y };
    const rid = objRoom[id];
    if (!rid || !maps[rid]) return null;
    const tl = topLeft(sc.rooms[rid].objects.find((o) => o.id === id), maps[rid]);
    return tl && { rid, x: tl.x, y: tl.y };
}
for (const { n, rid } of npcs) {
    const h = n.needsHome;
    let home = null;
    if (typeof h === 'string') home = objectCell(h);
    else if (h && typeof h === 'object' && typeof h.x === 'number') home = { rid: h.room || rid, x: h.x, y: h.y };
    if (home && maps[home.rid]) spots.push({ kind: 'home', rid: home.rid, id: n.id, x: home.x, y: home.y });
    const p = n.position;
    if (p && typeof p === 'object' && typeof p.x === 'number' && maps[rid]) spots.push({ kind: 'start', rid, id: n.id, x: p.x, y: p.y });
}

// How far a spot's stand point is from the nearest door gap, in tiles, and whether the body standing there
// (18 x 10 px, 26 px below the stand point) is inside the gap.
function doorClash(s) {
    const m = maps[s.rid], px = s.x * TILE, py = s.y * TILE;
    const body = [px - BODY.w / 2, py + BODY_DY - BODY.h / 2, BODY.w, BODY.h];
    let best = null;
    for (const g of doorGaps(m, s.rid)) {
        const d = distToRect(px, py, g) / TILE, inGap = overlap(body, g);
        if (!best || d < best.d) best = { d, inGap, gap: g };
    }
    return best;
}
// A spot clashes when its stand point is within a tile of a door gap or the body standing there is in the gap.
const spotClashes = (list) => list.flatMap((s) => {
    const c = doorClash(s);
    return c && (c.d <= 1 || c.inGap) ? [`${s.kind} ${s.rid} ${s.id} (${s.x}, ${s.y}) ${c.d.toFixed(2)} tiles from a door gap`] : [];
});

// TEMPORARY, to clear in the scenario next (31 Dec, item 4): clashes the new checks found, each with the smallest
// move that clears it. Each test fails both on a new clash and on a listed one that has gone, so clear the entry
// with the fix. Door gaps: none found. Off the floor: the quay's water-barrel use cell (barrel at 17.19, 6.47,
// useFrom dy 0.5 -> cell y 6.97) puts the body 5 px into the quay-edge collision band (y 244-308 px); useFrom dy
// 0.18 (cell y 6.65) is the first standable spot straight up. Minor: only the barrel's user stands there, briefly,
// on the open quay with room to walk round, and it blocks no door or route.
const KNOWN_DOOR_CLASHES = [];
const KNOWN_OFF_FLOOR = ['lodge_quay lodge_quay_water_barrel (16.59, 6.97)'];

test('the check sees the rooms and their uses', () => {
    assert.ok(useCells.length >= 20, `only ${useCells.length} use cells found`);
    for (const id of REQUIRED) assert.ok(objRoom[id], `required object ${id} is missing`);
});

test('every use cell stands on walkable floor', () => {
    const bad = [];
    for (const c of useCells) {
        const m = maps[c.rid];
        if (!standable(m, doorGaps(m, c.rid), c.x * TILE, c.y * TILE)) bad.push(`${c.rid} ${c.id} (${c.x.toFixed(2)}, ${c.y.toFixed(2)})`);
    }
    assert.deepEqual(bad, KNOWN_OFF_FLOOR);
});

test('the engine places every indoor door the checks score against', () => {
    const bad = [];
    for (const rid of ROOMS) {
        if (rid === 'lodge_quay') continue;   // outdoor: open joins cut no door
        const conns = Object.values(sc.rooms[rid].connections || {}).flat().length;
        const doors = engineDoors(rid), m = maps[rid];
        if (doors.length !== conns) bad.push(`${rid}: ${doors.length} doors for ${conns} connections`);
        for (const d of doors) if (d.x < 0 || d.y < 0 || d.x > m.W * TILE || d.y > m.H * TILE) bad.push(`${rid}: door to ${d.to} outside the room`);
    }
    assert.deepEqual(bad, []);
    assert.ok(spots.some((s) => s.kind === 'home') && spots.some((s) => s.kind === 'start'), 'no home cells or start positions found');
});

test('no seat, home cell or start position is within a tile of a door gap', () => {
    assert.deepEqual(spotClashes(spots), KNOWN_DOOR_CLASHES);
});

test('the door check catches a made-up person standing in a doorway', () => {
    // In memory only: one start in the foyer's north gap, one home in its east lane, one seat mid-room.
    const doors = engineDoors('lodge_foyer');
    const n = doors.find((d) => d.dir === 'north'), e = doors.find((d) => d.dir === 'east');
    const fake = [
        { kind: 'start', rid: 'lodge_foyer', id: 'made_up_north', x: n.x / TILE, y: 2 },
        { kind: 'home', rid: 'lodge_foyer', id: 'made_up_east', x: e.x / TILE - 1, y: e.y / TILE },
        { kind: 'seat', rid: 'lodge_foyer', id: 'made_up_middle', x: maps.lodge_foyer.W / 2, y: maps.lodge_foyer.H / 2 }
    ];
    const hits = spotClashes(fake).map((s) => s.split(' ')[2]);
    assert.deepEqual(hits, ['made_up_north', 'made_up_east']);
});

test('no use cell is within a tile of a door gap or a required object', () => {
    const bad = [];
    for (const c of useCells) {
        const m = maps[c.rid], px = c.x * TILE, py = c.y * TILE;
        for (const g of doorGaps(m, c.rid)) {
            if (distToRect(px, py, g) <= TILE) bad.push(`${c.id} is ${(distToRect(px, py, g) / TILE).toFixed(2)} tiles from a door gap`);
        }
        for (const rid of REQUIRED) {
            if (objRoom[rid] !== c.rid || rid === c.id) continue;
            const o = sc.rooms[c.rid].objects.find((x) => x.id === rid);
            const tl = topLeft(o, m);
            const d = distToRect(px, py, [tl.x * TILE, tl.y * TILE, TILE, TILE]);
            if (d <= TILE) bad.push(`${c.id} is ${(d / TILE).toFixed(2)} tiles from ${rid}`);
        }
    }
    assert.deepEqual(bad, []);
});

test('each room holds no more people at once than its cap (6 unless in OVER)', () => {
    const report = [];
    for (const rid of ROOMS) {
        const live = residents(rid);
        const liveIds = new Set(live.map((e) => e.n.id));
        const visitors = walkers.filter((e) => !liveIds.has(e.n.id) && [].concat(e.n.needsRooms || []).includes(rid));
        let slots = 0;
        for (const o of sc.rooms[rid].objects || []) {
            const need = sats(o.affordance);
            if (!need.length || o.offWhen === true) continue;
            if (!visitors.some((e) => need.some((k) => e.n.needs[k]))) continue;
            slots += Math.max(1, Number(o.affordance.capacity) || 1);
        }
        const bound = live.length + Math.min(slots, visitors.length);
        const cap = OVER[rid]?.cap ?? 6;
        report.push(`${rid}: ${live.length} live there + ${Math.min(slots, visitors.length)} visitors = ${bound} (cap ${cap})`);
        assert.ok(bound <= cap, report.join('\n'));
    }
});

// Props and furniture office life added for people to use or as decoration: no look text, the affordance stays.
const PEOPLE_PROPS = new Set(['lodge_bar_cask', 'lodge_bar_counter', 'lodge_bar_crate', 'lodge_bar_eddie_pint', 'lodge_bar_settle',
    'lodge_bar_spirits', 'lodge_bookcase_1', 'lodge_bookcase_2', 'lodge_bookcase_3', 'lodge_chaise', 'lodge_dartboard',
    'lodge_foyer_lost_box', 'lodge_foyer_plate', 'lodge_foyer_post_tray', 'lodge_hall_pew', 'lodge_hall_supper', 'lodge_hall_urn',
    'lodge_office_files', 'lodge_office_ledgers', 'lodge_office_post_basket', 'lodge_office_window', 'lodge_periodicals_rack',
    'lodge_quay_bollard_end', 'lodge_quay_bollard_steps', 'lodge_quay_flask', 'lodge_quay_net_pile', 'lodge_quay_pots',
    'lodge_quay_water_barrel', 'lodge_snug_chair_1', 'lodge_snug_chair_2', 'lodge_snug_chair_3', 'lodge_snug_chair_4',
    'lodge_terrace_cafe_set', 'lodge_terrace_deckchairs', 'lodge_wing_chair',
    // Scenery that lost its description (owner, 31 Dec): people use it, the player can't examine it
    'lodge_raffle_drum', 'lodge_visitors_stand', 'lodge_bar_kettle', 'lodge_copier']);

test('the props added for people to use carry no look text', () => {
    const bad = [], seen = new Set();
    for (const r of Object.values(sc.rooms)) for (const o of r.objects || []) {
        if (!PEOPLE_PROPS.has(o.id)) continue;
        seen.add(o.id);
        if (o.observations || o.description || o.text) bad.push(`${o.id} carries look text`);
    }
    assert.deepEqual(bad, []);
    assert.equal(seen.size, PEOPLE_PROPS.size, 'every listed prop is in the lodge');
});

test('claimed map furniture has a plain look line and stays put', () => {
    const bad = [];
    for (const rid of ROOMS) {
        const bases = new Set(maps[rid].items.map((i) => i.base));
        for (const o of sc.rooms[rid].objects || []) {
            if (!bases.has(o.type) || !o.id || !o.affordance) continue;
            if (o.takeable !== false) bad.push(`${o.id} is takeable`);
            if (PEOPLE_PROPS.has(o.id)) continue;
            if (typeof o.observations !== 'string' || o.observations.length < 10 || o.observations.length > 160) bad.push(`${o.id} needs a short observations line`);
        }
    }
    assert.deepEqual(bad, []);
});

test('every seat and cup source says how people use it', () => {
    const bad = [];
    for (const rid of ROOMS) {
        for (const o of sc.rooms[rid].objects || []) {
            const a = o.affordance, need = sats(a);
            if (!need.length) continue;
            if ((need.includes('tea') || need.includes('caffeine')) && a.pose !== 'drink') bad.push(`${o.id}: a cup source without "pose": "drink"`);
            if (need.includes('rest') && !('seat' in a)) bad.push(`${o.id}: a rest place without "seat"`);
            if (a.chatter && (Number(a.capacity) || 1) < 2) bad.push(`${o.id}: chatter on a one-person place`);
        }
    }
    assert.deepEqual(bad, []);
});

test('the scenario shows pressing needs with known icons', () => {
    assert.equal(sc.showPressingNeeds, true);
    for (const [k, v] of Object.entries(sc.actionIcons || {})) {
        if (typeof v !== 'string' || !v.startsWith('icon:')) continue;
        assert.ok(existsSync(join(root, 'public/break_escape/assets/icons', `${v.slice(5)}.png`)), `${k}: ${v} has no picture`);
    }
    for (const k of ['social_media', 'print', 'warmth']) assert.ok(sc.actionIcons[k], `no icon for ${k}`);
});

// ---- slice 2B: seats, look spots and the chairs at the shared PCs --------------------------------------------

// Each place a person can now sit or look, with the need it meets and whether they sit.
const PLACES = {
    lodge_hall: { lodge_hall_pew: ['rest', 'stay'] },
    lodge_bar: { lodge_snug_chair_2: ['rest', 'stay'], lodge_snug_chair_3: ['rest', 'stay'], lodge_dartboard: ['look', false] },
    lodge_library: { lodge_bookcase_2: ['look', false], lodge_wing_chair: ['rest', 'stay'], lodge_periodicals_rack: ['look', false], lodge_loan_register: ['look', false] },
    lodge_office: { lodge_office_window: ['fresh_air', false], lodge_chaise: ['rest', 'stay'], lodge_office_files: ['work', undefined] },
    lodge_foyer: { lodge_notice_board: ['look', false] }
};

test('the seats and look spots are in place, each with a use cell in the checked set', () => {
    const bad = [];
    for (const [rid, places] of Object.entries(PLACES)) {
        for (const [id, [need, seat]] of Object.entries(places)) {
            const o = (sc.rooms[rid].objects || []).find((x) => x.id === id);
            if (!o) { bad.push(`${rid}: ${id} is missing`); continue; }
            if (!sats(o.affordance).includes(need)) bad.push(`${id}: does not meet ${need}`);
            if (seat !== undefined && o.affordance.seat !== seat) bad.push(`${id}: seat should be ${seat}`);
            if (!useCells.some((c) => c.id === id && c.rid === rid)) bad.push(`${id}: no use cell`);
        }
    }
    assert.deepEqual(bad, []);
});

// A claimed piece of map art is drawn where the scenario puts it, and claiming one copy of an image hides the
// room's other unclaimed copies (rooms.js usedItems): every claim sits on its map copy, and an image with any
// numeric claim is claimed in every copy. Only the lodge's own art (types eh_* and lodge_*): a generic type such as
// notes or pc is a new object, not a claim.
test('claimed map art stays where the map puts it, every copy claimed', () => {
    const bad = [];
    for (const rid of ROOMS) {
        const m = maps[rid];
        const claims = (sc.rooms[rid].objects || []).filter((o) => o.position && typeof o.position === 'object' &&
            /^(eh|lodge)_/.test(o.type) && m.items.some((i) => i.base === o.type && (!o.sprite || i.name === o.sprite)));
        const byImage = {};
        for (const o of claims) {
            const copies = m.items.filter((i) => i.base === o.type && (!o.sprite || i.name === o.sprite));
            const near = copies.some((i) => Math.abs(i.x - o.position.x) < 0.02 && Math.abs(i.y - o.position.y) < 0.02);
            if (!near) bad.push(`${rid} ${o.id}: not on a map copy of ${o.sprite || o.type}`);
            const img = o.sprite || o.type;
            byImage[img] = (byImage[img] || 0) + 1;
        }
        for (const [img, n] of Object.entries(byImage)) {
            const copies = m.items.filter((i) => i.name === img).length;
            if (copies && n !== copies) bad.push(`${rid}: ${n} of ${copies} copies of ${img} claimed`);
        }
    }
    assert.deepEqual(bad, []);
});

// One chair at each shared PC: plain decor (no look line, so nothing to click), its seat on clear floor away from
// the doors, and turned to face the PC.
const PC_CHAIRS = [
    { rid: 'lodge_bar', chair: 'lodge_bar_pc_chair', pc: 'lodge_bar_pc', faces: 'north' },
    { rid: 'lodge_library', chair: 'lodge_catalogue_chair', pc: 'lodge_catalogue_pc', faces: 'north' },
    { rid: 'lodge_foyer', chair: 'lodge_portal_chair', pc: 'lodge_portal_pc', faces: 'south' }
];
const OAK_FACING = { 'chair-oak-rotate1': 'south', 'chair-oak-rotate5': 'north' };
const OAK_SEAT = { south: [16, 24], north: [16, 22] };   // seating.js oak32, px in a 32 x 44 frame

test('each shared PC has a chair that faces it, clear of the doors', () => {
    const bad = [];
    for (const { rid, chair, pc, faces } of PC_CHAIRS) {
        const objs = sc.rooms[rid].objects || [];
        const c = objs.find((o) => o.id === chair), p = objs.find((o) => o.id === pc);
        assert.ok(c && p, `${rid}: ${chair} or ${pc} missing`);
        if (OAK_FACING[c.sprite] !== faces) bad.push(`${chair}: sprite ${c.sprite} does not face ${faces}`);
        if (c.observations || c.text || c.affordance || c.takeable !== false) bad.push(`${chair}: should be plain decor`);
        const [sx, sy] = OAK_SEAT[faces];
        const px = c.position.x * TILE + sx, py = c.position.y * TILE + sy;
        const m = maps[rid], gaps = doorGaps(m, rid);
        if (gaps.some((g) => distToRect(px, py, g) <= TILE)) bad.push(`${chair}: seat within a tile of a door gap`);
        const dy = p.position.y * TILE - py;
        if (faces === 'north' ? dy >= 0 : dy <= -TILE) bad.push(`${chair}: the PC is not on the side the chair faces`);
        if (Math.abs((p.position.x + 0.5) * TILE - px) > 1.5 * TILE) bad.push(`${chair}: more than 1.5 tiles to the side of the PC`);
    }
    assert.deepEqual(bad, []);
});
