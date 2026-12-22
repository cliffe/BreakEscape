// Doorway waypoints for click-to-move paths (systems/path-doorways.js).
// Run with: node --test test/js/path-doorways.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'path-doorways-'));
writeFileSync(join(dir, 'pd.mjs'), readFileSync(join(js, 'systems/path-doorways.js'), 'utf8'));
const { canonicalDoorway, addDoorway, crossingPoints, insertDoorwayWaypoints, lastPinnedIndex, directWalkStall, DIRECT_WALK_STALL_MS, DIRECT_WALK_SPEED, openDoorwayWalkThrough }
    = await import(pathToFileURL(join(dir, 'pd.mjs')).href);

// lab_tesseract_trials: foyer (0,0) 320x320, common room (320,0) to its east,
// corridor (0,-128) to its north. Door sprite centres as doors.js places them.
const FOYER_EAST = { x: 304, y: 80, direction: 'east' };
const COMMON_WEST = { x: 336, y: 80, direction: 'west' };
const FOYER_NORTH = { x: 48, y: 32, direction: 'north' };
const CORRIDOR_SOUTH = { x: 48, y: 32, direction: 'south' };

// The feet collider's gap tolerance: centre within the opening less half the body.
const SIDE_GAP = { min: 80 - 7, max: 80 + 7 };   // 24px gap, 10px-tall body
const NS_GAP = { min: 48 - 7, max: 48 + 7 };     // 32px gap, 18px-wide body

test('both rooms\' doors on one opening give one doorway', () => {
    assert.deepEqual(canonicalDoorway(FOYER_EAST), canonicalDoorway(COMMON_WEST));
    assert.deepEqual(canonicalDoorway(FOYER_NORTH), canonicalDoorway(CORRIDOR_SOUTH));
    const list = [];
    [FOYER_EAST, COMMON_WEST, FOYER_NORTH, CORRIDOR_SOUTH].forEach(d => addDoorway(list, d));
    assert.equal(list.length, 2);
    assert.deepEqual(list[0], { axis: 'x', cx: 320, cy: 80 });
});

test('crossing points sit on the centre line, square to the opening, in travel order', () => {
    const side = canonicalDoorway(FOYER_EAST);
    assert.deepEqual(crossingPoints(side, 1).map(p => [p.x, p.y]), [[276, 80], [320, 80], [364, 80]]);
    assert.deepEqual(crossingPoints(side, -1).map(p => [p.x, p.y]), [[364, 80], [320, 80], [276, 80]]);
    const ns = canonicalDoorway(FOYER_NORTH);
    assert.deepEqual(crossingPoints(ns, -1).map(p => [p.x, p.y]), [[48, 74], [48, 32], [48, -10]]);
    assert.ok(crossingPoints(ns, 1).every(p => p.pinned));
});

// m01 reception -> main office (October 2026 stress run): the raw grid path
// wandered through the two-row doorway off the centre line, (60,52) then
// (68,44), and the body caught the wall strip at x 64-96, y 56-64.
test('a raw path that wanders inside an N/S opening is replaced by the pins', () => {
    const doors = [];
    addDoorway(doors, FOYER_NORTH);
    const raw = [{ x: 76, y: 100 }, { x: 68, y: 76 }, { x: 60, y: 68 }, { x: 52, y: 60 },
        { x: 60, y: 52 }, { x: 68, y: 44 }, { x: 60, y: 36 }, { x: 52, y: 28 }, { x: 52, y: 4 },
        { x: 56, y: -20 }, { x: 120, y: -100 }];
    const out = insertDoorwayWaypoints({ x: 80, y: 128 }, raw, doors);
    assert.deepEqual(out.map(p => [p.x, p.y]),
        [[76, 100], [68, 76], [48, 74], [48, 32], [48, -10], [56, -20], [120, -100]]);
});

test('a path that runs along a doorway without going through keeps its points', () => {
    const doors = [];
    addDoorway(doors, FOYER_EAST);
    const raw = [{ x: 290, y: 70 }, { x: 296, y: 80 }, { x: 290, y: 96 }, { x: 250, y: 120 }];
    assert.deepEqual(insertDoorwayWaypoints({ x: 250, y: 60 }, raw, doors), raw);
});

// A diagonal approach is what clips the frame: before the fix the route ran
// from below the gap straight up through it.
test('a diagonal route through a side door is squared up on the gap', () => {
    const doors = [];
    addDoorway(doors, FOYER_EAST);
    const raw = [];
    for (let x = 272; x <= 400; x += 8) raw.push({ x, y: x < 300 ? 112 : (x < 340 ? 88 : 120) });
    const out = insertDoorwayWaypoints({ x: 263, y: 120 }, raw, doors);
    const pins = out.filter(p => p.pinned);
    assert.equal(pins.length, 3);
    for (const p of pins) assert.ok(p.y >= SIDE_GAP.min && p.y <= SIDE_GAP.max, `pin ${p.x},${p.y} on the gap`);
    // Nothing between the near and far pins except the centre pin.
    const i0 = out.indexOf(pins[0]), i2 = out.indexOf(pins[2]);
    assert.equal(i2 - i0, 2);
    assert.equal(lastPinnedIndex(out), i2);
});

test('a north door crossing is squared up on the gap, both directions', () => {
    const doors = [];
    addDoorway(doors, FOYER_NORTH);
    const up = [];
    for (let y = 120; y >= -40; y -= 8) up.push({ x: y > 40 ? 64 : 44, y });
    const outUp = insertDoorwayWaypoints({ x: 64, y: 128 }, up, doors).filter(p => p.pinned);
    assert.deepEqual(outUp.map(p => p.y), [74, 32, -10]);
    for (const p of outUp) assert.ok(p.x >= NS_GAP.min && p.x <= NS_GAP.max);

    const down = up.slice().reverse();
    const outDown = insertDoorwayWaypoints({ x: 44, y: -48 }, down, doors).filter(p => p.pinned);
    assert.deepEqual(outDown.map(p => p.y), [-10, 32, 74]);
});

test('pins the player is already past are left out', () => {
    const doors = [];
    addDoorway(doors, FOYER_EAST);
    // Standing in the opening, already past the near pin.
    const raw = [{ x: 312, y: 80 }, { x: 328, y: 80 }, { x: 344, y: 80 }, { x: 400, y: 80 }];
    const out = insertDoorwayWaypoints({ x: 300, y: 80 }, raw, doors);
    assert.deepEqual(out.filter(p => p.pinned).map(p => p.x), [320, 364]);
});

test('the far pin is left out when the destination is inside the opening', () => {
    const doors = [];
    addDoorway(doors, FOYER_EAST);
    const raw = [{ x: 280, y: 80 }, { x: 296, y: 80 }, { x: 312, y: 80 }, { x: 328, y: 80 }, { x: 336, y: 80 }];
    const out = insertDoorwayWaypoints({ x: 250, y: 80 }, raw, doors);
    assert.deepEqual(out.filter(p => p.pinned).map(p => p.x), [276, 320]);
    assert.deepEqual(out[out.length - 1], { x: 336, y: 80 });
});

test('a path that never meets a doorway is unchanged', () => {
    const doors = [];
    addDoorway(doors, FOYER_EAST);
    const raw = [{ x: 100, y: 200 }, { x: 150, y: 220 }];
    assert.deepEqual(insertDoorwayWaypoints({ x: 90, y: 190 }, raw, doors), raw);
    assert.deepEqual(insertDoorwayWaypoints({ x: 90, y: 190 }, raw, []), raw);
});

// Sims tidy R1 m4 and R2 m1: a direct player walk up x 220 meets Amara's chair, which turned solid when
// she mounted after the walk began (games 5748 and 5793). The stall window is wall time, so the
// verdicts are the same at any refresh rate: each test runs at 20 (headless), 60 and 360 Hz.
const RATES = [20, 60, 360];
/** Drive `ms` of walk at `hz`; `gain(dtMs)` is the distance gained in a frame. Returns the verdicts. */
function drive(st, clock, hz, ms, { blocked = false, gain = dt => DIRECT_WALK_SPEED * dt / 1000, dist }) {
    const dt = 1000 / hz, out = [];
    for (let t = 0; t < ms - 1e-9; t += dt) {
        clock.now += dt; clock.dist -= gain(dt);
        out.push(directWalkStall(st, { blocked, dist: clock.dist, now: clock.now }));
    }
    return out;
}

test('directWalkStall: a free walk never replans at 20, 60 or 360 Hz (R2 m1)', () => {
    assert.ok(DIRECT_WALK_STALL_MS >= 100 && DIRECT_WALK_STALL_MS <= 250);
    for (const hz of RATES) {
        const st = { replanned: false }, clock = { now: 5000, dist: 400 };
        const v = drive(st, clock, hz, 2000, {});
        assert.ok(v.every(x => x === 'ok'), `${hz} Hz: all ok`);
        assert.equal(st.replanned, false);
    }
});

test('directWalkStall: a chair that turns solid mid-walk; a window with no ground gained replans once, then a contact stops', () => {
    for (const hz of RATES) {
        const st = { replanned: false }, clock = { now: 5000, dist: 400 };
        drive(st, clock, hz, 500, {});
        // Amara mounts: the chair is solid in the lane; the feet stop
        const v = drive(st, clock, hz, 400, { blocked: true, gain: () => 0 });
        const at = v.indexOf('replan');
        assert.ok(at > 0, `${hz} Hz: replans`);
        const waited = (at + 1) * 1000 / hz;
        assert.ok(waited >= 100 && waited <= DIRECT_WALK_STALL_MS + 2000 / hz + 1, `${hz} Hz: within about one window of the block (${waited.toFixed(0)} ms)`);
        assert.ok(v.slice(0, at).every(x => x === 'wait'));
        assert.equal(st.replanned, true);
        assert.equal(directWalkStall(st, { blocked: true, dist: clock.dist, now: clock.now + 5 }), 'stop', 'after the replan a contact stops the walk');
        assert.equal(directWalkStall(st, { blocked: false, dist: clock.dist - 2, now: clock.now + 10 }), 'ok');
    }
});

test('directWalkStall: sliding along a wall while blocked on one axis gains ground and never replans; the corner does', () => {
    for (const hz of RATES) {
        const st = { replanned: false }, clock = { now: 5000, dist: 400 };
        // Blocked on x, sliding in y at half speed: still well over a third of a free walk
        const slide = drive(st, clock, hz, 1500, { blocked: true, gain: dt => 75 * dt / 1000 });
        assert.ok(slide.every(x => x === 'wait'), `${hz} Hz: a slide waits and goes on`);
        assert.equal(st.replanned, false);
        const corner = drive(st, clock, hz, 600, { blocked: true, gain: () => 0 });
        assert.ok(corner.includes('replan'), `${hz} Hz: the corner replans`);
        // A shallow slide (a tenth of a free walk) is a stall too
        const sh = { replanned: false }, c2 = { now: 5000, dist: 400 };
        assert.ok(drive(sh, c2, hz, 600, { blocked: true, gain: dt => 15 * dt / 1000 }).includes('replan'), `${hz} Hz: shallow slide stalls`);
    }
});

test('directWalkStall: no ground gained without a contact counts too; a brief bump does not replan', () => {
    for (const hz of RATES) {
        const st = { replanned: false }, clock = { now: 5000, dist: 400 };
        drive(st, clock, hz, 300, {});
        assert.ok(drive(st, clock, hz, 400, { gain: dt => 10 * dt / 1000 }).includes('replan'), `${hz} Hz: free but held (pushing a chair)`);
        const b = { replanned: false }, c2 = { now: 5000, dist: 400 };
        drive(b, c2, hz, 300, {});
        const bump = drive(b, c2, hz, 100, { blocked: true, gain: () => 0 });
        bump.push(...drive(b, c2, hz, 500, {}));
        assert.ok(!bump.includes('replan'), `${hz} Hz: a 100 ms bump, then free: no replan`);
    }
});

test('player.js: only the straight walk arms the stall watch; the replan skips line of sight and counts itself', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /if \(!replan && pathfindingManager\.hasPlayerLineOfSight\(px, py, x, y, null, playerLosOpts\)\) \{\s*console\.log\([^)]*\);\s*directWalk\.armed = true;/);
    assert.match(src, /window\.__playerWalkReplans = \(window\.__playerWalkReplans \|\| 0\) \+ 1;\s*movePlayerToPoint\(goal\.x, goal\.y, \{ avoidNpcs: !!playerLosOpts\?\.avoidNpcs, replan: true \}\);/);
    const stall = src.indexOf('directWalkStall(directWalk');
    const stop = src.indexOf("if (!playerFollowingPath && !holdWalkActive && player.body.blocked.none === false)");
    assert.ok(stall > 0 && stall < stop, 'the watch runs before the contact stop');
});

test('player.js (R3 m2): the stall watch gets the walk speed from MOVEMENT_SPEED, not the helper default', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /directWalkStall\(directWalk, \{[^}]*\}, \{ speed: MOVEMENT_SPEED \}\)/);
    const consts = readFileSync(join(js, 'utils/constants.js'), 'utf8');
    assert.equal(Number(consts.match(/export const MOVEMENT_SPEED\s*=\s*(\d+)/)?.[1]), DIRECT_WALK_SPEED,
        'the helper default (used by tests only) matches MOVEMENT_SPEED');
});

// ── the tight arrival (movePlayerToPoint opts.arrival, R2 m1 and m2) ──
const { walkNoProgressArrived } = await import(pathToFileURL(join(dir, 'pd.mjs')).href);

/** A straight walk at 150px/s, re-aimed every frame, ending by movePlayerToPoint's rule at `arrival` plus the no-progress stop. */
function simWalk(fps, arrival, target = 100, withStop = true) {
    const step = 150 / fps;
    let x = 0, prev = { target: null, distSq: Infinity };
    for (let i = 0; i < 400; i++) {
        const dx = target - x, distSq = dx * dx;
        const closing = prev.target !== target || distSq < prev.distSq;
        prev = { target, distSq };
        let arrived = distSq < arrival * arrival;
        if (!arrived && withStop && walkNoProgressArrived({ arrival, threshold: 8, closing, moreWaypoints: false, distSq })) arrived = true;
        if (arrived) return { frames: i, end: Math.abs(dx) };
        x += Math.sign(dx) * step;      // the physics step, no clamp: it can overshoot
    }
    return null;
}

test('a 2px arrival at 20 fps (7.5px a frame) overshoots for ever on the plain rule and ends with the no-progress stop', () => {
    assert.equal(simWalk(20, 2, 100, false), null, 'the plain 2px rule jitters');
    const r = simWalk(20, 2);
    assert.ok(r && r.end < 8, JSON.stringify(r));
});

test('the 2px arrival at 60 fps ends by its own radius, the stop never fires early', () => {
    const r = simWalk(60, 2);
    assert.ok(r && r.end < 2, JSON.stringify(r));
});

test('walkNoProgressArrived: only a tight arrival, only the final target, only inside the normal radius', () => {
    const base = { arrival: 2, threshold: 8, closing: false, moreWaypoints: false, distSq: 25 };
    assert.equal(walkNoProgressArrived(base), true);
    assert.equal(walkNoProgressArrived({ ...base, arrival: 8 }), false, 'the normal arrival has its own rule');
    assert.equal(walkNoProgressArrived({ ...base, closing: true }), false);
    assert.equal(walkNoProgressArrived({ ...base, moreWaypoints: true }), false);
    assert.equal(walkNoProgressArrived({ ...base, distSq: 64 }), false, 'at 8px or more it is still walking');
});

test('movePlayerToPoint: a stall replan keeps the walk\'s arrival, a fresh walk sets it, and the stop is wired into the frame', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /if \(!replan\) walkArrival = opts\?\.arrival > 0 \? Math\.min\(opts\.arrival, ARRIVAL_THRESHOLD\) : ARRIVAL_THRESHOLD;/);
    assert.ok(!/^\s*walkArrival = opts/m.test(src), 'no unconditional reset of walkArrival from opts');
    assert.match(src, /walkNoProgressArrived\(\{ arrival: walkArrival, threshold: ARRIVAL_THRESHOLD, closing,/);
    assert.match(src, /movePlayerToPoint\(goal\.x, goal\.y, \{ avoidNpcs: !!playerLosOpts\?\.avoidNpcs, replan: true \}\)/);
});

const { arrivalRadiusNow, finishTightArrival } = await import(pathToFileURL(join(dir, 'pd.mjs')).href);

/** A route with a corner, by the frame rule in player.js: radius for this point, no-progress stop, tight finish. */
function simRoute(fps, points, arrival, radiusNow = arrivalRadiusNow) {
    const step = 150 / fps, T = 8;
    let x = 0, y = 0, i = 0, prev = { target: null, distSq: Infinity };
    for (let f = 0; f < 600; f++) {
        const t = points[i], moreWaypoints = i < points.length - 1;
        const dx = t.x - x, dy = t.y - y, distSq = dx * dx + dy * dy;
        const closing = prev.target !== t || distSq < prev.distSq;
        prev = { target: t, distSq };
        const r = radiusNow({ arrival, threshold: T, moreWaypoints });
        if (distSq < r * r || walkNoProgressArrived({ arrival, threshold: T, closing, moreWaypoints, distSq })) {
            if (moreWaypoints) { i++; continue; }
            const free = { none: true };
            const snap = finishTightArrival({ arrival, threshold: T, distSq, blocked: free, touching: free, lineClear: () => true });
            return { end: snap ? 0 : Math.sqrt(distSq) };
        }
        const d = Math.sqrt(distSq);
        x += dx / d * step; y += dy / d * step;
    }
    return null;
}

test('a tight walk round a corner always ends, on its target, at 20, 30 and 60 fps', () => {
    let hoppedOnOldRule = 0;
    for (const fps of [20, 30, 60]) {
        for (let leg = 40; leg <= 148; leg++) {
            const route = [{ x: leg, y: 0 }, { x: leg, y: 60 }];
            assert.deepEqual(simRoute(fps, route, 2), { end: 0 }, `${fps} fps, first leg ${leg}px`);
            if (simRoute(fps, route, 2, ({ arrival }) => arrival) === null) hoppedOnOldRule++;
        }
    }
    assert.ok(hoppedOnOldRule > 0, 'the tight radius on every waypoint is what hopped for ever');
});

test('arrivalRadiusNow and finishTightArrival: corners keep the normal radius; a body against something is left where it is', () => {
    assert.equal(arrivalRadiusNow({ arrival: 2, threshold: 8, moreWaypoints: true }), 8);
    assert.equal(arrivalRadiusNow({ arrival: 2, threshold: 8, moreWaypoints: false }), 2);
    const base = { arrival: 2, threshold: 8, distSq: 9, blocked: { none: true }, touching: { none: true }, lineClear: () => true };
    assert.equal(finishTightArrival(base), true);
    assert.equal(finishTightArrival({ ...base, arrival: 8 }), false, 'an ordinary walk ends where it ends');
    assert.equal(finishTightArrival({ ...base, distSq: 64 }), false);
    assert.equal(finishTightArrival({ ...base, blocked: { none: false } }), false);
    assert.equal(finishTightArrival({ ...base, touching: { none: false } }), false);
    assert.equal(finishTightArrival({ ...base, touching: null }), false);
    assert.equal(finishTightArrival({ ...base, lineClear: () => false }), false, 'someone has stepped into the spot');
    assert.equal(finishTightArrival({ ...base, lineClear: undefined }), false);
});

test('both are wired into the frame', () => {
    const src = readFileSync(join(js, 'core/player.js'), 'utf8');
    assert.match(src, /arrivalRadiusNow\(\{ arrival: walkArrival, threshold: ARRIVAL_THRESHOLD, moreWaypoints \}\)/);
    assert.match(src, /if \(finishTightArrival\([\s\S]{0,400}?hasPlayerLineOfSight\(px, py, targetPoint\.x, targetPoint\.y,[\s\S]{0,80}?avoidNpcs: true[\s\S]{0,30}?player\.setPosition\(player\.x \+ dx, player\.y \+ dy\)/);
});

// Tap on an open doorway walks on through (tap stall, 15 Dec): walk_store's south door, centre (48,288)
test('a tap in an open N/S doorway walks on to the far side', () => {
    const doorways = [canonicalDoorway({ x: 48, y: 288, direction: 'south' })];
    assert.deepEqual(openDoorwayWalkThrough(doorways, { x: 48, y: 285 }, { x: 48, y: 240 }), { x: 48, y: 352 });
    assert.deepEqual(openDoorwayWalkThrough(doorways, { x: 50, y: 300 }, { x: 48, y: 330 }), { x: 48, y: 224 }, 'from the far side it walks back');
});
test('a tap in an open E/W doorway walks on through', () => {
    const doorways = [canonicalDoorway({ x: 304, y: 80, direction: 'east' })];
    const t = openDoorwayWalkThrough(doorways, { x: 316, y: 82 }, { x: 250, y: 80 });
    assert.deepEqual(t, { x: 368, y: 80 });
});
test('no walk-through for a tap outside the opening, a shut doorway, or feet on the centre line', () => {
    const open = [canonicalDoorway({ x: 48, y: 288, direction: 'south' })];
    assert.equal(openDoorwayWalkThrough(open, { x: 90, y: 288 }, { x: 48, y: 240 }), null, 'beside it');
    assert.equal(openDoorwayWalkThrough(open, { x: 48, y: 200 }, { x: 48, y: 240 }), null, 'well inside the room');
    assert.equal(openDoorwayWalkThrough([{ ...open[0], shut: true }], { x: 48, y: 285 }, { x: 48, y: 240 }), null);
    assert.equal(openDoorwayWalkThrough(open, { x: 48, y: 285 }, { x: 48, y: 289 }), null);
    assert.equal(openDoorwayWalkThrough([], { x: 48, y: 285 }, { x: 48, y: 240 }), null);
});
