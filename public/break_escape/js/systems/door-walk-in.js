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
 * No imports, so the node tests load this file on its own.
 */

export const PENDING_MS = 15000;      // tap to open, with no minigame in between
// Minigame closed, the door must open within this. It covers the unlock request, which is awaited after
// the close and before openDoor (unlock-system.js), so it allows a slow server; any move he makes cancels.
export const AFTER_MINIGAME_MS = 8000;
export const MINIGAME_WAIT_MS = 4000;  // door open under a minigame that will not close
export const WATCH_MS = 100;
export const FIRST_MINIGAME_MS = 1000; // a minigame the tap itself opens shows within this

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

    const drop = () => {
        if (pending?.timer != null) stop(pending.timer);
        pending = null;
    };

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

    function go(door, ref) {
        const player = deps.player();
        if (!player || !door) return false;
        if (deps.busy?.()) return false;
        if (deps.serial && serial() !== ref) return false;
        if (Math.hypot(door.x - player.x, door.y - player.y) > deps.range) return false;
        const through = deps.throughPoint(door, deps.feet(player));
        if (!through) return false;
        if (deps.walkingTo?.(through.x, through.y)) return true;
        deps.moveTo(through.x, through.y);
        return true;
    }

    return {
        /** The player's tap or E press on this ordinary door, in reach. */
        begin(door) {
            drop();
            if (!door || deps.disabled?.()) return;
            const p = { door, ref: serial(), t: now(), sawMinigame: false, closedAt: null, timer: null };
            pending = p;
            p.timer = every(() => watch(p), WATCH_MS);
            p.timer?.unref?.();
        },
        /** Forget a tap that did not end in an open (a refusal). */
        cancel() { drop(); },
        get() { return pending; },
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
                return (p.opening || age <= (p.sawMinigame ? AFTER_MINIGAME_MS : PENDING_MS)) && go(door, p.ref);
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
                go(door, ref);
            }, WATCH_MS);
            p.timer?.unref?.();
            return true;
        }
    };
}
