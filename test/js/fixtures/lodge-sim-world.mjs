// A node world for the lodge's office-life simulation (EH1 office life, slice 1): the real needs
// engine (systems/npc-needs.js) on the rendered eh_lodge scenario, with walks that take time.
//
// Rooms sit on a grid of 11 x 10 tile boxes, as the lodge's maps are drawn (quay 21 wide). Doors
// are the middle of each shared edge. A walk goes door to door (breadth-first over the rooms'
// connections) at the NPC's speed, with 20% added for furniture, and its body moves along the
// route each tick, so the engine's stall checks see a walking body. Objects stand at their
// declared tile `position`; an approach cell is the centre plus `useFrom` in tiles. Every room
// counts as awake from the start: the clocks are measured from room wake, as the plan asks.
//
// Used by test/js/lodge-routine-sim.test.mjs. Not a pathfinder: numbers are for tuning rates and
// spacing, not for proving a route exists (the live proof does that).
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { NPCNeedsSystem, NEEDS_TICK_MS, requiredGlobalsHold } from '../../../public/break_escape/js/systems/npc-needs.js';
import { plainRubyEnv } from '../helpers/plain-ruby-env.mjs';

const TILE = 32;
const PATH_FACTOR = 1.2;

// Room origins in tiles (top-left), matching the scenario's connections: foyer in the middle,
// hall north, porch south, quay below the porch, library and bar either side of the hall.
export const ROOM_ORIGIN = {
    lodge_foyer: [0, 0], lodge_hall: [0, -10], lodge_porch: [0, 10], lodge_quay: [-5, 20],
    lodge_library: [-11, -10], lodge_bar: [11, -10], lodge_terrace: [22, -10],
    lodge_office: [-11, 0], lodge_cloakroom: [11, 0], lodge_vestry: [0, -20],
    lodge_sea_steps: [33, -10], lodge_undercroft: [11, -20], lodge_culvert: [33, -20]
};
const ROOM_SIZE = { lodge_quay: [21, 10], lodge_cloakroom: [11, 6] };
const sizeOf = r => ROOM_SIZE[r] || [11, 10];

export function renderLodge(root) {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(`${root}/scenarios/eh_lodge/scenario.json.erb`, 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(r.stderr);
    return JSON.parse(r.stdout);
}

/** Door point (world px) between two connected rooms: the middle of their shared edge. */
function doorBetween(a, b) {
    const [ax, ay] = ROOM_ORIGIN[a], [aw, ah] = sizeOf(a);
    const [bx, by] = ROOM_ORIGIN[b], [bw, bh] = sizeOf(b);
    const ox0 = Math.max(ax, bx), ox1 = Math.min(ax + aw, bx + bw);
    const oy0 = Math.max(ay, by), oy1 = Math.min(ay + ah, by + bh);
    if (ox1 > ox0 && (ay + ah === by || by + bh === ay)) return { x: (ox0 + ox1) / 2 * TILE, y: (ay + ah === by ? by : ay) * TILE };
    if (oy1 > oy0 && (ax + aw === bx || bx + bw === ax)) return { x: (ax + aw === bx ? bx : ax) * TILE, y: (oy0 + oy1) / 2 * TILE };
    throw new Error(`rooms ${a} and ${b} do not touch on the sim grid`);
}

export function roomAt(x, y) {
    for (const [r, [ox, oy]] of Object.entries(ROOM_ORIGIN)) {
        const [w, h] = sizeOf(r);
        if (x >= ox * TILE && x < (ox + w) * TILE && y >= oy * TILE && y < (oy + h) * TILE) return r;
    }
    return null;
}

/**
 * Build the world. opts.walkers: NPC ids to register (default: every NPC with a needs block).
 * opts.roomsOpen: rooms the walkers may enter (default all); a closed room's objects are not listed.
 */
export function makeLodgeWorld(sc, opts = {}) {
    const npcRecs = {}, npcRoom = {}, objs = [];
    for (const [roomId, room] of Object.entries(sc.rooms)) {
        for (const n of room.npcs || []) {
            if (!n.needs && !n.interests) continue;
            if (opts.walkers && !opts.walkers.includes(n.id)) continue;
            npcRecs[n.id] = n; npcRoom[n.id] = roomId;
        }
        for (const o of room.objects || []) {
            if (!o.id || !o.position || !ROOM_ORIGIN[roomId]) continue;
            const [ox, oy] = ROOM_ORIGIN[roomId];
            const desk = o.workstation === true || o.lockChance !== undefined;
            if (!o.affordance && typeof o.needsTag !== 'string' && !desk) continue;
            objs.push({
                id: o.id, roomId, x: (ox + o.position.x) * TILE, y: (oy + o.position.y) * TILE,
                affordance: o.affordance && typeof o.affordance === 'object' ? o.affordance : (desk ? {} : null),
                needsTag: typeof o.needsTag === 'string' ? o.needsTag : null,
                // as the engine's describe(): a single owner or a list, and `private` (only owners may use it)
                owner: (typeof o.owner === 'string' && o.owner) || Array.isArray(o.owner) ? o.owner : null,
                private: o.private === true,
                ...(o.offWhen !== undefined ? { offWhen: o.offWhen } : {}),
                ...(desk ? { desk: true } : {}),
                pickable: false
            });
        }
    }
    const conn = {};
    for (const [roomId, room] of Object.entries(sc.rooms)) conn[roomId] = Object.values(room.connections || {}).flat().filter(r => ROOM_ORIGIN[r]);
    const roomsOpen = opts.roomsOpen ? new Set(opts.roomsOpen) : null;
    const listed = () => objs.filter(o => !roomsOpen || roomsOpen.has(o.roomId));

    const pos = {};
    for (const [id, n] of Object.entries(npcRecs)) {
        const [ox, oy] = ROOM_ORIGIN[npcRoom[id]];
        pos[id] = { x: (ox + n.position.x) * TILE, y: (oy + n.position.y) * TILE };
    }
    const globals = { ...(sc.globalVariables || {}), ...(opts.globals || {}) };
    const walks = {};    // id -> { pts, seg, moveId, speed }
    const emits = [];
    let sys = null;

    function route(from, to) {
        const a = roomAt(from.x, from.y), b = roomAt(to.x, to.y);
        if (!a || !b) return null;
        if (a === b) return [to];
        const prev = { [a]: null }, q = [a];
        while (q.length) {
            const r = q.shift();
            if (r === b) break;
            for (const n of conn[r] || []) if (!(n in prev)) { prev[n] = r; q.push(n); }
        }
        if (!(b in prev)) return null;
        const rooms = [];
        for (let r = b; r; r = prev[r]) rooms.unshift(r);
        const pts = [];
        for (let i = 0; i + 1 < rooms.length; i++) pts.push(doorBetween(rooms[i], rooms[i + 1]));
        pts.push(to);
        return pts;
    }
    const lengthOf = (from, pts) => {
        let d = 0, p = from;
        for (const q of pts) { d += Math.hypot(q.x - p.x, q.y - p.y); p = q; }
        return d * PATH_FACTOR;
    };
    const cellOf = o => {
        const uf = o.affordance?.useFrom;
        return uf ? { x: o.x + (uf.dx || 0) * TILE, y: o.y + (uf.dy || 0) * TILE } : { x: o.x, y: o.y + TILE };
    };

    const world = {
        elapsedMs: () => sys?.clockMs || 0,
        isVmActive: () => false,
        npcIds: () => Object.keys(npcRecs),
        roomIds: () => Object.keys(ROOM_ORIGIN).filter(r => !roomsOpen || roomsOpen.has(r)),
        getNpc: id => npcRecs[id] || null,
        npcPos: id => (pos[id] ? { ...pos[id], roomId: roomAt(pos[id].x, pos[id].y) } : null),
        npcStatus: () => ({}),
        inChatWith: () => false,
        listObjects: () => listed(),
        getObject: id => listed().find(o => o.id === id) || null,
        approachCell: o => cellOf(o),
        tileToWorld: (r, x, y) => ({ x: (ROOM_ORIGIN[r][0] + x) * TILE, y: (ROOM_ORIGIN[r][1] + y) * TILE }),
        speedFor: id => Number(npcRecs[id]?.needsSpeed) > 0 ? Number(npcRecs[id].needsSpeed) : 80,
        reachable: (id, o) => !!route(pos[id], cellOf(o)),
        routeLength: (from, to, o2) => {
            const pts = route(from, to);
            const len = pts ? lengthOf(from, pts) : null;
            return o2?.detail ? { length: len, known: true } : len;
        },
        moveTo(id, x, y, speed, mo) {
            const pts = route(pos[id], { x, y }) || [{ x, y }];
            walks[id] = { pts, moveId: mo?.moveId, speed: (speed || 80) / PATH_FACTOR };
            return { nudged: null };
        },
        playerBlocks: () => false,
        cancelMove: id => { delete walks[id]; },
        faceTo() {},
        restoreFacing() {},
        pickUp: () => false,
        consumeHeld() {}, dropHeld() {},
        emit: (name, data) => emits.push({ name, data, t: sys?.clockMs || 0 }),
        setGlobal: (name, v) => { globals[name] = v; },
        getGlobal: name => globals[name],
        globalValue: name => globals[name],
        // offWhen's requireGlobal form, read by the game's own helper (as npc-needs.js's live world does).
        // Without it the engine reads every offWhen as not holding, and the bar's empty snack dish
        // counted as a hunger source.
        globalHolds: cond => requiredGlobalsHold(cond, globals),
        playerHears: () => false,
        npcThoughtsOn: () => true
    };

    function advance(ms) {
        for (const [id, w] of Object.entries(walks)) {
            let left = w.speed * ms / 1000;
            while (left > 0 && w.pts.length) {
                const q = w.pts[0], p = pos[id];
                const d = Math.hypot(q.x - p.x, q.y - p.y);
                if (d <= left) { p.x = q.x; p.y = q.y; w.pts.shift(); left -= d; }
                else { p.x += (q.x - p.x) * left / d; p.y += (q.y - p.y) * left / d; left = 0; }
            }
            if (!w.pts.length) {
                delete walks[id];
                sys.onArrived(id, 'needs', { x: pos[id].x, y: pos[id].y, moveId: w.moveId });
            }
        }
    }

    return {
        world, emits, globals, pos, objs,
        start(seed) {
            // Scenario-level settings the engine reads from the page (needsDepartLimit, npc-needs-depart-limit.js):
            // the live game sets window.gameScenario; node has no window, so the sim hands the rendered scenario over.
            globalThis.window ??= {};
            globalThis.window.gameScenario = sc;
            sys = new NPCNeedsSystem(world, { seed, manualClock: true });
            sys.registerAll();
            return sys;
        },
        /** Advance by ms in whole ticks: walks move, then the engine ticks. */
        run(ms, onTick) {
            const n = Math.floor(ms / NEEDS_TICK_MS);
            for (let i = 0; i < n; i++) { advance(NEEDS_TICK_MS); sys.tick(); onTick?.(sys); }
        },
        get sys() { return sys; }
    };
}

/**
 * Run `minutes` and measure each walker: trips (real leaves), share of samples at post, stays at
 * home between trips (returned -> next left), the longest chain of jobs inside one leave, and the
 * most leaves started in any 20 s window across everyone, and the most walkers (opts.suspects, else
 * everyone) out on a hunger trip at once (a hunger job_start until that walker's return home).
 * Stays: minStayS is the shortest stay at home per person, medianStayS the median.
 */
export function simulate(sc, opts = {}) {
    const { seed, minutes = 20, walkers, globals, roomsOpen } = opts;
    const lw = makeLodgeWorld(sc, { walkers, globals, roomsOpen });
    const sys = lw.start(seed);
    const ids = lw.world.npcIds().filter(id => sys.has(id));
    const per = Object.fromEntries(ids.map(id => [id, { samples: 0, atPost: 0, jobsThisLeave: 0, chain: 0, jobs: 0,
        homeRoom: lw.world.npcPos(id)?.roomId, inHomeRoom: 0, rooms: new Set() }]));
    let lastLog = 0;
    const suspects = new Set(opts.suspects || []);
    const onHunger = new Set();
    let maxHungerOut = 0;
    lw.run(minutes * 60000, (s) => {
        for (const id of ids) {
            const st = s.getState(id);
            const w = (per[id].win || (per[id].win = []))[Math.floor(s.clockMs / 600000)] ||= { samples: 0, atPost: 0 };
            per[id].samples++; w.samples++;
            const room = lw.world.npcPos(id)?.roomId;
            if (room) per[id].rooms.add(room);
            if (room && room === per[id].homeRoom) per[id].inHomeRoom++;
            if (st?.atPost && st.mode === 'idle') { per[id].atPost++; w.atPost++; }
        }
        const log = s.getLog();
        for (; lastLog < log.length; lastLog++) {
            const e = log[lastLog];
            if (e.ev === 'job_start' && per[e.npc] && e.need === 'hunger' && (!suspects.size || suspects.has(e.npc))) {
                onHunger.add(e.npc);
                maxHungerOut = Math.max(maxHungerOut, onHunger.size);
            }
            if (e.ev === 'job_start' && per[e.npc]) { per[e.npc].jobs++; per[e.npc].jobsThisLeave++; per[e.npc].chain = Math.max(per[e.npc].chain, per[e.npc].jobsThisLeave); }
        }
        for (const e of lw.emits.splice(0)) {
            const m = /^npc_(left|returned)_post:(.+)$/.exec(e.name);
            if (!m || !per[m[2]]) continue;
            const p = per[m[2]];
            (p.events || (p.events = [])).push({ kind: m[1], t: s.clockMs });
            if (m[1] === 'returned') { p.jobsThisLeave = 0; onHunger.delete(m[2]); }
        }
    });
    const out = {};
    const allLeaves = [];
    for (const id of ids) {
        const p = per[id], ev = p.events || [];
        const leaves = ev.filter(e => e.kind === 'left').map(e => e.t);
        allLeaves.push(...leaves.map(t => ({ t, id })));
        const stays = [];
        for (let i = 0; i < ev.length; i++) {
            if (ev[i].kind !== 'returned') continue;
            const next = ev.slice(i + 1).find(e => e.kind === 'left');
            if (next) stays.push((next.t - ev[i].t) / 1000);
        }
        stays.sort((a, b) => a - b);
        const gaps = leaves.slice(1).map((t, i) => (t - leaves[i]) / 1000);
        out[id] = {
            trips: leaves.length,
            firstS: leaves.length ? leaves[0] / 1000 : null,
            meanGapS: gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null,
            atPostPct: Math.round(100 * p.atPost / Math.max(1, p.samples)),
            atPostPctBy10Min: (p.win || []).map(w => Math.round(100 * w.atPost / Math.max(1, w.samples))),
            minStayS: stays.length ? stays[0] : null,
            medianStayS: stays.length ? stays[Math.floor(stays.length / 2)] : null,
            longestChain: p.chain,
            inHomeRoomPct: Math.round(100 * p.inHomeRoom / Math.max(1, p.samples)),
            rooms: [...p.rooms].sort(),
            leaves
        };
    }
    allLeaves.sort((a, b) => a.t - b.t);
    let maxIn20 = 0;
    for (let i = 0, j = 0; i < allLeaves.length; i++) {
        while (allLeaves[i].t - allLeaves[j].t >= 20000) j++;
        maxIn20 = Math.max(maxIn20, i - j + 1);
    }
    return { per: out, maxIn20, maxHungerOut, log: sys.getLog() };
}
