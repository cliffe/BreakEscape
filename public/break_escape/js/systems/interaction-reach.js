/**
 * INTERACTION REACH
 * =================
 *
 * Reach is measured from the player to the object's position, which for a
 * scenario object is the sprite's top-left corner. That is fine for a 32px
 * prop, but a wide one (the 42px sis_config_panel, a 100px desk) was out of
 * reach for anyone standing under its right half: the measure ran to the left
 * edge, not to the part in front of them.
 *
 * reachX() gives the x to measure to: the player's own x clamped into the
 * object's horizontal span, so standing below any part of it counts as being at
 * that part. The vertical measure is the sprite's y, which keeps every
 * existing stand point valid; this only ever shortens a reach. reachY() is
 * the vertical counterpart, and applies to every scenario object: a tall prop
 * against the back wall (a 47px filing cabinet) is reached at its footprint,
 * not its top edge, which a player's feet cannot get within 32px of.
 *
 * Doors and NPCs keep their own measures (DOOR_INTERACTION_RANGE_SQ,
 * npc-reach.js). No imports, so the node tests can load this file on its own.
 */

import { isGone } from '../utils/phaser-alive.js';
import { talkClosedByScene } from './talk-closed.js';

/** Objects at least this tall (px) are reached at their footprint, not their top edge (reachY). */
export const TALL_PROP_PX = 32;

/** The x to measure reach to for `sprite`, seen from player x `fromX`. */
export function reachX(sprite, fromX) {
    if (!sprite || !Number.isFinite(sprite.x)) return sprite ? sprite.x : 0;
    if (sprite._isNPC || sprite.doorProperties || !sprite.scenarioData) return sprite.x;
    if (!Number.isFinite(fromX)) return sprite.x;
    // A rotated prop (Tiled rotation, rooms.js) spans its rotated bounds, not
    // width from the origin. Only those pay for getBounds().
    if (sprite.rotation && typeof sprite.getBounds === 'function') {
        try {
            const b = sprite.getBounds();
            if (b && b.width > 0) return Math.max(b.left, Math.min(fromX, b.right));
        } catch (e) { /* fall through to the unrotated span */ }
    }
    const w = sprite.displayWidth ?? sprite.width ?? 0;
    if (!(w > 0)) return sprite.x;
    const left = sprite.x - (sprite.originX ?? 0.5) * w;
    return Math.max(left, Math.min(fromX, left + w));
}

/**
 * The y to measure reach to for `sprite`, seen from player y `fromY`: the
 * vertical counterpart of reachX. The player's y is clamped into the sprite's
 * vertical span, so standing level with any part of it counts as being at that
 * part. A scenario object's origin is its top-left, so measuring to sprite.y
 * put a floor-standing 47px cabinet against the back wall (m01 derek_cabinet)
 * about 27px beyond the nearest the player's feet can reach, and the walk
 * stopped short. This applies to every scenario object at least TALL_PROP_PX (32) tall,
 * or marked "wallMounted"; shorter props, doors, NPCs, rotated sprites and sprites without
 * scenario data keep sprite.y. Like reachX it only ever shortens a reach: the
 * clamped point is never further from fromY than sprite.y is. It does not
 * loosen the wall rule: interactionLineClear still runs the line to the base
 * of the object, in the object's own room.
 */
export function reachY(sprite, fromY) {
    if (!sprite || !Number.isFinite(sprite.y)) return sprite ? sprite.y : 0;
    if (sprite._isNPC || sprite.doorProperties || !sprite.scenarioData) return sprite.y;
    if (!Number.isFinite(fromY) || sprite.rotation) return sprite.y;
    const h = sprite.displayHeight ?? sprite.height ?? 0;
    // Only a tall prop needs it: a low one (under 32px: a short box, a desk top) is near enough its top edge, and
    // the overlap and pick logic is tuned to that measure. A "wallMounted" mark always opts in.
    if (!(h >= TALL_PROP_PX || (h > 0 && sprite.scenarioData.wallMounted === true))) return sprite.y;
    const top = sprite.y - (sprite.originY ?? 0.5) * h;
    return Math.max(top, Math.min(fromY, top + h));
}

/**
 * The x to aim the facing angle at: the horizontal centre of the object. E-key
 * scoring is mostly angle, and reachX alone would read 0 degrees for any wide
 * object the player stands under, beating a small item beside them. Doors, NPCs
 * and sprites without scenario data keep sprite.x.
 */
export function aimX(sprite) {
    if (!sprite || !Number.isFinite(sprite.x)) return sprite ? sprite.x : 0;
    if (sprite._isNPC || sprite.doorProperties || !sprite.scenarioData) return sprite.x;
    if (sprite.rotation && typeof sprite.getBounds === 'function') {
        try {
            const b = sprite.getBounds();
            if (b && b.width > 0) return b.centerX ?? (b.left + b.width / 2);
        } catch (e) { /* fall through */ }
    }
    const w = sprite.displayWidth ?? sprite.width ?? 0;
    if (!(w > 0)) return sprite.x;
    return sprite.x - (sprite.originX ?? 0.5) * w + w / 2;
}

/**
 * The y to aim the facing angle at: the vertical centre of the object, the
 * counterpart of aimX. A scenario object's origin is its top-left, so aiming at
 * sprite.y read a short prop's top edge as far off the player's facing (the
 * 30px safe beside the 47px cabinet in m01). Doors, NPCs and sprites without
 * scenario data keep sprite.y.
 */
export function aimY(sprite) {
    if (!sprite || !Number.isFinite(sprite.y)) return sprite ? sprite.y : 0;
    if (sprite._isNPC || sprite.doorProperties || !sprite.scenarioData) return sprite.y;
    if (sprite.rotation && typeof sprite.getBounds === 'function') {
        try {
            const b = sprite.getBounds();
            if (b && b.height > 0) return b.centerY ?? (b.top + b.height / 2);
        } catch (e) { /* fall through */ }
    }
    const h = sprite.displayHeight ?? sprite.height ?? 0;
    if (!(h > 0)) return sprite.y;
    return sprite.y - (sprite.originY ?? 0.5) * h + h / 2;
}

/** Scenario objects shorter than this (px) may be aimed at from the body to the top edge (aimDiff). */
export const BODY_AIM_MAX_PX = 40;

/**
 * How far off the player's facing a scenario object is, and the aim point that gave it (E and the E label
 * both score with this, so they cannot disagree). The aim is the feet to the object's centre. A prop shorter
 * than BODY_AIM_MAX_PX also gets the older body-to-top-edge aim, and the smaller angle wins: a player level
 * with a low prop beside them faces it from the body, which the feet angle alone calls 45 degrees off. Taller
 * props never use the body aim: its angle to a tall top edge reads almost straight up and beat a short
 * neighbour's feet angle. Not for doors or NPCs. `facingAngle` is degrees, right 0, down 90.
 * Returns { diff, x, y, fromX, fromY }.
 */
export function aimDiff(player, target, faceX, faceY, facingAngle) {
    const c = player?.body?.center;
    const foot = c && Number.isFinite(c.x) && Number.isFinite(c.y) ? c : { x: player.x, y: player.y };
    const diffFrom = (x, y, fromX, fromY) => {
        let a = Math.atan2(y - fromY, x - fromX) * 180 / Math.PI;
        a = (a + 360) % 360;
        let d = Math.abs(facingAngle - a);
        if (d > 180) d = 360 - d;
        return d;
    };
    const feetAim = { x: faceX, y: faceY, fromX: foot.x, fromY: foot.y };
    feetAim.diff = diffFrom(feetAim.x, feetAim.y, feetAim.fromX, feetAim.fromY);
    const h = target?.displayHeight ?? target?.height ?? 0;
    if (h >= BODY_AIM_MAX_PX || !Number.isFinite(target?.y)) return feetAim;
    const bodyAim = { x: faceX, y: target.y, fromX: player.x, fromY: player.y };
    bodyAim.diff = diffFrom(bodyAim.x, bodyAim.y, bodyAim.fromX, bodyAim.fromY);
    return feetAim.diff <= bodyAim.diff ? feetAim : bodyAim;
}

/** Scenario object types that are a desk computer (trailing digits are stripped first: laptop1, pc10, pc3). */
const DESK_COMPUTER_TYPES = new Set(['pc', 'workstation', 'laptop', 'mail_terminal', 'log_filter_terminal', 'ops_log_terminal', 'drug_library_terminal']);

/** A seated player's computer must lie within this many degrees of the way they face. */
export const SEATED_PC_FRONT_DEG = 70;

/** A door counts as faced when it lies within this many degrees of the way the player faces (E prefers it to an object no nearer, DOOR_NEARER_SLACK_PX aside; the same 70 the E turn uses). */
export const DOOR_FACED_DEG = 70;
/** ...and may be aimed this much worse than the object (a clearly better-aimed object keeps E). */
export const DOOR_AIM_MARGIN_DEG = 20;
/** ...but not when the object is already aimed this well (within this many degrees): E stays on what the player faces. */
export const DOOR_OBJECT_AIMED_DEG = 15;
/** A door is measured to its anchor, the object to its nearest part, so the door may be this much further and still count as the nearer. Applies to every door direction: fixture scenes 14 and 37 are north doors 2 to 6 px further than the object. */
export const DOOR_NEARER_SLACK_PX = 16;

/** Facing angle in degrees (right 0, down 90) for a player.direction; an unknown direction faces down. */
export function directionAngle(dir) {
    switch (dir) {
        case 'right':      return 0;
        case 'down-right': return 45;
        case 'down':       return 90;
        case 'down-left':  return 135;
        case 'left':       return 180;
        case 'up-left':    return 225;
        case 'up':         return 270;
        case 'up-right':   return 315;
        default:           return 90;
    }
}

/** True for a scenario object that is a computer at a desk (type pc, workstation, laptop or a *_terminal PC). */
export function isDeskComputer(sprite) {
    const type = sprite?.scenarioData?.type;
    return !!sprite && !sprite._isNPC && !sprite.doorProperties && typeof type === 'string' && DESK_COMPUTER_TYPES.has(type.replace(/\d+$/, ''));
}

/**
 * reachY for the reach tests, with one addition: a seated player reaches the desk computer in front of them at its
 * footprint, like a tall prop (a 27px monitor on Gary's desk is 48px from the seat by its top edge, beyond the 32px
 * reach, but sits right in front of him). "In front" is the same test as isSeatedDeskPc (within SEATED_PC_FRONT_DEG
 * of player.direction), so a neighbour's computer to the side gains no reach. Standing, or any other object, is
 * plain reachY. Every reach check (E, the label, the highlight, tap-pick, handleObjectInteraction) calls this so
 * they agree.
 */
export function reachYSeated(sprite, player, seated) {
    const fromY = player?.y;
    if (seated && isDeskComputer(sprite) && Number.isFinite(fromY) && Number.isFinite(sprite.y) && !sprite.rotation) {
        const h = sprite.displayHeight ?? sprite.height ?? 0;
        if (h > 0 && aimDiff(player, sprite, aimX(sprite), aimY(sprite), directionAngle(player.direction)).diff <= SEATED_PC_FRONT_DEG) {
            const top = sprite.y - (sprite.originY ?? 0.5) * h;
            return Math.max(top, Math.min(fromY, top + h));
        }
    }
    return reachY(sprite, fromY);
}

/**
 * Seated at a desk, E and the E label prefer its computer. There is no seat-to-desk link in the scenarios, so
 * "the seat's desk PC" is a computer the player can already reach (the callers' reach and wall tests) that lies
 * in front of the way they face: `diff` is its aimDiff, and a PC behind or beside the chair is some other desk's.
 * A fixed seat cannot turn, and a swivel chair turns only to face a way the player chose, so the PC beats every
 * other object in reach, but an NPC that is better aimed than the PC (lower plain score) wins instead, even over a
 * mug that scored best overall: someone sitting across the desk is who E means.
 * `seated` is window.seating.currentSeat(); the callers keep the best such PC apart from their plain best, and the
 * best NPC apart again (seatedPcWins).
 */
export function isSeatedDeskPc(seated, target, diff) {
    return !!seated && isDeskComputer(target) && Number.isFinite(diff) && diff <= SEATED_PC_FRONT_DEG;
}

/** Whether the best seated PC (plain score `pcScore`) beats the best NPC (plain score `bestNpcScore`, Infinity when none). */
export function seatedPcWins(pcScore, bestNpcScore) {
    if (!Number.isFinite(pcScore)) return false;
    return !(bestNpcScore < pcScore);
}

/**
 * Drop swivel chairs from a tap's pick list when anything else was gathered with
 * them: a chair pushed under a desk shouldn't turn "the keyboard" into a
 * "Mail Workstation / chair" menu. With only chairs gathered, a tap on the own pixels of
 * one of them is for that one (BL1 seat pick); between two, or where they overlap, it still asks.
 * A thing too high to use from here (high-objects.js) does not beat a chair tapped on its own pixels when it is only
 * near the tap, or the chair is drawn over it there: that chair is how the player gets up to it.
 *
 * @param {Array<{isChair?:boolean, onObjectPixels?:boolean, underTap?:boolean, tooHigh?:boolean, depth?:number}>} candidates
 * @returns {Array} candidates without chairs; if only chairs, the one tapped, or all of them
 */
export function withoutChairsIfOthers(candidates) {
    const tapped = candidates.filter(c => c.isChair && c.onObjectPixels);
    const others = candidates.filter(c => !c.isChair);
    const givesWay = o => o.tooHigh && (!o.underTap || tapped.some(c => c.depth > o.depth));
    if (others.length && !(tapped.length && others.every(givesWay))) return others;
    const chairs = candidates.filter(c => c.isChair);
    if (tapped.length === 1 && candidates.length > 1) return tapped;
    return others.length ? chairs : candidates;
}

/**
 * The far-tap counterpart of withoutChairsIfOthers (USB habit review R3 m1). A tap out of
 * reach acts on the first interactable sprite under it, in depth order, and a chair drawn
 * above an item lying on the floor under or beside it took the tap: the player walked to
 * the chair, the sit could not finish, and "Can't reach that seat from here." showed. A
 * takeable item under the same tap now comes before any chair (a seat or a swivel prop),
 * so the walk goes to the item, as an in-reach tap already does. The order is otherwise
 * kept, and a tap with no takeable item, or no chair, is unchanged.
 *
 * @param {Array} sprites - sprites under the tap, in the order they would be tried
 * @param {(sprite:any) => boolean} isChair
 * @returns {Array} the same sprites, takeable items moved ahead of the chairs
 */
export function takeablesBeforeChairs(sprites, isChair) {
    if (!Array.isArray(sprites)) return [];
    const usable = (s) => !!s && s.interactable;
    const takeable = (s) => usable(s) && s.scenarioData?.takeable === true && !isChair(s);
    const firstChair = sprites.findIndex(s => usable(s) && isChair(s));
    if (firstChair < 0 || !sprites.some(takeable)) return sprites;
    const lifted = sprites.filter((s, i) => i > firstChair && takeable(s));
    if (!lifted.length) return sprites;
    const rest = sprites.filter(s => !lifted.includes(s));
    return [...rest.slice(0, firstChair), ...lifted, ...rest.slice(firstChair)];
}

// "Walking away" (q55 d): an owner who has just left the PC is still beside it for a
// moment, and a tap on the PC used to open a conversation with them instead (access
// model step 9 playtests). A velocity at the moment of the tap was not enough: seen
// from behind, every walking NPC is walking away, so a player following an NPC to
// talk to them lost the click to whatever the NPC crossed, and a hostile NPC knocked
// back by a hit looked like one leaving (code review R1 M3). So it takes a sustained
// walk: over the last WALK_AWAY_WINDOW_MS the NPC kept moving away, the gap between
// them grew, and the player did not move towards them. Never a hostile NPC, nor one
// in knockback.
const WALK_AWAY_WINDOW_MS = 600;
const WALK_AWAY_MIN_SPAN_MS = 300;   // samples must cover at least this much of the window
const WALK_AWAY_SAMPLE_MS = 80;      // how often positions are sampled (game.js update)
const WALK_AWAY_MIN_TRAVEL_PX = 10;  // the NPC moved at least this far in the window
const WALK_AWAY_MIN_GAIN_PX = 8;     // and the gap between them grew by at least this
const PLAYER_CLOSING_PX = 4;         // the player moved at most this far towards them

function W() { return typeof window !== 'undefined' ? window : {}; }

/** Recent positions of the player and the NPCs, sampled from game.js update(). */
export class WalkAwayTracker {
    constructor() {
        this.tracks = new WeakMap();
        this.lastSampleAt = -Infinity;
    }

    _push(obj, now) {
        if (!obj || !Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return;
        let track = this.tracks.get(obj);
        if (!track) { track = []; this.tracks.set(obj, track); }
        track.push({ t: now, x: obj.x, y: obj.y });
        while (track.length > 1 && now - track[0].t > WALK_AWAY_WINDOW_MS * 2) track.shift();
    }

    /**
     * Note where the player and each NPC are (throttled to WALK_AWAY_SAMPLE_MS).
     * @param {object} player
     * @param {Iterable<object>|function(): Iterable<object>} sprites - the NPC sprites, or a function giving them
     * @param {number} now - ms
     */
    sample(player, sprites, now) {
        if (now - this.lastSampleAt < WALK_AWAY_SAMPLE_MS) return false;
        this.lastSampleAt = now;
        this._push(player, now);
        const list = typeof sprites === 'function' ? sprites() : sprites;
        for (const s of (list || [])) this._push(s, now);
        return true;
    }

    /** The oldest sample within the window, or null when the samples cover too little of it. */
    _oldest(obj, now) {
        const track = this.tracks.get(obj);
        if (!track) return null;
        const first = track.find(p => now - p.t <= WALK_AWAY_WINDOW_MS);
        if (!first || now - first.t < WALK_AWAY_MIN_SPAN_MS) return null;
        return first;
    }

    /** The player's sample nearest to time t. */
    _near(obj, t) {
        const track = this.tracks.get(obj);
        if (!track || !track.length) return null;
        return track.reduce((best, p) => (Math.abs(p.t - t) < Math.abs(best.t - t) ? p : best), track[0]);
    }

    walkingAway(player, sprite, now) {
        if (!player || !sprite) return false;
        if (sprite.knockbackTimer) return false;
        const hostile = W().npcHostileSystem?.isNPCHostile;
        if (sprite.npcId && typeof hostile === 'function') {
            try { if (hostile(sprite.npcId)) return false; } catch (e) { /* treat as not hostile */ }
        }
        // Still walking now, away from the player
        const v = sprite.body?.velocity;
        if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y) || Math.hypot(v.x, v.y) < 10) return false;
        const gx = sprite.x - player.x;
        const gy = sprite.y - player.y;
        const gap = Math.hypot(gx, gy);
        if (!(gap > 0) || v.x * gx + v.y * gy <= 0) return false;
        // ...and over the window
        const n0 = this._oldest(sprite, now);
        const p0 = n0 && this._near(player, n0.t);
        if (!n0 || !p0) return false;
        const mx = sprite.x - n0.x;
        const my = sprite.y - n0.y;
        if (Math.hypot(mx, my) < WALK_AWAY_MIN_TRAVEL_PX || mx * gx + my * gy <= 0) return false;
        if (gap - Math.hypot(n0.x - p0.x, n0.y - p0.y) < WALK_AWAY_MIN_GAIN_PX) return false;
        // The player not following: no move towards them over the window, nor now
        const closing = ((player.x - p0.x) * gx + (player.y - p0.y) * gy) / gap;
        if (closing > PLAYER_CLOSING_PX) return false;
        const pv = player.body?.velocity;
        if (pv && Number.isFinite(pv.x) && Number.isFinite(pv.y) && (pv.x * gx + pv.y * gy) / gap > 10) return false;
        return true;
    }
}

export const walkAwayTracker = new WalkAwayTracker();
if (typeof window !== 'undefined') window.walkAwayTracker = walkAwayTracker;

/**
 * An NPC walking away from the player, on the tracker's samples (see WalkAwayTracker).
 * @param {object} player
 * @param {object} sprite - the NPC sprite
 * @param {number} [now]
 * @param {WalkAwayTracker} [tracker]
 */
export function npcWalkingAway(player, sprite, now = Date.now(), tracker = walkAwayTracker) {
    return tracker.walkingAway(player, sprite, now);
}

/**
 * An NPC on the move who has left one of `objectIds` (their own workstation, or a hot desk
 * they left signed in), by the workstation state's away record, which the needs system's
 * npc_left_post sets as they get up. The tracker alone misses the commonest case (lab UX
 * review R2 m1): a player who has just walked up to the desk reads as following an owner who
 * leaves the same way, and she is gone before the window clears. This does not loosen the
 * follower rule for anyone else: it needs her own PC in the tap. Never a hostile NPC, nor
 * one in knockback, nor one standing still.
 *
 * @param {object} sprite - the NPC sprite
 * @param {Iterable<string>} objectIds - ids of the objects under the tap (or in reach)
 * @param {{leftBy: function(string, string): boolean}} [ws] - window.workstationState
 */
export function npcLeftObject(sprite, objectIds, ws = W().workstationState) {
    if (!sprite?.npcId || !ws || typeof ws.leftBy !== 'function') return false;
    if (sprite.knockbackTimer) return false;
    const hostile = W().npcHostileSystem?.isNPCHostile;
    if (typeof hostile === 'function') {
        try { if (hostile(sprite.npcId)) return false; } catch (e) { /* treat as not hostile */ }
    }
    const v = sprite.body?.velocity;
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y) || Math.hypot(v.x, v.y) < 10) return false;
    for (const id of (objectIds || [])) {
        if (!id) continue;
        try { if (ws.leftBy(id, sprite.npcId)) return true; } catch (e) { /* no answer: not left */ }
    }
    return false;
}

/** The id an object sprite is known by (scenario id first). */
export function objectIdOf(obj) {
    return obj?.scenarioData?.id ?? obj?.objectId ?? null;
}

/**
 * Whether an NPC gives way to an object near the player: walking away (the tracker), or
 * on the move from one of `objectIds` they have just left (npcLeftObject).
 */
export function npcGivesWay(player, sprite, objectIds = [], now = Date.now(), tracker = walkAwayTracker) {
    return npcWalkingAway(player, sprite, now, tracker) || npcLeftObject(sprite, objectIds);
}

/**
 * Drop NPCs who are walking away from a tap's pick list when an object (not a chair)
 * was gathered with them: the player tapped the thing, not the person leaving it.
 * The NPC stays when nothing else is there.
 *
 * @param {Array<{isObject?:boolean, isChair?:boolean, leavingNpc?:boolean}>} candidates
 */
export function withoutLeavingNpcsIfObjects(candidates) {
    if (!candidates.some(c => c.isObject && !c.isChair)) return candidates;
    return candidates.filter(c => !c.leavingNpc);
}

/**
 * The NPCs sitting on a seat. A one-place chair holds its occupant in chair.seatedBy (set by
 * seating.js when an NPC takes or reserves it); a sofa or bench with several places keeps one
 * entry per place in chair._places and reads seatedBy 'full' only once every place is taken, so
 * both are read. A click or E on that person is for the person: "A chair." is wrong when the
 * centre of a seated NPC is clicked, and the chair's reach (its nearest edge) differs from hers
 * (her centre), so a player in reach of the seat but not of her used to get the seat.
 *
 * @param {?object} seat - the chair sprite (seatedBy, _places)
 * @param {Array<object>} npcSprites - NPC sprites to look through (npcId, visible, destroyed, active)
 * @param {object} [deps]
 * @param {function(object): boolean} [deps.isKo] - the NPC is knocked out (she is not a person to talk to)
 * @param {function(object, object): boolean} [deps.isSeated] - (npc, seat): she is actually on it now, not
 *   just holding a reservation while she walks over (seating.js reserves swivel chairs early)
 * @returns {Array<object>}
 */
export function seatOccupants(seat, npcSprites, deps = {}) {
    if (!seat || !Array.isArray(npcSprites)) return [];
    const ids = new Set(Object.values(seat._places || {}));
    if (seat.seatedBy) ids.add(seat.seatedBy);
    ids.delete('full');
    ids.delete('player');
    if (!ids.size) return [];
    return npcSprites.filter(n => n && ids.has(n.npcId) && !isGone(n) && n.visible !== false && n.active !== false
        && !(deps.isKo && deps.isKo(n)) && (!deps.isSeated || deps.isSeated(n, seat)));
}

/** The first NPC sitting on a seat (seatOccupants), or null. */
export function seatOccupant(seat, npcSprites, deps = {}) {
    return seatOccupants(seat, npcSprites, deps)[0] || null;
}

/**
 * Whether a tap on an NPC-occupied seat is for an occupant (seatOccupants): that occupant's
 * frame holds the tap and the tap is on her figure (deps.npcOnFigure). On a two-place sofa the
 * tap on the free place away from her still reaches the sofa. A tap on the chair away from
 * her (the empty part of its frame) still reaches the chair.
 *
 * @param {object} seat
 * @param {Array<object>} npcsUnderTap - NPC sprites whose frame holds the tap (findNPCsAtPosition)
 * @param {object} deps
 * @param {function(object): boolean} deps.npcOnFigure
 * @param {function(object): boolean} [deps.isKo]
 * @param {function(object, object): boolean} [deps.isSeated]
 * @returns {?object} the occupant, or null
 */
export function occupantUnderTap(seat, npcsUnderTap, deps) {
    return seatOccupants(seat, npcsUnderTap, deps).find(n => deps.npcOnFigure(n)) || null;
}

// ---------------------------------------------------------------------------------------------------------
// The E pick (pickInteractable). E (interactions.js tryInteractWithNearest) and the E label (ui/info-label.js)
// both call it, so what the label names is what E acts on. It lives here, with no imports, so the node tests
// load it alone: what needs the engine (the wall test, the NPC body reach, the range constants) comes in
// through `deps`.
// ---------------------------------------------------------------------------------------------------------

/** The seat an NPC is sitting on now (seating.js keeps it on her behaviour), or null */
export function seatedChairOf(npcSprite) {
    const chair = npcSprite?.npcId ? W().npcBehaviorManager?.getBehavior?.(npcSprite.npcId)?._seat?.chair : null;
    return chair && !isGone(chair) && chair.active !== false ? chair : null;
}

/** She is on this seat now, not just holding its reservation */
export function npcSeatedOn(npcSprite, seat) {
    return seatedChairOf(npcSprite) === seat;
}

// Floor point under place `i` of a sofa or bench (seating.js placeFoot)
function placeFootPoint(chair, places, i) {
    return { x: chair.x + places[i][0], y: chair.y + chair.height };
}

function distSqTo(player, pt) {
    return (pt.x - player.x) ** 2 + (pt.y - player.y) ** 2;
}

// The player's foot point (body centre, as interaction-walls playerFeet): the sprite sits about 25 px above it
function footOf(player) {
    const c = player?.body?.center;
    return c && Number.isFinite(c.x) && Number.isFinite(c.y) ? c : { x: player.x, y: player.y };
}

// How much nearer (px) the player's feet must be to a free place's foot than to her own place's foot before E sits
// there instead of talking to her: standing on or close beside her always talks.
const FREE_PLACE_MARGIN = 10;
// A sofa whose sitter wins E sits behind everything else in score, past the widest aim term (180 deg x 1000)
const SOFA_SITTER_PENALTY = 400000;
/** Added to the score of a seat that is not the one the player sits on, and of an NPC who is leaving: E prefers anything else */
export const SEAT_PENALTY = 30000;

/**
 * The player is clearly nearer a free place of her sofa or bench than her own place (E there sits, not talks).
 * Takes the nearest free place, so it holds for any number of places.
 */
export function nearerFreePlace(player, npcSprite) {
    const chair = seatedChairOf(npcSprite);
    const b = chair ? W().npcBehaviorManager?.getBehavior?.(npcSprite.npcId)?._seat : null;
    const places = b?.seat?.places;
    if (!places || !places[b.place]) return false;
    const taken = chair._places || {};
    const free = places.map((_, i) => i).filter(i => !taken[i]);
    if (!free.length) return false;
    const feet = footOf(player);
    const d = (i) => Math.sqrt(distSqTo(feet, placeFootPoint(chair, places, i)));
    return Math.min(...free.map(d)) + FREE_PLACE_MARGIN < d(b.place);
}

/**
 * A seated NPC is reached from her seat, counted with her centre (the seat's reach is the one the
 * player sees, and the seat can hide her from the centre). A one-place chair counts its nearest
 * edge; a sofa or bench counts her own place's foot only, so its far end does not reach her.
 * Used by E, the label, the talk icon and the tap, so the screen shows what E does. `chosen`: the player tapped
 * her own figure or picked her from a menu, so a nearer free place beside her does not take her out of reach.
 */
export function seatedNpcReachDistSq(player, npcSprite, distSq, { chosen = false } = {}) {
    const chair = seatedChairOf(npcSprite);
    if (!chair) return distSq;
    const b = W().npcBehaviorManager?.getBehavior?.(npcSprite.npcId)?._seat;
    const places = b?.seat?.places;
    if (!chosen && nearerFreePlace(player, npcSprite)) return Infinity; // the free place is the player's: E sits, so no icon or E talk for her
    if (places && places[b.place]) return Math.min(distSq, distSqTo(player, placeFootPoint(chair, places, b.place)));
    const dx = reachX(chair, player.x) - player.x;
    const dy = reachY(chair, player.y) - player.y;
    return Math.min(distSq, dx * dx + dy * dy);
}

/**
 * The nearest thing E would act on: the pick behind tryInteractWithNearest, and the label's. Score is angular
 * closeness (primary, x1000) plus distance; a chair other than the player's own, and an NPC walking away, take
 * +SEAT_PENALTY; a seated player's desk computer wins unless an NPC is better aimed (seatedPcWins).
 *
 * @param {object} player
 * @param {object} deps
 * @param {object} deps.rooms - the rooms map (objects, doorSprites, npcSprites)
 * @param {number} deps.range - INTERACTION_RANGE
 * @param {number} deps.rangeSq - INTERACTION_RANGE_SQ
 * @param {function(object, object, number): number} deps.npcReachDistSq - npc-reach.js
 * @param {function(object, object): boolean} deps.lineClear - interaction-walls.js interactionLineClear
 * @returns {?{kind: 'object'|'door'|'npc', target: object, objX: number, objY: number, fromX: number, fromY: number, score: number}}
 *   objX/objY/fromX/fromY: the aim point and the point it is aimed from (E turns the player by them)
 */
/**
 * A shared-column doorway (R4 plan section 5) has one sprite in each of the two rooms, at the same point, so a
 * picker that scores both sees a tie and keeps whichever room loaded first. True when `door` is the twin of a
 * shared doorway whose other sprite belongs to the room the player is standing in: the one in the player's own
 * room wins (it is the one the tap path picks, game.js), whichever of them is drawn. False for every unshared
 * door, so those are scored exactly as before.
 */
export function sharedTwinYieldsToCurrentRoom(door, rooms, currentRoom) {
    const p = door?.doorProperties;
    if (!p || !p.shared || !currentRoom || p.roomId === currentRoom) return false;
    if (p.connectedRoom !== currentRoom) return false;
    const mine = rooms?.[currentRoom]?.doorSprites;
    if (!mine) return false;
    return Object.values(mine).some(o => o && o !== door && o.active && o.doorProperties && o.doorProperties.shared
        && o.doorProperties.roomId === currentRoom && o.doorProperties.connectedRoom === p.roomId
        && Math.abs(o.x - door.x) < 2 && Math.abs(o.y - door.y) < 2);
}

// A written card just put down is often put down in the wrong place: for a minute, taking it
// back wins over another object beside it (a tap and E), with no "Interact with" menu.
export const FRESH_CARD_MS = 60000;
export function isFreshCard(obj, now = Date.now()) {
    return !!obj?._droppedAt && now - obj._droppedAt < FRESH_CARD_MS;
}

/**
 * The tap's one pick when a fresh card is among `candidates` (game.js gatherInteractablesNearClick), or
 * null for the usual pick. A tap on something else, and not on the card, is left to that thing.
 */
export function freshCardPick(candidates, now = Date.now()) {
    const card = candidates.find(c => c.isObject && isFreshCard(c.sprite, now));
    if (!card) return null;
    const onIt = (c) => !!(c.onObjectPixels || c.underTap);
    return onIt(card) || !candidates.some(onIt) ? card : null;
}

export function pickInteractable(player, deps) {
    const { rooms, range, rangeSq: INTERACTION_RANGE_SQ, lineClear } = deps;
    const reachNpc = deps.npcReachDistSq;
    const INTERACTION_RANGE = range;
    const px = player.x;
    const py = player.y;
    const facingAngle = directionAngle(player.direction || 'down'); // Phaser: right 0, down 90, left 180, up 270

    // The angle is taken from (fromX, fromY): the player's centre by default (NPCs); scenario objects are scored by aimDiff
    function angularDiff(objX, objY, fromX = px, fromY = py) {
        let angle = Math.atan2(objY - fromY, objX - fromX) * 180 / Math.PI;
        angle = (angle + 360) % 360;
        let diff = Math.abs(facingAngle - angle);
        if (diff > 180) diff = 360 - diff;
        return diff;
    }

    let best = null;
    let bestScore = Infinity;
    // The best desk computer in front of a seated player (isSeatedDeskPc), kept apart: it wins over everything but a better-aimed NPC
    let bestPc = null;
    let bestPcScore = Infinity;
    let bestFacedDoor = null;
    let bestNpc = null; // the best NPC apart: a better-aimed colleague beats the PC even when a mug scored best overall
    let bestNpcScore = Infinity;
    let freshCard = null; // a written card just dropped (isFreshCard)
    const seatedOn = W().seating?.currentSeat?.() || null;

    // Ids of the objects in reach: an owner on the move from her own PC among them gives way (review R2 m1)
    const inReachIds = [];

    function consider(kind, objX, objY, rangeSq, npcSprite = null, target = npcSprite, faceX = objX, faceY = objY, entity = target) {
        const dx = objX - px;
        const dy = objY - py;
        const plainSq = dx * dx + dy * dy;
        const npcSq = npcSprite ? reachNpc(player, npcSprite, plainSq) : plainSq;
        const distSq = npcSprite ? seatedNpcReachDistSq(player, npcSprite, npcSq) : npcSq; // clearly nearer the free place of a sofa she shares, it returns Infinity: E is for the sofa
        if (distSq > rangeSq) return;
        if (target && !lineClear(player, target)) return; // wall between
        if (target && !npcSprite) inReachIds.push(objectIdOf(target));
        const dist = Math.sqrt(distSq);
        // A scenario object is scored by aimDiff (feet to centre, or the body to the top edge of a short prop when that is the smaller angle)
        let aim = { x: faceX, y: faceY, fromX: px, fromY: py };
        let aimAngle = angularDiff(faceX, faceY);
        if (target && !npcSprite && !target.doorProperties) {
            aim = aimDiff(player, target, faceX, faceY, facingAngle);
            aimAngle = aim.diff;
        }
        let score = aimAngle * 1000 + dist; // angle to the object's aim point, range to its nearest part
        // A chair loses to anything else faced. A sofa whose sitter E would talk to loses to her outright: standing on her
        // figure the aim at her centre is arbitrary (up to 180 x 1000), which the plain penalty would not outweigh.
        if (target && !npcSprite && W().seating?.isSeat(target) && !sofaFreePlaceWins(target)) score += sofaSitterTalkFirst(target) ? SOFA_SITTER_PENALTY : SEAT_PENALTY;
        if (npcSprite && npcGivesWay(player, npcSprite, inReachIds)) score += SEAT_PENALTY; // so does someone walking away (q55 d)
        const pick = { kind, target: entity, objX: aim.x, objY: aim.y, fromX: aim.fromX, fromY: aim.fromY, score, dist, aimAngle };
        // The nearest door in front of the player, kept apart: it takes E from an object that is no nearer (below)
        if (kind === 'door' && aimAngle <= DOOR_FACED_DEG && (!bestFacedDoor || dist < bestFacedDoor.dist)) bestFacedDoor = pick;
        if (isSeatedDeskPc(seatedOn, npcSprite ? null : target, aimAngle) && score < bestPcScore) { bestPcScore = score; bestPc = pick; }
        if (npcSprite && score < bestNpcScore) { bestNpcScore = score; bestNpc = pick; }
        if (score < bestScore) { bestScore = score; best = pick; }
        if (kind === 'object' && isFreshCard(target) && (!freshCard || score < freshCard.score)) freshCard = pick;
    }

    // E/W side doors are centered on their tile but the player stands at floor level (tile bottom).
    // Anchor to the floor of the tile and use a larger range to compensate for the vertical offset.
    const SIDE_DOOR_RANGE_SQ = INTERACTION_RANGE_SQ * 4; // 2x radius
    const SIDE_DOOR_Y_OFFSET = INTERACTION_RANGE / 2;    // half-tile down to floor level

    const npcsToConsider = [];
    let npcList = null;
    const allNpcs = () => npcList || (npcList = Object.values(rooms).flatMap(r => r.npcSprites || []));
    const npcKo = (n) => !!W().npcHostileSystem?.isNPCKO?.(n.npcId);
    const sittersOn = (seat) => allNpcs().filter(n => n.active !== false && !npcKo(n) && npcSeatedOn(n, seat));
    // A sofa with sitters, the player clearly nearer a free place than every one of their places (E sits there). Any number of places:
    // one sitter the player is not clearly away from keeps E for her.
    const sofaFreePlaceWins = (seat) => {
        if (!seat._places) return false;
        const sitters = sittersOn(seat);
        return sitters.length > 0 && sitters.every(n => nearerFreePlace(player, n));
    };
    // A sitter on this sofa that E would talk to: in her reach, and the player not clearly nearer a free place
    const sofaSitterTalkFirst = (seat) => !!seat._places && sittersOn(seat).some(n => !nearerFreePlace(player, n)
        && seatedNpcReachDistSq(player, n, reachNpc(player, n, (n.x - px) ** 2 + (n.y - py) ** 2)) <= INTERACTION_RANGE_SQ);
    Object.values(rooms).forEach(room => {
        if (room.objects) {
            Object.values(room.objects).forEach(obj => {
                if (!obj.active || !obj.interactable || !obj.visible) return;
                if (seatedOn && obj === seatedOn) return; // E from a chair reaches what's around it
                // A seat with no free place whose sitter (any of them, on a full sofa) is on it now is her, not "A chair." (seatOccupant);
                // she is considered below. A sofa with a free place stays, and loses to her by score.
                if (obj.seatedBy && W().seating?.isSeat(obj) && seatOccupant(obj, allNpcs(), { isKo: npcKo, isSeated: npcSeatedOn })) return;
                consider('object', reachX(obj, px), reachYSeated(obj, player, seatedOn), INTERACTION_RANGE_SQ, null, obj, aimX(obj), aimY(obj));
            });
        }

        if (room.doorSprites) {
            Object.values(room.doorSprites).forEach(door => {
                if (!door.active || !door.doorProperties) return;
                if (sharedTwinYieldsToCurrentRoom(door, rooms, W().currentPlayerRoom)) return; // the player's own side of a shared door wins the tie
                const dir = door.doorProperties.direction;
                if (dir === 'east' || dir === 'west') {
                    consider('door', door.x, door.y + SIDE_DOOR_Y_OFFSET, SIDE_DOOR_RANGE_SQ, null, null, door.x, door.y + SIDE_DOOR_Y_OFFSET, door); // doors: no wall test, as before
                } else {
                    consider('door', door.x, door.y, INTERACTION_RANGE_SQ, null, null, door.x, door.y, door);
                }
            });
        }

        if (room.npcSprites) {
            room.npcSprites.forEach(sprite => {
                if (!sprite.active || !sprite._isNPC || !sprite.visible) return;
                if (sprite.npcId && W().npcHostileSystem && W().npcHostileSystem.isNPCKO(sprite.npcId)) return;
                if (npcTalkMute(sprite.npcId)) return;   // nothing to act on: no prompt, and E goes to what else is in reach
                npcsToConsider.push(sprite);
            });
        }
    });
    // NPCs last, once every object in reach is known (inReachIds)
    npcsToConsider.forEach(sprite => consider('npc', sprite.x, sprite.y, INTERACTION_RANGE_SQ, sprite));

    if (bestPc) best = seatedPcWins(bestPcScore, bestNpcScore) ? bestPc : bestNpc; // the PC, or the NPC that is better aimed than it
    // A door the player faces and stands nearest to is what E opens, not a prop behind or beside it that scored a
    // few degrees better (the ca12 studio east door against the kiosk). Only against a plain object: a person, or
    // the desk computer a seated player faces, keeps what the scoring gave it.
    if (best && best.kind === 'object' && best !== bestPc && bestFacedDoor
        && best.aimAngle > DOOR_OBJECT_AIMED_DEG
        && bestFacedDoor.dist <= best.dist + DOOR_NEARER_SLACK_PX
        && bestFacedDoor.aimAngle <= best.aimAngle + DOOR_AIM_MARGIN_DEG) best = bestFacedDoor;
    // Over another object in reach only: a person or a door keeps E
    if (freshCard && best?.kind === 'object') best = freshCard;
    return best;
}

// ── Tap-to-talk stand point and the talk blocker (NPC talk-reach plan) ──────────────────────────────

/**
 * Where a tap-walk to a person should aim, as a feet target. Reach to a person is measured from the player's
 * sprite centre to hers (interactions.js), so the stand is built in that frame: the point `maxOffset` from the
 * `npcCentre` the caller passes along the line to the player. That centre is her reach centre (sprite.y plus her
 * `_reachDy`, game.js `npcReachCentre`), so a tall atlas's shifted centre is already in it; a 64px legacy
 * sprite's different feet offset is inside the measure the talk uses. The walk ends up to ARRIVAL_THRESHOLD (8px)
 * short of its target, so callers pass `maxOffset` of INTERACTION_RANGE - ARRIVAL_THRESHOLD - 2 (22px) and the
 * walk can never end past the 32px talk range. The old stop-short point (24px short of a point 3px below her
 * feet) ended 27 to 35px away, so the walk lost the coin toss at the edge of range.
 *
 * A static NPC (a body that can cover the sprite) is also reached to her body rectangle, the smaller measure
 * winning (npc-reach.js), so the stand is also built `maxOffset` outside that rectangle, and the shorter walk
 * of the two is returned. Her body is read by the caller, live, as { x, y, width, height }.
 *
 * @param {object} o
 * @param {{x:number,y:number}} o.playerSprite - the player's sprite position (the reach is measured from it)
 * @param {{x:number,y:number}} [o.playerFootD] - the player's body centre minus its sprite position
 * @param {{x:number,y:number}} o.npcCentre - her reach centre (sprite position plus `_reachDy`)
 * @param {?{x:number,y:number,width:number,height:number}} [o.bodyRect] - her body, for a static NPC only
 * @param {number} o.maxOffset
 * @returns {{x:number,y:number}} the feet target
 */
export function npcStandPoint({ playerSprite, playerFootD = { x: 0, y: 0 }, npcCentre, bodyRect = null, maxOffset }) {
    const fx = Number.isFinite(playerFootD.x) ? playerFootD.x : 0;
    const fy = Number.isFinite(playerFootD.y) ? playerFootD.y : 0;
    const unit = (dx, dy) => { const l = Math.hypot(dx, dy); return l > 0.001 ? { x: dx / l, y: dy / l } : { x: 0, y: 1 }; };
    const u = unit(playerSprite.x - npcCentre.x, playerSprite.y - npcCentre.y);
    const centreStand = { x: npcCentre.x + u.x * maxOffset + fx, y: npcCentre.y + u.y * maxOffset + fy };
    if (!bodyRect || !(bodyRect.width > 0) || !(bodyRect.height > 0)) return centreStand;
    const feet = { x: playerSprite.x + fx, y: playerSprite.y + fy };
    const nx = Math.max(bodyRect.x, Math.min(feet.x, bodyRect.x + bodyRect.width));
    const ny = Math.max(bodyRect.y, Math.min(feet.y, bodyRect.y + bodyRect.height));
    if (nx === feet.x && ny === feet.y) return centreStand;   // the feet are inside the body: no side to stand on
    const e = unit(feet.x - nx, feet.y - ny);
    const edgeStand = { x: nx + e.x * maxOffset, y: ny + e.y * maxOffset };
    const walk = (p) => Math.hypot(p.x - feet.x, p.y - feet.y);
    return walk(edgeStand) < walk(centreStand) ? edgeStand : centreStand;
}

/** The least cost bound, in cells, of the all-sides stand search */
export const STAND_BOUND_FLOOR = 60;

/**
 * The stand point for a tap on a person, searched on every side. `npcStandPoint` aims along the line from her to
 * the player, which lands inside a table when one lies between them; the walk then snaps to the nearest open cell,
 * still on the near side and out of talk range. This keeps that point when it is usable (open floor, and either
 * outside her berth or with a direct line from the feet: the open-floor behaviour is unchanged), and otherwise looks
 * at every walkable grid cell round her that the talk will accept and returns the one with the cheapest walk over
 * the grid (8-connected Dijkstra from the feet), so the player's own side wins whenever it works and the far side
 * is used when it does not.
 *
 * One search covers both reach tiers. A cell inside `inReach` (the talk opens even if the walk ends a few px short)
 * costs its walk only. A cell inside `inReachNear` but not `inReach` (the walk must end tight, `arrival: 2`) costs
 * its walk plus `nearExtra` cells, so a cell straight across a counter at 23 to 30 px beats a long walk round to a
 * cell behind it, but a near-tier cell never beats a sure one that is about as far. Cells of the near tier come back
 * with `arrival: 2`.
 *
 * @param {object} o
 * @param {{x:number,y:number}} o.stand - the line-based stand point (npcStandPoint)
 * @param {boolean} [o.standLineClear=true] - a direct line from the feet to `stand` (the walk's own direct test)
 * @param {{x:number,y:number}} o.feet - the player's feet now
 * @param {{x:number,y:number}} [o.start] - where the real walk would start from (findNearestWalkableStartCell: the
 *   nearest cell with a straight line from the feet); else the nearest open cell within 4 cells
 * @param {{x:number,y:number}} o.centre - her reach centre
 * @param {number} o.radius - how far from her centre to look (talk range)
 * @param {number[][]} o.grid - the world grid, 0 = walkable, indexed [row][col]
 * @param {{minX:number,minY:number,cols:number,rows:number,step:number}} o.bounds
 * @param {function({x:number,y:number}): boolean} o.inReach - the talk would open from feet here with the walk's slack
 * @param {function({x:number,y:number}): boolean} [o.inReachNear] - the talk would open from here after a tight arrival
 * @param {function({x:number,y:number}): boolean} [o.wallClear]
 * @param {Array<{cx1:number,cy1:number,cx2:number,cy2:number}>} [o.berth] - cells the player's walk avoids round a
 *   movable NPC body (npc-pathfinding.js _npcBerthBoxes). A goal inside one has no path, so such a cell is neither a
 *   candidate nor a step on the way. The cell the feet stand in is never avoided, as the search does.
 * @param {function(number,number): boolean} [o.seated] - true for a cell of a seated chair or sitter. The live grid
 *   leaves those out and every search blocks them again, so they are neither candidates nor steps
 * @param {number} [o.nearExtra=4] - extra walk cost, in cells, for a near-tier cell
 * @returns {?{x:number,y:number,arrival?:number}} a feet target, or null
 */
export function npcStandPointAllSides({ stand, standLineClear = true, feet, start: startPoint = null, centre, radius, grid, bounds,
    inReach, inReachNear = null, wallClear = () => true, berth = [], seated = null, nearExtra = 4 }) {
    if (!grid || !bounds || !feet || !centre) return null;
    const { minX, minY, cols, rows, step } = bounds;
    const cellOf = (x, y) => ({ cx: Math.floor((x - minX) / step), cy: Math.floor((y - minY) / step) });
    const own = cellOf(feet.x, feet.y);
    // The berths baked into a mask once: the search reads it per neighbour
    const berthMask = new Uint8Array(cols * rows);
    for (const b of berth) {
        for (let cy = Math.max(0, b.cy1); cy <= Math.min(rows - 1, b.cy2); cy++) {
            for (let cx = Math.max(0, b.cx1); cx <= Math.min(cols - 1, b.cx2); cx++) berthMask[cy * cols + cx] = 1;
        }
    }
    const avoided = (cx, cy) => !(cx === own.cx && cy === own.cy) && berthMask[cy * cols + cx] === 1;
    const open = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols && cy < rows && grid[cy]?.[cx] === 0 && !avoided(cx, cy)
        && !(seated && seated(cx, cy));
    const centreOf = (cx, cy) => ({ x: minX + cx * step + step / 2, y: minY + cy * step + step / 2 });
    if (stand) {
        const sc = cellOf(stand.x, stand.y);
        // Usable as it is: open floor, and not (in her berth with no direct line: the pathed walk avoids the berth,
        // finds no path to a goal in it and falls back to the nearest reachable cell, out of range). Same test as
        // standsInsideNpc in core/game.js
        // Seated chair cells and sitters are left out of the grid but every search blocks them: not open floor either
        const gridOpen = grid[sc.cy]?.[sc.cx] === 0 && !(seated && seated(sc.cx, sc.cy));
        const inBerth = sc.cx >= 0 && sc.cy >= 0 && sc.cx < cols && sc.cy < rows && avoided(sc.cx, sc.cy);
        if (gridOpen && !(inBerth && !standLineClear)) return null;
    }
    // Every walkable cell near her that the talk accepts, with its tier. The window is radius + 40: the candidate
    // is a player's feet and the reach is measured from her sprite-frame centre, and 40 covers the feet-to-centre
    // offset of the current atlases (a tighter window would drop cells the talk accepts)
    const want = new Map();
    const lo = cellOf(centre.x - radius - 40, centre.y - radius - 40), hi = cellOf(centre.x + radius + 40, centre.y + radius + 40);
    for (let cy = lo.cy; cy <= hi.cy; cy++) for (let cx = lo.cx; cx <= hi.cx; cx++) {
        if (!open(cx, cy)) continue;
        const c = centreOf(cx, cy);
        if (Math.hypot(c.x - centre.x, c.y - centre.y) > radius + 40) continue;
        if (inReach(c)) { if (wallClear(c)) want.set(cy * cols + cx, { c, extra: 0 }); }
        else if (inReachNear?.(c) && wallClear(c)) want.set(cy * cols + cx, { c, extra: nearExtra, arrival: 2 });
    }
    if (!want.size) return null;
    // Start where the real walk starts when told; else the nearest open cell within 4 cells of the feet
    let start = null;
    if (startPoint) {
        const sc = cellOf(startPoint.x, startPoint.y);
        if (open(sc.cx, sc.cy)) start = sc;
    }
    const fc = cellOf(feet.x, feet.y);
    for (let r = 0; r <= 4 && !start; r++) {
        let bd = Infinity;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (r && Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            if (!open(fc.cx + dx, fc.cy + dy)) continue;
            const d = dx * dx + dy * dy;
            if (d < bd) { bd = d; start = { cx: fc.cx + dx, cy: fc.cy + dy }; }
        }
    }
    if (!start) return null;
    // Cost bound, in cells: a walk longer than 3x the straight distance to her plus 20 cells is not one a tap on a
    // person should take (it leads round a whole room), and a sealed-off NPC would otherwise flood every cell the
    // player can reach, twice per tap. Past it the search ends and the caller keeps its own stand. Floored at 60
    // cells so a player close to her with a long table between them can still be led round it
    const bound = Math.max(STAND_BOUND_FLOOR, 3 * Math.hypot(feet.x - centre.x, feet.y - centre.y) / step + 20);
    // Dijkstra over the grid. A wanted cell settled at cost d totals d + its extra; the search runs on until the
    // cheapest open cost reaches the best total, since a later cell can have a smaller extra
    const dist = new Float64Array(cols * rows).fill(Infinity);
    const heap = [];   // [cost, index] binary min-heap
    const push = (c, i) => {
        heap.push([c, i]);
        let k = heap.length - 1;
        while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; }
    };
    const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
            heap[0] = last;
            let k = 0;
            for (;;) {
                const l = 2 * k + 1, r = l + 1; let m = k;
                if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
                if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
                if (m === k) break;
                [heap[m], heap[k]] = [heap[k], heap[m]]; k = m;
            }
        }
        return top;
    };
    const si = start.cy * cols + start.cx;
    dist[si] = 0; push(0, si);
    const D = Math.SQRT2;
    let best = null, bestTotal = Infinity;
    while (heap.length) {
        const [d, i] = pop();
        if (d > dist[i]) continue;
        if (d >= bestTotal || d > bound) break;
        const w = want.get(i);
        if (w && d + w.extra < bestTotal) { bestTotal = d + w.extra; best = w; }
        const cx = i % cols, cy = (i - cx) / cols;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = cx + dx, ny = cy + dy;
            if (!open(nx, ny)) continue;
            if (dx && dy && (!open(cx + dx, cy) || !open(cx, cy + dy))) continue;   // no cutting a corner
            const nd = d + (dx && dy ? D : 1);
            const ni = ny * cols + nx;
            if (nd < dist[ni]) { dist[ni] = nd; push(nd, ni); }
        }
    }
    if (!best) return null;
    return best.arrival ? { x: best.c.x, y: best.c.y, arrival: best.arrival } : { x: best.c.x, y: best.c.y };
}

// ── People with no conversation ─────────────────────────────────────────────────────────────────────────
// Everything here reads the NPC's record at the moment of asking: a story can be given or changed during play
// (changeStoryPath on an event mapping, a restored save).

/** Can a talk open a chat with this record? person-chat loads storyJSON or storyPath; a callId runs the pretext flow. */
export function npcHasConversation(npc) {
    return !!(npc && (npc.storyJSON || npc.storyPath || npc.callId));
}

// Topics said about something that is happening (npc-needs.js PICTURE_CHATTER): a failure, a workaround, a phone
// call, cake, a line for a listening window. Out of their moment a tap must not say them.
const SITUATIONAL = /^(grumble|wk_|work_fail|phone)|^(cake|station_fail|usb_refused|social_blocked|news|login_aloud)$/;
const isLine = l => typeof l === 'string' && l.trim() !== '';

function poolLines(pools) {
    const globals = W().gameState?.globalVariables || {};
    const open = gate => !gate || (typeof gate === 'string' ? !!globals[gate]
        : Object.entries(gate).every(([name, value]) => globals[name] === value));
    if (!pools || typeof pools !== 'object') return [];
    return Object.entries(pools).flatMap(([topic, pool]) => {
        if (SITUATIONAL.test(topic)) return [];
        if (Array.isArray(pool)) return pool.filter(isLine);
        return pool && open(pool.requireGlobal) && Array.isArray(pool.lines) ? pool.lines.filter(isLine) : [];
    });
}

/**
 * The lines this person can say when tapped: their own everyday chatter pools, else what they have already said
 * (fired barks are in the history). Never a line authored for an event that has not happened.
 */
export function npcSpokenLines(npc) {
    if (!npc) return [];
    const chatter = poolLines(npc.chatter);
    if (chatter.length) return chatter;
    return (W().npcManager?.conversationHistory?.get?.(npc.id) || [])
        .filter(m => m?.type === 'npc').map(m => m.text).filter(isLine);
}

// Only someone standing in the world: rooms.js gives a sprite to 'person' and 'both' records.
const isPerson = npc => npc?.npcType === 'person' || npc?.npcType === 'both';

/**
 * No conversation and nothing to say: talk is not offered at all. An unknown id is left to the talk's own warning.
 * Never for a hostile or knocked-out person: E, a tap and the toast treat them as they would anyone hostile or down.
 */
export function npcTalkMute(npcId) {
    const combat = W().npcHostileSystem;
    if (combat?.isNPCHostile?.(npcId) || combat?.isNPCKO?.(npcId)) return false;
    const npc = npcId ? W().npcManager?.getNPC?.(npcId) : null;
    return isPerson(npc) && !npcHasConversation(npc) && npcSpokenLines(npc).length === 0;
}

export const SPOKEN_TAP_GAP_MS = 3000;
const spokenTaps = new WeakMap();   // npc record -> { at, n }

/** A person a talk opens no chat with (talkWithoutConversation takes it). */
export const npcOnlyBarks = npc => isPerson(npc) && !npcHasConversation(npc);

/**
 * A talk with a person who has no conversation: say one of their lines as a bark (nothing when they have none).
 * Returns true when it took the talk, so no chat opens; false when there is a conversation to open.
 */
export function talkWithoutConversation(npcId, now = Date.now()) {
    const npc = npcId ? W().npcManager?.getNPC?.(npcId) : null;
    if (!npcOnlyBarks(npc)) return false;
    const lines = npcSpokenLines(npc);
    const last = spokenTaps.get(npc);
    if (!lines.length || (last && now - last.at < SPOKEN_TAP_GAP_MS)) return true;
    const n = last ? last.n + 1 : 0;
    spokenTaps.set(npc, { at: now, n });
    (W().barkSystem || W().npcManager.barkSystem)?.showBark({
        npcId: npc.id,
        npcName: npc.displayName,
        message: lines[n % lines.length],
        avatar: npc.avatar,
        useTTS: npc.npcType === 'person' && !!npc.voice,
        openPhone: false   // there is no thread to open
    });
    return true;
}

/**
 * Is a talk with this person refused outright? True for a hostile one (a tap or E shows the "past talking" toast, no punch), for one
 * with no conversation and no lines (npcTalkMute) and for
 * one walking out of the room (systems/npc-walk.js; handleObjectInteraction ignores her). Not the same as
 * npcWalkingAway, the follower tracker E and the tap use to let a leaving owner give way. A locked social
 * channel is left out: its refusal explains itself with a toast. Drives the talk icon and tryInteractWithNPC,
 * so the icon shows exactly when a talk would open.
 */
export function npcTalkBlocked(sprite) {
    if (!sprite || !sprite.npcId) return false;
    const w = W();
    if (w.npcHostileSystem?.isNPCHostile?.(sprite.npcId)) return true;
    // A scene closes talk (talk-closed.js): no icon; a tap still reaches the tap gate, which says the refusal
    if (talkClosedByScene()) return true;
    return !!w.npcBehaviorManager?.isWalkingOut?.(sprite.npcId) || npcTalkMute(sprite.npcId);
}
