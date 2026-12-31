// R'lyeh: painted props that look solid have a map collision rectangle across their foot.
// Run with: node test/js/eh04-prop-feet.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const load = stem => JSON.parse(readFileSync(
    new URL(`../../public/break_escape/assets/rooms/${stem}.json`, import.meta.url), 'utf8'));

// A Tiled tile object's y is its bottom edge
function prop(map, image) {
    const ids = map.tilesets.flatMap(t => (t.tiles || [])
        .filter(tile => tile.image.endsWith(`/${image}.png`)).map(tile => t.firstgid + tile.id));
    const found = map.layers.find(l => l.name === 'items').objects.filter(o => ids.includes(o.gid));
    assert.equal(found.length, 1, `${image} placed once`);
    const o = found[0];
    return { left: o.x, right: o.x + o.width, top: o.y - o.height, bottom: o.y };
}
const rects = map => map.layers.find(l => l.name === 'Object Layer 1').objects
    .map(o => ({ left: o.x, right: o.x + o.width, top: o.y, bottom: o.y + o.height }));

const PROPS = {
    room_eh04g_mess: ['eh04d_mess_barrel_broken'],
    room_eh04g_basin: ['eh04_basin_bent', 'eh04_basin_bent_m', 'eh04_basin_faces'],
    room_eh04j_square: ['eh04a_labhut'],
};

for (const [stem, images] of Object.entries(PROPS)) {
    const map = load(stem);
    for (const image of images) {
        const p = prop(map, image);
        const foot = rects(map).filter(r => r.bottom >= p.bottom - 2 && r.bottom <= p.bottom + 2
            && Math.min(r.right, p.right) - Math.max(r.left, p.left) >= 0.6 * (p.right - p.left));
        assert.equal(foot.length, 1, `${image} has one foot rectangle`);
        // the foot only, so people can walk behind the rest
        assert.ok(foot[0].bottom - foot[0].top <= 36, `${image} rectangle is foot-high`);
        console.log(`  ok ${image}: ${JSON.stringify(foot[0])}`);
    }
}

// The broken barrel stands under the mess east door (y 64-96) and beside the right-hand bench
const mess = load('room_eh04g_mess');
const barrel = rects(mess).find(r => r.left === 451 && r.top === 128);
assert.ok(barrel.top - 96 >= 32, 'room under the east door');
const bench = Math.max(...rects(mess).filter(r => r !== barrel
    && r.top < barrel.bottom && r.bottom > barrel.top && r.left < barrel.left).map(r => r.right));
assert.ok(barrel.left - bench >= 32, `lane beside the barrel is ${barrel.left - bench} px`);
console.log('eh04-prop-feet: all passed');
