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
 * moment it closes; the walk itself waits for the minigame to close, for a bounded time. A ground tap (onward)
 * only ever uses a door that is not locked, which has no minigame of its own (a second step needs a locked
 * door), so any minigame or conversation then is something else he chose, and ends the entry.
 *
 * Onward (door-tap-through.js): a tap on a spot in the next room, past a shut unlocked door, walks to
 * the door and opens it as a tap on it does, with the tapped spot passed to begin(). Once the walk
 * through has ended he carries on to that spot. It is two legs, not one, because the far room's grid
 * cells arrive 200 to 250 ms after the door opens (rebuildWorldGrid): a route to a spot deep in the room
 * planned at the open could find no path and stop him at the door again. Any newer move request (a tap,
 * an arrow key, a held press, a minigame or conversation, a punch: each bumps the serial), a busy
 * player or ONWARD_MS with no start drops the onward leg. So does a walk through that ends short because
 * someone is standing in the way; time spent waiting for them to move does not count towards ONWARD_MS.
 * The onward spot can carry a `target` (an object or person tapped in the next room): the onward leg then
 * hands it to deps.useOnward (game.js walks to it as an ordinary far tap and uses it on arrival) instead of
 * walking to the spot. A later scene tap drops the onward part (dropOnward), whatever it lands on.
 *
 * Both rooms draw a sprite for a doorway, and one tap can reach both (the far room's zone, then the scene
 * handler with his own room's). Whichever is answered first opens the door and removes the other, so the
 * pending tap is matched by doorway (sameDoorway), never by sprite alone.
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
export const TWIN_TOLERANCE = 32;      // how far apart along the wall the two sprites of a doorway may be

const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };

/**
 * Whether two door sprites are one doorway: the same sprite, or the pairing doors.js
 * removeMatchingDoorSprite uses (rooms swapped, opposite sides, within a tile along the wall), so two
 * doorways between the same two rooms stay distinct.
 */
export function sameDoorway(a, b) {
    if (a === b) return !!a;
    const p = a?.doorProperties, q = b?.doorProperties;
    if (!p || !q || p.roomId !== q.connectedRoom || p.connectedRoom !== q.roomId) return false;
    if (OPPOSITE[p.direction] !== q.direction) return false;
    const along = p.direction === 'north' || p.direction === 'south' ? 'worldX' : 'worldY';
    return Math.abs(p[along] - q[along]) <= TWIN_TOLERANCE;
}

/**
 * @param {object} deps
 * @param {function(): ?{x:number,y:number}} deps.player
 * @param {function(object, {x:number,y:number}): ?{x:number,y:number}} deps.throughPoint - far side of the opened door, from the feet
 * @param {function(number, number, function=): void} deps.moveTo - movePlayerToPoint; the third argument is
 *   called if that walk stops short against a person
 * @param {function(object): {x:number,y:number}} deps.feet - playerFeet
 * @param {number} deps.range - DOOR_INTERACTION_RANGE
 * @param {function(): boolean} [deps.busy] - menu, confirm, knocked out or frozen
 * @param {function(): boolean} [deps.minigameOpen]
 * @param {function(): number} [deps.serial] - the player's move-request counter
 * @param {function(number, number): boolean} [deps.walkingTo]
 * @param {function(object, {x:number,y:number}): boolean} [deps.inDoorway] - the point lies in that door's opening
 * @param {function(): boolean} [deps.disabled] - the test bridge has switched the walk-in off (begin() then does nothing)
 * @param {function(): boolean} [deps.isMoving] - a click-to-move walk is under way (the onward leg waits for it to end)
 * @param {function(): boolean} [deps.isWaiting] - that walk is standing still until someone moves out of its way
 * @param {function(object, {x:number,y:number}): void} [deps.useOnward] - the onward leg for a tapped object or
 *   person (onward.target): walk to it and use it as a far tap does
 * @param {function(object): boolean} [deps.useBlocker] - a person stopped the walk through: if it is the tapped
 *   one and the reach rules allow, use them and return true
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

    // Every walk given up says why (last(), and the console)
    const note = (why) => {
        last = why;
        console.log(`Door walk-in: no walk (${why})`);
    };
    // Without `why` the entry is being used, not given up
    const drop = (why = null) => {
        if (!pending) return;
        if (pending.timer != null) stop(pending.timer);
        pending = null;
        if (why) note(why);
    };
    const dropCarry = (why = null) => {
        if (!carry) return;
        if (carry.timer != null) stop(carry.timer);
        carry = null;
        if (why === 'onward') last = why;
        else if (why) note(why);
    };

    // The onward leg itself: the tapped object or person (used on arrival), or the tapped spot
    const walkOn = (to) => {
        if (to.target && deps.useOnward) deps.useOnward(to.target, { x: to.x, y: to.y });
        else deps.moveTo(to.x, to.y);
    };
    // An onward spot as kept: finite x and y, and the tapped object or person if there was one
    const onwardOf = (o) => {
        if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.y)) return null;
        return o.target ? { x: o.x, y: o.y, target: o.target } : { x: o.x, y: o.y };
    };

    // A person stopped the walk through. If it is the tapped person and they can be used from here, that is
    // the end of the request (true: nothing to say); otherwise the onward leg is dropped
    function blocked() {
        const target = carry?.to.target;
        if (target && !deps.busy?.() && !minigameOpen() && deps.useBlocker?.(target)) {
            dropCarry('onward');
            return true;
        }
        dropCarry('onward-blocked');
        return false;
    }

    // The walk through has started: once it ends, walk on to the tapped spot, unless anything newer came first
    function startCarry(to) {
        dropCarry();
        const c = { to, ref: serial(), t: now(), at: now(), sawMoving: false, timer: null };
        carry = c;
        c.timer = every(() => {
            if (carry !== c) return;
            if (serial() !== c.ref) { dropCarry('onward-moved'); return; }
            if (deps.busy?.() || minigameOpen()) { dropCarry('onward-busy'); return; }
            if (deps.isWaiting?.()) c.t += now() - c.at;
            c.at = now();
            if (now() - c.t > ONWARD_MS) { dropCarry('onward-timeout'); return; }
            if (deps.isMoving?.()) { c.sawMoving = true; return; }
            if (!c.sawMoving && now() - c.t < ONWARD_START_MS) return;
            dropCarry('onward');
            walkOn(to);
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
            if (p.ground && !p.sawMinigame) { drop('other-minigame'); return; }
            if (!p.sawMinigame && (now() - p.t > FIRST_MINIGAME_MS || serial() - p.ref > 1)) { drop('other-minigame'); return; }
            p.ref = serial();
            p.sawMinigame = true;
            p.closedAt = null;
            return;
        }
        // The door is opening (the server answered, the far room is loading): no age limit, the room wait has its own
        if (p.opening) return;
        if (p.sawMinigame) {
            if (p.closedAt == null) p.closedAt = now();
            else if (now() - p.closedAt > AFTER_MINIGAME_MS) drop('minigame-no-open');   // cancelled or failed: it is not his door now
        } else if (now() - p.t > PENDING_MS) drop('stale');
    }

    function go(door, ref, onward = null) {
        const player = deps.player();
        if (!player || !door) { note('gone'); return false; }
        if (deps.busy?.()) { note('busy'); return false; }
        if (deps.serial && serial() !== ref) { note('moved'); return false; }
        if (Math.hypot(door.x - player.x, door.y - player.y) > deps.range) { note('out-of-reach'); return false; }
        const feet = deps.feet(player);
        const through = deps.throughPoint(door, feet);
        if (!through) { note('no-through-point'); return false; }
        last = 'through';
        // A tapped object or person is only used once his feet are in its room, so for one he always walks
        // through first. The two short cuts below are for a tapped spot.
        const spot = onward && !onward.target ? onward : null;
        // A tapped spot in the opening itself would leave him standing in it: walk through instead
        if (spot && deps.inDoorway?.(door, spot)) onward = null;
        // A tapped spot no further than the walk through: go straight there, one leg
        else if (spot && feet && Math.hypot(spot.x - feet.x, spot.y - feet.y) <= Math.hypot(through.x - feet.x, through.y - feet.y)) {
            last = 'onward';
            if (!deps.walkingTo?.(spot.x, spot.y)) walkOn(spot);
            return true;
        }
        // Stopped by someone in the doorway: walking on would only push into them again
        if (!deps.walkingTo?.(through.x, through.y)) deps.moveTo(through.x, through.y, blocked);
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
            // The same tap on the doorway's other sprite is a repeat, not a new request: nothing is given up
            const repeat = !!pending && sameDoorway(pending.door, door);
            const opening = repeat && pending.opening;
            // Only from a fresh entry: one left `opening` by a failed open never ages out
            const wasGround = repeat && pending.ground && now() - pending.t < PENDING_MS;
            drop(repeat ? null : 'replaced');
            dropCarry('onward-replaced');
            if (!door || deps.disabled?.()) return;
            const to = onwardOf(onward);
            // ground: it started as a tap past the door. dropOnward leaves it, so a later chat still ends the walk
            const ground = !!to || wasGround;
            const p = { door, ref: serial(), t: now(), sawMinigame: false, closedAt: null, timer: null, onward: to, ground, opening };
            pending = p;
            p.timer = every(() => watch(p), WATCH_MS);
            p.timer?.unref?.();
        },
        /**
         * A further tap past the doorway while its walk-in is pending: change only the spot. A second use of
         * the door would be ignored by the repeat guard after the walk under way had been stopped, leaving
         * the pending entry out of date, so no walk. The tap is his newest move request, so the entry takes the
         * current move count (the caller has already stopped any walk). Only within `withinMs` of begin(): an entry left
         * `opening` by a failed open never ages out and must not swallow later taps. The guard stamps the
         * sprite before begin() runs, so once this window has closed the guard's has too.
         * @returns {boolean} false: use the door as usual
         */
        retarget(door, onward, withinMs) {
            const p = pending;
            if (!p || !sameDoorway(p.door, door) || !(now() - p.t < withinMs)) return false;
            const to = onwardOf(onward);
            if (!to) return false;
            p.onward = to;
            p.ground = true;
            p.ref = serial();
            return true;
        },
        /** Forget a tap that did not end in an open (a refusal). With `door`, only if that doorway's walk is pending. */
        cancel(door) {
            if (door && !sameDoorway(pending?.door, door)) return;
            drop('cancelled'); dropCarry('onward-cancelled');
        },
        /**
         * A newer scene tap, whatever it lands on: the onward part of the request ends (the spot or object
         * waiting for the open, and a carry waiting for the walk through). The walk through itself stays, as a
         * tap on the door alone gives; a second tap past the same door sets a new spot through retarget().
         */
        dropOnward() {
            if (pending?.onward) pending.onward = null;
            dropCarry('onward-replaced');
        },
        get() { return pending; },
        /** The onward leg still waiting for the walk through to end, or null. */
        carrying() { return carry; },
        /**
         * The onward spot of a tapped thing still on its way (door opening, or walking through), or null. A newer
         * move, or an opening older than AFTER_MINIGAME_MS (it failed), is not on its way: that tap counts afresh.
         */
        heading() {
            if (carry) return carry.to.target && serial() === carry.ref ? carry.to : null;
            const p = pending;
            return p?.onward?.target && serial() === p.ref && now() - p.t < AFTER_MINIGAME_MS ? p.onward : null;
        },
        /** Why the last walk did or did not start: 'through', 'onward', 'moved', 'busy', 'out-of-reach', ... */
        last() { return last; },
        /** This door has started to open for a player (the far room may still be loading): no age drop now. */
        opening(door) {
            const p = pending;
            if (!p || !sameDoorway(p.door, door)) return;
            watch(p);                         // a stale tap that was never answered ends here
            if (pending === p) p.opening = true;
        },
        /**
         * This door has finished opening for a player. Walks him through if it was his tap.
         * @returns {boolean} whether a walk was started now, or is waiting for a minigame to close
         */
        opened(door) {
            const p = pending;
            if (!p) return false;
            if (!sameDoorway(p.door, door)) { note('other-door'); return false; }   // his own is still pending
            watch(p);
            if (pending !== p) return false;
            if (!minigameOpen()) {
                const age = p.sawMinigame ? now() - (p.closedAt ?? now()) : now() - p.t;
                drop();
                if (!(p.opening || age <= (p.sawMinigame ? AFTER_MINIGAME_MS : PENDING_MS))) { note('stale'); return false; }
                return go(p.door, p.ref, p.onward);
            }
            // The door opened under the minigame panel: walk once it has closed, not under it
            const until = now() + MINIGAME_WAIT_MS;
            if (p.timer != null) stop(p.timer);
            p.timer = every(() => {
                if (pending !== p) return;
                if (minigameOpen()) {
                    p.ref = serial();
                    if (now() > until) drop('minigame-stayed');
                    return;
                }
                const ref = p.ref;
                drop();
                go(p.door, ref, p.onward);
            }, WATCH_MS);
            p.timer?.unref?.();
            return true;
        }
    };
}
