/**
 * A tap on an away worker's seat uses their workstation (BL1 seat laptop; IDEAS_BACKLOG, m06 tomasz_laptop).
 *
 * Opt-in per workstation: `seatTapUses: true` on the workstation object. The flag sits on the
 * workstation, not the chair, because desk chairs are usually Tiled furniture with no scenario
 * record. The seat is found by the existing owner and desk link: the workstation's `owner` must
 * have this workstation as its `needsHome`, and the seat is the chair that owner first sat on at
 * its post (seating.js seatNPC, `behavior._ownChairId`).
 *
 * A tap on that seat is a tap on the workstation (the same reach, walk, text and events: the caller
 * sends it down the workstation's own tap path) only while:
 *   - the owner has left it (workstation-state.js leftBy) and nobody else is using it, and
 *   - nobody sits on the seat (an NPC, or the player).
 * Otherwise the tap is today's: a tap on a seat.
 *
 * Sitting stays possible: a second tap on the same seat straight after one that went to the
 * workstation sits (any tap on another object in between starts again), and E still sits, as the
 * interact key picks the nearest object and never comes through here.
 *
 * Pure: every read of the game goes through `io` (core/game.js builds the live one).
 */

export const SEAT_TAP_FLAG = 'seatTapUses';

/**
 * The workstation sprite a tap on `chair` should use instead, or null for none (a tap on the seat).
 * io: isSeat(c), seatTaken(c), currentSeat(), chairKey(c), stations(c) -> [{ sprite, data }] in the
 * chair's room, needsHome(npcId), ownChair(npcId) (a chair key), leftBy(objId, npcId), userOf(objId),
 * usable(sprite).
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
        if (io.ownChair(owner) !== key) continue;
        if (!io.leftBy(data.id, owner) || io.userOf(data.id)) continue;
        if (!io.usable(st.sprite)) continue;
        return st.sprite;
    }
    return null;
}

/**
 * The tap's object, after the seat rule: target(obj) is called once per tap on an object, and
 * returns the workstation for a qualifying seat, or obj itself. A second tap on the same seat
 * straight after one that went to the workstation returns the seat (the player sits).
 */
export function createSeatTap(io) {
    let last = null;
    return {
        target(obj) {
            const station = seatStation(obj, io);
            if (!station || last === obj) {
                last = null;
                return obj;
            }
            last = obj;
            return station;
        },
        forget() { last = null; }
    };
}
