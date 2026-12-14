/**
 * Door styles: a code-only catalogue of door art, so scenarios name a style and never a file.
 *
 * Scenario data (top level, on a room, or on a doors[] entry):
 *   "doorStyle": "default"
 *   "doorStyle": { "style": "default", "tint": "#b8a890" }
 *
 * resolveDoorStyle(scenario, roomA, roomB, direction) picks the first of:
 *   1. a doors[] entry for the pair (if both rooms have one, the owner room's wins);
 *   2. the owner room's doorStyle;
 *   3. the scenario's doorStyle;
 *   4. "default".
 * The owner room is the south room for N/S doors (the door stands in its back wall) and
 * the east room for E/W doors (the door is in its west wall), so both sides of a doorway
 * get the same style.
 *
 * A style without an `ns` or `side` entry falls back to the default for that axis, and an
 * unknown style id falls back to the default style. No Phaser import at top level, so node
 * can test this file. Reached through window (set by the import in main.js), so doors.js,
 * door-gates.js and game.js gain no import:
 *   window.DoorStyles.resolveDoorStyle / normaliseDoorStyle / doorParts / createAnimations
 */

export const TINT_RE = /^#[0-9a-f]{6}$/i;

export const DOOR_STYLES = {
    default: {
        ns: { closed: 'door_32', sheet: 'door_sheet', openAnim: 'door_open', topAnim: 'door_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'flat', sheet: 'door_side_sheet_32', closedFrame: 0, openAnim: 'door_side_open', openFrame: 4 }
    }
};

const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** { style, tint } from a string or an object, or null when there is nothing usable. A bad tint is dropped. */
export function normaliseDoorStyle(spec) {
    if (typeof spec === 'string') return spec ? { style: spec, tint: null } : null;
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return null;
    const style = typeof spec.style === 'string' && spec.style ? spec.style : 'default';
    let tint = null;
    if (spec.tint !== undefined && spec.tint !== null) {
        if (typeof spec.tint === 'string' && TINT_RE.test(spec.tint)) tint = spec.tint.toLowerCase();
        else if (typeof console !== 'undefined') console.warn(`doorStyle tint '${spec.tint}' is not #rrggbb; ignored`);
    }
    return { style, tint };
}

/** The owner room id of a doorway: the south room (N/S) or the east room (E/W). `direction` is a's door toward b. */
export function doorOwner(roomA, roomB, direction) {
    return (direction === 'north' || direction === 'west') ? roomA : roomB;
}

function doorEntry(scenario, from, to, direction) {
    // The client bootstrap drops `doors`, so the server sends the styled entries as `doorStyles`.
    const room = scenario?.rooms?.[from];
    const list = [...(Array.isArray(room?.doors) ? room.doors : []), ...(Array.isArray(room?.doorStyles) ? room.doorStyles : [])];
    if (!list.length) return null;
    return list.find(d => d && d.connectedRoom === to && d.direction === direction && d.doorStyle !== undefined && d.doorStyle !== null) || null;
}

/** Resolve the style of the doorway between roomA and roomB; `direction` is roomA's door toward roomB. Always { style, tint }. */
export function resolveDoorStyle(scenario, roomA, roomB, direction) {
    const owner = doorOwner(roomA, roomB, direction);
    const other = owner === roomA ? roomB : roomA;
    const dirOf = (id) => (id === roomA ? direction : OPPOSITE[direction]);
    const own = doorEntry(scenario, owner, other, dirOf(owner));
    const far = doorEntry(scenario, other, owner, dirOf(other));
    const candidates = [own?.doorStyle, far?.doorStyle, scenario?.rooms?.[owner]?.doorStyle, scenario?.doorStyle];
    for (const c of candidates) {
        const n = normaliseDoorStyle(c);
        if (n) return n;
    }
    return { style: 'default', tint: null };
}

/**
 * The parts of a style for one axis ('ns' or 'side'), always complete: missing pieces come from
 * the default. `closed` is the key the shut door shows, `sheet` the spritesheet the open frames
 * come from (the same for side doors).
 */
export function doorParts(styleSpec, axis) {
    const n = normaliseDoorStyle(styleSpec) || { style: 'default', tint: null };
    const entry = DOOR_STYLES[n.style] || DOOR_STYLES.default;
    const part = entry[axis] || DOOR_STYLES.default[axis];
    const out = { ...part, style: DOOR_STYLES[n.style] ? n.style : 'default', tint: n.tint };
    if (axis === 'side') out.closed = part.sheet;
    return out;
}

/** Build every catalogue animation. The default names (door_open, door_top, door_side_open) are unchanged. */
export function createAnimations(scene) {
    const seen = new Set();
    for (const entry of Object.values(DOOR_STYLES)) {
        const ns = entry.ns;
        if (ns && !seen.has(ns.openAnim)) {
            seen.add(ns.openAnim);
            scene.anims.create({ key: ns.openAnim, frames: scene.anims.generateFrameNumbers(ns.sheet, { start: 0, end: 4 }), frameRate: 8, repeat: 0 });
            scene.anims.create({ key: ns.topAnim, frames: [{ key: ns.sheet, frame: 5 }], frameRate: 1, repeat: 0 });
        }
        const side = entry.side;
        if (side && !seen.has(side.openAnim)) {
            seen.add(side.openAnim);
            // frames 1-4: frame 0 is the shut door
            scene.anims.create({ key: side.openAnim, frames: scene.anims.generateFrameNumbers(side.sheet, { start: 1, end: side.openFrame }), frameRate: 8, repeat: 0 });
        }
    }
}

if (typeof window !== 'undefined') {
    window.DoorStyles = { DOOR_STYLES, resolveDoorStyle, normaliseDoorStyle, doorParts, doorOwner, createAnimations };
}
