/**
 * fogParallax (slice A4): extra fog layers over a room's own fog rects, each shifting a few pixels against the
 * camera so the fog reads as sitting at different depths.
 *
 * Source rects are the room's `lighting.fog.rects` (tiles). A fog block with no `rects` means the whole room.
 * A room with no `lighting.fog` block gets no layers: there is no fog to give depth to, and this effect never
 * invents any. Config: `fogParallax: true | { layers: 1..3 }` (default 2).
 *
 * Each layer is one TileSprite the size of its rect, scrolled through `tilePosition`, so the fog stays inside the
 * rect (and so inside its room) however far the camera pans. A layer's offset is
 * (camera scroll - scroll at build) * (k - 1), clamped to plus or minus MAX_OFFSET px. Depth is LIGHT_DEPTH - 0.4,
 * just over the stock fog (LIGHT_DEPTH - 0.5) and under the light map. Textures are generated per room
 * (3 alpha steps with an ordered dither), nothing is allocated per frame, and the drift stops when ctx.reduced.
 */
import { registerEffect } from './registry.js';
import { LIGHT_DEPTH, TILE_SIZE } from '../../utils/constants.js';

export const MAX_OFFSET = 6;              // px a layer may sit from where it started
export const FOG_PARALLAX_DEPTH = LIGHT_DEPTH - 0.4;
export const TEX_W = 64;
export const TEX_H = 32;
const RECT_MAX = 8;
const LAYER_K = [null, [0.85], [0.9, 0.8], [0.92, 0.85, 0.78]];   // index = layer count
const DRIFT_PX_S = 1.5;                   // layer 0; deeper layers add 0.8 each
const DEFAULT_COLOR = 0x9ab8d8;
const DEFAULT_ALPHA = 0.18;
const LAYER_ALPHA_K = 0.7;                // a layer's share of the stock fog alpha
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

/** A layer's offset on one axis: (scroll - anchor) * (k - 1), clamped to plus or minus MAX_OFFSET. */
export function layerOffset(scroll, anchor, k) {
    return clamp((scroll - anchor) * (k - 1), -MAX_OFFSET, MAX_OFFSET);
}

/**
 * Pixel rects (room-relative) from a lighting `fog` block, the way lighting.js reads them: tiles [x, y, w, h]
 * clamped to the room, at most 8; no `rects` list means the whole room; no fog block means none.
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

/**
 * RGBA bytes of one fog tile: a few soft blobs that wrap at the edges (so the tile repeats without a seam),
 * quantised to 3 alpha steps with a 2x2 ordered dither. White, so the sprite's tint sets the colour.
 */
export function fogTilePixels(seed, w = TEX_W, h = TEX_H) {
    const px = new Uint8ClampedArray(w * h * 4);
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
            const level = clamp(Math.floor(clamp(v, 0, 1) * 3 + (BAYER[(y & 1) * 2 + (x & 1)] / 4 - 0.375)), 0, 3);
            const i = (y * w + x) * 4;
            px[i] = px[i + 1] = px[i + 2] = 255;
            px[i + 3] = Math.round(level / 3 * 255);
        }
    }
    return px;
}

function makeTexture(scene, key, seed) {
    const tex = scene.textures.createCanvas(key, TEX_W, TEX_H);
    const ctx = tex.getContext();
    const img = ctx.createImageData(TEX_W, TEX_H);
    img.data.set(fogTilePixels(seed));
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter?.(1);                   // NEAREST
    return key;
}

registerEffect('fogParallax', {
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        const room = window.rooms?.[roomId];
        const fogBlock = ctx.scenario?.rooms?.[roomId]?.lighting?.fog;
        const state = { layers: [], anchorX: 0, anchorY: 0, still: false, rects: [] };
        if (!scene || !room?.map || !room.position || !isObj(fogBlock)) return state;
        const rects = fogRectsFor(fogBlock, room.map.widthInPixels, room.map.heightInPixels);
        const n = layerCount(cfg);
        const ks = layerFactors(n);
        const cam = scene.cameras.main;
        state.anchorX = cam.scrollX; state.anchorY = cam.scrollY;
        const tint = parseColor(fogBlock.color, DEFAULT_COLOR);
        const alpha = clamp(Number.isFinite(Number(fogBlock.alpha)) ? Number(fogBlock.alpha) : DEFAULT_ALPHA, 0, 0.5) * LAYER_ALPHA_K;
        for (let i = 0; i < n; i++) {
            const key = ctx.trackTexture(`atmo-fog-${roomId}-${i}`);
            makeTexture(scene, key, i + 1);
            for (const r of rects) {
                const x = Math.round(room.position.x + r.x), y = Math.round(room.position.y + r.y);
                const spr = scene.add.tileSprite(x, y, r.w, r.h, key).setOrigin(0, 0).setDepth(FOG_PARALLAX_DEPTH).setTint(tint).setAlpha(alpha);
                if (!ctx.track(spr)) continue;
                state.layers.push({ spr, k: ks[i], drift: 0, speed: DRIFT_PX_S + 0.8 * i, offX: 0, offY: 0, x, y, w: r.w, h: r.h });
            }
        }
        return state;
    },

    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            const still = ctx.reduced;
            const cam = ctx.scene?.cameras?.main;
            if (!cam || !state.layers.length) continue;
            const view = cam.worldView;
            for (const L of state.layers) {
                const seen = L.x < view.right && L.y < view.bottom && L.x + L.w > view.x && L.y + L.h > view.y;
                if (L.spr.visible !== seen) L.spr.setVisible(seen);
                if (!seen) continue;
                if (!still) L.drift = (L.drift + L.speed * dt / 1000) % TEX_W;
                L.offX = layerOffset(cam.scrollX, state.anchorX, L.k);
                L.offY = layerOffset(cam.scrollY, state.anchorY, L.k);
                L.spr.tilePositionX = Math.round(L.drift - L.offX);
                L.spr.tilePositionY = Math.round(-L.offY);
            }
        }
    },
});
