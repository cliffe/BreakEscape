/**
 * coldBreath: in a room marked cold, people and the player let out a small breath now and then (two or three
 * pixel clouds close together, puff.js), from the mouth side they face, each on their own clock so nobody
 * breathes in step.
 *
 * Config: `coldBreath: true | { every, strength }`
 *   every     seconds between one person's breaths, 3..12, default 5 (each breath varies 0.7x..1.3x)
 *   strength  the puff's peak alpha, 0.1..0.7, default 0.45
 *
 * The puff leaves the mouth (a little below the face point) and drifts the way the person
 * faces; it stays where it was breathed out and does not follow them. Side-on it starts just past the face and
 * drifts out, rising slightly. Facing down (towards the camera) a white breath over a white shirt cannot be
 * seen, so it starts beside the chin, to one side, and drifts down and out past the shoulder over the floor; it
 * never covers the eyes. Facing up (away from the camera) it is drawn behind the head. Hidden or knocked-out people do not breathe out.
 * A seated player breathes from the seat sprite (people.js playerFigure).
 * One pool of MAX_PUFFS images per room and the shared puff texture (puff.js), made at build; under the light map,
 * so the dark dims it. Not a cheap effect: never built at Reduced, Off or under reduced motion.
 */
import { registerEffect } from './registry.js';
import { DIRS } from './screen-light.js';
import { npcHidden, npcsIn, playerFigure } from './people.js';
import { makePool, freePuff, startPuff, stepPool, roomLight } from './puff.js';

export const MAX_PUFFS = 6;
export const MAX_PEOPLE = 8;
/** Facing down: px out from the face's middle, px below the face point, drift out and down (px/s). */
export const DOWN_OUT = 7;
export const DOWN_Y = 8;
export const DOWN_VX = 11;
export const DOWN_VY = 9;
/** Clouds per breath (fewer when the pool is short). */
export const CLOUDS = [2, 3];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function breathOptions(cfg) {
    const c = isObj(cfg) ? cfg : {};
    const num = (v, d, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? clamp(Number(v), lo, hi) : d);
    return { every: num(c.every, 5, 3, 12) * 1000, strength: num(c.strength, 0.45, 0.1, 0.7) };
}

/** Where a figure's face is: a little above the sprite's centre (the seat sprite's origin is its corner). */
export const facePoint = (spr) => ({
    x: spr.x + (0.5 - (spr.originX ?? 0.5)) * (spr.displayWidth || 0),
    y: spr.y + (0.5 - (spr.originY ?? 0.5)) * (spr.displayHeight || 0) - (spr.displayHeight || 48) * 0.22,
});

/**
 * Where a breath leaves a figure facing `dir`, and which way it drifts: { x, y, vx, vy, behind }. Facing straight
 * down it leaves beside the chin on `side` (-1 left, 1 right) and drifts down and out past that shoulder.
 */
export function mouthOf(spr, dir, side = 1) {
    const f = DIRS[dir] || DIRS.down;
    const face = facePoint(spr);
    if (f[1] > 0.5 && Math.abs(f[0]) < 0.3) {
        const s = side < 0 ? -1 : 1;
        return { x: face.x + s * DOWN_OUT, y: face.y + DOWN_Y, vx: s * DOWN_VX, vy: DOWN_VY, behind: false };
    }
    return {
        x: face.x + f[0] * 8,
        y: face.y + 5 + Math.max(0, f[1]) * 6,
        vx: f[0] * 12,
        vy: f[1] > 0.5 ? 7 : f[1] * 5 - 3,
        behind: f[1] < -0.5,
    };
}

/** The gap before someone's next breath: `every` varied 0.7x..1.3x. */
export const nextGap = (every, rnd = Math.random) => every * (0.7 + 0.6 * rnd());

function hidden(spr, isPlayer) {
    if (!isPlayer) return npcHidden(spr);
    if (!spr || spr.active === false || spr.visible === false || !(spr.alpha > 0.01)) return true;
    try { return !!(window.playerHealth?.isKO?.() || window.playerIsKnockedOut?.()); } catch (e) { return false; }
}

function directionOf(spr, isPlayer) {
    if (isPlayer) return spr.direction || 'down';
    return window.npcBehaviorManager?.getBehavior?.(spr.npcId)?.direction ?? spr.direction ?? 'down';
}

const npcScratch = [];

/**
 * The people in a room as [sprite, isPlayer] pairs, written into `out` (reused): up to MAX_PEOPLE NPCs who are
 * there now (people.js), and the player when in it.
 */
export function peopleIn(roomId, out) {
    out.length = 0;
    const npcs = npcsIn(roomId, npcScratch);
    for (let i = 0; i < npcs.length && i < MAX_PEOPLE; i++) out.push(npcs[i], false);
    if (window.currentPlayerRoom === roomId && window.player) out.push(window.player, true);
    return out;
}

/**
 * Start one breath for a figure: two or three clouds close together (different shapes, a little apart along the
 * drift, at slightly different speeds so they spread into one small cloud), as many as the pool has free. Returns
 * the first puff, or null.
 */
export function breathe(state, spr, dir, rnd = Math.random) {
    const m = mouthOf(spr, dir, rnd() < 0.5 ? -1 : 1);
    const n = rnd() < 0.5 ? CLOUDS[0] : CLOUDS[1];
    const shape0 = Math.floor(rnd() * 4);
    const d = Number.isFinite(spr.depth) ? spr.depth : m.y;
    const len = Math.hypot(m.vx, m.vy) || 1, ux = m.vx / len, uy = m.vy / len;
    let first = null;
    for (let i = 0; i < n; i++) {
        const p = freePuff(state.pool);
        if (!p) break;
        const k = 0.75 + 0.25 * i + 0.1 * rnd();
        startPuff(p, {
            x: m.x + ux * 2 * i + (rnd() - 0.5) * 2, y: m.y + uy * 2 * i + (i === 1 ? -1 : i === 2 ? 1 : 0),
            vx: m.vx * k, vy: m.vy * k,
            sway: 0.6, phase: rnd() * Math.PI * 2,
            life: 1000 + rnd() * 400, peak: state.opts.strength, shape: (shape0 + i) % 4,
            from: 0, to: 3,
        });
        p.spr.setDepth(m.behind ? d - 0.01 : d + 0.01);
        first = first || p;
    }
    return first;
}

const scratch = [];

export const coldBreathEffect = {
    label: 'Cold breath',
    cheap: false,
    build(roomId, cfg, ctx) {
        const state = { opts: breathOptions(cfg), pool: [], clocks: new Map() };
        if (!ctx.scene || !window.rooms?.[roomId]) return state;
        state.pool = makePool(ctx.scene, ctx, MAX_PUFFS);
        return state;
    },

    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            if (!state?.pool.length) continue;
            const people = peopleIn(ctx.roomId, scratch);
            for (let i = 0; i < people.length; i += 2) {
                const spr = people[i], isPlayer = people[i + 1];
                let left = state.clocks.get(spr);
                // first sight: a random share of a full gap, so people who arrive together are out of step
                if (left === undefined) left = state.opts.every * Math.random();
                left -= dt;
                if (left <= 0) {
                    left = nextGap(state.opts.every);
                    const figure = isPlayer ? playerFigure(spr) : spr;
                    if (!hidden(figure, isPlayer)) breathe(state, figure, directionOf(spr, isPlayer));
                }
                state.clocks.set(spr, left);
            }
            if (state.clocks.size > MAX_PEOPLE * 2) {
                for (const k of state.clocks.keys()) if (!people.includes(k)) state.clocks.delete(k);
            }
            stepPool(state.pool, dt, roomLight(ctx.roomId));
        }
    },
};

registerEffect('coldBreath', coldBreathEffect);
