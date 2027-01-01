/**
 * Room wake and first-entry handshake (room preload S3b, plan sections 3.4, 7 and 16).
 *
 * Wake: a dormant (preview) room comes alive when the player joins it, when a door between it and an awake room
 * opens (by the player or an NPC), or when an NPC walks into it from an awake room. Wake only drops the camera
 * filter and replays held work (room-dormancy.js owns that). Wake never comes from a dormant room.
 *
 * First entry: the first time the player really stands in a room that was previewed without the server having
 * promoted it, the server is asked once. Each attempt has its own timeout (4 s), there is one retry, then a third
 * attempt that is the ordinary player 'unlocked' door POST. The attempts are single-flight per room, a late answer
 * is ignored, and `room_entered` fires once (rooms.js does not set currentPlayerRoom while a handshake is held, so
 * its next per-frame tick fires it exactly once after release). If all three fail the player is let in anyway,
 * `window.firstEntryFailed` is set, a warning is logged, and the next door crossing tries again.
 *
 * Everything here is inert unless `window.roomPreload.enabled()`: the core modules call it with optional chaining.
 */

const HANDSHAKE_TIMEOUT_MS = 4000;
const ATTEMPTS = 3;

export function createFirstEntry({ win = globalThis.window, timeoutMs = HANDSHAKE_TIMEOUT_MS, send, setT, clearT } = {}) {
    const pending = new Map();      // roomId -> { cancelled }
    const failedRooms = new Set();  // rooms that failed all attempts; cleared on the next door crossing
    const stats = { attempts: 0, ok: 0, failed: 0, late: 0, skippedRoute: 0 };
    const setTimer = setT || ((fn, ms) => setTimeout(fn, ms));
    const clearTimer = clearT || ((h) => clearTimeout(h));
    const preload = () => win.roomPreload;

    // Default send: the normal player door handshake, to the room being entered (pseudo-door, as openOutdoorJoin does)
    const doSend = send || ((roomId) => {
        const api = win.ApiClient || win.APIClient;
        return api.unlock('door', roomId, null, 'unlocked');
    });

    function attempt(roomId) {
        stats.attempts += 1;
        return new Promise((resolve) => {
            let done = false;
            const timer = setTimer(() => { if (!done) { done = true; resolve(null); } }, timeoutMs);
            // The server saying no (a 4xx) is told apart from no answer at all, for meet()
            const refusal = (e) => (e?.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429
                ? { success: false, refused: true } : null);
            Promise.resolve().then(() => doSend(roomId)).then((resp) => {
                if (done) { stats.late += 1; return; }   // a late answer after the timeout is ignored for this attempt
                done = true; clearTimer(timer); resolve(resp || null);
            }, (e) => {
                if (done) return;
                done = true; clearTimer(timer); resolve(refusal(e));
            });
        });
    }

    // A handshake answer counts when it is a real unlock (not a preview echo)
    const confirmed = (resp) => !!resp && resp.success !== false && resp.preview !== true;

    // The client-side half of doors.js unlockDoor (what unlockTarget does for a door), minus the opening and the
    // door_unlocked event: the player already walked through. The room is loaded, so no roomData is cached.
    function unlockBookkeeping(roomId) {
        try {
            for (const r of Object.values(win.rooms || {})) {
                for (const d of r?.doorSprites || []) {
                    const p = d?.doorProperties;
                    if (p && p.connectedRoom === roomId && p.locked !== false && !win.doorGates?.isGate?.(d)) p.locked = false;
                }
            }
            (win.ApiClient || win.APIClient)?.clearRoomRefusal?.(roomId);
        } catch (e) { /* bookkeeping only */ }
    }

    const refusedOnce = new Set();  // rooms a 403 already re-ran the handshake for since the player last left
    const refusedMeets = new Set(); // home areas the server said no to for meet(); cleared when the player changes area or a door is unlocked
    let unlocks = 0;                // an answer asked before an unlock is not remembered

    // What a confirmed answer changes on the client
    function promoted(roomId, resp) {
        preload()?.noteHandshake?.(roomId, resp);
        unlockBookkeeping(roomId);
        failedRooms.delete(roomId);   // only a confirmed answer lifts the block (a soft re-run that fails leaves it)
        preload()?.clearUnpromoted?.(roomId);
        const room = win.rooms?.[roomId];
        if (room) delete room.unpromoted;
    }

    const homeOf = (npcId) => win.npcBehaviorManager?.scenarioRoomOf?.(npcId) || win.npcManager?.getNPC?.(npcId)?.roomId || null;
    const isShut = (roomId) => !!(win.rooms?.[roomId]?.unpromoted || preload()?.isUnpromoted?.(roomId));

    /**
     * Somebody from an area the server has not opened is standing in the player's area: the server has not
     * met them, so it would refuse what they give. Route rooms are gated and stay as they are.
     * `anywhere` (a knock-out) asks only whether their home is still to be opened, wherever anybody stands.
     * A refusal doesn't change that: the knock-out waits for their home to open (npc-hostile.js resendKo).
     */
    function needsMeet(npcId, { anywhere = false } = {}) {
        if (!npcId || !preload()?.enabled?.()) return false;
        const home = homeOf(npcId);
        const here = win.npcBehaviorManager?.getBehavior?.(npcId)?.roomId || win.npcManager?.getNPC?.(npcId)?.roomId;
        if (!home) return false;
        if (!anywhere && (!here || here !== win.currentPlayerRoom || home === here)) return false;
        return isShut(home) && !win.rooms?.[home]?.routeRoom && (anywhere || !refusedMeets.has(home));
    }

    // One attempt only (begin() makes three): the player is waiting on a tap
    async function askToMeet(roomId, rec) {
        const asked = unlocks;
        const resp = await attempt(roomId);
        if (pending.get(roomId) === rec) pending.delete(roomId);
        if (confirmed(resp)) { stats.ok += 1; promoted(roomId, resp); return 'met'; }
        if (!resp) return 'failed';
        if (asked === unlocks) refusedMeets.add(roomId);
        return 'refused';
    }

    /**
     * The first-entry handshake for an NPC's home area, without entering it (no room_entered, reveal or music).
     * Resolves 'met', 'refused' (the server said no) or 'failed' (no answer), and never 'met' while the area is
     * shut; where the player stands makes no difference (needsMeet decides whether to ask). One request per area at a time:
     * callers share the returned promise. The record is soft, so a player who walks in meanwhile waits on it
     * and, if it fails, gets the normal entry.
     */
    function meet(npcId) {
        const home = npcId && preload()?.enabled?.() ? homeOf(npcId) : null;
        if (!home || !isShut(home)) return Promise.resolve('met');
        if (refusedMeets.has(home) || win.rooms?.[home]?.routeRoom) return Promise.resolve('refused');
        const live = pending.get(home);
        if (live) return (live.meeting ||= live.promise.then(() => (isShut(home) ? 'failed' : 'met')));
        const rec = { cancelled: false, soft: true, meet: true };
        pending.set(home, rec);
        rec.meeting = rec.promise = askToMeet(home, rec);
        return rec.meeting;
    }

    async function begin(roomId, rec) {
        let ok = false;
        for (let i = 0; i < ATTEMPTS && !ok; i++) {
            const resp = await attempt(roomId);
            if (confirmed(resp)) { ok = true; promoted(roomId, resp); }
        }
        if (ok) {
            stats.ok += 1;
        } else if (rec.soft) {
            stats.softFailed = (stats.softFailed || 0) + 1;   // a 403 may have another cause: no block, no warning
        } else if (rec.cancelled) {
            // The player moved on while the attempts ran: onLeave already cleared the mark, and a late failure must not
            // put it back (the next crossing would then skip its fresh handshake).
            stats.cancelledFailed = (stats.cancelledFailed || 0) + 1;
        } else {
            stats.failed += 1;
            failedRooms.add(roomId);
            win.firstEntryFailed = (win.firstEntryFailed || 0) + 1;
            try { console.warn(`[room-preload] first-entry handshake for ${roomId} failed after ${ATTEMPTS} attempts; letting the player in`); } catch (e) { /* no console */ }
        }
        if (pending.get(roomId) === rec) pending.delete(roomId);
    }

    return {
        needsMeet,
        meet,
        /** A door was unlocked: what the server refused before, it may accept now. */
        forgetRefusals() { unlocks += 1; refusedMeets.clear(); },
        /**
         * Called by updatePlayerRoom for the room under the player's feet, before currentPlayerRoom is set.
         * True means "hold: do not enter yet". The call repeats every frame, so it must be cheap.
         */
        holdEntry(roomId) {
            if (!roomId) return false;
            // Preload off: nothing is dormant or pending, so nothing here runs
            if (!preload()?.enabled?.()) return false;
            // Safety net: a room under the player's feet is never left filtered
            if (win.roomDormancy?.isDormant?.(roomId)) win.roomDormancy.wake(roomId, { by: 'player' });
            // The player moved on: a pending handshake for another room no longer holds anything
            for (const [id, rec] of pending) if (id !== roomId) { rec.cancelled = true; }
            const room = win.rooms?.[roomId];
            if (!room) return false;
            if (room.routeRoom) { if (room.unpromoted) { stats.skippedRoute += 1; delete room.unpromoted; preload()?.clearUnpromoted?.(roomId); } return false; }
            if (!room.unpromoted && !preload()?.isUnpromoted?.(roomId)) return false;
            if (failedRooms.has(roomId)) return false;
            const live = pending.get(roomId);
            // Joining a meet() request: it now holds an entry, so it blocks like one
            if (live) { live.cancelled = false; if (live.meet) live.soft = false; return true; }
            const rec = { cancelled: false };
            pending.set(roomId, rec);
            rec.promise = begin(roomId, rec);
            return true;
        },
        /** The player left `prev`: a failed handshake there tries again on the next crossing. */
        onLeave(prev) {
            if (!prev) return;
            refusedMeets.clear();
            failedRooms.delete(prev);
            refusedOnce.delete(prev);
            const rec = pending.get(prev);
            if (rec) rec.cancelled = true;
        },
        /**
         * True while the player may not use things in `roomId`: its first-entry handshake is in flight, or
         * all attempts failed (plan 3.4: interactions stay off until the server confirms). Movement is never
         * affected. A room that was confirmed (the normal, fast case) is never blocked, and with preload off
         * nothing is. A failed room starts one fresh handshake, so the next click works once it answers.
         */
        blocksInteraction(roomId) {
            if (!roomId || !preload()?.enabled?.()) return false;
            const live = pending.get(roomId);
            if (live && !live.soft) return true;
            // A 403-triggered re-run (soft) never blocks a room the player was let into. A meet() request leaves the
            // far room as blocked as it was
            if (live && !live.meet) return false;
            // An awake room the server has not opened, seen through a doorway (an outdoor gap that opened by
            // itself, or an NPC's open): nothing in it is usable until the player steps in and the handshake runs
            const far = win.rooms?.[roomId];
            if (roomId !== win.currentPlayerRoom && !far?.routeRoom &&
                (far?.unpromoted || preload()?.isUnpromoted?.(roomId))) return true;
            if (live || !failedRooms.has(roomId)) return false;
            failedRooms.delete(roomId);
            const rec = { cancelled: false };
            pending.set(roomId, rec);
            rec.promise = begin(roomId, rec);
            return true;
        },
        /** The sprite's room (objects carry roomId; an NPC sprite is looked up by its behaviour). */
        spriteRoom(sprite) {
            if (!sprite) return null;
            return sprite.roomId || (sprite.npcId ? win.npcBehaviorManager?.getBehavior?.(sprite.npcId)?.roomId : null) || null;
        },
        blocksSprite(sprite) {
            return this.blocksInteraction(this.spriteRoom(sprite));
        },
        /**
         * The server answered 403 on an update in `roomId` (the room may not be promoted): run the handshake
         * again, once per stay in the room, and only for the room the player is in.
         */
        onRefused(roomId) {
            if (!roomId || !preload()?.enabled?.()) return false;
            if (pending.has(roomId) || refusedOnce.has(roomId)) return false;
            if (win.rooms?.[roomId]?.routeRoom) return false;
            // Only the room the player is in: a room woken by an NPC-opened door is not theirs to promote (order independence)
            if (roomId !== win.currentPlayerRoom) return false;
            refusedOnce.add(roomId);
            const rec = { cancelled: false, soft: true };
            pending.set(roomId, rec);
            rec.promise = begin(roomId, rec);
            return true;
        },
        isAwaiting: (roomId) => pending.has(roomId) && !pending.get(roomId).cancelled,
        pendingRooms: () => [...pending.keys()],
        failedRooms: () => [...failedRooms],
        stats: () => ({ ...stats }),
        reset() { pending.clear(); failedRooms.clear(); refusedOnce.clear(); refusedMeets.clear(); }
    };
}

export function createRoomWake({ win = globalThis.window } = {}) {
    const dorm = () => win.roomDormancy;
    const awake = (id) => !!id && dorm()?.isAwake?.(id) === true;
    const enabled = () => win.roomPreload?.enabled?.() === true;
    let installedOn = null;

    /** A door between a and b opened: the dormant side wakes if the other side is awake. */
    function onDoorOpened(ev) {
        if (!enabled() || !ev) return;
        const a = ev.roomId, b = ev.connectedRoom;
        if (!a || !b) return;
        if (awake(a) && dorm()?.isDormant?.(b)) dorm().wake(b, { by: 'door' });
        else if (awake(b) && dorm()?.isDormant?.(a)) dorm().wake(a, { by: 'door' });
    }

    /** An NPC walked from an awake room into a dormant one. */
    function onWalkerEntered(roomId, fromRoom) {
        if (!enabled() || !roomId) return false;
        if (!dorm()?.isDormant?.(roomId)) return false;
        if (fromRoom && !dorm()?.isAwake?.(fromRoom)) return false;   // wake comes from awake rooms only
        return dorm().wake(roomId, { by: 'walker' });
    }

    /**
     * A room just woke (room-dormancy calls this from both wake sites): doors already open in it wake the far
     * side, and the preview plan grows from it.
     */
    function afterWake(roomId) {
        if (!enabled()) return;
        // The room's authored bed may now bleed into the player's room (a dormant room made no sound)
        try { win.refreshAmbient?.(); } catch (e) { /* sound is optional */ }
        for (const d of win.rooms?.[roomId]?.doorSprites || []) {
            const p = d?.doorProperties;
            if (!p || !p.open) continue;
            const other = p.roomId === roomId ? p.connectedRoom : p.roomId;
            if (other && dorm()?.isDormant?.(other) && dorm()?.isAwake?.(roomId)) dorm().wake(other, { by: 'door' });
        }
        planFrom(roomId);
    }

    function planFrom(roomId) {
        if (!win.roomPreload?.plans?.()) return;
        try {
            if (typeof win.loadRoom === 'function') {
                const p = win.roomPreload?.previewFrom?.([roomId], { load: (id) => win.loadRoom(id, { preview: true }) });
                p?.catch?.((e) => console.error('Room preload plan failed:', e));
            }
        } catch (e) { console.error('preview plan failed:', e); }
    }

    /**
     * A room was built the normal way (a door open, an NPC's opener): it is awake but never dormant, so
     * afterWake did not run for it. The preview plan grows from it all the same, or a room reached
     * through a door the server refused as a preview (a gate) leaves everything behind it unplanned.
     */
    function afterLoad(roomId) {
        if (!enabled() || !roomId) return;
        if (dorm()?.isDormant?.(roomId) || !win.rooms?.[roomId]) return;
        planFrom(roomId);
    }

    function install() {
        const d = win.eventDispatcher;
        if (!d || installedOn === d || !enabled()) return false;
        installedOn = d;
        const forget = () => win.firstEntry?.forgetRefusals?.();
        d.on?.('door_unlocked', forget);
        d.on?.('door_unlocked_by_npc', forget);
        d.on?.('door_opened', onDoorOpened);
        d.on?.('door_opened_by_npc', onDoorOpened);
        d.on?.('outdoor_join_opened', onDoorOpened);
        // Gates never go through doors.js openDoor (door-gates.js), so their open events wake too. An
        // inert gate (activeIf off) is an ordinary doorway that opens for one hold, so it counts.
        d.on?.('door_gate_opened', onDoorOpened);
        d.on?.('door_gate_player_opened', onDoorOpened);
        d.on?.('door_gate_exit_opened', onDoorOpened);
        return true;
    }

    return { install, onDoorOpened, onWalkerEntered, afterWake, afterLoad };
}

if (typeof window !== 'undefined') {
    window.roomWake = createRoomWake({ win: window });
    window.firstEntry = createFirstEntry({ win: window });
}
