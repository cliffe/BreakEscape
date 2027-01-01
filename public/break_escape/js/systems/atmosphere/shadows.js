/**
 * dropShadows (EH2 slice A2): a soft ellipse under props with a floor footprint, under NPCs and under the player.
 *
 * World sprites at the owner's depth minus 0.01 (never over LIGHT_DEPTH; order: floor-depths.js), so the light map darkens them with the
 * rest of the room; nothing is stamped into the light map. Alpha is a base value times the owner's behindWallK
 * (behind-wall-fade.js), so a shadow fades with a character behind the back wall. Textures are generated at native
 * size in a few widths (no scaling), in the player's finish (below). At most 48 sprites a room; props are made once
 * at build (and follow an owner that moves), characters are made as they show up in the shared 30 Hz update and
 * move only while on screen.
 *
 * A person's shadow keeps up with them between ticks: the tick works out visibility, lean, length and alpha and
 * stores the shadow's offset from the sprite, and a scene 'postupdate' listener (one per room instance) sets x, y and
 * depth of the visible ones whose owner moved. Arcade copies body positions to sprites on that same event and
 * subscribes on the scene's START, before any effect is built, so this listener runs after the copy (Phaser 3.60.0).
 *
 * Config (atmosphere.dropShadows): true | { alpha: 0..0.6 (0.35), props: false, npcs: false, style, skip }.
 * skip: texture key prefixes; a prop whose key starts with one gets no shadow (a curved desk or a table on legs,
 * where an oval under the sprite's box floats clear of the art). A room's object replaces the top level's list.
 *
 * People, every style: the oval is centred FEET_LIFT px above the feet row, so facing down that is the bottom of
 * the boots and sideways or from behind it falls between the near and far boot (frames taller than 80 px:
 * LARGE_FEET_LIFT; legacy 64 px sheets: LEGACY_FEET_DROP below). At the top of a room the centre comes down, by
 * PERSON_FLOOR_NUDGE px at most, so the oval's top stays on the floor's top row. In a room with lights the oval
 * leans up to PERSON_LEAN_X px sideways and PERSON_LEAN_Y up or down away from them (each axis clamped by itself;
 * never up onto the back wall), 1 px a tick, straight there when first shown or teleported. Only 'lit' also changes
 * its strength and length.
 *
 * Finish (owner points 22 and 33, 31 Dec): how every shadow is painted, whatever the style, is the player's Display
 * setting (Menu > Display > Shadows; display-settings.js publishes it as window.beShadowStyle):
 *   'gradient'   (the default) a soft alpha falloff, linear filter, so a shadow fades out as the light pools do;
 *   'checkered'  the old look: three dither steps (solid, checkerboard, sparse) and clear, nearest filter.
 * A change swaps each shadow to the other finish's texture (made once a room, then kept), with no rebuild: at once
 * for the player's room and any room on screen (the settings event, so it shows behind the paused menu), and for
 * the others when next shown. The dither is never scaled, so its dots stay square: in style 'lit' a checkered
 * shadow keeps full height, and moves off a side wall where a soft one is narrowed.
 *
 * Styles (placement; smooth-shadows trial, 27 Dec; 'dither' stays the default):
 *   'dither'  the first placement: an oval of the nearest bucket width under every prop and person.
 *   'smooth'  (A) the same placement as 'dither' (the name is from the trial, when style also chose the finish).
 *   'shaped'  (B) as smooth, but wide furniture (desks, tables, sofas, cabinets, counters, beds, racks, or any
 *             prop 48 px or wider that is not a plant, chair, lamp or bin) gets a soft band along its base,
 *             as wide as the sprite, instead of an oval. Small and round things and people keep the soft oval.
 *   'lit'     (C) as shaped, and light-aware: each shadow is weaker and shorter inside a light pool and leans a
 *             few px away from the pool's centre (lightLean), no further up or down than still covers the base and
 *             never up onto the back wall (fitLean). Stronger than the other styles (LIT_STRENGTH). A prop's shadow
 *             is kept off the side walls (keepOffSideWalls), and wide furniture drawn at an angle (baseTilt) takes
 *             an oval half-way up its sloping base, as a level band would hang below it. A
 *             prop's oval (not a plant's) is raised so its base sits well inside it, past any blank rows under the art.
 *             A room with its lights off keeps a faint, full-length shadow (DARK_ROOM_K) wherever no lamp reaches. Tall, narrow-based props (potted plants, lamp stands) are sized
 *             by their base, not their leaves. Lights are the ceiling panels, the scenario's fixed
 *             lights and lamp props that are on (lighting.js's resolved emitters whose def says lamp); screens,
 *             glows and torches are left out (they move or flicker). Something a lamp stands on, or that stands
 *             under one, counts as right under it: short, pale, no lean. Props are worked out at build and again
 *             whenever the room's lights change (lightSig: on/off, level in quarter steps once every tube has
 *             finished striking, a variant swap, a lamp on/off), never per frame; people are worked out in the
 *             30 Hz update, a few multiplications per light. On a dark floor (read once at build) shadows are a
 *             little stronger, as a soft shadow on dark stone hardly shows.
 *

 * Skipped on purpose (so a shadow never lies about what is on the floor):
 *   - wall-hung items: anything on the back wall (sprite.elevation > 0) or named like a poster, painting, clock,
 *     window, sign, mirror, board or shelf-unit; rugs, mats, carpets and floor decals (stains, puddles, splats);
 *   - small things resting on a table (they belong to the table's footprint) and anything under 12 px wide;
 *   - a seated player or NPC (the chair carries the shadow; an NPC counts as seated only once its behaviour has
 *     taken the chair or sofa place, not while a reserved chair is still being walked to) and a knocked-out NPC or
 *     player (the body is lying down);
 *   - a prop whose ellipse would reach above floor row y 64 (room-local), i.e. one flush against the back wall.
 *
 * Accepted: props are read once at build, so items added to the room afterwards (drops, spawned items) get no shadow.
 * A character shadow that is destroyed is given back to the registry (ctx.untrack) so churning NPCs never fill the cap.
 */
import { registerEffect } from './registry.js';
import { shadowDepth } from './floor-depths.js';
import { spritePaddingBottom, SPRITE_SIZE_ATLAS, TILE_SIZE } from '../../utils/constants.js';

export const SHADOW_CAP = 48;            // sprites a room may hold
export const PROP_CAP = 40;              // of those, the most props may take (8 stay free for people)
export const DEFAULT_ALPHA = 0.35;
export const ALPHA_RANGE = [0, 0.6];
export const WIDTHS = [16, 24, 32, 48, 64, 96];
export const MIN_PROP_WIDTH = 12;
export const MIN_PROP_HEIGHT = 10;
export const CHAR_WIDTH = 32;
const VIEW_MARGIN = 64;
const FLOOR_TOP = 64;                    // room-local y where the floor starts (two wall rows above it)
const FLOOR_LAYER = 'room';              // the room maps' tile layer that draws the floor
const NEAREST = 1;                       // Phaser FilterMode.NEAREST
const LINEAR = 0;                        // Phaser FilterMode.LINEAR (the soft styles: no stair-steps at zoom 2 or 3)

export const STYLES = ['dither', 'smooth', 'shaped', 'lit'];
export const DEFAULT_STYLE = 'dither';
export const FINISHES = ['gradient', 'checkered'];
export const DEFAULT_FINISH = 'gradient';
export const SHAPED_SIDE = 3;            // px a base band reaches past the sprite's left and right edges
export const SHAPED_UP = 6;              // px of the band above the sprite's bottom row (under the prop, shows between legs)
export const LEAN_MAX = 6;               // px a lit shadow may lean away from a light
export const LEAN_GAIN = 14;             // one full light leans a shadow about 3, 4 and 2 px at 1/4, 1/2 and 3/4 of its radius
export const LEAN_DOWN_MAX = 3;          // px a lit shadow may lean down the screen, so it stays on the base
export const TALL_BASE_WIDTH = 24;       // lit: widest shadow of a tall, narrow-based prop with no collision body
export const FEET_LIFT = 2;              // px a person's oval is centred above the feet row (80 px atlas frames)
export const LARGE_FEET_LIFT = 4;        // the same for frames taller than 80 px
export const LEGACY_FEET_DROP = 6;       // legacy 64 px sheets: the boots are this far below the feet row
export const PERSON_LEAN_X = 5;          // px a person's shadow may lean sideways; both boots still fit in the oval
export const PERSON_LEAN_Y = 1;          // and up or down
export const PERSON_LEAN_GAIN = 32;      // people's LEAN_GAIN: high, as neighbouring ceiling lights cancel each other out; PERSON_LEAN_X caps it near one light
export const PERSON_FLOOR_NUDGE = 3;     // px at most a person's oval is lowered to keep its top on the floor
export const TELEPORT_PX = 32;           // a person who moved further than this in a tick gets their lean at once
export const TILT_MAX = 6;               // lit: px one side of wide furniture may sit above the other and still take a band
export const DARK_ROOM_K = 0.5;          // lit: a shadow's alpha factor with the room's lights off and no lamp near
const BASE_SCAN_ROWS = 16;               // most blank rows looked for under a prop's art
export const LIGHT_WEAKEN = 0.45;        // how much of a shadow a full light pool takes away (1 - this is left)
export const LIT_STRENGTH = 1.96;          // style C's base alpha times this (0.35 gives 0.69 where no light reaches)
export const LIT_ALPHA_MAX = 0.85;         // style C's own ceiling, dark-floor boost included (ALPHA_RANGE clamps config)
export const LIGHT_SHORTEN = 0.35;       // how much shorter (scaleY) a lit shadow is in a full pool
export const DARK_FLOOR_BOOST = 0.3;     // lit alpha times up to 1 + this on a dark floor (luma DARK_FLOOR[0] and under)
export const DARK_FLOOR = [0.15, 0.4];   // floor luma: full boost at or under the first, none from the second up
const STEADY_LAMP_EFFECTS = new Set([null, undefined, 'fire', 'breathe']);   // never screens, blinks or pulses
const NARROW_BASED = /plant|tree|ficus|fern|lamp|stand/i;   // leaves or a shade on a pot or a foot
const LEAFY = /plant(?!ed)|tree|ficus|fern/i;   // spreads wider than its pot, so less tall a sprite counts
const POT_OFF_CENTRE = [[/plant-large12/, 3], [/plant-large13/, 1]];   // px the pot sits right of the frame's middle
const LYING = /found_note|keycard|(note|notes|card|paper)\d*\b/i;   // flat on the floor if it is this small
const WIDE_FURNITURE = /desk|table|sofa|couch|settee|bench|cabinet|counter|bed\b|bunk|dresser|drawer|filing|locker|bookcase|bookshelf|shelving|rack|server|sideboard|wardrobe|piano|workbench|bar\b|pew/i;
const ROUND_THINGS = /plant|chair|stool|lamp|bin\b|bin_|basket|cooler|bucket|barrel|pot\b|vase|tree|ficus|fern|statue|extinguisher|bottle|globe/i;

const WALL_HUNG = /poster|painting|picture|frame|clock|window|sign|mirror|notice|board|plaque|curtain|banner|map\b/i;
const FLAT = /rug|carpet|\bmat\b|mat\d|doormat|decal|stain|puddle|splat|blood|scorch|chalk|ritual|circle|rune/i;

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** The width bucket (a generated texture size) nearest to a footprint width. */
export function bucketFor(width) {
    let best = WIDTHS[0];
    for (const w of WIDTHS) if (Math.abs(w - width) < Math.abs(best - width)) best = w;
    return best;
}

export const shadowHeight = (w) => Math.max(6, Math.round(w * 0.375));   // 32 wide gives 12 high

/**
 * The dither mask of one shadow texture: 1 where a pixel is drawn. Centre solid, then a checkerboard band, then a
 * sparse band (every other pixel of every other row), then clear. Pure; length w * h.
 */
export function shadowMask(w, h) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const dx = (x + 0.5 - w / 2) / (w / 2);
            const dy = (y + 0.5 - h / 2) / (h / 2);
            const r = Math.sqrt(dx * dx + dy * dy);
            let on = 0;
            if (r < 0.55) on = 1;
            else if (r < 0.8) on = (x + y) % 2 === 0 ? 1 : 0;
            else if (r < 1) on = (x % 2 === 0 && y % 2 === 0) ? 1 : 0;
            out[y * w + x] = on;
        }
    }
    return out;
}

/** The player's shadow finish (window.beShadowStyle): 'checkered' only when asked for, else 'gradient'. Pure. */
export function finishOf(w = (typeof window !== 'undefined' ? window : undefined)) {
    return w?.beShadowStyle === 'checkered' ? 'checkered' : DEFAULT_FINISH;
}

/**
 * A soft alpha map (0..1) as the checkered finish's three steps: solid from 2/3, a checkerboard from 1/3, every
 * other pixel of every other row from 0.1, clear under that. For the base band; ovals use shadowMask. Pure.
 */
export function checkerMask(alpha, w, h) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const a = alpha[y * w + x];
            out[y * w + x] = a >= 2 / 3 ? 1 : a >= 1 / 3 ? ((x + y) % 2 === 0 ? 1 : 0) : a >= 0.1 ? ((x % 2 === 0 && y % 2 === 0) ? 1 : 0) : 0;
        }
    }
    return out;
}

/** The configured style, or the default for anything unknown. Pure. */
export function styleOf(cfg) {
    return STYLES.includes(cfg?.style) ? cfg.style : DEFAULT_STYLE;
}

const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Style A's alpha (0..1) per pixel of a w x h soft ellipse: solid to r 0.55 (as the dither mask's core), then a
 * smoothstep to clear at the rim. Its mean is close to the dither mask's coverage or a little over. Pure; length w * h.
 */
export function smoothShadowAlpha(w, h) {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const dx = (x + 0.5 - w / 2) / (w / 2);
            const dy = (y + 0.5 - h / 2) / (h / 2);
            out[y * w + x] = 1 - smoothstep(0.55, 1, Math.sqrt(dx * dx + dy * dy));
        }
    }
    return out;
}

/** Height of a base band for a prop `h` px tall: SHAPED_UP above the base plus 8 to 12 px falling off below it. Pure. */
export const shapedDown = (h) => Math.max(8, Math.min(12, Math.round(h * 0.2)));

/**
 * Style B's base band, (w + 2 * SHAPED_SIDE) x (SHAPED_UP + down): full under the prop's bottom `SHAPED_UP` rows
 * (soft at the top), darkest on the base line, fading out `down` px below it, and soft past both sides. The
 * product of the two falloffs rounds the corners. Pure; length tw * th, row `SHAPED_UP` is the base line.
 */
export function shapedShadowAlpha(w, down) {
    const tw = w + 2 * SHAPED_SIDE;
    const th = SHAPED_UP + down;
    const out = new Float32Array(tw * th);
    for (let y = 0; y < th; y++) {
        const yc = y + 0.5;
        const ay = yc < SHAPED_UP ? smoothstep(0, SHAPED_UP, yc + 1) : 1 - smoothstep(0, down, yc - SHAPED_UP);
        for (let x = 0; x < tw; x++) {
            const xc = x + 0.5;
            const out1 = Math.max(SHAPED_SIDE - xc, xc - (tw - SHAPED_SIDE), -SHAPED_SIDE);   // px outside the sprite's edge
            const ax = 1 - smoothstep(-2, SHAPED_SIDE, out1);
            out[y * tw + x] = ax * ay;
        }
    }
    return out;
}

/** Does a prop take a base band (style B) rather than an oval? Wide furniture by name or size; never round things. Pure. */
export function isWideFurniture(s) {
    const n = nameOf(s);
    if (ROUND_THINGS.test(n)) return false;
    const w = s.displayWidth ?? s.width ?? 0;
    return WIDE_FURNITURE.test(n) ? w >= 24 : w >= 48;
}

/** Where a base band goes: centre x, the sprite's bottom row, and the band's sprite width and fall-off. Pure. */
export function shapedFootprint(s) {
    const w = s.displayWidth ?? s.width ?? 0;
    const h = s.displayHeight ?? s.height ?? 0;
    const left = s.x - w * (s.originX ?? 0);
    const bottom = s.y + h * (1 - (s.originY ?? 0));
    const bw = Math.max(8, Math.round(w / 2) * 2);
    return { cx: Math.round(left + w / 2), cy: Math.round(bottom - 1), w: bw, down: shapedDown(h) };
}

/** Is this lighting.js emitter a lamp that is on: its resolved def says lamp, lights, holds steady, and the prop shows? Pure. */
export function lampOn(e) {
    const d = e?.def, o = e?.obj;
    return !!(d && d.lamp && !e.indicator && STEADY_LAMP_EFFECTS.has(d.effect) && (d.intensity ?? 0) > 0.05
        && Number(d.radius) > 0 && o && o.active !== false && o.visible !== false);
}

/** A lamp object's centre (as lighting.js's getCenter). Pure. */
const objCentre = (o) => ({
    x: o.x + (o.displayWidth ?? 0) * (0.5 - (o.originX ?? 0.5)),
    y: o.y + (o.displayHeight ?? 0) * (0.5 - (o.originY ?? 0.5)),
});

/**
 * The lights of a room as plain { x, y, radius, strength } records, from lighting.js's room state: ceiling panels
 * at their level (a faulty tube that is not striking counts as lit, as roomLevel has it, so a relight inside a dip
 * does not freeze its pool weak), extra lights at their intensity times extraLightLevel's rule (switched ones follow
 * the room, others hold 60% while it is off), and lamps that are on at their glow point. A lamp record also carries
 * its object (`obj`) and centre (`ox`, `oy`) so a prop under it can be treated as right under the light. Empty
 * without lighting. Pure.
 */
export function roomLights(ls) {
    const out = [];
    if (!ls) return out;
    const level = Number.isFinite(ls.level) ? ls.level : (ls.on ? 1 : 0);
    for (const p of ls.panels || []) {
        const k = (p.faulty && p.strikeAt == null && ls.on) ? 1 : Number.isFinite(p.level) ? p.level : level;
        if (k > 0.05) out.push({ x: p.x, y: p.y, radius: p.radius, strength: k });
    }
    for (const l of ls.extraLights || []) {
        const k = (l.intensity ?? 0.8) * (l.switched ? level : ls.on ? 1 : 0.6);
        if (k > 0.05) out.push({ x: l.x, y: l.y, radius: l.radius || 80, strength: Math.min(1, k) });
    }
    for (const e of ls.emitters || []) {
        if (!lampOn(e)) continue;
        const c = objCentre(e.obj);
        out.push({
            x: c.x + (e.def.offsetX || 0), y: c.y + (e.def.offsetY || 0), radius: e.def.radius,
            strength: Math.min(1, e.def.intensity), obj: e.obj, ox: c.x, oy: c.y,
        });
    }
    return out;
}

/** How lit a room is, 0..1, from lighting.js's state; 1 without lighting. Pure. */
export function roomLevelOf(ls) {
    if (!ls) return 1;
    return Math.min(1, Math.max(0, Number.isFinite(ls.level) ? ls.level : (ls.on ? 1 : 0)));
}

/**
 * Style C: the alpha factor for how dark it is where a shadow lies, from the room's level and lightLean's k (which
 * says how much light reaches it): 1 in a lit room or under a lamp, DARK_ROOM_K with neither. Pure.
 */
export function darkRoomK(level, k = 1) {
    return DARK_ROOM_K + (1 - DARK_ROOM_K) * Math.max(level, Math.min(1, (1 - k) / LIGHT_WEAKEN));
}

/**
 * A cheap signature of a room's light state: changes when lights switch, a variant swaps, a lamp goes on or off
 * (or moves), or the level moves a quarter step. While any tube is still striking or fading up it holds one value,
 * so shadows do not step with the flashes, and it changes when the last tube settles (a level already in the top
 * quarter mid-strike would otherwise never re-read the late tubes). Pure.
 */
export function lightSig(ls) {
    if (!ls) return 'none';
    let striking = false;
    for (const p of ls.panels || []) if (p.strikeAt != null) { striking = true; break; }
    const q = striking ? 's' : Math.round((Number.isFinite(ls.level) ? ls.level : ls.on ? 1 : 0) * 4);
    let lamps = '';
    for (const e of ls.emitters || []) {
        if (!e?.def?.lamp || e.indicator) continue;
        lamps += lampOn(e) ? `${Math.round(e.obj.x)},${Math.round(e.obj.y)},${Math.round(e.def.intensity * 10)};` : '0;';
    }
    return `${ls.on ? 1 : 0}:${q}:${ls.variantIdx ?? ''}:${ls.panels?.length || 0}:${ls.extraLights?.length || 0}:${lamps}`;
}

/**
 * The lights as a prop sees them: a lamp standing on the prop (in its _tableItems), or whose centre is over the
 * prop's sprite, is moved onto the prop's base point, so the prop counts as right under it (pale, short, no lean).
 * Returns `lights` itself when no lamp is over the prop. Pure.
 */
export function lightsForProp(s, f, lights) {
    let out = lights;
    const w = s.displayWidth ?? s.width ?? 0, h = s.displayHeight ?? s.height ?? 0;
    const left = s.x - w * (s.originX ?? 0), top = s.y - h * (s.originY ?? 0);
    for (let i = 0; i < lights.length; i++) {
        const l = lights[i];
        if (!l.obj) continue;
        const over = l.obj === s || (s._tableItems instanceof Set && s._tableItems.has(l.obj))
            || (l.ox >= left && l.ox <= left + w && l.oy >= top && l.oy <= top + h);
        if (!over) continue;
        if (out === lights) out = lights.slice();
        out[i] = { ...l, x: f.cx, y: f.cy };
    }
    return out;
}

/** Lit alpha factor for a floor of luma 0..1: up to 1 + DARK_FLOOR_BOOST on dark floors, 1 on mid and pale ones. Pure. */
export function darkFloorBoost(luma) {
    if (!Number.isFinite(luma)) return 1;
    const t = Math.min(1, Math.max(0, (DARK_FLOOR[1] - luma) / (DARK_FLOOR[1] - DARK_FLOOR[0])));
    return 1 + DARK_FLOOR_BOOST * t;
}

/**
 * The mean luma (0..1) of a room's floor: a 4 x 3 grid of points on the walkable floor (below the back wall and a
 * tile clear of the side and bottom walls), each read from its tile in the "room" layer (which also paints the
 * walls) with textures.getPixel. Read once and kept on the room (room.shadowFloorLuma): a discarded room takes it
 * along, and a replaced floor layer is read again. null when the room has no such layer or the read fails (then
 * no boost).
 */
export function floorLuma(room, textures) {
    try {
        if (!room?.layers || !room.map || typeof textures?.getPixel !== 'function') return null;
        let floor = null;
        for (const k in room.layers) {
            const L = room.layers[k];
            // L.layer.name is the map's own layer name; L.name and the key are `<roomId>_<layer>_<n>`
            if (L?.getTileAtWorldXY && L.layer?.name === FLOOR_LAYER) { floor = L; break; }
        }
        if (!floor) return null;
        if (room.shadowFloorLuma?.layer === floor) return room.shadowFloorLuma.luma;
        const x0 = (room.position?.x || 0) + TILE_SIZE, y0 = (room.position?.y || 0) + FLOOR_TOP;
        const w = room.map.widthInPixels - 2 * TILE_SIZE, h = room.map.heightInPixels - FLOOR_TOP - TILE_SIZE;
        let sum = 0, n = 0;
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 3; j++) {
                const tile = floor.getTileAtWorldXY(x0 + w * (i + 0.5) / 4, y0 + h * (j + 0.5) / 3, true);
                const ts = tile?.tileset;
                if (!ts || !(tile.index >= 0)) continue;
                const c = ts.getTileTextureCoordinates(tile.index);
                const key = ts.image?.key;
                if (!c || !key) continue;
                const px = textures.getPixel(Math.floor(c.x + ts.tileWidth / 2), Math.floor(c.y + ts.tileHeight / 2), key,
                    '__BASE');   // tilesets have cut-out frames too, and without a frame Phaser reads the first of those
                if (!px || px.alpha < 128) continue;
                sum += (0.299 * px.red + 0.587 * px.green + 0.114 * px.blue) / 255;
                n++;
            }
        }
        const luma = n ? sum / n : null;
        room.shadowFloorLuma = { layer: floor, luma };
        return luma;
    } catch (e) {
        return null;
    }
}

/**
 * Style C: how a shadow at (x, y) sits among `lights`. Each light within its radius adds (1 - t^2)^2 * strength
 * (t = distance / radius), so the pool's middle counts most. k is the shadow's alpha factor, 1 - LIGHT_WEAKEN of
 * the summed light (capped at 1), so a shadow in a full pool keeps a bit over half its strength and never reads
 * as a dark blob there; s, the shadow's height factor, is 1 - LIGHT_SHORTEN of it. dx, dy lean away from each light by how far off its centre the shadow sits (none right under
 * it, most about half-way out), times `gain`, the combined length capped at `max` px (people pass Infinity and
 * clamp each axis in fitLean, so the vertical part never eats the sideways one). Written into `out` (the people
 * update passes a scratch object so it allocates nothing) and returned. Pure apart from `out`.
 */
export function lightLean(x, y, lights, gain = LEAN_GAIN, out = {}, max = LEAN_MAX) {
    let sum = 0, vx = 0, vy = 0;
    for (let i = 0; i < lights.length; i++) {
        const l = lights[i];
        const ex = x - l.x, ey = y - l.y;
        const t2 = (ex * ex + ey * ey) / (l.radius * l.radius);
        if (t2 >= 1) continue;
        const f = (1 - t2) * (1 - t2) * l.strength;
        sum += f;
        vx += (ex / l.radius) * f;
        vy += (ey / l.radius) * f;
    }
    const k = 1 - LIGHT_WEAKEN * Math.min(1, sum);
    const s = 1 - LIGHT_SHORTEN * Math.min(1, sum);
    let dx = vx * gain, dy = vy * gain;
    const m = Math.hypot(dx, dy);
    if (m > max) { dx *= max / m; dy *= max / m; }
    out.k = k; out.s = s; out.dx = Math.round(dx); out.dy = Math.round(dy);
    return out;
}

/** Where a prop's shadow goes: centre and bucket width, from the sprite's drawn rectangle. Pure. */
export function propFootprint(s) {
    const w = s.displayWidth ?? s.width ?? 0;
    const h = s.displayHeight ?? s.height ?? 0;
    const left = s.x - w * (s.originX ?? 0);
    const bottom = s.y + h * (1 - (s.originY ?? 0));
    return { cx: Math.round(left + w / 2), cy: Math.round(bottom - 1), w: bucketFor(w) };
}

/**
 * A character's bottom padding for its shadow. NPCs carry it (_paddingBottom, or isAtlas true or false), so
 * spritePaddingBottom answers. The live player carries neither: player.js gives its 80px atlas frame an 18x10 body
 * at (31, 66) and never sets isAtlas, so spritePaddingBottom fell back to the legacy 4 and the shadow sat 2px low.
 * For it the padding is read from the body, as atlasBodyMetrics places one: the feet row 3px into the body, the
 * depth line 5px under the feet (80 - 66 - 8 = 6, the atlas value). Pure.
 */
export function charPaddingBottom(s) {
    if (Number.isFinite(s?._paddingBottom) || typeof s?.isAtlas === 'boolean') return spritePaddingBottom(s);
    const frameH = s?.height ?? s?.displayHeight;
    // From the body's centre, which seating keeps fixed while it shrinks the body to mount a seat
    // (seating.js): the standing body's centre is 3px above its feet-row value.
    const pad = frameH - (s?.body?.offset?.y + s?.body?.height / 2) - 3;
    return Number.isFinite(pad) && pad >= 0 ? pad : spritePaddingBottom(s);
}

/** A character's shadow row before rounding: the bottom of the standing boots, from the feet row (see the header). */
function charRow(s) {
    const h = s.displayHeight ?? s.height ?? 0;
    // A stomp's rear-up moves the origin, not the feet: the shadow stays on the floor
    const bottom = s.y + h * (1 - (s.originY ?? 0.5)) + (s._stompLiftPx || 0);
    const feet = bottom - charPaddingBottom(s) - 5;
    if (s.isAtlas === false) return feet + LEGACY_FEET_DROP;
    return feet - (h > SPRITE_SIZE_ATLAS ? LARGE_FEET_LIFT : FEET_LIFT);
}

/** Where a character's shadow goes: under its sprite's middle, on charRow. Pure. */
export function charFootprint(s) {
    return { cx: Math.round(s.x), cy: Math.round(charRow(s)), w: CHAR_WIDTH };
}

/**
 * A person's oval centre `row`, brought down (PERSON_FLOOR_NUDGE px at most) so the oval's top is not above the
 * floor's top row, over the foot of the back wall's furniture. Pure.
 */
export function personRow(row, roomTop) {
    const need = roomTop + FLOOR_TOP + shadowHeight(CHAR_WIDTH) / 2 - row;
    return row + Math.min(PERSON_FLOOR_NUDGE, Math.max(0, need));
}

/** The shadow's alpha: the base times the owner's back-wall fade (1 when it has none). */
export const shadowAlpha = (base, owner) => base * Math.min(1, Math.max(0, owner?.behindWallK ?? 1));

export { shadowDepth };   // defined with the rest of the floor-level draw order

const nameOf = (s) => `${s.texture?.key ?? ''} ${s.scenarioData?.type ?? ''} ${s.name ?? ''}`;

/** Does this prop get a shadow? false for the skipped kinds listed in the header and for `skip` prefixes. Pure. */
export function propWantsShadow(s, onTable = false, skip = null) {
    if (!s || s._isNPC || s.doorProperties || s.isDoor) return false;
    const key = s.texture?.key ?? '';
    if (Array.isArray(skip) && skip.some(p => typeof p === 'string' && p && key.startsWith(p))) return false;
    if ((s.elevation ?? 0) > 0) return false;
    const w = s.displayWidth ?? s.width ?? 0;
    const h = s.displayHeight ?? s.height ?? 0;
    if (w < MIN_PROP_WIDTH || h < MIN_PROP_HEIGHT) return false;
    if (onTable) return false;
    const n = nameOf(s);
    return !(WALL_HUNG.test(n) || FLAT.test(n));
}

/** A card, note or paper lying on the floor. Pure. */
const lyingFlat = (s) => (s.displayHeight ?? s.height ?? 0) <= 32 && LYING.test(nameOf(s));

function alphaOf(cfg) {
    const a = Number(cfg?.alpha);
    return Number.isFinite(a) ? clamp(a, ALPHA_RANGE) : DEFAULT_ALPHA;
}

/** Paint black with per-pixel alpha (0..1) through one ImageData; a context without ImageData (tests) gets fillRect. */
function paintAlpha(g, tw, th, alpha) {
    if (typeof g.createImageData === 'function') {
        const image = g.createImageData(tw, th);
        const px = image.data;
        for (let i = 0; i < alpha.length; i++) px[i * 4 + 3] = Math.round(alpha[i] * 255);
        g.putImageData(image, 0, 0);
        return;
    }
    g.fillStyle = '#000000';
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (alpha[y * tw + x] > 0.5) g.fillRect(x, y, 1, 1);
}

/** Draw a 0/1 mask in black, one fillRect a pixel (a texture is made once a room, so this never runs per frame). */
function paintMask(g, tw, th, mask) {
    g.fillStyle = '#000000';
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (mask[y * tw + x]) g.fillRect(x, y, 1, 1);
}

/** The texture key for one shadow shape in one finish. The 'atmo_shadow_' prefix is read by player-torch.js. Pure. */
export function shadowTextureKey(roomId, w, finish, kind = 'oval', down = 0) {
    const soft = finish !== 'checkered';
    if (kind === 'band') return `atmo_shadow_${roomId}_${soft ? 'b' : 'bc'}${w}x${down}`;
    return soft ? `atmo_shadow_${roomId}_s${w}` : `atmo_shadow_${roomId}_${w}`;
}

/** A shadow texture: kind 'oval' or 'band' (style B's base band), in the player's finish. Made once a room. */
function textureFor(ctx, roomId, w, finish, kind = 'oval', down = 0) {
    const soft = finish !== 'checkered';
    const band = kind === 'band';
    const tw = band ? w + 2 * SHAPED_SIDE : w;
    const th = band ? SHAPED_UP + down : shadowHeight(w);
    const key = shadowTextureKey(roomId, w, finish, kind, down);
    const scene = ctx.scene;
    if (scene.textures.exists(key)) return key;
    ctx.trackTexture(key);
    const tex = scene.textures.createCanvas(key, tw, th);
    const g = tex.getContext();
    if (band && soft) paintAlpha(g, tw, th, shapedShadowAlpha(w, down));
    else if (band) paintMask(g, tw, th, checkerMask(shapedShadowAlpha(w, down), tw, th));
    else if (soft) paintAlpha(g, tw, th, smoothShadowAlpha(tw, th));
    else paintMask(g, tw, th, shadowMask(w, th));
    tex.refresh();
    tex.setFilter?.(soft ? LINEAR : NEAREST);
    return key;
}

function makeShadow(ctx, state, w, cx, cy, owner, kind = 'oval', down = 0) {
    const key = textureFor(ctx, state.roomId, w, state.finish, kind, down);
    const oy = kind === 'band' ? (SHAPED_UP + 0.5) / (SHAPED_UP + down) : 0.5;   // the band's base line sits on the sprite's bottom row
    const img = ctx.scene.add.image(cx, cy, key).setOrigin(0.5, oy).setDepth(shadowDepth(owner)).setAlpha(0).setVisible(false);
    if (!ctx.track(img)) return null;
    img._shadowShape = { w, kind, down };   // what refinish needs to pick the other finish's texture
    state.count++;
    return img;
}

/**
 * The player changed the finish: every shadow of the room takes the same shape's texture in the new finish (made
 * now if this room has not had it yet). Alpha and depth stay; style 'lit' re-places its props, as its scale depends
 * on the finish. Runs once a change, not per frame.
 */
function refinish(ctx, state, finish) {
    state.finish = finish;
    const swap = (img) => {
        const sh = img?._shadowShape;
        if (!sh || typeof img.setTexture !== 'function') return;
        img.setTexture(textureFor(ctx, state.roomId, sh.w, finish, sh.kind, sh.down));
    };
    for (const p of state.props) swap(p.img);
    const people = state.player ? [...state.chars, state.player] : state.chars;
    for (const c of people) swap(c.img);
    if (state.style !== 'lit') return;
    for (const p of state.props) if (alive(p.owner)) placeLit(state, p, propPlace(p.owner, state.style, state.textures));
    for (const c of people) if (c.placed) c.img.setScale(1, finish === 'checkered' ? 1 : c.sy);
}

/** Swap a room's finish if the player changed it and the room is shown: theirs, or one on screen. */
function refinishIfShown(state, ctx) {
    const finish = finishOf();
    if (finish === state.finish || !ctx.scene) return;
    const view = ctx.scene.cameras?.main?.worldView, r = state.room;
    const shown = state.roomId === window.currentPlayerRoom || !view || !r.map
        || (r.position.x < view.right && r.position.x + r.map.widthInPixels > view.x
            && r.position.y < view.bottom && r.position.y + r.map.heightInPixels > view.y);
    if (shown) refinish(ctx, state, finish);
}

/** The width a shadow is sized by: the sprite's, but a tall prop on a narrow base takes its body's or a capped one. Pure. */
export function baseWidth(s) {
    const w = s.displayWidth ?? s.width ?? 0;
    const h = s.displayHeight ?? s.height ?? 0;
    const n = nameOf(s);
    const tall = h >= w * 1.5 || (w > TALL_BASE_WIDTH && h >= w * 1.15 && LEAFY.test(n));
    if (!tall || !NARROW_BASED.test(n)) return w;
    return Math.min(w, s.body?.width > 0 ? s.body.width : TALL_BASE_WIDTH);
}

/**
 * The prop's footprint for the room's style: a base band for wide furniture in B and C, else today's oval. In C,
 * furniture with a sloping base takes an oval centred half-way up the slope (`mid`) instead of the band.
 */
function propPlace(s, style, textures) {
    let tilt = 0;
    if ((style === 'shaped' || style === 'lit') && isWideFurniture(s)) {
        if (style === 'lit') tilt = baseTilt(s, textures);
        if (tilt <= TILT_MAX) return { kind: 'band', ...shapedFootprint(s) };
    }
    const f = { kind: 'oval', down: 0, ...propFootprint(s) };
    if (tilt > TILT_MAX) { f.mid = true; f.cy -= Math.round(tilt / 2); }
    if (style === 'lit') {
        f.w = bucketFor(baseWidth(s));
        f.cx += POT_OFF_CENTRE.find(([re]) => re.test(nameOf(s)))?.[1] ?? 0;
    }
    return f;
}

/**
 * Style C: a lean trimmed to where the shadow still belongs. Up and down it keeps at least half strength on the
 * base row (an oval's rim, or a band's soft top and fall-off, at height factor `sy`), goes no more than
 * LEAN_DOWN_MAX down, and never up past the floor's top row onto the back wall. f.raise is how far a prop's oval
 * already sits above its base. A person's shadow is held to PERSON_LEAN_X and PERSON_LEAN_Y, so it stays centred on
 * the boots; a prop's sideways lean is left alone. Pure.
 */
export function fitLean(f, lean, sy, roomTop, out = {}) {
    const band = f.kind === 'band';
    const half = shadowHeight(f.w) / 2;
    const headroom = f.cy - roomTop - (band ? SHAPED_UP : Math.floor(half)) - FLOOR_TOP;
    if (f.kind === 'person') {   // the people update: no allocation (out may be `lean` itself)
        const upMost = Math.max(0, Math.min(PERSON_LEAN_Y, headroom));
        out.dx = Math.min(PERSON_LEAN_X, Math.max(-PERSON_LEAN_X, lean.dx));
        out.dy = Math.min(PERSON_LEAN_Y, Math.max(-upMost, lean.dy)) || 0;
        return out;
    }
    const raise = f.raise || 0;
    const coverDown = band ? 4 * sy : 0.775 * half * sy + raise;
    const coverUp = band ? (f.down / 2) * sy : Math.max(0, 0.775 * half * sy - raise);
    const down = Math.min(LEAN_DOWN_MAX, Math.floor(coverDown));
    const up = Math.max(0, Math.min(Math.floor(coverUp), headroom));
    return { dx: lean.dx, dy: Math.min(down, Math.max(-up, lean.dy)) || 0 };
}

const basePads = new WeakMap();   // textures manager -> texture frame -> blank rows under its art

/** Blank rows under a prop's art, in world px (wheelchairs and trolleys have several). Read once per frame of art. */
export function basePadding(s, textures) {
    const key = s.texture?.key, frame = s.frame;
    if (!key || !frame?.width || typeof textures?.getPixelAlpha !== 'function') return 0;
    let seen = basePads.get(textures);
    if (!seen) basePads.set(textures, seen = new Map());
    const id = `${key}:${frame.name}`;
    let pad = seen.get(id);
    if (pad === undefined) {
        pad = 0;
        scan: for (let y = frame.height - 1; y >= Math.max(0, frame.height - BASE_SCAN_ROWS); y--) {
            for (let x = 0; x < frame.width; x++) {
                if (textures.getPixelAlpha(x, y, key, frame.name) > 127) { pad = frame.height - 1 - y; break scan; }
            }
        }
        seen.set(id, pad);
    }
    return Math.round(pad * (s.scaleY ?? 1));
}

const baseTilts = new WeakMap();   // textures manager -> texture frame -> px between the two sides' lowest art

/**
 * How far one side of a prop's art stands above the other, in world px: the difference between the lowest drawn rows
 * of its left and right thirds. Legs at both ends give 0; furniture drawn at an angle does not. Read once per frame.
 */
export function baseTilt(s, textures) {
    const key = s.texture?.key, frame = s.frame;
    if (!key || !frame?.width || typeof textures?.getPixelAlpha !== 'function') return 0;
    let seen = baseTilts.get(textures);
    if (!seen) baseTilts.set(textures, seen = new Map());
    const id = `${key}:${frame.name}`;
    let tilt = seen.get(id);
    if (tilt === undefined) {
        const third = Math.max(1, Math.floor(frame.width / 3));
        const lowest = (from) => {
            for (let y = frame.height - 1; y >= 0; y--) {
                for (let x = from; x < from + third; x++) if (textures.getPixelAlpha(x, y, key, frame.name) > 127) return y;
            }
            return -1;
        };
        const l = lowest(0), r = lowest(frame.width - third);
        tilt = l < 0 || r < 0 ? 0 : Math.abs(l - r);
        seen.set(id, tilt);
    }
    return Math.round(tilt * (s.scaleY ?? 1));
}

/**
 * Style C: move a prop's footprint up to its base: past the blank rows under its art, and for an oval (not a
 * plant's, which sits on its pot already) up to a quarter of the oval's height more, `raise`, so the base is well
 * inside it with 3 px or so of half-height left to show below (nothing for the smallest ovals). Never further up than the floor's top row. `sy` is the shadow's height factor. Pure apart from the pad cache.
 */
export function liftToBase(f, s, sy, textures, roomTop) {
    const band = f.kind === 'band';
    const height = shadowHeight(f.w);
    const reach = band ? SHAPED_UP : Math.floor(height / 2);
    const head = Math.max(0, f.cy - roomTop - reach - FLOOR_TOP);
    const pad = basePadding(s, textures);
    const raise = band || f.mid || LEAFY.test(nameOf(s)) ? 0 : Math.round(Math.max(0, Math.min(Math.floor(height / 4), Math.floor(height / 2) - 3)) * sy);
    const lift = Math.min(pad + raise, head);
    f.cy -= lift;
    f.raise = Math.max(0, lift - pad);
    return f;
}

/**
 * Style C: keep a prop's shadow off the side walls: what would cross the floor's left or right edge is cut off by
 * moving and narrowing it, never below half its width (then it stands against the edge). `half` is half the drawn
 * width; sets the image's x, y and scale.
 */
function keepOffSideWalls(img, x, y, half, sy, xMin, xMax, square) {
    if (square) {   // the checkered dither is moved, never narrowed
        img.setPosition(Math.max(xMin + half, Math.min(xMax - half, x)), y).setScale(1, 1);
        return;
    }
    let a = Math.max(x - half, xMin), b = Math.min(x + half, xMax);
    if (b - a < half) {
        if (x - half < xMin) { a = xMin; b = xMin + half; } else { a = xMax - half; b = xMax; }
    }
    img.setPosition((a + b) / 2, y).setScale((b - a) / (2 * half), sy);
}

/** Style C: one prop's shadow among the room's lights (strength, length, lean). */
function placeLit(state, p, f) {
    const lights = lightsForProp(p.owner, f, state.lights);
    const lean = lightLean(f.cx, f.cy, lights);
    p.k = lean.k * darkRoomK(state.level, lean.k);
    const square = state.finish === 'checkered';
    const sy = square ? 1 : lean.s;
    liftToBase(f, p.owner, sy, state.textures, state.roomTop);
    const { dx, dy } = fitLean(f, lean, sy, state.roomTop);
    const half = f.w / 2 + (f.kind === 'band' ? SHAPED_SIDE : 0);
    keepOffSideWalls(p.img, f.cx + dx, f.cy + dy, half, sy, state.xMin, state.xMax, square);
}

/**
 * Re-read the room's lights (people lean by them in every style) and, in style C, re-place every prop shadow.
 * Called at build and when lightSig changes.
 */
function relight(state) {
    const ls = window.lightingSystem?.rooms?.get?.(state.roomId);
    state.lightSig = lightSig(ls);
    state.lights = roomLights(ls);
    state.level = roomLevelOf(ls);
    if (state.style !== 'lit') return;
    for (const p of state.props) placeLit(state, p, propPlace(p.owner, state.style, state.textures));
}

/** Table-top things: every sprite listed in a table's _tableItems, collected once. */
function tableTopSet(objects) {
    const set = new Set();
    for (const id in objects) {
        const items = objects[id]?._tableItems;
        if (items instanceof Set) for (const m of items) set.add(m);
    }
    return set;
}

function onScreen(view, x, y) {
    return !view || (x > view.x - VIEW_MARGIN && x < view.right + VIEW_MARGIN && y > view.y - VIEW_MARGIN && y < view.bottom + VIEW_MARGIN);
}

function alive(s) { return !!s && !!s.scene && s.active !== false; }

/** Does this seat hold `id`: a one-place chair by seatedBy, a sofa or bench in one of its _places. */
function holds(seat, id) {
    if (seat.seatedBy === id) return true;
    const places = seat._places;
    if (places) for (const k in places) if (places[k] === id) return true;
    return false;
}

/**
 * Is the NPC really sitting? Its behaviour has taken the seat (behavior._seat) and the seat lists it. A chair only
 * reserved for an NPC that is still walking over (seatedBy set early) does not count.
 */
function seatedNpc(sprite) {
    const id = sprite.npcId;
    if (!id) return false;
    const chair = window.npcBehaviorManager?.getBehavior?.(id)?._seat?.chair;
    return !!chair && holds(chair, id);
}

function npcDown(sprite) {
    try { return !!sprite.npcId && window.npcHostileSystem?.isNPCKO?.(sprite.npcId) === true; } catch (e) { return false; }
}

function playerHidden() {
    const p = window.player;
    if (!p) return true;
    if (p.isSeated) return true;
    try { return !!(window.playerHealth?.isKO?.() || window.playerIsKnockedOut?.()); } catch (e) { return false; }
}

// Scratch objects for the people update, reused so a tick allocates nothing per person
const PERSON = { kind: 'person', w: CHAR_WIDTH, cy: 0 };
const LEAN = { k: 1, s: 1, dx: 0, dy: 0 };
const NO_LIGHTS = Object.freeze([]);

/** Place one person's shadow. The lights move it in every style; `lit` also makes it weaker and shorter. */
function placeChar(rec, owner, view, alpha, lights, lit, roomTop, level, square) {
    const row = charRow(owner);
    const cx = Math.round(owner.x), cy = Math.round(personRow(row, roomTop));   // the floor limit first, then the lean
    // A stomping NPC in the air has his own shrinking oval (npc-area-attack.js): never two at once
    const show = onScreen(view, cx, cy) && !(owner._stompLiftPx > 0);
    rec.img.setVisible(show);
    if (!show) { rec.placed = false; return; }
    let k = 1, dx = 0, dy = 0, sy = 1;
    rec.sy = 1;   // the soft finish's height, kept for a finish switch
    if (lights.length) {
        lightLean(cx, cy, lights, PERSON_LEAN_GAIN, LEAN, Infinity);
        if (lit) { k = LEAN.k; rec.sy = LEAN.s; sy = square ? 1 : LEAN.s; }
        PERSON.cy = cy;
        fitLean(PERSON, LEAN, sy, roomTop, LEAN);
        dx = LEAN.dx; dy = LEAN.dy;
    }
    if (lit) k *= darkRoomK(level, k);
    // Ease the lean 1 px a tick; a first showing or a teleport goes straight there
    if (rec.placed && Math.abs(owner.x - rec.tx) <= TELEPORT_PX && Math.abs(owner.y - rec.ty) <= TELEPORT_PX) {
        dx = rec.dx + Math.sign(dx - rec.dx);
        const up = Math.max(0, Math.min(PERSON_LEAN_Y, cy - roomTop - shadowHeight(CHAR_WIDTH) / 2 - FLOOR_TOP));
        dy = Math.max(-up, rec.dy + Math.sign(dy - rec.dy)) || 0;
    }
    rec.placed = true; rec.tx = owner.x; rec.ty = owner.y;
    rec.img.setPosition(cx + dx, cy + dy).setDepth(shadowDepth(owner)).setAlpha(shadowAlpha(alpha, owner) * k);
    if (lit) rec.img.setScale(1, sy);   // style C only: shorter in a pool
    // What followChar needs between ticks: the offset from the sprite, and where the sprite was
    rec.dx = dx; rec.dy = dy;
    rec.fy = row - owner.y; rec.roomTop = roomTop;   // followChar applies the same floor limit where the sprite is then
    rec.x = owner.x; rec.y = owner.y; rec.depth = owner.depth;
}

/** Every frame: keep a shown shadow under an owner that moved since it was placed. Never shows or hides one. */
function followChar(rec) {
    const o = rec.owner, img = rec.img;
    if (o?._stompLiftPx > 0) { img.setVisible(false); return; }
    if (!img.visible || !alive(o) || o.visible === false && !o.hiddenForPose) return;
    if (o.x === rec.x && o.y === rec.y && o.depth === rec.depth) return;
    img.setPosition(Math.round(o.x) + rec.dx, Math.round(personRow(o.y + rec.fy, rec.roomTop)) + rec.dy).setDepth(shadowDepth(o));
    rec.x = o.x; rec.y = o.y; rec.depth = o.depth;
}

/** A character shadow and its owner, with the fields placeChar fills in. */
const charRec = (owner, img) => ({ owner, img, x: 0, y: 0, depth: 0, dx: 0, dy: 0, fy: 0, roomTop: 0, tx: 0, ty: 0, placed: false, sy: 1 });

/** Listen for the frame's end (after Arcade's copy, see the header) until unfollow or the scene shuts down. */
function follow(state, events) {
    if (!events?.on) return;
    const chars = state.chars;
    const frame = () => {
        for (let i = 0; i < chars.length; i++) followChar(chars[i]);
        if (state.player) followChar(state.player);
    };
    const stop = () => {
        events.off('postupdate', frame);
        events.off('shutdown', stop);
        state.unfollow = null;
    };
    events.on('postupdate', frame);
    events.on('shutdown', stop);
    state.unfollow = stop;
}

export const dropShadowsEffect = {
    label: 'Drop shadows',
    cheap: true,
    build(roomId, cfg, ctx) {
        const room = window.rooms?.[roomId];
        const style = styleOf(cfg);
        let alpha = style === 'lit' ? Math.min(LIT_ALPHA_MAX, alphaOf(cfg) * LIT_STRENGTH) : alphaOf(cfg);
        // Style C on a dark floor: a little stronger (the floor is read once, here; other styles never read it)
        const luma = style === 'lit' && ctx.scene && room ? floorLuma(room, ctx.scene.textures) : null;
        if (luma !== null) alpha = Math.min(LIT_ALPHA_MAX, alpha * darkFloorBoost(luma));
        const state = {
            roomId, room, style, finish: finishOf(), alpha, npcs: cfg?.npcs !== false, props: [], chars: [], player: null, count: 0,
            lights: null, lightSig: null, level: 1, textures: ctx.scene?.textures, roomTop: room?.position?.y || 0, floorLuma: luma,
            unfollow: null, xMin: -Infinity, xMax: Infinity,   // the floor between the side walls, one tile in
        };
        if (room?.map?.widthInPixels > 2 * TILE_SIZE) {
            state.xMin = (room.position?.x || 0) + TILE_SIZE;
            state.xMax = (room.position?.x || 0) + room.map.widthInPixels - TILE_SIZE;
        }
        if (!ctx.scene || !room) return state;
        if (state.npcs) follow(state, ctx.scene.events);
        const objects = room.objects || {};
        const tops = tableTopSet(objects);
        const usesLights = style === 'lit' || state.npcs;
        if (cfg?.props === false) { if (usesLights) relight(state); return state; }
        const roomTop = state.roomTop;
        for (const id in objects) {
            const s = objects[id];
            if (!alive(s) || state.props.length >= PROP_CAP) continue;
            if (!propWantsShadow(s, tops.has(s), cfg?.skip)) continue;
            if (style === 'lit' && lyingFlat(s)) continue;   // an oval under it makes it look as if it floats
            const f = propPlace(s, style, state.textures);
            const reach = f.kind === 'band' ? SHAPED_UP : Math.floor(shadowHeight(f.w) / 2);
            if (f.cy - roomTop - reach < FLOOR_TOP) continue;   // flush with the back wall: the shadow would climb the wall
            const img = makeShadow(ctx, state, f.w, f.cx, f.cy, s, f.kind, f.down);
            if (img) state.props.push({ owner: s, img, x: s.x, y: s.y, depth: s.depth, k: 1 });
        }
        if (usesLights) relight(state);
        return state;
    },
    destroy(roomId, state) {
        state?.unfollow?.();
    },
    /** A setting changed: the game may be paused behind the menu, so swap now, not at the next tick. */
    redraw(rooms) {
        for (const { state, ctx } of rooms.values()) if (state?.room) refinishIfShown(state, ctx);
    },
    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            if (!state?.room) continue;
            const view = ctx.scene?.cameras?.main?.worldView || null;
            const base = state.alpha;
            const lit = state.style === 'lit';
            refinishIfShown(state, ctx);
            // A string compare a tick: the light list is re-read (and style C's props re-placed) only on a change
            if ((lit || state.npcs) && lightSig(window.lightingSystem?.rooms?.get?.(state.roomId)) !== state.lightSig) relight(state);
            const props = state.props;
            for (let i = 0; i < props.length; i++) {
                const p = props[i];
                const o = p.owner;
                const show = alive(o) && o.visible !== false && o.alpha > 0.01;
                p.img.setVisible(show);
                if (!show) continue;
                if (o.x !== p.x || o.y !== p.y || o.depth !== p.depth) {
                    const f = propPlace(o, state.style, state.textures);
                    if (lit) placeLit(state, p, f);
                    else p.img.setPosition(f.cx, f.cy);
                    p.img.setDepth(shadowDepth(o));
                    p.x = o.x; p.y = o.y; p.depth = o.depth;
                }
                p.img.setAlpha(shadowAlpha(base, o) * p.k);
            }
            if (!state.npcs) continue;
            const chars = state.chars;
            for (let i = chars.length - 1; i >= 0; i--) {   // drop shadows whose sprite was destroyed or left the room list
                if (alive(chars[i].owner) && state.room.npcSprites?.includes(chars[i].owner)) continue;
                ctx.untrack(chars[i].img);   // frees its slot under SPRITE_CAP
                chars[i].img.destroy();
                chars.splice(i, 1);
                state.count--;
            }
            const list = state.room.npcSprites;
            if (list) {
                for (let i = 0; i < list.length; i++) {
                    const s = list[i];
                    if (!alive(s) || state.count >= SHADOW_CAP) continue;
                    let rec = null;
                    for (let j = 0; j < chars.length; j++) if (chars[j].owner === s) { rec = chars[j]; break; }
                    if (!rec) {
                        const f = charFootprint(s);
                        const img = makeShadow(ctx, state, f.w, f.cx, f.cy, s);
                        if (!img) continue;
                        rec = charRec(s, img);
                        chars.push(rec);
                    }
                    if (!s.visible || s.alpha <= 0.01 || seatedNpc(s) || npcDown(s)) { rec.img.setVisible(false); rec.placed = false; }
                    else placeChar(rec, s, view, base, state.lights || NO_LIGHTS, lit, state.roomTop, state.level, state.finish === 'checkered');
                }
            }
            // The player's shadow lives in the room the player is in
            const p = window.player;
            const here = window.currentPlayerRoom === state.roomId;
            if (here && alive(p) && state.count < SHADOW_CAP && !state.player) {
                const f = charFootprint(p);
                const img = makeShadow(ctx, state, f.w, f.cx, f.cy, p);
                if (img) state.player = charRec(p, img);
            }
            if (state.player) {
                if (!here || !alive(p) || (p.visible === false && !p.hiddenForPose) || playerHidden()) { state.player.img.setVisible(false); state.player.placed = false; }
                else placeChar(state.player, p, view, base, state.lights || NO_LIGHTS, lit, state.roomTop, state.level, state.finish === 'checkered');
            }
        }
    },
};

registerEffect('dropShadows', dropShadowsEffect);
