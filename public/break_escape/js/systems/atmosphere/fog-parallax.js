/**
 * fogParallax (slice A4): extra fog layers over a room's own fog rects, each shifting a few pixels against the
 * camera so the fog reads as sitting at different depths.
 *
 * Source rects are the fog of the room's resolved lighting (resolveRoomLighting, so a lighting variant's fog counts
 * and a flip of the variant rebuilds the layers). `rects` are tiles; a fog block with no `rects` means the whole
 * room. A room with no fog block gets no layers: there is no fog to give depth to, and this effect never invents
 * any. Config: `fogParallax: true | { layers: 1..3 }` (default 2).
 *
 * Each layer is one Image per rect, baked at the rect's size plus PAD px on every side (a repeating 3-step dithered
 * blob pattern). Edges of a rect that sit inside the room fade out over FEATHER px; edges on the room's wall stay
 * full. The image moves by the layer's offset and is cropped back to the rect each tick, so the fog never crosses
 * its rect or its room, whatever the offset. A layer's offset maps the camera's whole travel past the room (from the
 * room just entering view to just leaving it) onto plus or minus its amplitude, at most MAX_OFFSET px, deepest layer
 * largest. Depth is LIGHT_DEPTH - 0.4, just over the stock fog (LIGHT_DEPTH - 0.5) and under the light map.
 * All layers together add at most TOTAL_ALPHA_CAP of opacity at their densest pixel. Nothing is allocated per tick.
 */
import { registerEffect } from './registry.js';
import { resolveRoomLighting } from '../lighting.js';
import { LIGHT_DEPTH, TILE_SIZE } from '../../utils/constants.js';

export const MAX_OFFSET = 6;              // px a layer may sit from its rest position
export const PAD = MAX_OFFSET;
export const FEATHER = 24;                // px over which a soft edge fades out
export const TOTAL_ALPHA_CAP = 0.25;      // all layers' combined opacity at the densest pixel
export const FOG_PARALLAX_DEPTH = LIGHT_DEPTH - 0.4;
export const TEX_W = 64;
export const TEX_H = 32;
const RECT_MAX = 8;
const LAYER_K = [null, [0.85], [0.9, 0.8], [0.92, 0.85, 0.78]];   // index = layer count; 1 - k scales the amplitude
const DEFAULT_COLOR = 0x9ab8d8;
const DEFAULT_ALPHA = 0.18;
const LAYER_ALPHA_K = 0.7;                // a layer's share of the stock fog alpha, before the cap
const VARIANT_CHECK_MS = 500;
const BAYER = [0, 2, 3, 1];               // 2x2 ordered dither

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Layer count from config: 1..3, default 2. */
export function layerCount(cfg) {
    const n = Math.round(Number(isObj(cfg) ? cfg.layers : NaN));
    return Number.isFinite(n) ? clamp(n, 1, 3) : 2;
}

/** Parallax factor of each layer (nearer 1 moves less against the camera). */
export function layerFactors(n) { return LAYER_K[clamp(n | 0, 1, 3)]; }

/** Offset amplitude of each layer in px: the deepest layer gets MAX_OFFSET, the others in proportion to 1 - k. */
export function layerAmps(n) {
    const ks = layerFactors(n);
    const deep = 1 - Math.min(...ks);
    return ks.map(k => MAX_OFFSET * (1 - k) / deep);
}

/**
 * A layer's offset on one axis. The camera's scroll runs from `lo` (room just entering view) to `hi` (just leaving),
 * and maps onto +amp .. -amp (the scroll goes up, the fog goes the other way), so it never saturates part way.
 */
export function layerOffset(scroll, lo, hi, amp) {
    if (!(hi > lo)) return 0;
    const t = clamp((scroll - lo) / (hi - lo), 0, 1);
    return clamp((1 - 2 * t) * amp, -MAX_OFFSET, MAX_OFFSET);
}

/** Opacity of one layer: its share of the stock alpha, held so that n layers together stay under TOTAL_ALPHA_CAP. */
export function layerAlpha(stockAlpha, n) {
    const share = clamp(stockAlpha, 0, 0.5) * LAYER_ALPHA_K;
    return Math.min(share, 1 - Math.pow(1 - TOTAL_ALPHA_CAP, 1 / n));
}

/** The opacity n layers of `alpha` composite to at their densest pixel. */
export function totalAlpha(alpha, n) { return 1 - Math.pow(1 - alpha, n); }

/**
 * Pixel rects (room-relative) from a fog block, the way lighting.js reads them: tiles [x, y, w, h] clamped to the
 * room, at most 8; no `rects` list means the whole room; no fog block means none.
 */
export function fogRectsFor(fogBlock, mapW, mapH) {
    if (!isObj(fogBlock)) return [];
    const list = fogBlock.rects;
    if (!Array.isArray(list)) return [{ x: 0, y: 0, w: mapW, h: mapH }];
    const out = [];
    for (const r of list) {
        if (out.length >= RECT_MAX) break;
        if (!Array.isArray(r) || r.length < 4) continue;
        const [x, y, w, h] = r.map(Number);
        if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) continue;
        const px = clamp(x * TILE_SIZE, 0, mapW), py = clamp(y * TILE_SIZE, 0, mapH);
        const pw = clamp((x + w) * TILE_SIZE, 0, mapW) - px, ph = clamp((y + h) * TILE_SIZE, 0, mapH) - py;
        if (pw > 0 && ph > 0) out.push({ x: px, y: py, w: pw, h: ph });
    }
    return out;
}

function parseColor(v, fallback) {
    if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) return parseInt(v.slice(1), 16);
    return Number.isFinite(v) ? v : fallback;
}

/** Density 0..3 of one repeating fog tile: a few blobs that wrap at the edges, in 3 steps with an ordered dither. */
export function fogTileLevels(seed, w = TEX_W, h = TEX_H) {
    const out = new Uint8Array(w * h);
    const blobs = [];
    let s = (seed * 2654435761 + 12345) >>> 0;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 3; i++) blobs.push({ x: rnd() * w, y: rnd() * h, rx: w * (0.18 + rnd() * 0.12), ry: h * (0.25 + rnd() * 0.15) });
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let v = 0;
            for (const b of blobs) {
                const dx = Math.min(Math.abs(x - b.x), w - Math.abs(x - b.x)) / b.rx;
                const dy = Math.min(Math.abs(y - b.y), h - Math.abs(y - b.y)) / b.ry;
                v = Math.max(v, 1 - Math.hypot(dx, dy));
            }
            out[y * w + x] = clamp(Math.floor(clamp(v, 0, 1) * 3 + (BAYER[(y & 1) * 2 + (x & 1)] / 4 - 0.375)), 0, 3);
        }
    }
    return out;
}

/**
 * RGBA bytes (white, the tint sets the colour) for one rect of w x h px, drawn (w + 2 PAD) x (h + 2 PAD) so the
 * image can move by its offset and still be cropped back to the rect. `hard` says which sides sit on the room's wall
 * ({ l, r, t, b }): those stay full right to the edge; the others fade to nothing over FEATHER px, in the same
 * 3 dithered steps. Native pixels, no scaling.
 */
export function fogRectPixels(seed, w, h, hard = {}) {
    const W = w + 2 * PAD, H = h + 2 * PAD;
    const tile = fogTileLevels(seed);
    const px = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) {
        const ry = y - PAD;
        for (let x = 0; x < W; x++) {
            const rx = x - PAD;
            let k = 1;
            if (!hard.l) k = Math.min(k, rx / FEATHER);
            if (!hard.r) k = Math.min(k, (w - 1 - rx) / FEATHER);
            if (!hard.t) k = Math.min(k, ry / FEATHER);
            if (!hard.b) k = Math.min(k, (h - 1 - ry) / FEATHER);
            k = clamp(k, 0, 1);
            const base = tile[(((ry % TEX_H) + TEX_H) % TEX_H) * TEX_W + (((rx % TEX_W) + TEX_W) % TEX_W)];
            const level = k <= 0 ? 0 : clamp(Math.floor(base * k + (BAYER[(y & 1) * 2 + (x & 1)] / 4 - 0.375) * (k < 1 ? 1 : 0)), 0, 3);
            const i = (y * W + x) * 4;
            px[i] = px[i + 1] = px[i + 2] = 255;
            px[i + 3] = Math.round(level / 3 * 255);
        }
    }
    return px;
}

function makeTexture(scene, key, seed, w, h, hard) {
    const tm = scene.textures;
    if (tm.exists?.(key)) tm.remove(key);   // a leftover from a teardown that missed
    const W = w + 2 * PAD, H = h + 2 * PAD;
    const tex = tm.createCanvas(key, W, H);
    const c = tex.getContext();
    const img = c.createImageData(W, H);
    img.data.set(fogRectPixels(seed, w, h, hard));
    c.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter?.(1);                     // NEAREST
    return key;
}

function resolvedFog(roomId, scenario) {
    const block = scenario?.rooms?.[roomId]?.lighting;
    if (!block) return { fog: null, index: -1 };
    const { cfg, index } = resolveRoomLighting(block, window.gameState?.globalVariables || {});
    return { fog: cfg.fog, index };
}

function destroyLayers(scene, state) {
    for (const L of state.layers) { try { L.spr.destroy(); } catch (e) { /* gone */ } }
    state.layers.length = 0;
    for (const k of state.keys) { try { if (scene.textures?.exists?.(k)) scene.textures.remove(k); } catch (e) { /* gone */ } }
    state.keys.length = 0;
}

function buildLayers(roomId, cfg, ctx, state, fogBlock) {
    const scene = ctx.scene;
    const room = window.rooms?.[roomId];
    if (!scene || !room?.map || !isObj(fogBlock)) return;
    const mapW = room.map.widthInPixels, mapH = room.map.heightInPixels;
    const rects = fogRectsFor(fogBlock, mapW, mapH);
    const n = layerCount(cfg);
    const ks = layerFactors(n);
    const amps = layerAmps(n);
    const tint = parseColor(fogBlock.color, DEFAULT_COLOR);
    const alpha = layerAlpha(Number.isFinite(Number(fogBlock.alpha)) ? Number(fogBlock.alpha) : DEFAULT_ALPHA, n);
    for (let i = 0; i < n; i++) {
        rects.forEach((r, ri) => {
            const hard = { l: r.x <= 0, r: r.x + r.w >= mapW, t: r.y <= 0, b: r.y + r.h >= mapH };
            const key = ctx.trackTexture(`atmo-fog-${roomId}-${i}-${ri}`);
            state.keys.push(key);
            makeTexture(scene, key, i + 1, r.w, r.h, hard);
            const spr = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(FOG_PARALLAX_DEPTH).setTint(tint).setAlpha(alpha);
            if (!ctx.track(spr)) return;
            state.layers.push({ spr, k: ks[i], amp: amps[i], offX: 0, offY: 0, rx: r.x, ry: r.y, w: r.w, h: r.h, lastX: NaN, lastY: NaN });
        });
    }
}

registerEffect('fogParallax', {
    build(roomId, cfg, ctx) {
        const state = { layers: [], keys: [], variant: -1, sinceCheck: 0 };
        const { fog, index } = resolvedFog(roomId, ctx.scenario);
        state.variant = index;
        buildLayers(roomId, cfg, ctx, state, fog);
        return state;
    },

    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            const scene = ctx.scene;
            const cam = scene?.cameras?.main;
            const room = window.rooms?.[ctx.roomId];
            if (!cam || !room?.position || !room.map) continue;
            state.sinceCheck += dt;
            if (state.sinceCheck >= VARIANT_CHECK_MS) {
                state.sinceCheck = 0;
                const { fog, index } = resolvedFog(ctx.roomId, ctx.scenario);
                if (index !== state.variant) {
                    state.variant = index;
                    destroyLayers(scene, state);
                    buildLayers(ctx.roomId, ctx.cfg, ctx, state, fog);
                }
            }
            if (!state.layers.length) continue;
            const view = cam.worldView;
            const vw = view.right - view.x, vh = view.bottom - view.y;
            const ox = room.position.x, oy = room.position.y;
            const loX = ox - vw, hiX = ox + room.map.widthInPixels;
            const loY = oy - vh, hiY = oy + room.map.heightInPixels;
            for (const L of state.layers) {
                const x = ox + L.rx, y = oy + L.ry;
                const seen = x < view.right && y < view.bottom && x + L.w > view.x && y + L.h > view.y;
                if (L.spr.visible !== seen) L.spr.setVisible(seen);
                if (!seen) continue;
                L.offX = layerOffset(cam.scrollX, loX, hiX, L.amp);
                L.offY = layerOffset(cam.scrollY, loY, hiY, L.amp);
                const ix = Math.round(L.offX), iy = Math.round(L.offY);
                const px = x - PAD + ix, py = y - PAD + iy;   // frame origin; the crop below lands exactly on the rect
                if (px === L.lastX && py === L.lastY) continue;
                L.lastX = px; L.lastY = py;
                L.spr.setPosition(px, py);
                L.spr.setCrop(PAD - ix, PAD - iy, L.w, L.h);   // the rect stays put in the world; the pattern slides inside it
            }
        }
    },
});
