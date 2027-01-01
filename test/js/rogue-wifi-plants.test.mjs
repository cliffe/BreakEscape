// The lounge's scenario plant must not overlap the room map's plants, or a tap opens a chooser.
// Run: node test/js/rogue-wifi-plants.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url)));
const scenario = read('scenarios/test_rogue_wifi/scenario.json.erb');
const map = read('public/break_escape/assets/rooms/room_reception.json');

const plant = scenario.rooms.lounge.objects.find((o) => o.id === 'lounge_plant').position;
const W = 38 / 32, H = 76 / 32; // plant-large11.png is 38x76, in tiles
const gids = new Map(map.tilesets.flatMap((t) => (t.tiles || []).map((x) => [t.firstgid + x.id, x.image || ''])));
const objects = (layers) => layers.flatMap((l) => (l.type === 'group' ? objects(l.layers) : l.objects || []));
const others = objects(map.layers).filter((o) => /plant-large1[12]/.test(gids.get(o.gid & 0x1fffffff) || ''));
assert.ok(others.length >= 4);
for (const o of others) {
    const x = o.x / 32, y = (o.y - o.height) / 32, w = o.width / 32, h = o.height / 32;
    assert.ok(plant.x + W <= x || x + w <= plant.x || plant.y + H <= y || y + h <= plant.y, `overlaps the plant at ${x},${y}`);
}
console.log('rogue-wifi-plants: all tests passed');
