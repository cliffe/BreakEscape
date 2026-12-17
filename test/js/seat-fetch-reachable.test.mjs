// A needs NPC that stands up (coffee, a call) and has lost its chair fetches one. The fetch used to take
// the nearest chair whether or not its grab cell could be walked to: m06 Tomasz picked his neighbour's
// chair, whose grab cell sits in a closed lane, goToAndStay did nothing, and he stood for a minute and
// then seat_gave_up. Now the fetchable chairs are filtered by a path check from the NPC's feet, the
// NPC's own last chair comes first, and a fetch that does not move for ~3 s drops the chair as a bad one.
// Real EasyStar and NPCPathfindingManager grid, fake sprite; no browser.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

globalThis.window = globalThis.window || {};
vm.runInThisContext(readFileSync(new URL('./vendor/easystar-0.4.4.js', import.meta.url), 'utf8'));
globalThis.EasyStar = globalThis.EasyStar || vm.runInThisContext('EasyStar');
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');
const seating = await import('../../public/break_escape/js/systems/seating.js');
const { fetchGrabReachable, pickFetchChair, startFetch, advanceFetch, FETCH_CLAIM_MS, FETCH_STALL_MS } = seating;

const N = 30, STEP = 8;
const centre = (cx, cy) => ({ x: cx * STEP + STEP / 2, y: cy * STEP + STEP / 2 });

// Open floor with a closed pocket round cell (20,10): the aisle cell the m06 grab cell sat in
function realPm() {
    const grid = Array.from({ length: N }, () => new Array(N).fill(0));
    for (let y = 9; y <= 11; y++) for (let x = 19; x <= 21; x++) if (!(x === 20 && y === 10)) grid[y][x] = 1;
    const pm = new NPCPathfindingManager({ time: { delayedCall() {} } });
    pm.worldGrid = grid;
    pm.worldGridBounds = { minX: 0, minY: 0, cols: N, rows: N, step: STEP };
    const pf = new globalThis.EasyStar.js();
    pf.setGrid(grid); pf.setAcceptableTiles([0]); pf.enableDiagonals(); pf.disableCornerCutting(); pf.enableSync();
    pm.worldPathfinder = pf;
    return pm;
}

test('a grab cell in the open is reachable from the NPC feet', () => {
    const pm = realPm();
    assert.equal(fetchGrabReachable(pm, centre(3, 3), centre(12, 20)), true);
});

test('a grab cell closed in by clearance is not reachable (the m06 aisle cell)', () => {
    const pm = realPm();
    assert.equal(fetchGrabReachable(pm, centre(3, 3), centre(20, 10)), false);
});

test('a stub pm whose findWorldPath yields no path is not reachable', () => {
    const pm = { worldGridBounds: { step: 8 }, worldPathfinder: {}, findWorldPath: (a, b, c, d, cb) => cb([]) };
    assert.equal(fetchGrabReachable(pm, { x: 0, y: 0 }, { x: 200, y: 200 }), false);
    const none = { worldGridBounds: { step: 8 }, worldPathfinder: {}, findWorldPath: (a, b, c, d, cb) => cb(null) };
    assert.equal(fetchGrabReachable(none, { x: 0, y: 0 }, { x: 200, y: 200 }), false);
});

test('no grid, or no pm: reachable (no behaviour change before the grid exists)', () => {
    assert.equal(fetchGrabReachable(null, { x: 0, y: 0 }, { x: 9, y: 9 }), true);
    assert.equal(fetchGrabReachable({}, { x: 0, y: 0 }, { x: 9, y: 9 }), true);
});

test('feet already at the grab cell is reachable even though a path from a cell to itself is empty', () => {
    const pm = { worldGridBounds: { step: 8 }, worldPathfinder: {}, findWorldPath: (a, b, c, d, cb) => cb([]) };
    assert.equal(fetchGrabReachable(pm, { x: 100, y: 100 }, { x: 102, y: 101 }), true);
});

const chair = (id, extra = {}) => ({ obj: { objectId: id, active: true, ...extra }, seat: { kind: 'swivel' }, d: 0 });
const beh = (extra = {}) => ({ npcId: 'tomasz', ...extra });

test('pickFetchChair: the nearest reachable chair, skipping an unreachable one in front of it', () => {
    const cands = [chair('neighbour'), chair('other')];
    const picked = pickFetchChair(cands, beh(), 1000, c => c.obj.objectId !== 'neighbour');
    assert.equal(picked.obj.objectId, 'other');
});

test('pickFetchChair: none reachable is null', () => {
    assert.equal(pickFetchChair([chair('a')], beh(), 1000, () => false), null);
});

test('pickFetchChair: chairs on the behaviour\'s bad list are skipped', () => {
    const b = beh({ _fetchBadChairs: new Set(['neighbour']) });
    const picked = pickFetchChair([chair('neighbour'), chair('other')], b, 1000, () => true);
    assert.equal(picked.obj.objectId, 'other');
});

test('pickFetchChair: the NPC\'s own last chair is preferred over a nearer one in range', () => {
    const b = beh({ _ownChairId: 'own' });
    const picked = pickFetchChair([chair('neighbour'), chair('own')], b, 1000, () => true);
    assert.equal(picked.obj.objectId, 'own');
});

test('pickFetchChair: the own chair is left when unreachable, bad, or claimed by another NPC', () => {
    const b = () => beh({ _ownChairId: 'own' });
    assert.equal(pickFetchChair([chair('neighbour'), chair('own')], b(), 1000, c => c.obj.objectId !== 'own').obj.objectId, 'neighbour');
    const bad = beh({ _ownChairId: 'own', _fetchBadChairs: new Set(['own']) });
    assert.equal(pickFetchChair([chair('neighbour'), chair('own')], bad, 1000, () => true).obj.objectId, 'neighbour');
    const claimed = [chair('neighbour'), chair('own', { fetchedBy: 'someone', fetchedAt: 1000 })];
    assert.equal(pickFetchChair(claimed, b(), 1000 + FETCH_CLAIM_MS - 1, () => true).obj.objectId, 'neighbour');
    assert.equal(pickFetchChair(claimed, b(), 1000 + FETCH_CLAIM_MS + 1, () => true).obj.objectId, 'own', 'a claim that has lapsed no longer counts');
});

// A fake needs NPC mid-fetch whose goToAndStay does nothing (the unreachable grab cell)
function fetcher() {
    const logs = [];
    const sprite = { x: 50, y: 60, scaleX: 1, scaleY: 1, displayOriginX: 0, displayOriginY: 0, body: null };
    const b = { npcId: 'tomasz', sprite, direction: 'down', isMoving: false, _goToStayDest: null, goToAndStay() { b._goToStayDest = { x: 1, y: 1 }; }, cancelMove() { b._goToStayDest = null; } };
    window.npcNeedsSystem = { world: { npcStatus: () => ({}) }, _log: (id, ev, extra) => logs.push({ ev, ...extra }) };
    window.eventDispatcher = { emit() {} };
    window.pathfindingManager = null;
    const ch = { objectId: 'chair_16', active: true, x: 300, y: 300, width: 20, height: 30, body: null };
    return { b, ch, logs, stop: { key: 'coffee:1' } };
}

test('backstop: a fetch that has not moved for FETCH_STALL_MS ends as no_path and marks the chair bad', t => {
    const { b, ch, logs, stop } = fetcher();
    let now = 100000;
    t.mock.method(Date, 'now', () => now);
    startFetch(b, ch, { x: 50, y: 60 }, null, stop.key);
    assert.equal(b._fetch.phase, 'to_chair');
    advanceFetch(b, {}, stop);
    now += FETCH_STALL_MS - 500;
    advanceFetch(b, {}, stop);
    assert.ok(b._fetch, 'still trying inside the window');
    now += 1000;
    advanceFetch(b, {}, stop);
    assert.equal(b._fetch, null, 'fetch ended');
    assert.ok(b._fetchBadChairs.has('chair_16'), 'the chair is on the bad list');
    assert.ok(logs.some(l => l.ev === 'fetch_end' && l.reason === 'no_path'), 'fetch_end logged with no_path');
    // and the next pick skips it
    assert.equal(pickFetchChair([{ obj: ch, seat: { kind: 'swivel' }, d: 0 }], b, now, () => true), null);
});

test('backstop: an NPC that keeps moving is not dropped', t => {
    const { b, ch, stop } = fetcher();
    let now = 100000;
    t.mock.method(Date, 'now', () => now);
    startFetch(b, ch, { x: 50, y: 60 }, null, stop.key);
    for (let i = 0; i < 8; i++) {
        now += 1000;
        b.sprite.x += 20;
        advanceFetch(b, {}, stop);
    }
    assert.ok(b._fetch, 'still fetching after 8 s of walking');
    assert.equal(b._fetchBadChairs?.size || 0, 0);
});
