// eh03_dead_reckoning office life, slice 1: the routine of the six on the real needs engine (systems/npc-needs.js)
// over the rendered mission, 40 minutes, several needs seeds. Each person is held until their room is first
// entered: the player is taken to be one door further from the start room every ENTRY_EVERY_S. Run once with
// every door open and once with the engine room and the cabins shut.
// Not a pathfinder and not the real maps: each room is a box sized from what is placed in it, its doors sit in
// the middle of the edge named by `connections`, and going through a door costs nothing beyond the walk to it.
// The numbers are for rates and spacing; routes and real doorways need the live look.
// Prints ids and numbers only. Never print mission values.
// Run with: node test/js/eh03-routine-sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { NPCNeedsSystem, NEEDS_TICK_MS, requiredGlobalsHold } from '../../public/break_escape/js/systems/npc-needs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

// Only the error class and the missing name ever leave ruby: a backtrace or source line would show mission text.
const RENDER = 'begin; srand(1); puts BreakEscape::ScenarioBinding.render(STDIN.read); rescue Exception => e; '
    + 'warn "eh03-render #{e.class} #{e.name if e.is_a?(NameError)}"; exit 1; end';

function render() {
    const r = spawnSync('/usr/bin/ruby', [`-r${join(root, 'lib/break_escape/scenario_binding')}`, '-e', RENDER],
        { input: readFileSync(join(root, 'scenarios/eh03_dead_reckoning/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`eh03 does not render: ${r.stderr.match(/^eh03-render .*$/m)?.[0] || `ruby status ${r.status}`}`);
    try { return JSON.parse(r.stdout); } catch { throw new Error('the eh03 render is not JSON'); }
}
const sc = render();

const SEEDS = ['scenario', 'eh03_dead_reckoning', '7', '11', '23'];
const MINUTES = 40;
const ENTRY_EVERY_S = 30;
const WALKERS = ['dev', 'joan', 'conor', 'luis', 'beatrix', 'kit'];
const SHUT = (r) => r === 'engine_control' || r.startsWith('cabin_');
const SHARED = ['tea_urn', 'galley_counter'];
const FIRST_TRIP_MAX_S = 120;
const AT_HOME_MIN_PCT = 50;
const MEDIAN_STAY_MIN_S = 40;
const MAX_AT_A_SHARED_SPOT = 2;
const FROZEN_S = 150;          // away from the post and not moving for longer than any use and a wait
const LAST_TRIP_BY_S = 900;    // every started person still sets off within the last quarter of an hour
const MAX_WALKS_A_MINUTE = 6;  // walk orders to one person in any 60 s

const TILE = 32;
const PATH_FACTOR = 1.2;
const SPACING = 200;          // tiles between room boxes, so no two ever touch
const AT_TILES = 1.5;         // this near the use spot, and standing, counts as at the object
const DOORWAY_TILES = 0.75;
const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };

// ---- layout ----
const roomIds = Object.keys(sc.rooms);
const origin = {}, size = {};
roomIds.forEach((r, i) => {
    const placed = [...(sc.rooms[r].objects || []).map((o) => o.position),
        ...(sc.rooms[r].npcs || []).flatMap((n) => [n.position, n.needsHome?.room === r ? n.needsHome : null])].filter((p) => p && p.x !== undefined);
    size[r] = [Math.max(11, Math.ceil(Math.max(0, ...placed.map((p) => p.x))) + 1), Math.max(10, Math.ceil(Math.max(0, ...placed.map((p) => p.y))) + 1)];
    origin[r] = [i * SPACING, 0];
});
const world_ = (r, x, y) => ({ x: (origin[r][0] + x) * TILE, y: (origin[r][1] + y) * TILE });
const roomAt = (x) => roomIds[Math.floor(x / (SPACING * TILE))] ?? null;

const allDoors = {};   // allDoors[a][b] = the point in a that leads to b
const edge = (r, dir, frac) => {
    const [w, h] = size[r];
    const [x, y] = { north: [w * frac, 1], south: [w * frac, h - 0.5], west: [0.5, h * frac], east: [w - 0.5, h * frac] }[dir];
    return world_(r, x, y);
};
for (const a of roomIds) for (const [dir, to] of Object.entries(sc.rooms[a].connections || {})) {
    const list = [to].flat();
    list.forEach((b, i) => { if (sc.rooms[b] && OPPOSITE[dir]) (allDoors[a] ||= {})[b] = edge(a, dir, (i + 1) / (list.length + 1)); });
}
for (const a of Object.keys(allDoors)) for (const b of Object.keys(allDoors[a])) {
    if (allDoors[b]?.[a]) continue;
    const dir = Object.entries(sc.rooms[a].connections).find(([, to]) => [to].flat().includes(b))[0];
    (allDoors[b] ||= {})[a] = edge(b, OPPOSITE[dir], 0.5);
}

/** Doors with every way into or out of a shut room removed. */
const doorsWithout = (shut) => Object.fromEntries(Object.entries(allDoors).filter(([a]) => !shut(a))
    .map(([a, d]) => [a, Object.fromEntries(Object.entries(d).filter(([b]) => !shut(b)))]));

/** When the player first enters each room that can be reached, in seconds from the start. */
function entryTimes(doors) {
    const at = { [sc.startRoom]: 0 }, q = [sc.startRoom];
    while (q.length) {
        const r = q.shift();
        for (const n of Object.keys(doors[r] || {})) if (!(n in at)) { at[n] = at[r] + ENTRY_EVERY_S; q.push(n); }
    }
    return at;
}

/** Waypoints from one point to another; a `jump` point is the far side of a door. Null if unconnected. */
function route(doors, from, to) {
    const a = roomAt(from.x), b = roomAt(to.x);
    if (!a || !b) return null;
    if (a === b) return [to];
    const prev = { [a]: null }, q = [a];
    while (q.length) {
        const r = q.shift();
        for (const n of Object.keys(doors[r] || {})) if (!(n in prev)) { prev[n] = r; q.push(n); }
    }
    if (!(b in prev)) return null;
    const rooms = [];
    for (let r = b; r; r = prev[r]) rooms.unshift(r);
    const pts = [];
    for (let i = 0; i + 1 < rooms.length; i++) pts.push(doors[rooms[i]][rooms[i + 1]], { ...doors[rooms[i + 1]][rooms[i]], jump: true });
    pts.push(to);
    return pts;
}
const lengthOf = (from, pts) => {
    let d = 0, p = from;
    for (const q of pts) { if (!q.jump) d += Math.hypot(q.x - p.x, q.y - p.y); p = q; }
    return d * PATH_FACTOR;
};

// ---- world ----
function makeWorld(doors) {
    const npcRecs = {}, homeRoom = {}, pos = {}, objs = [];
    for (const r of roomIds) {
        for (const n of sc.rooms[r].npcs || []) {
            if (!n.needs) continue;
            npcRecs[n.id] = n;
            const h = n.needsHome || { room: r, x: n.position.x, y: n.position.y + 1 };
            homeRoom[n.id] = h.room;
            pos[n.id] = world_(h.room, h.x, h.y);
        }
        for (const o of sc.rooms[r].objects || []) {
            if (!o.id || !o.position || !o.affordance) continue;
            objs.push({
                id: o.id, roomId: r, ...world_(r, o.position.x, o.position.y), affordance: o.affordance,
                needsTag: typeof o.needsTag === 'string' ? o.needsTag : null,
                owner: typeof o.owner === 'string' || Array.isArray(o.owner) ? o.owner : null,
                private: o.private === true, pickable: false,
                ...(o.offWhen !== undefined ? { offWhen: o.offWhen } : {})
            });
        }
    }
    // The evening has started and everybody is still held: simulate() lets each one go on entry.
    const globals = { ...(sc.globalVariables || {}), s_evening_started: true, s_joan_routine_on: true };
    const walks = {}, emits = [], orders = [];
    let sys = null;
    const cellOf = (o) => {
        const uf = o.affordance?.useFrom;
        return uf ? { x: o.x + (uf.dx || 0) * TILE, y: o.y + (uf.dy || 0) * TILE } : { x: o.x, y: o.y + TILE };
    };
    const world = {
        elapsedMs: () => sys?.clockMs || 0,
        isVmActive: () => false,
        npcIds: () => Object.keys(npcRecs),
        roomIds: () => roomIds,
        getNpc: (id) => npcRecs[id] || null,
        npcPos: (id) => (pos[id] ? { ...pos[id], roomId: roomAt(pos[id].x) } : null),
        npcStatus: () => ({}),
        inChatWith: () => false,
        listObjects: () => objs,
        getObject: (id) => objs.find((o) => o.id === id) || null,
        approachCell: cellOf,
        tileToWorld: (r, x, y) => world_(r, x, y),
        speedFor: (id) => (Number(npcRecs[id]?.needsSpeed) > 0 ? Number(npcRecs[id].needsSpeed) : 80),
        reachable: (id, o) => !!route(doors, pos[id], cellOf(o)),
        routeLength: (from, to, o2) => {
            const pts = route(doors, from, to);
            const length = pts ? lengthOf(from, pts) : null;
            return o2?.detail ? { length, known: true } : length;
        },
        moveTo(id, x, y, speed, mo) {
            orders.push({ id, t: sys?.clockMs || 0 });
            walks[id] = { pts: route(doors, pos[id], { x, y }) || [{ x, y }], moveId: mo?.moveId, speed: (speed || 80) / PATH_FACTOR };
            return { nudged: null };
        },
        playerBlocks: () => false,
        cancelMove: (id) => { delete walks[id]; },
        faceTo() {},
        restoreFacing() {},
        pickUp: () => false,
        consumeHeld() {}, dropHeld() {},
        emit: (name, data) => emits.push({ name, data }),
        setGlobal: (name, v) => { globals[name] = v; },
        getGlobal: (name) => globals[name],
        globalValue: (name) => globals[name],
        globalHolds: (cond) => requiredGlobalsHold(cond, globals),
        playerHears: () => false,
        npcThoughtsOn: () => true
    };
    function advance(ms) {
        for (const [id, w] of Object.entries(walks)) {
            let left = w.speed * ms / 1000;
            const p = pos[id];
            while (w.pts.length) {
                const q = w.pts[0];
                const d = q.jump ? 0 : Math.hypot(q.x - p.x, q.y - p.y);
                if (d > left) { p.x += (q.x - p.x) * left / d; p.y += (q.y - p.y) * left / d; break; }
                p.x = q.x; p.y = q.y; w.pts.shift(); left -= d;
            }
            if (!w.pts.length) {
                delete walks[id];
                sys.onArrived(id, 'needs', { x: p.x, y: p.y, moveId: w.moveId });
            }
        }
    }
    return {
        world, emits, orders, objs, pos, walks, cellOf, homeRoom, globals,
        start(seed) {
            globalThis.window ??= {};
            globalThis.window.gameScenario = sc;
            sys = new NPCNeedsSystem(world, { seed, manualClock: true });
            sys.registerAll();
            return sys;
        },
        run(ms, onTick) {
            for (let i = 0; i < Math.floor(ms / NEEDS_TICK_MS); i++) { advance(NEEDS_TICK_MS); sys.tick(); onTick(sys); }
        }
    };
}

function simulate(seed, shut) {
    const doors = doorsWithout(shut);
    const entered = entryTimes(doors);
    const lw = makeWorld(doors);
    const sys = lw.start(seed);
    const ids = lw.world.npcIds().filter((id) => sys.has(id));
    const startAt = Object.fromEntries(ids.map((id) => [id, shut(lw.homeRoom[id]) ? null : (entered[lw.homeRoom[id]] ?? null)]));
    const per = Object.fromEntries(ids.map((id) => [id, { samples: 0, atPost: 0, events: [], uses: 0, rooms: new Set(), still: 0, longestStill: 0, moved: false, last: null }]));
    const doorPoints = Object.values(allDoors).flatMap((d) => Object.values(d));
    const target = {};            // id -> { spot, arrived }
    const doorway = new Set(), strayed = new Set(), crowd = {};
    let lastLog = 0;
    const begun = new Set();
    const onTick = (s) => {
        const nowS = s.clockMs / 1000;
        // On entry: the hold lifts and the person's own `set` and `resume` rows fire, as the event mappings do in game.
        for (const id of ids) {
            if (startAt[id] === null || nowS < startAt[id] || begun.has(id)) continue;
            begun.add(id);
            lw.globals[`needs_hold_${id}`] = false;
            const rows = lw.world.getNpc(id).eventMappings || [];
            s.control(id, rows.find((m) => m.needs?.set).needs);
            s.control(id, rows.find((m) => m.needs === 'resume').needs);
        }
        const log = s.getLog();
        for (; lastLog < log.length; lastLog++) {
            const e = log[lastLog];
            if (e.ev !== 'job_start' || !per[e.npc]) continue;
            per[e.npc].uses++;
            const o = lw.world.getObject(e.target);
            target[e.npc] = SHARED.includes(e.target) ? { spot: e.target, arrived: false } : null;
            if (o) {
                const own = sc.rooms[o.roomId].needsPrivateTo;
                const avoided = (lw.world.getNpc(e.npc).needsAvoidRooms || []).includes(o.roomId);
                const someoneElses = o.private && ![o.owner].flat().includes(e.npc);
                if (avoided || (own && !own.includes(e.npc)) || someoneElses) strayed.add(`${e.npc} uses ${o.id}`);
            }
        }
        const at = {};
        for (const id of ids) {
            const p = per[id], st = s.getState(id), here = lw.pos[id], walking = !!lw.walks[id];
            const room = roomAt(here.x);
            const same = p.last && p.last.x === here.x && p.last.y === here.y;
            if (p.last && !same) p.moved = true;
            p.last = { ...here };
            p.rooms.add(room);
            if (startAt[id] === null || nowS < startAt[id]) continue;
            p.samples++;
            const home = st?.atPost && st.mode === 'idle';
            if (home) p.atPost++;
            p.still = same && !home ? p.still + 1 : 0;
            p.longestStill = Math.max(p.longestStill, p.still);
            if (!walking && doorPoints.some((d) => Math.hypot(d.x - here.x, d.y - here.y) < DOORWAY_TILES * TILE)) doorway.add(`${id} stands in a doorway of ${room}`);
            const t = target[id];
            if (t) {
                const c = lw.cellOf(lw.world.getObject(t.spot));
                const near = Math.hypot(c.x - here.x, c.y - here.y) <= AT_TILES * TILE;
                if (!walking && near) { t.arrived = true; (at[t.spot] ||= []).push(id); }
                else if (t.arrived) target[id] = null;   // has left it
            }
        }
        for (const [spot, who] of Object.entries(at)) crowd[spot] = Math.max(crowd[spot] || 0, who.length);
        for (const e of lw.emits.splice(0)) {
            const m = /^npc_(left|returned)_post:(.+)$/.exec(e.name);
            if (m && per[m[2]]) per[m[2]].events.push({ kind: m[1], t: s.clockMs });
        }
    };
    lw.run(MINUTES * 60000, onTick);
    const out = {}, leaves = [];
    for (const id of ids) {
        const p = per[id];
        const left = p.events.filter((e) => e.kind === 'left').map((e) => e.t);
        leaves.push(...left.map((t) => ({ t, id })));
        const stays = [];
        p.events.forEach((e, i) => {
            if (e.kind !== 'returned') return;
            const next = p.events.slice(i + 1).find((x) => x.kind === 'left');
            if (next) stays.push((next.t - e.t) / 1000);
        });
        stays.sort((a, b) => a - b);
        let walksAMinute = 0;
        const mine = lw.orders.filter((o) => o.id === id).map((o) => o.t);
        for (let i = 0, j = 0; i < mine.length; i++) {
            while (mine[i] - mine[j] >= 60000) j++;
            walksAMinute = Math.max(walksAMinute, i - j + 1);
        }
        out[id] = {
            startS: startAt[id], moved: p.moved,
            trips: left.length, uses: p.uses, firstS: left.length ? Math.round(left[0] / 1000) : null,
            lastS: left.length ? Math.round(left[left.length - 1] / 1000) : null,
            homePct: p.samples ? Math.round(100 * p.atPost / p.samples) : null,
            medianStayS: stays.length ? Math.round(stays[Math.floor(stays.length / 2)]) : null,
            stillS: Math.round(p.longestStill * NEEDS_TICK_MS / 1000), walksAMinute,
            rooms: [...p.rooms].sort()
        };
    }
    leaves.sort((a, b) => a.t - b.t);
    let maxIn20 = 0;            // most different people setting off inside one 20 s window
    for (let i = 0, j = 0; i < leaves.length; i++) {
        while (leaves[i].t - leaves[j].t >= 20000) j++;
        maxIn20 = Math.max(maxIn20, new Set(leaves.slice(j, i + 1).map((l) => l.id)).size);
    }
    return { ids, per: out, maxIn20, crowd, doorway: [...doorway], strayed: [...strayed] };
}

const runs = SEEDS.map((seed) => ({ seed, r: simulate(seed, () => false) }));
const shutRuns = SEEDS.map((seed) => ({ seed, r: simulate(seed, SHUT) }));
const started = (r) => r.ids.filter((id) => r.per[id].startS !== null);

test('prints the measured tables', () => {
    for (const [label, set] of [['all open', runs], ['engine room and cabins shut', shutRuns]]) {
        for (const { seed, r } of set) {
            console.log(`# ${label}, seed ${seed}: most setting off in 20 s ${r.maxIn20}; most at one urn or counter ${Math.max(0, ...Object.values(r.crowd))}`);
            for (const [id, p] of Object.entries(r.per)) {
                console.log(`#   ${id.padEnd(8)} from ${p.startS}s trips ${p.trips} uses ${p.uses} first ${p.firstS}s last ${p.lastS}s home ${p.homePct}% median stay ${p.medianStayS}s still ${p.stillS}s walks/min ${p.walksAMinute}`);
            }
        }
    }
});

test('all six walk the routine once their room is entered, and everyone uses something', () => {
    for (const { seed, r } of runs) for (const id of WALKERS) {
        assert.ok(r.per[id], `${seed} ${id} is not registered`);
        assert.ok(r.per[id].startS !== null, `${seed} ${id} has a room that is never entered`);
        assert.ok(r.per[id].uses > 0, `${seed} ${id} never uses anything in ${MINUTES} minutes`);
    }
});

test('somebody makes a first trip within two minutes of the start', () => {
    for (const { seed, r } of runs) {
        const first = Math.min(...Object.values(r.per).map((p) => p.firstS ?? Infinity));
        assert.ok(first <= FIRST_TRIP_MAX_S, `${seed} first trip of anyone at ${first} s`);
    }
});

test('each person is at home at least half the time', () => {
    const low = runs.flatMap(({ seed, r }) => WALKERS.filter((id) => !(r.per[id]?.homePct >= AT_HOME_MIN_PCT)).map((id) => `${seed} ${id} home ${r.per[id]?.homePct}%`));
    assert.ok(low.length === 0, low.join('; '));
});

test('the middle stay at home between trips is over 40 s', () => {
    const short = runs.flatMap(({ seed, r }) => WALKERS.filter((id) => r.per[id]?.medianStayS != null && !(r.per[id].medianStayS > MEDIAN_STAY_MIN_S))
        .map((id) => `${seed} ${id} median stay ${r.per[id].medianStayS} s`));
    assert.ok(short.length === 0, short.join('; '));
});

test('at most two people at one urn or counter at once', () => {
    for (const { seed, r } of [...runs, ...shutRuns]) for (const [spot, n] of Object.entries(r.crowd)) {
        assert.ok(n <= MAX_AT_A_SHARED_SPOT, `${seed} ${spot}: ${n} people at once`);
    }
    assert.ok(runs.some(({ r }) => Object.keys(r.crowd).length > 0), 'nobody was ever seen at the urn or counter: this check is blind');
});

test('nobody stands in a doorway (modelled doors)', () => {
    const bad = [...runs, ...shutRuns].flatMap(({ seed, r }) => r.doorway.map((d) => `${seed} ${d}`));
    assert.ok(bad.length === 0, bad.join('; '));
});

test('nobody uses another person\'s things, or anything in a private or avoided room', () => {
    for (const { seed, r } of [...runs, ...shutRuns]) assert.ok(r.strayed.length === 0, `${seed} ${r.strayed.join('; ')}`);
});

test('people do not all set off in the same 20 s', () => {
    for (const { seed, r } of runs) assert.ok(r.maxIn20 < r.ids.length, `${seed} ${r.maxIn20} of ${r.ids.length} set off within 20 s`);
});

test('a person whose room is never entered does not move', () => {
    for (const { seed, r } of shutRuns) {
        const held = r.ids.filter((id) => r.per[id].startS === null);
        assert.ok(held.length > 0, `${seed} nobody was held: this check is blind`);
        const moved = held.filter((id) => r.per[id].moved);
        assert.ok(moved.length === 0, `${seed} moved while held: ${moved.join(', ')}`);
    }
});

test('with the engine room and cabins shut, nobody freezes', () => {
    const bad = shutRuns.flatMap(({ seed, r }) => started(r).flatMap((id) => {
        const p = r.per[id];
        return [...(p.stillS > FROZEN_S ? [`${seed} ${id} stood ${p.stillS} s away from the post`] : []),
            ...(p.lastS === null || p.lastS < MINUTES * 60 - LAST_TRIP_BY_S ? [`${seed} ${id} last set off at ${p.lastS} s`] : [])];
    }));
    assert.ok(bad.length === 0, bad.join('; '));
});

test('with the engine room and cabins shut, nobody thrashes', () => {
    const bad = shutRuns.flatMap(({ seed, r }) => started(r).filter((id) => r.per[id].walksAMinute > MAX_WALKS_A_MINUTE)
        .map((id) => `${seed} ${id} ${r.per[id].walksAMinute} walks in a minute`));
    assert.ok(bad.length === 0, bad.join('; '));
});
