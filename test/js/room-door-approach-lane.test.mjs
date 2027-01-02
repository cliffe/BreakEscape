// Every north doorway of a room_qdc_* map keeps a walkable approach lane.
// m05 game 126: the server-room rack collision (246..272) left 16 px between it and the east wall
// at 288, under the 18 px player body, so nobody could walk north through the east doorway.
// A room's north door lands on its west (col 1) or east (col 8) tile depending on the room's grid
// parity in the layout, so every door column marked in the "doors" tile layer must stay clear.
// Run with: node test/js/room-door-approach-lane.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/assets/rooms');
const TILE = 32;
const PLAYER_BODY = 18;
const MARGIN = 2;
const LANE_DEPTH = 5 * TILE; // how far south of the north wall the approach is checked

// Widest free x interval inside [x0, x1] once the collision boxes that reach into the
// approach depth (y from the wall to LANE_DEPTH) are cut out.
function widestFreeSpan(x0, x1, boxes) {
    let free = [[x0, x1]];
    for (const b of boxes) {
        if (b.y + b.height <= TILE || b.y >= LANE_DEPTH) continue;
        const next = [];
        for (const [a, c] of free) {
            if (b.x + b.width <= a || b.x >= c) { next.push([a, c]); continue; }
            if (b.x > a) next.push([a, b.x]);
            if (b.x + b.width < c) next.push([b.x + b.width, c]);
        }
        free = next;
    }
    return free.reduce((m, [a, c]) => Math.max(m, c - a), 0);
}

function northDoorColumns(map) {
    const layer = map.layers.find((l) => l.name === 'doors');
    if (!layer) return [];
    const cols = [];
    for (let c = 0; c < map.width; c++) if (layer.data[c] !== 0) cols.push(c);
    return cols;
}

function collisionBoxes(map) {
    return map.layers
        .filter((l) => l.type === 'objectgroup')
        .flatMap((l) => l.objects)
        .filter((o) => o.name === 'collision');
}

// m05 rooms that have a north connection (lobby, main corridor, server hallway, open office, server room).
// The other room_qdc_* maps (break, lab, security, torres, vault) only ever use their south or side doors,
// so a blocked unused north door tile in them does not trap anyone.
const files = ["lobby", "hall", "server_hall", "open", "servers"].map((n) => `room_qdc_${n}.json`)
    // m05's painted maps (hand maps)
    .concat('room_camp_k_qdc_hall.json', 'room_qdc_server_hall_art.json', 'room_qdc_servers_art.json');

test('there are room_qdc_* maps to check', () => {
    assert.ok(files.length >= 5);
    assert.ok(files.includes('room_qdc_servers.json'));
});

for (const f of files) {
    test(`${f}: each north doorway column has a lane wider than the player body`, () => {
        const map = JSON.parse(readFileSync(join(dir, f), 'utf8'));
        const boxes = collisionBoxes(map);
        for (const c of northDoorColumns(map)) {
            const span = widestFreeSpan(c * TILE, (c + 1) * TILE, boxes);
            assert.ok(span >= PLAYER_BODY + MARGIN,
                `${f}: doorway column ${c} (x ${c * TILE}..${(c + 1) * TILE}) has only ${span} px free `
                + `against the ${PLAYER_BODY} px player body`);
        }
    });
}

test('room_qdc_servers: tmj source and exported json agree on the collision boxes', () => {
    const j = JSON.parse(readFileSync(join(dir, 'room_qdc_servers.json'), 'utf8'));
    const t = JSON.parse(readFileSync(join(dir, 'room_qdc_servers.tmj'), 'utf8'));
    const pick = (m) => collisionBoxes(m).map((o) => [o.id, o.x, o.y, o.width, o.height]);
    assert.deepEqual(pick(t), pick(j));
});
