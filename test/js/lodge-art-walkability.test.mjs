// Eldritch Hacker lodge art (slice A1): every room must stay walkable.
//
// For each room map (the old room_lodge_* sheet the lodge uses today, and the room_eh_lodge_* art map too once it
// has been built), on a grid path search with the player's body and the NPCs' bodies kept clear:
//   - from every door lane and from the start point, every other door lane, every object stand point (each
//     scenario object, and every scenario slot of the map, since "as-type" objects land in a slot) and every NPC
//     home must be reachable;
//   - the quay net-mender's patrol segment (y 4.8 tiles, x 5 to 13) is swept: with the walker standing at each
//     step along it, nothing may be cut off.
// It runs on the rendered lodge (both fb_sea_hold states, rendered in memory by tools/eh_art/lodge_fields.rb, which
// prints layout fields only) and on scenarios/test_eh_lodge_art.
//
// Imports only public/break_escape/js/systems/interaction-reach.js directly (no copy list needed: it loads on its
// own). The engine constants are read from utils/constants.js and checked against the numbers used here.
//
// Run with: node test/js/lodge-art-walkability.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { reachX, reachY } from '../../public/break_escape/js/systems/interaction-reach.js';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const constants = readFileSync(join(root, 'public/break_escape/js/utils/constants.js'), 'utf8');
const num = (name) => Number(new RegExp(`export const ${name} = (\\d+)`).exec(constants)?.[1]);

const TILE = 32;
const STEP = num('PATHFINDING_STEP');      // 8: the engine's grid cell
const RANGE = 32;                          // INTERACTION_RANGE
const BODY = { w: 18, h: 10 };             // the player's physics body
const BODY_DY = 26;                        // body centre below the sprite centre (measured: stand y 49-52 puts the feet at 80-83)
const WALL_LIP = 8;                        // the back wall's collision runs a little below its tile rows
// An NPC's body is the same 18 x 10 box as the player's, so the player's body must not overlap it (clearance).
const NPC_TALK = 48;                       // stand within this of an NPC home to talk
const LANE_Y = [64, 118];
const OBJ_SIZE = 16;
// The engine reaches a sprite at least 32 px tall anywhere along its height (reachY), so a tall prop against the
// back wall (the fuse board) is modelled at its real size, read from the PNG header; anything shorter stays 16 px.
const TALL = 32;
function objectSize(sprite) {
    const path = sprite && join(root, 'public/break_escape/assets/objects', `${sprite}.png`);
    if (!path || !existsSync(path)) return [OBJ_SIZE, OBJ_SIZE];
    const png = readFileSync(path);
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    return h >= TALL ? [w, h] : [OBJ_SIZE, OBJ_SIZE];
}

test('engine constants are the ones this test assumes', () => {
    assert.equal(STEP, 8);
    assert.match(constants, /INTERACTION_RANGE = 1 \* TILE_SIZE/);
});

// ---- room models ---------------------------------------------------------------------------------------------

const artRan = new Set();   // art types whose map was found and checked (the art half must not be vacuous)

function loadRoom(type) {
    const path = join(root, 'public/break_escape/assets/rooms', `${type}.json`);
    if (!existsSync(path)) return null;
    const map = JSON.parse(readFileSync(path, 'utf8'));
    const layer = (n) => map.layers.find((l) => l.name === n);
    const W = map.width, H = map.height;
    const walls = layer('walls').data;
    const blocked = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (walls[r * W + c]) blocked.push([c * TILE, r * TILE, TILE, TILE]);
    blocked.push([0, 0, W * TILE, 2 * TILE + WALL_LIP]);
    for (const o of layer('Object Layer 1').objects) blocked.push([o.x, o.y, o.width, o.height]);
    const slots = [];
    for (const n of ['conditional_items', 'conditional_table_items']) {
        for (const o of layer(n).objects) slots.push({ id: `slot ${o.id}`, x: o.x, y: o.y - o.height, w: o.width, h: o.height });
    }
    return { type, W, H, blocked, slots };
}

function laneGaps(room, conns) {
    const { W, H } = room;
    const gaps = [];
    if (conns.north) gaps.push([32, 0, 32, 2 * TILE + WALL_LIP]);
    if (conns.south) gaps.push([32, H * TILE - TILE, 32, TILE]);
    if (conns.west) gaps.push([0, LANE_Y[0], TILE, LANE_Y[1] - LANE_Y[0]]);
    if (conns.east) gaps.push([W * TILE - TILE, LANE_Y[0], TILE, LANE_Y[1] - LANE_Y[0]]);
    return gaps;
}

function lanePoints(room, conns) {
    const { W, H } = room;
    const pts = {};
    if (conns.north) pts.north = [48, 84];
    if (conns.south) pts.south = [48, H * TILE - 44];
    if (conns.west) pts.west = [52, 90];
    if (conns.east) pts.east = [W * TILE - 60, 90];
    return pts;
}

const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const inside = (x, gap) => x >= gap[0] && x <= gap[0] + gap[2];

function freeGrid(room, conns, npcCircles) {
    const gaps = laneGaps(room, conns);
    const cols = Math.floor((room.W * TILE) / STEP), rows = Math.floor((room.H * TILE) / STEP);
    const free = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
            const px = i * STEP + STEP / 2, py = j * STEP + STEP / 2;
            const bx = px, by = py + BODY_DY;
            const body = [bx - BODY.w / 2, by - BODY.h / 2, BODY.w, BODY.h];
            if (body[0] < 0 || body[1] < 0 || body[0] + body[2] > room.W * TILE || body[1] + body[3] > room.H * TILE) continue;
            let ok = true;
            for (const b of room.blocked) {
                if (!overlap(body, b)) continue;
                // a wall rectangle is open where the body sits wholly inside a door gap
                const open = gaps.some((g) => body[0] >= g[0] && body[0] + body[2] <= g[0] + g[2] && body[1] >= g[1] && body[1] + body[3] <= g[1] + g[3]) ||
                    gaps.some((g) => overlap(body, g) && overlap(b, g) && b[2] === TILE && b[3] === TILE);
                if (!open) { ok = false; break; }
            }
            if (ok) for (const c of npcCircles) if (Math.abs(bx - c[0]) < BODY.w && Math.abs(by - c[1]) < BODY.h) { ok = false; break; }
            if (ok) free[j * cols + i] = 1;
        }
    }
    return { free, cols, rows };
}

function flood(g, startPx) {
    const { free, cols, rows } = g;
    const seen = new Uint8Array(free.length);
    const si = Math.floor(startPx[0] / STEP), sj = Math.floor(startPx[1] / STEP);
    // snap the start to the nearest free cell within a tile
    let best = null, bd = 1e9;
    for (let j = Math.max(0, sj - 4); j <= Math.min(rows - 1, sj + 4); j++) {
        for (let i = Math.max(0, si - 4); i <= Math.min(cols - 1, si + 4); i++) {
            if (!free[j * cols + i]) continue;
            const d = Math.hypot(i - si, j - sj);
            if (d < bd) { bd = d; best = [i, j]; }
        }
    }
    if (!best) return { seen, start: null };
    const q = [best];
    seen[best[1] * cols + best[0]] = 1;
    while (q.length) {
        const [i, j] = q.pop();
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = i + di, b = j + dj;
            if (a < 0 || b < 0 || a >= cols || b >= rows || seen[b * cols + a] || !free[b * cols + a]) continue;
            seen[b * cols + a] = 1;
            q.push([a, b]);
        }
    }
    return { seen, start: best };
}

// A stand cell for a target: reached when some reached cell is within `within` of the target (reachX/reachY for objects).
function reaches(g, seen, target) {
    const { cols, rows } = g;
    for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
            if (!seen[j * cols + i]) continue;
            const px = i * STEP + STEP / 2, py = j * STEP + STEP / 2;
            if (target.kind === 'object') {
                const sprite = { x: target.x, y: target.y, displayWidth: target.w, displayHeight: target.h, originX: 0, originY: 0, scenarioData: {} };
                if (Math.hypot(reachX(sprite, px) - px, reachY(sprite, py) - py) <= RANGE) return true;
            } else if (target.kind === 'npc') {
                if (Math.hypot(px - target.x, py - target.y) <= NPC_TALK) return true;
            }
        }
    }
    return false;
}

// ---- scenarios -----------------------------------------------------------------------------------------------

function fieldsFromLodge(seaHold) {
    const args = ['-rerb', join(root, 'tools/eh_art/lodge_fields.rb'), join(root, 'scenarios/eh_lodge/scenario.json.erb')];
    if (!seaHold) args.push('--sea-hold=false');
    const out = execFileSync('/usr/bin/ruby', args, { env: plainRubyEnv(), cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
    return JSON.parse(out);
}

function fieldsFromTest() {
    const sc = JSON.parse(readFileSync(join(root, 'scenarios/test_eh_lodge_art/scenario.json.erb'), 'utf8'));
    const rooms = {};
    for (const [id, r] of Object.entries(sc.rooms)) {
        rooms[id] = {
            type: r.type, connections: r.connections,
            objects: (r.objects || []).map((o) => ({ id: o.id, position: o.position, sprite: o.sprite })),
            npcs: (r.npcs || []).filter((n) => n.position).map((n) => ({ id: n.id, position: n.position })),
        };
    }
    return { startRoom: sc.startRoom, startPosition: sc.startPosition, rooms };
}

const DIRS = ['north', 'south', 'east', 'west'];

function checkScenario(fields, label, typeFor = (t) => [t]) {
    let checked = 0;
    for (const [rid, r] of Object.entries(fields.rooms)) {
        for (const type of typeFor(r.type)) {
            const room = loadRoom(type);
            if (!room) continue;
            if (type.startsWith('room_eh_lodge_')) artRan.add(type);
            const conns = Object.fromEntries(DIRS.filter((d) => r.connections?.[d]).map((d) => [d, r.connections[d]]));
            const lanes = lanePoints(room, conns);
            const npcs = (r.npcs || []).map((n) => ({ id: n.id, x: n.position.x * TILE, y: n.position.y * TILE }));
            const objs = [];
            for (const o of r.objects || []) {
                if (o.position && typeof o.position === 'object') objs.push({ kind: 'object', id: o.id, x: o.position.x * TILE, y: o.position.y * TILE, w: objectSize(o.sprite)[0], h: objectSize(o.sprite)[1] });
            }
            for (const s of room.slots) objs.push({ kind: 'object', id: s.id, x: s.x, y: s.y, w: s.w, h: s.h });
            const sources = Object.entries(lanes).map(([d, p]) => [`door ${d}`, p]);
            if (rid === fields.startRoom) sources.push(['start', [fields.startPosition.x * TILE, fields.startPosition.y * TILE - BODY_DY + 20]]);
            // patrol: the quay walker stands at each step along y 4.8, x 5 to 13 tiles, and nothing may be cut off
            const walker = rid.endsWith('lodge_quay') ? npcs.find((n) => /netmender/.test(n.id)) : null;
            const states = [{ label: 'homes', circles: npcs.map((n) => [n.x, n.y + BODY_DY]) }];
            if (walker) {
                for (let x = 5 * TILE; x <= 13 * TILE; x += STEP) {
                    states.push({ label: `patrol x ${x}`, circles: npcs.map((n) => (n === walker ? [x, 4.8 * TILE + BODY_DY] : [n.x, n.y + BODY_DY])) });
                }
            }
            for (const st of states) {
                const g = freeGrid(room, conns, st.circles);
                for (const [sname, spt] of sources) {
                    const { seen, start } = flood(g, spt);
                    assert.ok(start, `${label} ${rid} (${type}) ${st.label}: no free cell near ${sname}`);
                    for (const [d, p] of Object.entries(lanes)) {
                        const probe = flood(g, p);
                        if (process.env.DBG && !(probe.start && seen[probe.start[1] * g.cols + probe.start[0]])) { console.log('GRID ' + rid + ' ' + sname + ' ' + d); for (let j = 0; j < g.rows; j++) { let l = ''; for (let i = 0; i < g.cols; i++) l += seen[j * g.cols + i] ? 'o' : g.free[j * g.cols + i] ? '+' : '.'; console.log(l); } }
                        assert.ok(probe.start && seen[probe.start[1] * g.cols + probe.start[0]], `${label} ${rid} (${type}) ${st.label}: ${sname} cannot reach the ${d} door lane`);
                    }
                    for (const t of objs) assert.ok(reaches(g, seen, t), `${label} ${rid} (${type}) ${st.label}: ${sname} cannot reach ${t.id}`);
                    for (const n of npcs) {
                        if (n === walker && st.label !== 'homes') continue;
                        assert.ok(reaches(g, seen, { kind: 'npc', x: n.x, y: n.y }), `${label} ${rid} (${type}) ${st.label}: ${sname} cannot reach NPC ${n.id}`);
                    }
                    checked++;
                }
            }
        }
    }
    return checked;
}

// The room type the scenario names, plus its art twin once that map has been built.
const withArt = (t) => (t.startsWith('room_lodge_') ? [t, t.replace('room_lodge_', 'room_eh_lodge_')] : [t]);

for (const hold of [true, false]) {
    test(`the rendered lodge is walkable (fb_sea_hold ${hold})`, () => {
        const n = checkScenario(fieldsFromLodge(hold), `lodge hold=${hold}`, withArt);
        assert.ok(n >= 20, `only ${n} source/room checks ran`);
    });
}

test('the lodge art test scenario is walkable', () => {
    const n = checkScenario(fieldsFromTest(), 'test_eh_lodge_art', withArt);
    assert.ok(n >= 20, `only ${n} source/room checks ran`);
});

// A6 fix 2: the vestry respawn checkpoint (7.6, 3.0 tiles, read from RESPAWNS in lodge_rooms.py) must be standable and
// reachable. The engine puts the player SPRITE centre on a spawn point (body BODY_DY below it); a bridge moveTo click puts
// the FEET there (sprite centre about 31 px above it, which is why a proof's moveTo to (243, 96) read back (242, 65)).
// Both bodies must be clear of every collision and of the NPCs, and reachable from every door lane.
test('the vestry respawn is clear and reachable (sprite-centre spawn and feet click)', () => {
    const py = readFileSync(join(root, 'scripts/room_gen/lodge_rooms.py'), 'utf8');
    const m = /RESPAWNS = \{"lodge_vestry": \(([\d.]+) \* TILE, ([\d.]+) \* TILE\)\}/.exec(py);
    assert.ok(m, 'RESPAWNS entry for lodge_vestry not found in lodge_rooms.py');
    const rx = Number(m[1]) * TILE, ry = Number(m[2]) * TILE;
    const fields = fieldsFromTest();
    const r = fields.rooms.t_lodge_vestry;
    const room = loadRoom('room_eh_lodge_vestry');
    assert.ok(room, 'room_eh_lodge_vestry map missing');
    const conns = Object.fromEntries(DIRS.filter((d) => r.connections?.[d]).map((d) => [d, r.connections[d]]));
    const g = freeGrid(room, conns, (r.npcs || []).map((n) => [n.position.x * TILE, n.position.y * TILE + BODY_DY]));
    const bodyFree = (cx, cy) => {
        const body = [cx - BODY.w / 2, cy - BODY.h / 2, BODY.w, BODY.h];
        return !room.blocked.some((b) => overlap(body, b));
    };
    assert.ok(bodyFree(rx, ry + BODY_DY), 'the sprite-centre spawn puts the body inside a collision');
    assert.ok(bodyFree(rx, ry), 'a feet click at the respawn is inside a collision');
    for (const [label, spritePt] of [['spawn', [rx, ry]], ['feet click', [rx, ry - 31]]]) {
        const { seen, start } = flood(g, spritePt);
        assert.ok(start, `${label}: no free cell near the respawn`);
        assert.ok(Math.hypot(start[0] * STEP + STEP / 2 - spritePt[0], start[1] * STEP + STEP / 2 - spritePt[1]) <= STEP * 1.5, `${label}: nearest free cell is far from the respawn`);
        for (const [d, p] of Object.entries(lanePoints(room, conns))) {
            const probe = flood(g, p);
            assert.ok(probe.start && seen[probe.start[1] * g.cols + probe.start[0]], `${label}: respawn cannot reach the ${d} door lane`);
        }
    }
});

test('the test scenario matches the lodge layout (same rooms, connections and NPC homes)', () => {
    const a = fieldsFromLodge(true), b = fieldsFromTest();
    assert.deepEqual(Object.keys(b.rooms), Object.keys(a.rooms).map((k) => `t_${k}`));
    for (const [id, r] of Object.entries(a.rooms)) {
        const t = b.rooms[`t_${id}`];
        assert.deepEqual(Object.keys(t.connections).sort(), Object.keys(r.connections).sort(), id);
        // A8: the art hall holds six static stand-ins (t_hall_<who>) for the crowd; the lodge's own NPCs come first
        // A9: the art bar holds one static stand-in (t_bar_quayle) the same way; the bar's props leave room for one under the 32 px tap rule
        const own = t.npcs.filter((n) => !/^t_(hall|bar)_/.test(n.id));
        // The early fights' NPCs (Eddie Tarrant, two Deep Ones) are not in the art scene; the lodge's own walkability check covers them
        const lodgeOwn = r.npcs.filter((n) => !/eddie|early_deep/.test(n.id));
        assert.deepEqual(own.map((n) => n.position), lodgeOwn.map((n) => n.position), id);
        if (id === 'lodge_hall') assert.ok(t.npcs.length === 7 || t.npcs.length === 1, 'hall crowd is six stand-ins or none');
    }
});

test('the checker sees a sealed room: a wall of NPCs across the floor cuts the doors off', () => {
    const room = loadRoom('room_lodge_porch');
    const conns = { north: 'x', south: 'y' };
    const circles = [];
    for (let x = 36; x < room.W * TILE; x += 12) circles.push([x, 150]);
    const g = freeGrid(room, conns, circles);
    const lanes = lanePoints(room, conns);
    const { seen } = flood(g, lanes.south);
    const probe = flood(g, lanes.north);
    assert.ok(!(probe.start && seen[probe.start[1] * g.cols + probe.start[0]]));
});

// Last on purpose (tests run in definition order): the art half of the checks above really ran on built maps.
test('the art half ran: every built room_eh_lodge_* map on disk was checked, and at least the sea steps exists', () => {
    const dir = join(root, 'public/break_escape/assets/rooms');
    const built = readdirSync(dir).filter((f) => /^room_eh_lodge_[a-z_]+\.json$/.test(f)).map((f) => f.replace('.json', ''));
    assert.ok(built.includes('room_eh_lodge_sea_steps'), built.join(','));
    // room_eh_lodge_bar is the earlier bar map; the lodge and its twin use room_eh_lodge_taproom since B4a.
    const superseded = new Set(['room_eh_lodge_bar']);
    for (const t of built) assert.ok(superseded.has(t) || artRan.has(t), `${t} exists on disk but no check ran on it`);
});
