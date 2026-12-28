/**
 * GATE WALK THROUGH
 * =================
 *
 * A tap (or the E key) on a gate that is already open and lets the player by walks him on through it
 * (doors.js asks window.walkThroughOpenedGate after a 'leave' or 'pass' outcome; core/game.js builds
 * this with the engine's pieces). A tap that opens a shut gate ('exit', 'granted', 'inert_enter')
 * leaves him where he stands. The call can run late, after the server answered, so it asks again
 * before it walks: a minigame, a knock-out, a frozen player or a newer move request since the tap
 * stops it, and so does a player who is no longer in reach of the door. A gate that refuses or bars
 * him has no walk-through target, so it is never walked.
 *
 * No imports, so the node tests load this file on its own.
 */

/**
 * @param {object} deps
 * @param {function(): ?{x:number,y:number}} deps.player - the player sprite now
 * @param {function(object, {x:number,y:number}): ?{x:number,y:number}} deps.walkThroughTarget - doorGates.walkThroughTarget
 * @param {function(number, number): void} deps.moveTo - movePlayerToPoint
 * @param {function(object): {x:number,y:number}} deps.feet - playerFeet
 * @param {number} deps.range - DOOR_INTERACTION_RANGE
 * @param {function(): boolean} [deps.busy] - a minigame, menu or dialog is open, he is knocked out or frozen
 * @param {function(): number} [deps.serial] - the player's move-request counter
 * @param {function(number, number): boolean} [deps.walkingTo] - a walk to this point is already under way
 */
export function createGateWalkThrough(deps) {
    return {
        /** The move-request count at the tap; hand it back to walk(). */
        token() { return deps.serial ? deps.serial() : 0; },
        /**
         * Walk him through the open gate, if nothing has changed since the tap.
         * @returns {boolean} whether a walk was started (or was already under way)
         */
        walk(door, token) {
            const player = deps.player();
            if (!player || !door) return false;
            if (deps.busy?.()) return false;
            if (deps.serial && token !== undefined && deps.serial() !== token) return false;
            if (Math.hypot(door.x - player.x, door.y - player.y) > deps.range) return false;
            const through = deps.walkThroughTarget(door, deps.feet(player));
            if (!through) return false;
            // The tap's own scene handler may have started this very walk already
            if (deps.walkingTo?.(through.x, through.y)) return true;
            deps.moveTo(through.x, through.y);
            return true;
        }
    };
}
