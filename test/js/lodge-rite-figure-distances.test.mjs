// eh_lodge PQ S8 R1 M1: the robed rite figures in the undercroft stand clear of Dagon's wake, the sleeping doormen's wake and the doormen's patrol points.
// Run with: node test/js/lodge-rite-figure-distances.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');

function render(seaHold) {
    const erb = src.replace(/<% fb_sea_hold = (true|false) %>/, `<% fb_sea_hold = ${seaHold} %>`);
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { cwd: root, input: erb, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const DAGON_POST = { x: 10, y: 6 }; // erb dagon_post
// Door arrival points of lodge_undercroft, computed as doors.js does: the room is 20 x 10 tiles; the west door
// (placeWestDoorSingle) sits 0.5 tiles from the left edge and the east door (placeEastDoorSingle) 0.5 tiles from the
// right edge, both 2.5 tiles down. A player arrives about one tile inside the door, so the door and the arrival are both kept clear.
const ROOM_W = 20;
const ARRIVALS = [
    { x: 0.5, y: 2.5 }, { x: 1.5, y: 2.5 },
    { x: ROOM_W - 0.5, y: 2.5 }, { x: ROOM_W - 1.5, y: 2.5 },
];
// R2 m2: figures may sit inside the hidden deep ones' and ded_l_dagon_add's wake. Those are hidden until the tide tier
// reveals them, so before then nothing wakes; after it, walking to a figure to accuse wakes them. That is intended (escalation), so this test does not check it.
const FIGURES = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'].map((n) => `ded_l_rite_${n}`);

for (const seaHold of [true, false]) {
    test(`rite figures clear of Dagon, the doormen and their patrol points (fb_sea_hold ${seaHold})`, () => {
        const room = render(seaHold).rooms.lodge_undercroft;
        const byId = Object.fromEntries(room.npcs.map((n) => [n.id, n]));
        const doormen = ['ded_l_robed_doorman_1', 'ded_l_robed_doorman_2'].map((id) => byId[id]);
        const points = doormen.flatMap((d) => (d.behavior.patrol?.waypoints || []).map((w) => ({ x: w.x, y: w.y })));
        if (seaHold) assert.ok(points.length >= 2, 'patrol waypoints found');
        for (const id of FIGURES) {
            const p = byId[id].position;
            assert.ok(p.x >= 1.5 && p.x <= 17.8 && p.y >= 4 && p.y <= 7.8, `${id} on the floor, off the walls: ${JSON.stringify(p)}`);
            assert.ok(dist(p, DAGON_POST) >= 6.3, `${id} is ${dist(p, DAGON_POST).toFixed(2)} tiles from Dagon's post`);
            for (const d of doormen) assert.ok(dist(p, d.position) > 4.5, `${id} is ${dist(p, d.position).toFixed(2)} tiles from ${d.id}`);
            for (const w of points) assert.ok(dist(p, w) >= 1.5, `${id} is ${dist(p, w).toFixed(2)} tiles from a patrol point`);
            for (const a of ARRIVALS) assert.ok(dist(p, a) >= 2, `${id} is ${dist(p, a).toFixed(2)} tiles from a door arrival point`);
            for (const o of FIGURES) if (o !== id) assert.ok(dist(p, byId[o].position) >= 1.0, `${id} and ${o} overlap`);
        }
    });
}

// PQ S8 R3: the straight walk from each arrival to each figure, against Dagon's wake (fb_dreamer_aggro, 96 px = 3 tiles).
// From the east door (the sea route comes in by it) every straight walk stays clear. From the west door (the vestry stair)
// the straight walks pass 0.5 to 2.4 tiles from the post, so a player who walks straight wakes Dagon on the way: that is
// the proximity wake as designed (see PQ_S8_LODGE.md, R3 fixes); a walk along the north wall (y 2.5 to x 10) stays clear.
function segDist(a, b, p) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}
test('straight walks from the east door to every rite figure stay outside Dagon\'s wake', () => {
    const room = render(true).rooms.lodge_undercroft;
    const aggro = room.npcs.find((n) => n.id === 'ded_l_manifest_dim').behavior.hostile.aggroDistance / 32;
    const byId = Object.fromEntries(room.npcs.map((n) => [n.id, n]));
    for (const a of [{ x: ROOM_W - 0.5, y: 2.5 }, { x: ROOM_W - 1.5, y: 2.5 }]) {
        for (const id of FIGURES) {
            const d = segDist(a, byId[id].position, DAGON_POST);
            assert.ok(d > aggro, `${id} from (${a.x}, ${a.y}) passes ${d.toFixed(2)} tiles from Dagon's post, wake ${aggro}`);
        }
    }
});
