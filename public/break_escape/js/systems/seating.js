/**
 * Seating: the player sits on chairs, or stands on them.
 *
 * Interacting with a supported chair (E, or a click) puts the player on it. The
 * player sprite stays the physics/movement driver but is hidden; a separate sprite
 * shows the pose on the chair:
 *  - sit: the atlas's seated frame ("sit_<compass>_frame_000", made by
 *    tools/pixellab_pipeline.py import --sit-from);
 *  - stand: the player's idle animation, feet on the seat. An avatar without seated
 *    frames stands on the chair instead of sitting.
 *
 * Controls while on a chair:
 *  - Swivel chairs roll with the player: normal movement (keys or click-to-move)
 *    moves the chair, with no walk animation, and the seat turns to the direction of
 *    travel, snapped to the chair's valid facings.
 *  - Static chairs: any move (keys or a click) hops the player off.
 *  - Space: from sitting, stand up on the chair; from standing on it, jump off.
 *  - Punching or blocking gets the player off. E still reaches objects nearby
 *    (a desk PC) and gets off only when there's nothing else in reach.
 *
 * Layering (from the 8-direction render tests): facing away (N, NE, NW) the chair is
 * drawn over the player, so the backrest hides the torso; every other facing draws
 * the player over the chair, with armrest strips redrawn on top where a chair has them
 * (seated only: standing, the player is above the armrests).
 *
 * Anchors: seat points are in chair-texture pixels (origin top-left); hip points are
 * in the 80x80 character atlas frame (PixelLab 60px seated rotations pasted at +10,+12);
 * standing, the feet (the body collider's centre) go on the seat point.
 */

import { walkBoxClear, pathClear, chairRect, localStandGrid, nearestCell, floodStandCells, sweepBlock } from './seat-box.js';
import { COMPASS8, facingPointFrom } from './compass8.js';
import { breathRows, breathDown, updateBreath as spriteUpdateBreath, endBreath, prefersReducedMotion } from './sprite-breath.js';

export const COMPASS = COMPASS8;
const REAR = new Set(['north', 'north-east', 'north-west']);

const PLAYER_TO_COMPASS = {
    'down': 'south', 'down-right': 'south-east', 'right': 'east', 'up-right': 'north-east',
    'up': 'north', 'up-left': 'north-west', 'left': 'west', 'down-left': 'south-west'
};
const COMPASS_TO_PLAYER = Object.fromEntries(Object.entries(PLAYER_TO_COMPASS).map(([k, v]) => [v, k]));

// Where the sitter's hips are in the atlas frame, per facing.
const SIT_HIP = {
    'south': [40, 52], 'south-east': [39, 54], 'east': [35, 52], 'north-east': [36, 52],
    'north': [40, 50], 'north-west': [44, 52], 'west': [45, 52], 'south-west': [41, 54]
};

// Atlases differ by a pixel or two in where the seated figure lands on the 80x80 canvas
// (the converter centres each character on its own standing pose), so SIT_HIP is
// corrected per atlas from the sit_south frame's opaque bounds, measured once. The
// reference is female_hacker_hood_v2: columns 28-51, last row 71.
const SIT_REF = { centreX: 39.5, bottom: 71 };
const hipShift = new Map();

function sitShift(textureKey) {
    if (hipShift.has(textureKey)) return hipShift.get(textureKey);
    let shift = { x: 0, y: 0 };
    try {
        const tm = window.game?.textures;
        const frame = tm?.getFrame(textureKey, 'sit_south_frame_000');
        if (frame && tm.getPixelAlpha) {
            let minX = Infinity, maxX = -1, bottom = -1;
            for (let y = 0; y < frame.height; y++) {
                for (let x = 0; x < frame.width; x++) {
                    if (tm.getPixelAlpha(x, y, textureKey, 'sit_south_frame_000') > 0) {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        bottom = y;
                    }
                }
            }
            if (bottom >= 0) shift = { x: Math.round((minX + maxX) / 2 - SIT_REF.centreX), y: bottom - SIT_REF.bottom };
        }
    } catch (e) { /* keep the reference anchors */ }
    hipShift.set(textureKey, shift);
    return shift;
}

/** Hip point in the atlas frame for this texture and facing. */
function sitHip(textureKey, facing) {
    const h = SIT_HIP[facing], d = sitShift(textureKey);
    return [h[0] + d.x, h[1] + d.y];
}

// ---- breathing (systems/sprite-breath.js): a seated figure's head and shoulders sink 1px and
// rise again on a slow cycle. Off under reduced motion and while a needs NPC types (the typing
// bob moves the whole figure instead). breathRows and breathDown stay exported from here.
export { breathRows, breathDown };
// Tests (test/js/sprite-breath.test.mjs pins the seated output against a recorded trace)
export { updateBreath as updateSeatedBreath, endBreath as endSeatedBreath };

/**
 * Drop a seated NPC's breathing image and crop (setNPCVisible hides it). A hidden NPC's body is
 * off, so NPCBehavior.update never runs for it and nothing else would hide the image: it would
 * stay drawn on the chair, a head and shoulders with no body, until a reload. updateSeatedNPC
 * starts it again when the NPC is shown.
 */
export function endNpcBreath(behavior) {
    if (behavior?._seat) endBreath(behavior._seat, behavior.sprite);
}

/** Seated breathing: the moving image sits a tenth of a seat depth step above the sitter. */
function updateBreath(holder, sprite, on) {
    spriteUpdateBreath(holder, sprite, on, SEAT_DEPTH_STEP / 10);
}

// Seat point per facing for each chair shape. front: [x, y, w, h] strips of the chair
// (armrests) drawn over the sitter.
const FAMILIES = {
    exec: {
        // facing away, 4px higher than the seat itself so the hood clears the tall backrest
        seat: { 'south': [19, 37], 'south-east': [21, 34], 'east': [16, 31], 'north-east': [20, 26],
                'north': [19, 26], 'north-west': [18, 26], 'west': [22, 31], 'south-west': [17, 34] },
        front: { 'south': [[0, 24, 8, 14], [30, 24, 8, 14]] }
    },
    office40: {
        seat: { 'south': [19, 21], 'south-west': [21, 21], 'west': [23, 21], 'north-west': [21, 20],
                'north': [19, 20], 'north-east': [17, 20], 'east': [16, 21], 'south-east': [17, 21] },
        front: { 'south': [[6, 15, 6, 12], [28, 15, 6, 12]] }
    },
    // oak banker's swivel chair (lodge office), 32 x 44 frames; arms drawn over the sitter facing south
    oak32: {
        seat: { 'south': [16, 24], 'south-east': [16, 23], 'east': [15, 24], 'north-east': [16, 22],
                'north': [16, 22], 'north-west': [16, 22], 'west': [17, 24], 'south-west': [16, 23] },
        front: { 'south': [[1, 13, 6, 10], [25, 13, 6, 10]] }
    },
    white32: {
        seat: { 'south': [16, 11], 'south-west': [17, 11], 'west': [18, 11], 'north-west': [17, 10],
                'north': [16, 10], 'north-east': [15, 10], 'east': [14, 11], 'south-east': [15, 11] }
    }
};

// Swivel chairs: rotation texture base -> shape and frame order. The rotation sheets
// don't share one order (checked by eye on every frame): order 'cw' lists the frames in
// COMPASS order (S, SE, E, NE, ...), 'ccw' the other way (S, SW, W, NW, ...), each from
// its start facing. Frame 1 is south for most, north for chair-white-1.
// chair-darkgray-1-rotate4/6 were NE/NW until 2026-11-30 (the files are swapped now, so the
// spin, which steps through the files in order, turns smoothly too).
// test/js/seating.test.mjs pins every table.
const SWIVEL_SEATS = {
    'chair-exec-rotate':       { family: 'exec',     order: 'cw',  start: 'south' },
    // recoloured from the exec frames (tools/recolour_exec_chair.py)
    'chair-duty-rotate':       { family: 'exec',     order: 'cw',  start: 'south' },
    'chair-oak-rotate':        { family: 'oak32',    order: 'cw',  start: 'south' },
    'chair-darkgray-1-rotate': { family: 'office40', order: 'ccw', start: 'south' },
    'chair-grey-1-rotate':     { family: 'office40', order: 'ccw', start: 'south' },
    'chair-grey-4-rotate':     { family: 'office40', order: 'ccw', start: 'south' },
    // recoloured from the darkgray-1 frames (tools/recolour_chair_rotation.py)
    'chair-darkgreen-1-rotate': { family: 'office40', order: 'ccw', start: 'south' },
    'chair-grey-2-rotate':     { family: 'office40', order: 'ccw', start: 'south' },
    'chair-white-1-rotate':    { family: 'white32',  order: 'ccw', start: 'north' },
    'chair-white-2-rotate':    { family: 'white32',  order: 'ccw', start: 'south' }
    // valid: [...] (a subset of COMPASS) limits a chair's facings; default all 8
};

// Static chairs: texture -> the one way they face and the seat point.
const HOSPITAL_S = { facing: 'south', seat: [8, 15] };
const HOSPITAL_N = { facing: 'north', seat: [8, 13] };
const STATIC_SEATS = {
    hospital_chair_south: HOSPITAL_S, aw_chair_south_charcoal1: HOSPITAL_S, aw_chair_south_slate1: HOSPITAL_S,
    hospital_chair_north: HOSPITAL_N, hospital_chair_north2: HOSPITAL_N,
    aw_chair_north_charcoal1: HOSPITAL_N, aw_chair_north_slate1: HOSPITAL_N,
    exec_chair_back1: { facing: 'north', seat: [19, 26] },
    visitor_chair_back1: { facing: 'north', seat: [13, 22] },
    hq_intel_chair_n1: { facing: 'north', seat: [10, 16] },
    // the painted intel room's recolour of it (art set m08_intel): same 20x35 shape, same seat
    hq_intel_chair_n9: { facing: 'north', seat: [10, 16] },
    exec_chair_black1: { facing: 'south', seat: [16, 33] },
    aw_studio_chair_n1: { facing: 'north', seat: [16, 10] },
    m10_steel_chair1: { facing: 'south', seat: [8, 13] },
    // same sprite, seen from behind: the m10 core console chair faces Tesseract and the console
    m10_steel_chair_n1: HOSPITAL_N,
    // side-view sling chairs in receptions: left-1 faces west, right-1 east
    // seat 19 rows down (was 23: the sitter's feet went through the floor; SEATED_SCALE_AUDIT.md)
    'chair-waiting-left-1': { facing: 'west', seat: [24, 19] },
    'chair-waiting-right-1': { facing: 'east', seat: [10, 19] },
    aw_studio_chair_s1: { facing: 'south', seat: [16, 11] },
    // armchairs
    sofa1: { facing: 'south', seat: [26, 41] },
    club_chair_e1: { facing: 'east', seat: [16, 26] },
    club_chair_w1: { facing: 'west', seat: [20, 26] },
    leather_chair1: { facing: 'south', seat: [15, 30] },
    // sofas and benches: several places, each taken by one person (two fit at this scale)
    leather_sofa1: { facing: 'south', places: [[19, 25], [43, 25]] },
    uni_sofa2: { facing: 'south', places: [[21, 25], [42, 25]] },
    hce_bench1: { facing: 'south', places: [[19, 10], [41, 10]] },
    // the lodge: snug chairs are side-on (back post on the far side from the way they face)
    eh_lodge_snug_chair_e: { facing: 'east', seat: [8, 15] },
    eh_lodge_snug_chair_w: { facing: 'west', seat: [9, 15] },
    eh_lodge_pew: { facing: 'south', places: [[12, 13], [33, 13]] },
    lodge_wing_chair1: { facing: 'south', seat: [14, 23] },
    eh_lodge_settle: { facing: 'south', places: [[18, 16], [42, 16]] },
    lodge_chaise1: { facing: 'south', seat: [31, 30] },
    lodge_deckchairs1: { facing: 'south', seat: [15, 17] },
    // the ships' mess (eh03, eh04): backless benches either side of a table, three places each, 38 px apart.
    // _an is north of the table (sitter faces south, legs under it); _as south of it (faces north, back to the room)
    eh03e_mess_bench_an: { facing: 'south', bench: true, places: [[20, 10], [58, 10], [96, 10]] },
    eh03e_mess_bench_as: { facing: 'north', bench: true, places: [[20, 13], [58, 13], [96, 13]] },
    // the same benches at eh03's second table
    eh03e_mess_bench_bn: { facing: 'south', bench: true, places: [[20, 10], [58, 10], [96, 10]] },
    eh03e_mess_bench_bs: { facing: 'north', bench: true, places: [[20, 13], [58, 13], [96, 13]] },
    // eh03 ship chairs (ART1 D). Parka chair: a swivel seen from behind with a parka over the back (faces the wheel).
    // Radio and captain's chairs: back at the top, cushion below, so they face south. The workbenches
    // (eh03a_radio_bench, eh03c_engine_bench) and the stools laden with mugs and bottles are not seats.
    eh03h_parka_chair: { facing: 'north', seat: [15, 30] },
    eh03a_radio_chair: { facing: 'south', seat: [14, 22] },
    eh03a_captain_armchair: { facing: 'south', seat: [14, 22] },
    // R'lyeh's recolour of it: same 28x42 shape
    eh04g_captain_armchair: { facing: 'south', seat: [14, 22] },
    eh03a_captain_chair: { facing: 'south', seat: [10, 23] }
};

const ROLL_SPEED = 0.8;        // seated rolling speed, as a share of walking speed
const SEAT_DEPTH_STEP = 0.01;  // sitter just above/below the chair

/** A north-facing sitter is drawn under the chair's back; a backless bench hides nothing. */
const sitsBehind = (seat, facing) => REAR.has(facing) && !seat?.bench;

function frameOrder(spec) {
    const order = spec.order === 'cw' ? COMPASS.slice() : [COMPASS[0], ...COMPASS.slice(1).reverse()];
    const s = order.indexOf(spec.start);
    return [...order.slice(s), ...order.slice(0, s)];
}

function swivelBase(sprite) {
    if (!sprite?.isSwivelChair || !sprite.originalTexture) return null;
    return sprite.originalTexture.replace(/\d+$/, '');
}

/** Seat description for a chair sprite, or null if it can't be sat on. */
export function seatSpec(sprite) {
    if (!sprite) return null;
    const base = swivelBase(sprite);
    if (base && SWIVEL_SEATS[base]) {
        const spec = SWIVEL_SEATS[base];
        return { kind: 'swivel', base, spec, family: FAMILIES[spec.family], order: frameOrder(spec),
                 valid: spec.valid || COMPASS };
    }
    const key = sprite.texture?.key;
    if (!sprite.isSwivelChair && STATIC_SEATS[key]) return { kind: 'static', ...STATIC_SEATS[key] };
    return null;
}

/** True for a texture/image name that is a sittable static chair (rooms.js marks these interactable). */
export function isStaticSeatTexture(name) {
    return !!STATIC_SEATS[name];
}

export function isSeat(sprite) {
    return !!seatSpec(sprite);
}

export function hasSitFrames(textureKey) {
    const tex = window.game?.textures?.get(textureKey);
    return !!tex && tex.has('sit_south_frame_000');
}

function angleOf(compass) {
    return COMPASS.indexOf(compass) * 45;
}

/** Screen angle (radians, 0 = east, +y = south) of the way a compass facing points. */
function forwardRad(compass) {
    return (90 - angleOf(compass)) * Math.PI / 180;
}

/** Nearest valid facing to a wanted one. */
export function snapFacing(wanted, valid = COMPASS) {
    if (valid.includes(wanted)) return wanted;
    let best = valid[0], bestDiff = Infinity;
    for (const v of valid) {
        let d = Math.abs(angleOf(v) - angleOf(wanted)) % 360;
        if (d > 180) d = 360 - d;
        if (d < bestDiff) { bestDiff = d; best = v; }
    }
    return best;
}

/** Which way a chair faces now. */
export function chairFacing(chair, seat = seatSpec(chair)) {
    if (!seat) return null;
    if (seat.kind === 'static') return seat.facing;
    const idx = ((Math.floor(chair.currentFrame || 0) % 8) + 8) % 8;
    return seat.order[idx];
}

/** Turn a swivel chair to a facing (sets its texture and frame counter). */
export function setChairFacing(chair, facing, seat = seatSpec(chair)) {
    if (!seat || seat.kind !== 'swivel') return;
    const idx = seat.order.indexOf(facing);
    if (idx < 0) return;
    chair.currentFrame = idx;
    chair.rotationSpeed = 0;
    chair.spinDirection = 0;
    const tex = `${seat.base}${idx + 1}`;
    if (chair.texture.key !== tex && chair.scene.textures.exists(tex)) chair.setTexture(tex);
}

/** World point where the sitter's hips go on this chair (place `place` of a sofa), facing `facing`. */
function seatPoint(chair, seat, facing, place = 0) {
    const p = seat.kind === 'static' ? (seat.places ? seat.places[place] : seat.seat) : seat.family.seat[facing];
    return { x: chair.x + p[0], y: chair.y + p[1] };
}

// ---- occupancy. A chair holds one person (chair.seatedBy); a sofa or bench one per
// place (chair._places), and reads as seatedBy 'full' once every place is taken, so
// code that only asks "is it free?" keeps working.

/** Floor point under a place (or under the chair). */
function placeFoot(chair, seat, place = 0) {
    const x = seat?.places ? chair.x + seat.places[place][0] : chair.x + chair.width / 2;
    return { x, y: chair.y + chair.height };
}

/** Free places, nearest to `near` first (a plain chair: [0] if free). */
function freePlaces(chair, seat, near = null) {
    if (!seat?.places) return chair.seatedBy ? [] : [0];
    dropStaleBenchPlaces(chair, seat);
    const taken = chair._places || {};
    const free = seat.places.map((_, i) => i).filter(i => !taken[i]);
    if (near) {
        const d = i => { const f = placeFoot(chair, seat, i); return Math.hypot(f.x - near.x, f.y - near.y); };
        free.sort((a, b) => d(a) - d(b));
    }
    return free;
}

/** The bench place `who` already holds (reserved for the walk on), or undefined. */
function reservedPlace(chair, seat, who) {
    if (!seat?.bench) return undefined;
    const i = Object.keys(chair._places || {}).find(k => chair._places[k] === who);
    return i === undefined ? undefined : Number(i);
}

/** Take a place for `who`; returns its index, or -1 when the chair is full. */
function takePlace(chair, seat, who, near = null) {
    const held = who === 'player' ? undefined : reservedPlace(chair, seat, who);
    if (held !== undefined) return held;
    const i = freePlaces(chair, seat, near)[0];
    if (i === undefined) return -1;
    if (!seat?.places) { chair.seatedBy = who; return 0; }
    chair._places = chair._places || {};
    chair._places[i] = who;
    if (Object.keys(chair._places).length >= seat.places.length) chair.seatedBy = 'full';
    return i;
}

function releasePlace(chair, seat, place = 0) {
    if (seat?.places && chair._places) delete chair._places[place];
    delete chair.seatedBy;
}

/**
 * Bench only: drop a place whose holder is not on this bench any more (a sitter hidden or removed without
 * releasePlace). An NPC reserves its place for the walk on (startMount), so a holder whose seat move is to
 * this bench is kept.
 */
function dropStaleBenchPlaces(chair, seat) {
    if (!seat?.bench || !chair._places) return;
    for (const [i, who] of Object.entries(chair._places)) {
        if (who === 'player') {
            if (state?.chair === chair) continue;
        } else {
            if (typeof window.npcBehaviorManager?.getBehavior !== 'function') continue;
            const b = window.npcBehaviorManager.getBehavior(who);
            // A destroyed sprite holds nothing, whatever seat move it left behind. A hidden one is still alive
            const alive = b?.sprite && b.sprite.active !== false;
            if (alive && (b._seat?.chair === chair || b._seatMove?.chair === chair)) continue;
        }
        delete chair._places[i];
    }
    if (chair.seatedBy === 'full' && Object.keys(chair._places).length < seat.places.length) delete chair.seatedBy;
}

/** A bench's places for the needs system (which does not count the player), or null for any other seat. */
export function benchOccupancy(sprite) {
    const seat = seatSpec(sprite);
    if (!seat?.bench) return null;
    dropStaleBenchPlaces(sprite, seat);
    const who = Object.values(sprite._places || {});
    return { places: seat.places.length, taken: who.length, player: who.includes('player') ? 1 : 0, who };
}

/**
 * The floor across a backless bench from its table, behind place `place` or a little either side of it.
 * The spot must be clear of solid and movable bodies (`ignore` aside: someone may be standing there) and
 * reached from the bench's own edge, so a thin wall or rail is not skipped. null for any other seat, or
 * when there is no such spot.
 */
export function benchStandSpot(chair, seat, place = 0, ignore = []) {
    if (!seat?.bench) return null;
    const px = chair.x + seat.places[place][0];
    const away = seat.facing === 'south' ? -1 : 1;
    const edge = away < 0 ? chair.y : chair.y + chair.height;
    const scene = chair.scene || window.pathfindingManager?.scene;
    const people = [];
    scene?.physics?.world?.bodies?.iterate?.(b => {
        if (b.enable && !b.immovable && !ignore.includes(b.gameObject)) {
            people.push({ x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top });
        }
    });
    for (const x of [px, px - 12, px + 12]) {
        for (let extra = 0; extra <= 16; extra += 4) {
            const y = edge + away * (6 + extra);
            if (!scene || (walkBoxClear(scene, x, y, { ignore, extra: people })
                && pathClear(scene, { x, y: edge + away }, { x, y }, { ignore }))) return { x, y };
        }
    }
    return null;
}

// ---------------------------------------------------------------- player state

// The player's sit and stand are driven by physics, never by a jump of the body (user,
// 2026-11-11: hopping off could land through a wall; the last stretch to and from the seat
// was a teleport):
//  - getting on, the collider shrinks to the seated block and the player walks onto the seat
//    at walking pace, walls and furniture still in play (the swivel chair's own body is off);
//  - seated, the collider stays on: a swivel chair's driver has the chair's block, a static
//    seat's a small block where physics stopped it against the seat;
//  - getting off, the walking collider comes back where the seated one was, the player steps
//    to the landing spot (pickStandSpot) at walking pace and a swivel chair rolls back the other
//    way; the player and that chair don't collide until they no longer overlap.

// { chair, seat, facing, pose, sprite, overlays[], approach, footOffset, savedBody,
//   chairBodyWasEnabled, phase ('mount' while walking onto the seat, then 'seated'), mount, place }
let state = null;
// The step off a chair, once state is cleared: { target, frames, hist, pf, arrived, proxy,
// lift, off, jumpFrames }. proxy is set for a jump (the pose sprite carries on, on an arc).
let stepOff = null;
// Player/chair pairs whose collider is off until their bodies stop overlapping: [{ a, b }]
let ghosts = [];

export function isSeated() { return !!state; }
/** True while the player is walking onto a seat (isSeated() is already true). */
export function isMounting() { return state?.phase === 'mount'; }
/**
 * True while seating.js walks the player itself (onto a seat, or the step off one), from
 * afterPlayerMovement. player.js then leaves the velocity and animation alone: its no-target
 * branch zeroed the velocity and played idle every frame, so playWalk restarted the walk at
 * frame 0 each frame and the final stretch glided with no walk cycle.
 */
export function drivesPlayer() { return state?.phase === 'mount' || !!(stepOff && !stepOff.arrived); }
export function currentSeat() { return state?.chair || null; }
export function currentPose() { return state?.pose || null; }
/** The sprite drawn for the player while window.player is hidden (on a seat, or jumping off it), else null. */
export function playerFigure() { return stepOff?.proxy || (state?.phase === 'seated' ? state.sprite : null); }
/** A chair the map marked fixed (Tiled property `fixed`, rooms.js sets `fixedChair`): it never moves. */
export function isFixed(chair) { return !!chair?.fixedChair; }

export function canRoll() { return state?.phase === 'seated' && state.seat.kind === 'swivel' && !isFixed(state.chair); }

/** Whether the player's avatar has seated frames (otherwise it stands on chairs). */
export function canPlayerSit() {
    const player = window.player;
    return !!player && hasSitFrames(player.texture?.key);
}

/** Interaction entry point: get on a chair. Returns true when it handled the sprite. */
export function trySit(chair) {
    const seat = seatSpec(chair);
    if (!seat || !window.player?.body) return false;
    if (stepOff?.proxy) return true; // mid-jump
    if (state?.chair === chair) {
        // In a room with a high object, a tap on your own seat stands you on it, as Space does
        // (touch has no Space); a tap when already standing gets off as before
        if (tapStandsOnChair()) return onJumpKey();
        standUp();
        return true;
    }
    if (state) standUp();
    endStep();
    if (!freePlaces(chair, seat).length) return true; // taken: nothing happens
    sitOn(chair, seat, canPlayerSit() ? 'sit' : 'stand');
    return true;
}

/** Sitting (not mounting) in a room that has a high object (high-objects.js, through window). */
export function tapStandsOnChair() {
    return state?.phase === 'seated' && state.pose === 'sit'
        && !!window.highObjects?.roomHasHigh?.(window.currentPlayerRoom);
}

/**
 * Feet (body-collider centre) of a sprite, from its transform and body offset. Not
 * body.center: that is stale between a body.reset() and the next physics step.
 */
function bodyFeet(sprite) {
    const b = sprite.body;
    if (!b) return { x: sprite.x, y: sprite.y };
    return {
        x: sprite.x + (b.offset.x - sprite.displayOriginX) * sprite.scaleX + b.width / 2,
        y: sprite.y + (b.offset.y - sprite.displayOriginY) * sprite.scaleY + b.height / 2
    };
}
const playerFeet = bodyFeet;

/**
 * Move a sprite and its body together. Phaser 3.60's body.reset() puts the body at
 * the sprite's top-left, ignoring the body offset, until the next physics step, so
 * body.center reads wrong in between (the needs system reads it). Re-sync from the
 * sprite and set prev/prevFrame to match, so the post-update write-back adds nothing.
 */
function placeBody(sprite, x, y) {
    const b = sprite.body;
    if (!b) { sprite.setPosition(x, y); return; }
    b.reset(x, y);
    if (b.updateFromGameObject) {
        b.updateFromGameObject();
        b.prev.copy(b.position);
        b.prevFrame.copy(b.position);
        b.updateCenter?.();
    }
}

/** Move a sprite so its feet land on (x, y). */
function moveFeetTo(sprite, x, y) {
    const f = bodyFeet(sprite);
    placeBody(sprite, sprite.x + (x - f.x), sprite.y + (y - f.y));
}

/**
 * Collision box the driver takes on a swivel chair, centred on the chair body's centre
 * (the castor base under the seat): the chair's own body (SEAT_BOX_PLAN.md Q0; for the
 * office chairs that is seat-box.js SEAT_BLOCKS.office40, 18 x 8).
 */
export function seatedBlock(chairBody) {
    return { w: chairBody.width, h: chairBody.height };
}

/** The driver's collider on a static seat: smaller than the 18 x 10 walking box. */
export const STATIC_SEATED_BLOCK = { w: 12, h: 6 };

const WALK_SPEED = 150;          // px/s, utils/constants.js MOVEMENT_SPEED (not imported: test harness copies)
const MOUNT_SPEED = WALK_SPEED * 0.6;
const STEP_SPEED = WALK_SPEED * 0.6;
const ARRIVE_PX = 2;             // this close to the seat or the landing spot counts as there (the rest is placed)
const STUCK_WINDOW = 8;          // frames the player's progress check looks back over
const STUCK_FRACTION = 0.15;     // the window must cover this share of the distance a free walk covers (was a flat 0.25 px a frame)
const STILL_STEPS = 2;           // physics steps of stillness before the walk cycle drops to idle
const MOVE_ANIM_PX = 0.2;        // the walk cycle plays only if the feet moved this far since the last frame
const MOUNT_MAX_S = 1.5;         // seconds, not frames: a fast display must not cut a long walk short
const STEP_MAX_S = 1.0;
const SWIVEL_REACH_PX = 6;       // blocked this close to a swivel chair's castor: sit (the block was the chair's)
const STATIC_REACH_PX = 28;      // blocked this close to a static seat's foot: sit (stopped by the seat itself)
const CHAIR_PUSH = 70;           // px/s given to a swivel chair pushed back on standing; its drag (100) stops it in ~24 px
const JUMP_FRAMES = 19;          // ~320 ms at 60 fps
const JUMP_HEIGHT = 14;
const FRAME_S = 1 / 60;

/**
 * Windowed progress check shared by the player's seat mount and step off and the NPC walk.
 * `rec` is { hist: [] }; call once a tick with the distance left `d`, the tick time `dt` (s) and the
 * commanded `speed` (px/s). Returns true when a full `span` of ticks covered under `fraction` of what
 * a free walk covers in it. A flat per tick floor misread slow ticks (a throttled 20 fps loop, a frame
 * that ran no physics step, a body grinding past the walker) as stuck; a window averages them out.
 */
export function walkStalled(rec, d, dt, speed, span, fraction) {
    const hist = rec.hist || (rec.hist = []);
    hist.push(d);
    if (hist.length > span + 1) hist.shift();
    if (hist.length <= span) return false;
    const expected = Math.min(speed * dt, d);
    return hist[0] - d < span * expected * fraction;
}

/** The player's progress check: walkStalled with the player's window and fraction. */
export function playerWalkStalled(rec, d, dt, speed) {
    return walkStalled(rec, d, dt, speed, STUCK_WINDOW, STUCK_FRACTION);
}

/** Seconds this frame lasted (the loop's delta, else one physics step). */
export function frameSeconds(player) {
    // window.game is the Scene (core/game.js reassigns it), so the loop is on the Phaser.Game: scene.game / scene.sys.game
    const loop = player?.scene?.game?.loop ?? player?.scene?.sys?.game?.loop
        ?? window.game?.sys?.game?.loop ?? window.game?.game?.loop;
    const ms = loop?.delta;
    return ms > 0 ? Math.min(ms, 250) / 1000 : 1 / physicsFps(player);
}

/**
 * Play the walk cycle only while the feet really move; idle (once, not restarted each frame) when pushed
 * against something. Velocity set in one frame shows as movement in the next, so the first still frame of
 * a walk is not enough to drop to idle: the feet must be still for about two physics steps of time. Judged
 * by elapsed time, not frame count: a 144 Hz display has frames with no physics step in a row, and idling
 * on those restarted the walk cycle each time.
 */
export function walkOrIdle(rec, player, f, dx, dy, dt) {
    const moved = !rec.pf || Math.hypot(f.x - rec.pf.x, f.y - rec.pf.y) >= MOVE_ANIM_PX;
    rec.pf = { x: f.x, y: f.y };
    rec.stillS = moved ? 0 : (rec.stillS || 0) + dt;
    rec.stillN = moved ? 0 : (rec.stillN || 0) + 1;
    // Both: enough time (144 Hz frames with no step) and two still frames (a lagged first frame at 30 fps or less).
    if (rec.stillN < 2 || rec.stillS < STILL_STEPS / physicsFps(player) - 1e-6) playWalk(player, dx, dy);
    else if (player.isMoving) { player.isMoving = false; playIdle(player); }
}

function sitOn(chair, seat, pose) {
    const player = window.player;
    window.cancelClickToMove?.();
    player.body.setVelocity(0, 0);

    const approach = playerFeet(player);
    const placeIdx = takePlace(chair, seat, 'player', approach);
    if (placeIdx < 0) return false; // every place taken
    let facing;
    if (seat.kind === 'swivel') {
        facing = snapFacing(chairFacing(chair, seat), seat.valid);
        setChairFacing(chair, facing, seat);
    } else {
        facing = seat.facing;
    }

    const savedBody = {
        w: player.body.width, h: player.body.height,
        ox: player.body.offset.x, oy: player.body.offset.y,
        none: player.body.checkCollision.none
    };
    let footOffset, block;
    let chairBodyWasEnabled = false;
    if (seat.kind === 'swivel' && chair.body) {
        // The driver's body takes over the chair's footprint; the chair follows it once seated.
        footOffset = { x: chair.body.offset.x + chair.body.width / 2, y: chair.body.offset.y + chair.body.height / 2 };
        block = seatedBlock(chair.body);
        chair.body.setVelocity(0, 0);
        chairBodyWasEnabled = chair.body.enable;
        chair.body.enable = false;
    } else {
        // Static: the driver walks to the seat's foot; the seat's own body (a sofa's) stops it short.
        const pf = placeFoot(chair, seat, placeIdx);
        footOffset = { x: pf.x - chair.x, y: chair.height - 2 };
        block = STATIC_SEATED_BLOCK;
    }
    // Shrink round the same feet point, so nothing moves
    const cx = savedBody.ox + savedBody.w / 2, cy = savedBody.oy + savedBody.h / 2;
    player.body.setSize(block.w, block.h, false);
    player.body.setOffset(cx - block.w / 2, cy - block.h / 2);

    state = { chair, seat, facing, pose, sprite: null, overlays: [], approach, footOffset, savedBody,
              chairBodyWasEnabled, phase: 'mount', mount: { frames: 0, elapsed: 0, hist: [], pf: null },
              shownAnim: null, place: placeIdx };
    advanceMount();
    return true;
}

function mountTarget() {
    const { chair, footOffset } = state;
    return { x: chair.x + footOffset.x, y: chair.y + footOffset.y };
}

/** Walk the driver onto the seat; sit on arrival, or when blocked close enough. */
function advanceMount() {
    const player = window.player;
    const m = state.mount;
    const swivel = state.seat.kind === 'swivel';
    const t = mountTarget();
    const f = playerFeet(player);
    const dx = t.x - f.x, dy = t.y - f.y, d = Math.hypot(dx, dy);
    if (d <= ARRIVE_PX) {
        moveFeetTo(player, t.x, t.y);
        finishSit();
        return;
    }
    const dt = frameSeconds(player);
    const stalled = playerWalkStalled(m, d, dt, MOUNT_SPEED);
    m.frames++;
    m.elapsed += dt;
    if (stalled || m.elapsed > MOUNT_MAX_S) {
        // Reach is judged by the closest the feet got in the window: at low frame rates the swivel
        // mount swings past the seat and back, and this frame's d is just the swing's phase.
        if (Math.min(d, ...m.hist) <= (swivel ? SWIVEL_REACH_PX : STATIC_REACH_PX)) {
            // A swivel driver goes the last few px onto the chair's own spot (the chair stood
            // there); a static one sits where the seat stopped it, the pose drawn on the seat.
            if (swivel) moveFeetTo(player, t.x, t.y);
            finishSit();
        } else {
            cancelMount();
            window.gameAlert?.(SEAT_UNREACHABLE, 'info', 'Seat', 2500);
        }
        return;
    }
    // Never faster than lands on the seat within this frame's own time (as npcWalkTick does): below ~8 fps
    // 9 to 12 steps run per frame and a 60 Hz sized cap swings far past the seat, outgrowing the stall window.
    // The distance is a frame stale (the sprite lags the body), so a long frame closes only half of it:
    // closing all of it each frame never settles, it swings past and back at a constant amplitude.
    const step = 1 / physicsFps(player);
    const v = Math.min(MOUNT_SPEED, d / (Math.max(dt, step) * (dt > 2 * step ? 2 : 1)));
    player.body.setVelocity(dx / d * v, dy / d * v);
    walkOrIdle(m, player, f, dx, dy, dt);
    window.updatePlayerDepth?.(player.x, player.y);
}

/** On the seat: the pose sprite takes over from the (hidden) driver. */
function finishSit() {
    const player = window.player;
    const { chair, seat, facing, pose } = state;
    const scene = chair.scene;
    player.body.setVelocity(0, 0);
    window.cancelClickToMove?.(); // a click made while walking on doesn't drive the seat
    if (seat.kind === 'swivel') setChairFacing(chair, facing, seat);
    state.sprite = scene.add.sprite(0, 0, player.texture.key).setOrigin(0, 0);
    state.overlays = [0, 1].map(() => scene.add.image(0, 0, chair.texture.key).setOrigin(0, 0).setVisible(false));

    player.setVisible(false);
    player.anims.stop();
    player.isMoving = false;
    player.isSeated = true;
    player.direction = COMPASS_TO_PLAYER[facing];
    player.lastDirection = player.direction;
    state.phase = 'seated';
    state.mount = null;
    applyPose();
    place();
    window.eventDispatcher?.emit?.(pose === 'sit' ? 'player_sat' : 'player_stood_on_chair',
        { objectId: chair.objectId, facing });
}

/** Give up walking onto the seat: the walking body back, the chair as it was. */
function cancelMount() {
    const player = window.player;
    const { chair, seat, savedBody, chairBodyWasEnabled, place: placeIdx } = state;
    state = null;
    releasePlace(chair, seat, placeIdx);
    restoreBody(player, savedBody);
    if (seat.kind === 'swivel' && chair.body) {
        chair.body.enable = chairBodyWasEnabled;
        placeBody(chair, chair.x, chair.y);
        chair.body.setVelocity(0, 0);
        // The full body comes back wherever the mount walk stopped, which can be inside the
        // chair's footprint: let the two pass until they are apart, as standUp does.
        if (chair.body.enable) ghostPair(player, chair, () => state?.chair === chair);
    }
    // The full body comes back wherever the mount walk stopped, which can be inside the seat's
    // footprint (a chair's or a sofa's): let the two pass until they are apart, as standUp does.
    if (chair.body?.enable) ghostPair(player, chair, () => state?.chair === chair);
    player.isMoving = false;
    playIdle(player);
}

function restoreBody(player, savedBody) {
    player.body.setVelocity(0, 0);
    player.body.setSize(savedBody.w, savedBody.h, false);
    player.body.setOffset(savedBody.ox, savedBody.oy);
    player.body.checkCollision.none = savedBody.none;
}

/** The walk animation for a move by (dx, dy), as player.js picks it (flipped where there's no native left). */
function playWalk(player, dx, dy) {
    let dir = COMPASS_TO_PLAYER[compassToward(dx, dy)];
    const mgr = player.anims?.animationManager;
    let flip = false;
    if (dir.includes('left') && mgr && !mgr.exists(`walk-${dir}`)) { dir = dir.replace('left', 'right'); flip = true; }
    player.direction = dir;
    player.setFlipX?.(flip);
    const key = `walk-${dir}`;
    if (mgr?.exists(key) && player.anims.currentAnim?.key !== key) player.anims.play(key, true);
    player.isMoving = true;
    player.lastDirection = dir;
}

function playIdle(player) {
    const key = `idle-${player.direction || 'down'}`;
    if (player.anims?.animationManager?.exists(key)) player.anims.play(key, true);
}

/** Show the current pose on the proxy sprite. */
function applyPose() {
    const { sprite, pose, facing } = state;
    const player = window.player;
    if (pose === 'sit') {
        state.shownAnim = null;
        sprite.anims.stop();
        const frame = `sit_${facing}_frame_000`;
        if (sprite.frame.name !== frame) sprite.setFrame(frame);
    } else {
        const key = `idle-${COMPASS_TO_PLAYER[facing]}`;
        if (state.shownAnim !== key) {
            state.shownAnim = key;
            if (player.anims.animationManager.exists(key)) sprite.play(key, true);
            else sprite.setFrame(player.frame.name);
        }
    }
}

/**
 * Get off the chair: the walking body comes back where the seated one was, then the player
 * steps to the landing spot (or `spot`) with physics, and a swivel chair rolls back.
 * opts.step false: no step (a move key or a click on a static seat walks the player off
 * itself; a knockout stays put). opts.jump: the pose sprite carries on along an arc.
 */
export function standUp(spot = null, opts = {}) {
    if (!state) return false;
    if (state.phase === 'mount') { cancelMount(); return true; }
    const { step = true, jump = null, push = true } = opts;
    rideByTap = false;
    const player = window.player;
    const { chair, seat, sprite, overlays, savedBody, approach, chairBodyWasEnabled, facing, place: placeIdx } = state;
    endBreath(state, sprite);
    state = null;
    if (!jump) sprite.destroy();
    overlays.forEach(o => o.destroy());
    releasePlace(chair, seat, placeIdx);
    restoreBody(player, savedBody);

    // The player is already off the chair (state cleared, body restored), so a throw while
    // choosing the spot must not leave them invisible and "seated": step back to the approach
    // point and finish (SEAT_BOX_PLAN.md 1.3, R3 M1).
    if (!spot) {
        try {
            spot = landingSpot(chair, seat, facing, approach, true, placeIdx);
        } catch (e) {
            console.error('🪑 standUp: landing spot failed, back to where the player sat down', e);
            spot = approach;
            noteStand({ via: 'error-approach', x: approach?.x, y: approach?.y, forced: true });
        }
    }
    const from = playerFeet(player);
    const dist = spot ? Math.hypot(spot.x - from.x, spot.y - from.y) : 0;

    if (seat.kind === 'swivel' && chair.body) {
        chair.body.enable = chairBodyWasEnabled;
        placeBody(chair, chair.x, chair.y);
        chair.body.setVelocity(0, 0);
        if (chair.body.enable) {
            ghostPair(player, chair, () => state?.chair === chair);
            // Push the chair back, away from where the player steps (behind the sitter without a spot)
            let ux, uy;
            if (dist >= 1) { ux = (spot.x - from.x) / dist; uy = (spot.y - from.y) / dist; }
            else { const a = forwardRad(facing); ux = Math.cos(a); uy = Math.sin(a); }
            if (!isFixed(chair) && push) chair.body.setVelocity(-ux * CHAIR_PUSH, -uy * CHAIR_PUSH);   // a fixed chair stays
        }
    }

    player.isSeated = false;
    player.isMoving = false;
    stepOff = null;
    if (jump) {
        stepOff = { target: spot, frames: 0, elapsed: 0, hist: [], pf: null, arrived: !spot || dist <= ARRIVE_PX,
                    proxy: sprite, lift: jump.lift, off: jump.off, jumpFrames: JUMP_FRAMES, baseDepth: sprite.depth,
                    speed: Math.max(STEP_SPEED, dist / (JUMP_FRAMES * FRAME_S)) };
        player.setVisible(false);
        placeStepProxy();
    } else {
        player.setVisible(true);
        playIdle(player);
        if (step && spot && dist > ARRIVE_PX) {
            stepOff = { target: spot, frames: 0, elapsed: 0, hist: [], pf: null, arrived: false, proxy: null, speed: STEP_SPEED };
        }
    }
    window.eventDispatcher?.emit?.('player_stood', { objectId: chair.objectId });
    return true;
}

/** One frame of the step off: walk to the target, stop there or when blocked. */
function advanceStep() {
    const s = stepOff;
    const player = window.player;
    if (!player?.body) { endStep(); return; }
    s.frames++;
    const ko = window.playerHealth?.isKO?.();
    const busy = window.playerCombat?.isBlocking || /punch|jab/.test(player.anims?.currentAnim?.key || '');
    if (!s.arrived && (ko || (busy && !s.proxy))) s.arrived = true;
    if (!s.arrived) {
        const f = playerFeet(player);
        const dx = s.target.x - f.x, dy = s.target.y - f.y, d = Math.hypot(dx, dy);
        const dt = frameSeconds(player);
        const stalled = playerWalkStalled(s, d, dt, s.speed);
        s.elapsed += dt;
        if (d <= ARRIVE_PX) {
            moveFeetTo(player, s.target.x, s.target.y);
            s.arrived = true;
        } else if (stalled || s.elapsed > STEP_MAX_S) {
            s.arrived = true; // blocked: stay where physics stopped the player
        } else {
            const v = Math.min(s.speed, d * physicsFps(player));
            player.body.setVelocity(dx / d * v, dy / d * v);
            if (!s.proxy) walkOrIdle(s, player, f, dx, dy, dt);
            window.updatePlayerDepth?.(player.x, player.y);
        }
    }
    if (s.arrived) {
        player.body.setVelocity(0, 0);
        if (!s.proxy || s.frames >= s.jumpFrames) endStep();
    }
}

/** End the step off (the player keeps the spot they reached). */
function endStep() {
    const s = stepOff;
    if (!s) return;
    stepOff = null;
    const player = window.player;
    if (s.proxy) { s.proxy.destroy(); player?.setVisible(true); }
    if (player?.body) {
        player.body.setVelocity(0, 0);
        if (player.isMoving) { player.isMoving = false; playIdle(player); }
    }
}

/** The jump's pose sprite: on the driver's feet, lifted from the seat height down to the floor, on an arc. */
function placeStepProxy() {
    const s = stepOff;
    const player = window.player;
    if (!s?.proxy || !player) return;
    const t = Math.min(1, s.frames / s.jumpFrames);
    const f = playerFeet(player);
    s.proxy.setPosition(f.x - s.off.x + s.lift.x * (1 - t),
                        f.y - s.off.y + s.lift.y * (1 - t) - Math.sin(t * Math.PI) * JUMP_HEIGHT);
    window.updatePlayerDepth?.(player.x, player.y);
    s.proxy.setDepth(Math.max(s.baseDepth, player.depth + SEAT_DEPTH_STEP));
}

/** Turn off the collider(s) between a and b until their bodies stop overlapping (updateGhosts). */
function ghostPair(a, b, hold = null) {
    const had = ghosts.find(g => g.a === a && g.b === b);
    if (had) { had.hold = hold; return; }
    if (setPairCollide(a, b, false)) ghosts.push({ a, b, hold });
}

function setPairCollide(a, b, on) {
    const q = a?.scene?.physics?.world?.colliders || b?.scene?.physics?.world?.colliders
        || window.game?.physics?.world?.colliders;
    const list = q?.getActive?.() || q?._active || [];
    let hit = false;
    for (const c of list) {
        if ((c.object1 === a && c.object2 === b) || (c.object1 === b && c.object2 === a)) { c.active = on; hit = true; }
    }
    return hit;
}

function bodyRect(sprite) {
    const f = bodyFeet(sprite);
    const b = sprite.body;
    return { x: f.x - b.width / 2, y: f.y - b.height / 2, w: b.width, h: b.height };
}

function updateGhosts() {
    if (!ghosts.length) return;
    ghosts = ghosts.filter(({ a, b, hold }) => {
        if (a?.active === false || !b?.body || !a?.body || b.active === false) { setPairCollide(a, b, true); return false; }
        if (hold?.()) return true; // back on it (or walking onto it): stays off
        const p = bodyRect(a), r = bodyRect(b);
        const apart = p.x + p.w <= r.x || r.x + r.w <= p.x || p.y + p.h <= r.y || r.y + r.h <= p.y;
        if (apart) setPairCollide(a, b, true);
        return !apart;
    });
}

/** Where the player lands getting off: beside a swivel chair, back where they came from for a static one. */
function landingSpot(chair, seat, facing, approach, forced = true, place = 0) {
    if (seat.bench) {
        // Behind the bench when the way there is clear; one who sat from the table side stays on that side
        const player = window.player, ignore = [chair, player];
        const spot = benchStandSpot(chair, seat, place, ignore);
        const scene = chair.scene || window.pathfindingManager?.scene;
        return spot && (!scene || pathClear(scene, playerFeet(player), spot, { ignore })) ? spot : approach;
    }
    if (seat.kind !== 'swivel') return approach;
    const spot = window.__seatBox === false ? legacyStandSpot(chair, facing)
        : playerStandSpot(chair, facing, { approach, forced });
    noteStand(spot ? { via: spot.via, x: spot.x, y: spot.y, forced }
        : { via: window.__seatBox === false ? 'legacy-none' : (forced ? 'none' : 'refused'), forced });
    return spot;
}

/** Max distance from the castor base for a voluntary stand to take the approach point (R2 m4). */
export const VOLUNTARY_APPROACH_PX = 32;

/**
 * The stand-up order (SEAT_BOX_PLAN.md 1.3). Pure, so each branch can be tested with fakes.
 * `facing` is the player's facing at stand time (state.facing, the way they last rolled; R3 M3).
 * `io` gives:
 *   cellNear(x, y, r)    nearest walkable cell of the local stand grid within r cells, or null
 *   boxClear(x, y)       an 18x10 walking box with its feet at (x, y) overlaps no solid body and
 *                        not the chair just left
 *   lineClear(x, y)      the line from the chair's castor base to (x, y) crosses no solid body
 *   flood(maxCells)      walkable cells reachable from the chair's cell through walkable cells,
 *                        within maxCells steps, nearest first (never across a desk)
 * Order: 1 the compass candidates (forward, sides, back diagonals, back, forward diagonals
 * last); 2 the flood fill, 4 cells; 3 the approach point (a voluntary stand only when it is
 * within 32 px and line clear); then a voluntary jump-off returns null (stay seated), and a
 * forced stand takes the flood fill to 8 cells (box only), then the approach point unchecked.
 * Never an unchecked cell picked by direction. The player walks to the spot it returns, so
 * physics stops them short of anything in the way.
 */
export function pickStandSpot({ cx, cy, facing, reach, approach = null, forced = true }, io) {
    const start = Math.max(0, COMPASS.indexOf(facing));
    // Forward, the sides, back, and the forward diagonals last: a chair tucked in faces its
    // desk, and a forward diagonal steps round the desk's corner to its far side.
    for (const step of [0, 2, -2, 3, -3, 4, 1, -1]) {
        const a = forwardRad(COMPASS[(start + step + 8) % 8]);
        const x = cx + Math.cos(a) * reach, y = cy + Math.sin(a) * reach;
        const cell = io.cellNear(x, y, 1);
        if (cell && Math.hypot(cell.x - x, cell.y - y) < 12 && io.boxClear(cell.x, cell.y) && io.lineClear(cell.x, cell.y)) {
            return { x: cell.x, y: cell.y, via: 'compass' };
        }
    }
    for (const c of io.flood(4)) {
        if (io.boxClear(c.x, c.y) && io.lineClear(c.x, c.y)) return { x: c.x, y: c.y, via: 'flood' };
    }
    if (approach && io.boxClear(approach.x, approach.y)
        && (forced || (Math.hypot(approach.x - cx, approach.y - cy) <= VOLUNTARY_APPROACH_PX && io.lineClear(approach.x, approach.y)))) {
        return { x: approach.x, y: approach.y, via: 'approach' };
    }
    if (!forced) return null;
    for (const c of io.flood(8)) {
        if (io.boxClear(c.x, c.y)) return { x: c.x, y: c.y, via: 'forced-flood' };
    }
    return approach ? { x: approach.x, y: approach.y, via: 'forced-approach' } : null;
}

/** Castor base and stand reach of a swivel chair. */
function castorOf(chair) {
    const b = chair.body;
    const foot = b ? bodyFeet(chair) : { x: chair.x + chair.width / 2, y: chair.y + chair.height };
    return { cx: foot.x, cy: foot.y, reach: (b ? Math.max(b.width, b.height) / 2 : 10) + 14 }; // clear of the chair body
}

/** Record the last player stand for the stand audit (window.seating.lastStand). */
function noteStand(rec) {
    if (window.seating && typeof window.seating === 'object') window.seating.lastStand = rec;
}

/**
 * A walkable spot next to a swivel chair, in front of it first: the stand-up code before the
 * seat box plan, kept only for the player under `window.__seatBox === false` (test-only, for the stand audit's side by side). It can
 * land on or across a desk; there is no box or line check.
 */
function legacyStandSpot(chair, facing) {
    const pfm = window.pathfindingManager;
    const { cx, cy, reach } = castorOf(chair);
    const start = COMPASS.indexOf(facing);
    for (const step of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const a = forwardRad(COMPASS[(start + step + 8) % 8]);
        const x = cx + Math.cos(a) * reach, y = cy + Math.sin(a) * reach;
        const cell = pfm?.findNearestWalkableWorldCell?.(x, y, 1);
        if (cell && Math.hypot(cell.x - x, cell.y - y) < 12) return { x: cell.x, y: cell.y, via: 'legacy-compass' };
    }
    const fb = pfm?.findNearestWalkableWorldCell?.(cx, cy + reach, 3);
    return fb ? { x: fb.x, y: fb.y, via: 'legacy-fallback' } : null;
}

/**
 * The player's landing spot off a swivel chair: the order in SEAT_BOX_PLAN.md 1.3 over a local
 * stand grid built from the live bodies without the chair and the player, so cells only they
 * block (or a chair an NPC baked into the world grid) are free. `facing` is state.facing at
 * stand time. Returns { x, y, via } or null (voluntary, nothing clear: stay seated).
 */
function playerStandSpot(chair, facing, { approach = null, forced = true } = {}) {
    const player = window.player;
    const scene = chair.scene || window.pathfindingManager?.scene;
    const { cx, cy, reach } = castorOf(chair);
    const rect = chairRect(chair);
    const built = localStandGrid(window.pathfindingManager, { exclude: [chair, player] });
    const ignore = [chair, player];
    return pickStandSpot({ cx, cy, facing, reach, approach, forced }, {
        cellNear: (x, y, r) => nearestCell(built, x, y, r),
        boxClear: (x, y) => walkBoxClear(scene, x, y, { ignore, extra: rect ? [rect] : [] }),
        lineClear: (x, y) => pathClear(scene, { x: cx, y: cy }, { x, y }, { ignore }),
        flood: n => floodStandCells(built, cx, cy, n)
    });
}


/**
 * Space on a chair: sitting -> stand up on the seat; standing on it -> jump off.
 * Returns true when it handled the key.
 */
export function onJumpKey() {
    if (stepOff?.proxy) return true; // mid-jump
    if (!state) return false;
    if (state.phase === 'mount') return true;
    if (state.pose === 'sit') {
        state.pose = 'stand';
        applyPose();
        place();
        window.eventDispatcher?.emit?.('player_stood_on_chair', { objectId: state.chair.objectId, facing: state.facing });
        return true;
    }
    jumpOff();
    return true;
}

/** Hop from the seat to the floor beside the chair: the body steps there, the pose sprite arcs down. */
function jumpOff() {
    const player = window.player;
    const { chair, seat, facing, approach, sprite, place: placeIdx } = state;
    // A voluntary stand: with nowhere clear the player stays seated, with a line, and can roll
    // somewhere else (SEAT_BOX_PLAN.md 1.3 step 4). `__seatBox === false` (test-only) keeps the
    // old code, which never refuses.
    const legacy = window.__seatBox === false;
    let spot;
    try {
        spot = landingSpot(chair, seat, facing, approach, legacy, placeIdx);
    } catch (e) {
        console.error('🪑 jumpOff: landing spot failed; standing up instead', e);
        standUp();
        return;
    }
    if (!spot && !legacy) { window.gameAlert?.('No room to stand up here.', 'info', 'Seat', 2500); return; }
    if (!spot) { standUp(); return; }
    updateBreath(state, sprite, false);
    window.cancelClickToMove?.();
    // The pose sprite's feet start on the seat, above the driver's feet: that lift shrinks to 0.
    const off = proxyFeetOffset();
    const f = playerFeet(player);
    const lift = { x: sprite.x + off.x - f.x, y: sprite.y + off.y - f.y };
    sprite.setDepth(Math.max(sprite.depth, chair.depth) + 1);
    standUp(spot, { jump: { lift, off } });
}

/** Feet point inside the player's frame: the centre of its (standing) body collider. */
function proxyFeetOffset() {
    const b = state.savedBody;
    return { x: b.ox + b.w / 2, y: b.oy + b.h / 2 };
}

// Castor sound while rolling: the steady 1.5-7.5 s stretch of chair_roll.mp3 (it fades
// out and has a gap after 8 s), looped. Same channel as footsteps (scene sound, not SoundManager).
let rollSound = null;
function updateRollSound(moving) {
    try {
        const scene = window.game;
        if (!scene?.sound) return;
        if (moving) {
            if (!rollSound) {
                if (!scene.cache?.audio?.exists?.('chair_roll')) return;
                rollSound = scene.sound.add('chair_roll');
                rollSound.addMarker({ name: 'roll', start: 1.5, duration: 6, config: { loop: true, volume: 0.9 } });
            }
            if (!rollSound.isPlaying) rollSound.play('roll');
        } else if (rollSound?.isPlaying) {
            rollSound.stop();
        }
    } catch (e) { /* sound unavailable */ }
}

/** Called right after the normal player movement each frame. */
export function afterPlayerMovement() {
    updateGlides();
    for (const c of window.chairs || []) if (c?.fixedChair && c.body) c.body.setVelocity(0, 0);   // safety net
    updateGhosts();
    if (!state) {
        updateRollSound(false);
        if (stepOff) advanceStep(); else checkPending();
        return;
    }
    const player = window.player;
    if (window.playerHealth?.isKO?.()) { standUp(null, { step: false }); return; }
    if (state.phase === 'mount') { updateRollSound(false); advanceMount(); return; }
    if (state.seat.kind === 'swivel' && isFixed(state.chair)) {
        player.body.setVelocity(0, 0);   // nothing to roll
    } else if (state.seat.kind === 'swivel') {
        // A ride steered by a tap (a held press dragged through a doorway) ends where the feet enter
        // another room; a keyboard ride carries on (m01 touch item 2)
        const here = roomAt(playerFeet(player));
        if (rideByTap && here && state.roomId && here !== state.roomId) {
            // The chair stays in the room it came from: back to the last spot it held there
            const { chair, chairInRoom } = state;
            standUp(null, { step: false, push: false });
            if (chairInRoom) {
                placeBody(chair, chairInRoom.x, chairInRoom.y);
                window.updateSpriteDepth?.(chair, chair.elevation || 0);
            }
            return;
        }
        if (here) { state.roomId = here; state.chairInRoom = { x: state.chair.x, y: state.chair.y }; }
        player.body.velocity.x *= ROLL_SPEED;
        player.body.velocity.y *= ROLL_SPEED;
    }
    updateRollSound(state.seat.kind === 'swivel' && (player.body.velocity.x !== 0 || player.body.velocity.y !== 0));
    if (player.anims.isPlaying) player.anims.stop(); // no walk/idle animation on the hidden driver
}

/**
 * A move (key or click): a static seat gets the player up, who then walks off it themselves;
 * the step off a chair ends (a jump plays out). Walking onto a seat isn't interrupted. Any move
 * drops a queued sit.
 */
export function onMoveIntent(dir = null, { tap = false, roll = false, to = null } = {}) {
    pending = null;
    if (stepOff && !stepOff.proxy) endStep();
    if (dir && (dir.x || dir.y)) rideByTap = false;
    // A tap walk (player.js movePlayerToPoint; m01 touch item 2): touch has no Space, so a walk made while
    // getting on a seat drops the sit, and one off a loose swivel chair stands the player up where the chair
    // is, except a roll over open floor of this room (roll: the floor-tap walks in game.js)
    if (tap && state?.phase === 'mount') { standUp(); return; }
    if (tap && canRoll()) {
        if (roll && !tapLeavesRoom(to)) { rideByTap = true; return; }
        standUp(null, { step: false, push: false });
        return;
    }
    if (state && state.phase === 'seated' && (state.seat.kind === 'static' || isFixed(state.chair))) {
        // A move key on a sofa or armchair whose base is in the way (the driver stopped behind
        // it): stand just past the base, the key's way (BL1 item 1)
        let spot = null;
        if (state.seat.kind === 'static' && dir && (dir.x || dir.y)) {
            try { spot = staticKeySpot(dir); } catch (e) { console.error('🪑 static key stand failed, standing where the driver is', e); }
        }
        standUp(null, { step: false });
        const player = window.player;
        if (spot && player?.body) {
            moveFeetTo(player, spot.x, spot.y);
            window.updatePlayerDepth?.(player.x, player.y);
            noteStand({ via: 'key-' + spot.dir, x: spot.x, y: spot.y, forced: false });
        }
    }
}

// About the base's depth plus half the walk box: standing up reads as a step, not a jump
export const STATIC_KEY_STAND_PX = 20;

/**
 * Where a move key stands the player off a static seat (BL1 item 1). Pure, for the tests.
 * null (stand where the driver is) when the key points at all towards the back of a seat facing
 * `facing`, when the seat's own base isn't what stops the driver that way
 * (io.blocked), or when no point straight along the key from the seat foot (fx, fy), within
 * STATIC_KEY_STAND_PX, passes io.boxClear (an 18 x 10 walking box), io.lineClear (nothing but
 * the seat's own base between) and io.sameRoom. Otherwise the first that does: { x, y, dir }.
 */
export function pickStaticKeySpot({ fx, fy, key, facing }, io) {
    const len = Math.hypot(key?.x || 0, key?.y || 0);
    if (!len) return null;
    const ux = key.x / len, uy = key.y / len;
    // Never through or past the seat's back (the margin keeps a square-on side key out of it)
    if (COMPASS.includes(facing) && ux * Math.cos(forwardRad(facing)) + uy * Math.sin(forwardRad(facing)) < -0.01) return null;
    if (!io.blocked(ux, uy)) return null;
    for (let r = 2; r <= STATIC_KEY_STAND_PX; r += 2) {
        const x = Math.round(fx + ux * r), y = Math.round(fy + uy * r);
        if (io.boxClear(x, y) && io.lineClear(x, y) && io.sameRoom(x, y)) return { x, y, dir: compassToward(key.x, key.y) };
    }
    return null;
}

/**
 * A static seat's own solids: the seat, and its base. A base is a collision rectangle of the room
 * map (rooms.js, room.collisionBodies), not linked to the seat's sprite; it is the seat's when it
 * lies wholly inside that sprite's frame.
 */
function ownSolids(chair) {
    const own = [chair];
    for (const room of Object.values(window.rooms || {})) {
        for (const go of room?.collisionBodies || []) {
            const b = go.body;
            if (b && b.left >= chair.x - 1 && b.right <= chair.x + chair.width + 1
                && b.top >= chair.y - 1 && b.bottom <= chair.y + chair.height + 1) own.push(go);
        }
    }
    return own;
}

/** pickStaticKeySpot on the live scene for the seat the player is on (call before standUp). */
function staticKeySpot(dir) {
    const player = window.player;
    const { chair, facing } = state;
    const scene = chair.scene || window.pathfindingManager?.scene;
    if (!scene?.physics?.world || !player?.body) return null;
    const F = mountTarget();
    const own = [...ownSolids(chair), player];
    const feet = playerFeet(player), B = STATIC_SEATED_BLOCK;
    const block = { x: feet.x - B.w / 2, y: feet.y - B.h / 2, w: B.w, h: B.h };
    // Pushable chairs are movable bodies, which walkBoxClear doesn't count
    const chairs = (window.chairs || []).filter(c => c !== chair && c.body?.enable).map(chairRect);
    // The floor of the room the seat is in: never a spot in another room
    let floor = null;
    for (const room of Object.values(window.rooms || {})) {
        const pos = room?.position, m = room?.map;
        if (!pos || !(m?.width > 0)) continue;
        const tw = m.tileWidth || 32, th = m.tileHeight || 32;
        const r = { x: pos.x, y: pos.y + 2 * th, w: m.width * tw, h: (m.height - 2) * th };
        if (F.x >= r.x && F.x < r.x + r.w && F.y >= r.y && F.y < r.y + r.h) { floor = r; break; }
    }
    return pickStaticKeySpot({ fx: F.x, fy: F.y, key: dir, facing }, {
        // The seat's own base stops the driver within 6 px, before any desk, wall or NPC does
        blocked: (ux, uy) => {
            const stop = ignore => sweepBlock(scene, block, ux * 6, uy * 6, { ignore, max: 6 });
            const first = stop([player]);
            return first < 6 && stop(own) > first;
        },
        boxClear: (x, y) => walkBoxClear(scene, x, y, { ignore: [chair, player], extra: chairs }),
        lineClear: (x, y) => pathClear(scene, F, { x, y }, { ignore: own }),
        sameRoom: (x, y) => !floor || (x - 9 >= floor.x && x + 9 <= floor.x + floor.w && y - 5 >= floor.y && y + 5 <= floor.y + floor.h)
    });
}

// A ride on a loose swivel chair last steered by a tap on open floor (onMoveIntent); a move key clears it
let rideByTap = false;
// A body moved further than this from its seat in one frame was placed there, not rolled (a teleport)
const TELEPORT_PX = 96;
/** The room whose floor holds a feet point (interaction-walls.js roomIdAtFeet), or null. */
function roomAt(p) {
    if (!p) return null;
    try { return window.interactionWalls?.roomIdAtFeet?.(p.x, p.y) || null; } catch (e) { return null; }
}
/** A tap walk to `to` that ends in another room than the feet are in now. Unknown rooms: no. */
function tapLeavesRoom(to) {
    const there = roomAt(to);
    const here = roomAt(window.player ? playerFeet(window.player) : null) || window.currentPlayerRoom || null;
    return !!(there && here && there !== here);
}

// A chair tapped from out of reach: sit once the walk there ends in reach.
let pending = null; // { chair, until, still, stillSince, walking }
const PENDING_MS = 8000;
// Stopped this long, out of reach and no longer walking: the walk ended short (tap-pick.js STOPPED_SHORT_MS)
const PENDING_SHORT_MS = 400;
// The line a seat the player cannot get onto gives (advanceMount says it too)
export const SEAT_UNREACHABLE = "Can't reach that seat from here.";

/** opts.walking: true while the tap's walk is still under way (game.js); without it the queue waits out PENDING_MS. */
export function queueSit(chair, opts = {}) {
    pending = { chair, until: Date.now() + PENDING_MS, still: 0, stillSince: 0, walking: opts.walking || null };
}

/** Drop a queued sit (a person held the way and that was said). */
export function cancelPendingSit() { pending = null; }

function checkPending() {
    if (!pending) return;
    const player = window.player;
    const { chair } = pending;
    if (Date.now() > pending.until || !chair.active || state) { pending = null; return; }
    const v = player.body.velocity;
    const still = v.x === 0 && v.y === 0;
    pending.still = still ? pending.still + 1 : 0;
    if (!still) { pending.stillSince = 0; return; }
    if (pending.still < 3) return;
    const inRange = window.isObjectInInteractionRange?.(chair);
    // In range but blocked from here (a desk between): the walk round may still be waiting for its path
    if (inRange && (!pending.walking || canMountFrom(chair, playerFeet(player), { standClear: false }))) {
        pending = null;
        trySit(chair);
        return;
    }
    // The walk ended out of reach: say so, not drop the tap silently (BL1 chair tap)
    if (!pending.walking || pending.walking()) { pending.stillSince = 0; return; }
    const now = Date.now();
    if (!pending.stillSince) pending.stillSince = now;
    if (now - pending.stillSince >= PENDING_SHORT_MS) {
        pending = null;
        if (inRange) trySit(chair);   // says so itself if the way onto the seat is still blocked
        else window.gameAlert?.(SEAT_UNREACHABLE, 'info', 'Seat', 2500);
    }
}

/**
 * Whether the walk onto a seat (advanceMount) from feet point `from` gets there: the driver's
 * block swept from the feet towards the seat's mount target stops no further than `reach`
 * short of it. Pure: sweep(rect, dx, dy, max) is seat-box.js sweepBlock on the live scene.
 */
export function mountApproachClear({ from, target, block, reach }, sweep) {
    const dx = target.x - from.x, dy = target.y - from.y, d = Math.hypot(dx, dy);
    if (d <= reach) return true;
    const rect = { x: from.x - block.w / 2, y: from.y - block.h / 2, w: block.w, h: block.h };
    return sweep(rect, dx, dy, d) >= d - reach;
}

/** The mount target, driver block and reach sitOn would use for `chair`, sat on from `from`; null for no seat. */
export function seatApproach(chair, from) {
    const seat = seatSpec(chair);
    if (!seat) return null;
    if (seat.kind === 'swivel' && chair.body) {
        const b = chair.body;
        return { target: { x: chair.x + b.offset.x + b.width / 2, y: chair.y + b.offset.y + b.height / 2 },
                 block: seatedBlock(b), reach: SWIVEL_REACH_PX };
    }
    const place = freePlaces(chair, seat, from)[0] ?? 0;
    const pf = placeFoot(chair, seat, place);
    return { target: { x: pf.x, y: chair.y + chair.height - 2 }, block: STATIC_SEATED_BLOCK, reach: STATIC_REACH_PX };
}

/** Every place on the seat is taken (an NPC sits in it): a tap on it does nothing, as before. */
export function seatTaken(chair) {
    const seat = seatSpec(chair);
    return !!seat && !freePlaces(chair, seat).length;
}

/**
 * A feet point the player can stand on to get onto `chair` (BL1 chair tap): the walking box
 * there overlaps no solid and no chair (walking into a swivel chair shoves it), and the walk
 * onto the seat from there is not stopped by a desk or anything else. opts.standClear false:
 * the walk onto the seat only (the player already stands at `from`).
 */
export function canMountFrom(chair, from, { standClear = true } = {}) {
    const scene = chair?.scene || window.pathfindingManager?.scene;
    if (!scene?.physics?.world || !from) return true;
    const player = window.player;
    const a = seatApproach(chair, from);
    if (!a) return false;
    const chairs = (window.chairs || []).concat([chair]).filter(c => c?.body?.enable !== false).map(chairRect).filter(Boolean);
    const others = player ? [player] : [];
    if (standClear && !walkBoxClear(scene, from.x, from.y, { ignore: others, extra: chairs })) return false;
    const ignore = [...ownSolids(chair), ...others];
    return mountApproachClear({ from, ...a }, (rect, dx, dy, max) => sweepBlock(scene, rect, dx, dy, { ignore, max }));
}

/**
 * Where a tap on a seat walks to (BL1 chair tap). `stand` (the usual object stand point) when
 * io.ok passes it; else the reachable cell nearest the seat that io.ok passes (io.reachable:
 * npc-pathfinding.js findNearestReachableWorldCell from the feet, with accept); null when none.
 */
export function pickSeatStand({ feet, aim, stand }, io) {
    if (stand && io.ok(stand)) return stand;
    return io.reachable(feet, aim, io.ok) || null;
}

/** Position the chair, the pose sprite and armrest strips (scene postupdate). */
export function place() {
    if (stepOff?.proxy) placeStepProxy();
    if (!state || state.phase !== 'seated') return;
    const player = window.player;
    const { chair, seat, sprite, overlays, footOffset } = state;
    if (!chair.active || !player?.body) { standUp(null, { step: false }); return; }
    // The player was placed somewhere else (a teleport, world-play.js): the chair stays behind and he
    // stands where he is. Without this a loose chair was dragged to him, a fixed one pulled him back.
    {
        const f = playerFeet(player);
        if (Math.hypot(f.x - (chair.x + footOffset.x), f.y - (chair.y + footOffset.y)) > TELEPORT_PX) {
            standUp(null, { step: false, push: false });
            return;
        }
    }

    // The avatar changed under the sitter (a costume put on or taken off while seated): the pose
    // sprite was made from the old texture, so follow the player's.
    if (player.texture?.key && sprite.texture.key !== player.texture.key && hasSitFrames(player.texture.key)) {
        sprite.setTexture(player.texture.key);
        state.shownAnim = null;
    }

    if (seat.kind === 'swivel') {
        const want = snapFacing(PLAYER_TO_COMPASS[player.direction] || state.facing, seat.valid);
        if (want !== state.facing) {
            state.facing = want;
            setChairFacing(chair, want, seat);
        }
        // Not rounded: the chair and the pose keep the driver's sub-pixel position, as the
        // walking player sprite does, so they don't shimmer a pixel against the camera.
        if (isFixed(chair)) {
            // A fixed chair stays put: the driver snaps to it instead
            moveFeetTo(player, chair.x + footOffset.x, chair.y + footOffset.y);
        } else {
            const f = playerFeet(player);
            chair.x = f.x - footOffset.x;
            chair.y = f.y - footOffset.y;
        }
        window.updateSpriteDepth?.(chair, chair.elevation || 0);
    } else if (player.direction !== COMPASS_TO_PLAYER[state.facing]) {
        // Static seats keep their facing (a conversation may have turned the driver).
        player.direction = COMPASS_TO_PLAYER[state.facing];
    }
    applyPose();

    const facing = state.facing;
    const sp = seatPoint(chair, seat, facing, state.place);
    const anchor = state.pose === 'sit' ? sitHip(sprite.texture.key, facing) : [proxyFeetOffset().x, proxyFeetOffset().y];
    sprite.setPosition(sp.x - anchor[0], sp.y - anchor[1]);
    sprite.setVisible(chair.visible);

    const rear = sitsBehind(seat, facing);
    sprite.setDepth(chair.depth + (rear ? -SEAT_DEPTH_STEP : SEAT_DEPTH_STEP));
    // The hidden driver keeps a depth too, for anything that reads it.
    player.setDepth(sprite.depth);

    const strips = (state.pose === 'sit' && !rear && seat.kind === 'swivel' && seat.family.front?.[facing]) || [];
    overlays.forEach((o, i) => {
        const r = strips[i];
        if (!r) { o.setVisible(false); return; }
        if (o.texture.key !== chair.texture.key) o.setTexture(chair.texture.key);
        o.setPosition(chair.x, chair.y).setCrop(r[0], r[1], r[2], r[3])
            .setDepth(chair.depth + 2 * SEAT_DEPTH_STEP).setVisible(chair.visible)
            .setAlpha(chair.alpha); // match the chair when the behind-wall fade has dimmed it
    });
    updateBreath(state, sprite, state.pose === 'sit');
}

// ---------------------------------------------------------------- NPCs
//
// An NPC with "seated": true (or { "maxDistance": 48, "facing": "west",
// "facePlayer": true, "chair": "exec_chair_back1" }) in its scenario entry sits on the
// nearest free chair within maxDistance px of its spawn (only chairs matching "chair",
// an object id, id suffix or image name, when given). Its own sprite shows the seated frame and stays the
// interaction and sight target. It holds the chair (no patrol) until a scripted move
// (goToAndStay, the needs system), hostility or a KO gets it up. On a swivel chair it
// turns to face a player within its facePlayerDistance unless facePlayer is false.
// Atlases without seated frames can't sit: the NPC stays standing (warned once).

const NPC_DEFAULT_REACH = 40;

function npcSeatConfig(behavior) {
    const npc = window.npcManager?.getNPC?.(behavior.npcId);
    const raw = npc?.seated;
    if (!raw) return null;
    return raw === true ? {} : raw;
}

/** Does a chair match a "chair" filter: its object id (or id suffix) or its image name. */
function chairMatches(obj, want) {
    if (!want) return true;
    const id = obj.objectId || '';
    return id === want || id.endsWith(`_${want}`) || obj.name === want || obj.scenarioData?.id === want
        || (obj.originalTexture || '').replace(/-rotate\d+$/, '') === want;
}

function chairsNear(roomId, x, y, maxDistance, want = null) {
    const room = window.rooms?.[roomId];
    if (!room?.objects) return [];
    const out = [];
    for (const obj of Object.values(room.objects)) {
        if (!obj.active || !chairMatches(obj, want)) continue;
        const seat = seatSpec(obj);
        if (!seat) continue;
        if (seat.bench) dropStaleBenchPlaces(obj, seat);
        if (obj.seatedBy) continue;
        const i = freePlaces(obj, seat, { x, y })[0];
        if (i === undefined) continue;
        const f = placeFoot(obj, seat, i);
        const d = Math.hypot(f.x - x, f.y - y);
        if (d <= maxDistance) out.push({ obj, seat, d });
    }
    return out.sort((a, b) => a.d - b.d);
}

/**
 * Place a seated sprite (origin-aware) so its hips land on the chair's seat. `dy` (0 or 1 px)
 * is the typing bob: applied here because this runs every frame and would undo it otherwise.
 */
export function poseSprite(sprite, chair, seat, facing, place = 0, dy = 0) {
    const sp = seatPoint(chair, seat, facing, place);
    const hip = sitHip(sprite.texture.key, facing);
    const x = Math.round(sp.x - hip[0] + sprite.displayOriginX);
    const y = Math.round(sp.y - hip[1] + sprite.displayOriginY) + dy;
    if (Math.round(sprite.x) !== x || Math.round(sprite.y) !== y) placeBody(sprite, x, y);
    if (sprite.anims?.isPlaying) sprite.anims.stop();
    const frame = `sit_${facing}_frame_000`;
    if (sprite.frame.name !== frame) sprite.setFrame(frame);
    sprite.setDepth(chair.depth + (sitsBehind(seat, facing) ? -SEAT_DEPTH_STEP : SEAT_DEPTH_STEP));
}

export function compassToward(dx, dy) {
    const a = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360; // 0 = east, 90 = south
    return COMPASS[((Math.round((90 - a) / 45) % 8) + 8) % 8];
}

// ---- idle motion (OFFICE_LIFE_PLAN 12.7, slice 21). The roll: a seated NPC on a swivel chair
// rolls a few pixels, mostly along x on screen and never towards the desk, holds 1 to 2 s and
// rolls back to where it sat down. Cosmetic: Math.random, no event, outside the decision log.
// The swivel: now and then a seated needs NPC turns its chair one compass step and back, on a
// seeded roll per 6 s slot of the needs clock; it turns towards a colleague speaking nearby.
const FIDGET_MIN_MS = 4000, FIDGET_MAX_MS = 11000, FIDGET_ROLL_MS = 700;
const FIDGET_HOLD_MIN_MS = 1000, FIDGET_HOLD_MAX_MS = 2000;
const FIDGET_X = 3, FIDGET_X_AWAY = 2;

/**
 * A roll offset for a chair facing `facing`, in screen pixels: `x` within 3 px and `y` within
 * 1 px, never towards the desk. Where the facing has an east or west part, `x` goes only away
 * from the desk, up to 2 px; where it has a north or south part, so does `y`. Never zero.
 */
export function fidgetOffset(facing, rand = Math.random) {
    const a = forwardRad(facing); // forward, as tuckIn
    const fx = Math.cos(a), fy = Math.sin(a);
    const awayX = Math.abs(fx) > 0.1 ? -Math.sign(fx) : 0;
    const awayY = Math.abs(fy) > 0.1 ? -Math.sign(fy) : 0;
    const span = awayX ? FIDGET_X_AWAY : FIDGET_X;
    const mag = 1 + Math.min(Math.floor(rand() * span), span - 1);
    const x = (awayX || (rand() < 0.5 ? -1 : 1)) * mag;
    const r = rand();
    const y = awayY ? (r < 0.5 ? 0 : awayY) : (r < 1 / 3 ? -1 : r < 2 / 3 ? 0 : 1);
    return { x, y: y || 0 };
}

/** A fresh roll state: waiting at the spot the NPC sat down. */
export function newFidget(now, rand = Math.random) {
    return { phase: 'wait', from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, cur: { x: 0, y: 0 }, start: now,
             until: now + FIDGET_MIN_MS + rand() * (FIDGET_MAX_MS - FIDGET_MIN_MS) };
}

/**
 * Advance a roll to `now` and return its offset: wait, roll out (700 ms), hold 1 to 2 s, roll back,
 * wait 4 to 11 s. `held` starts no roll and brings a roll that is out straight back.
 */
export function fidgetStep(fd, now, { held = false, facing = 'south', rand = Math.random } = {}) {
    const ease = () => {
        const t = Math.min(1, (now - fd.start) / FIDGET_ROLL_MS);
        const e = 0.5 - Math.cos(t * Math.PI) / 2;
        fd.cur = { x: fd.from.x + (fd.to.x - fd.from.x) * e, y: fd.from.y + (fd.to.y - fd.from.y) * e };
        return t >= 1;
    };
    const back = () => { fd.phase = 'back'; fd.from = { ...fd.cur }; fd.to = { x: 0, y: 0 }; fd.start = now; };
    if (fd.phase === 'wait') {
        if (!held && now >= fd.until) {
            fd.phase = 'out'; fd.from = { ...fd.cur }; fd.to = fidgetOffset(facing, rand); fd.start = now;
        }
    } else if (fd.phase === 'hold' && (held || now >= fd.until)) {
        back();
    } else if (fd.phase === 'out' && held) {
        back();
    }
    if (fd.phase === 'out' && ease()) {
        fd.phase = 'hold';
        fd.until = now + FIDGET_HOLD_MIN_MS + rand() * (FIDGET_HOLD_MAX_MS - FIDGET_HOLD_MIN_MS);
    } else if (fd.phase === 'back' && ease()) {
        fd.phase = 'wait'; fd.cur = { x: 0, y: 0 };
        fd.until = now + FIDGET_MIN_MS + rand() * (FIDGET_MAX_MS - FIDGET_MIN_MS);
    }
    return fd.cur;
}

/** Move a seated NPC's swivel chair along its current roll; `held` starts none and rolls back. */
function fidgetChair(st, sprite, held) {
    const chair = st.chair;
    if (st.seat.kind !== 'swivel' || !chair.body || isFixed(chair)) return;
    const now = sprite.scene?.time?.now ?? performance.now();
    if (!st.fidget) st.fidget = { ...newFidget(now), home: { x: chair.x, y: chair.y } };
    const fd = st.fidget;
    const cur = fidgetStep(fd, now, { held, facing: st.homeFacing });
    let ox = cur.x, oy = cur.y;
    // Clamp a roll so the seated block can't push into a desk, at the front or the sides
    // (slideChairFootTo sets the position directly; SEAT_BOX_PLAN.md section 6 item 6)
    const mag = Math.hypot(ox, oy);
    if (mag > 0 && chair.scene) {
        const rect = chairRect(chair);
        rect.x += fd.home.x - chair.x; rect.y += fd.home.y - chair.y; // the block at the home spot
        // Ignore the chair and the NPC riding it: the seated sprite's own body overlaps the
        // seated block, so without this the sweep reads distance 0 and the roll never moves.
        const d = sweepBlock(chair.scene, rect, ox / mag, oy / mag, { ignore: [chair, sprite] });
        if (d < mag) { ox = (ox / mag) * d; oy = (oy / mag) * d; }
    }
    const x = Math.round(fd.home.x + ox), y = Math.round(fd.home.y + oy);
    if (chair.x !== x || chair.y !== y) {
        chair.x = x; chair.y = y;
        placeBody(chair, x, y);
    }
}

export const SWIVEL_SLOT_MS = 6000;
export const SWIVEL_CHANCE = 0.05;
// Round 7 (user, 2026-11-15: "the same earshot approach"): a seated colleague looks round at a
// line it could hear, so the default is the earshot radius (npc-needs.js OVERHEAR_RADIUS, five
// tiles) and a speaker entry's own `radius` (its pool's overhearRadius) wins over it.
export const LISTEN_RADIUS = 160; // px, five tiles

/** True while a needs NPC is typing: a `work` use in its `using` phase (the typing bob's rule). */
export function isTyping(ns) {
    const job = ns?.job;
    // Slice 19: on a desk-phone call the hands are off the keyboard
    return !!(ns && !ns.call && ns.mode === 'job' && job && job.kind === 'use' && job.need === 'work' && job.phase === 'using');
}

/** Pure: the roll and the swivel are held on a call, paired at a chatter object, saying a line, typing or chatting with the player. */
export function idleMotionHeld({ call = false, paired = false, talking = false, typing = false, chatting = false } = {}) {
    return !!(call || paired || talking || typing || chatting);
}

/**
 * Pure: the facing of an idle swivel at `clockMs` (needs clock). Each 6 s slot, the seeded
 * `roll('swivel:' + slot)` below `chance` turns the chair one compass step (left or right, and a
 * hold of 2 to 4 s, both from the same roll), snapped to `valid`, then back to `homeFacing`.
 * Never while typing. The same seed gives the same facing at the same clock.
 */
export function swivelFacing({ state, clockMs, homeFacing, valid = COMPASS, roll, chance = SWIVEL_CHANCE }) {
    if (isTyping(state) || typeof roll !== 'function' || !COMPASS.includes(homeFacing)) return homeFacing;
    const clock = Number(clockMs) || 0;
    const slot = Math.floor(clock / SWIVEL_SLOT_MS);
    const r = roll(`swivel:${slot}`);
    if (!(r < chance)) return homeFacing;
    const u = r / chance; // uniform in [0, 1)
    const hold = 2000 + Math.floor(((u * 2) % 1) * 2000);
    if (clock - slot * SWIVEL_SLOT_MS >= hold) return homeFacing;
    const i = COMPASS.indexOf(homeFacing);
    return snapFacing(COMPASS[(i + (u < 0.5 ? 1 : 7)) % 8], valid);
}

/**
 * Pure: the nearest colleague speaking in the same room within earshot, or null. Earshot is the
 * speaker's own `radius` (the overhearRadius its line was said with), else `radius`.
 */
export function listenTarget({ npcId, roomId, x, y, speakers, clockMs, radius = LISTEN_RADIUS }) {
    let best = null, bestD = Infinity;
    for (const sp of speakers || []) {
        if (!sp || sp.npcId === npcId || sp.roomId !== roomId || !(sp.until > clockMs)) continue;
        const d = Math.hypot(sp.x - x, sp.y - y);
        const r = Number(sp.radius) > 0 ? Number(sp.radius) : radius;
        if (d <= r && d < bestD) { best = sp; bestD = d; }
    }
    return best;
}

/** Swivel on for this NPC: not `swivel: false`, not `"officeVisuals": false`, no `los.enabled` (LOS reads the facing). */
export function swivelEnabled(rec, scenario) {
    if (scenario?.officeVisuals === false) return false;
    if (rec?.swivel === false) return false;
    if (rec?.los?.enabled) return false;
    return true;
}

// ---- NPC seat moves (user, 2026-11-11: NPCs too). An NPC walks onto a seat and steps off it
// with physics and its collider on; a swivel chair rolls (velocity, colliding on the way) where
// it used to be set down in place. behavior._seatMove = { stage, ... } runs one stage per NPC
// tick (npc-behavior.js, every 50 ms) and holds the rest of the behaviour while it runs:
//   walk     to the work spot (a needs NPC that stopped short of it)
//   pull     the swivel chair rolls out to the work spot
//   contact  then in to the desk's contact line
//   mount    the NPC walks onto the seat (castor base, or a static seat's foot), then sits
//   step     after standing: to the stand spot (the work spot, or a box- and line-checked one)

const NPC_TICK_S = 0.05;           // npc-behavior.js updateInterval
const NPC_SEAT_SPEED = 70;         // px/s onto and off a seat
const NPC_STUCK_WINDOW = 4;        // ticks the progress check looks back over
const NPC_STUCK_STALLS = 2;        // stalled windows (a full window under the progress floor); the second one ends the walk as stuck
const NPC_STALL_WAIT_TICKS = 8;    // a stall is a real wait: held still and idle this many ticks (0.4 s), then retried
const NPC_STUCK_FRACTION = 0.25;   // the window must cover at least this share of the expected distance (17.5 px/s at full speed, up from 10)
// the walk animation plays only if the feet moved this far since the last tick: just under the stall floor
// (0.875 px per 50 ms tick), so a slow slide that is not stalled still animates
const NPC_MOVE_ANIM_PX = NPC_STUCK_FRACTION * NPC_SEAT_SPEED * NPC_TICK_S * 0.9;
const NPC_MOVE_MAX_TICKS = 40;     // 2 s
const POST_HOME_WAIT_MS = 5000;    // needs clock: a post seat waits this long for a resolved home
const NPC_WALK_GIVE_UP_PX = 8;     // blocked this far from the work spot: work standing
const CHAIR_GLIDE_SPEED = 80;      // px/s a pulled or tucked chair rolls at
const GLIDE_MAX_FRAMES = 150;

const glides = new Map(); // chair -> { x, y, still, last, frames }

function physicsFps(obj) { return obj?.scene?.physics?.world?.fps || window.game?.physics?.world?.fps || 60; }

/** Roll a swivel chair's foot to (x, y) with physics (it collides on the way); it stops where blocked. */
export function glideChairFootTo(chair, x, y) {
    if (!chair?.body) return;
    if (isFixed(chair)) { chair.body.setVelocity(0, 0); return; }   // a fixed chair never rolls; its sitter snaps to it
    chair.body.enable = true;
    glides.set(chair, { x, y, still: 0, last: Infinity, frames: 0 });
}
export function isGliding(chair) { return glides.has(chair); }
/** Where a gliding chair's foot is headed, or null. */
export function glideTarget(chair) { const g = glides.get(chair); return g ? { x: g.x, y: g.y } : null; }

/** One frame of every chair glide (afterPlayerMovement runs it). */
export function updateGlides() {
    for (const [chair, g] of glides) {
        if (!chair.active || !chair.body?.enable) { glides.delete(chair); continue; }
        const f = bodyFeet(chair);
        const dx = g.x - f.x, dy = g.y - f.y, d = Math.hypot(dx, dy);
        g.still = (g.last - d < 0.2) ? g.still + 1 : 0;
        g.last = d;
        g.frames++;
        if (d <= 1) { chair.body.setVelocity(0, 0); moveFeetTo(chair, g.x, g.y); glides.delete(chair); }
        else if (g.still >= 8 || g.frames > GLIDE_MAX_FRAMES) { chair.body.setVelocity(0, 0); glides.delete(chair); }
        else { const v = Math.min(CHAIR_GLIDE_SPEED, d * physicsFps(chair)); chair.body.setVelocity(dx / d * v, dy / d * v); }
        window.updateSpriteDepth?.(chair, chair.elevation || 0);
    }
}

function stopGlide(chair) {
    if (!glides.has(chair)) return;
    glides.delete(chair);
    chair.body?.setVelocity(0, 0);
}

/** Re-sync a body after its offset changed (as placeBody does after a move). */
function syncBody(sprite) {
    const b = sprite.body;
    if (!b?.updateFromGameObject) return;
    b.updateFromGameObject();
    b.prev?.copy?.(b.position);
    b.prevFrame?.copy?.(b.position);
    b.updateCenter?.();
}

/** Shrink (or grow) a body to w x h round its current feet point. */
function resizeAtFeet(sprite, w, h) {
    const b = sprite.body;
    if (!b?.setSize || !b.setOffset) return;
    const cx = b.offset.x + b.width / (2 * (sprite.scaleX || 1)), cy = b.offset.y + b.height / (2 * (sprite.scaleY || 1));
    b.setSize(w, h, false);
    b.setOffset(cx - w / (2 * (sprite.scaleX || 1)), cy - h / (2 * (sprite.scaleY || 1)));
    syncBody(sprite);
}

/** Where a seated NPC's block sits: the chair's castor base (swivel) or the seat's foot. */
function seatedCentre(st) {
    const { chair, seat, place } = st;
    if (seat.kind === 'swivel' && chair.body?.offset) return bodyFeet(chair);
    const pf = placeFoot(chair, seat, place);
    return { x: pf.x, y: pf.y - 2 };
}

/** Keep a seated NPC's collider on its seat while the posed sprite moves (the body offset follows). */
function fitSeatedBody(sprite, st) {
    const b = sprite?.body;
    if (!b?.setOffset || !b.offset) return;
    const c = seatedCentre(st);
    const sx = sprite.scaleX || 1, sy = sprite.scaleY || 1;
    const ox = (c.x - sprite.x - b.width / 2) / sx + sprite.displayOriginX;
    const oy = (c.y - sprite.y - b.height / 2) / sy + sprite.displayOriginY;
    if (Math.abs(ox - b.offset.x) < 0.01 && Math.abs(oy - b.offset.y) < 0.01) return;
    b.setOffset(ox, oy);
    syncBody(sprite);
}

/** One tick of an NPC walk to `target`: 'moving', 'arrived' (placed exactly) or 'stuck'. */
export function npcWalkTick(behavior, m, target) {
    const sprite = behavior.sprite;
    const f = bodyFeet(sprite);
    const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
    if (d <= ARRIVE_PX) { sprite.body.setVelocity(0, 0); moveFeetTo(sprite, target.x, target.y); return 'arrived'; }
    // The walk animation follows real movement: a probe that is pushing against something (velocity
    // set, feet not moving) idles in the facing direction. A walk's first tick has no history and animates.
    const moved = !m.pf || Math.hypot(f.x - m.pf.x, f.y - m.pf.y) >= NPC_MOVE_ANIM_PX;
    m.pf = { x: f.x, y: f.y };
    // Progress is judged over a window against the distance the walk should cover, not a flat
    // 0.5 px per tick: a body grinding against the player at ~0.6 px per tick (about 12 px/s)
    // used to pass as moving, with the walk animation playing and the velocity flipping 70 / 0.
    // A tick can be longer than 50 ms (the NPC update runs on a frame clock): dt follows the scene
    // clock so the step and the expected distance scale with it and the last approach cannot overshoot.
    const now = sprite.scene?.time?.now;
    const gap = (now !== undefined && m.t !== undefined) ? (now - m.t) / 1000 : 0;
    const dt = gap > 0.25 ? NPC_TICK_S : Math.max(NPC_TICK_S, gap);   // a long gap is a stage change, not a slow tick
    if (now !== undefined) m.t = now;
    m.ticks++;
    const idle = () => {
        sprite.body.setVelocity(0, 0);
        if (behavior.isMoving) { behavior.isMoving = false; behavior.playAnimation?.('idle', behavior.direction); }
    };
    if (m.wait > 0) {
        // Waiting out a stall: still and idle, no progress judged; the next try starts with a clean window
        m.wait--;
        if (m.wait === 0) m.hist = [];
        if (m.ticks > NPC_MOVE_MAX_TICKS) { idle(); return 'stuck'; }
        idle();
        return 'moving';
    }
    const stalled = walkStalled(m, d, dt, NPC_SEAT_SPEED, NPC_STUCK_WINDOW, NPC_STUCK_FRACTION);
    const full = m.hist.length > NPC_STUCK_WINDOW;
    if (full && !stalled) m.still = 0;
    if (stalled) m.still++;
    if ((stalled && m.still >= NPC_STUCK_STALLS) || m.ticks > NPC_MOVE_MAX_TICKS) { idle(); return 'stuck'; }
    if (stalled) { m.wait = NPC_STALL_WAIT_TICKS; idle(); return 'moving'; }
    const v = Math.min(NPC_SEAT_SPEED, d / Math.max(dt, gap));   // never overshoot, even across a long real gap
    sprite.body.setVelocity(dx / d * v, dy / d * v);
    const dir = COMPASS_TO_PLAYER[compassToward(dx, dy)];
    if (!moved) {
        if (behavior.isMoving || behavior.direction !== dir) {
            behavior.direction = dir;
            behavior.isMoving = false;
            behavior.playAnimation?.('idle', dir);
        }
    } else if (behavior.direction !== dir || !behavior.isMoving) {
        behavior.direction = dir;
        behavior.isMoving = true;
        behavior.playAnimation?.('walk', dir);
    }
    behavior.updateDepth?.();
    return 'moving';
}

export function resetWalk(m) { m.ticks = 0; m.still = 0; m.wait = 0; m.hist = []; m.pf = undefined; m.t = undefined; }

/**
 * Whether the straight walk from `from` to the work spot `ref` is clear for a walking body:
 * `boxClear(x, y)` (an 18 x 10 walking box with its feet there) every 4 px. Points within
 * `giveUp` px of `ref` are not checked, since a walk that stops there works from where it got to.
 */
export function seatWalkClear(boxClear, from, ref, { step = 4, giveUp = NPC_WALK_GIVE_UP_PX } = {}) {
    const len = Math.hypot(ref.x - from.x, ref.y - from.y);
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 1; i <= n; i++) {
        const x = from.x + (ref.x - from.x) * i / n, y = from.y + (ref.y - from.y) * i / n;
        if (Math.hypot(ref.x - x, ref.y - y) <= giveUp) break;
        if (!boxClear(x, y)) return false;
    }
    return true;
}

/**
 * The legs of a seat walk from a grid path (tile-centre points): leading points within `near`
 * px of `from` dropped, points within `near` of `ref` dropped, `ref` appended, and the middle
 * point of three in a line (same direction) collapsed.
 */
export function seatWalkWaypoints(path, from, ref, { near = 4 } = {}) {
    const pts = [];
    for (const p of path || []) {
        if (!pts.length && Math.hypot(p.x - from.x, p.y - from.y) <= near) continue;
        pts.push({ x: p.x, y: p.y });
    }
    while (pts.length && Math.hypot(pts[pts.length - 1].x - ref.x, pts[pts.length - 1].y - ref.y) <= near) pts.pop();
    pts.push({ x: ref.x, y: ref.y });
    const out = [];
    let prev = from;
    for (let i = 0; i < pts.length; i++) {
        const b = pts[i], c = pts[i + 1];
        if (c) {
            const ax = b.x - prev.x, ay = b.y - prev.y, bx = c.x - b.x, by = c.y - b.y;
            if (Math.abs(ax * by - ay * bx) < 1e-6 && ax * bx + ay * by > 0) continue;
        }
        out.push(b);
        prev = b;
    }
    return out;
}

const SEAT_GOAL_LOS_RADIUS = 4; // grid cells (8 px each) searched for a cell with a clear line to the spot

/**
 * The grid cell a routed seat walk paths to before its last straight leg to the work spot `ref`.
 */
export function seatWalkGoal(pm, ref, boxClear) {
    const find = pm.findNearestWalkableWorldCell?.bind(pm);
    if (!find) return null;
    // The grid keeps a body's clearance round a desk, so the nearest open cell can be past the
    // end of the desk's front strip, and the last straight leg from it clips the strip corner
    // (m06 Tomasz after coffee: walk_stuck x4, seat_gave_up). Prefer the nearest cell with a
    // clear straight line to the spot; the plain nearest cell is the fallback.
    return find(ref.x, ref.y, SEAT_GOAL_LOS_RADIUS, { avoidSeated: true, accept: c => seatWalkClear(boxClear, c, ref) })
        || find(ref.x, ref.y, 2, { avoidSeated: true }) || null;
}

/**
 * A grid route for a seat walk whose straight line is blocked (Tom in test_needs_sims caught a
 * desk corner with his body edge and stood for a minute: SIMS_TIDY_LOG.md item 3), or null for
 * the straight walk: line clear, no grid yet, or no path.
 */
function planSeatWalk(behavior, chair, from, ref) {
    const scene = behavior.sprite?.scene;
    const ignore = [behavior.sprite, chair];
    if (!scene || seatWalkClear((x, y) => walkBoxClear(scene, x, y, { ignore }), from, ref)) return null;
    const pm = window.pathfindingManager;
    const pf = pm?.worldPathfinder;
    if (!pm?.findWorldPath || !pf || !pm.worldGridBounds) return null;
    const goal = seatWalkGoal(pm, ref, (x, y) => walkBoxClear(scene, x, y, { ignore })) || ref;
    const canSync = !!(pf.enableSync && pf.disableSync);
    let path = null;
    if (canSync) pf.enableSync();
    try {
        pm.findWorldPath(from.x, from.y, goal.x, goal.y, p => { path = p; }, false, chair?.body ? { keepSeated: [chair.body] } : null);
    } catch (e) {
        path = null;
    } finally {
        if (canSync) pf.disableSync();
    }
    if (!path?.length) return null;
    return seatWalkWaypoints(path, from, ref);
}

function npcHold(behavior, chair) {
    return () => behavior._seat?.chair === chair || behavior._seatMove?.chair === chair;
}

/**
 * Get a needs NPC onto `chair`. opts: { toward, needsStop, ref } — ref is the work spot it sits
 * at (and stands back up on). Swivel: walk to ref, roll the chair out to it and in to the
 * desk, walk onto it. Static: walk onto the seat's foot (the seat's own body stops it short).
 */
function startSeatMove(behavior, chair, seat, opts) {
    const sprite = behavior.sprite;
    const m = { chair, seat, opts, stopKey: opts.needsStop, savedImm: sprite.body.immovable, savedBody: null,
                stage: null, ticks: 0, still: 0 };
    sprite.body.immovable = false; // an immovable body walks through walls
    sprite.body.setVelocity(0, 0);
    if (opts.needsStop) clearSeatSkip(behavior);   // a new attempt: a later failure logs its own reason
    behavior._seatMove = m;
    if (seat.kind === 'swivel') {
        chair.seatedBy = behavior.npcId; // reserved
        ghostPair(sprite, chair, npcHold(behavior, chair));
        const f = bodyFeet(sprite);
        if (Math.hypot(opts.ref.x - f.x, opts.ref.y - f.y) > ARRIVE_PX) {
            m.stage = 'walk';
            m.route = planSeatWalk(behavior, chair, f, opts.ref);
            m.leg = 0;
            if (m.route) seatLog(behavior, 'seat_walk_routed', { legs: m.route.length });
        } else startPull(m);
    } else {
        startMount(behavior, m);
    }
    behavior.isMoving = m.stage === 'walk';
    if (!behavior.isMoving) behavior.playAnimation?.('idle', behavior.direction);
    return true;
}

function startPull(m) {
    m.stage = 'pull';
    glideChairFootTo(m.chair, m.opts.ref.x, m.opts.ref.y);
}

function startContact(m) {
    m.stage = 'contact';
    const toward = m.opts.toward, ref = m.opts.ref;
    const face = toward ? snapFacing(compassToward(toward.x - ref.x, toward.y - ref.y), m.seat.valid) : null;
    const t = face ? contactTarget(m.chair, face) : null;
    if (t) glideChairFootTo(m.chair, t.x, t.y);
}

function startMount(behavior, m) {
    const sprite = behavior.sprite;
    const { chair, seat } = m;
    m.stage = 'mount';
    resetWalk(m);
    const b = sprite.body;
    m.savedBody = { w: b.width, h: b.height, ox: b.offset.x, oy: b.offset.y };
    const block = seat.kind === 'swivel' && chair.body?.width ? seatedBlock(chair.body) : STATIC_SEATED_BLOCK;
    resizeAtFeet(sprite, block.w, block.h);
    if (seat.kind !== 'swivel' || !chair.body) {
        // The place nearest the work cell (the post's home cell when it has one), not the feet: back
        // from the far side of a two-place sofa the feet are nearer the other place (slice 7 finding 1)
        const free = freePlaces(chair, seat, m.opts?.ref || bodyFeet(sprite))[0];
        const place = free ?? 0;
        // A bench place is held from here, so nobody else walks to it or sits in it meanwhile
        if (seat.bench && free !== undefined) {
            takePlace(chair, seat, behavior.npcId, m.opts?.ref || bodyFeet(sprite));
            m.place = place;
        }
        const pf = placeFoot(chair, seat, place);
        m.target = { x: pf.x, y: pf.y - 2 };
        // Along to its own place first, so the walk on stays off the other sitters on the bench
        const feet = bodyFeet(sprite);
        if (seat.bench && Math.abs(pf.x - feet.x) > 8) m.via = { x: pf.x, y: feet.y };
    }
}

/** A seating line in the needs log (fetch and seat-move ends), so a proof run can read why an NPC stands. */
function seatLog(behavior, ev, extra = {}) {
    const f = behavior?.sprite?.body ? bodyFeet(behavior.sprite) : null;
    window.npcNeedsSystem?._log?.(behavior.npcId, ev, { ...extra, x: f ? Math.round(f.x) : undefined, y: f ? Math.round(f.y) : undefined });
}

const SEAT_SKIP_REJECTED_MAX = 8;   // chairs named in one seat_skip detail, then "+N"

/** Drop the last seat_skip reason: the NPC sat, or this stop is over. */
function clearSeatSkip(behavior) {
    if (!behavior) return;
    behavior._seatSkipReason = undefined;
    behavior._seatSkipStop = undefined;
    behavior._seatNoChairKey = undefined;
}

/**
 * One seat_no_chair per stop per chair: a free static chair in range that was refused only because
 * it faces more than 67 degrees from the object, so an author can see why an NPC stands beside a
 * chair. `refused` is [{ obj, angle }] nearest first; the nearest is named. Cleared with seat_skip.
 */
function logSeatNoChair(behavior, stop, refused) {
    if (!refused.length) return;
    const chair = chairKey(refused[0].obj), angle = Math.round(refused[0].angle);
    const key = `${stop?.key ?? ''}|${chair}|${angle}`;
    if (behavior._seatNoChairKey === key) return;
    behavior._seatNoChairKey = key;
    seatLog(behavior, 'seat_no_chair', { stop: stop?.key || undefined, chair, angle });
}

/**
 * One seat_skip per NPC per stop per reason. A standing NPC writes a single line, never one a frame.
 * A new stop (or a sit, a fetch or seat move starting, KO, hostile), clears the stored reason and
 * lets the same reason log again. Only one reason is kept per stop, so reasons that alternate would
 * log on every switch; none does today (`pref` is fixed per stop, gave_up_for_good is terminal).
 * `extra` may be a function: it runs only when the line is actually written (the detail scan
 * costs a chair walk and path checks).
 */
function logSeatSkip(behavior, stop, reason, extra = {}) {
    const key = stop?.key ?? null;
    if (behavior._seatSkipStop !== key) {
        behavior._seatSkipStop = key;
        behavior._seatSkipReason = undefined;
    }
    if (behavior._seatSkipReason === reason) return;
    behavior._seatSkipReason = reason;
    const detail = typeof extra === 'function' ? extra() : extra;
    seatLog(behavior, 'seat_skip', { reason, stop: key || undefined, ...detail });
}

/**
 * Why a fetch found no chair: how many seats chairsNear saw in FETCH_RANGE, and the first
 * reject reason for each (no body, fixed, other post, claimed, unreachable). Cheap: the same
 * list the fetch already walks.
 */
function fetchSkipDetail(roomId, ref, here, posts, behavior, now, pm) {
    const seen = chairsNear(roomId, ref.x, ref.y, FETCH_RANGE);
    const free = c => !chairAtOtherPost({ x: c.obj.x + c.obj.width / 2, y: c.obj.y + c.obj.height }, ref, posts);
    const parts = [];
    for (const c of seen) {
        const key = chairKey(c.obj);   // the raw key, as pickFetchChair looks it up
        let why = null;
        if (c.seat.kind !== 'swivel') why = 'not_swivel';
        else if (!c.obj.body) why = 'no_body';
        else if (isFixed(c.obj)) why = isWalkTo(c.obj) && c.d <= FIXED_WALK_RANGE && !fixedWalkClear(behavior.sprite, c, ref) ? 'fixed_unreachable' : 'fixed';
        else if (!free(c)) why = 'other_post';
        else if (behavior._fetchBadChairs?.has(key)) why = 'bad';
        else if (chairClaimedByOther(c.obj, behavior.npcId, now)) why = 'claimed';
        else if (!fetchGrabReachable(pm, here, fetchGrabCell(pm, bodyFeet(c.obj)))) why = 'unreachable';
        if (why) parts.push(`${key || '?'}:${why}`);
    }
    // Chairs chairsNear leaves out: a reservation held by another NPC (or leaked), no free place
    const room = window.rooms?.[roomId];
    for (const obj of Object.values(room?.objects || {})) {
        if (!obj.active) continue;
        const seat = seatSpec(obj);
        if (!seat) continue;
        const held = !!obj.seatedBy;
        if (!held && freePlaces(obj, seat, ref).length) continue;
        const f = placeFoot(obj, seat, 0);
        if (Math.hypot(f.x - ref.x, f.y - ref.y) > FETCH_RANGE) continue;
        parts.push(`${chairKey(obj) || '?'}:${held ? `held_by_${obj.seatedBy}` : 'no_place'}`);
    }
    const shown = parts.slice(0, SEAT_SKIP_REJECTED_MAX);
    if (parts.length > shown.length) shown.push(`+${parts.length - shown.length}`);
    return { seen: seen.length, rejected: shown.length ? shown.join(',') : undefined };
}

/**
 * Detail for a no_near_chair line: the work spot (rounded) and the px to the nearest seat within
 * FETCH_RANGE (null when none), so a live check reads the real gap between post and chair.
 */
function nearSkipDetail(roomId, ref) {
    const seen = chairsNear(roomId, ref.x, ref.y, FETCH_RANGE);
    return { ref: `${Math.round(ref.x)},${Math.round(ref.y)}`, nearest: seen.length ? Math.round(seen[0].d) : null };
}

/** A knocked-out NPC lies in its death animation: nothing here may walk it, stand it up or restore its collisions. */
function isKO(behavior) { return !!window.npcHostileSystem?.isNPCKO?.(behavior?.npcId); }

/** End a seat move. Restores the NPC's body and the chair; the NPC stands where it got to. */
function endSeatMove(behavior, reason = 'done') {
    const m = behavior._seatMove;
    if (!m) return;
    behavior._seatMove = null;
    if (reason !== 'done') seatLog(behavior, 'seat_move_end', { reason, stage: m.stage || undefined });
    const sprite = behavior.sprite;
    if (m.chair) {
        stopGlide(m.chair);
        if (m.chair.seatedBy === behavior.npcId) delete m.chair.seatedBy;
        // A walk on cut short gives its reserved bench place back
        if (reason !== 'done' && m.place !== undefined && m.chair._places?.[m.place] === behavior.npcId) {
            releasePlace(m.chair, m.seat, m.place);
        }
    }
    if (sprite?.body) {
        sprite.body.setVelocity(0, 0);
        if (m.savedBody) {
            const f = bodyFeet(sprite);
            sprite.body.setSize(m.savedBody.w, m.savedBody.h, false);
            sprite.body.setOffset(m.savedBody.ox, m.savedBody.oy);
            moveFeetTo(sprite, f.x, f.y);
        }
        sprite.body.immovable = m.savedImm;
    }
    if (behavior.isMoving) {
        behavior.isMoving = false;
        if (!isKO(behavior)) behavior.playAnimation?.('idle', behavior.direction); // idle would replace the death animation
    }
}

/** One tick of the NPC's seat move. Returns true while it holds the behaviour. */
function advanceSeatMove(behavior) {
    const m = behavior._seatMove;
    const sprite = behavior.sprite;
    if (!sprite?.body || (m.chair && !m.chair.active)) { endSeatMove(behavior, 'chair_gone'); return false; }
    switch (m.stage) {
        case 'walk': {
            // A routed walk goes leg by leg; the last leg is the work spot
            const lastLeg = !m.route || m.leg >= m.route.length - 1;
            const r = npcWalkTick(behavior, m, lastLeg ? m.opts.ref : m.route[m.leg]);
            if (r === 'moving') return true;
            if (r === 'arrived' && !lastLeg) { m.leg++; resetWalk(m); return true; }
            const f = bodyFeet(sprite);
            if (r === 'stuck' && Math.hypot(m.opts.ref.x - f.x, m.opts.ref.y - f.y) > NPC_WALK_GIVE_UP_PX) { endSeatMove(behavior, 'walk_stuck'); return false; }
            m.opts.ref = { x: f.x, y: f.y }; // work from where it got to
            behavior.isMoving = false;
            behavior.playAnimation?.('idle', behavior.direction);
            startPull(m);
            return true;
        }
        case 'pull':
            if (isGliding(m.chair)) return true;
            startContact(m);
            return true;
        case 'contact':
            if (isGliding(m.chair)) return true;
            startMount(behavior, m);
            return true;
        case 'mount': {
            if (m.via) {
                if (npcWalkTick(behavior, m, m.via) === 'moving') return true;
                m.via = null;
                resetWalk(m);
                return true;
            }
            const target = m.target || bodyFeet(m.chair);
            const r = npcWalkTick(behavior, m, target);
            if (r === 'moving') return true;
            if (r === 'stuck') {
                const f = bodyFeet(sprite);
                const reach = m.seat.kind === 'swivel' ? SWIVEL_REACH_PX : STATIC_REACH_PX;
                if (Math.hypot(target.x - f.x, target.y - f.y) > reach) { endSeatMove(behavior, 'mount_stuck'); return false; }
                if (m.seat.kind === 'swivel') moveFeetTo(sprite, target.x, target.y);
            }
            const { chair, opts } = m;
            endSeatMove(behavior); // walking body back, reservation off: seatNPC takes the place
            const ok = seatNPC(behavior, chair, { toward: opts.toward, facing: opts.toward?.homeFacing, facePlayer: false, needsStop: opts.needsStop, standAt: opts.ref });
            if (!ok) {
                if (m.place !== undefined && chair._places?.[m.place] === behavior.npcId) releasePlace(chair, m.seat, m.place);
                seatLog(behavior, 'seat_move_end', { reason: 'seat_refused', stage: 'mount' });
            }
            return ok;
        }
        case 'step': {
            const r = npcWalkTick(behavior, m, m.target);
            if (r === 'moving') return true;
            endSeatMove(behavior);
            return false;
        }
    }
    endSeatMove(behavior);
    return false;
}

/** Sit an NPC (its behaviour object) on a chair, where it stands. Returns true when seated. */
export function seatNPC(behavior, chair, opts = {}) {
    const sprite = behavior?.sprite;
    const seat = seatSpec(chair);
    if (!sprite?.body || !seat) return false;
    if (reservedPlace(chair, seat, behavior.npcId) === undefined && !freePlaces(chair, seat).length) return false;
    if (!hasSitFrames(sprite.texture.key)) {
        if (!behavior._seatWarned) console.warn(`🪑 ${behavior.npcId}: atlas ${sprite.texture.key} has no seated frames; stays standing`);
        behavior._seatWarned = true;
        return false;
    }
    let facing = seat.kind === 'static' ? seat.facing
        : snapFacing(opts.facing && COMPASS.includes(opts.facing) ? opts.facing : chairFacing(chair, seat), seat.valid);
    if (seat.kind === 'swivel' && opts.toward && !(opts.facing && COMPASS.includes(opts.facing))) {
        const f = bodyFeet(sprite);
        facing = snapFacing(compassToward(opts.toward.x - f.x, opts.toward.y - f.y), seat.valid);
    }
    if (seat.kind === 'swivel') setChairFacing(chair, facing, seat);
    const b = sprite.body;
    const saved = { none: b.checkCollision.none, immovable: b.immovable,
                    chairImmovable: chair.body ? chair.body.immovable : null,
                    w: b.width, h: b.height, ox: b.offset.x, oy: b.offset.y };
    const standFeet = bodyFeet(sprite);
    b.setVelocity(0, 0);
    // The collider stays on, shrunk to the seated block on the seat (fitSeatedBody keeps it there)
    b.immovable = true;
    const block = seat.kind === 'swivel' && chair.body?.width ? seatedBlock(chair.body) : STATIC_SEATED_BLOCK;
    b.setSize?.(block.w, block.h, false);
    // A sofa on the map's tables layer has a static body, which has no setVelocity
    if (chair.body) { chair.body.setVelocity?.(0, 0); chair.body.immovable = true; stopGlide(chair); }
    // A needs NPC back at its post takes the place nearest its stand cell, not nearest the feet it
    // arrived on; if that place is taken the nearest free one is still the fallback
    const placeIdx = takePlace(chair, seat, behavior.npcId, opts.standAt || standFeet);
    // The first chair a needs NPC sits on is its own: a later fetch goes for it first
    if (opts.needsStop && !behavior._ownChairId) behavior._ownChairId = chair.objectId || chair.texture?.key;
    behavior._seat = { chair, seat, facing, saved, place: placeIdx, homeFacing: facing, facePlayer: opts.facePlayer !== false,
                       needsStop: opts.needsStop || null,
                       // needs seats: stand back up where the NPC works from
                       standAt: opts.standAt || (opts.needsStop ? standFeet : null) };
    if (chair.body) ghostPair(sprite, chair, npcHold(behavior, chair));
    behavior.isMoving = false;
    behavior.direction = COMPASS_TO_PLAYER[facing];
    poseSprite(sprite, chair, seat, facing, placeIdx);
    fitSeatedBody(sprite, behavior._seat);
    if (opts.needsStop) clearSeatSkip(behavior);
    window.eventDispatcher?.emit?.('npc_sat', { npcId: behavior.npcId, objectId: chair.objectId, facing });
    return true;
}

/**
 * The needs re-sit gate (updateNeedsSeat) is _seatStopKey and the retry counts, not _seatTried:
 * clear them so a shown NPC takes the new-stop path and sits at once, spending no retry.
 */
function resetNeedsSeatGate(behavior) {
    behavior._seatStopKey = null;
    behavior._seatTriedAt = undefined;
    behavior._seatRetries = 0;
    behavior._seatGaveUp = false;
    behavior._seatGaveUpAt = undefined;
}

/**
 * Stand a seated NPC up: the standing body comes back where the seated block was, then it steps
 * to its stand spot (the work spot for a needs seat, else a box- and line-checked spot by the
 * chair) while a swivel chair rolls back (or tucks in to the desk, for a needs seat). A knocked-out
 * NPC doesn't step (a hostile one does, and is still kept from sitting again). A seat move under way (walking on) is dropped.
 * opts.instant: no step and no chair push; the NPC lands on its stand spot at once (setNPCVisible
 * hides a sitter this way: a hidden body can't walk, and the chair must be free for others).
 */
export function unseatNPC(behavior, opts = {}) {
    const st = behavior?._seat;
    if (!st) {
        // A hidden NPC's update never runs, so an instant unseat ends what it was part-way through:
        // a seat move in any stage (the step too, which would hold its savedImm) and a chair fetch
        // (releases the chair's reservation)
        // A needs seat move or fetch was started with the stop key set, so the re-sit gate is cleared too
        const needsEnded = !!(opts.instant && (behavior?._seatMove?.stopKey || behavior?._fetch));
        if (behavior?._seatMove && (behavior._seatMove.stage !== 'step' || opts.instant)) endSeatMove(behavior, 'unseated');
        if (opts.instant && behavior?._fetch) {
            if (behavior._goToStayDest) behavior.cancelMove?.();
            cancelFetch(behavior, 'hidden');
        }
        if (needsEnded) resetNeedsSeatGate(behavior);
        return false;
    }
    const sprite = behavior.sprite;
    const { chair, seat, facing, saved, standAt, needsStop, place: placeIdx } = st;
    const at = seatedCentre(st);
    endBreath(st, sprite);
    if (typeof window !== 'undefined') window.officeTypists?.delete(behavior.npcId);
    behavior._seat = null;
    // don't sit straight back down; a needs seat is let to sit again (updateNeedsSeat does the same)
    behavior._seatTried = !(opts.instant && needsStop);
    if (opts.instant && needsStop) resetNeedsSeatGate(behavior);
    releasePlace(chair, seat, placeIdx);
    // A fixed chair is always immovable: a sitter seated at room load saved it before rooms.js set that
    if (chair.body && saved.chairImmovable !== null) chair.body.immovable = isFixed(chair) || saved.chairImmovable;
    // Only a knocked-out NPC stays where it sat. A hostile one still steps to its stand spot: left on
    // the seat centre it stood 31 px off its post for good (inside the 32 px home-return gate)
    const halt = isKO(behavior);
    let spot = null;
    if (sprite?.body) {
        const b = sprite.body;
        b.checkCollision.none = halt ? true : saved.none; // a knocked-out NPC stays non-colliding (npc-hostile.js set it)
        b.immovable = saved.immovable;
        if (saved.w !== undefined && b.setSize) { b.setSize(saved.w, saved.h, false); b.setOffset(saved.ox, saved.oy); }
        moveFeetTo(sprite, at.x, at.y); // the standing frame where the seated block was: the body doesn't move
        b.setVelocity(0, 0);
        if (chair.body?.enable) ghostPair(sprite, chair, npcHold(behavior, chair));
        if (!halt) {
            try {
                // A bench: behind it or nowhere. The work spot is across the table side of its collision
                spot = seat.bench ? benchStandSpot(chair, seat, placeIdx, [sprite])
                    : standAt || npcStandSpot(behavior, chair, seat, st.homeFacing, at);
            } catch (e) {
                console.warn(`🪑 ${behavior.npcId}: stand spot failed; stands where it sat`, e);
            }
        }
        if (spot && Math.hypot(spot.x - at.x, spot.y - at.y) > ARRIVE_PX) {
            // Over a bench at once: a walk from inside its collision is shoved the wrong way and stalls
            if (opts.instant || seat.bench) {
                moveFeetTo(sprite, spot.x, spot.y);
                if (seat.bench) behavior.updateDepth?.();
            } else {
                behavior._seatMove = { stage: 'step', target: { x: spot.x, y: spot.y }, chair: null,
                                       savedImm: b.immovable, savedBody: null, ticks: 0, still: 0 };
                b.immovable = false;
            }
        }
        if (seat.kind === 'swivel' && chair.body?.enable && !needsStop && !opts.instant && !isFixed(chair)) {
            // Push the chair back, away from where the NPC steps
            const d = spot ? Math.hypot(spot.x - at.x, spot.y - at.y) : 0;
            let ux, uy;
            if (d >= 1) { ux = (spot.x - at.x) / d; uy = (spot.y - at.y) / d; }
            else { const a = forwardRad(st.homeFacing); ux = Math.cos(a); uy = Math.sin(a); }
            chair.body.setVelocity(-ux * CHAIR_PUSH, -uy * CHAIR_PUSH);
        }
    }
    if (needsStop) tuckIn(chair, seat, st.homeFacing, { glide: true }); // tuck along the home facing, clear of the work spot
    behavior.direction = COMPASS_TO_PLAYER[facing];
    // A knocked-out NPC keeps its death animation (idle would replace it, and its completion
    // listener, which disables the body, would never run)
    if (!halt) {
        // Off a bench at once the last key can already be this idle, and the seated frame would stay
        if (seat.bench) behavior.lastAnimationKey = null;
        behavior.playAnimation?.('idle', behavior.direction);
    }
    window.eventDispatcher?.emit?.('npc_stood', { npcId: behavior.npcId, objectId: chair.objectId });
    return true;
}

/**
 * An NPC's stand spot off a seat with no work spot: the stand-up order (pickStandSpot, forced)
 * over a local grid without the chair and the NPC, from the castor base (swivel) or the seat's
 * foot (static: the seat's own body still counts, so nothing lands across it). null: no grid.
 */
function npcStandSpot(behavior, chair, seat, facing, at) {
    const sprite = behavior.sprite;
    const pfm = window.pathfindingManager;
    const scene = chair.scene || pfm?.scene;
    if (!pfm?.buildWorldGrid || !scene) return null;
    const swivel = seat.kind === 'swivel' && !!chair.body;
    const c = swivel ? castorOf(chair) : { cx: at.x, cy: at.y, reach: 18 };
    const rect = swivel ? chairRect(chair) : null;
    const ignore = swivel ? [chair, sprite] : [sprite];
    const built = localStandGrid(pfm, { exclude: ignore });
    return pickStandSpot({ ...c, facing, approach: null, forced: true }, {
        cellNear: (x, y, r) => nearestCell(built, x, y, r),
        boxClear: (x, y) => walkBoxClear(scene, x, y, { ignore, extra: rect ? [rect] : [] }),
        lineClear: (x, y) => pathClear(scene, { x: c.cx, y: c.cy }, { x, y }, { ignore }),
        flood: n => floodStandCells(built, c.cx, c.cy, n)
    });
}

/**
 * A door's gap, where feet pass between two rooms: 32 px each side of the door line along the
 * crossing axis (both rooms' wall depth), 16 px each side across it. A side (east/west) door at x 0,
 * y 80 gives x -32..32, y 64..96 (the kitchen doorway in test_needs_sims: wall strips 60..68 and
 * 92..100, feet band 73..87). Null without a position.
 */
export function doorGapRect(door) {
    const x = door?.worldX, y = door?.worldY;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const side = door.direction === 'east' || door.direction === 'west';
    return side ? { x0: x - 32, x1: x + 32, y0: y - 16, y1: y + 16, side: true }
                : { x0: x - 16, x1: x + 16, y0: y - 32, y1: y + 32, side: false };
}

const DOOR_CLEAR_PX = 24;

/**
 * Where a chair whose foot is in a door gap goes: straight out along the crossing axis to the side
 * its foot is already on, clear of the gap by its own half size plus DOOR_CLEAR_PX (so it doesn't sit
 * in the doorway's mouth either). Null when the foot is
 * not in any gap. Pure (SIMS_TIDY_LOG.md item 2: Sanjay's reserved chair, pushed about by
 * walkers, came to rest in the kitchen doorway at foot (13,79) and turned Rosa back twice).
 */
export function doorGapExit(foot, rects, half = { w: 11, h: 6 }) {
    for (const r of rects) {
        if (!r || foot.x <= r.x0 || foot.x >= r.x1 || foot.y <= r.y0 || foot.y >= r.y1) continue;
        if (r.side) {
            const mid = (r.x0 + r.x1) / 2, out = (r.x1 - r.x0) / 2 + half.w + DOOR_CLEAR_PX;
            return { x: foot.x >= mid ? mid + out : mid - out, y: foot.y };
        }
        const mid = (r.y0 + r.y1) / 2, out = (r.y1 - r.y0) / 2 + half.h + DOOR_CLEAR_PX;
        return { x: foot.x, y: foot.y >= mid ? mid + out : mid - out };
    }
    return null;
}

/**
 * The door gaps of every door sprite, one per doorway. Each room makes its own sprite for a doorway
 * (a side doorway's west sprite at room.x + 16, the east one at room.x + width - 16), so the two
 * can sit apart; sprites that join the same two rooms on the same line are merged into one gap
 * centred between them, so the exit side is the same whichever sprite is read (sims tidy R1 m1).
 */
export function doorGapRects(doors) {
    const groups = [];
    for (const d of doors || []) {
        if (!d || !Number.isFinite(d.worldX) || !Number.isFinite(d.worldY)) continue;
        const side = d.direction === 'east' || d.direction === 'west';
        const pair = [d.roomId, d.connectedRoom].map(String).sort().join('|');
        const g = groups.find(g => g.side === side && g.pair === pair
            && Math.abs((side ? g.y : g.x) - (side ? d.worldY : d.worldX)) <= 16
            && Math.abs((side ? g.x : g.y) - (side ? d.worldX : d.worldY)) <= 64);
        if (g) { g.xs.push(d.worldX); g.ys.push(d.worldY); g.x = avg(g.xs); g.y = avg(g.ys); }
        else groups.push({ side, pair, direction: d.direction, xs: [d.worldX], ys: [d.worldY], x: d.worldX, y: d.worldY });
    }
    return groups.map(g => doorGapRect({ worldX: g.x, worldY: g.y, direction: g.direction }));
}
function avg(a) { return a.reduce((n, v) => n + v, 0) / a.length; }

const DOOR_LANE_PX = 48; // how far a doorway's approach lane runs into each room past the gap

/** A doorway's approach lane: the gap band, run DOOR_LANE_PX further into each room. */
export function doorLaneRect(r) {
    return r.side ? { x0: r.x0 - DOOR_LANE_PX, x1: r.x1 + DOOR_LANE_PX, y0: r.y0, y1: r.y1 }
                  : { x0: r.x0, x1: r.x1, y0: r.y0 - DOOR_LANE_PX, y1: r.y1 + DOOR_LANE_PX };
}

/**
 * Where a chair in a door gap may go, best first, measured from the straight-out point (doorGapExit:
 * clear of the gap by its half size plus DOOR_CLEAR_PX, on the side its foot is on): a tile further
 * out and a tile to each side, then a tile to each side; the side nearer the foot (the nearer wall
 * strip) first. The straight-out point itself is not offered: the foot is inside the gap's band, so a
 * chair there always overlaps that doorway's approach lane (doorLaneRect) and doorwayChairSpot would
 * refuse it every time (sims tidy R1 fix round).
 */
export function doorwayChairCandidates(foot, r, half = { w: 11, h: 6 }) {
    const first = doorGapExit(foot, [r], half);
    if (!first) return [];
    const T = TILE_PX;
    if (r.side) {
        const s = Math.sign(first.x - (r.x0 + r.x1) / 2) || 1;
        const d = foot.y <= (r.y0 + r.y1) / 2 ? [-1, 1] : [1, -1];
        return [
            { x: first.x + s * T, y: foot.y + d[0] * T }, { x: first.x + s * T, y: foot.y + d[1] * T },
            { x: first.x, y: foot.y + d[0] * T }, { x: first.x, y: foot.y + d[1] * T }];
    }
    const s = Math.sign(first.y - (r.y0 + r.y1) / 2) || 1;
    const d = foot.x <= (r.x0 + r.x1) / 2 ? [-1, 1] : [1, -1];
    return [
        { x: foot.x + d[0] * T, y: first.y + s * T }, { x: foot.x + d[1] * T, y: first.y + s * T },
        { x: foot.x + d[0] * T, y: first.y }, { x: foot.x + d[1] * T, y: first.y }];
}

/**
 * The spot a chair in a door gap moves to: the first candidate whose chair-sized box is clear
 * (`clear(x, y)`, the caller's box test) and outside every doorway's approach lane. Returns null
 * when the foot is in no gap, { to: null } when no candidate is clear (leave it, try next second),
 * else { to, index }. Pure (sims tidy R1 M1).
 */
export function doorwayChairSpot(foot, rects, half, clear) {
    const r = (rects || []).find(r => r && foot.x > r.x0 && foot.x < r.x1 && foot.y > r.y0 && foot.y < r.y1);
    if (!r) return null;
    const lanes = rects.filter(Boolean).map(doorLaneRect);
    const cands = doorwayChairCandidates(foot, r, half);
    for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        const l = c.x - half.w, rt = c.x + half.w, t = c.y - half.h, b = c.y + half.h;
        if (lanes.some(z => rt > z.x0 && l < z.x1 && b > z.y0 && t < z.y1)) continue;
        if (clear(c.x, c.y)) return { to: c, index: i };
    }
    return { to: null };
}

const TILE_PX = 32;
const DOOR_SWEEP_MS = 1000;
/** Glides from one foot position before the sweep gives up on that chair (R2 m3). */
const DOOR_SWEEP_SAME_PX = 4; // R4 m1: a later try within this distance of the first-try foot is the same spot
const DOOR_SWEEP_TRIES = 3; // glides per anchor foot
const DOOR_SWEEP_MAX_TRIES = 9; // R5 m1: hard cap on glides per chair across anchor resets, until it is out of the gaps
const DOOR_SPOT_MARGIN = 2;
let doorSweepAt = 0;

/** For tests: the sweep runs on its next call. */
export function resetDoorSweep() { doorSweepAt = 0; }

/** Whether (x, y) is on some loaded room's floor (below its two wall rows). */
function onAnyFloor(x, y) {
    for (const room of Object.values(window.rooms || {})) {
        const p = room?.position, m = room?.map;
        if (!p || !m) continue;
        if (x >= p.x && x <= p.x + m.widthInPixels && y >= p.y + TILE_PX * 2 && y <= p.y + m.heightInPixels) return true;
    }
    return false;
}

/**
 * A chair-sized box (plus a 2 px margin) at foot (x, y) overlaps no enabled body but the chair's
 * own: walls, desks, other chairs, seated or walking NPCs and the player all count.
 */
function chairSpotClear(chair, x, y, half) {
    const world = chair.scene?.physics?.world || window.game?.physics?.world;
    if (!world) return false;
    if (window.rooms && Object.keys(window.rooms).length && !onAnyFloor(x, y)) return false;
    const m = DOOR_SPOT_MARGIN;
    const l = x - half.w - m, r = x + half.w + m, t = y - half.h - m, b = y + half.h + m;
    let clear = true;
    const test = B => {
        if (!clear || !B?.enable || B === chair.body || B.gameObject === chair) return;
        if (r > B.left && l < B.right && b > B.top && t < B.bottom) clear = false;
    };
    world.staticBodies?.iterate?.(test);
    if (clear) world.bodies?.iterate?.(test);
    return clear;
}

/**
 * Once a second: a resting chair whose foot is in a door gap glides out of it, to the first clear
 * spot (doorwayChairSpot). A chair someone is sitting on, fetching or mounting, the player's chair, a
 * gliding chair and a moving chair are left alone; with no clear spot it stays for the next try.
 * `now` is for tests.
 */
export function sweepDoorwayChairs(now = Date.now()) {
    if (now < doorSweepAt) return;
    doorSweepAt = now + DOOR_SWEEP_MS;
    const chairs = window.chairs;
    if (!Array.isArray(chairs) || !chairs.length) return;
    const doors = [];
    for (const room of Object.values(window.rooms || {})) {
        for (const d of room?.doorSprites || []) if (d?.doorProperties) doors.push(d.doorProperties);
    }
    const rects = doorGapRects(doors);
    if (!rects.length) return;
    for (const chair of chairs) {
        if (!chair?.body || !chair.active || glides.has(chair)) continue;
        // R6 m1: a chair in use (the player's, or an NPC's seat, fetch or seat move) is left alone and
        // its sweep state dropped, so once it is let go it starts again with fresh tries
        if (state?.chair === chair) { chair._doorSweep = undefined; continue; }
        if (Math.hypot(chair.body.velocity.x, chair.body.velocity.y) > 1) continue;
        const by = chair.seatedBy ? window.npcBehaviorManager?.getBehavior?.(chair.seatedBy) : null;
        if (by && (by._seat?.chair === chair || by._fetch?.chair === chair || by._seatMove?.chair === chair)) { chair._doorSweep = undefined; continue; }
        const f = bodyFeet(chair);
        const half = { w: chair.body.width / 2, h: chair.body.height / 2 };
        const spot = doorwayChairSpot(f, rects, half, (x, y) => chairSpotClear(chair, x, y, half));
        if (!spot) { chair._doorSweep = undefined; continue; }
        const id = chair.objectId || chair.texture?.key;
        const from = [Math.round(f.x), Math.round(f.y)];
        // R2 m3: a glide that ends blocked inside the gap leaves the foot where it was; the next
        // sweep would pick the same spot again. Three tries from one foot, then give up (one log)
        // until the chair moves. R3 m1 and R4 m1: "the same foot" is within DOOR_SWEEP_SAME_PX of the
        // first-try foot (kept per chair), so a pixel of physics nudge, on either side of any rounding
        // edge, still counts as the same try; a move further than that starts the count again.
        // R5 m1: a foot that swings back and forth past the anchor resets it each time; `total` and `capped`
        // survive the reset, so at DOOR_SWEEP_MAX_TRIES the chair is left alone (one log line).
        // R6 m1: a capped chair whose foot has since moved more than a chair's width from where it was
        // capped (shoved along the gap, say) has really moved, so it starts again with fresh tries. The
        // swing the cap is for is a few px, well inside that.
        let sw = chair._doorSweep;
        if (sw?.capped && Math.hypot(f.x - sw.capX, f.y - sw.capY) > Math.max(chair.body.width, chair.body.height)) sw = undefined;
        if (!sw || Math.hypot(f.x - sw.fromX, f.y - sw.fromY) > DOOR_SWEEP_SAME_PX) {
            sw = chair._doorSweep = { fromX: f.x, fromY: f.y, tries: 0, gaveUp: !!sw?.capped && !!sw.gaveUp, total: sw?.total || 0,
                capped: !!sw?.capped, capX: sw?.capX, capY: sw?.capY };
        }
        if (!spot.to) {
            const key = from.join(',');
            if (chair._doorNoSpotAt !== key) {
                chair._doorNoSpotAt = key;
                window.npcNeedsSystem?._log?.(chair.seatedBy || 'chair', 'chair_in_doorway_no_spot', { chair: id, at: from });
            }
            continue;
        }
        chair._doorNoSpotAt = undefined;
        if (sw.capped || sw.total >= DOOR_SWEEP_MAX_TRIES || sw.tries >= DOOR_SWEEP_TRIES) {
            if (!sw.gaveUp) {
                sw.gaveUp = true;
                if (sw.total >= DOOR_SWEEP_MAX_TRIES && !sw.capped) { sw.capped = true; sw.capX = f.x; sw.capY = f.y; }
                window.npcNeedsSystem?._log?.(chair.seatedBy || 'chair', 'chair_in_doorway_no_spot', { chair: id, at: from, tries: sw.tries });
            }
            continue;
        }
        sw.tries++; sw.total++;
        glideChairFootTo(chair, spot.to.x, spot.to.y);
        window.npcNeedsSystem?._log?.(chair.seatedBy || 'chair', 'chair_out_of_doorway',
            { chair: id, from, to: [Math.round(spot.to.x), Math.round(spot.to.y)], spot: spot.index });
    }
}

/**
 * Called from NPCBehavior.update(). Returns true when the NPC is seated and the
 * rest of its behaviour should be skipped this tick.
 */
export function updateSeatedNPC(behavior, playerPos) {
    sweepDoorwayChairs();
    if (behavior?._seatMove?.stage === 'step') {
        // Knocked out on the way off the seat: stop where it fell (no more walking, no idle)
        if (isKO(behavior)) { endSeatMove(behavior, 'ko'); return false; }
        return advanceSeatMove(behavior);
    }
    const ns = window.npcNeedsSystem?.states?.get?.(behavior?.npcId);
    if (ns) return updateNeedsSeat(behavior, ns, playerPos);
    if (!behavior?._seat) {
        if (behavior._seatTried || !window.rooms) return false;
        const cfg = npcSeatConfig(behavior);
        if (!cfg) { behavior._seatTried = true; return false; }
        const room = window.rooms[behavior.roomId];
        if (!room?.objects || !Object.keys(room.objects).length) return false; // room not built yet
        behavior._seatTried = true;
        const f = bodyFeet(behavior.sprite);
        const found = chairsNear(behavior.roomId, f.x, f.y, cfg.maxDistance ?? NPC_DEFAULT_REACH, cfg.chair || null)[0];
        if (!found) {
            console.warn(`🪑 ${behavior.npcId}: "seated" but no free chair within ${cfg.maxDistance ?? NPC_DEFAULT_REACH}px of its spawn`);
            return false;
        }
        if (!seatNPC(behavior, found.obj, cfg)) return false;
    }
    const st = behavior._seat;
    const sprite = behavior.sprite;
    const ko = isKO(behavior);
    if (behavior.hostile || ko || !st.chair.active) { unseatNPC(behavior); return !!behavior._seatMove; }
    sprite.body.setVelocity(0, 0);
    let facingPlayer = false;
    if (st.seat.kind === 'swivel' && st.facePlayer && playerPos) {
        const p = bodyFeet(sprite);
        const dx = playerPos.x - p.x, dy = playerPos.y - p.y;
        const near = dx * dx + dy * dy <= (behavior.config?.facePlayerDistanceSq ?? 96 * 96);
        facingPlayer = near;
        const want = snapFacing(near ? compassToward(dx, dy) : st.homeFacing, st.seat.valid);
        if (want !== st.facing) {
            st.facing = want;
            setChairFacing(st.chair, want, st.seat);
            behavior.direction = COMPASS_TO_PLAYER[want];
        }
    }
    fidgetChair(st, sprite, facingPlayer);
    window.updateSpriteDepth?.(st.chair, st.chair.elevation || 0);
    poseSprite(sprite, st.chair, st.seat, st.facing, st.place);
    fitSeatedBody(sprite, st);
    updateBreath(st, sprite, true);
    return true;
}

// ---------------------------------------------------------------- NPC needs (npc-needs.js)
//
// A needs NPC that has stopped at an object (using it, or idle at its post) sits on
// a free chair right there, facing the object. With none close it fetches a free
// swivel chair from the same room (rolling it to where it works), unless the object's
// affordance says "seat": "stay" (sit only if one is there) or false (always stand);
// with nothing to fetch it works standing. Chairs at another needs NPC's post are left
// alone. Any needs move (coffee, going home) gets it up: goToAndStay unseats.
// Atlases without seated frames always stand.

export const NEAR_CHAIR = 36;      // px from the NPC's feet to a chair's foot to sit straight down
const BENCH_REACH = 128;    // px along the targeted bench to its other places
const FIXED_WALK_RANGE = 96;  // px: a free fixed chair this near the post is walked to (it can't be fetched)
const POST_SNAP = 48;       // px (1.5 tiles): at its post, an NPC this close to its home cell looks from there
const FETCH_RANGE = 192;    // px to look for a chair to fetch
const FETCH_TIMEOUT_MS = 15000;
// At its post an NPC still standing tries its own chair again this often (needs clock): the first
// try can end short (the walk onto the seat stuck against a colleague walking past), and a standing
// NPC at a desk can block the only way to someone else's post (OFFICE_LIFE_STUCK_RETURN.md)
const POST_SEAT_RETRY_MS = 4000;
// A post retry fetches a chair no more often than this (needs clock): a fetch that failed (the push
// ended short and the seat move stuck on the desk, leaving the chair out of reach) is tried again
const POST_FETCH_RETRY_MS = FETCH_TIMEOUT_MS;
// Post retries are capped per stop, so a seat move that always sticks or a push that always ends
// short is not repeated for the rest of the session (code review R1, M2): then seat_gave_up, stand
export const POST_SEAT_RETRY_MAX = 3;
export const POST_FETCH_RETRY_MAX = 2;
// A seat_gave_up ends after this much needs clock, or when a job starts after it, and the stop
// starts over (code review R2, m3): an NPC whose jobs are all at its own desk keeps one stop key,
// so a give-up caused by a passing obstacle used to last the session.
export const SEAT_GIVE_UP_MS = 120000;
// The expiry gives the seat retries back but not the chair fetches (a stop whose chair is out of
// reach for good would fetch and drag one back every SEAT_GIVE_UP_MS, and two NPCs could shuttle one
// chair for the session), and runs at most this many times per stop key; after that the give-up
// lasts until the stop key changes (code review R3, m4).
export const SEAT_GIVE_UP_EXPIRIES = 3;
// A chair another NPC fetched this recently (needs clock) is theirs: two chairless fetchers at
// nearby posts do not take one chair back and forth on their retries (code review R1, m6)
export const FETCH_CLAIM_MS = 60000;
// A fetch still on its way to the chair that has not moved this long (wall clock) is going nowhere
// (the grab cell has no path: m06 Tomasz stood 45 s): it drops that chair and picks another
export const FETCH_STALL_MS = 3000;

const chairKey = c => c?.objectId || c?.texture?.key;

/** The cell an NPC walks to to take hold of a chair whose foot is `foot`: just in front of it, on the grid. */
export function fetchGrabCell(pm, foot) {
    return pm?.findNearestWalkableWorldCell?.(foot.x, foot.y + 12, 2) || { x: foot.x, y: foot.y + 12 };
}

/**
 * Whether the grid has a path from `from` to the grab cell `grab`. True when it cannot say (no
 * grid yet, or a search that does not answer at once), so a missing grid changes nothing.
 */
export function fetchGrabReachable(pm, from, grab) {
    if (!pm?.findWorldPath || !pm.worldGridBounds || !pm.worldPathfinder) return true;
    const step = pm.worldGridBounds.step || 8;
    if (Math.hypot(grab.x - from.x, grab.y - from.y) < step) return true;
    const pf = pm.worldPathfinder;
    const canSync = !!(pf.enableSync && pf.disableSync);
    let path;
    if (canSync) pf.enableSync();
    try {
        pm.findWorldPath(from.x, from.y, grab.x, grab.y, p => { path = p; }, false);
    } catch (e) {
        return true;
    } finally {
        if (canSync) pf.disableSync();
    }
    if (path === undefined) return true;
    return !!path?.length;
}

/**
 * The chair a standing NPC fetches from `cands` (nearest first, already swivel / free / in range):
 * not one on its bad list, not one another NPC claimed lately, not one whose grab cell has no
 * path (`reachable(c)`); its own last chair first when it passes.
 */
export function pickFetchChair(cands, behavior, now, reachable) {
    const bad = behavior._fetchBadChairs;
    const ok = cands.filter(c => !bad?.has(chairKey(c.obj)) && !chairClaimedByOther(c.obj, behavior.npcId, now));
    const own = behavior._ownChairId ? ok.find(c => chairKey(c.obj) === behavior._ownChairId && reachable(c)) : null;
    return own || ok.find(c => reachable(c)) || null;
}

/** Where a needs NPC is parked: { key, targetId } or null while it's on the move. */
export function needsStop(ns) {
    const home = window.npcManager?.getNPC?.(ns.npcId)?.needsHome;
    const homeId = typeof home === 'string' ? home : null;
    // Whoever answers a ringing desk phone, the owner at its desk or a colleague, stands for the
    // call (pose_phone) even by a chair, and sits again when it ends. Only an NPC with phone frames:
    // one without stays seated for a call, exactly as before the pose
    if ((ns.call || (ns.mode === 'job' && ns.job?.phone && ns.job.phase === 'using')) && window.npcPoses?.hasPhonePose?.(ns.npcId)) return null;
    // A phone moment freezes them but moves nobody: a seated person stays in the seat they had
    if (ns.mode === 'frozen' && ns.momentHeld) return needsStop({ ...ns, mode: ns.prevMode, call: null, momentHeld: false });
    // Own-desk work never leaves the post (npc-needs _atOwnPost): the home stop in every phase
    // (start, goto_target, using) and on the one `returning` tick after it, so the key never
    // changes and the NPC stays seated (OFFICE_LIFE_PLAN 2.11)
    // A visit to the own desk too (review R2 m2): the needs core keeps it at its post (_atOwnPost)
    const ownDesk = ns.atPost && ns.mode === 'job' && (ns.job?.kind === 'use' || ns.job?.kind === 'visit') && homeId && ns.job.targetId === homeId;
    // Access 9.2 C (8.2): a phone use at the post is sitting at the post (no target to stop at)
    // Away from the post (review C R1 m1) it is no stop at all: the NPC stands where it stopped and
    // never takes a chair it was passing
    if (ns.mode === 'job' && ns.job?.kind === 'self') {
        return ns.atPost ? { key: `at:${homeId || 'post'}`, targetId: homeId, post: true } : null;
    }
    if (ownDesk || (ns.mode === 'returning' && ns.atPost)) {
        return { key: `at:${homeId || 'post'}`, targetId: homeId, post: true, need: ownDesk ? ns.job.need : undefined };
    }
    // Keyed on the object, so finishing work at one's own desk doesn't stand the NPC up
    if (ns.mode === 'job' && ns.job?.phase === 'using') {
        return { key: `at:${ns.job.targetId}`, targetId: ns.job.targetId, post: ns.job.targetId === homeId, need: ns.job.need };
    }
    if (ns.mode === 'idle' && ns.atPost) return { key: `at:${homeId || 'post'}`, targetId: homeId, post: true };
    return null;
}

export const TYPING_BOB_MS = 600;


/**
 * Pure: the seated typing bob (OFFICE_LIFE_PLAN 2.12), 0 or 1 px. Only while the NPC's job is
 * a `work` use in its `using` phase, alternating every TYPING_BOB_MS of the needs clock (so it
 * stops with the clock and is the same in every run). Off under reduced motion and with
 * `"officeVisuals": false`.
 */
export function typingBob(ns, clockMs, { reduced = false, off = false } = {}) {
    if (reduced || off || !ns || ns.mode !== 'job' || ns.call) return 0;   // slice 19: not on a call
    const job = ns.job;
    if (!job || job.kind !== 'use' || job.need !== 'work' || job.phase !== 'using') return 0;
    return Math.floor((Number(clockMs) || 0) / TYPING_BOB_MS) % 2;
}

function needsObject(id) {
    return id ? window.npcNeedsSystem?.world?.getObject?.(id) || null : null;
}

/**
 * 'stand', 'near' (sit only on a chair already there) or 'fetch'. Default: fetch for
 * work and at the NPC's own post; elsewhere (the coffee machine) only a chair already there.
 */
function seatPreference(obj, npcRec, stop) {
    const a = obj?.affordance?.seat;
    if (a === false || a === 'never' || a === 'stand') return 'stand';
    if (a === 'stay' || a === 'near') return 'near';
    const n = npcRec?.seated;
    if (n === false) return 'stand';
    if (n && typeof n === 'object' && n.fetch === false) return 'near';
    if (a === 'fetch') return 'fetch';
    const sat = [].concat(obj?.affordance?.satisfies || []);
    return stop?.post || sat.includes('work') ? 'fetch' : 'near';
}

/**
 * A coordinate needsHome's `facing` (one of the 8 compass names) as a point 64 px off the feet, so it
 * works wherever a facePointFor point does. null for a missing or unknown facing.
 */
export function homeFacingPoint(feet, facing) {
    return facingPointFrom(feet, facing, 64);   // 0 = east, +y = south (compassToward's convention)
}

/** The point an NPC at this object faces: back along useFrom when given (square to the desk). */
export function facePointFor(obj, feet) {
    if (!obj) return null;
    const uf = obj.affordance?.useFrom;
    if (uf && Number.isFinite(uf.dx) && Number.isFinite(uf.dy) && (uf.dx || uf.dy)) {
        return { x: feet.x - uf.dx * 32, y: feet.y - uf.dy * 32 };
    }
    return { x: obj.x, y: obj.y };
}

/** Facing a static chair allows: within 67 degrees of the way to the object. */
export function staticFacesToward(seat, from, to) {
    return staticFacingAngle(seat, from, to) <= 67;
}

/** Degrees (0 to 180) between a static chair's facing and the way to the object; 0 when there is none. */
function staticFacingAngle(seat, from, to) {
    if (!to) return 0;
    const want = compassToward(to.x - from.x, to.y - from.y);
    let d = Math.abs(angleOf(want) - angleOf(seat.facing)) % 360;
    if (d > 180) d = 360 - d;
    return d;
}

/**
 * True when `c` (a chairsNear entry) is the multi-place static seat (sofa, bench) the need itself
 * targets. Its face point is the sofa centre, which lies behind a south-facing sofa for anyone
 * arriving at its front corners, so the facing test would turn them away. A single chair keeps it.
 */
function isTargetSofa(c, obj) {
    if (!obj?.id || c.seat.kind !== 'static' || !c.seat.places) return false;
    return (c.obj.objectId ?? c.obj.scenarioData?.id) === obj.id;
}

/** Feet points of every other needs NPC's post (their chairs aren't taken or fetched). */
function otherPosts(npcId) {
    const out = [];
    const world = window.npcNeedsSystem?.world;
    for (const [id, st] of window.npcNeedsSystem?.states || []) {
        if (id === npcId) continue;
        if (st.home) { out.push(st.home); continue; }
        // Not ticked yet: work it out from its needsHome object, as the needs system will
        const home = window.npcManager?.getNPC?.(id)?.needsHome;
        const obj = typeof home === 'string' ? world?.getObject?.(home) : null;
        const cell = obj ? world?.approachCell?.(obj) : null;
        if (cell) out.push(cell);
    }
    return out;
}

const TUCK_PX = 12;
const CONTACT_SWEEP_PX = 24; // a slid or fetched chair tucks to a desk only when the desk is this close

/**
 * Tuck a just-placed swivel chair up to its desk's contact line (SEAT_BOX_PLAN.md section 6,
 * items 2 and 3). From where the chair was pulled out to, sweep its seated block along
 * `faceCompass` (the way its sitter faces, toward the desk) and slide it that far, but only
 * when a solid body is within CONTACT_SWEEP_PX; otherwise the chair stays where it was pulled
 * out to. In a footprint-boxed map this gives castor F + 4 in front and the footprint's back
 * edge − 4 behind; against today's bottom-quarter box it still lands the front castor at F + 4.
 */
export function sweepChairToContact(chair, faceCompass) {
    const t = contactTarget(chair, faceCompass);
    if (t) slideChairFootTo(chair, t.x, t.y);
}

/** Where sweepChairToContact puts the chair's foot, or null to leave it (the seat moves roll it there). */
function contactTarget(chair, faceCompass) {
    // __seatBoxNpc === false keeps the interim "chair a tile out" look, for the before/after audit only
    if (typeof window !== 'undefined' && window.__seatBoxNpc === false) return null;
    if (!chair?.body || !chair.scene) return null;
    const a = forwardRad(faceCompass);
    const dx = Math.cos(a), dy = Math.sin(a);
    const d = sweepBlock(chair.scene, chairRect(chair), dx, dy, { ignore: [chair] });
    if (d > 0 && d <= CONTACT_SWEEP_PX) {
        const f = bodyFeet(chair);
        return { x: f.x + dx * d, y: f.y + dy * d };
    }
    return null;
}

/** Slide a swivel chair so its foot is at (x, y) (pulling it out to sit, tucking it in on leaving). */
function slideChairFootTo(chair, x, y) {
    if (!chair.body || isFixed(chair)) return;
    const f = bodyFeet(chair);
    chair.x = Math.round(chair.x + (x - f.x));
    chair.y = Math.round(chair.y + (y - f.y));
    placeBody(chair, chair.x, chair.y);
    window.updateSpriteDepth?.(chair, chair.elevation || 0);
}

/**
 * Whether a post seat should wait for the home cell. The stop is the post and the home is not
 * resolved yet: null (before the needs system's first tick) always waits; provisional (the spawn
 * feet, until the home object's room loads) waits POST_HOME_WAIT_MS from `since`, the NPC's first
 * seat check at this stop, not from needs clock 0, so staff in a room loaded later wait too (sims
 * tidy R1 M2). Tour 5691: the seat check ran before the first needs tick (home null), fetched from
 * the spawn spot against the desk and hit mount_stuck.
 */
export function postHomePending(stop, home, now, since = 0) {
    if (!stop?.post) return false;
    if (!home) return true;
    if (!home.provisional) return false;
    return (now ?? 0) - (since ?? 0) < POST_HOME_WAIT_MS;
}

/**
 * Where a parked needs NPC looks for a chair from. At its post (stop.post) and within POST_SNAP
 * of its home cell, the home cell: a walk ends anywhere within a tile of its target (npc-behavior's
 * arrival tolerance), so the feet can be ~32 px off the cell on the side it came from, and a chair
 * ~14 px from the cell was then past NEAR_CHAIR (lab_physical_pentest: Melanie back from coffee
 * at (235,172), her chair's foot (200,186), 37.7 px; she stood at her desk for good). Elsewhere,
 * or farther off (a script moved it), the feet.
 */
export function needsSeatRef(feet, stop, home) {
    if (stop?.post && home && Number.isFinite(home.x) && Number.isFinite(home.y)
        && Math.hypot(home.x - feet.x, home.y - feet.y) <= POST_SNAP) {
        return { x: home.x, y: home.y };
    }
    return { x: feet.x, y: feet.y };
}

/**
 * Whether a chair (its foot) belongs to another needs NPC's post: within NEAR_CHAIR of that post and
 * nearer to it than to this NPC's own spot (`ref`). Nearest post wins, so a desk chair tucked in
 * 4 px from its own NPC's home cell and 35.9 px from a neighbour's post stays its own (test_needs_sims:
 * Sanjay stood beside his desk for good after his coffee turn-back, in the only corridor to Marek's
 * post; OFFICE_LIFE_STUCK_RETURN.md round 4). `range` is how near a post counts (the walk to a fixed
 * chair uses FIXED_WALK_RANGE, so a far fixed chair that is a colleague's is theirs too).
 */
export function chairAtOtherPost(foot, ref, posts, range = NEAR_CHAIR) {
    const mine = Math.hypot(foot.x - ref.x, foot.y - ref.y);
    return posts.some(p => {
        const d = Math.hypot(p.x - foot.x, p.y - foot.y);
        return d < range && d < mine;
    });
}

/** Where a chair's sitter's feet land (the body's feet, or the seat's place when it has no body). */
function chairFoot(c) { return c.obj.body ? bodyFeet(c.obj) : placeFoot(c.obj, c.seat, 0); }

/** Whether a chair is one a needs NPC walks to from its post: fixed, with the Tiled `walkTo` property. */
function isWalkTo(chair) { return isFixed(chair) && !!chair.walkToChair; }

/**
 * Whether the straight mount from `from` onto the fixed chair `c` is clear: it is the walk the mount
 * stage makes (npcWalkTick, no route), so the test is the same line, ignoring the NPC and the chair.
 * True with no scene (nothing to collide with).
 */
function fixedWalkClear(sprite, c, from) {
    const scene = sprite?.scene;
    if (!scene) return true;
    return seatWalkClear((x, y) => walkBoxClear(scene, x, y, { ignore: [sprite, c.obj] }), from, chairFoot(c));
}

/**
 * Whether a needs NPC that has tried to sit at this stop tries again: only at its post (stop.post),
 * once POST_SEAT_RETRY_MS of needs clock have passed since the last try. Away from the post one try
 * is final (it never takes a chair it was passing).
 */
export function postSeatRetryDue(stop, triedAt, now) {
    if (!stop?.post) return false;
    if (!Number.isFinite(triedAt)) return true;
    return now - triedAt >= POST_SEAT_RETRY_MS;
}

/**
 * Whether a post retry may fetch a chair: only at the post, and POST_FETCH_RETRY_MS of needs clock
 * after the last fetch at this stop (never fetched here: due).
 */
export function postFetchRetryDue(stop, fetchedAt, now) {
    if (!stop?.post) return false;
    if (!Number.isFinite(fetchedAt)) return true;
    return now - fetchedAt >= POST_FETCH_RETRY_MS;
}

/**
 * Post retries left at this stop. `tries` counts retries made (the first try is not one); a seat
 * retry stops after POST_SEAT_RETRY_MAX, a fetch retry after POST_FETCH_RETRY_MAX.
 */
export function postRetryAllowed(kind, tries) {
    const max = kind === 'fetch' ? POST_FETCH_RETRY_MAX : POST_SEAT_RETRY_MAX;
    return (tries || 0) < max;
}

/** Whether `chair` was fetched by another NPC within FETCH_CLAIM_MS of needs clock. */
export function chairClaimedByOther(chair, npcId, now) {
    if (!chair?.fetchedBy || chair.fetchedBy === npcId) return false;
    return Number.isFinite(chair.fetchedAt) && now - chair.fetchedAt < FETCH_CLAIM_MS;
}

// How long after an NPC's first seat check (needs clock) its stop may still be taken in place
const SPAWN_FRESH_MS = 6000;

/** Whether this NPC's first stop after appearing may be placed instead of walked (one use per NPC). */
export function spawnFresh(behavior, now) {
    if (behavior._freshDone) return false;
    if (behavior._freshFrom === undefined) behavior._freshFrom = now;
    return now - behavior._freshFrom <= SPAWN_FRESH_MS;
}

/**
 * The seat move with every step done at once: a swivel chair comes to the work spot and in to the
 * desk's contact line, the NPC's feet land on its foot and it sits (a static seat takes the sitter
 * where it stands: poseSprite places the body). Same end state as startSeatMove, no walk, no glide.
 */
function seatInstant(behavior, chair, seat, opts) {
    const sprite = behavior.sprite;
    if (!sprite?.body || !chair?.active) return false;
    if (seat.kind === 'swivel' && chair.body && !isFixed(chair)) {
        slideChairFootTo(chair, opts.ref.x, opts.ref.y);
        const toward = opts.toward;
        const face = toward ? snapFacing(compassToward(toward.x - opts.ref.x, toward.y - opts.ref.y), seat.valid) : null;
        const t = face ? contactTarget(chair, face) : null;
        if (t) slideChairFootTo(chair, t.x, t.y);
    }
    if (seat.kind === 'swivel' && chair.body) {
        const cf = bodyFeet(chair);
        moveFeetTo(sprite, cf.x, cf.y);
    }
    const ok = seatNPC(behavior, chair, { toward: opts.toward, facing: opts.toward?.homeFacing, facePlayer: false, needsStop: opts.needsStop, standAt: opts.ref });
    if (ok) seatLog(behavior, 'seat_placed', { stop: opts.needsStop });
    return ok;
}

function updateNeedsSeat(behavior, ns, playerPos) {
    const sprite = behavior.sprite;
    const stop = needsStop(ns);
    const status = window.npcNeedsSystem?.world?.npcStatus?.(behavior.npcId) || {};

    if (behavior._seatMove) {
        const m = behavior._seatMove;
        if (!stop || stop.key !== m.stopKey || status.ko || status.hostile) { endSeatMove(behavior, stop ? 'stop_changed' : 'no_stop'); return false; }
        return advanceSeatMove(behavior);
    }
    if (behavior._fetch) return advanceFetch(behavior, ns, stop);

    if (behavior._seat) {
        const st = behavior._seat;
        if (!stop || stop.key !== st.needsStop || status.ko || status.hostile || !st.chair.active) {
            unseatNPC(behavior);
            behavior._seatTried = false;
            return !!behavior._seatMove; // stepping off
        }
        sprite.body.setVelocity(0, 0);
        // Seated at its stop: the give-up and retry counts start again (R4 m3)
        behavior._seatGiveUpExpiries = 0;
        behavior._seatRetries = 0;
        behavior._fetchRetries = 0;
        clearSeatSkip(behavior);
        // Swivel: face the work, the player while they talk, a colleague speaking nearby, or now
        // and then a glance round (slice 21); the roll and the swivel wait while the NPC is busy
        const sys = window.npcNeedsSystem;
        const chatting = sys?.world?.inChatWith?.(behavior.npcId);
        // (a call no longer seats an NPC with phone frames; `call` still holds the swivel for one without)
        const held = idleMotionHeld({ call: !!ns.call || !!ns.deskRead, paired: !!sys?._chatPartner?.(behavior.npcId),
            talking: !!sys?._talking?.(behavior.npcId), typing: isTyping(ns), chatting: !!chatting });
        if (st.seat.kind === 'swivel') {
            let want = st.homeFacing, reason = null;
            if (chatting && playerPos) {
                const p = bodyFeet(sprite);
                want = compassToward(playerPos.x - p.x, playerPos.y - p.y);
            } else if (!held && sys && swivelEnabled(window.npcManager?.getNPC?.(behavior.npcId), window.gameScenario)) {
                const p = sys.world?.npcPos?.(behavior.npcId) || bodyFeet(sprite); // body centre, as the speakers list
                const sp = listenTarget({ npcId: behavior.npcId, roomId: behavior.roomId, x: p.x, y: p.y,
                    speakers: sys.speakers, clockMs: sys.clockMs });
                if (sp) {
                    want = compassToward(sp.x - p.x, sp.y - p.y);
                    reason = 'listen';
                } else {
                    const chance = Number(window.npcManager?.getNPC?.(behavior.npcId)?.swivelChance);
                    want = swivelFacing({ state: ns, clockMs: sys.clockMs, homeFacing: st.homeFacing, valid: st.seat.valid,
                        roll: salt => sys.roll(behavior.npcId, salt),
                        chance: Number.isFinite(chance) ? chance : SWIVEL_CHANCE });
                    reason = 'idle';
                }
            }
            want = snapFacing(want, st.seat.valid);
            if (want !== st.facing) {
                st.facing = want;
                setChairFacing(st.chair, want, st.seat);
                behavior.direction = COMPASS_TO_PLAYER[want];
                if (reason && want !== st.homeFacing) {
                    window.eventDispatcher?.emit?.(`npc_swivelled:${behavior.npcId}`, { npcId: behavior.npcId, facing: want, reason });
                }
            }
        }
        fidgetChair(st, sprite, held);
        // Slice 20: seated typists per NPC (room tone counts the player's room); updated in this loop
        const typists = window.officeTypists || (window.officeTypists = new Map());
        if (isTyping(ns)) typists.set(behavior.npcId, behavior.roomId); else typists.delete(behavior.npcId);
        window.updateSpriteDepth?.(st.chair, st.chair.elevation || 0);
        const bob = typingBob(ns, window.npcNeedsSystem?.clockMs,
            { reduced: prefersReducedMotion(), off: window.gameScenario?.officeVisuals === false });
        poseSprite(sprite, st.chair, st.seat, st.facing, st.place, bob);
        fitSeatedBody(sprite, st);
        behavior._typingBob = bob;
        // Typing moves the whole figure; breathe only between keystroke spells
        const typing = typingBob(ns, TYPING_BOB_MS, { reduced: prefersReducedMotion(),
            off: window.gameScenario?.officeVisuals === false }) === 1;
        updateBreath(st, sprite, !typing);
        return true;
    }

    if (!stop || status.ko || status.hostile) { behavior._seatStopKey = null; clearSeatSkip(behavior); return false; }
    if (behavior.isMoving || behavior._goToStayDest) return false;
    // Never start a stop mid-conversation: a chat that hangs up a call brings the home stop back as a
    // fresh one, and the NPC stays where it stands until the chat closes
    if (window.npcNeedsSystem?.world?.inChatWith?.(behavior.npcId)) return false;
    const now = window.npcNeedsSystem?.clockMs ?? 0;
    // At the post, the first try waits (a while) for the home cell: a provisional home is the
    // spawn feet, which can sit against a desk (SIMS_TIDY_LOG.md item 3)
    if (stop.post && behavior._postWaitKey !== stop.key) { behavior._postWaitKey = stop.key; behavior._postWaitSince = now; }
    if (postHomePending(stop, ns?.home, now, behavior._postWaitSince)) {
        // Only a home still missing after the wait (a provisional one stops pending at the limit)
        if (!ns?.home && now - (behavior._postWaitSince ?? now) >= POST_HOME_WAIT_MS) logSeatSkip(behavior, stop, 'post_home_wait');
        return false;
    }
    // Tried at this stop already: elsewhere that's final; at the post, try again now and then
    const retry = behavior._seatStopKey === stop.key;
    if (retry && !postSeatRetryDue(stop, behavior._seatTriedAt, now)) return false;
    if (!retry) { // a new stop: the first try may fetch, and the retry counts start again
        behavior._fetchTriedAt = undefined;
        behavior._seatRetries = 0;
        behavior._fetchRetries = 0;
        behavior._seatGaveUp = false;
        behavior._seatGaveUpAt = undefined;   // never outlives the flag it dates
        behavior._seatGiveUpExpiries = 0;
        clearSeatSkip(behavior);
    }
    if (retry && behavior._seatGaveUp) {
        const job = window.npcNeedsSystem?.states?.get?.(behavior.npcId)?.job;
        const since = behavior._seatGaveUpAt ?? now;
        if (now - since < SEAT_GIVE_UP_MS && !(job && job.startedAt > since)) return false;
        if ((behavior._seatGiveUpExpiries || 0) >= SEAT_GIVE_UP_EXPIRIES) {
            logSeatSkip(behavior, stop, 'gave_up_for_good');
            return false;   // for good at this stop
        }
        // The give-up has expired: the seat retries start over, the fetch count does not (R3 m4)
        behavior._seatGiveUpExpiries = (behavior._seatGiveUpExpiries || 0) + 1;
        behavior._seatRetries = 0;
        behavior._seatGaveUp = false;
    }
    behavior._seatStopKey = stop.key;
    behavior._seatTriedAt = now;
    if (!hasSitFrames(sprite.texture.key)) {
        logSeatSkip(behavior, stop, 'no_sit_frames');
        return false;
    }

    const obj = needsObject(stop.targetId);
    const npcRec = window.npcManager?.getNPC?.(behavior.npcId);
    const pref = seatPreference(obj, npcRec, stop);
    if (pref === 'stand') {
        if (stop.post) logSeatSkip(behavior, stop, 'pref_stand');   // standing at a coffee machine is no news
        return false;
    }
    const feet = needsSeatRef(bodyFeet(sprite), stop, ns.home);
    // No object to face (a coordinate home): the home's own `facing`, when it has one
    const toward = facePointFor(obj, feet) || (stop.post ? homeFacingPoint(feet, ns?.home?.facing) : null);
    // A coordinate home's own facing rides on the point, so the sitter takes it from the home, not from the chair-foot bearing
    if (toward && !obj) toward.homeFacing = ns?.home?.facing;
    // Chairs at another needs NPC's post are theirs, unless this is that spot too
    const posts = otherPosts(behavior.npcId).filter(p => Math.hypot(p.x - feet.x, p.y - feet.y) > NEAR_CHAIR);
    const freeWithin = (c, range) => !chairAtOtherPost({ x: c.obj.x + c.obj.width / 2, y: c.obj.y + c.obj.height }, feet, posts, range);
    const free = c => freeWithin(c, NEAR_CHAIR);
    const giveUp = () => {
        behavior._seatGaveUp = true;
        behavior._seatGaveUpAt = now;
        window.npcNeedsSystem?._log?.(behavior.npcId, 'seat_gave_up',
            { stop: stop.key, seatRetries: behavior._seatRetries || 0, fetchRetries: behavior._fetchRetries || 0 });
        return false;
    };
    const pm = window.pathfindingManager;
    const here = bodyFeet(sprite);
    const sittable = c => c.seat.kind === 'swivel' || isTargetSofa(c, obj) || staticFacesToward(c.seat, feet, toward);
    const seatable = c => free(c) && sittable(c);
    // Free static chairs in range that only their facing ruled out, nearest first (the log's "why he stands").
    // Past NEAR_CHAIR a post NPC only walks to a walkTo chair, so only those count there
    const logFacingRefused = () => {
        const range = stop.post ? FIXED_WALK_RANGE : NEAR_CHAIR;
        logSeatNoChair(behavior, stop, chairsNear(behavior.roomId, feet.x, feet.y, range)
            .filter(c => (c.d <= NEAR_CHAIR || isWalkTo(c.obj)) && freeWithin(c, range) && !sittable(c))
            .map(c => ({ obj: c.obj, angle: staticFacingAngle(c.seat, feet, toward) })));
    };
    const fetchReachable = c => fetchGrabReachable(pm, here, fetchGrabCell(pm, bodyFeet(c.obj)));
    // The chairs this NPC could fetch: swivel, loose, free, in range
    const fetchCands = () => chairsNear(behavior.roomId, feet.x, feet.y, FETCH_RANGE)
        .filter(c => c.seat.kind === 'swivel' && c.obj.body && !isFixed(c.obj) && free(c));
    // The NPC's own loose chair, when a fetch could bring it now (it beats a walk to a fixed chair)
    const ownFetchable = () => pref === 'fetch' && behavior._ownChairId && (!retry || postFetchRetryDue(stop, behavior._fetchTriedAt, now))
        && !!pickFetchChair(fetchCands().filter(c => chairKey(c.obj) === behavior._ownChairId), behavior, now, fetchReachable);
    // A fixed chair cannot come to the post, so a post NPC goes to a walkTo one: the nearest free one
    // within FIXED_WALK_RANGE with a clear straight mount (Siobhan's exec chair stands 45 to 85 px off her post)
    const nearPick = chairsNear(behavior.roomId, feet.x, feet.y, NEAR_CHAIR).find(seatable)
        // The targeted bench's places are further apart than NEAR_CHAIR: take a free one along it
        || chairsNear(behavior.roomId, feet.x, feet.y, BENCH_REACH).find(c => c.seat.bench && isTargetSofa(c, obj) && free(c));
    const walkPick = nearPick || !stop.post ? null : chairsNear(behavior.roomId, feet.x, feet.y, FIXED_WALK_RANGE)
        .find(c => isWalkTo(c.obj) && freeWithin(c, FIXED_WALK_RANGE) && sittable(c) && fixedWalkClear(sprite, c, feet));
    const walk = walkPick && !ownFetchable() ? walkPick : null;
    const near = nearPick || walk;
    // The first try after the NPC appears in its room is made already in place: the chair is brought to
    // the desk and the NPC sits, with no walk, push or tween (the world was busy before the player arrived).
    // Never onto a chair beyond NEAR_CHAIR: that would teleport the NPC up to FIXED_WALK_RANGE in view
    const fresh = !retry && spawnFresh(behavior, now);
    behavior._freshDone = true;
    if (near) {
        if (retry) {
            if (!postRetryAllowed('seat', behavior._seatRetries)) return giveUp();
            behavior._seatRetries = (behavior._seatRetries || 0) + 1;
        }
        if (walk) seatLog(behavior, 'seat_walk_fixed', { chair: chairKey(walk.obj), dist: Math.round(walk.d), fresh });
        else if (fresh && seatInstant(behavior, near.obj, near.seat, { toward, needsStop: stop.key, ref: { x: feet.x, y: feet.y } })) return true;
        // Walk to the work cell, roll a swivel chair out to it and in to the desk front, walk onto the seat
        return startSeatMove(behavior, near.obj, near.seat, { toward, needsStop: stop.key, ref: { x: feet.x, y: feet.y } });
    }
    // A retry fetches only at the post and at most once per fetch timeout (Tom in test_needs_sims stood
    // for good after his first fetch failed; OFFICE_LIFE_STUCK_RETURN.md round 5)
    if (pref !== 'fetch') {
        if (stop.post) logSeatSkip(behavior, stop, 'no_near_chair', () => nearSkipDetail(behavior.roomId, feet));
        logFacingRefused();
        return false;
    }
    if (retry && !postFetchRetryDue(stop, behavior._fetchTriedAt, now)) return false;
    const fetchable = pickFetchChair(fetchCands(), behavior, now, fetchReachable);
    if (!fetchable) {
        logSeatSkip(behavior, stop, 'no_fetchable_chair',
            () => fetchSkipDetail(behavior.roomId, feet, here, posts, behavior, now, pm));
        logFacingRefused();
        return false; // work standing
    }
    if (retry) {
        if (!postRetryAllowed('fetch', behavior._fetchRetries)) return giveUp();
        behavior._fetchRetries = (behavior._fetchRetries || 0) + 1;
    }
    behavior._fetchTriedAt = now;
    fetchable.obj.fetchedBy = behavior.npcId;
    fetchable.obj.fetchedAt = now;
    if (fresh) {
        // Already fetched: the chair is at the work spot, as a finished fetch leaves it
        slideChairFootTo(fetchable.obj, feet.x, feet.y);
        if (seatInstant(behavior, fetchable.obj, fetchable.seat, { toward, needsStop: stop.key, ref: { x: feet.x, y: feet.y } })) return true;
    }
    startFetch(behavior, fetchable.obj, feet, toward, stop.key);
    return true;
}

/**
 * Push a swivel chair in toward where its sitter faced, clear of the spot they work from.
 * Move min(TUCK_PX, sweep distance) along `facing` (the NPC's home facing), so a chair tucked
 * against a footprint-boxed desk can't be driven into it (slideChairFootTo sets the position
 * directly and physics never pushes back; SEAT_BOX_PLAN.md section 6 item 4).
 */
export function tuckIn(chair, seat, facing, { glide = false } = {}) {
    if (seat?.kind !== 'swivel' || !chair.body || chair.seatedBy) return;
    const a = forwardRad(facing);
    const dx = Math.cos(a), dy = Math.sin(a);
    const d = chair.scene ? sweepBlock(chair.scene, chairRect(chair), dx, dy, { ignore: [chair] }) : Infinity;
    const dist = Math.min(TUCK_PX, d);
    const f = bodyFeet(chair);
    if (glide) glideChairFootTo(chair, f.x + dx * dist, f.y + dy * dist);
    else slideChairFootTo(chair, f.x + dx * dist, f.y + dy * dist);
}

/** Walk to a swivel chair, roll it back to `spot`, sit on it. */
export function startFetch(behavior, chair, spot, toward, stopKey) {
    if (isFixed(chair)) return;   // a fixed chair is never fetched
    const foot = bodyFeet(chair);
    const me = behavior.sprite ? bodyFeet(behavior.sprite) : { x: 0, y: 0 };
    behavior._fetch = { chair, spot: { x: spot.x, y: spot.y }, toward, stopKey, phase: 'to_chair',
                        until: Date.now() + FETCH_TIMEOUT_MS, issued: false,
                        lastX: me.x, lastY: me.y, movedAt: Date.now() };
    chair.seatedBy = behavior.npcId; // reserved
    clearSeatSkip(behavior);   // a new attempt: a later failure logs its own reason
    const pm = window.pathfindingManager;
    const grab = fetchGrabCell(pm, foot);
    moveNeeds(behavior, grab.x, grab.y);
    seatLog(behavior, 'fetch_start', { chair: chair.objectId || chair.texture?.key, cx: Math.round(foot.x), cy: Math.round(foot.y) });
    window.eventDispatcher?.emit?.('npc_fetching_chair', { npcId: behavior.npcId, objectId: chair.objectId });
}

function moveNeeds(behavior, x, y) {
    // owner 'needs' so the needs system isn't suspended; its arrival is ignored while using
    behavior.goToAndStay(x, y, window.npcNeedsSystem?.world?.speedFor?.(behavior.npcId), { owner: 'needs', fromSeating: true });
    behavior._fetch.issued = true;
}

function endFetch(behavior, seatIt, reason = seatIt ? 'arrived' : 'dropped') {
    const f = behavior._fetch;
    behavior._fetch = null;
    if (!f) return false;
    seatLog(behavior, 'fetch_end', { reason, phase: f.phase });
    const chair = f.chair;
    if (chair.body) { chair.body.enable = true; placeBody(chair, chair.x, chair.y); chair.body.setVelocity(0, 0); }
    if (chair.seatedBy === behavior.npcId) delete chair.seatedBy;
    if (!seatIt) return false;
    // The chair stops a step ahead of the NPC: roll it back to the work spot, in to the desk, then sit
    return startSeatMove(behavior, chair, seatSpec(chair), { toward: f.toward, needsStop: f.stopKey, ref: f.spot });
}

/** A move from elsewhere (a script, the needs selector) drops a chair being fetched where it is. */
export function cancelFetch(behavior, reason = 'cancelled') {
    if (behavior?._fetch) endFetch(behavior, false, reason);
}

export function advanceFetch(behavior, ns, stop) {
    const f = behavior._fetch;
    const status = window.npcNeedsSystem?.world?.npcStatus?.(behavior.npcId) || {};
    // The work ended (or the NPC was called away) while fetching: leave the chair where it is
    if (!stop || stop.key !== f.stopKey || status.ko || status.hostile || Date.now() > f.until || !f.chair.active) {
        if (behavior._goToStayDest && stop && stop.key === f.stopKey) behavior.cancelMove?.();
        const why = !stop ? 'no_stop' : stop.key !== f.stopKey ? 'stop_changed' : (status.ko || status.hostile) ? 'status'
            : !f.chair.active ? 'chair_gone' : 'timeout';
        endFetch(behavior, false, why);
        return false;
    }
    const arrived = f.issued && !behavior._goToStayDest && !behavior.isMoving;
    const feet = bodyFeet(behavior.sprite);
    if (f.phase === 'to_chair') {
        if (!arrived) {
            // Not moving towards the chair: its grab cell has no path (goToAndStay did nothing). Give
            // this chair up now rather than at the 15 s timeout, and do not pick it again.
            const now = Date.now();
            if (Math.hypot(feet.x - f.lastX, feet.y - f.lastY) > 2) {
                f.lastX = feet.x; f.lastY = feet.y; f.movedAt = now;
            } else if (now - f.movedAt >= FETCH_STALL_MS) {
                (behavior._fetchBadChairs ||= new Set()).add(chairKey(f.chair));
                if (behavior._goToStayDest) behavior.cancelMove?.();
                endFetch(behavior, false, 'no_path');
            }
            return false;
        }
        f.phase = 'pushing';
        if (f.chair.body) { f.chair.body.setVelocity(0, 0); f.chair.body.enable = false; }
        moveNeeds(behavior, f.spot.x, f.spot.y);
        return false;
    }
    // pushing: the chair rolls just ahead of the NPC's feet
    const dirC = PLAYER_TO_COMPASS[behavior.direction] || 'south';
    const a = forwardRad(dirC);
    const seat = seatSpec(f.chair);
    const off = f.chair.body ? { x: f.chair.body.offset.x + f.chair.body.width / 2, y: f.chair.body.offset.y + f.chair.body.height / 2 }
                             : { x: f.chair.width / 2, y: f.chair.height };
    const ahead = 14; // on arrival the seat move rolls it back under the NPC
    f.chair.x = Math.round(feet.x + Math.cos(a) * ahead - off.x);
    f.chair.y = Math.round(feet.y + Math.sin(a) * ahead - off.y);
    if (seat?.kind === 'swivel' && !arrived) setChairFacing(f.chair, snapFacing(dirC, seat.valid), seat);
    window.updateSpriteDepth?.(f.chair, f.chair.elevation || 0);
    if (!arrived) return false;
    // The seat move tucks it to the desk's contact line before seating (section 6 item 3)
    return endFetch(behavior, true);
}

export function installSeating(scene) {
    scene.events.on('postupdate', place);
    scene.events.once('shutdown', () => { state = null; stepOff = null; ghosts = []; glides.clear(); pending = null; rideByTap = false; });
}

/**
 * A room's NPCs have just been created (core/rooms.js, before the first frame is drawn): give each
 * needs NPC its first seat check now, so it is seated at its post on the first frame rather than
 * after the next behaviour tick. Needs NPCs resolve their home object first (it is in the room
 * already); an NPC the checks cannot place yet (no chair, a pending home) is left to the tick.
 */
export function settleRoomNPCs(roomId) {
    const bm = window.npcBehaviorManager;
    const list = bm?.behaviors?.values ? [...bm.behaviors.values()] : [];
    for (const b of list) {
        if (b.roomId !== roomId || !b.sprite?.body?.enable || b._seat || b._seatMove) continue;
        try {
            window.npcNeedsSystem?.settleHome?.(b.npcId);
            updateSeatedNPC(b, null);
        } catch (e) {
            console.warn(`settleRoomNPCs ${b.npcId}:`, e);
        }
    }
}

const seating = {
    settleRoomNPCs,
    seatSpec, isSeat, isStaticSeatTexture, hasSitFrames, canPlayerSit, trySit, standUp, onJumpKey, queueSit, cancelPendingSit,
    seatApproach, seatTaken, benchOccupancy, canMountFrom, pickSeatStand, SEAT_UNREACHABLE,
    isSeated, isMounting, drivesPlayer, currentSeat, currentPose, playerFigure, canRoll, afterPlayerMovement, onMoveIntent, place, installSeating,
    chairFacing, setChairFacing, snapFacing, seatNPC, unseatNPC, endNpcBreath, updateSeatedNPC, cancelFetch
};
window.seating = seating;
export default seating;
