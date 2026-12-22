// A drop never lands on another interactable object when there is room, and on equal depth
// the object drawn later (on top) is the one tapped.
// Run with: node test/js/drop-and-tap.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
globalThis.window = globalThis.window || {};
const { dropPoint, dropBox, dropClearance, isDoorwayDrop } = await import(pathToFileURL(join(js, 'systems/item-drop.js')).href);
const tapPick = await import(pathToFileURL(join(js, 'systems/tap-pick.js')).href);
const game = readFileSync(join(js, 'core/game.js'), 'utf8');

const size = { w: 16, h: 16 };
const roomRect = { x: 0, y: 0, w: 320, h: 320 };
const feet = { x: 100, y: 100 };
const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

test('drop: another interactable object under the aim is kept clear of', () => {
    const item = { x: 92, y: 100, w: 16, h: 16 };
    const at = dropPoint(feet, null, { size, roomRect, items: [item] });
    assert.ok(!hits(dropBox(at, size), item), JSON.stringify(at));
});

test('drop: in a crowded spot it still happens, on the least covered place', () => {
    const at = dropPoint(feet, null, { size, roomRect, items: [roomRect] });
    assert.deepEqual(at, { x: 100, y: 108 }, 'everything equally covered: the aim');
    // Everything covered once, the left side twice: the drop goes right of it
    const left = { x: 0, y: 0, w: 108, h: 320 };
    const p = dropPoint(feet, null, { size, roomRect, items: [roomRect, left] });
    assert.ok(!hits(dropBox(p, size), left), JSON.stringify(p));
});

test('drop: a doorway still ranks below covering an item', () => {
    const door = { x: 0, y: 0, w: 320, h: 101 };   // every cell at or above the feet
    const item = { x: 0, y: 101, w: 320, h: 219 }; // every cell below
    const at = dropPoint(feet, null, { size, roomRect, avoid: [door], items: [item] });
    assert.ok(!hits(dropBox(at, size), door), JSON.stringify(at));
});

test('drop: dropClearance lists interactable objects apart from doorways', () => {
    const obj = (x, extra) => ({ x, y: 40, displayWidth: 16, displayHeight: 16, originX: 0, originY: 0, depth: 56.5, active: true, visible: true, ...extra });
    const own = obj(0, { interactable: true, takeable: true });
    const room = { position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 }, doorSprites: [], objects: {
        own,
        note: obj(40, { interactable: true, scenarioData: { takeable: true } }),
        pc: obj(80, { interactable: true, scenarioData: {} }),
        rug: obj(120, {}),
        table: obj(160, { interactable: true, scenarioData: { type: 'table' } }),
        gone: obj(200, { interactable: true, active: false })
    } };
    const out = dropClearance({}, room, own, null, { room });
    assert.deepEqual(out.items.map(r => r.x), [40, 80]);
    assert.deepEqual(out.avoid, []);
    assert.equal(isDoorwayDrop({ x: 40, y: 40, w: 16, h: 16 }, out), false, 'no doorway notice over an item');
});

test('drop: it lands beside a person standing at the aimed spot, and still lands when they are everywhere', () => {
    const room = { id: 'r', position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 }, objects: {} };
    const person = (x, feetY, extra = {}) => ({ npcId: 'n', visible: true, active: true, scene: {},
        body: { left: x - 9, right: x + 9, top: feetY - 10, bottom: feetY }, ...extra });
    const size = { w: 16, h: 16 };
    const feet = { x: 160, y: 100 };
    const land = (npcSprites) => {
        const c = dropClearance({}, { ...room, npcSprites }, null, null, {});
        const p = dropPoint(feet, null, { size, ...c });
        return { p, covered: c.items.map(r => {
            const b = dropBox(p, size);
            return Math.max(0, Math.min(b.x + b.w, r.x + r.w) - Math.max(b.x, r.x)) * Math.max(0, Math.min(b.y + b.h, r.y + r.h) - Math.max(b.y, r.y));
        }) };
    };
    const aim = land([]).p;
    const beside = land([person(160, 130)]);
    assert.notDeepEqual(beside.p, aim);
    assert.ok(beside.covered[0] <= 128, `at most half hidden, got ${beside.covered[0]} of 256 px`);
    assert.deepEqual(land([person(160, 130, { visible: false })]).p, aim, 'a hidden person does not count');
    const crowd = land([person(130, 130), person(150, 130), person(170, 130), person(190, 130)]);
    assert.ok(Number.isFinite(crowd.p.x) && Number.isFinite(crowd.p.y));
});

// Two sprites at one depth; the display list says which is drawn later
function pair(extra = {}) {
    const list = [];
    const displayList = { getIndex: (s) => list.indexOf(s) };
    const mk = (id) => ({ id, x: 0, y: 0, depth: 10, active: true, visible: true, interactable: true, displayList,
        getBounds: () => ({ left: 0, right: 16, top: 0, bottom: 16 }), ...extra });
    const under = mk('under'), top = mk('top');
    list.push(under, top);
    return { under, top };
}

test('tap: findObjectsAtPosition puts the later-drawn of two equal depths first', () => {
    const { under, top } = pair();
    const src = game.slice(game.indexOf('\nfunction findObjectsAtPosition('));
    const fn = src.slice(0, src.indexOf('\n}\n') + 2);
    for (const objects of [{ under, top }, { top, under }]) {
        const find = new Function('window', 'drawnAbove', `${fn}; return findObjectsAtPosition;`)(
            { rooms: { r: { objects } } }, tapPick.drawnAbove);
        assert.deepEqual(find(8, 8).map(o => o.id), ['top', 'under']);
    }
});

test('tap: pixelHits takes the later-drawn first, and keeps it of two identical twins', () => {
    const { under, top } = pair();
    const deps = { onPixels: () => true, npcOnFigure: () => true };
    assert.deepEqual(tapPick.pixelHits({ objectsUnderTap: [under, top] }, deps).allHits.map(o => o.id), ['top', 'under']);
    const twins = tapPick.pixelHits({ objectsUnderTap: [under, top] }, { ...deps, stackKey: () => 'same' });
    assert.deepEqual(twins.allHits.map(o => o.id), ['top']);
});

test('tap: the menu lists the later-drawn of two equal depths first', () => {
    const { under, top } = pair();
    const src = game.slice(game.indexOf('\nfunction showTapMenu('));
    const fn = src.slice(0, src.indexOf('\n}\n') + 2);
    let shown = null;
    const show = new Function('drawnAbove', 'menuIconsFor', 'menuEntryState', 'showInteractionMenu', 'tappedScreenBox',
        `${fn}; return showTapMenu;`)(tapPick.drawnAbove, () => [], () => null, (l) => { shown = l; }, () => null);
    show([under, top].map(s => ({ label: s.id, depth: s.depth, sprite: s })), { event: { clientX: 1, clientY: 1 } });
    assert.deepEqual(shown.map(c => c.label), ['top', 'under']);
});
