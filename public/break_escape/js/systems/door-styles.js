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
 *
 * Sloped doors (sd2): the wall cut copies the painter (west) room's column. Below the leaf's bottom slope (x 0-19) it
 * shows the south wall (the wedge, over figures); above the leaf's top slope nothing is cut, so the north frame stays
 * behind the figure. The cap stripe (cutKeepCols, x 20-31) is a separate wall-top strip over the whole shared wall
 * (slopedWallTopSpan), with the gap of every sloped doorway cleared, so a figure crossing shows its body in the gap.
 */

export const TINT_RE = /^#[0-9a-f]{6}$/i;

// The lodge's flat side door: a dark oak recolour of the stock sheet (tools/eh_art/make_lodge_side_door.py), same 32x32
// frames and alpha. Every lodge style without a sloped side uses it.
const LODGE_FLAT_SIDE = { kind: 'flat', sheet: 'door_side_sheet_oak', closedFrame: 0, openAnim: 'door_side_oak_open', openFrame: 4 };

// `ns.underPlayer`: for a doorway whose sheets are opaque (no door to walk under): drawn below figures (doors.js).
export const DOOR_STYLES = {
    default: {
        ns: { closed: 'door_32', sheet: 'door_sheet', openAnim: 'door_open', topAnim: 'door_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'flat', sheet: 'door_side_sheet_32', closedFrame: 0, openAnim: 'door_side_open', openFrame: 4 }
    },
    // The sloped lodge door (R4 plan section 6): a 32x64 leaf (frames 0 shut, 1-3 swing, 4 open) and a
    // separate square block. Only valid on a shared column; see slopedEligible for the flat fallback.
    sd2: {
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf', leaf: 'door_sd2_leaf', square: 'door_sd2_square', closedFrame: 0, openAnim: 'door_sd2_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    // Eldritch Hacker lodge doors (rollout plan V2, slice E1). Oak N/S sheet (door_eh_lodge_ns.png, the layout of
    // door_sheet_32.png: frame 0 shut, 1-3 swing, 5 the open leaf, 4 the header). E/W doors are the flat oak sheet.
    eh_lodge: {
        ns: { closed: 'door_eh_lodge_ns', sheet: 'door_eh_lodge_ns', openAnim: 'door_eh_lodge_open', topAnim: 'door_eh_lodge_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: LODGE_FLAT_SIDE
    },
    // Side only (N/S stays default): an unstyled or failed sloped side door in a mission that uses lodge styles.
    eh_lodge_side: {
        side: LODGE_FLAT_SIDE
    },
    // Light paintable base (owner pick (b), doors): the same door on pale wood, so a tint reads as paint or weathering and
    // not as mud. Iron straps and outlines keep their oak colours, so they stay dark under any tint (tools/eh_art/
    // make_lodge_door_light.py). E/W doors are the flat oak sheet. Use it as { style: 'eh_lodge_light', tint }.
    eh_lodge_light: {
        ns: { closed: 'door_eh_lodge_light_ns', sheet: 'door_eh_lodge_light_ns', openAnim: 'door_eh_lodge_light_open', topAnim: 'door_eh_lodge_light_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: LODGE_FLAT_SIDE
    },
    // The same oak N/S door with the sloped side. doors.js reads DOOR_STYLES.sd2.side for the wall cut profile
    // (single-source sloped sheet), so this `side` must stay equal to sd2's; a test asserts it. It is written out as a
    // literal one-line object, not a reference, because scripts/validate_scenario.rb reads this file by text.
    eh_lodge_sd2: {
        ns: { closed: 'door_eh_lodge_ns', sheet: 'door_eh_lodge_ns', openAnim: 'door_eh_lodge_open', topAnim: 'door_eh_lodge_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf', leaf: 'door_sd2_leaf', square: 'door_sd2_square', closedFrame: 0, openAnim: 'door_sd2_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    // The light paintable N/S door (eh_lodge_light) with a light sloped side (door_sd2_leaf_light / door_sd2_square_light,
    // made by tools/eh_art/make_lodge_door_light.py). The light sheets keep sd2's alpha masks, so the wall cut still comes
    // from sd2's leaf and square (a test asserts the masks match); only the textures differ. Use it as
    // { style: 'eh_lodge_light_sd2', tint }. A literal one-line side, as for eh_lodge_sd2 (the Ruby validator reads text).
    eh_lodge_light_sd2: {
        ns: { closed: 'door_eh_lodge_light_ns', sheet: 'door_eh_lodge_light_ns', openAnim: 'door_eh_lodge_light_open', topAnim: 'door_eh_lodge_light_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_light', leaf: 'door_sd2_leaf_light', square: 'door_sd2_square_light', closedFrame: 0, openAnim: 'door_sd2_light_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    // Stone arch lodge doors (owner's Q3 pick, tools/eh_art/make_lodge_stone_door.py): a neutral grey stone arch with an oak,
    // iron or plank leaf, tinted per room through the doorStyle tint. E/W doors are the flat oak sheet.
    eh_lodge_stone: {
        ns: { closed: 'door_eh_lodge_stone_ns', sheet: 'door_eh_lodge_stone_ns', openAnim: 'door_eh_lodge_stone_open', topAnim: 'door_eh_lodge_stone_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: LODGE_FLAT_SIDE
    },
    // The stone arch with the barred iron gate leaf (the culvert).
    eh_lodge_iron: {
        ns: { closed: 'door_eh_lodge_iron_ns', sheet: 'door_eh_lodge_iron_ns', openAnim: 'door_eh_lodge_iron_open', topAnim: 'door_eh_lodge_iron_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: LODGE_FLAT_SIDE
    },
    // The stone arch with the ship's-hatch plank leaf (two leaves, each swinging to its own jamb).
    eh_lodge_plank: {
        ns: { closed: 'door_eh_lodge_plank_ns', sheet: 'door_eh_lodge_plank_ns', openAnim: 'door_eh_lodge_plank_open', topAnim: 'door_eh_lodge_plank_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: LODGE_FLAT_SIDE
    },
    // Stone N/S arch with the sloped side on a stone leaf and stone square (sd2's alpha masks, a test asserts it). Literal
    // one-line side, as for eh_lodge_sd2 (the Ruby validator reads text).
    eh_lodge_stone_sd2: {
        ns: { closed: 'door_eh_lodge_stone_ns', sheet: 'door_eh_lodge_stone_ns', openAnim: 'door_eh_lodge_stone_open', topAnim: 'door_eh_lodge_stone_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_stone', leaf: 'door_sd2_leaf_stone', square: 'door_sd2_square_stone', closedFrame: 0, openAnim: 'door_sd2_stone_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    // Iron gate N/S arch with the sloped side on an iron leaf and the stone square.
    eh_lodge_iron_sd2: {
        ns: { closed: 'door_eh_lodge_iron_ns', sheet: 'door_eh_lodge_iron_ns', openAnim: 'door_eh_lodge_iron_open', topAnim: 'door_eh_lodge_iron_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_iron', leaf: 'door_sd2_leaf_iron', square: 'door_sd2_square_stone', closedFrame: 0, openAnim: 'door_sd2_iron_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    // Plank hatch N/S arch with the sloped side on the stone-mapped oak leaf, as the stone twin (no plank leaf was made),
    // and the stone square, so it shares door_sd2_stone_open with eh_lodge_stone_sd2.
    eh_lodge_plank_sd2: {
        ns: { closed: 'door_eh_lodge_plank_ns', sheet: 'door_eh_lodge_plank_ns', openAnim: 'door_eh_lodge_plank_open', topAnim: 'door_eh_lodge_plank_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_stone', leaf: 'door_sd2_leaf_stone', square: 'door_sd2_square_stone', closedFrame: 0, openAnim: 'door_sd2_stone_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    // sd2 in grey metal for industrial rooms, without the doorstep (scripts/make_grey_sd2_door.py). Side only.
    sd2_grey: {
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_grey', leaf: 'door_sd2_leaf_grey', square: 'door_sd2_square_grey', closedFrame: 0, openAnim: 'door_sd2_grey_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    // Licence to Hack matched finishes (scripts/make_door_finishes.py): the N/S door, the sloped side and the flat side
    // in one material. `flatFallback` names the side-only style a sloped side draws with when it has to draw flat
    // (flatFallbackStyle), so a 10-wide room's side door keeps the finish. The sloped sheets keep sd2's alpha masks.
    // `lazy`: the sheets load only with art set lth_door_finishes (art-sets.js), when a scenario names an lth_* style.
    // Plain office: light grey paint, a step darker than the stock pale door.
    lth_office: {
        lazy: true,
        flatFallback: 'lth_office_flat',
        ns: { closed: 'door_lth_office_ns', sheet: 'door_lth_office_ns', openAnim: 'door_lth_office_open', topAnim: 'door_lth_office_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_office', leaf: 'door_sd2_leaf_office', square: 'door_sd2_square_office', closedFrame: 0, openAnim: 'door_sd2_office_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    lth_office_flat: {
        lazy: true,
        side: { kind: 'flat', sheet: 'door_lth_office_side', closedFrame: 0, openAnim: 'door_lth_office_side_open', openFrame: 4 }
    },
    // Industrial and plant: grey painted steel with a slight cool tint.
    lth_steel: {
        lazy: true,
        flatFallback: 'lth_steel_flat',
        ns: { closed: 'door_lth_steel_ns', sheet: 'door_lth_steel_ns', openAnim: 'door_lth_steel_open', topAnim: 'door_lth_steel_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_steel', leaf: 'door_sd2_leaf_steel', square: 'door_sd2_square_steel', closedFrame: 0, openAnim: 'door_sd2_steel_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    lth_steel_flat: {
        lazy: true,
        side: { kind: 'flat', sheet: 'door_lth_steel_side', closedFrame: 0, openAnim: 'door_lth_steel_side_open', openFrame: 4 }
    },
    // Executive: walnut inside a dark frame ring (as the old sd2 oak).
    lth_wood: {
        lazy: true,
        flatFallback: 'lth_wood_flat',
        ns: { closed: 'door_lth_wood_ns', sheet: 'door_lth_wood_ns', openAnim: 'door_lth_wood_open', topAnim: 'door_lth_wood_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_wood', leaf: 'door_sd2_leaf_wood', square: 'door_sd2_square_wood', closedFrame: 0, openAnim: 'door_sd2_wood_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    lth_wood_flat: {
        lazy: true,
        side: { kind: 'flat', sheet: 'door_lth_wood_side', closedFrame: 0, openAnim: 'door_lth_wood_side_open', openFrame: 4 }
    },
    // Secure (vaults, labs, server halls): safe-green plate with darker green bands and frame (a different hue from steel).
    lth_secure: {
        lazy: true,
        flatFallback: 'lth_secure_flat',
        ns: { closed: 'door_lth_secure_ns', sheet: 'door_lth_secure_ns', openAnim: 'door_lth_secure_open', topAnim: 'door_lth_secure_top', staticOpenFrame: 5, staticTopFrame: 4 },
        side: { kind: 'sloped', slope: 1.0, sheet: 'door_sd2_leaf_secure', leaf: 'door_sd2_leaf_secure', square: 'door_sd2_square_secure', closedFrame: 0, openAnim: 'door_sd2_secure_open', openFrame: 4, cutClearCols: [], cutKeepCols: [[20, 31]] }
    },
    lth_secure_flat: {
        lazy: true,
        side: { kind: 'flat', sheet: 'door_lth_secure_side', closedFrame: 0, openAnim: 'door_lth_secure_side_open', openFrame: 4 }
    },
    // `through` (N/S only): an image drawn under the open doorway, below figures (doors.js ensureNsDoorBacking).
    // The ship's steel doors (eh03). `lazy`: the sheets load only with art set eh03_ship_doors (art-sets.js).
    eh_ship: {
        lazy: true,
        ns: { closed: 'door_eh_ship_ns', sheet: 'door_eh_ship_ns', openAnim: 'door_eh_ship_open', topAnim: 'door_eh_ship_top', staticOpenFrame: 5, staticTopFrame: 4, through: 'door_eh_ship_ns_through' },
        side: { kind: 'flat', sheet: 'door_eh_ship_side', closedFrame: 0, openAnim: 'door_eh_ship_side_open', openFrame: 4 }
    },
    // Doorways with no door (eh04): the wall is cut under one, so the sheets are opaque crops of the owner room's own
    // painting. `lazy`: they load only with art set eh04_rlyeh_doors (art-sets.js).
    // `underPlayer` (N/S only): the opaque frames draw below figures in the doorway, not over them (doors.js).
    // `leafless`: drawn as an opening, so between outdoor areas it may open by itself (isLeaflessDoorway).
    eh_gap: {
        lazy: true,
        ns: { closed: 'door_eh_gap_ns', sheet: 'door_eh_gap_ns', openAnim: 'door_eh_gap_open', topAnim: 'door_eh_gap_top', staticOpenFrame: 5, staticTopFrame: 4, underPlayer: true, leafless: true },
        side: { kind: 'flat', sheet: 'door_eh_gap_side', closedFrame: 0, openAnim: 'door_eh_gap_side_open', openFrame: 4, leafless: true }
    },
    eh_gap_basin: {
        lazy: true,
        ns: { closed: 'door_eh_gap_basin_ns', sheet: 'door_eh_gap_basin_ns', openAnim: 'door_eh_gap_basin_open', topAnim: 'door_eh_gap_basin_top', staticOpenFrame: 5, staticTopFrame: 4, underPlayer: true, leafless: true }
    },
    eh_gap_deck: {
        lazy: true,
        side: { kind: 'flat', sheet: 'door_eh_gap_deck_side', closedFrame: 0, openAnim: 'door_eh_gap_deck_side_open', openFrame: 4, leafless: true }
    },
    eh_gap_j: {
        lazy: true,
        ns: { closed: 'door_eh_gap_j_ns', sheet: 'door_eh_gap_j_ns', openAnim: 'door_eh_gap_j_open', topAnim: 'door_eh_gap_j_top', staticOpenFrame: 5, staticTopFrame: 4, underPlayer: true, leafless: true }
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

const isLodgeStyle = (spec) => !!normaliseDoorStyle(spec)?.style.startsWith('eh_lodge');

/** Does any doorStyle in the scenario name a lodge style? */
function usesLodgeStyles(scenario) {
    if (isLodgeStyle(scenario?.doorStyle)) return true;
    return Object.values(scenario?.rooms || {}).some(r => isLodgeStyle(r?.doorStyle)
        || [...(Array.isArray(r?.doors) ? r.doors : []), ...(Array.isArray(r?.doorStyles) ? r.doorStyles : [])].some(d => isLodgeStyle(d?.doorStyle)));
}

/**
 * The style id for a side door nobody styled, or a sloped one (`styleId`) that has to draw flat: the lodge's oak side
 * in a lodge mission, else the default.
 */
export function flatFallbackStyle(scenario, styleId) {
    // A finish with its own flat side (the lth_* styles) keeps it
    const own = Object.prototype.hasOwnProperty.call(DOOR_STYLES, styleId || '') ? DOOR_STYLES[styleId].flatFallback : null;
    if (own && DOOR_STYLES[own]) return own;
    return (isLodgeStyle(styleId) || usesLodgeStyles(scenario)) ? 'eh_lodge_side' : 'default';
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
    // Nothing named: an E/W door in a lodge mission takes the oak side, so no white door stands in the lodge
    const sideways = direction === 'east' || direction === 'west';
    return { style: sideways ? flatFallbackStyle(scenario) : 'default', tint: null };
}

/**
 * The parts of a style for one axis ('ns' or 'side'), always complete: missing pieces come from
 * the default. `closed` is the key the shut door shows, `sheet` the spritesheet the open frames
 * come from (the same for side doors).
 */
/** True when the style is drawn on this axis ('ns' or 'side') as an opening with no door. */
export function isLeaflessDoorway(styleSpec, axis) {
    return DOOR_STYLES[normaliseDoorStyle(styleSpec)?.style]?.[axis]?.leafless === true;
}

export function doorParts(styleSpec, axis) {
    const n = normaliseDoorStyle(styleSpec) || { style: 'default', tint: null };
    const entry = DOOR_STYLES[n.style] || DOOR_STYLES.default;
    const part = entry[axis] || DOOR_STYLES.default[axis];
    const out = { ...part, style: DOOR_STYLES[n.style] ? n.style : 'default', tint: n.tint };
    if (axis === 'side') out.closed = part.sheet;
    return out;
}

/**
 * Build every catalogue animation whose sheet has loaded. The default names (door_open, door_top, door_side_open) are
 * unchanged. Safe to call again after a lazy style loads late: an animation that exists already is not made twice.
 */
export function createAnimations(scene) {
    const seen = new Set();
    const made = (key) => scene.anims.exists?.(key) === true;
    // A sheet that failed to load makes no animation (its style draws the default door, see doors.js); a scene
    // without a texture manager (node fakes) builds everything.
    const loaded = (key) => typeof scene.textures?.exists !== 'function' || scene.textures.exists(key);
    for (const entry of Object.values(DOOR_STYLES)) {
        const ns = entry.ns;
        if (ns && !seen.has(ns.openAnim) && !made(ns.openAnim) && loaded(ns.sheet)) {
            seen.add(ns.openAnim);
            scene.anims.create({ key: ns.openAnim, frames: scene.anims.generateFrameNumbers(ns.sheet, { start: 0, end: 4 }), frameRate: 8, repeat: 0 });
            scene.anims.create({ key: ns.topAnim, frames: [{ key: ns.sheet, frame: 5 }], frameRate: 1, repeat: 0 });
        }
        const side = entry.side;
        if (side && !seen.has(side.openAnim) && !made(side.openAnim) && loaded(side.sheet)) {
            seen.add(side.openAnim);
            // frames 1-4: frame 0 is the shut door
            scene.anims.create({ key: side.openAnim, frames: scene.anims.generateFrameNumbers(side.sheet, { start: 1, end: side.openFrame }), frameRate: 8, repeat: 0 });
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Sloped door (sd2): pure helpers. Phaser-free, so node tests exercise them directly.
// ---------------------------------------------------------------------------------------------

/** The lowest opaque row of each column of one w x h frame (alpha is a flat w*h array, 0-255), or -1 for an empty column. */
export function cutProfileFromAlpha(alpha, w, h) {
    const out = new Array(w).fill(-1);
    for (let x = 0; x < w; x++) {
        for (let y = h - 1; y >= 0; y--) {
            if (alpha[y * w + x] > 0) { out[x] = y; break; }
        }
    }
    return out;
}

/** Column-wise maximum of several profiles: the lowest opaque row over every frame. */
export function unionProfiles(profiles) {
    const w = Math.max(0, ...profiles.map(p => p.length));
    const out = new Array(w).fill(-1);
    for (const p of profiles) for (let x = 0; x < p.length; x++) if (p[x] > out[x]) out[x] = p[x];
    return out;
}

/**
 * The rects (x, y, w, h) to clear from the 32 x h wall-cut canvas once the wall tiles are drawn on it. A column the
 * door art covers (profile >= 0) is cleared down to its lowest opaque row, so the wall below it redraws in front of
 * figures in the gap. A column the art does not cover (profile -1: the seam lines beside the door) is cleared whole,
 * so the cut and its wood patch stay inside the door's own columns and the room layer shows through there.
 */
export function wallCutClearRects(profile, h, clearCols, artTop = 0, keepCols, squareClear) {
    // clearCols (opt-in, art space, inclusive [first, last] pairs): columns cleared whole whatever the profile says,
    // for a style whose door art covers a column that must still show the room layer beside and below it.
    // artTop: the canvas row of the art frame's top, so a canvas taller than the frame keeps the profile rows aligned.
    // keepCols (art space, same pairs, wins over clearCols): columns cleared by nothing, the whole canvas height stays.
    // The sd2 cap stripe (X20-31) is kept so a figure passes under and behind it. A kept column gets a zero-height
    // rect, so the result still has one entry per column. squareClear { x0, x1, y0, y1 } (art space, inclusive) is the
    // opaque block drawn as its own image at the cut's depth: it is cleared from the kept columns so it never
    // depends on draw order. With artTop, keepCols and squareClear omitted the result is exactly the profile rule above.
    const inPairs = (pairs, x) => Array.isArray(pairs) && pairs.some(c => x >= c[0] && x <= c[1]);
    return profile.map((low, x) => {
        if (inPairs(keepCols, x)) {
            if (squareClear && x >= squareClear.x0 && x <= squareClear.x1) {
                return [x, artTop + squareClear.y0, 1, squareClear.y1 - squareClear.y0 + 1];
            }
            return [x, 0, 1, 0];
        }
        return [x, 0, 1, (low >= 0 && !inPairs(clearCols, x)) ? Math.min(h, artTop + low + 1) : h];
    });
}

/** A profile for a flipX sprite: the columns run the other way. */
export function mirrorProfile(profile) {
    return profile.slice().reverse();
}

/**
 * Depths of the three parts of a sloped doorway, relative to its centre doorY. The leaf sits above both
 * sheet layers and below any figure in the gap; the square and the wall cut sit above any figure in the
 * gap and below any figure south of the south bar. A figure's depth is its body bottom + k, and every
 * figure with -2.5 < k < 15.5 sorts correctly (SLOPED_K_RANGE).
 */
export const SLOPED_K_RANGE = { min: -2.5, max: 15.5 };
export function slopedDoorDepths(doorY) {
    // The square (and the threshold that replaces it once open) lies on the floor of the gap: under figures, at the leaf's depth.
    // The lintel (wall top over the square block) sits just above the leaf, square and threshold and under figures in the gap.
    return { leaf: doorY - 15.55, square: doorY - 15.55, lintel: doorY - 15.54, cut: doorY + 27.5 };
}

/** Rows of a room's back wall (utils/constants.js VISUAL_TOP_TILES): the band a behind-the-wall fade dims. */
export const BACK_WALL_PX = 64;

/**
 * The wall-top strip of a sloped doorway: the cap columns of the shared wall column, drawn over figures along the
 * whole wall the two rooms share. colX is the column's centre x; pair holds the two rooms and others every other
 * room, each { x, y, w, h } in world px. The strip covers the rows both rooms cover, except
 *   - the back-wall band at the top when a third room covers the row just above it (a player can stand behind that
 *     wall, which then fades: the band stays in the room layers and fades with them), and
 *   - everything from the top of a room stacked below on the same column (its back wall draws over this wall).
 * Depth: above every figure whose feet are in the two rooms (bottom + 8), below figures of a room stacked below.
 * Returns { top, bottom, depth }, or null when nothing is left.
 */
export function slopedWallTopSpan(colX, pair, others = [], slopedYs = []) {
    const covers = (r, y) => colX >= r.x && colX < r.x + r.w && y >= r.y && y < r.y + r.h;
    const spanTop = Math.max(pair[0].y, pair[1].y);
    const spanBottom = Math.min(pair[0].y + pair[0].h, pair[1].y + pair[1].h);
    let top = spanTop, bottom = spanBottom, below = null;
    if (others.some(n => covers(n, spanTop - 1))) top = spanTop + BACK_WALL_PX;
    for (const r of others) {
        if (colX >= r.x && colX < r.x + r.w && r.y > spanTop && r.y < bottom) { bottom = r.y; below = r; }
    }
    let depth = below ? Math.min(spanBottom + 8, below.y + BACK_WALL_PX) : spanBottom + 8;
    // A slanted doorway's rows, and the heads above it, are never trimmed by a third room: the strip covers them
    for (const y of slopedYs) {
        const [r0, r1] = slopedDoorwayRows(y);
        const a = Math.max(r0, spanTop), b = Math.min(r1, spanBottom);
        if (b <= a) continue;
        // Up over a crossing figure's head (SD2_CUT_ROWS_ABOVE), through a back-wall band if need be (doors.js
        // updateWallTopBand gives the band back while it fades), and never above the pair's own wall
        top = Math.min(top, Math.max(spanTop, y - SD2_CUT_ROWS_ABOVE));
        bottom = Math.max(bottom, b);
        depth = Math.max(depth, b + SD2_DOORWAY_ROWS.figure);
    }
    if (bottom <= top) return null;
    return { top, bottom, depth };
}

/**
 * The rows of a slanted doorway (its leaf frame: 48 above the centre, 16 below) that the wall-top strip always
 * covers, and how far below them a crossing figure's depth can reach (feet at the frame's foot, k up to 15.5).
 */
export const SD2_DOORWAY_ROWS = { above: 48, below: 16, figure: 16 };
export function slopedDoorwayRows(doorY) {
    return [doorY - SD2_DOORWAY_ROWS.above, doorY + SD2_DOORWAY_ROWS.below];
}

/**
 * Rects (x, y, w, h) to clear from a 32 x h wall-top strip canvas whose top is world row `top`, once the column is
 * drawn on it: every column outside keepCols (the strip is the cap only), the square block of every sloped doorway
 * on the column (the gap, where a crossing figure shows), and, for a flat door on the column, all 32 columns from
 * SD2_CUT_ROWS_ABOVE above its centre to its bottom edge, so a flat door and the figures crossing it look as before.
 */
export function wallTopStripClearRects(top, h, keepCols, slopedYs = [], flatYs = [], block = SD2_SQUARE_BLOCK, keepDoorYs = []) {
    const inPairs = (pairs, x) => Array.isArray(pairs) && pairs.some(c => x >= c[0] && x <= c[1]);
    const out = [];
    for (let x = 0; x < 32; x++) if (!inPairs(keepCols, x)) out.push([x, 0, 1, h]);
    const clip = (x, y0, w, y1) => {
        const a = Math.max(0, y0 - top), b = Math.min(h, y1 - top);
        if (b > a) out.push([x, a, w, b - a]);
    };
    // The leaf frame's top is the doorway centre - 48 (origin 0.75 of 64 rows)
    for (const y of slopedYs) clip(block.x0, y - 48 + block.y0, block.x1 - block.x0 + 1, y - 48 + block.y1 + 1);
    // A flat door's rows, less the rows of every slanted doorway on the column (keepDoorYs): the cap stays over those
    // Over a slanted doorway above the flat one, that includes the heads of those crossing it.
    for (const y of flatYs) {
        const bands = keepDoorYs.map(s => [s - (s < y ? SD2_CUT_ROWS_ABOVE : SD2_DOORWAY_ROWS.above), s + SD2_DOORWAY_ROWS.below])
            .sort((m, n) => m[0] - n[0]);
        let from = y - SD2_CUT_ROWS_ABOVE;
        const to = y + 16;
        for (const [b0, b1] of bands) {
            if (b1 <= from || b0 >= to) continue;
            clip(0, from, 32, Math.min(b0, to));
            from = Math.max(from, b1);
        }
        clip(0, from, 32, to);
    }
    return out;
}

/**
 * The wall cut canvas. It spans SD2_CUT_ROWS_ABOVE rows above the doorway centre and 48 below, so a tall figure's
 * head under the cap stripe (x 20-31) stays inside it. Everything derives from the one constant: the art frame
 * (leaf 32x64, 48 above its centre) starts at canvas row SD2_CUT_ART_TOP, and the image origin y puts the doorway
 * centre on canvas row SD2_CUT_ROWS_ABOVE. 144 covers a 128 px atlas cell at feet doorY - 2 (top about doorY - 124).
 */
export const SD2_CUT_ROWS_ABOVE = 144;
export const SD2_CUT_ART_TOP = SD2_CUT_ROWS_ABOVE - 48;
export const SD2_CUT_ROWS = SD2_CUT_ROWS_ABOVE + 48;
export const SD2_CUT_ORIGIN_Y = SD2_CUT_ROWS_ABOVE / SD2_CUT_ROWS;
/** The opaque block of the square sprite (art space, inclusive): x 22-29, rows 12-43 of its 32x64 frame. */
export const SD2_SQUARE_BLOCK = { x0: 22, x1: 29, y0: 12, y1: 43 };

/**
 * The open sloped doorway's black (every scenario but "sideWallDoorway": "cut"): the inside of the leaf frame, by
 * its outline. Columns x0..x1 (art space, inclusive) run from the near jamb's outline (column 0) to the wall top's
 * first column (20), and `edge` rows of each slant line's outline are left showing.
 */
export const SD2_VOID = { x0: 1, x1: 19, edge: 2 };

/** [x, y, 1, h] per column: the opaque run of the open leaf frame (flat w*h alpha) less `edge` rows at each end. */
export function openLeafVoidRects(alpha, w, h, v = SD2_VOID) {
    const out = [];
    for (let x = v.x0; x <= v.x1 && x < w; x++) {
        let top = -1, bottom = -1;
        for (let y = 0; y < h; y++) {
            if (!alpha[y * w + x]) continue;
            if (top < 0) top = y;
            bottom = y;
        }
        const from = top + v.edge, to = bottom - v.edge;
        if (top >= 0 && to >= from) out.push([x, from, 1, to - from + 1]);
    }
    return out;
}

/**
 * Does this scenario opt in to "through": the shared wall's object rules (items never land on the column) and the
 * crossing fade.
 */
export function sideDoorwayThrough(scenario) {
    return scenario?.sideWallDoorway === 'through';
}

/**
 * Does this scenario keep the old cut-out look ("cut")? Every other scenario draws its sloped doorways as one thin
 * wall: the wall top runs unbroken, solid, past a shut or open doorway and over anyone in it, from the moment either
 * room is loaded, black between the slants while the door is open, and a door restored open stands open. "cut" clears a square gap in the wall top
 * at each doorway, with the door frame's top and a lintel under figures, and the open doorway shows its threshold.
 */
export function sideDoorwayCutOut(scenario) {
    return scenario?.sideWallDoorway === 'cut';
}

/**
 * "through" only: the crossing fade. While a figure stands in an open sloped doorway, the parts drawn over
 * figures there (the wall-top strip and the wall cut) ease to CROSSING_FADE_ALPHA, so the figure stays readable under
 * a see-through cap for the whole crossing, either way. Timing as behind-wall-fade.js: out in 150 ms, back in 200 ms.
 */
export const CROSSING_FADE_ALPHA = 0.35;
export const CROSSING_FADE_OUT_MS = 150;
export const CROSSING_FADE_IN_MS = 200;
/** The crossing around a doorway centre (x, y): the column plus 10 px either side, rows doorY-48 .. doorY+24. */
export const CROSSING_REACH = { side: 10, above: 48, below: 24 };

/** Is any body { left, right, feetY } in the crossing of doorway d { x, y }? */
export function crossingOccupied(d, bodies, reach = CROSSING_REACH) {
    const lo = d.x - 16 - reach.side, hi = d.x + 16 + reach.side;
    return (bodies || []).some(b => b && b.right > lo && b.left < hi && b.feetY >= d.y - reach.above && b.feetY <= d.y + reach.below);
}

/** One step of the crossing fade from k toward target over dt ms (straight to target with reduced motion). */
export function stepCrossingFade(k, target, dt, reduced = false) {
    if (reduced) return target;
    const span = 1 - CROSSING_FADE_ALPHA;
    if (k > target) return Math.max(target, k - span * dt / CROSSING_FADE_OUT_MS);
    if (k < target) return Math.min(target, k + span * dt / CROSSING_FADE_IN_MS);
    return k;
}

/**
 * Whether a sloped doorway's wall-top strip shows. An unbroken strip (every scenario but "cut") shows as soon as
 * either room is loaded: the shut leaf is already on screen then, and the cap has to run over it. Both rooms' copies
 * of the shared column carry the same cap. With "cut" it shows with the wall cut (both rooms loaded and paired).
 */
export function wallTopStripShown(unbroken, ownerLoaded, painterLoaded, cutShown) {
    return unbroken ? !!(ownerLoaded || painterLoaded) : !!cutShown;
}

/**
 * The door frame's top, drawn across the cap columns over the wall-top strip at each sloped doorway: one row per
 * entry, top down, each a tone of the style's own square sheet (a outline, b shade, c face, h light edge;
 * frameTopTones). The band's last SD2_FRAME_TOP_INTO rows are the block's top rows, so it meets the leaf's top frame
 * line. SD2_FRAME_BOTTOM_ROWS is the bar at the doorway's near end, the block's last rows: it falls in the strip's
 * cleared gap, so only the lintel canvas (behind figures) shows it.
 */
export const SD2_FRAME_TOP_ROWS = ['a', 'h', 'c', 'c', 'b', 'a'];
export const SD2_FRAME_TOP_INTO = 2;
export const SD2_FRAME_BOTTOM_ROWS = ['a', 'h', 'c', 'a'];

/**
 * Rects [x, y, w, h, tone] of the frame-top band and the near-end bar for every sloped doorway centre in slopedYs,
 * on a 32 x h canvas whose top is world row `top`: across the kept cap columns, end columns outline (tone 'a'). Rows
 * outside the canvas are dropped. No kept columns: no band.
 */
export function frameTopRects(top, h, slopedYs = [], keepCols = [], block = SD2_SQUARE_BLOCK) {
    if (!Array.isArray(keepCols) || !keepCols.length) return [];
    const x0 = Math.min(...keepCols.map(c => c[0])), x1 = Math.max(...keepCols.map(c => c[1]));
    const out = [];
    const band = (first, rows) => rows.forEach((tone, i) => {
        const row = first + i - top;
        if (row < 0 || row >= h) return;
        out.push([x0, row, x1 - x0 + 1, 1, 'a']);
        if (tone !== 'a' && x1 - x0 >= 2) out.push([x0 + 1, row, x1 - x0 - 1, 1, tone]);
    });
    for (const y of slopedYs) {
        band(y - 48 + block.y0 + SD2_FRAME_TOP_INTO - SD2_FRAME_TOP_ROWS.length, SD2_FRAME_TOP_ROWS);
        band(y - 48 + block.y1 + 1 - SD2_FRAME_BOTTOM_ROWS.length, SD2_FRAME_BOTTOM_ROWS);
    }
    return out;
}

/**
 * Rects [x, y, w, h, tone] of an open doorway's wood jambs, on the same canvas terms as frameTopRects: between the
 * band and the near-end bar, an outline column ('a') then a mid column ('m') inside each end of the kept columns.
 * Drawn only while the doorway is open. No kept columns: none.
 */
export function frameJambRects(top, h, slopedYs = [], keepCols = [], block = SD2_SQUARE_BLOCK) {
    if (!Array.isArray(keepCols) || !keepCols.length) return [];
    const x0 = Math.min(...keepCols.map(c => c[0])), x1 = Math.max(...keepCols.map(c => c[1]));
    const out = [];
    for (const y of slopedYs) {
        const from = y - 48 + block.y0 + SD2_FRAME_TOP_INTO, to = y - 48 + block.y1 - SD2_FRAME_BOTTOM_ROWS.length;
        for (let r = from; r <= to; r++) {
            const row = r - top;
            if (row < 0 || row >= h) continue;
            out.push([x0, row, 1, 1, 'a'], [x0 + 1, row, 1, 1, 'm'], [x1 - 1, row, 1, 1, 'm'], [x1, row, 1, 1, 'a']);
        }
    }
    return out;
}

/**
 * The band's tones from a square sheet, read through rgbaAt(x, y) -> [r, g, b, a]: the block's top-left column
 * (a outline, b shade, c face), plus h, a light edge (the face times 1.59), and m, a mid tone a quarter of the way
 * from the face to the shade.
 */
export function frameTopTones(rgbaAt, block = SD2_SQUARE_BLOCK) {
    const a = rgbaAt(block.x0, block.y0), b = rgbaAt(block.x0, block.y0 + 1), c = rgbaAt(block.x0, block.y0 + 3);
    const h = c.map((v, i) => i < 3 ? Math.min(255, Math.round(v * 1.59)) : v);
    const m = [0, 1, 2].map(i => Math.round(0.25 * b[i] + 0.75 * c[i])).concat([c[3]]);
    return { a, b, c, h, m };
}

/** A tone multiplied by a style tint (#rrggbb), as a sprite tint would show it; no tint returns the tone. */
export function tintTone(rgba, tint) {
    if (!tint) return rgba;
    const t = parseInt(tint.slice(1), 16);
    const m = [(t >> 16) & 255, (t >> 8) & 255, t & 255];
    return [0, 1, 2].map(i => Math.floor(rgba[i] * m[i] / 255)).concat([rgba[3]]);
}

/**
 * The world rect of a sloped doorway's lintel: { x, y, w, h }. Without keepCols, the square block's columns and rows.
 * With the style's kept cap columns it also covers the frame-top band (those columns, from the band's top row), so
 * the lintel carries the whole frame top where the wall-top strip does not reach (a room north of the pair).
 */
export function lintelRect(doorX, doorY, block = SD2_SQUARE_BLOCK, keepCols = null) {
    let x0 = block.x0, x1 = block.x1, y0 = block.y0;
    if (Array.isArray(keepCols) && keepCols.length) {
        x0 = Math.min(x0, ...keepCols.map(c => c[0]));
        x1 = Math.max(x1, ...keepCols.map(c => c[1]));
        y0 = block.y0 + SD2_FRAME_TOP_INTO - SD2_FRAME_TOP_ROWS.length;
    }
    return { x: doorX - 16 + x0, y: doorY - 48 + y0, w: x1 - x0 + 1, h: block.y1 - y0 + 1 };
}

/** Rule 4: the nearest another sloped door may stand on the same column (the Ruby validator has the same number). */
export const SD2_NEIGHBOUR_MIN_PX = SD2_CUT_ROWS_ABOVE - 4;

/** Is k = (depth - body bottom) inside the range the sloped depths keep in order? */
export function figureKInRange(k) {
    return k > SLOPED_K_RANGE.min && k < SLOPED_K_RANGE.max;
}

/**
 * May this door draw sloped? The six rules of the plan, first failure wins. A locked or gated doorway is no longer
 * a reason to draw flat: the animated leaf (S6b) draws it shut and opens it. Input:
 *   shared        the door stands on a column two rooms share
 *   doorYA/doorYB the y each room places the door at
 *   posYA/posYB   the two rooms' top y
 *   neighbourYs   y of every other sloped door on the same wall column
 *   ownerHasTile  the painter (west) room has a visible non-walls tile at the door cell
 *   formatOk / formatReason   the painter map's wall-cut format check
 * Returns { ok, rule, reason }.
 */
export function slopedEligible(i) {
    const no = (rule, reason) => ({ ok: false, rule, reason });
    if (!i.shared) return no(1, 'it is not on a shared wall column (use an 11, 16 or 21 wide sheet)');
    if (i.doorYA !== i.doorYB) return no(2, `the two rooms place it at different heights (${i.doorYA} and ${i.doorYB})`);
    const floorY = Math.max(i.posYA, i.posYB) + 80;
    if (i.doorYA < floorY) return no(3, `its centre ${i.doorYA} is above ${floorY}, so the leaf would sit under a sheet layer`);
    // The cut canvas reaches SD2_CUT_ROWS_ABOVE rows up and keeps the cap columns, so a neighbour's square block
    // (world rows y - 36 .. y - 5) must lie below the canvas top: D >= SD2_CUT_ROWS_ABOVE - 4
    const near = (i.neighbourYs || []).find(y => Math.abs(y - i.doorYA) < SD2_NEIGHBOUR_MIN_PX);
    if (near !== undefined) return no(4, `another sloped door on the same wall is ${Math.abs(near - i.doorYA)} px away (${SD2_NEIGHBOUR_MIN_PX} needed)`);
    // ownerHasTile / formatOk are about the painter room (the west room, whose copy of the shared column is on screen)
    if (!i.ownerHasTile) return no(5, 'the painter room has no visible tile at the door cell');
    if (!i.formatOk) return no(6, i.formatReason || 'the painter map cannot be read by the wall-cut builder');
    return { ok: true, rule: 0, reason: '' };
}

/** Does removeTilesUnderDoor take this layer's tile for a door of this style? A sloped door keeps the sheet tile. */
export function tilesToRemoveForDoor(style, layerKind) {
    if (style === 'sloped') return layerKind === 'walls';
    return true;
}

/** The engine's layer class from a Tiled layer name (rooms.js order of tests). */
export function layerKindOf(name) {
    const n = String(name || '').toLowerCase();
    if (n.includes('floor')) return 'floor';
    if (n.includes('walls')) return 'walls';
    if (n.includes('collision')) return 'collision';
    if (n.includes('props')) return 'props';
    return 'other';
}
const KIND_ORDER = { floor: 0, collision: 1, walls: 2, props: 3, other: 4 };
const GID_MASK = 0x1FFFFFFF;

/** The tileset filter rooms.js uses (2291-2299): which tilesets become layer textures. */
export function tilesetUsable(ts) {
    const name = String(ts?.name ?? '');
    return !name.includes('Interiors_48x48') && name !== 'objects' && name !== 'tables' &&
        !name.includes('../objects/') && !name.includes('../tables/') && (ts?.columns ?? 0) > 0;
}

/** Strict check of a raw Tiled map for the wall-cut builder. { ok, reason }; the reason names the first problem. */
export function checkTiledFormat(json, mapName = 'map') {
    const bad = (why) => ({ ok: false, reason: `${mapName}: ${why}` });
    if (!json || typeof json !== 'object') return bad('no map data');
    if (json.infinite) return bad('infinite maps are not supported');
    if (!Array.isArray(json.layers) || !Array.isArray(json.tilesets)) return bad('no layers or tilesets');
    // Phaser flattens a group layer, with its offsets, into real tile layers the builder would never see
    if (json.layers.some(l => l.type === 'group')) return bad('a group layer is not supported');
    // A tile of another size is drawn by Phaser bottom-aligned, not top-aligned at its source size
    const usedSets = json.tilesets.filter(tilesetUsable);
    const oddSet = usedSets.find(t => t.tilewidth !== json.tilewidth || t.tileheight !== json.tileheight);
    if (oddSet) return bad(`tileset '${oddSet.name}' is ${oddSet.tilewidth}x${oddSet.tileheight}, the map is ${json.tilewidth}x${json.tileheight}`);
    for (const l of json.layers) {
        if (l.type !== 'tilelayer') continue;
        if (l.chunks) return bad(`layer '${l.name}' uses chunks`);
        if (l.compression || (l.encoding && l.encoding !== 'csv') || !Array.isArray(l.data)) return bad(`layer '${l.name}' data is not an uncompressed array`);
        if ((l.offsetx || 0) !== 0 || (l.offsety || 0) !== 0) return bad(`layer '${l.name}' has an offset`);
        for (let i = 0; i < l.data.length; i++) {
            if (l.data[i] > GID_MASK) return bad(`layer '${l.name}' has a flipped tile`);
        }
    }
    return { ok: true, reason: '' };
}

/** The tileset a gid belongs to (largest firstgid not above it), or null. */
export function tilesetForGid(json, gid) {
    let best = null;
    for (const ts of json.tilesets) if (ts.firstgid <= gid && (!best || ts.firstgid > best.firstgid)) best = ts;
    return best;
}

/** Source rect in the tileset image for a gid: margin and spacing as Tiled defines them. */
export function tileSourceRect(ts, gid) {
    const local = gid - ts.firstgid;
    const tw = ts.tilewidth, th = ts.tileheight, cols = ts.columns;
    const margin = ts.margin || 0, spacing = ts.spacing || 0;
    const col = local % cols, row = Math.floor(local / cols);
    return { key: ts.name, sx: margin + col * (tw + spacing), sy: margin + row * (th + spacing), sw: tw, sh: th };
}

/** The visible, non-walls tile layers in engine draw order (stable by map order within one class). */
function cutLayers(json) {
    return json.layers
        .map((l, index) => ({ l, index, kind: layerKindOf(l.name) }))
        .filter(({ l, kind }) => l.type === 'tilelayer' && !String(l.name).toLowerCase().includes('doors') && kind !== 'walls')
        .sort((a, b) => (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]) || (a.index - b.index));
}

/** Is there a tile of any non-walls, non-doors layer at (col, row)? Rule 5 of slopedEligible. */
export function hasVisibleTileAt(json, col, row) {
    for (const { l } of cutLayers(json)) {
        const gid = l.data?.[row * l.width + col] & GID_MASK;
        if (gid > 0) {
            const ts = tilesetForGid(json, gid);
            if (ts && tilesetUsable(ts)) return true;
        }
    }
    return false;
}

/**
 * Draw list for the wall cut: the tiles of column `col` that touch pixel rows y0..y0+h of the map, in
 * engine order. Each entry is { key, sx, sy, sw, sh, dx, dy } with dx, dy relative to the cut canvas.
 */
export function wallCutDrawList(json, col, y0, h) {
    const out = [];
    const th = json.tileheight, tw = json.tilewidth;
    const rowA = Math.max(0, Math.floor(y0 / th)), rowB = Math.floor((y0 + h - 1) / th);
    for (const { l } of cutLayers(json)) {
        for (let row = rowA; row <= rowB; row++) {
            if (col < 0 || col >= l.width || row >= l.height) continue;
            const gid = l.data[row * l.width + col] & GID_MASK;
            if (!(gid > 0)) continue;
            const ts = tilesetForGid(json, gid);
            if (!ts || !tilesetUsable(ts)) continue;
            out.push({ ...tileSourceRect(ts, gid), dx: 0, dy: row * th - y0, dw: tw });
        }
    }
    return out;
}

/** The wall-cut columns sd2 clears whole whatever its art covers (art space, never mirrored: sd2 is never flipped). */
export function sd2CutClearCols() {
    return DOOR_STYLES.sd2.side.cutClearCols || [];
}

/** The wall-cut columns sd2 keeps whole (the cap stripe, X20-31): nothing is cleared there. */
export function sd2CutKeepCols() {
    return DOOR_STYLES.sd2.side.cutKeepCols || [];
}

// Keys game.js loads itself (with its own file names and frame sizes), so the catalogue never queues them.
export const GAME_JS_DOOR_KEYS = new Set([
    'door_32', 'door_sheet', 'door_side_sheet_32', 'door_sd2_leaf', 'door_sd2_square', 'door_sd2_leaf_light',
    'door_sd2_square_light', 'door_eh_lodge_ns', 'door_eh_lodge_light_ns'
]);

function addStyleTextures(entry, out) {
    for (const p of [entry.ns, entry.side]) {
        if (!p) continue;
        // `closed` is a still image only on the default door (door_32), loaded by game.js; elsewhere it equals `sheet`
        for (const key of [p.sheet, p.leaf]) {
            if (key && !GAME_JS_DOOR_KEYS.has(key)) out.set(key, { kind: 'sheet', height: p.kind === 'flat' ? 32 : 64 });
        }
        if (p.square && !GAME_JS_DOOR_KEYS.has(p.square)) out.set(p.square, { kind: 'image' });
        if (p.through) out.set(p.through, { kind: 'image' });
    }
}

/**
 * The files of the catalogue: { key, kind: 'sheet' | 'image' } for every texture key a style names that game.js does not
 * load, once each. A style marked `lazy: true` is left out: an art set (systems/art-sets.js) loads it only for a
 * scenario that uses it.
 */
export function catalogueTextures() {
    const out = new Map();
    for (const entry of Object.values(DOOR_STYLES)) {
        if (!entry.lazy) addStyleTextures(entry, out);
    }
    return [...out].map(([key, t]) => ({ key, ...t }));
}

/** The files of one style, lazy or not, in catalogueTextures' shape ([] for an unknown id). Files are tiles/<key>.png. */
export function styleTextures(id) {
    const entry = Object.prototype.hasOwnProperty.call(DOOR_STYLES, id) ? DOOR_STYLES[id] : null;
    if (!entry) return [];
    const out = new Map();
    addStyleTextures(entry, out);
    return [...out].map(([key, t]) => ({ key, ...t }));
}

const queuedDoorKeys = new WeakMap();
/**
 * Queue the loads of every catalogue texture that is neither loaded nor already queued (call it from preload, after the
 * older styles' own loads). Files are tiles/<key>.png; sheets are 32x64 frames (flat side sheets 32x32), squares plain images. A second call on
 * the same scene queues nothing. A file that fails to load leaves its style on the default door (doors.js).
 */
export function queueDoorStyleLoads(scene) {
    if (!scene?.load) return [];
    const done = queuedDoorKeys.get(scene) || new Set();
    queuedDoorKeys.set(scene, done);
    const pending = new Set((scene.load.list?.entries || []).map(f => f.key));
    const queued = [];
    for (const { key, kind, height } of catalogueTextures()) {
        if (done.has(key) || pending.has(key) || scene.textures?.exists?.(key)) continue;
        done.add(key);
        if (kind === 'sheet') scene.load.spritesheet(key, `tiles/${key}.png`, { frameWidth: 32, frameHeight: height });
        else scene.load.image(key, `tiles/${key}.png`);
        queued.push(key);
    }
    return queued;
}

if (typeof window !== 'undefined') {
    window.queueDoorStyleLoads = queueDoorStyleLoads;
    window.DoorStyles = {
        sd2CutClearCols, sd2CutKeepCols, SD2_CUT_ROWS_ABOVE, SD2_CUT_ART_TOP, SD2_CUT_ROWS, SD2_CUT_ORIGIN_Y, SD2_SQUARE_BLOCK, SD2_NEIGHBOUR_MIN_PX, DOOR_STYLES, styleTextures, resolveDoorStyle, flatFallbackStyle, normaliseDoorStyle, isLeaflessDoorway, doorParts, doorOwner, createAnimations,
        cutProfileFromAlpha, unionProfiles, mirrorProfile, wallCutClearRects, slopedDoorDepths, slopedEligible, tilesToRemoveForDoor,
        slopedWallTopSpan, wallTopStripClearRects, BACK_WALL_PX,
        SD2_FRAME_TOP_ROWS, SD2_FRAME_TOP_INTO, SD2_FRAME_BOTTOM_ROWS, frameTopRects, frameJambRects, frameTopTones, tintTone, lintelRect,
        SD2_VOID, openLeafVoidRects, sideDoorwayThrough, sideDoorwayCutOut, wallTopStripShown, CROSSING_FADE_ALPHA, crossingOccupied, stepCrossingFade,
        checkTiledFormat, hasVisibleTileAt, wallCutDrawList, layerKindOf, tilesetUsable
    };
}
