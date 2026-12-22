/**
 * DOOR WALK IN
 * ============
 *
 * A tap (or the E key) on an ordinary door that the player is in reach of opens it, and walks him on
 * through it in the same action, as a tap inside an open doorway already does (path-doorways.js
 * openDoorwayWalkThrough). doors.js calls begin() when the tap lands (after the reach test, past the
 * gate branch) and opened() when that door has finished opening for a player: the far room exists, the
 * sprite is gone. Nothing else starts a walk, so a door an NPC opens, or one unlocked by an event
 * mapping, an ink tag, a phone or a reload, is never walked: the tap's pending entry is keyed to the
 * very sprite and is dropped when it goes stale.
 *
 * The walk can run late (a server check, a room load, a key, PIN or lockpick minigame), so it asks
 * again before it walks. A newer move request since the tap stops it, and so do a player who is out of
 * reach, knocked out, frozen, or in a menu or confirm. A minigame bumps the move serial when it opens
 * (it stops the walk under way), so the reference serial is re-taken while one is up and again the
 * moment it closes; the walk itself waits for the minigame to close, for a bounded time.
 *
 * Onward (door-tap-through.js): a tap on a spot in the next room, past a shut unlocked door, walks to
 * the door and opens it as a tap on it does, with the tapped spot passed to begin(). Once the walk
 * through has ended he carries on to that spot. It is two legs, not one, because the far room's grid
 * cells arrive 200 to 250 ms after the door opens (rebuildWorldGrid): a route to a spot deep in the room
 * planned at the open could find no path and stop him at the door again. Any newer move request (a tap,
 * an arrow key, a held press, a minigame or conversation, a punch: each bumps the serial), a busy
 * player or ONWARD_MS with no start drops the onward leg.
 *
 * No imports, so the node tests load this file on its own.
 */

export const PENDING_MS = 15000;      // tap to open, with no minigame in between
// Minigame closed, the door must open within this. It covers the unlock request, which is awaited after
// the close and before openDoor (unlock-system.js), so it allows a slow server; any move he makes cancels.
export const AFTER_MINIGAME_MS = 8000;
export const MINIGAME_WAIT_MS = 4000;  // door open under a minigame that will not close
export const WATCH_MS = 100;
export const FIRST_MINIGAME_MS = 1000; // a minigame the tap itself opens shows within this
export const ONWARD_MS = 6000;         // the walk through must end within this for the onward leg to start
export const ONWARD_START_MS = 800;    // a walk through never seen moving (no path came back): carry on after this

/**
 * @param {object} deps
 * @param {function(): ?{x:number,y:number}} deps.player
 * @param {function(object, {x:number,y:number}): ?{x:number,y:number}} deps.throughPoint - far side of the opened door, from the feet
 * @param {function(number, number): void} deps.moveTo - movePlayerToPoint
 * @param {function(object): {x:number,y:number}} deps.feet - playerFeet
 * @param {number} deps.range - DOOR_INTERACTION_RANGE
 * @param {function(): boolean} [deps.busy] - menu, confirm, knocked out or frozen
 * @param {function(): boolean} [deps.minigameOpen]
 * @param {function(): number} [deps.serial] - the player's move-request counter
 * @param {function(number, number): boolean} [deps.walkingTo]
 * @param {function(): boolean} [deps.disabled] - the test bridge has switched the walk-in off (begin() then does nothing)
 * @param {function(): boolean} [deps.isMoving] - a click-to-move walk is under way (the onward leg waits for it to end)
 * @param {function(): number} [deps.now]
 * @param {function(function, number): *} [deps.every] - setInterval
 * @param {function(*): void} [deps.stop] - clearInterval
 */
export function createDoorWalkIn(deps) {
    const now = deps.now || (() => Date.now());
    const every = deps.every || ((fn, ms) => setInterval(fn, ms));
    const stop = deps.stop || ((h) => clearInterval(h));
    const serial = () => (deps.serial ? deps.serial() : 0);
    const minigameOpen = () => !!deps.minigameOpen?.();
    let pending = null;
    let carry = null;     // the onward leg, waiting for the walk through to end
    let last = null;      // why the last walk did or did not start (the live proofs read it)

    const drop = () => {
        if (pending?.timer != null) stop(pending.timer);
        pending = null;
    };
    const dropCarry = (why = null) => {
        if (carry?.timer != null) stop(carry.timer);
        carry = null;
        if (why) last = why;
    };

    // The walk through has started: once it ends, walk on to the tapped spot, unless anything newer came first
    function startCarry(to) {
        dropCarry();
        const c = { to, ref: serial(), t: now(), sawMoving: false, timer: null };
        carry = c;
        c.timer = every(() => {
            if (carry !== c) return;
            if (serial() !== c.ref) { dropCarry('onward-moved'); return; }
            if (deps.busy?.() || minigameOpen()) { dropCarry('onward-busy'); return; }
            if (now() - c.t > ONWARD_MS) { dropCarry('onward-timeout'); return; }
            if (deps.isMoving?.()) { c.sawMoving = true; return; }
            if (!c.sawMoving && now() - c.t < ONWARD_START_MS) return;
            dropCarry('onward');
            deps.moveTo(to.x, to.y);
        }, WATCH_MS);
        c.timer?.unref?.();
    }

    // While a minigame is up the player cannot move, so a serial change is the minigame's own. The tap's
    // own minigame is the first one seen, soon after the tap, with the serial bumped once (it stops the walk
    // under way). A refused tap followed by a walk and a chat is not that: it ends the entry. `ref` is the
    // serial last seen while the minigame was up, so any move after it closes cancels the walk.
    function watch(p) {
        if (pending !== p) return;
        if (minigameOpen()) {
            if (!p.sawMinigame && (now() - p.t > FIRST_MINIGAME_MS || serial() - p.ref > 1)) { drop(); return; }
            p.ref = serial();
            p.sawMinigame = true;
            p.closedAt = null;
            return;
        }
        // The door is opening (the server answered, the far room is loading): no age limit, the room wait has its own
        if (p.opening) return;
        if (p.sawMinigame) {
            if (p.closedAt == null) p.closedAt = now();
            else if (now() - p.closedAt > AFTER_MINIGAME_MS) drop();   // cancelled or failed: it is not his door now
        } else if (now() - p.t > PENDING_MS) drop();
    }

    function go(door, ref, onward = null) {
        const player = deps.player();
        if (!player || !door) { last = 'gone'; return false; }
        if (deps.busy?.()) { last = 'busy'; return false; }
        if (deps.serial && serial() !== ref) { last = 'moved'; return false; }
        if (Math.hypot(door.x - player.x, door.y - player.y) > deps.range) { last = 'out-of-reach'; return false; }
        const feet = deps.feet(player);
        const through = deps.throughPoint(door, feet);
        if (!through) { last = 'no-through-point'; return false; }
        last = 'through';
        // A tapped spot no further than the walk through: go straight there, one leg
        if (onward && feet && Math.hypot(onward.x - feet.x, onward.y - feet.y) <= Math.hypot(through.x - feet.x, through.y - feet.y)) {
            last = 'onward';
            if (!deps.walkingTo?.(onward.x, onward.y)) deps.moveTo(onward.x, onward.y);
            return true;
        }
        if (!deps.walkingTo?.(through.x, through.y)) deps.moveTo(through.x, through.y);
        if (onward) startCarry(onward);
        return true;
    }

    return {
        /**
         * The player's tap or E press on this ordinary door, in reach.
         * @param {object} door
         * @param {?{x:number,y:number}} [onward] - a spot in the next room he tapped (door-tap-through.js): once
         *   through, he walks on to it
         */
        begin(door, onward = null) {
            drop();
            dropCarry();
            if (!door || deps.disabled?.()) return;
            const to = onward && Number.isFinite(onward.x) && Number.isFinite(onward.y) ? { x: onward.x, y: onward.y } : null;
            const p = { door, ref: serial(), t: now(), sawMinigame: false, closedAt: null, timer: null, onward: to };
            pending = p;
            p.timer = every(() => watch(p), WATCH_MS);
            p.timer?.unref?.();
        },
        /** Forget a tap that did not end in an open (a refusal). */
        cancel() { drop(); dropCarry(); },
        get() { return pending; },
        /** The onward leg still waiting for the walk through to end, or null. */
        carrying() { return carry; },
        /** Why the last walk did or did not start: 'through', 'onward', 'moved', 'busy', 'out-of-reach', ... */
        last() { return last; },
        /** This door has started to open for a player (the far room may still be loading): no age drop now. */
        opening(door) {
            const p = pending;
            if (!p || p.door !== door) return;
            watch(p);                         // a stale tap that was never answered ends here
            if (pending === p) p.opening = true;
        },
        /**
         * This door has finished opening for a player. Walks him through if it was his tap.
         * @returns {boolean} whether a walk was started now, or is waiting for a minigame to close
         */
        opened(door) {
            const p = pending;
            if (!p || p.door !== door) return false;
            watch(p);
            if (pending !== p) return false;
            if (!minigameOpen()) {
                const age = p.sawMinigame ? now() - (p.closedAt ?? now()) : now() - p.t;
                drop();
                if (!(p.opening || age <= (p.sawMinigame ? AFTER_MINIGAME_MS : PENDING_MS))) { last = 'stale'; return false; }
                return go(door, p.ref, p.onward);
            }
            // The door opened under the minigame panel: walk once it has closed, not under it
            const until = now() + MINIGAME_WAIT_MS;
            if (p.timer != null) stop(p.timer);
            p.timer = every(() => {
                if (pending !== p) return;
                if (minigameOpen()) {
                    p.ref = serial();
                    if (now() > until) drop();
                    return;
                }
                const ref = p.ref;
                drop();
                go(door, ref, p.onward);
            }, WATCH_MS);
            p.timer?.unref?.();
            return true;
        }
    };
}
