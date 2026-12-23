/**
 * Objects too high to reach from the floor (scenario field `high: true`).
 *
 * A high object can only be used while the player stands on a chair (seating.js pose 'stand').
 * From the floor the player is told so (`highText`, or DEFAULT_HIGH_TEXT) and nothing else
 * happens. handleObjectInteraction (interactions.js) calls gateHighObject first, through window,
 * so its test harnesses need no new import. Held items are never high.
 */

export const DEFAULT_HIGH_TEXT = "It's too high to reach from the floor.";

export function isHigh(data) {
    return !!data && data.high === true;
}

export function highTextOf(data) {
    const t = data?.highText;
    return typeof t === 'string' && t.trim() ? t : DEFAULT_HIGH_TEXT;
}

/** True when standing on a chair: 'stand' pose, not still walking onto the seat. */
export function standingOnChair(seating) {
    if (!seating) return false;
    if (seating.isMounting?.()) return false;
    return seating.currentPose?.() === 'stand';
}

/**
 * Pure: should this interaction be refused as out of reach?
 * ctx: { standing, held } (held: the sprite is in the player's inventory).
 */
export function blocksHighObject(sprite, ctx = {}) {
    if (!sprite || sprite._isNPC || sprite.doorProperties) return false;
    if (!isHigh(sprite.scenarioData)) return false;
    if (ctx.held) return false;
    return !ctx.standing;
}

function isHeld(sprite, w) {
    if (typeof sprite?.objectId === 'string' && sprite.objectId.startsWith('inventory_')) return true;
    const items = w?.inventory?.items;
    return Array.isArray(items) && items.includes(sprite);
}

/** True when a use of this object now would only say it is too high (no message shown). */
export function outOfReachHigh(sprite, w = (typeof window !== 'undefined' ? window : {})) {
    return blocksHighObject(sprite, { standing: standingOnChair(w.seating), held: isHeld(sprite, w) });
}

/**
 * The gate: true when it refused the interaction (the line is shown as a toast).
 */
export function gateHighObject(sprite, w = (typeof window !== 'undefined' ? window : {})) {
    if (!outOfReachHigh(sprite, w)) return false;
    w.gameAlert?.(highTextOf(sprite.scenarioData), 'info', sprite.scenarioData?.name || '', 3000);
    return true;
}

/**
 * True when the loaded room holds a high object. `rooms` is window.rooms: room.objects maps an id to its
 * sprite. (Not window.gameScenario: the server sends its rooms without their objects.)
 */
export function roomHasHigh(roomId, rooms) {
    const objects = rooms?.[roomId]?.objects;
    return !!objects && Object.values(objects).some(o => o?.active !== false && isHigh(o?.scenarioData));
}

if (typeof window !== 'undefined') {
    window.highObjects = {
        gate: (sprite) => gateHighObject(sprite, window),
        outOfReach: (sprite) => outOfReachHigh(sprite, window),
        roomHasHigh: (roomId) => roomHasHigh(roomId, window.rooms)
    };
}
