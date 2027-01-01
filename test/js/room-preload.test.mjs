// systems/room-preload.js: the planner, the switch, the refusal memo, the cost caps and the pacer.
// Run with: node test/js/room-preload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
    resolveEnabled, resolveForced, resolvePlans, planPreview, roomCost, createPacer, createReachMemo,
    createRoomPreload, openRoomsFrom, ROOM_CAP, COST_CAP
} from '../../public/break_escape/js/systems/room-preload.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fixture = (name) => JSON.parse(readFileSync(join(root, `scenarios/${name}/scenario.json.erb`), 'utf8'));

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

test('outdoorLoadAhead enables but does not plan', () => {
    assert.equal(resolveEnabled('', { outdoorLoadAhead: true }), true);
    assert.equal(resolvePlans('', { outdoorLoadAhead: true }), false);
    assert.equal(resolveEnabled('', { outdoorLoadAhead: 'true' }), false);
    assert.equal(resolvePlans('', { roomPreload: true, outdoorLoadAhead: true }), true);
    assert.equal(resolvePlans('?preload=1', { outdoorLoadAhead: true }), true);
    const api = createRoomPreload({ win: { location: { search: '' }, gameScenario: { outdoorLoadAhead: true } } });
    assert.deepEqual([api.enabled(), api.plans(), api.forced()], [true, false, false]);
});

test('nopreload beats outdoorLoadAhead', () => {
    assert.equal(resolveEnabled('?nopreload=1', { outdoorLoadAhead: true }), false);
    assert.equal(resolvePlans('?nopreload=1', { roomPreload: true }), false);
});

test('previewFrom is a no-op without plans', async () => {
    const api = createRoomPreload({ win: { location: { search: '' }, gameScenario: {}, rooms: {} } });
    api.init({ search: '', scenario: { outdoorLoadAhead: true } });
    const asked = [];
    const out = await api.previewFrom(['hub'], { scenario: chain(2), load: (id) => asked.push(id) });
    assert.deepEqual(out, { planned: [], loaded: [], cost: 0 });
    assert.deepEqual(asked, []);
});

test('m7: the URL switch counts only where the server honours it (non-production)', () => {
    assert.equal(resolveEnabled('?preload=1', {}, false), false);
    assert.equal(resolveForced('?preload=1', false), false);
    assert.equal(resolveEnabled('?preload=1', { roomPreload: true }, false), true, 'the scenario flag still counts');
    assert.equal(resolveEnabled('?nopreload=1', { roomPreload: true }, false), false);
    const prod = createRoomPreload({ win: { location: { search: '?preload=1' }, gameScenario: {}, breakEscapeConfig: { testBridge: false } } });
    assert.equal(prod.enabled(), false);
    assert.equal(prod.forced(), false);
    const dev = createRoomPreload({ win: { location: { search: '?preload=1' }, gameScenario: {}, breakEscapeConfig: { testBridge: true } } });
    assert.equal(dev.enabled(), true);
    assert.equal(dev.forced(), true);
    const none = createRoomPreload({ win: { location: { search: '?preload=1' }, gameScenario: {} } });
    assert.equal(none.enabled(), false, 'no config: not allowed');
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
    const win = { location: { search: enabled ? '?preload=1' : '' }, breakEscapeConfig: { testBridge: true }, gameScenario: scenario || chain(n), rooms: { hub: {} } };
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

test('previewFrom batches path-grid rebuilds; a throw in one room is logged and the rest still build (m2)', async () => {
    const h = harness({ costs: () => ({}), n: 3 });
    const log = [];
    const pathfinding = { deferRebuilds: () => log.push('defer'), flushRebuilds: () => log.push('flush') };
    const load = async (id) => { if (id === 'r2') throw new Error('x'); await h.load(id); };
    const err = console.error; console.error = () => {};
    let out;
    try { out = await h.rp.previewFrom(['hub'], { pathfinding, load }); } finally { console.error = err; }
    assert.deepEqual(log, ['defer', 'flush']);
    assert.deepEqual(out.loaded, ['r1', 'r3'], 'the first and third still built');
    await h.rp.previewFrom(['hub'], { pathfinding, load: h.load });
    assert.deepEqual(log, ['defer', 'flush', 'defer', 'flush'], 'single-flight released after a failure');
});

test('previewFrom is single-flight: a second call with the same start rooms joins the first', async () => {
    const h = harness({ costs: () => ({}), n: 3 });
    const a = h.rp.previewFrom(['hub'], { load: h.load });
    const b = h.rp.previewFrom(['hub'], { load: h.load });
    assert.equal(a, b);
    await a;
    assert.deepEqual(h.requested, ['r1', 'r2', 'r3']);
});

test('m5: a second call during a run with a new start room is merged and run again from there', async () => {
    const sc = { rooms: {
        hub: { connections: { north: 'a' } }, a: { connections: {} },
        far: { connections: { north: 'b' } }, b: { connections: {} }
    } };
    const win = { location: { search: '?preload=1' }, breakEscapeConfig: { testBridge: true }, gameScenario: sc, rooms: { hub: {}, far: {} } };
    const rp = createRoomPreload({ win });
    const requested = [];
    let second;
    const load = async (id) => {
        requested.push(id);
        win.rooms[id] = {};
        if (id === 'a') second = rp.previewFrom(['far'], { load });   // a wake during the run
        await null;
    };
    const first = rp.previewFrom(['hub'], { load });
    const out = await first;
    assert.equal(second, first, 'the second call gets the run, which now covers it');
    assert.deepEqual(requested, ['a', 'b']);
    assert.deepEqual(out.loaded, ['a', 'b']);
});

test('M3: a refused room is a wall; the rooms only reachable through it are never requested', async () => {
    const sc = { rooms: {
        hub: { connections: { north: 'porch', east: 'side' } },
        porch: { connections: { south: 'hub', north: 'quay' } },
        quay: { connections: { south: 'porch', north: 'deep' } },
        deep: { connections: { south: 'quay' } },
        side: { connections: { west: 'hub', east: 'extra' } },
        extra: { connections: {} }
    } };
    const h = harness({ costs: () => ({}), scenario: sc });
    const load = async (id) => {
        h.requested.push(id);
        if (id === 'porch') { h.rp.noteRefusal(id, h.rp.reachGeneration()); return; }
        h.win.rooms[id] = {};
        h.rp.notePayload(id, {});
    };
    const out = await h.rp.previewFrom(['hub'], { load });
    assert.deepEqual(h.requested, ['porch', 'side', 'extra'], 'quay and deep are never asked for');
    assert.deepEqual(out.loaded, ['side', 'extra']);
});

test('M3: a refused room does not take a place in the cap', async () => {
    const rooms = { hub: { connections: { north: 'gate', east: 'a1' } }, gate: { connections: { north: 'g2' } }, g2: { connections: {} } };
    for (let i = 1; i <= 5; i++) rooms[`a${i}`] = { connections: i < 5 ? { east: `a${i + 1}` } : {} };
    const h = harness({ costs: () => ({}), scenario: { rooms } });
    const load = async (id) => {
        h.requested.push(id);
        if (id === 'gate') { h.rp.noteRefusal(id, h.rp.reachGeneration()); return; }
        h.win.rooms[id] = {}; h.rp.notePayload(id, {});
    };
    const out = await h.rp.previewFrom(['hub'], { load, cap: 3 });
    assert.deepEqual(out.loaded, ['a1', 'a2', 'a3'], 'three real rooms despite the refusal');
});

test('m8: connections are followed both ways, and rooms the server reports open are open', () => {
    const sc = { rooms: {
        hub: { connections: { north: 'a' } },
        a: { connections: {} },                      // declares nothing back
        far: { connections: { south: 'a' } },        // declared only from the far side
        vault: { locked: true, connections: { east: 'hub' } },
        past: { connections: { south: 'vault' } }
    } };
    assert.deepEqual(planPreview(['hub'], sc, {}), ['a', 'far']);
    assert.deepEqual(planPreview(['hub'], sc, {}, { open: new Set(['vault']) }), ['a', 'vault', 'far', 'past']);
    const win = { gameState: { unlockedRooms: ['vault'] }, rooms: {} };
    assert.deepEqual([...openRoomsFrom(win)], ['vault']);
    const door = { rooms: { hub: { doorSprites: [{ doorProperties: { connectedRoom: 'vault', locked: false } }, { doorProperties: { connectedRoom: 'other', locked: true } }] } } };
    assert.deepEqual([...openRoomsFrom(door)], ['vault'], 'an unlocked door counts, a locked one does not');
});

test('m8: previewFrom treats a room unlocked this session as open', async () => {
    const sc = { rooms: { hub: { connections: { north: 'vault' } }, vault: { locked: true, connections: { north: 'past' } }, past: { connections: {} } } };
    const h = harness({ costs: () => ({}), scenario: sc });
    h.win.gameState = { unlockedRooms: ['vault'] };
    await h.rp.previewFrom(['hub'], { load: h.load });
    assert.deepEqual(h.requested, ['vault', 'past']);
});

test('m6: reset forgets the last game, bumps the epoch and reads the switch again', async () => {
    const h = harness({ costs: () => ({}), n: 2 });
    h.rp.noteRefusal('x', h.rp.reachGeneration());
    h.rp.beginPreview('x');
    assert.equal(h.rp.isRefused('x'), true);
    h.win.location.search = '';
    h.rp.reset();
    assert.equal(h.rp.isRefused('x'), false);
    assert.equal(h.rp.isDormant('x'), false);
    assert.equal(h.rp.enabled(), false, 'switch read again');
    h.win.location.search = '?preload=1';
    h.rp.reset();
    assert.equal(h.rp.enabled(), true);
});

test('m6: previewFrom reads window.rooms live (a replaced rooms object is seen)', async () => {
    const h = harness({ costs: () => ({}), n: 2 });
    const load = async (id) => { h.requested.push(id); if (id === 'r1') h.win.rooms = { hub: {}, r1: {} }; else h.win.rooms[id] = {}; };
    const out = await h.rp.previewFrom(['hub'], { load });
    assert.deepEqual(out.loaded, ['r1', 'r2']);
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

test('m3: promote moves a waiting room to the head and grants on a microtask, without the idle wait or the busy check', async () => {
    const queue = [];
    const pacer = createPacer({ schedule: (fn) => queue.push(fn) });
    const order = [];
    const busy = () => true;
    const a = pacer.acquire(busy, 'a').then((rel) => { order.push('a'); return rel; });
    const b = pacer.acquire(busy, 'b').then((rel) => { order.push('b'); return rel; });
    assert.equal(pacer.promote('b'), true);
    assert.equal(pacer.promote('nope'), false);
    const relB = await b;
    assert.deepEqual(order, ['b'], 'b went first although a player load is in flight and no idle callback ran');
    assert.equal(queue.length <= 1, true);
    relB();
    await Promise.resolve();
    assert.deepEqual(order, ['b'], 'a still waits for an idle callback and the busy check');
    void a;
});

test('m3: a room promoted before it asks for the slot goes straight to the head', async () => {
    const h = harness({ costs: () => ({}) });
    const rp = createRoomPreload({ win: h.win, pacerOptions: { schedule: () => {} } });   // no idle callback ever runs
    rp.promoteBuild('kitchen');
    const rel = await rp.acquireBuildSlot(() => true, 'kitchen');
    assert.equal(typeof rel, 'function');
    assert.equal(rp.isUrgent('kitchen'), true);
    rel();
});

test('pacer: a released slot is not released twice (a stale release cannot free another build)', async () => {
    const queue = [];
    const pacer = createPacer({ schedule: (fn) => queue.push(fn) });
    const p1 = pacer.acquire(() => false, 'a');
    queue.shift()();
    const rel1 = await p1;
    rel1();
    const p2 = pacer.acquire(() => false, 'b');
    queue.shift()();
    await p2;
    rel1();
    assert.equal(pacer.held, true, 'b still holds the slot');
});

test('cost caps on real fixtures: test_access_work and test_eh_lodge_art truncate, test_access_social loads whole', async () => {
    const out = {};
    for (const [name, expectTruncated] of [['test_access_work', 'crosses on the last room'], ['test_eh_lodge_art', 'truncated'], ['test_access_social', false]]) {
        const sc = fixture(name);
        const runs = [];
        for (let i = 0; i < 2; i++) {
            const win = { location: { search: '?preload=1' }, breakEscapeConfig: { testBridge: true }, gameScenario: sc, rooms: { [sc.startRoom]: {} } };
            const rp = createRoomPreload({ win });
            const requested = [];
            const load = async (id) => { requested.push(id); win.rooms[id] = {}; rp.notePayload(id, sc.rooms[id]); };
            const res = await rp.previewFrom([sc.startRoom], { load });
            runs.push({ requested, cost: res.cost });
        }
        assert.deepEqual(runs[0], runs[1], `${name}: the same cut every run`);
        const all = planPreview([sc.startRoom], sc, { [sc.startRoom]: {} }, { cap: 1000 });
        out[name] = { requested: runs[0].requested.length, reachable: all.length, cost: runs[0].cost };
        if (expectTruncated) {
            if (expectTruncated === 'truncated') assert.ok(runs[0].requested.length < all.length, `${name}: stopped early`);
            else assert.equal(runs[0].requested.length, all.length, `${name}: the cap is crossed by the last reachable room`);
            assert.ok(runs[0].cost >= COST_CAP, `${name}: stopped at or past the cap`);
            const beforeLast = runs[0].requested.slice(0, -1).reduce((n, id) => n + roomCost(sc.rooms[id]), 0);
            assert.ok(beforeLast < COST_CAP, `${name}: the room that crosses the cap is kept, the next is not asked for`);
        } else {
            assert.ok(runs[0].cost < COST_CAP, `${name}: under the cap`);
            assert.equal(runs[0].requested.length, Math.min(all.length, ROOM_CAP), `${name}: loads whole`);
        }
    }
    void out;
});

test('S5: routeBudgetOpen closes at ROOM_CAP held rooms and at COST_CAP summed payload cost', () => {
    const rp = createRoomPreload({ win: { location: { search: '?preload=1' } } });
    assert.equal(rp.routeBudgetOpen(), true);
    for (let i = 0; i < ROOM_CAP - 1; i++) rp.beginPreview(`r${i}`);
    assert.equal(rp.routeBudgetOpen(), true);
    rp.beginPreview('last');
    assert.equal(rp.routeBudgetOpen(), false, 'ROOM_CAP rooms held');
    const rp2 = createRoomPreload({ win: { location: { search: '?preload=1' } } });
    rp2.notePayload('big', { objects: new Array(COST_CAP * 2).fill({}) });
    assert.ok(rp2.costOf('big') >= COST_CAP);
    assert.equal(rp2.routeBudgetOpen(), false, 'COST_CAP reached');
});

test('outdoor doorways: the lifetime cost does not close the doorway budget, only rooms still held do', () => {
    const rp = createRoomPreload({ win: { location: { search: '?preload=1' } } });
    for (let i = 0; i < ROOM_CAP; i++) {
        rp.beginPreview(`r${i}`);
        rp.notePayload(`r${i}`, { objects: new Array(10).fill({}) });
    }
    assert.equal(rp.doorwayBudgetOpen(), false, 'ROOM_CAP rooms held');
    for (let i = 0; i < ROOM_CAP; i++) { rp.clearDormant(`r${i}`); rp.endPreview(`r${i}`); }
    rp.notePayload('big', { objects: new Array(200).fill({}) });
    assert.equal(rp.routeBudgetOpen(), false, 'the route budget still counts every payload');
    assert.equal(rp.doorwayBudgetOpen(), true);
});
