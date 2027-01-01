/**
 * Room preload: the client planner and loader helpers (ROOM_PRELOAD_PLAN 4, slice S2).
 *
 * Preload builds rooms the player has not entered yet, so NPCs that need them (a kitchen, a printer
 * room) can act there whatever order the player walked in. It is OFF by default. Two switches, read once:
 *   enabled(): preview builds and dormancy work. ?nopreload=1 off; else ?preload=1, the scenario's
 *              `roomPreload: true` or `outdoorLoadAhead: true` on; else off.
 *   plans():   the whole-map planner runs too. The same without `outdoorLoadAhead`, which only
 *              previews the areas behind outdoor doorways (core/rooms.js previewOutdoorDoorways).
 *
 * This module is pure state plus small schedulers and has no imports. It sets `window.roomPreload`;
 * only core/game.js imports it. Core files (rooms.js) reach it as `window.roomPreload?.`, so test
 * harnesses that copy rooms.js need no copy-list change.
 *
 * S2 wires no callers: nothing calls `previewFrom` at boot yet. Callers must check
 * `window.roomPreload?.enabled?.()`: the object is always installed (plan 4.1 said not even installed). Dormancy (the camera filter) is S3a;
 * `window.roomDormancy?.beginBuild/endBuild` are the seams rooms.js calls (beginBuild before the
 * room's NPCs register, ROOM_PRELOAD_R3 M2).
 */

export const ROOM_CAP = 20;        // rooms per plan, before any fetch
export const COST_CAP = 160;       // soft cap read from payloads as they arrive
export const IDLE_TIMEOUT_MS = 250;
export const IDLE_FALLBACK_MS = 50;

/**
 * ?nopreload=1, then ?preload=1, then scenario.roomPreload or outdoorLoadAhead === true, else off.
 * The URL switch only counts when `overrideAllowed` (the server honours it outside production only, S2 R1 m7).
 */
export function resolveEnabled(search, scenario, overrideAllowed = true) {
    const q = new URLSearchParams(search || '');
    if (q.get('nopreload') === '1') return false;
    return resolvePlans(search, scenario, overrideAllowed) || scenario?.outdoorLoadAhead === true;
}

/** Whether the whole-map planner runs: ?nopreload=1, then ?preload=1, then scenario.roomPreload === true. */
export function resolvePlans(search, scenario, overrideAllowed = true) {
    const q = new URLSearchParams(search || '');
    if (q.get('nopreload') === '1') return false;
    if (overrideAllowed && q.get('preload') === '1') return true;
    return scenario?.roomPreload === true;
}

/** True when preview requests should carry preload=1 (the non-production server override). */
export function resolveForced(search, overrideAllowed = true) {
    const q = new URLSearchParams(search || '');
    return overrideAllowed && q.get('nopreload') !== '1' && q.get('preload') === '1';
}

/** Undirected adjacency over scenario.rooms: the server follows a connection from either end. */
function adjacency(scenario) {
    const rooms = scenario?.rooms || {};
    const adj = new Map();
    const link = (a, b) => {
        if (!adj.has(a)) adj.set(a, new Set());
        adj.get(a).add(b);
    };
    for (const [id, room] of Object.entries(rooms)) {
        const conn = room?.connections;
        if (!conn || typeof conn !== 'object') continue;
        for (const v of Object.values(conn)) {
            for (const other of (Array.isArray(v) ? v : [v])) {
                if (typeof other !== 'string' || !rooms[other]) continue;
                link(id, other);
                link(other, id);
            }
        }
    }
    return adj;
}

/**
 * A room the client could ask to preview: in the scenario, no second step, and not locked unless
 * the server has reported it open (`open`: the unlock answer, unlockedRooms, an unlocked door).
 */
function previewable(scenario, id, open) {
    const r = scenario?.rooms?.[id];
    if (!r || typeof r !== 'object') return false;
    if (r.secondStep) return false;
    return r.locked !== true || !!open?.has?.(id);
}

/** Rooms the client knows to be open: gameState.unlockedRooms and rooms with an unlocked door to them. */
export function openRoomsFrom(win) {
    const open = new Set(win?.gameState?.unlockedRooms || []);
    for (const r of Object.values(win?.rooms || {})) {
        for (const d of (r && r.doorSprites) || []) {
            const p = d?.doorProperties;
            if (p?.connectedRoom && p.locked === false) open.add(p.connectedRoom);
        }
    }
    return open;
}

/**
 * Rooms to preview, nearest first, ties by room id, at most `cap`. Breadth-first from every awake
 * room, following connections both ways, over rooms that are not locked (unless `open` says the
 * server reported them open) and have no second step. The client cannot see gates (the bootstrap
 * drops doors[]), so the server may still refuse a room: `refused` rooms are walls, and nothing
 * only reachable through them is planned. Rooms already loaded are walked through but not
 * returned; `skip` rooms are walked through and not returned either.
 */
export function planPreview(fromRoomIds, scenario, loadedRooms, { cap = ROOM_CAP, refused, open, skip } = {}) {
    const loaded = loadedRooms || {};
    const isLoaded = (id) => (loaded instanceof Set ? loaded.has(id) : Object.prototype.hasOwnProperty.call(loaded, id));
    const adj = adjacency(scenario);
    const dist = new Map();
    let frontier = [];
    for (const id of [...new Set(fromRoomIds || [])].sort()) {
        if (!dist.has(id)) { dist.set(id, 0); frontier.push(id); }
    }
    while (frontier.length) {
        const next = [];
        for (const id of frontier) {
            for (const other of adj.get(id) || []) {
                if (dist.has(other) || refused?.has?.(other) || !previewable(scenario, other, open)) continue;
                dist.set(other, dist.get(id) + 1);
                next.push(other);
            }
        }
        frontier = next;
    }
    const out = [...dist.entries()]
        .filter(([id, d]) => d > 0 && !isLoaded(id) && !skip?.has?.(id))
        .sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
        .map(([id]) => id);
    return out.slice(0, cap);
}

/** 4 + objects + 2 per NPC, from a room payload (top-level `objects` and `npcs`). */
export function roomCost(roomData) {
    const objs = Array.isArray(roomData?.objects) ? roomData.objects.length : 0;
    const npcs = Array.isArray(roomData?.npcs) ? roomData.npcs.length : 0;
    return 4 + objs + 2 * npcs;
}

/**
 * Build slots: one build at a time, one per idle callback, never while a player load is in flight.
 * `acquire(busy, roomId)` resolves to a release function. A promoted room (a player joined its
 * preview) goes to the head of the queue and is granted on the next microtask once the slot is
 * free, with no idle wait and no busy check. Injectable clocks and scheduler for tests.
 */
export function createPacer({ isBusy = () => false, schedule, now = () => Date.now() } = {}) {
    const sched = schedule || ((fn) => {
        if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS });
        else setTimeout(fn, IDLE_FALLBACK_MS);
    });
    const waiting = [];
    let held = false;
    let armed = false;
    let gen = 0;            // bumped by reset(): a release from before it must not free a later hold
    const stats = { builds: 0, buildMs: [], longestMs: 0, deferredForPlayer: 0, byRoom: {}, fetchMs: {} };

    function grant() {
        const entry = waiting.shift();
        held = true;
        const t0 = now();
        const myGen = gen;
        let released = false;   // a stale release must not free a later build's hold
        entry.resolve(() => {
            if (released || !held || myGen !== gen) return;
            released = true;
            held = false;
            const ms = now() - t0;
            stats.builds += 1;
            stats.buildMs.push(ms);
            if (ms > stats.longestMs) stats.longestMs = ms;
            if (waiting[0]?.urgent) kick(); else arm();
        });
    }
    function kick() {
        queueMicrotask(() => { if (!held && waiting[0]?.urgent) grant(); });
    }
    function arm() {
        if (armed || held || !waiting.length) return;
        armed = true;
        sched(() => {
            armed = false;
            if (held || !waiting.length) return;
            const next = waiting[0];
            if (!next.urgent && (isBusy() || next.isBusy?.())) { stats.deferredForPlayer += 1; arm(); return; }
            grant();
        });
    }
    return {
        stats,
        acquire(busy, roomId, { urgent = false } = {}) {
            return new Promise((resolve) => {
                const entry = { resolve, isBusy: busy, roomId, urgent };
                if (urgent) waiting.unshift(entry); else waiting.push(entry);
                if (urgent) kick(); else arm();
            });
        },
        /** Move a waiting room to the head of the queue; true if it was waiting. */
        promote(roomId) {
            const i = waiting.findIndex(e => e.roomId === roomId);
            if (i < 0) return false;
            const [entry] = waiting.splice(i, 1);
            entry.urgent = true;
            waiting.unshift(entry);
            kick();
            return true;
        },
        /**
         * New game (S2 R2 n4): free the slot and let every waiter go with a stale release, so a
         * preview from the old game never builds into the new game's rooms. The waiter checks
         * `release.stale` and returns without building.
         */
        reset() {
            gen += 1;
            held = false;
            armed = false;
            const dropped = waiting.splice(0);
            for (const e of dropped) {
                const rel = () => {};
                rel.stale = true;
                e.resolve(rel);
            }
        },
        get pending() { return waiting.length; },
        get held() { return held; }
    };
}

/** Preview refusals, keyed on a reach generation the client bumps when a room wakes or unlocks. */
export function createReachMemo() {
    let gen = 0;
    const refused = new Map(); // roomId -> generation at refusal
    return {
        generation() { return gen; },
        bump() { gen += 1; },
        /** Remember a refusal read at `at` (the generation before the request); stale ones are dropped. */
        note(roomId, at = gen) {
            if (at !== gen) return false;
            const fresh = !this.has(roomId);
            refused.set(roomId, gen);
            return fresh;
        },
        has(roomId) { return refused.get(roomId) === gen; },
        get size() { return refused.size; }
    };
}

/** Build the API object. Everything stateful lives inside, so tests make a fresh one. */
export function createRoomPreload({ win = (typeof window !== 'undefined' ? window : {}), pacerOptions } = {}) {
    let cfg = null;
    let memo = createReachMemo();
    const previewing = new Set();   // M2: flags live here until the room is built, then are copied
    const dormant = new Set();
    const unpromoted = new Set();
    const urgent = new Set();       // a player joined this room's preview (S2 R1 m3)
    const failed = new Set();       // a build threw part-way (S2 R1 m2)
    const costs = new Map();
    const timing = { firstRequestAt: null, lastPreviewAt: null, previews: 0 };
    let running = null;
    let rerun = null;               // start rooms asked for while a run was in progress (m5)
    let epoch = 0;

    const pacer = createPacer(pacerOptions || {});

    /** The URL switch counts only where the server honours it: outside production (testBridge). */
    const overrideAllowed = () => win.breakEscapeConfig?.testBridge === true;

    function init({ search, scenario, overrideAllowed: allowed } = {}) {
        const s = search !== undefined ? search : (win.location?.search || '');
        const sc = scenario !== undefined ? scenario : win.gameScenario;
        const ok = allowed !== undefined ? allowed : overrideAllowed();
        cfg = { enabled: resolveEnabled(s, sc, ok), plans: resolvePlans(s, sc, ok), forced: resolveForced(s, ok) };
        return cfg;
    }
    const read = () => cfg || init();

    /** A new game or scenario: forget everything and read the switch again (initializeRooms calls it). */
    function reset() {
        epoch += 1;
        memo = createReachMemo();
        for (const set of [previewing, dormant, unpromoted, urgent, failed]) set.clear();
        costs.clear();
        pacer.reset();
        timing.firstRequestAt = null; timing.lastPreviewAt = null; timing.previews = 0;
        pacer.stats.byRoom = {}; pacer.stats.fetchMs = {};
        running = null;
        rerun = null;
        return init();
    }

    const api = {
        init,
        reset,
        enabled: () => read().enabled,
        plans: () => read().plans,
        forced: () => read().forced,
        reachGeneration: () => memo.generation(),
        bumpReach: () => memo.bump(),
        noteRefusal: (roomId, at) => memo.note(roomId, at),
        isRefused: (roomId) => memo.has(roomId),
        acquireBuildSlot: (isBusy, roomId) => pacer.acquire(isBusy, roomId, { urgent: urgent.has(roomId) }),
        /**
         * A player load joined this room's preview: build it next, without the idle wait or the busy
         * check. Only the player's own join may do this (S2 R2 n5): an NPC opening a door passes
         * `{ byPlayer: false }` and keeps its place in the queue, so it never preempts a transition.
         */
        promoteBuild(roomId, { byPlayer = true } = {}) {
            if (!byPlayer) return false;
            urgent.add(roomId);
            return pacer.promote(roomId);
        },
        isUrgent: (roomId) => urgent.has(roomId),
        pacerStats: () => pacer.stats,
        slotHeld: () => pacer.held,
        /** In-slot (main-thread) milliseconds for one room, and the network milliseconds before it. */
        noteBuildMs(roomId, ms) { pacer.stats.byRoom[roomId] = ms; },
        noteFetchMs(roomId, ms) { pacer.stats.fetchMs[roomId] = ms; },
        timing,
        planPreview,
        roomCost,

        /** Flags for a room being previewed; kept in sets, never on rooms[id] before it is built. */
        beginPreview(roomId, { promoted = false } = {}) {
            previewing.add(roomId);
            dormant.add(roomId);
            if (!promoted) unpromoted.add(roomId);
            if (timing.firstRequestAt === null) timing.firstRequestAt = Date.now();
        },
        /** After createRoom: mirror the flags onto rooms[id]. */
        copyFlags(roomId, room) {
            if (!room) return;
            if (dormant.has(roomId)) room.dormant = true;
            if (unpromoted.has(roomId)) room.unpromoted = true;
        },
        endPreview(roomId) {
            previewing.delete(roomId);
            timing.previews += 1;
            timing.lastPreviewAt = Date.now();
        },
        abandonPreview(roomId) {
            previewing.delete(roomId);
            dormant.delete(roomId);
            unpromoted.delete(roomId);
            urgent.delete(roomId);
        },
        /** A build threw after rooms[id] existed: the room is half-built and must not be woken. */
        markFailed(roomId, room) {
            failed.add(roomId);
            if (room) room.buildFailed = true;
            api.endPreview(roomId);
        },
        isFailed: (roomId) => failed.has(roomId),
        /** Wake and promotion (S3a/S3b call these). */
        clearDormant(roomId) { dormant.delete(roomId); },
        clearUnpromoted(roomId) { unpromoted.delete(roomId); },
        /**
         * A server answer for a door to `roomId` (the player's handshake or an NPC opener, S3b). A preview answer
         * leaves the room unpromoted; a real one clears it, and the cached unlock answer for the room goes stale
         * (so the next load asks the server afresh instead of reusing the preview payload).
         */
        noteHandshake(roomId, resp) {
            if (!roomId || !resp) return;
            if (resp.preview === true) { if (resp.promoted !== true) unpromoted.add(roomId); return; }
            if (resp.success === false) return;
            unpromoted.delete(roomId);
            try {
                const r = win.rooms?.[roomId];
                if (r) delete r.unpromoted;
                win.roomDataCache?.delete?.(roomId);
            } catch (e) { /* cache absent */ }
        },
        isPreviewing: (roomId) => previewing.has(roomId),
        isDormant: (roomId) => dormant.has(roomId),
        isUnpromoted: (roomId) => unpromoted.has(roomId),
        /**
         * A route NPC's own preview ask (npc-behavior.js) sits outside previewFrom, so it checks the same caps:
         * rooms held or being built under ROOM_CAP, summed payload cost under COST_CAP.
         */
        routeBudgetOpen() {
            let cost = 0;
            for (const c of costs.values()) cost += c;
            return new Set([...dormant, ...previewing]).size < ROOM_CAP && cost < COST_CAP;
        },
        /** Outdoor doorways: only rooms still asleep or being built count (a woken room is one the walk loads anyway). */
        doorwayBudgetOpen() {
            return new Set([...dormant, ...previewing]).size < ROOM_CAP;
        },
        notePayload(roomId, roomData) { costs.set(roomId, roomCost(roomData)); },
        costOf: (roomId) => costs.get(roomId) || 0,

        /**
         * Plan from `fromRoomIds` and load each room with `load(id)` (the caller passes
         * loadRoom(id, { preview: true })), one at a time, nearest first. Stops once the running
         * cost reaches COST_CAP; the room that crosses it is kept. A room the server refuses is a
         * wall: the list is re-planned without it, so nothing only reachable through it is asked for.
         * A throw in one room is logged and the plan goes on. Path-grid rebuilds that previews cause
         * are batched. A call made while a run is in progress queues a rerun from the merged start
         * rooms. Does nothing unless plans() says the planner runs.
         */
        previewFrom(fromRoomIds, { scenario = win.gameScenario, load, pathfinding = win.pathfindingManager, costCap = COST_CAP, cap = ROOM_CAP } = {}) {
            if (!read().plans || typeof load !== 'function') return Promise.resolve({ planned: [], loaded: [], cost: 0 });
            if (running) {
                rerun = new Set([...(rerun || []), ...(fromRoomIds || [])]);
                return running;
            }
            const myEpoch = epoch;
            const planned = [];
            const done = [];
            let cost = 0;
            const starts = new Set(fromRoomIds || []);
            const thisRun = (async () => {
                await null; // `running` is set before the first load starts, so a call made from inside one joins
                pathfinding?.deferRebuilds?.();
                try {
                    for (;;) {
                        const refused = new Set();
                        const attempted = new Set();
                        let asked = 0;
                        while (asked < cap && cost < costCap && myEpoch === epoch) {
                            const next = planPreview([...starts], scenario, win.rooms, { cap: 1, refused, skip: attempted, open: openRoomsFrom(win) })[0];
                            if (next === undefined) break;
                            attempted.add(next);
                            planned.push(next);
                            try {
                                await load(next);
                            } catch (e) {
                                console.error(`Room preload: ${next} failed to build:`, e);
                                continue;
                            }
                            asked += 1;
                            if (win.rooms?.[next] && !win.rooms[next].buildFailed && !failed.has(next)) { done.push(next); cost += api.costOf(next); }
                            else if (memo.has(next)) { refused.add(next); asked -= 1; }
                        }
                        if (!rerun || myEpoch !== epoch) break;
                        for (const id of rerun) starts.add(id);
                        rerun = null;
                    }
                } finally {
                    pathfinding?.flushRebuilds?.();
                    if (myEpoch === epoch) running = null;
                }
                return { planned, loaded: done, cost };
            })();
            running = thisRun;
            return thisRun;
        }
    };
    return api;
}

if (typeof window !== 'undefined') {
    window.roomPreload = createRoomPreload({ win: window });
}
