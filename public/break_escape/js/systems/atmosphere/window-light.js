/**
 * windowLight: a soft, slanted patch of daylight on the floor below each of a room's back-wall windows, striped
 * when the window has blinds, dimming slowly as clouds pass and fading out at night.
 *
 * Config: `windowLight: true | { strength, color, length, blinds, clouds, night, windows }`
 *   strength  0.05..0.7, default 0.35: how bright the patch is at its brightest
 *   color     "#rrggbb", default "#ffe8c4" (warm daylight)
 *   length    tiles the patch reaches down the floor, 1..6, default 3
 *   blinds    true/false: stripe every patch; left out, a window whose texture key has "blinds" in it is striped
 *   clouds    default true: slow passing dims (20 to 60 s apart); held still at Reduced and under reduced motion
 *   night     true, or a globalVars condition ("globalVars.night === true"): the patches fade out over ~2 s
 *   windows   [[x, w], ...] tile spans from the room's left, for windows painted into the wall art (no sprite)
 *
 * Every patch starts at the top of the floor (two tiles below the room's top), never on the wall, and leans to
 * the right as it goes down (the sun is up and to the left).
 *
 * Two layers make it:
 * - The floor patch: one image per window, SCREEN blend, at the depth just above the room's tile layers, so it
 *   lies on the floor under every object and person, and under the light map, which then dims it with the room.
 *   This is what shows in a lit room. The light map multiplies the scene, and an ADD into a map that is already
 *   near white (a lit room's ambient is about 0.79, its lamps take it to 1) clips at 1, so light added there
 *   barely brightens anything. SCREEN on the scene keeps a pale floor from blowing out: it lifts a dark carpet
 *   by about `alpha` of the way to the patch colour and a pale floor by much less.
 * - The light-map stamp (registry light hook, ADD), at MAP_SHARE of the strength: in a dim room there is room in
 *   the map, so the daylight also falls on whoever stands in it.
 * The texture is made once per window size for the whole game (kept when the room goes, so coming back makes
 * nothing), one texel per world pixel, so stripes stay crisp; no texture is made inside the light-map batch.
 * A stamp cut by a side wall uses a frame of that texture. A painted span's patch waits for its room's tile
 * layers to show. A room where none were found is searched again about once a
 * second, for objects placed later. Per frame it only sets each image's alpha.
 */
import { registerEffect } from './registry.js';
import { daylightDepth, OBJECT_ABOVE_BOTTOM } from './floor-depths.js';
import { evaluateGlobalCondition } from '../../utils/conditional-text.js';

export const BACK_WALL_PX = 64;
const WALL_REACH_PX = 80;                  // a window whose bottom is this close to the room top is on the back wall
export const SPREAD = 1.15;                // the patch widens from the window's width to this much at its far end
export const SLANT = 0.35;                 // the far end sits this share of the patch's length to the right
export const EDGE = 8;                     // texels of soft edge kept clear round the patch inside its texture
export const SLAT_PX = 6;                  // blinds: one slat's light and shadow, in world px
export const MAP_SHARE = 0.5;              // the light-map stamp's share of the strength
export const SLAT_SHADE = 0.5;             // blinds: how much a slat's shadow takes out near the window
export const CORE = 0.25;                  // the patch's sides are this much dimmer than its middle
const MAX_WINDOWS = 8;
const NIGHT_CHECK_MS = 1000;
const SEARCH_MS = 1000;
const FADE_MS = 2000;
const DEFAULTS = { strength: 0.35, color: 0xffe8c4, length: 3, clouds: true };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function parseColor(v, dflt) {
    if (typeof v === 'number' && Number.isFinite(v)) return v & 0xffffff;
    if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return parseInt(v.replace('#', ''), 16);
    return dflt;
}

/** Resolved options from the scenario config (true or an object). */
export function windowLightOptions(cfg) {
    const c = isObj(cfg) ? cfg : {};
    const num = (v, d, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? clamp(Number(v), lo, hi) : d);
    const spans = Array.isArray(c.windows)
        ? c.windows.filter(s => Array.isArray(s) && s.length >= 2 && s.every(Number.isFinite) && s[1] > 0).slice(0, MAX_WINDOWS)
        : [];
    return {
        strength: num(c.strength, DEFAULTS.strength, 0.05, 0.7),
        color: parseColor(c.color, DEFAULTS.color),
        length: num(c.length, DEFAULTS.length, 1, 6),
        blinds: typeof c.blinds === 'boolean' ? c.blinds : null,
        clouds: c.clouds !== false,
        night: c.night === true || (typeof c.night === 'string' && c.night.trim() !== '') ? c.night : false,
        spans,
    };
}

/** Is it night for this option: true, or a globalVars condition that holds now. */
export function isNight(night, globalVars = {}) {
    if (night === true) return true;
    if (typeof night !== 'string') return false;
    try { return evaluateGlobalCondition(night, globalVars || {}) === true; } catch (e) { return false; }
}

/**
 * The patch's size in texels (= world px) for a window `w` px wide and a patch `len` px long:
 * { tw, th, w, len, slant, left } where `left` is how far the texture's left edge sits left of the window's.
 */
export function patchGeometry(w, len) {
    const slant = Math.round(len * SLANT);
    const grow = (w * (SPREAD - 1)) / 2;
    const left = Math.ceil(grow) + EDGE;
    return { tw: Math.ceil(w * SPREAD + slant) + 2 * EDGE, th: Math.round(len), w, len, slant, left };
}

/**
 * The patch's alpha at texel (i, j), 0..1. A parallelogram: the window's width at the top, SPREAD times it at
 * the bottom, its middle moving `slant` px right from top to bottom. Soft at the sides (from 2 px at the window
 * to 9 px at the far end) and a little dimmer towards them than in the middle (CORE), a short soft top edge,
 * brightest over the first fifth and fading out down the floor. Blinds cut crisp slat shadows across it (two px
 * in every SLAT_PX), stronger near the window. No dithering.
 */
export function patchAlpha(i, j, g, blinds = false) {
    const x = i + 0.5, y = j + 0.5;
    const v = y / g.th;
    const centre = g.left + g.w / 2 + g.slant * v;
    const half = 0.5 * g.w * (1 + (SPREAD - 1) * v);
    const soft = 2 + 7 * v;
    const dx = Math.abs(x - centre);
    const across = (1 - smooth(half - soft, half + soft, dx)) * (1 - CORE * smooth(0, half, dx));
    const down = smooth(0, 4, y) * (1 - smooth(0.2, 1, v));
    let k = across * down;
    if (blinds && (j % SLAT_PX) < 2) k *= 1 - SLAT_SHADE * (1 - 0.6 * v);
    return clamp(k, 0, 1);
}

/** RGBA pixels for a patch texture (white, alpha from patchAlpha). */
export function patchPixels(g, blinds = false) {
    const out = new Uint8ClampedArray(g.tw * g.th * 4);
    for (let j = 0; j < g.th; j++) {
        for (let i = 0; i < g.tw; i++) {
            const o = (j * g.tw + i) * 4;
            out[o] = 255; out[o + 1] = 255; out[o + 2] = 255;
            out[o + 3] = Math.round(255 * patchAlpha(i, j, g, blinds));
        }
    }
    return out;
}

function hash01(n) {
    let x = (n | 0) ^ 0x9e3779b9;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
}

export const CLOUD_SLOT_MS = 40000;
/**
 * Daylight share under passing clouds at time t, 0.55..1. Each 40 s slot may hold one cloud (seeded per room),
 * 8 to 16 s long, dimming by 0.15..0.45 on a smooth bump, so the light changes slowly (no flashes) and clouds come
 * roughly 20 to 60 s apart. Deterministic: the same room and time give the same value.
 */
export function cloudFactor(tMs, seed = 0) {
    const t = Math.max(0, tMs || 0);
    const k = Math.floor(t / CLOUD_SLOT_MS);
    const r = (n) => hash01(seed * 7919 + k * 31 + n);
    if (r(1) > 0.75) return 1;                                   // a clear slot
    const dur = 8000 + r(2) * 8000;
    const start = r(3) * (CLOUD_SLOT_MS - dur);
    const local = t - k * CLOUD_SLOT_MS - start;
    if (local <= 0 || local >= dur) return 1;
    const bump = Math.sin(Math.PI * local / dur);
    return 1 - (0.15 + 0.3 * r(4)) * bump * bump;
}

function seedOf(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0;
    return h;
}

const textureKeyOf = (s) => s?.texture?.key || null;

/**
 * Back-wall windows of a room as world-px rects { x, y, w, blinds }: x and w are the window's own span, y is the
 * top of the floor below it. `objects` is room.objects; `pos` the room's top-left.
 */
export function findWindows(objects, pos, opts) {
    const out = [];
    const floorTop = pos.y + BACK_WALL_PX;
    for (const s of opts.spans) {
        out.push({ x: pos.x + s[0] * 32, y: floorTop, w: s[1] * 32, blinds: opts.blinds ?? false, spr: null });
    }
    for (const id in objects || {}) {
        if (out.length >= MAX_WINDOWS) break;
        const s = objects[id];
        const key = textureKeyOf(s);
        if (!key || !/window/i.test(key) || /rain/i.test(key)) continue;
        const w = s.displayWidth ?? s.width, h = s.displayHeight ?? s.height;
        if (!(w > 0) || !(h > 0)) continue;
        const left = s.x - w * (s.originX ?? 0.5), bottom = s.y - h * (s.originY ?? 0.5) + h;
        if (bottom - pos.y > WALL_REACH_PX) continue;
        out.push({ x: left, y: floorTop, w, blinds: opts.blinds ?? /blind/i.test(key), spr: s });
    }
    return out;
}

/**
 * The depth for the floor patch (order: floor-depths.js): just above the room's highest tile layer (the floor, walls and painted room
 * art), which is still below every object (an object sits at its bottom + 0.5, and nothing stands above the
 * floor's top edge). Without layers, the depth those layers have (room top + 2 tiles + 0.4).
 */
export function floorPatchDepth(room) {
    const top = (room?.position?.y ?? 0) + BACK_WALL_PX;
    let best = -Infinity;
    for (const k in room?.layers || {}) {
        const d = room.layers[k]?.depth;
        if (Number.isFinite(d) && d < top + OBJECT_ABOVE_BOTTOM && d > best) best = d;
    }
    return daylightDepth(top, best);
}

function makeTexture(scene, key, g, blinds) {
    if (scene.textures.exists?.(key)) return key;
    const tex = scene.textures.createCanvas(key, g.tw, g.th);
    if (!tex) return null;
    const c = tex.getContext();
    const img = c.createImageData(g.tw, g.th);
    img.data.set(patchPixels(g, blinds));
    c.putImageData(img, 0, 0);
    tex.refresh();
    return key;
}

/**
 * The part of a patch texture that lies inside its room, so a window near a side wall never lights the room
 * next door: { x, w } in texels, for an image whose left edge is at world `left` and `tw` texels wide, in a room
 * spanning roomLeft..roomRight. w is 0 when none of it is inside.
 */
export function cropInRoom(left, tw, roomLeft, roomRight) {
    const x = clamp(Math.ceil(roomLeft - left), 0, tw);
    const end = clamp(Math.floor(roomRight - left), 0, tw);
    return { x, w: Math.max(0, end - x) };
}

/** A frame of the patch texture holding only its part inside the room, for the light-map stamp. */
function cropFrame(scene, key, crop, th) {
    const tex = scene.textures.get?.(key);
    if (!tex?.add) return null;
    const name = `in-${crop.x}-${crop.w}`;
    if (!tex.has(name)) tex.add(name, 0, crop.x, 0, crop.w, th);
    return name;
}

/** Has the room been shown (any tile layer visible)? A room with no layers counts as shown. */
function roomShown(roomId) {
    const layers = window.rooms?.[roomId]?.layers;
    let any = false;
    for (const k in layers || {}) {
        if (layers[k]?.visible !== false) return true;
        any = true;
    }
    return !any;
}

/** Is a window's patch out of sight: its sprite hidden or gone, or for a painted span, its room not shown? */
const windowHidden = (w, roomId) => (w.spr ? w.spr.active === false || w.spr.visible === false : !roomShown(roomId));

/** Find the room's windows, make their textures and floor images. Never called from the light pass. */
function prepare(state, ctx) {
    const room = window.rooms?.[ctx.roomId];
    const scene = ctx.scene;
    if (!room?.position || !scene?.textures?.createCanvas) return;
    const len = state.opts.length * 32;
    const roomW = room.map?.widthInPixels;
    // A window or span whose own width lies wholly outside the room (a span past a narrow room's right wall) is
    // dropped here, so neither its floor image nor its light-map stamp lands in the room next door.
    state.roomId = ctx.roomId;
    state.windows = findWindows(room.objects, room.position, state.opts).filter((w) => {
        w.g = patchGeometry(w.w, len);
        w.crop = Number.isFinite(roomW) ? cropInRoom(w.x - w.g.left, w.g.tw, room.position.x, room.position.x + roomW) : { x: 0, w: w.g.tw };
        return w.crop.w > 0 && (!Number.isFinite(roomW) || (w.x < room.position.x + roomW && w.x + w.w > room.position.x));
    });
    if (!state.windows.length) return;
    const depth = floorPatchDepth(room);
    const screen = globalThis.Phaser?.BlendModes?.SCREEN ?? 3;
    for (const w of state.windows) {
        w.key = makeTexture(scene, `atmo-winlight-${w.blinds ? 'b' : 'p'}-${w.g.w}x${w.g.th}`, w.g, w.blinds);
        w.img = null;
        w.frame = w.key && w.crop.w < w.g.tw ? cropFrame(scene, w.key, w.crop, w.g.th) : null;
        if (!w.key || !scene.add?.image) continue;
        const left = w.x - w.g.left;
        const crop = w.crop;
        const img = scene.add.image(left, w.y, w.key).setOrigin(0, 0).setDepth(depth)
            .setBlendMode(screen).setTint(state.opts.color).setAlpha(0).setVisible(false);
        if (crop.w < w.g.tw) img.setCrop?.(crop.x, 0, crop.w, w.g.th);
        if (ctx.track(img)) w.img = img;
    }
}

/** The patch alpha for a room state now: strength x night fade x cloud. */
const alphaOf = (state) => state.opts.strength * state.level * state.cloud;

export const windowLightEffect = {
    label: 'Window daylight',
    cheap: true,
    build(roomId, cfg, ctx) {
        const opts = windowLightOptions(cfg);
        const night = isNight(opts.night, window.gameState?.globalVariables);
        const state = { opts, seed: seedOf(roomId), windows: [], searchAcc: 0, level: night ? 0 : 1, night, nightAcc: 0, cloud: 1 };
        if (ctx) prepare(state, ctx);
        return state;
    },

    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            if (!state) continue;
            if (!state.windows.length && (state.searchAcc += dt) >= SEARCH_MS) {
                state.searchAcc = 0;
                prepare(state, ctx);
            }
            state.nightAcc += dt;
            if (state.opts.night && state.nightAcc >= NIGHT_CHECK_MS) {
                state.nightAcc = 0;
                state.night = isNight(state.opts.night, window.gameState?.globalVariables);
            }
            const target = state.night ? 0 : 1;
            if (state.level !== target) {
                const step = dt / FADE_MS;
                state.level = target > state.level ? Math.min(target, state.level + step) : Math.max(target, state.level - step);
            }
            state.cloud = state.opts.clouds && !ctx.reduced ? cloudFactor(time, state.seed) : 1;
            const a = alphaOf(state);
            for (const w of state.windows) {
                if (!w.img) continue;
                // A window sprite hidden (its room not yet seen, or taken away) takes its patch with it
                const on = a > 0.004 && !windowHidden(w, ctx.roomId);
                w.img.setVisible(on);
                if (on) w.img.setAlpha(a);
            }
        }
    },

    light(state, api) {
        if (!state?.windows.length || state.level <= 0.004) return;
        const alpha = alphaOf(state) * MAP_SHARE;
        for (let i = 0; i < state.windows.length; i++) {
            const w = state.windows[i];
            if (!w.key || windowHidden(w, state.roomId)) continue;
            if (w.frame) api.image(w.key, w.x - w.g.left + w.crop.x, w.y, 1, 1, state.opts.color, alpha, w.frame);
            else api.image(w.key, w.x - w.g.left, w.y, 1, 1, state.opts.color, alpha);
        }
    },
};

registerEffect('windowLight', windowLightEffect);
