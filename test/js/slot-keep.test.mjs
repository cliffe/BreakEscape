// Objects keep their map slots after the player takes one (bl1/slot-keep). The server lists each taken
// object's slot-matching fields under roomData.slotGaps with `at`, its place among the served objects;
// core/rooms.js walks the objects in that order and holds a gap's slot (reserved, marked used, no sprite).
// Runs the real TiledItemPool, matchScenarioSlot, holdGapSlot and slotWalkOrder from core/rooms.js.
// Run with: node test/js/slot-keep.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Scenes: { Events: { UPDATE: 'update' } },
    Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const { slotKeep } = await import(join(js, 'core/rooms.js'));
const { TiledItemPool, matchScenarioSlot, holdGapSlot, slotWalkOrder } = slotKeep;
const realLog = console.log;
console.log = () => {}; console.warn = () => {};

// One "objects" tileset: gid 1 notes1, 2 notes2, 3 pc6, 4 phone1, 5 plant1
const map = { tilesets: [{ name: 'objects', firstgid: 1, tilecount: 5,
    images: [{ name: 'notes1' }, { name: 'notes2' }, { name: 'pc6' }, { name: 'phone1' }, { name: 'plant1' }] }] };
const slot = (gid, x, y) => ({ gid, x, y, height: 16 });
const layers = () => ({
    items: [slot(1, 40, 60), slot(2, 120, 60), slot(1, 200, 60), slot(3, 80, 140), slot(5, 260, 200)],
    table_items: [slot(4, 100, 100), slot(4, 160, 100)]
});

// The scenario pass's slot work, as createRoom does it: walk, hold gaps, match and reserve objects
function place(objects, gaps) {
    const pool = new TiledItemPool(layers(), map);
    const used = new Set();
    const at = {};
    slotWalkOrder(objects, gaps).forEach(({ obj, gap }) => {
        if (gap) return void holdGapSlot(pool, gap, used);
        const item = matchScenarioSlot(pool, obj);
        if (!item) return;
        const name = pool.getImageNameFromObject(item);
        used.add(name);
        used.add(pool.extractBaseTypeFromImageName(name));
        pool.reserve(item);
        at[obj.id] = `${item.x},${item.y}`;
    });
    // What the decoration passes would draw: unreserved items whose image no object used
    const decor = pool.getUnreservedItems()
        .filter(i => !used.has(pool.getImageNameFromObject(i)))
        .map(i => `${pool.getImageNameFromObject(i)}@${i.x},${i.y}`);
    return { at, decor };
}

const authored = [
    { id: 'n0', type: 'notes' },
    { id: 'n1', type: 'notes' },
    { id: 'ws', type: 'workstation', sprite: 'pc' },
    { id: 'tab', type: 'tablet', position: 'as-type:phone' },
    { id: 'ph', type: 'phone' },
    { id: 'n2', type: 'notes' }
];
const gapOf = (o, at) => ({ type: o.type, ...(o.sprite ? { sprite: o.sprite } : {}),
    ...(typeof o.position === 'string' ? { position: o.position } : {}), at });

// The server's answer with some objects taken: served list and gaps (at = served objects before it)
function served(takenIds) {
    const objects = [];
    const gaps = [];
    authored.forEach(o => {
        if (takenIds.includes(o.id)) gaps.push(gapOf(o, objects.length));
        else objects.push(o);
    });
    return { objects, gaps };
}

const fresh = place(authored, undefined);

test('fresh game: every object has a slot and the free plant is drawn as decor', () => {
    assert.deepEqual(fresh.at, { n0: '40,60', n1: '120,60', ws: '80,140', tab: '100,100', ph: '160,100', n2: '200,60' });
    assert.deepEqual(fresh.decor, ['plant1@260,200']);
});

for (const taken of [['n0'], ['n1'], ['n0', 'n1'], ['ws'], ['tab'], ['ph'], ['n0', 'tab', 'n2']]) {
    test(`taken ${taken.join('+')}: every other object keeps its slot, no decor in a held slot`, () => {
        const { objects, gaps } = served(taken);
        const after = place(objects, gaps);
        for (const o of objects) assert.equal(after.at[o.id], fresh.at[o.id], `${o.id} moved`);
        assert.deepEqual(after.decor, fresh.decor, 'a held slot was drawn as decoration');
    });
}

test('without the gaps (the old behaviour) the next note takes the first note slot', () => {
    const { objects } = served(['n0']);
    assert.equal(place(objects, undefined).at.n1, '40,60');
});

test('two notes taken one after the other (two reloads): the third note never moves', () => {
    const first = served(['n0']);
    assert.equal(place(first.objects, first.gaps).at.n2, fresh.at.n2);
    const second = served(['n0', 'n1']);
    const after = place(second.objects, second.gaps);
    assert.equal(after.at.n2, fresh.at.n2);
    assert.equal(after.at.ws, fresh.at.ws);
});

test('slotWalkOrder keeps served indexes, puts gaps before their at, ignores malformed gaps', () => {
    const objs = [{ id: 'a' }, { id: 'b' }];
    const walk = slotWalkOrder(objs, [{ type: 'notes', at: 1 }, { type: 'x', at: 9 }, { at: 0 }, null,
        { type: 'y', at: -1 }, { type: 'z', at: 1.5 }, { type: 'notes', at: 0 }]);
    assert.deepEqual(walk.map(w => w.gap ? `gap:${w.gap.type}` : `${w.obj.id}#${w.index}`),
        ['gap:notes', 'a#0', 'gap:notes', 'b#1', 'gap:x']);
    assert.deepEqual(slotWalkOrder(undefined, undefined), []);
    assert.deepEqual(slotWalkOrder(objs, undefined).map(w => w.index), [0, 1]);
});

test('a gap with no slot of its type holds nothing', () => {
    const pool = new TiledItemPool(layers(), map);
    const used = new Set();
    assert.equal(holdGapSlot(pool, { type: 'pi_device', at: 0 }, used), null);
    assert.equal(used.size, 0);
});

test('wiring: createRoom walks roomData.slotGaps and holds gap slots', () => {
    const src = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    assert.match(src, /slotWalkOrder\(roomData\.objects, roomData\.slotGaps\)\.forEach\(\(\{ obj: scenarioObj, index, gap \}\)/);
    assert.match(src, /if \(gap\) \{\s*holdGapSlot\(itemPool, gap, usedItems\);/);
    assert.match(src, /usedItem = matchScenarioSlot\(itemPool, scenarioObj\);/);
});

console.log = realLog;
