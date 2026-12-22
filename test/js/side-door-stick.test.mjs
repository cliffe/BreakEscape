// EH1 side door stick: a clicked walk wedged the player on the frame of a shared side door (eh_lodge vestry ->
// undercroft; the vestry is 11 tiles wide, so its east wall column is the undercroft's first). Geometry as the engine
// places it for a vestry at (0,0): door (336,80), wall face x 320, bars y 92..100 and 60..68, feet stop at x 311.
// Run with: node test/js/side-door-stick.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'side-door-stick-'));
writeFileSync(join(dir, 'pd.mjs'), readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'));
const { canonicalDoorway, addDoorway, insertDoorwayWaypoints, doorCatchVelocity } = await import(pathToFileURL(join(dir, 'pd.mjs')).href);

const SHARED = canonicalDoorway({ x: 336, y: 80, direction: 'east', shared: true });
const UNSHARED = canonicalDoorway({ x: 304, y: 80, direction: 'east' });
const feet = (x, y) => ({ x, y, halfW: 9, halfH: 5 });
// Feet positions of the live repro (sprite y + 31): (302,89), (306,104), (295,168), and the wedge (311,105)
const STARTS = [[302, 120], [306, 135], [295, 199], [311, 105], [311, 60], [300, 40]];
// A raw grid route through the corridor, as EasyStar returns it (rows 76..84 are the carved gap)
const raw = (sx) => [{ x: sx, y: 96 }, { x: 312, y: 84 }, { x: 328, y: 80 }, { x: 344, y: 80 }, { x: 360, y: 84 }, { x: 420, y: 121 }];

test('shared doorway keeps its flag; dedup from both sides still gives one doorway', () => {
    const list = [];
    addDoorway(list, { x: 336, y: 80, direction: 'east', shared: true });
    addDoorway(list, { x: 336, y: 80, direction: 'west', shared: true });
    assert.equal(list.length, 1);
    assert.equal(list[0].shared, true);
});

test('from any spot off the line near a shared door, the walk lines up before the frame (no diagonal into it)', () => {
    for (const [x, y] of STARTS) {
        const out = insertDoorwayWaypoints({ x, y }, raw(x), [SHARED]);
        const pins = out.filter(p => p.pinned);
        assert.ok(pins.length >= 2, `${x},${y}: pins`);
        // Every leg that reaches into the wall column (x > 311, body right edge past the face) runs on the line
        let from = { x, y };
        for (const p of out) {
            // feet between x 311 and 361 mean the body overlaps the wall column (x 320..352)
            const inColumn = Math.max(from.x, p.x) > 311.5 && Math.min(from.x, p.x) < 360.5;
            if (inColumn) assert.ok(Math.abs(p.y - 80) <= 6 && Math.abs(from.y - 80) <= 6,
                `${x},${y}: leg (${from.x},${from.y})->(${p.x},${p.y}) crosses the frame off the gap`);
            from = p;
        }
        // The line-up pin never puts the body into the wall
        for (const p of pins) if (p.x < 336) assert.ok(p.x <= 310, `${x},${y}: pin ${p.x} clear of the wall face`);
    }
});

test('the other way (undercroft -> vestry) is mirrored', () => {
    const back = [{ x: 380, y: 110 }, { x: 352, y: 84 }, { x: 336, y: 80 }, { x: 320, y: 84 }, { x: 250, y: 150 }];
    const out = insertDoorwayWaypoints({ x: 362, y: 104 }, back, [SHARED]);
    const pins = out.filter(p => p.pinned).map(p => [p.x, p.y]);
    assert.deepEqual(pins[0], [362, 80], 'lines up where it stands');
    assert.deepEqual(pins.slice(1), [[336, 80], [292, 80]]);
});

test('an unshared door: starts outside the old window are unchanged', () => {
    const r = [{ x: 260, y: 100 }, { x: 296, y: 84 }, { x: 320, y: 80 }, { x: 344, y: 84 }, { x: 400, y: 120 }];
    const out = insertDoorwayWaypoints({ x: 250, y: 120 }, r, [UNSHARED]);
    assert.deepEqual(out.filter(p => p.pinned).map(p => [p.x, p.y]), [[276, 80], [320, 80], [364, 80]]);
    // lined up already inside the opening: nothing behind is added
    const out2 = insertDoorwayWaypoints({ x: 300, y: 80 }, [{ x: 312, y: 80 }, { x: 344, y: 80 }, { x: 400, y: 80 }], [UNSHARED]);
    assert.deepEqual(out2.filter(p => p.pinned).map(p => p.x), [320, 364]);
});

test('a north/south door gets no line-up pin: the walk never steps back', () => {
    const ns = canonicalDoorway({ x: 100, y: 200, direction: 'south' });
    const start = { x: 112, y: 166 };
    const out = insertDoorwayWaypoints(start, [{ x: 104, y: 180 }, { x: 100, y: 200 }, { x: 100, y: 220 }, { x: 110, y: 280 }], [ns]);
    assert.deepEqual(out.filter(p => p.pinned).map(p => [p.x, p.y]), [[100, 200], [100, 242]]);
});

test('door catch works on a shared door: wedged feet (311,105) pushing right or up-right slide up to the gap', () => {
    for (const v of [{ x: 150, y: 0 }, { x: 100, y: -110 }]) {
        const c = doorCatchVelocity(feet(311, 105), v, { right: true }, [SHARED]);
        assert.ok(c && c.y < 0 && c.x === 0, `caught ${JSON.stringify(v)}`);
    }
    // above the gap it slides down; from the undercroft side (feet 361) pushing left too
    assert.ok(doorCatchVelocity(feet(311, 58), { x: 150, y: 0 }, { right: true }, [SHARED]).y > 0);
    assert.ok(doorCatchVelocity(feet(361, 100), { x: -150, y: 0 }, { left: true }, [SHARED]).y < 0);
    // lined up: left alone; unshared contact unchanged
    assert.equal(doorCatchVelocity(feet(311, 82), { x: 150, y: 0 }, { right: true }, [SHARED]), null);
    assert.ok(doorCatchVelocity(feet(279, 100), { x: 150, y: 0 }, { right: true }, [UNSHARED]).y < 0);
    assert.equal(doorCatchVelocity(feet(295, 100), { x: 150, y: 0 }, { right: true }, [SHARED]), null, 'not at the wall');
});
