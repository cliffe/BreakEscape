// systems/room-preload.js: the planner, the switch, the refusal memo, the cost caps and the pacer.
// Run with: node test/js/room-preload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    resolveEnabled, resolveForced, planPreview, roomCost, createPacer, createReachMemo,
    createRoomPreload, ROOM_CAP, COST_CAP
} from '../../public/break_escape/js/systems/room-preload.js';

// A chain hub - r1 - r2 ... with optional spurs
function chain(n, extra = {}) {
    const rooms = { hub: { connections: { north: 'r1' } } };
    for (let i = 1; i <= n; i++) {
        rooms[`r${i}`] = { connections: { south: i === 1 ? 'hub' : `r${i - 1}`, ...(i < n ? { north: `r${i + 1}` } : {}) } };
    }
    return { rooms: { ...rooms, ...extra } };
}

test('switch order: nopreload, then preload, then scenario flag, then off', () => {
    assert.equal(resolveEnabled('', {}), false);
    assert.equal(resolveEnabled('', { roomPreload: true }), true);
    assert.equal(resolveEnabled('?preload=1', {}), true);
    assert.equal(resolveEnabled('?nopreload=1', { roomPreload: true }), false);
    assert.equal(resolveEnabled('?nopreload=1&preload=1', { roomPreload: true }), false);
    assert.equal(resolveEnabled('?preload=0', { roomPreload: false }), false);
    assert.equal(resolveForced('?preload=1'), true);
    assert.equal(resolveForced('?preload=1&nopreload=1'), false);
    assert.equal(resolveForced(''), false, 'the scenario flag alone does not send preload=1');
});

test('planner: nearest first, ties by room id, locked and secondStep rooms are not crossed', () => {
    const sc = { rooms: {
        hub: { connections: { north: ['b', 'a'], east: 'c' } },
        a: { connections: { north: 'far', south: 'hub' } },
        b: { connections: { south: 'hub' } },
        c: { locked: true, connections: { east: 'behind' } },
        behind: { connections: {} },
        far: { connections: {} },
        step: { secondStep: { type: 'pin' }, connections: {} }
    } };
    sc.rooms.hub.connections.west = 'step';
    assert.deepEqual(planPreview(['hub'], sc, {}), ['a', 'b', 'far']);
});

test('planner: a loaded room is walked through but not returned; several awake sources work', () => {
    const sc = chain(4);
    assert.deepEqual(planPreview(['hub'], sc, { r1: {} }), ['r2', 'r3', 'r4']);
    assert.deepEqual(planPreview(['r4', 'hub'], sc, { hub: {}, r4: {} }), ['r1', 'r3', 'r2']);
});

test('planner: the 20-room cap is applied before any fetch and the cut is the same every run', () => {
    const sc = chain(30);
    const runs = [1, 2, 3].map(() => planPreview(['hub'], sc, {}));
    assert.equal(runs[0].length, ROOM_CAP);
    assert.deepEqual(runs[0], Array.from({ length: 20 }, (_, i) => `r${i + 1}`));
    assert.deepEqual(runs[1], runs[0]);
    assert.deepEqual(runs[2], runs[0]);
});

test('roomCost counts 4 + objects + 2 per NPC', () => {
    assert.equal(roomCost({ objects: [1, 2, 3], npcs: [1, 2] }), 4 + 3 + 4);
    assert.equal(roomCost({}), 4);
});

function harness({ enabled = true, costs, n = 8, scenario } = {}) {
    const win = { location: { search: enabled ? '?preload=1' : '' }, gameScenario: scenario || chain(n), rooms: { hub: {} } };
    const rp = createRoomPreload({ win });
    const requested = [];
    const load = async (id) => { requested.push(id); win.rooms[id] = { id }; rp.notePayload(id, costs(id)); };
    return { win, rp, requested, load };
}

test('default off: previewFrom makes no request and plans nothing', async () => {
    const h = harness({ enabled: false, costs: () => ({}) });
    const out = await h.rp.previewFrom(['hub'], { load: h.load });
    assert.deepEqual(h.requested, []);
    assert.deepEqual(out.planned, []);
    assert.equal(h.rp.enabled(), false);
});

test('soft cost cap: stops once the total reaches 160, keeps the room that crosses it, same cut each run', async () => {
    // each room costs 4 + 36 + 2*10 = 60: after r1 60, r2 120, r3 180 (kept, crosses 160)
    const costs = () => ({ objects: new Array(36), npcs: new Array(10) });
    const cuts = [];
    for (let i = 0; i < 3; i++) {
        const h = harness({ costs });
        const out = await h.rp.previewFrom(['hub'], { load: h.load });
        cuts.push(h.requested.join(','));
        assert.equal(out.cost, 180);
    }
    assert.deepEqual(cuts, ['r1,r2,r3', 'r1,r2,r3', 'r1,r2,r3']);
    assert.equal(COST_CAP, 160);
});

test('a refused or skipped room costs nothing and the plan continues', async () => {
    const h = harness({ costs: () => ({}) });
    const load = async (id) => { h.requested.push(id); if (id !== 'r2') { h.win.rooms[id] = {}; h.rp.notePayload(id, {}); } };
    const out = await h.rp.previewFrom(['hub'], { load });
    assert.equal(h.requested.length, 8);
    assert.equal(out.loaded.length, 7);
});

test('previewFrom batches path-grid rebuilds and flushes even when a load throws', async () => {
    const h = harness({ costs: () => ({}) });
    const log = [];
    const pathfinding = { deferRebuilds: () => log.push('defer'), flushRebuilds: () => log.push('flush') };
    await assert.rejects(h.rp.previewFrom(['hub'], { pathfinding, load: async () => { throw new Error('x'); } }));
    assert.deepEqual(log, ['defer', 'flush']);
    await h.rp.previewFrom(['hub'], { pathfinding, load: h.load });
    assert.deepEqual(log, ['defer', 'flush', 'defer', 'flush'], 'single-flight released after a failure');
});

test('previewFrom is single-flight: a second call joins the first', async () => {
    const h = harness({ costs: () => ({}), n: 3 });
    const a = h.rp.previewFrom(['hub'], { load: h.load });
    const b = h.rp.previewFrom(['hub'], { load: h.load });
    assert.equal(a, b);
    await a;
    assert.deepEqual(h.requested, ['r1', 'r2', 'r3']);
});

test('reach memo: a refusal holds until the reach generation moves, and a stale one is not recorded', () => {
    const m = createReachMemo();
    const at = m.generation();
    assert.equal(m.note('porch', at), true);
    assert.equal(m.note('porch', at), false, 'first time only');
    assert.equal(m.has('porch'), true);
    m.bump();
    assert.equal(m.has('porch'), false, 'asked about again at once');
    const before = m.generation();
    m.bump();
    assert.equal(m.note('porch', before), false, 'an answer from before the bump is stale');
    assert.equal(m.has('porch'), false);
});

test('flags live in sets until the room is built, then are copied onto rooms[id]', () => {
    const rp = createRoomPreload({ win: { location: { search: '?preload=1' } } });
    rp.beginPreview('kitchen', { promoted: false });
    assert.equal(rp.isDormant('kitchen'), true);
    const room = {};
    rp.copyFlags('kitchen', room);
    assert.equal(room.dormant, true);
    assert.equal(room.unpromoted, true);
    rp.beginPreview('lab', { promoted: true });
    const lab = {};
    rp.copyFlags('lab', lab);
    assert.equal(lab.dormant, true);
    assert.equal(lab.unpromoted, undefined);
});

test('pacer: one build per idle callback, never while a player load is in flight, one at a time', async () => {
    const queue = [];
    let busy = true;
    let t = 0;
    const pacer = createPacer({ schedule: (fn) => queue.push(fn), now: () => t });
    const order = [];
    const a = pacer.acquire(() => busy).then((rel) => { order.push('a'); return rel; });
    const b = pacer.acquire(() => busy).then((rel) => { order.push('b'); return rel; });
    assert.equal(queue.length, 1, 'one idle callback armed');
    queue.shift()();
    await Promise.resolve();
    assert.deepEqual(order, [], 'a player load is in flight: nothing built');
    assert.equal(queue.length, 1, 're-armed');
    busy = false;
    queue.shift()();
    const relA = await a;
    assert.deepEqual(order, ['a']);
    assert.equal(queue.length, 0, 'b waits for a to release, not for another frame');
    t = 40;
    relA();
    assert.equal(queue.length, 1);
    queue.shift()();
    const relB = await b;
    t = 50;
    relB();
    assert.deepEqual(order, ['a', 'b']);
    assert.deepEqual(pacer.stats.buildMs, [40, 10]);
    assert.equal(pacer.stats.longestMs, 40);
    assert.equal(pacer.stats.deferredForPlayer, 1);
});
