/**
 * Room dormancy (room preload slice S3a, plan sections 5, 7 and 15).
 *
 * A previewed room is built whole (core/rooms.js loadRoomOnce with { preview: true }) but must not
 * act and must not be seen. This module owns that state. It is attached to window and imported only
 * from core/game.js; no engine module imports it (a static import would need a copy-list entry in
 * every test harness under test/js). Callers reach it as `window.roomDormancy?.fn?.()`.
 *
 * Hiding uses a camera filter, not `visible = false`: `cameraFilter |= camera.id` makes Phaser's
 * willRender() false, so the object is skipped by drawing and by input hit-tests, and the game's
 * own `visible` flags (revealRoom, lighting, hidden props) are untouched.
 *
 * An object belongs to the room that owns its point (window.roomOwnsPoint). It is filtered while
 * that room is dormant. Doors are the exception: a door is shown when either side is awake, so the
 * door between the awake room and a preview stays visible. Objects that sit within DOOR_KEEP_PX of
 * such a door (toppers, statics, the sloped-door square and cut) are kept with it.
 *
 * Wake seams (called by S3b and by endBuild): wake(roomId), wakeOnLoad(roomId, { by }),
 * requestWake(roomId). Nothing here runs the first-entry handshake or sends room_entered.
 */

export const DOOR_KEEP_PX = 72;
const TILE_PX = 32;

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function createRoomDormancy({ win = (typeof window !== 'undefined' ? window : {}) } = {}) {
    const dormant = new Set();
    const building = new Set();
    const pendingWake = new Set();
    const deferredReconcile = new Map();   // roomId -> roomData whose reconcile waits for wake
    const adopted = new Map();             // roomId -> Set of objects tracked for discardRoom
    const filtered = new Map();            // obj -> { room, had }
    const columned = new Map();            // tile layer of a sleeping room -> its own cullCallback (see syncSeamColumns)
    const queue = [];                      // objects added to the scene since the last sweep
    let hooked = null;                     // the scene the addedtoscene hook is on
    let stats = { sweeps: 0, hidden: 0, woken: 0, sweepMs: 0 };

    const rooms = () => win.rooms || {};
    const scene = () => win.game?.scene?.scenes?.[0] || (win.game?.cameras ? win.game : null);
    const camId = () => scene()?.cameras?.main?.id || 0;

    const isLoaded = (id) => !!rooms()[id];
    const isDormant = (id) => dormant.has(id);
    const isBuilding = (id) => building.has(id);
    const isAwake = (id) => isLoaded(id) && !dormant.has(id) && !building.has(id);
    /** Awake and really there: a preview build that failed stays in `rooms`, empty, until a normal load replaces it. */
    const isShown = (id) => isAwake(id) && !rooms()[id].buildFailed;

    function ownerRoom(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || typeof win.roomOwnsPoint !== 'function') return null;
        // Stacked rooms share two rows (the south room's back wall), so a point can have two owners. An awake one
        // wins whatever order they were built in: a sleeping room must not hide the awake room's things.
        let first = null;
        for (const id of Object.keys(rooms())) {
            if (!win.roomOwnsPoint(id, x, y)) continue;
            if (!dormant.has(id)) return id;
            first = first || id;
        }
        return first;
    }

    // ----- NPC side ------------------------------------------------------------------------------

    const npcOf = (npcId) => win.npcManager?.getNPC?.(npcId) || win.npcManager?.npcs?.get?.(npcId) || null;

    /** Phone-type NPCs and NPCs that opt in with runWhilePreviewed are never dormant (plan 15). */
    function npcRunsWhileDormant(npc) {
        if (!npc) return true;
        if (npc.npcType === 'phone') return true;
        if (npc.runWhilePreviewed === true) return true;
        return win.gameScenario?.runWhilePreviewed === true;
    }
    /** True while the NPC's room is dormant and the NPC is not exempt. Unknown NPCs are not dormant. */
    function isNpcDormant(npcId) {
        if (!dormant.size) return false;
        const npc = typeof npcId === 'object' && npcId ? npcId : npcOf(npcId);
        if (!npc || !dormant.has(npc.roomId)) return false;
        return !npcRunsWhileDormant(npc);
    }
    /** For timers set at registration: the room is dormant or being built for preview. */
    function isNpcHeld(npc) {
        if (!npc || !(dormant.has(npc.roomId) || building.has(npc.roomId))) return false;
        return !(npc.runWhilePreviewed === true || win.gameScenario?.runWhilePreviewed === true);
    }

    // ----- filtering -----------------------------------------------------------------------------

    function hide(obj, room, door) {
        const cam = camId();
        if (!cam || !obj || filtered.has(obj) || typeof obj.cameraFilter !== 'number') return false;
        const had = (obj.cameraFilter & cam) !== 0;
        if (!had) obj.cameraFilter |= cam;
        filtered.set(obj, { room, had, door: door || null });
        stats.hidden += 1;
        return true;
    }
    function show(obj) {
        const rec = filtered.get(obj);
        if (!rec) return;
        filtered.delete(obj);
        if (!rec.had && obj && typeof obj.cameraFilter === 'number') obj.cameraFilter &= ~camId();
    }
    /** Does this record still want the object hidden? */
    function stillFiltered(rec) {
        if (rec.door) return !(isShown(rec.door.a) || isShown(rec.door.b));
        return dormant.has(rec.room);
    }
    function reevaluate() {
        for (const [obj, rec] of [...filtered]) {
            if (!obj || ('scene' in obj && obj.scene == null)) { filtered.delete(obj); continue; }   // destroyed
            if (!stillFiltered(rec)) show(obj);
        }
    }

    function keptDoors() {
        const out = [];
        for (const r of Object.values(rooms())) {
            for (const d of r?.doorSprites || []) {
                const p = d?.doorProperties;
                if (p && (isAwake(p.roomId) || isAwake(p.connectedRoom))) out.push(d);
            }
        }
        return out;
    }
    const nearAny = (list, x, y) => list.some(d => Math.abs(d.x - x) <= DOOR_KEEP_PX && Math.abs(d.y - y) <= DOOR_KEEP_PX);

    /** Decide one object found by a scan or the added-to-scene queue. Returns true if it was hidden. */
    function classify(obj, kept) {
        if (!obj || filtered.has(obj) || columned.has(obj) || !obj.active && obj.active !== undefined) return false;
        if (obj === win.player || obj.isPlayer === true) return false;
        // A container's child (bubble text, icon parts) has x, y relative to the container, not a
        // world point; the container is classified on its own and hides its children with it
        if (obj.parentContainer) return false;
        if (obj.scrollFactorX === 0 && obj.scrollFactorY === 0) return false;   // HUD and overlays
        // Drawn over every room, whatever its x, y (the light map's is its top-left corner on screen): hiding it
        // with the room under that corner took the darkness off the whole game until that room woke
        if (obj.sceneWide === true) return false;
        // An object that names its room (outdoor surround scenery) goes with that room only: scenery often starts
        // over a neighbour's rect, and must not sleep with that neighbour
        if (obj.dormancyRoom) return dormant.has(obj.dormancyRoom) ? hide(obj, obj.dormancyRoom) : false;
        // doorPart: a sloped doorway's wall pieces (doors.js), which belong to both rooms like the door itself
        const p = obj.doorProperties || obj.doorPart;
        if (p) {
            const a = p.roomId, b = p.connectedRoom;
            if (isShown(a) || isShown(b)) return false;
            if (dormant.has(a) || dormant.has(b)) return hide(obj, dormant.has(a) ? a : b, { a, b });
            return false;
        }
        if (obj.npcId) {
            const npc = npcOf(obj.npcId);
            const rid = npc?.roomId;
            return rid && dormant.has(rid) ? hide(obj, rid) : false;
        }
        const rid = ownerRoom(obj.x, obj.y);
        if (!rid || !dormant.has(rid)) return false;
        // Door parts ride with a kept door; anything the player could click does not (S3a R1 m3, partial:
        // non-clickable overlays near a door are still kept until door parts carry an explicit tag)
        const clickable = !!obj.scenarioData || !!obj.interactable || obj.input?.enabled === true;
        if (kept && kept.length && !clickable && nearAny(kept, obj.x, obj.y)) return false;
        return hide(obj, rid);
    }

    function scanAll() {
        const sc = scene();
        const list = sc?.children?.list || [];
        const kept = keptDoors();
        for (const obj of list) classify(obj, kept);
    }

    /** Hook for objects created later (late NPC sprites, effects). Cheap while nothing is dormant. */
    function onAdded(obj) { if (dormant.size) queue.push(obj); }
    function hook() {
        const sc = scene();
        const ev = sc?.sys?.events || sc?.events;
        if (!ev || hooked === sc) return;
        hooked = sc;
        ev.on('addedtoscene', onAdded);
        ev.on('update', () => sweep());
    }
    function sweep() {
        if (!queue.length || !dormant.size) { queue.length = 0; return 0; }
        const t0 = nowMs();
        const kept = keptDoors();
        let n = 0;
        for (const obj of queue.splice(0)) if (classify(obj, kept)) n += 1;
        stats.sweeps += 1;
        stats.sweepMs += nowMs() - t0;
        return n;
    }

    // ----- the shared wall column of a sleeping west room ----------------------------------------

    /**
     * Two side-by-side rooms share a wall column and only the west room paints it (utils/room-stacking.js). While the
     * west room sleeps that column would be black beside an awake east room, so its tile layers go on drawing those
     * tiles and nothing else. Picture only: the room stays asleep, and its last column is wall.
     */
    function syncSeamColumns() {
        for (const id of dormant) {
            if (building.has(id)) continue;
            const room = rooms()[id];
            const rows = sharedRows(id);
            const col = Math.round((room?.map?.widthInPixels ?? 0) / TILE_PX) - 1;
            for (const layer of Object.values(room?.layers || {})) {
                if (typeof layer?.getTileAt !== 'function') continue;   // a backdrop image
                if (!rows.length) {
                    if (wholeLayer(layer)) hide(layer, id);
                    continue;
                }
                if (!columned.has(layer)) columned.set(layer, layer.cullCallback);
                // Phaser asks this for the tiles to draw each frame; read live, as a door can take a tile away
                layer.cullCallback = () => rows.map(r => layer.getTileAt(col, r)).filter(t => t && t.visible && t.alpha !== 0);
                show(layer);
            }
        }
    }
    /** Rows of the room's last column that an awake room to its east shares. */
    function sharedRows(id) {
        const out = new Set();
        for (const p of win.seamPairsForRoom?.(id) || []) {
            if (p.westId !== id || !isShown(p.eastId)) continue;
            const dy = Math.round((rooms()[p.eastId].position.y - rooms()[id].position.y) / TILE_PX);
            for (const r of p.rows) out.add(r + dy);
        }
        return [...out];
    }
    /** The layer draws all its tiles again. True if it was drawing only the column. */
    function wholeLayer(layer) {
        if (!columned.has(layer)) return false;
        layer.cullCallback = columned.get(layer);
        return columned.delete(layer);
    }
    /** A room was built (rooms.js): awake doorways and shared columns of sleeping neighbours show beside it. */
    function onRoomLoaded() {
        if (!dormant.size) return;
        reevaluate();
        syncSeamColumns();
    }

    // ----- build lifecycle -----------------------------------------------------------------------

    function beginBuild(roomId) {
        building.add(roomId);
        dormant.add(roomId);
        if (!adopted.has(roomId)) adopted.set(roomId, new Set());
        hook();
        return true;
    }
    /** Explicitly claim an object for a room (layers, backdrop, sync-helper sprites). */
    function adopt(obj, roomId) {
        if (!obj) return false;
        if (!adopted.has(roomId)) adopted.set(roomId, new Set());
        adopted.get(roomId).add(obj);
        if (dormant.has(roomId)) return hide(obj, roomId);
        return false;
    }
    function openDoorToAwake(roomId) {
        for (const d of rooms()[roomId]?.doorSprites || []) {
            const p = d?.doorProperties;
            if (!p || !p.open) continue;
            const other = p.roomId === roomId ? p.connectedRoom : p.roomId;
            if (isAwake(other)) return true;
        }
        return false;
    }
    /**
     * End of the build tail (one synchronous task after createRoom, so no frame has drawn yet):
     * hide the room's objects, or wake the room at once if a wake was asked for while it built or a
     * door to an awake room is already open (R3 M3).
     */
    function endBuild(roomId) {
        if (!building.has(roomId)) return false;
        const room = rooms()[roomId];
        if (!room || room.buildFailed) {
            // A failed build (rooms.js marks it before calling here) leaves nothing dormant, building or
            // pending: a half-built room's sprites come down, and a normal load of the room starts clean (M6)
            discardRoom(roomId);
            return false;
        }
        building.delete(roomId);
        const shouldWake = pendingWake.has(roomId) || openDoorToAwake(roomId);
        if (shouldWake) {
            pendingWake.delete(roomId);
            dormant.delete(roomId);
            delete room.dormant;
            win.roomPreload?.clearDormant?.(roomId);
            win.roomPreload?.bumpReach?.();
            // Objects the addedtoscene queue hid during the build come back
            reevaluate();
            syncSeamColumns();
            if (deferredReconcile.has(roomId)) runReconcile(roomId);
            stats.woken += 1;
            win.lightingSystem?.redrawNow?.();
            try { win.npcManager?.onRoomWoken?.(roomId, { by: 'door' }); } catch (e) { console.error('onRoomWoken failed:', e); }
            try { win.npcNeedsSystem?.onRoomWoken?.(roomId); } catch (e) { console.error('needs onRoomWoken failed:', e); }
            try { win.roomWake?.afterWake?.(roomId); } catch (e) { console.error('afterWake failed:', e); }
            return true;
        }
        room.dormant = true;
        const a = adopted.get(roomId);
        for (const layer of Object.values(room.layers || {})) { a.add(layer); hide(layer, roomId); }
        for (const obj of Object.values(room.objects || {})) { a.add(obj); hide(obj, roomId); }
        scanAll();
        syncSeamColumns();
        return false;
    }

    function runReconcile(roomId) {
        const data = deferredReconcile.get(roomId);
        deferredReconcile.delete(roomId);
        if (!data) return;
        try { win.objectivesManager?.reconcileRoomObjects?.(data); } catch (e) { console.warn('Objects reconcile failed:', e); }
    }
    /** createRoom asks before reconciling: true means "do it later, at wake" (no unlock_object from a preview). */
    function deferReconcile(roomId, roomData) {
        if (!(building.has(roomId) && dormant.has(roomId))) return false;
        deferredReconcile.set(roomId, roomData);
        return true;
    }

    // ----- wake ----------------------------------------------------------------------------------

    /**
     * Wake a dormant room: unfilter its objects, replay what its NPCs held, and let the room's
     * readers see it as awake. Does NOT send room_entered or run a handshake (S3b).
     */
    function wake(roomId, { by = 'door' } = {}) {
        if (building.has(roomId)) { pendingWake.add(roomId); return false; }
        if (!dormant.has(roomId)) return false;
        dormant.delete(roomId);
        const room = rooms()[roomId];
        if (room) delete room.dormant;
        win.roomPreload?.clearDormant?.(roomId);
        win.roomPreload?.bumpReach?.();
        reevaluate();
        for (const layer of Object.values(room?.layers || {})) wholeLayer(layer);
        syncSeamColumns();
        runReconcile(roomId);
        stats.woken += 1;
        try { win.npcManager?.onRoomWoken?.(roomId, { by }); } catch (e) { console.error('onRoomWoken failed:', e); }
        try { win.npcNeedsSystem?.onRoomWoken?.(roomId); } catch (e) { console.error('needs onRoomWoken failed:', e); }
        try { win.roomWake?.afterWake?.(roomId); } catch (e) { console.error('afterWake failed:', e); }
        // Lighting keeps its state machine while a room sleeps (plan 5.2), so there is nothing to catch up but the picture:
        // the map has no darkness for this room until its next redraw
        win.lightingSystem?.redrawNow?.();
        return true;
    }
    /** A load joined this room's preview (rooms.js). `by` is 'player' or 'npc'. */
    function wakeOnLoad(roomId, { by = 'player' } = {}) {
        if (by === 'npc') return false;   // an NPC opening a door does not wake a room; its door opening does (S3b)
        return wake(roomId, { by });
    }
    function requestWake(roomId) { return building.has(roomId) ? (pendingWake.add(roomId), true) : wake(roomId); }

    /** Take down everything a failed half-built room made (S2 R2 n1). rooms[roomId] still exists. */
    function discardRoom(roomId) {
        const room = rooms()[roomId];
        const doomed = new Set(adopted.get(roomId) || []);
        for (const l of Object.values(room?.layers || {})) doomed.add(l);
        for (const o of Object.values(room?.objects || {})) doomed.add(o);
        for (const d of room?.doorSprites || []) doomed.add(d);
        for (const s of room?.npcSprites || []) doomed.add(s);
        for (const [obj, rec] of filtered) if (rec.room === roomId && !obj.doorPart) doomed.add(obj);   // a doorPart is the other room's too
        const sc = scene();
        const colliders = sc?.physics?.world?.colliders;
        // A door sprite that held a shared doorway gives it back to a live twin in another room, before it is destroyed
        const others = { ...rooms() };
        delete others[roomId];
        for (const d of room?.doorSprites || []) {
            try { win.restoreSuppressedTwin?.(d, others); } catch (e) { /* optional */ }
        }
        for (const obj of doomed) {
            if (!obj) continue;
            filtered.delete(obj);
            columned.delete(obj);
            try {
                if (obj.npcId) { win.npcCombat?.cancelAttack?.(obj.npcId, 'phase'); win.npcCombat?.clearHold?.(obj.npcId); }
                if (colliders?.getActive) for (const c of colliders.getActive()) if (c.object1 === obj || c.object2 === obj) colliders.remove(c);
                obj.destroy?.();
            } catch (e) { /* already gone */ }
        }
        try { win.pathfindingManager?.removeRoom?.(roomId); } catch (e) { /* optional */ }
        try { win.lightingSystem?.unregisterRoom?.(roomId); } catch (e) { /* optional */ }
        // Its NPCs lost their sprites: forget their holds and registrations so a normal load starts them clean (R2 N3)
        try { win.npcManager?.discardRoomNpcs?.(roomId); } catch (e) { /* optional */ }
        adopted.delete(roomId);
        dormant.delete(roomId);
        building.delete(roomId);
        pendingWake.delete(roomId);
        deferredReconcile.delete(roomId);
        syncSeamColumns();   // a sleeping room to its west has no awake neighbour now
        return doomed.size;
    }

    /**
     * A preview build gave up before or without finishing (the room was loaded some other way while it waited,
     * or the game was reset): leave no trace of the attempt. Nothing is destroyed; a room that exists keeps
     * its objects, and anything the queue hid for this room is shown again.
     */
    function abort(roomId) {
        building.delete(roomId);
        dormant.delete(roomId);
        pendingWake.delete(roomId);
        deferredReconcile.delete(roomId);
        adopted.delete(roomId);
        const room = rooms()[roomId];
        if (room) delete room.dormant;
        win.roomPreload?.clearDormant?.(roomId);
        reevaluate();
        for (const layer of Object.values(room?.layers || {})) wholeLayer(layer);
        syncSeamColumns();
        // The room is being loaded some other way, so its NPCs are awake: the timers and openers they held start
        // now (a normal load finds them registered and would not start them itself, R2 N3). Nothing held: a no-op.
        try { win.npcManager?.onRoomWoken?.(roomId, { by: 'abort' }); } catch (e) { console.error('onRoomWoken failed:', e); }
    }

    function reset() {
        dormant.clear(); building.clear(); pendingWake.clear(); deferredReconcile.clear();
        adopted.clear(); filtered.clear(); columned.clear(); queue.length = 0;
        // Held openers and timers of the last run must not replay into the next one (S3a R1 m8)
        try { win.npcManager?.clearDormancyHolds?.(); } catch (e) { /* optional */ }
        stats = { sweeps: 0, hidden: 0, woken: 0, sweepMs: 0 };
    }

    return {
        isDormant, isBuilding, isNpcDormant, isNpcHeld, isAwake,
        dormantRooms: () => [...dormant],
        beginBuild, endBuild, adopt, wake, wakeOnLoad, requestWake, discardRoom, abort, deferReconcile,
        sweep, reset,
        onRoomLoaded,
        isFiltered: (obj) => filtered.has(obj),
        stats: () => ({ ...stats, filtered: filtered.size, dormant: dormant.size })
    };
}

if (typeof window !== 'undefined') {
    window.roomDormancy = createRoomDormancy({ win: window });
}
