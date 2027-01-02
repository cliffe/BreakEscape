// A KO'd NPC's dropped item lands beside the fallen body, not under it, and is drawn above the
// body where they still touch, live and after a reload.
// Run with: node test/js/ko-drop-beside-body.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { rooms: {} };
let src = read('systems/npc-hostile.js').split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`);
for (const [spec, file] of [
    ['../config/combat-config.js', 'config/combat-config.js'], ['./interaction-walls.js', 'systems/interaction-walls.js'],
    ['../events/combat-events.js', 'events/combat-events.js'], ['../utils/global-condition.js', 'utils/global-condition.js'],
    ['./hostile-config.js', 'systems/hostile-config.js'], ['./glancing-hits.js', 'systems/glancing-hits.js'],
    ['./hostile-phases.js', 'systems/hostile-phases.js']]) {
    src = src.split(`'${spec}'`).join(`'${dataUrl(read(file))}'`);
}
const hostile = await import(dataUrl(src));
const { koDropSpots, koReachableCells, koBodyRect, liftDropsAboveBodies } = hostile;

const touches = (p, r, size = 32) => p.x - size / 2 < r.x + r.w && p.x + size / 2 > r.x && p.y - size / 2 < r.y + r.h && p.y + size / 2 > r.y;
const open = { grid: Array.from({ length: 60 }, () => Array(60).fill(0)), bounds: { minX: 0, minY: 0, cols: 60, rows: 60, step: 8 } };
// A stock 80px NPC standing with its feet at (200, 200): sprite centre 31px above
const body = () => ({ npcId: 'mara', x: 200, y: 169, displayWidth: 80, displayHeight: 80, depth: 198.5, visible: true });
const feet = { x: 200, y: 200 };

test('the fallen body is drawn below the feet, where the old first spot was', () => {
    const r = koBodyRect(body());
    assert.ok(touches({ x: 200, y: 232 }, r), JSON.stringify(r));
});

test('the Search spot is the middle of that same box, for a stock and for a large atlas', async () => {
    const { spotCentre, NUDGES } = await import(dataUrl(read('systems/body-search.js')));
    for (const s of [body(), { ...body(), displayWidth: 176, displayHeight: 176, _koDropPx: 44 }]) {
        const r = koBodyRect(s), c = spotCentre(s);
        assert.ok(Math.abs(c.x - (r.x + r.w / 2)) <= 1 && Math.abs(c.y - (r.y + r.h / 2)) <= 1, JSON.stringify([c, r]));
        for (const [dx, dy] of NUDGES) assert.ok(touches({ x: c.x + dx, y: c.y + dy }, r), 'a step aside still touches the body');
    }
});

test('a single drop lands beside the body, not touching it', () => {
    const r = koBodyRect(body());
    const [spot] = koDropSpots(feet, 1, { reachable: koReachableCells(feet, open), bodies: [r] });
    assert.ok(!touches(spot, r), JSON.stringify(spot));
    assert.ok(Math.abs(spot.y - (r.y + r.h / 2)) <= 8, `level with the body: ${JSON.stringify(spot)}`);
    assert.ok(Math.abs(spot.x - feet.x) <= 64, `close to it: ${JSON.stringify(spot)}`);
});

test('several drops all keep off the body where there is room', () => {
    const r = koBodyRect(body());
    const spots = koDropSpots(feet, 4, { reachable: koReachableCells(feet, open), bodies: [r] });
    assert.equal(spots.length, 4);
    for (const s of spots) assert.ok(!touches(s, r), JSON.stringify(s));
});

test('two bodies close together: the drop lands beside the dropper\'s own body and off the other', () => {
    const own = koBodyRect(body());
    const other = koBodyRect({ ...body(), npcId: 'bo', x: 120 });
    const [spot] = koDropSpots(feet, 1, { reachable: koReachableCells(feet, open), bodies: [other, own], own });
    assert.ok(!touches(spot, own) && !touches(spot, other), JSON.stringify(spot));
    const centre = (r) => r.x + r.w / 2;
    assert.ok(Math.abs(spot.x - centre(own)) < Math.abs(spot.x - centre(other)), `nearer its own body: ${JSON.stringify(spot)}`);
});

test('the drop names the dropper\'s own body', () => {
    assert.match(read('systems/npc-hostile.js'), /koDropSpots\(feet, plainDrop\.length, \{[^}]*own: koBodyRect\(sprite\)/);
});

test('with no floor off the body the drop still lands on a reached cell', () => {
    const reachable = [{ x: 200, y: 220 }];
    const [spot] = koDropSpots(feet, 1, { reachable, bodies: [koBodyRect(body())] });
    assert.deepEqual(spot, { x: 200, y: 220 });
});

const item = (x, y, depth, extra = {}) => ({ x, y, width: 24, height: 24, originX: 0, originY: 0, depth, takeable: true,
    setDepth(d) { this.depth = d; }, ...extra });

test('a takeable object touching a fallen body is drawn above it; others are left alone', () => {
    const onBody = item(190, 210, 100);
    const away = item(300, 210, 100);
    const furniture = item(190, 210, 100, { takeable: false });
    window.rooms = { r1: { npcSprites: [body()], objects: { onBody, away, furniture } } };
    liftDropsAboveBodies((id) => id === 'mara');
    assert.ok(onBody.depth > 198.5, String(onBody.depth));
    assert.equal(away.depth, 100);
    assert.equal(furniture.depth, 100);
});

test('a standing person lifts nothing', () => {
    const onBody = item(190, 210, 100);
    window.rooms = { r1: { npcSprites: [body()], objects: { onBody } } };
    liftDropsAboveBodies(() => false);
    assert.equal(onBody.depth, 100);
});

test('a room build lifts drops after its NPC sprites are laid down (the reload path)', () => {
    const rooms = read('core/rooms.js');
    const at = rooms.indexOf('createNPCSpritesForRoom(roomId, rooms[roomId]);');
    const lift = rooms.indexOf('npcHostileSystem?.liftDropsAboveBodies?.()');
    assert.ok(at > 0 && lift > at, `${at} ${lift}`);
});
