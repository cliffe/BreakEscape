// eh04_rlyeh office life, slice 1: the crew's routine on the real needs engine (systems/npc-needs.js)
// over the rendered mission, 40 minutes from the moment the opening hold lifts, several needs seeds.
// All rooms are open. Not a pathfinder and not the real maps: each room is a box sized from what is
// placed in it, its doors sit in the middle of the edge named by `connections`, and going through a
// door costs nothing beyond the walk to it. The numbers are for rates and spacing; routes and real
// doorways need the live look.
// Prints ids and numbers only. Never print mission values.
// Run with: node test/js/eh04-routine-sim.test.mjs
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
const RENDER = 'begin; srand(1); puts ERB.new(STDIN.read).result(binding); rescue Exception => e; '
    + 'warn "eh04-render #{e.class} #{e.name if e.is_a?(NameError)}"; exit 1; end';

function render() {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-rjson', '-e', RENDER],
        { input: readFileSync(join(root, 'scenarios/eh04_rlyeh/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`eh04 does not render: ${r.stderr.match(/^eh04-render .*$/m)?.[0] || `ruby status ${r.status}`}`);
    try { return JSON.parse(r.stdout); } catch { throw new Error('the eh04 render is not JSON'); }
}
const sc = render();
function roomsObjects() { return Object.values(sc.rooms).flatMap((r) => r.objects || []); }

const SEEDS = ['scenario', 'eh04_rlyeh', '7', '11', '23'];
const MINUTES = 40;
const SUSPECTS = ['solheim', 'ito', 'brooks', 'bell', 'karimi'];
const WALKERS = [...SUSPECTS, 'kit', 'captain', 'pilar'];
const OWN_ROOM = { captain: 'captain_cabin', pilar: 'brig' };
const POTS = ['bridge_flask', 'brig_flask', 'cabin_kettle', 'mess_kettle'];
const FIRST_TRIP_MAX_S = 120;
const AT_HOME_MIN_PCT = 50;
const MEDIAN_STAY_MIN_S = 40;
const MAX_SUSPECTS_AT_A_POT = 2;
const LOCK_MARGIN_S = 15;     // a short trip ends this long before the bridge PC locks, a long one this long after
const BENCHES = ['mess_bench_a', 'mess_bench_b', 'mess_bench_c'];
const lockS = roomsObjects().find((o) => o.id === 'bridge_pc')?.autoLockSeconds;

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

const doors = {};   // doors[a][b] = the point in a that leads to b
const edge = (r, dir, frac) => {
    const [w, h] = size[r];
    const [x, y] = { north: [w * frac, 1], south: [w * frac, h - 0.5], west: [0.5, h * frac], east: [w - 0.5, h * frac] }[dir];
    return world_(r, x, y);
};
for (const a of roomIds) for (const [dir, to] of Object.entries(sc.rooms[a].connections || {})) {
    const list = [to].flat();
    list.forEach((b, i) => { if (sc.rooms[b] && OPPOSITE[dir]) (doors[a] ||= {})[b] = edge(a, dir, (i + 1) / (list.length + 1)); });
}
for (const a of Object.keys(doors)) for (const b of Object.keys(doors[a])) {
    if (doors[b]?.[a]) continue;
    const dir = Object.entries(sc.rooms[a].connections).find(([, to]) => [to].flat().includes(b))[0];
    (doors[b] ||= {})[a] = edge(b, OPPOSITE[dir], 0.5);
}

/** Waypoints from one point to another; a `jump` point is the far side of a door. Null if unconnected. */
function route(from, to) {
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
function makeWorld(levels) {
    const npcRecs = {}, pos = {}, objs = [];
    for (const r of roomIds) {
        for (const n of sc.rooms[r].npcs || []) {
            if (!n.needs) continue;
            // `levels` replaces starting levels, on a copy of the record.
            npcRecs[n.id] = !levels?.[n.id] ? n : { ...n, needs: Object.fromEntries(Object.entries(n.needs)
                .map(([k, v]) => [k, { ...v, initial: levels[n.id][k] ?? v.initial }])) };
            const h = n.needsHome || { room: r, x: n.position.x, y: n.position.y + 1 };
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
    // The hold has just lifted: the call is answered and nobody is held.
    const globals = { ...(sc.globalVariables || {}), r_call_answered: true };
    for (const id of Object.keys(npcRecs)) globals[`needs_hold_${id}`] = false;
    const walks = {}, emits = [];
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
        reachable: (id, o) => !!route(pos[id], cellOf(o)),
        routeLength: (from, to, o2) => {
            const pts = route(from, to);
            const length = pts ? lengthOf(from, pts) : null;
            return o2?.detail ? { length, known: true } : length;
        },
        moveTo(id, x, y, speed, mo) {
            walks[id] = { pts: route(pos[id], { x, y }) || [{ x, y }], moveId: mo?.moveId, speed: (speed || 80) / PATH_FACTOR };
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
        world, emits, objs, pos, walks, cellOf,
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

/** Each leave of her post that came back: when it began, how long it lasted, and why. */
function tripsOf(events) {
    const trips = [];
    events.forEach((e, i) => {
        if (e.kind !== 'left') return;
        const back = events.slice(i + 1).find((x) => x.kind === 'returned');
        if (back) trips.push({ atS: e.t / 1000, lengthS: (back.t - e.t) / 1000, need: e.need, target: e.target });
    });
    return trips;
}

function simulate(seed, levels, minutes = MINUTES) {
    const lw = makeWorld(levels);
    const sys = lw.start(seed);
    const ids = lw.world.npcIds().filter((id) => sys.has(id));
    const per = Object.fromEntries(ids.map((id) => [id, { samples: 0, atPost: 0, events: [], uses: 0, rooms: new Set() }]));
    const doorPoints = Object.values(doors).flatMap((d) => Object.values(d));
    const target = {};            // id -> { pot, arrived }
    const doorway = new Set(), strayed = new Set(), crowd = {};
    let lastLog = 0;
    const sits = [];              // each time she makes for a bench: when, which, and the benches others have then
    let herSeat = null;
    const benchOf = (s, id) => { const t = s.getState(id)?.job?.targetId; return BENCHES.includes(t) ? t : null; };
    lw.run(minutes * 60000, (s) => {
        const log = s.getLog();
        for (; lastLog < log.length; lastLog++) {
            const e = log[lastLog];
            if (e.ev !== 'job_start' || !per[e.npc]) continue;
            per[e.npc].uses++;
            const o = lw.world.getObject(e.target);
            target[e.npc] = POTS.includes(e.target) ? { pot: e.target, arrived: false } : null;
            if (o) {
                const own = sc.rooms[o.roomId].needsPrivateTo;
                const avoided = (lw.world.getNpc(e.npc).needsAvoidRooms || []).includes(o.roomId);
                if (avoided || (own && !own.includes(e.npc))) strayed.add(`${e.npc} uses an object in ${o.roomId}`);
            }
        }
        const seat = benchOf(s, 'solheim');
        if (seat && seat !== herSeat) sits.push({ atS: s.clockMs / 1000, target: seat, held: ids.filter((id) => id !== 'solheim').map((id) => benchOf(s, id)).filter(Boolean) });
        herSeat = seat;
        const at = {};
        for (const id of ids) {
            const p = per[id], st = s.getState(id), here = lw.pos[id], walking = !!lw.walks[id];
            const room = roomAt(here.x);
            p.samples++;
            p.rooms.add(room);
            if (st?.atPost && st.mode === 'idle') p.atPost++;
            if (!walking && doorPoints.some((d) => Math.hypot(d.x - here.x, d.y - here.y) < DOORWAY_TILES * TILE)) doorway.add(`${id} stands in a doorway of ${room}`);
            const t = target[id];
            if (t) {
                const c = lw.cellOf(lw.world.getObject(t.pot));
                const near = Math.hypot(c.x - here.x, c.y - here.y) <= AT_TILES * TILE;
                if (!walking && near) { t.arrived = true; if (SUSPECTS.includes(id)) (at[t.pot] ||= []).push(id); }
                else if (t.arrived) target[id] = null;   // has left it
            }
        }
        for (const [pot, who] of Object.entries(at)) crowd[pot] = Math.max(crowd[pot] || 0, who.length);
        for (const e of lw.emits.splice(0)) {
            const m = /^npc_(left|returned)_post:(.+)$/.exec(e.name);
            if (m && per[m[2]]) per[m[2]].events.push({ kind: m[1], t: s.clockMs, need: e.data?.need, target: e.data?.targetId });
        }
    });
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
        out[id] = {
            trips: left.length, uses: p.uses, firstS: left.length ? Math.round(left[0] / 1000) : null,
            homePct: Math.round(100 * p.atPost / Math.max(1, p.samples)),
            minStayS: stays.length ? Math.round(stays[0]) : null,
            medianStayS: stays.length ? Math.round(stays[Math.floor(stays.length / 2)]) : null,
            rooms: [...p.rooms].sort(), tripList: tripsOf(p.events)
        };
    }
    leaves.sort((a, b) => a.t - b.t);
    let maxIn20 = 0;            // most different people setting off inside one 20 s window
    for (let i = 0, j = 0; i < leaves.length; i++) {
        while (leaves[i].t - leaves[j].t >= 20000) j++;
        maxIn20 = Math.max(maxIn20, new Set(leaves.slice(j, i + 1).map((l) => l.id)).size);
    }
    return { sits, ids, per: out, maxIn20, crowd, doorway: [...doorway], strayed: [...strayed] };
}

const runs = SEEDS.map((seed) => ({ seed, r: simulate(seed) }));

test('prints the measured table', () => {
    for (const { seed, r } of runs) {
        console.log(`# seed ${seed}: most setting off in 20 s ${r.maxIn20}; most suspects at one pot ${Math.max(0, ...Object.values(r.crowd))}`);
        for (const [id, p] of Object.entries(r.per)) {
            console.log(`#   ${id.padEnd(8)} trips ${String(p.trips).padStart(2)} uses ${String(p.uses).padStart(2)} first ${p.firstS}s home ${p.homePct}% stay min ${p.minStayS}s median ${p.medianStayS}s`);
        }
        console.log(`#   solheim trips (start s, need, target, length s), lock at ${lockS} s: ${r.per.solheim.tripList
            .map((t) => `${Math.round(t.atS)} ${t.need} ${t.target} ${Math.round(t.lengthS)}`).join('; ')}`);
    }
});

const spread = (list) => {
    const v = [...list].sort((a, b) => a - b).map(Math.round);
    return v.length ? `min ${v[0]} median ${v[Math.floor(v.length / 2)]} max ${v[v.length - 1]}` : 'none';
};

test("prints solheim's trip lengths by kind and how often the rest trip comes", () => {
    const all = runs.flatMap(({ r }) => r.per.solheim.tripList);
    for (const need of [...new Set(all.map((t) => t.need))]) console.log(`# ${need} length s: ${spread(all.filter((t) => t.need === need).map((t) => t.lengthS))} (${all.filter((t) => t.need === need).length} trips)`);
    const rests = runs.map(({ r }) => r.per.solheim.tripList.filter((t) => t.need === 'rest').map((t) => t.atS));
    console.log(`# first rest trip s by seed: ${runs.map(({ seed }, i) => `${seed} ${Math.round(rests[i][0])}`).join(', ')}; ${spread(rests.map((x) => x[0]))}`);
    console.log(`# gap between rest trips s: ${spread(rests.flatMap((x) => x.slice(1).map((t, i) => t - x[i])))}`);
});

test("solheim's sit-down outlasts the bridge PC's lock, and tea and air trips do not", () => {
    assert.ok(lockS > LOCK_MARGIN_S, 'bridge_pc autoLockSeconds missing');
    for (const { seed, r } of runs) {
        const trips = r.per.solheim.tripList;
        assert.ok(trips.filter((t) => t.lengthS <= lockS - LOCK_MARGIN_S).length >= 2, `${seed}: fewer than two short trips`);
        assert.ok(trips.some((t) => t.lengthS >= lockS + LOCK_MARGIN_S), `${seed}: no long trip`);
        for (const t of trips) {
            if (t.need === 'rest') assert.ok(t.lengthS >= lockS + LOCK_MARGIN_S, `${seed}: rest trip to ${t.target} ${Math.round(t.lengthS)} s is not long`);
            if (t.need === 'tea' || t.need === 'fresh_air') assert.ok(t.lengthS <= lockS - LOCK_MARGIN_S, `${seed}: ${t.need} trip to ${t.target} ${Math.round(t.lengthS)} s is not short`);
        }
    }
});

// Opening her screen starts the lock's clock again, and nobody can lock a borrowed session by hand. So a look taken
// halfway through her sit-down must still leave the lock time to come round before she is back.
test("a look at the bridge PC halfway through solheim's sit-down still lets it lock before she is back", () => {
    const rests = runs.flatMap(({ seed, r }) => r.per.solheim.tripList.filter((t) => t.need === 'rest').map((t) => ({ seed, ...t })));
    assert.ok(rests.length, 'no rest trips');
    for (const t of rests) {
        assert.ok(t.lengthS / 2 + lockS < t.lengthS, `${t.seed}: away ${Math.round(t.lengthS)} s, lock ${lockS} s`);
    }
    console.log(`# last look that still locks: ${Math.floor(Math.min(...rests.map((t) => t.lengthS)) - lockS)} s after she leaves`);
});

// The others who rest on the benches are made tired first, so they have taken their seats when she wants one. With
// all three taken she waits for one (she avoids the brig, so the stool there is never hers).
test("solheim's sit-down is still long when other people have the mess benches", () => {
    const others = ['ito', 'brooks', 'bell'];
    const full = { tea: 100, fresh_air: 100, rest: 100, log: 100, online: 100, survey: 100, warmth: 100 };
    for (let taken = 1; taken <= BENCHES.length; taken++) {
        for (const seed of SEEDS) {
            const levels = Object.fromEntries(WALKERS.map((id) => [id, { ...full }]));
            for (const id of others.slice(0, taken)) levels[id].rest = 5;
            levels.solheim.rest = 37;
            const r = simulate(seed, levels, 8);
            const label = `${seed}, ${taken} taken`;
            const sit = r.sits[0];
            assert.ok(sit, `${label}: she never makes for a bench`);
            if (taken < BENCHES.length) assert.equal(sit.held.length, taken, `${label}: benches held as she sets off`);
            else assert.ok(sit.held.length < BENCHES.length && sit.atS > lockS, `${label}: she did not wait for a free bench (${Math.round(sit.atS)} s)`);
            assert.ok(!sit.held.includes(sit.target), `${label}: she made for a held bench ${sit.target}`);
            const rests = r.per.solheim.tripList.filter((t) => t.need === 'rest');
            assert.ok(rests.length, `${label}: no rest trip`);
            for (const t of rests) {
                assert.ok(BENCHES.includes(t.target) && t.lengthS >= lockS + LOCK_MARGIN_S, `${label}: rest trip to ${t.target} ${Math.round(t.lengthS)} s is not long`);
            }
            console.log(`# ${label}: she sets off at ${Math.round(sit.atS)} s for ${sit.target}, away ${Math.round(rests[0].lengthS)} s`);
        }
    }
});

test('all eight walk the routine, and everyone uses something', () => {
    for (const { seed, r } of runs) for (const id of WALKERS) {
        assert.ok(r.per[id], `${seed} ${id} is not registered`);
        assert.ok(r.per[id].uses > 0, `${seed} ${id} never uses anything in ${MINUTES} minutes`);
    }
});

test('somebody makes a first trip within two minutes of the start', () => {
    for (const { seed, r } of runs) {
        const first = Math.min(...Object.values(r.per).map((p) => p.firstS ?? Infinity));
        assert.ok(first <= FIRST_TRIP_MAX_S, `${seed} first trip of anyone at ${first} s`);
    }
});

test('each suspect is at home at least half the time', () => {
    const low = runs.flatMap(({ seed, r }) => SUSPECTS.filter((id) => !(r.per[id]?.homePct >= AT_HOME_MIN_PCT)).map((id) => `${seed} ${id} home ${r.per[id]?.homePct}%`));
    assert.ok(low.length === 0, low.join('; '));
});

test('the middle stay at home between trips is over 40 s', () => {
    const short = runs.flatMap(({ seed, r }) => WALKERS.filter((id) => r.per[id]?.medianStayS != null && !(r.per[id].medianStayS > MEDIAN_STAY_MIN_S))
        .map((id) => `${seed} ${id} median stay ${r.per[id].medianStayS} s`));
    assert.ok(short.length === 0, short.join('; '));
});

test('at most two suspects at one kettle or flask at once', () => {
    for (const { seed, r } of runs) for (const [pot, n] of Object.entries(r.crowd)) {
        assert.ok(n <= MAX_SUSPECTS_AT_A_POT, `${seed} ${pot}: ${n} suspects at once`);
    }
    assert.ok(runs.some(({ r }) => Object.keys(r.crowd).length > 0), 'nobody was ever seen at a pot: this check is blind');
});

test('nobody stands in a doorway (modelled doors)', () => {
    const bad = runs.flatMap(({ seed, r }) => r.doorway.map((d) => `${seed} ${d}`));
    assert.ok(bad.length === 0, bad.join('; '));
});

test('nobody uses an object in a private or avoided room, and the captain and Pilar never leave theirs', () => {
    for (const { seed, r } of runs) {
        assert.ok(r.strayed.length === 0, `${seed} ${r.strayed.join('; ')}`);
        for (const [id, room] of Object.entries(OWN_ROOM)) {
            assert.ok(r.per[id].rooms.every((x) => x === room), `${seed} ${id} was in ${r.per[id].rooms.join(', ')}`);
        }
    }
});

test('people do not all set off in the same 20 s', () => {
    for (const { seed, r } of runs) assert.ok(r.maxIn20 < r.ids.length, `${seed} ${r.maxIn20} of ${r.ids.length} set off within 20 s`);
});
