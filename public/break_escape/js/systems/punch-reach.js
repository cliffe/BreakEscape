// Punch reach from a place the player could stand (import-free, for unit tests).
// Mirrors player-combat.js: a punch auto-faces the nearest hostile (faceNearestHostile: from the
// player's sprite centre to the NPC's reach centre, snapped to 8 directions by directionToward),
// then checkForHits / bodyOverlapsCone land it if the punch origin (punchOrigin: the sprite plus a
// foot offset) is inside her body, or any of the body's 4 corners or centre is within range and
// inside the cone. The wall test (wallClearFrom) is the caller's.

// The same snap as fight-styles.js directionToward (kept here so this module has no imports)
export function snapDirection(dx, dy) {
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax > ay * 2) return dx > 0 ? 'right' : 'left';
    if (ay > ax * 2) return dy > 0 ? 'down' : 'up';
    if (dy > 0) return dx > 0 ? 'down-right' : 'down-left';
    return dx > 0 ? 'up-right' : 'up-left';
}

const FACING_DEG = { 'right': 0, 'down-right': 45, 'down': 90, 'down-left': 135, 'left': 180, 'up-left': 225, 'up': 270, 'up-right': 315 };

/**
 * Would a punch thrown with the player's sprite at `sprite` land on `body`?
 * @param {{x:number,y:number}} sprite - the player's sprite position (player.x, player.y) at the spot
 * @param {object} o
 * @param {{x:number,y:number}} o.originD - punch origin minus sprite (punchOrigin(player) - player)
 * @param {{x:number,y:number}} o.aim - the NPC's reach centre (npc.x, npc.y + _reachDy): what the punch faces
 * @param {{left:number,right:number,top:number,bottom:number}} o.body - the NPC's physics body box
 * @param {number} o.range - punch range (COMBAT_CONFIG.player.punchRange)
 * @param {number} o.halfAngleDeg - cone half angle (punchConeHalfAngle())
 * @param {number} [o.slack=0] - px taken off the range, so a walk that ends a little off still lands
 */
export function punchLandsFrom(sprite, { originD, aim, body, range, halfAngleDeg, slack = 0 }) {
    if (!sprite || !body || !aim || !(range > 0)) return false;
    const ox = sprite.x + (originD?.x || 0);
    const oy = sprite.y + (originD?.y || 0);
    if (ox >= body.left && ox <= body.right && oy >= body.top && oy <= body.bottom) return true;
    const facing = FACING_DEG[snapDirection(aim.x - sprite.x, aim.y - sprite.y)];
    const r = Math.max(0, range - slack);
    const cx = (body.left + body.right) / 2;
    const cy = (body.top + body.bottom) / 2;
    const samples = [[body.left, body.top], [body.right, body.top], [body.left, body.bottom], [body.right, body.bottom], [cx, cy]];
    return samples.some(([x, y]) => {
        const dx = x - ox;
        const dy = y - oy;
        if (dx * dx + dy * dy > r * r) return false;
        const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        let diff = Math.abs(deg - facing);
        if (diff > 180) diff = 360 - diff;
        return diff <= halfAngleDeg;
    });
}

/** Search radius round her reach centre for a stand: punch range plus half the body's diagonal. */
export function punchSearchRadius(body, range) {
    if (!body) return range;
    return range + Math.hypot(body.right - body.left, body.bottom - body.top) / 2;
}

/** Only a boss (bossBar set on its hostile block) gets the tap walk into punch reach (EH1 decision 1). */
export function isBossHostile(hostileCfg) {
    return !!(hostileCfg && hostileCfg.bossBar);
}
