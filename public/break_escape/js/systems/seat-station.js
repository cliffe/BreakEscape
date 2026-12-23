/**
 * A tap on an away worker's seat uses their workstation (BL1 seat laptop; IDEAS_BACKLOG, m06 tomasz_laptop).
 *
 * Opt-in per workstation: `seatTapUses: true` on the workstation object. The flag sits on the
 * workstation, not the chair, because desk chairs are usually Tiled furniture with no scenario
 * record. The seat is found by the existing owner and desk link: the workstation's `owner` must
 * have this workstation as its `needsHome`, and the seat is the chair at that owner's post
 * (postSeatKey): the seat nearest the post (the needs system's home cell, else the workstation's
 * approach cell) within POST_SEAT_PX and nearer this post than any other needs NPC's.
 * `behavior._ownChairId` (seating.js seatNPC) is only a hint for a walk-to chair further off: it
 * is the first chair the NPC sat on at any needs stop, and stays unset when the player first comes
 * in while the owner is already away, or after a reload until the owner sits again.
 *
 * A tap on that seat is a tap on the workstation (the same reach, walk, text and events: the caller
 * sends it down the workstation's own tap path) only while:
 *   - the owner has left it (workstation-state.js leftBy) and nobody else is using it, and
 *   - nobody sits on the seat (an NPC, or the player).
 * Otherwise the tap is today's: a tap on a seat.
 *
 * Sitting stays possible: a second tap on the same seat straight after one that went to the
 * workstation sits (any other tap in between, floor included, starts again), and E still sits, as the
 * interact key picks the nearest object and never comes through here.
 *
 * Pure: every read of the game goes through `io` (core/game.js builds the live one).
 */

export const SEAT_TAP_FLAG = 'seatTapUses';
/** px from the owner's post to its chair's foot (seating.js POST_SNAP; NEAR_CHAIR 36 plus a tucked-in chair) */
export const POST_SEAT_PX = 48;
/** px: a chair the owner has itself sat on counts this far from the post (seating.js FIXED_WALK_RANGE) */
export const WALK_SEAT_PX = 96;

/**
 * The key of the seat at an owner's post, or null. post: { x, y } (feet), seats: [{ key, foot: { x, y } }]
 * in the room, others: other needs NPCs' posts (a chair nearer one of them is theirs), sat: the key of a
 * chair the owner has sat on (seating.js _ownChairId), taken when within WALK_SEAT_PX and not another's.
 */
export function postSeatKey({ post, seats = [], others = [], sat = null } = {}) {
    if (!post || !Number.isFinite(post.x) || !Number.isFinite(post.y)) return null;
    const dist = (p) => Math.hypot(p.x - post.x, p.y - post.y);
    const mine = (s) => {
        const d = dist(s.foot);
        return !others.some(o => o && Number.isFinite(o.x) && Number.isFinite(o.y) && Math.hypot(s.foot.x - o.x, s.foot.y - o.y) < d);
    };
    const ok = seats.filter(s => s?.key && s.foot && Number.isFinite(s.foot.x) && Number.isFinite(s.foot.y));
    if (sat) {
        const s = ok.find(c => c.key === sat);
        if (s && dist(s.foot) <= WALK_SEAT_PX && mine(s)) return s.key;
    }
    let best = null;
    for (const s of ok) {
        const d = dist(s.foot);
        if (d <= POST_SEAT_PX && mine(s) && (!best || d < best.d)) best = { key: s.key, d };
    }
    return best ? best.key : null;
}

/**
 * The workstation sprite a tap on `chair` should use instead, or null for none (a tap on the seat).
 * io: isSeat(c), seatTaken(c), currentSeat(), chairKey(c), stations(c) -> [{ sprite, data }] in the
 * chair's room, needsHome(npcId), postChair(npcId, stationData, chair) (the key of the seat at the owner's
 * post, postSeatKey), leftBy(objId, npcId), userOf(objId), usable(sprite).
 */
export function seatStation(chair, io) {
    if (!chair || !io.isSeat(chair)) return null;
    if (io.seatTaken(chair) || io.currentSeat() === chair) return null;
    const key = io.chairKey(chair);
    if (!key) return null;
    for (const st of io.stations(chair) || []) {
        const data = st?.data;
        if (!data || data[SEAT_TAP_FLAG] !== true || !data.id) continue;
        const owner = typeof data.owner === 'string' && data.owner ? data.owner : null;
        if (!owner || io.needsHome(owner) !== data.id) continue;
        if (io.postChair(owner, data, chair) !== key) continue;
        if (!io.leftBy(data.id, owner) || io.userOf(data.id)) continue;
        if (!io.usable(st.sprite)) continue;
        return st.sprite;
    }
    return null;
}

/**
 * The tap's object, after the seat rule. newTap() is called at the start of every tap on the world
 * (floor, person, door or object), then target(obj) at most once for the object tapped: it returns the
 * workstation for a qualifying seat, or obj itself. When the tap just before went from this same seat to
 * the workstation it returns the seat (the player sits); any other tap in between starts again.
 */
export function createSeatTap(io) {
    let last = null;   // the seat the previous tap sent to its workstation
    let now = null;    // ...and this tap's
    return {
        newTap() { last = now; now = null; },
        // The pick for a near tap that gathered the seat and only its own workstation with it: the seat, so
        // target() counts the tap and a second one sits. Without it the workstation's tap slop took every tap.
        pick(candidates) {
            const seats = (candidates || []).filter(c => c.isChair && c.onObjectPixels);
            const others = (candidates || []).filter(c => !c.isChair);
            if (seats.length !== 1 || others.length !== 1) return null;
            const [seat, other] = [seats[0], others[0]];
            if (other.onObjectPixels && !(seat.depth > other.depth)) return null;   // the workstation itself is tapped
            return other.sprite && seatStation(seat.sprite, io) === other.sprite ? seat : null;
        },
        target(obj) {
            const station = seatStation(obj, io);
            if (!station || last === obj) return obj;
            now = obj;
            return station;
        }
    };
}
