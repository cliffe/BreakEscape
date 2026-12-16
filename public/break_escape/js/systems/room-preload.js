/**
 * Room preload: the client planner and loader helpers (ROOM_PRELOAD_PLAN 4, slice S2).
 *
 * Preload builds rooms the player has not entered yet, so NPCs that need them (a kitchen, a printer
 * room) can act there whatever order the player walked in. It is OFF by default. Resolution, read
 * once: ?nopreload=1 off; else ?preload=1 on; else the scenario's `roomPreload: true`; else off.
 *
 * This module is pure state plus small schedulers and has no imports. It sets `window.roomPreload`;
 * only core/game.js imports it. Core files (rooms.js) reach it as `window.roomPreload?.`, so test
 * harnesses that copy rooms.js need no copy-list change.
 *
 * S2 wires no callers: nothing calls `previewFrom` at boot yet. Dormancy (the camera filter) is S3a;
 * `window.roomDormancy?.beginBuild/endBuild` are the seams rooms.js calls (beginBuild before the
 * room's NPCs register, ROOM_PRELOAD_R3 M2).
 */

export const ROOM_CAP = 20;        // rooms per plan, before any fetch
export const COST_CAP = 160;       // soft cap read from payloads as they arrive
export const IDLE_TIMEOUT_MS = 250;
export const IDLE_FALLBACK_MS = 50;

/** ?nopreload=1, then ?preload=1, then scenario.roomPreload === true, else off. */
export function resolveEnabled(search, scenario) {
    const q = new URLSearchParams(search || '');
    if (q.get('nopreload') === '1') return false;
    if (q.get('preload') === '1') return true;
    return scenario?.roomPreload === true;
}

/** True when preview requests should carry preload=1 (the non-production server override). */
export function resolveForced(search) {
    const q = new URLSearchParams(search || '');
    return q.get('nopreload') !== '1' && q.get('preload') === '1';
}

function neighbours(room) {
    const out = [];
    const conn = room?.connections;
    if (!conn || typeof conn !== 'object') return out;
    for (const v of Object.values(conn)) {
        if (Array.isArray(v)) out.push(...v);
        else if (typeof v === 'string') out.push(v);
    }
    return out;
}

/** A room the client could ask to preview: in the scenario, not locked, no second step. */
function previewable(scenario, id) {
    const r = scenario?.rooms?.[id];
    if (!r || typeof r !== 'object') return false;
    return r.locked !== true && !r.secondStep;
}

/**
 * Rooms to preview, nearest first, ties by room id, at most `cap`. Breadth-first from every awake
 * room over unlocked, step-free rooms (the server is the authority and may still refuse one, for a
 * gate the bootstrap does not show). Rooms already loaded are walked through but not returned.
 */
export function planPreview(fromRoomIds, scenario, loadedRooms, { cap = ROOM_CAP } = {}) {
    const loaded = loadedRooms || {};
    const isLoaded = (id) => (loaded instanceof Set ? loaded.has(id) : Object.prototype.hasOwnProperty.call(loaded, id));
    const dist = new Map();
    let frontier = [];
    for (const id of [...new Set(fromRoomIds || [])].sort()) {
        if (!dist.has(id)) { dist.set(id, 0); frontier.push(id); }
    }
    while (frontier.length) {
        const next = [];
        for (const id of frontier) {
            for (const other of neighbours(scenario?.rooms?.[id])) {
                if (dist.has(other) || !previewable(scenario, other)) continue;
                dist.set(other, dist.get(id) + 1);
                next.push(other);
            }
        }
        frontier = next;
    }
    const out = [...dist.entries()]
        .filter(([id, d]) => d > 0 && !isLoaded(id))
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
 * `acquire()` resolves to a release function. Injectable clocks and scheduler for tests.
 */
export function createPacer({ isBusy = () => false, schedule, now = () => Date.now() } = {}) {
    const sched = schedule || ((fn) => {
        if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS });
        else setTimeout(fn, IDLE_FALLBACK_MS);
    });
    const waiting = [];
    let held = false;
    let armed = false;
    const stats = { builds: 0, buildMs: [], longestMs: 0, deferredForPlayer: 0 };

    function arm() {
        if (armed || held || !waiting.length) return;
        armed = true;
        sched(() => {
            armed = false;
            if (held || !waiting.length) return;
            const next = waiting[0];
            if (isBusy() || next.isBusy?.()) { stats.deferredForPlayer += 1; arm(); return; }
            held = true;
            const grant = waiting.shift().resolve;
            const t0 = now();
            grant(() => {
                if (!held) return;
                held = false;
                const ms = now() - t0;
                stats.builds += 1;
                stats.buildMs.push(ms);
                if (ms > stats.longestMs) stats.longestMs = ms;
                arm();
            });
        });
    }
    return {
        stats,
        acquire(busy) { return new Promise((resolve) => { waiting.push({ resolve, isBusy: busy }); arm(); }); },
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
    const memo = createReachMemo();
    const previewing = new Set();   // M2: flags live here until the room is built, then are copied
    const dormant = new Set();
    const unpromoted = new Set();
    const costs = new Map();
    const timing = { firstRequestAt: null, lastPreviewAt: null, previews: 0 };
    let running = null;

    const pacer = createPacer(pacerOptions || {});

    function init({ search, scenario } = {}) {
        const s = search !== undefined ? search : (win.location?.search || '');
        const sc = scenario !== undefined ? scenario : win.gameScenario;
        cfg = { enabled: resolveEnabled(s, sc), forced: resolveForced(s) };
        return cfg;
    }
    const read = () => cfg || init();

    const api = {
        init,
        enabled: () => read().enabled,
        forced: () => read().forced,
        reachGeneration: () => memo.generation(),
        bumpReach: () => memo.bump(),
        noteRefusal: (roomId, at) => memo.note(roomId, at),
        isRefused: (roomId) => memo.has(roomId),
        acquireBuildSlot: (isBusy) => pacer.acquire(isBusy),
        pacerStats: () => pacer.stats,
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
        },
        /** Wake and promotion (S3a/S3b call these). */
        clearDormant(roomId) { dormant.delete(roomId); },
        clearUnpromoted(roomId) { unpromoted.delete(roomId); },
        isPreviewing: (roomId) => previewing.has(roomId),
        isDormant: (roomId) => dormant.has(roomId),
        isUnpromoted: (roomId) => unpromoted.has(roomId),
        notePayload(roomId, roomData) { costs.set(roomId, roomCost(roomData)); },
        costOf: (roomId) => costs.get(roomId) || 0,

        /**
         * Plan from `fromRoomIds` and load each room with `load(id)` (the caller passes
         * loadRoom(id, { preview: true })), one at a time, nearest first. Stops once the running
         * cost reaches COST_CAP; the room that crosses it is kept. Path-grid rebuilds are batched.
         * Does nothing when preload is off. Single-flight.
         */
        previewFrom(fromRoomIds, { scenario = win.gameScenario, loadedRooms = win.rooms, load, pathfinding = win.pathfindingManager, costCap = COST_CAP, cap = ROOM_CAP } = {}) {
            if (!read().enabled || typeof load !== 'function') return Promise.resolve({ planned: [], loaded: [], cost: 0 });
            if (running) return running;
            const ids = planPreview(fromRoomIds, scenario, loadedRooms, { cap });
            running = (async () => {
                const done = [];
                let cost = 0;
                pathfinding?.deferRebuilds?.();
                try {
                    for (const id of ids) {
                        if (cost >= costCap) break;
                        if (loadedRooms && loadedRooms[id]) continue;
                        await load(id);
                        cost += api.costOf(id);
                        if (loadedRooms?.[id]) done.push(id);
                    }
                } finally {
                    pathfinding?.flushRebuilds?.();
                    running = null;
                }
                return { planned: ids, loaded: done, cost };
            })();
            return running;
        }
    };
    return api;
}

if (typeof window !== 'undefined') {
    window.roomPreload = createRoomPreload({ win: window });
}
