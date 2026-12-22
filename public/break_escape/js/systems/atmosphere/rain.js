/**
 * rain (slice A5): pooled diagonal streaks that fall inside an outdoor room's own rectangle, plus optional spray
 * splashes at the room's water edges. Built only for rooms that are outdoor (an `outdoor` block with open sides,
 * as systems/outdoor-rooms.js reads it) and have rain set, so a roofed room beside the quay stays dry and an open
 * join never lets a streak cross into its neighbour: every streak respawns before it leaves its own room's rect,
 * and keeps off the wall strips that a neighbouring room is drawn over (rainRect).
 *
 * Scenario: atmosphere.rain = { intensity: 0..1 (default 0.5), spray: bool }; spray splashes sit on the
 * waterLap edges (tile units x, y, w) of the same room. Rain is not a cheap effect, so Reduced and reduced motion
 * (which caps the level at Reduced) never build it. Sprites are pooled at build; update() allocates nothing.
 */
import { registerEffect, effectConfig } from './registry.js';
import { openSidesOf, openJoinPair, BACK_WALL_ROWS } from '../outdoor-rooms.js';
import { LIGHT_DEPTH } from '../../utils/constants.js';

export const STREAK_POOL = 60;
export const SPLASH_POOL = 20;
export const STREAK_W = 3;
export const STREAK_H = 6;
const TILE = 32;
const FALL = 300;                  // px per second down
const DRIFT = -150;                // px per second sideways (a 1:2 slant, matching the streak art)
const DROP = 0.5;                  // how far a streak falls, as a share of the room's height
const SPLASH_LIFE = 320;           // ms

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

let rand = mulberry32(0x5a17);
/** Inject the random source (a seeded generator in tests). */
export function setRainRandom(fn) { rand = typeof fn === 'function' ? fn : mulberry32(0x5a17); }

/** True when the scenario room is outdoor: it has an outdoor block with at least one open side. */
export function isOutdoorRoom(scenario, roomId) {
    return openSidesOf(scenario?.rooms?.[roomId]).size > 0;
}

/** The world rect { x, y, w, h } of a loaded room, or null. */
export function roomRect(room) {
    if (!room?.position || !room.map) return null;
    return { x: room.position.x, y: room.position.y, w: room.map.widthInPixels, h: room.map.heightInPixels };
}

/**
 * The part of a room's rect that rain falls in. A side wall column is the neighbour's art or the dark past the
 * edge, so it stays dry unless that side is an open join. At the foot, a room to the south is drawn over the
 * last two rows, and with no room there a closed side keeps its one wall row dry. The back wall is the room's own.
 */
export function rainRect(scenario, roomId, rect) {
    const rooms = scenario?.rooms;
    const joined = (side) => !!openJoinPair(rooms, roomId, side);
    const west = joined('west') ? 0 : TILE;
    const east = joined('east') ? 0 : TILE;
    let south = 0;
    if (!joined('south')) {
        if (rooms?.[roomId]?.connections?.south) south = BACK_WALL_ROWS * TILE;
        else if (!openSidesOf(rooms?.[roomId]).has('south')) south = TILE;
    }
    return { x: rect.x + west, y: rect.y, w: rect.w - west - east, h: rect.h - south };
}

/** Water rects (world px) from the room's waterLap edges, clamped inside the room rect. */
export function waterRects(cfg, rect) {
    const out = [];
    const edges = Array.isArray(cfg?.edges) ? cfg.edges : [];
    for (const e of edges) {
        if (!e || !(e.w > 0)) continue;
        const vertical = e.side === 'w' || e.side === 'e';
        // w and e edges are a one-tile-wide column, h tiles long (default 1); n and s are one tile deep
        const left = vertical && e.side === 'e' ? e.x + e.w - 1 : e.x;
        const right = vertical ? left + 1 : e.x + e.w;
        const x0 = Math.max(rect.x, rect.x + left * TILE);
        const y0 = Math.max(rect.y, rect.y + e.y * TILE);
        const x1 = Math.min(rect.x + rect.w, rect.x + right * TILE);
        const y1 = Math.min(rect.y + rect.h, vertical ? rect.y + (e.y + (e.h > 0 ? e.h : 1)) * TILE : y0 + TILE);
        if (x1 > x0 && y1 > y0) out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
    return out;
}

/** How many streaks an intensity asks for (1 to the pool cap). */
export function streakCount(intensity) {
    const i = Number.isFinite(intensity) ? Math.min(1, Math.max(0, intensity)) : 0.5;
    return Math.min(STREAK_POOL, Math.max(1, Math.round(STREAK_POOL * i)));
}

function makeTextures(scene, ctx, roomId) {
    const streakKey = ctx.trackTexture(`atmo_rain_streak_${roomId}`);
    if (!scene.textures.exists(streakKey)) {
        const tex = scene.textures.createCanvas(streakKey, STREAK_W, STREAK_H);
        const g = tex.getContext();
        g.fillStyle = '#ffffff';
        g.fillRect(2, 0, 1, 2);
        g.fillRect(1, 2, 1, 2);
        g.fillRect(0, 4, 1, 2);
        tex.refresh();
        tex.setFilter?.(1);
    }
    const splashKey = ctx.trackTexture(`atmo_rain_splash_${roomId}`);
    if (!scene.textures.exists(splashKey)) {
        const tex = scene.textures.createCanvas(splashKey, 4, 2);
        const g = tex.getContext();
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, 1, 1);
        g.fillRect(3, 0, 1, 1);
        g.fillRect(1, 1, 2, 1);
        tex.refresh();
        tex.setFilter?.(1);
    }
    return { streakKey, splashKey };
}

function respawn(s, i, rect, fresh) {
    // Every streak falls the same distance from an evenly spread start, and the starts run past the top and right edges
    // by one fall, so the rain is as dense at the foot of the room as at the top and the leftward slant thins no side.
    // A streak outside the rect stays hidden until it falls in (inRect).
    const drop = rect.h * DROP;
    s.x[i] = rect.x + rand() * (rect.w + drop * (-DRIFT / FALL));
    s.y[i] = rect.y - drop + rand() * (rect.h + drop);
    s.land[i] = Math.min(s.y[i] + drop, rect.y + rect.h);
    if (fresh) {                   // at build, streaks are already part way down
        const fallen = rand() * drop;
        s.y[i] += fallen;
        s.x[i] += fallen * (DRIFT / FALL);
    }
}

/** True when the whole streak, at its drawn (rounded) position, is inside the rect. */
function inRect(s, i, r) {
    const x = Math.round(s.x[i]);
    const y = Math.round(s.y[i]);
    return x >= r.x && x + STREAK_W <= r.x + r.w && y >= r.y && y + STREAK_H <= r.y + r.h;
}

function placeSplash(s, i) {
    const w = s.water[Math.floor(rand() * s.water.length)];
    s.sx[i] = w.x + Math.floor(rand() * Math.max(1, w.w - 4));
    s.sy[i] = w.y + Math.floor(rand() * Math.max(1, w.h - 2));
}

export const rainEffect = {
    label: 'Rain and spray',
    cheap: false,
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        if (!scene || !isOutdoorRoom(ctx.scenario, roomId)) return null;
        const rect = roomRect(typeof window !== 'undefined' ? window.rooms?.[roomId] : null);
        if (!rect) return null;
        const keys = makeTextures(scene, ctx, roomId);
        const depth = LIGHT_DEPTH + 10;
        const n = streakCount(cfg?.intensity);
        const s = { rect: rainRect(ctx.scenario, roomId, rect), n, sprites: [], x: new Float32Array(n), y: new Float32Array(n), land: new Float32Array(n), splashes: [], water: [], age: null, sx: null, sy: null };
        for (let i = 0; i < n; i++) {
            respawn(s, i, s.rect, true);
            const spr = scene.add.image(Math.round(s.x[i]), Math.round(s.y[i]), keys.streakKey)
                .setOrigin(0, 0).setDepth(depth).setBlendMode('ADD').setAlpha(0.35).setVisible(inRect(s, i, s.rect));
            if (!ctx.track(spr)) break;
            s.sprites.push(spr);
        }
        if (cfg?.spray === true) {
            const water = waterRects(effectConfig('waterLap', ctx.scenario, roomId), rect);
            if (water.length) {
                s.water = water;
                s.age = new Float32Array(SPLASH_POOL);
                s.sx = new Float32Array(SPLASH_POOL);
                s.sy = new Float32Array(SPLASH_POOL);
                for (let i = 0; i < SPLASH_POOL; i++) {
                    s.age[i] = -rand() * SPLASH_LIFE * 2;
                    placeSplash(s, i);
                    const spr = scene.add.image(s.sx[i], s.sy[i], keys.splashKey)
                        .setOrigin(0, 0).setDepth(depth).setBlendMode('ADD').setAlpha(0).setVisible(false);
                    if (!ctx.track(spr)) break;
                    s.splashes.push(spr);
                }
            }
        }
        return s;
    },
    update(time, dt, rooms) {
        const dtS = Math.min(dt, 100) / 1000;
        for (const { state: s } of rooms.values()) {
            if (!s) continue;
            const r = s.rect;
            for (let i = 0; i < s.sprites.length; i++) {
                s.y[i] += FALL * dtS;
                s.x[i] += DRIFT * dtS;
                if (s.y[i] >= s.land[i] - STREAK_H || s.x[i] < r.x) respawn(s, i, r, false);
                const spr = s.sprites[i];
                const inside = inRect(s, i, r);
                if (spr.visible !== inside) spr.setVisible(inside);
                spr.setPosition(Math.round(s.x[i]), Math.round(s.y[i]));
            }
            for (let i = 0; i < s.splashes.length; i++) {
                let a = (s.age[i] += dt);
                const spr = s.splashes[i];
                if (a < 0) { if (spr.visible) spr.setVisible(false); continue; }
                if (a >= SPLASH_LIFE) {
                    placeSplash(s, i);
                    s.age[i] = a = -rand() * SPLASH_LIFE;
                    spr.setVisible(false);
                    continue;
                }
                spr.setPosition(s.sx[i], s.sy[i]).setAlpha(a < SPLASH_LIFE / 2 ? 0.6 : 0.3).setVisible(true);
            }
        }
    },
};

registerEffect('rain', rainEffect);
