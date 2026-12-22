/**
 * dust (slice A4): a few faint one- or two-pixel motes drifting slowly inside a room.
 *
 * Config: `dust: true | { rects, count }`. `rects` are tiles [x, y, w, h] from the room's top-left (like
 * lighting rects); with none the motes use the floor area, taken as the map inset one tile left, right and bottom
 * and two tiles at the top (the back wall). `count` is 4..24 (default 12).
 *
 * Each mote is a pooled ADD image drifting under 6 px/s on integer positions; one that leaves its rect respawns
 * inside it. Alpha twinkles no faster than 0.5 Hz and follows the room's light level when window.lightingSystem
 * exposes one (read only, guarded), else a constant. The motes sit under the light map at LIGHT_DEPTH - 0.3, so
 * the dark still dims them. Dust is not a cheap effect, so Reduced and Off destroy it (the registry); nothing
 * here needs a reduced-motion branch.
 */
import { registerEffect } from './registry.js';
import { LIGHT_DEPTH, TILE_SIZE } from '../../utils/constants.js';

export const DUST_DEPTH = LIGHT_DEPTH - 0.3;
export const MAX_SPEED = 6;               // px/s, per mote (speed along both axes together)
export const MAX_TWINKLE_HZ = 0.5;
const ADD = 1;                            // Phaser.BlendModes.ADD
const AXIS_SPEED = 3.5;                   // per axis, so the diagonal stays under MAX_SPEED
const BASE_ALPHA = 0.45;
const TINT = 0xd8d0c0;
const BIG_SHARE = 0.25;                   // share of motes drawn 2x2

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Mote count from config: 4..24, default 12. */
export function moteCount(cfg) {
    const n = Math.round(Number(isObj(cfg) ? cfg.count : NaN));
    return Number.isFinite(n) ? clamp(n, 4, 24) : 12;
}

/** Room-relative pixel rects for the motes: the listed tile rects clamped to the room, else the floor area. */
export function dustRects(cfg, mapW, mapH) {
    const list = isObj(cfg) && Array.isArray(cfg.rects) ? cfg.rects : null;
    const out = [];
    if (list) {
        for (const r of list) {
            if (out.length >= 8) break;
            if (!Array.isArray(r) || r.length < 4) continue;
            const [x, y, w, h] = r.map(Number);
            if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) continue;
            const px = clamp(x * TILE_SIZE, 0, mapW), py = clamp(y * TILE_SIZE, 0, mapH);
            const pw = clamp((x + w) * TILE_SIZE, 0, mapW) - px, ph = clamp((y + h) * TILE_SIZE, 0, mapH) - py;
            if (pw > 0 && ph > 0) out.push({ x: px, y: py, w: pw, h: ph });
        }
        return out;
    }
    const x = TILE_SIZE, y = 2 * TILE_SIZE, w = mapW - 2 * TILE_SIZE, h = mapH - 3 * TILE_SIZE;
    return w > 0 && h > 0 ? [{ x, y, w, h }] : [];
}

/** Put a mote at a random spot inside `rect` (room-relative px) with a fresh slow drift and twinkle. */
export function spawnMote(m, rect, rnd = Math.random) {
    m.x = rect.x + rnd() * rect.w;
    m.y = rect.y + rnd() * rect.h;
    const sign = () => (rnd() < 0.5 ? -1 : 1);
    m.vx = sign() * (0.8 + rnd() * (AXIS_SPEED - 0.8));
    m.vy = sign() * (0.4 + rnd() * (AXIS_SPEED - 0.4)) * 0.6;   // mostly sideways, a little rise or sink
    m.freq = 0.1 + rnd() * (MAX_TWINKLE_HZ - 0.1);
    m.phase = rnd() * Math.PI * 2;
    return m;
}

/** Advance a mote by dtMs; true when it has left `rect` (the caller respawns it). */
export function stepMote(m, rect, dtMs) {
    m.x += m.vx * dtMs / 1000;
    m.y += m.vy * dtMs / 1000;
    return m.x < rect.x || m.y < rect.y || m.x >= rect.x + rect.w || m.y >= rect.y + rect.h;
}

/** A mote's alpha: base, a slow twinkle (0.65..1.0 of base) and the room's light share (0..1). */
export function moteAlpha(m, timeMs, light = 1) {
    const tw = 0.825 + 0.175 * Math.sin(m.phase + 2 * Math.PI * m.freq * timeMs / 1000);
    return BASE_ALPHA * tw * (0.4 + 0.6 * clamp(light, 0, 1));
}

function lightShare(roomId) {
    const st = window.lightingSystem?.rooms?.get?.(roomId);
    const lv = st?.drawLevel ?? st?.level;
    return Number.isFinite(lv) ? lv : 1;
}

registerEffect('dust', {
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        const room = window.rooms?.[roomId];
        const state = { motes: [], rects: [] };
        if (!scene || !room?.map || !room.position) return state;
        state.rects = dustRects(cfg, room.map.widthInPixels, room.map.heightInPixels);
        if (!state.rects.length) return state;
        const key = ctx.trackTexture(`atmo-dust-${roomId}`);
        if (scene.textures.exists?.(key)) scene.textures.remove(key);   // a leftover from a teardown that missed
        const tex = scene.textures.createCanvas(key, 3, 2);
        const c = tex.getContext();
        c.fillStyle = '#fff';
        c.fillRect(0, 0, 1, 1);           // frame p1: 1x1
        c.fillRect(1, 0, 2, 2);           // frame p2: 2x2
        tex.add('p1', 0, 0, 0, 1, 1);
        tex.add('p2', 0, 1, 0, 2, 2);
        tex.refresh();
        tex.setFilter?.(1);               // NEAREST
        const n = moteCount(cfg);
        for (let i = 0; i < n; i++) {
            const ri = i % state.rects.length;
            const m = spawnMote({ ri }, state.rects[ri]);
            m.spr = scene.add.image(0, 0, key, Math.random() < BIG_SHARE ? 'p2' : 'p1')
                .setOrigin(0, 0).setDepth(DUST_DEPTH).setBlendMode(ADD).setTint(TINT).setAlpha(0);
            if (!ctx.track(m.spr)) break;
            state.motes.push(m);
        }
        return state;
    },

    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            const room = window.rooms?.[ctx.roomId];
            if (!room?.position || !state.motes.length) continue;
            const light = lightShare(ctx.roomId);
            const ox = room.position.x, oy = room.position.y;
            for (const m of state.motes) {
                const rect = state.rects[m.ri];
                if (stepMote(m, rect, dt)) spawnMote(m, rect);
                m.spr.setPosition(Math.round(ox + m.x), Math.round(oy + m.y));
                m.spr.setAlpha(moteAlpha(m, time, light));
            }
        }
    },
});
