/**
 * steam: thin wisps of small pixel clouds rising above kettles, coffee machines, urns, pipes and vents.
 *
 * Config: `steam: true | { props, at, when, strength }`
 *   props     texture-name fragments to steam from (default: kettle, coffee_station, coffee_machine, espresso,
 *             hot_water_boiler, urn); an empty list means none, so only `at` steams
 *   at        extra sources by position, room tiles from the top-left: [[x, y], ...] or [{ x, y, when }, ...]
 *             (pipes and vents painted into the wall art)
 *   when      a globalVars condition ("globalVars.boiler_on === true"): steam only while it holds. On a whole
 *             config it gates every source; on an `at` entry, that source only
 *   strength  the puffs' peak alpha, 0.1..0.8, default 0.65
 *
 * A prop source steams only while its sprite is visible and active, and, when the lighting system gives it an
 * emitter, only while that emitter is on (intensity above 0.01), so a machine switched off by a variant stops.
 * Most props steam from the middle of their top edge; a few have their own spout and drift (SPOUTS): a kettle's
 * steam leaves its lid and spout low and sideways and dies quickly, so it never climbs over a wall boiler hung
 * above it, and a coffee station's starts at the cup under the machine's spout.
 * At most MAX_SOURCES sources and PUFFS_PER_SOURCE puffs each, pooled at build: nothing is made per frame.
 * Puffs sit just above their source in depth and under the light map, so the room's light dims them.
 * steam is not a cheap effect: the registry never builds it at Reduced or Off, or under reduced motion.
 */
import { registerEffect } from './registry.js';
import { evaluateGlobalCondition } from '../../utils/conditional-text.js';
import { makePool, freePuff, startPuff, stepPool, roomLight } from './puff.js';

export const MAX_SOURCES = 4;
export const PUFFS_PER_SOURCE = 4;
export const DEFAULT_PROPS = ['kettle', 'coffee_station', 'coffee_machine', 'espresso', 'hot_water_boiler', 'urn'];
const TILE = 32;
const WHEN_MS = 1000;                      // conditions and switched-off props are re-read about once a second
/**
 * Props with their own steam point and drift, by texture-name fragment: at = [share of width, px from the top]
 * of the source sprite, vx = sideways drift (px/s), rise = share of the usual rise speed, life = share of the
 * usual life.
 */
export const SPOUTS = {
    kettle: { at: [0.3, 2], vx: -7, rise: 0.35, life: 0.5 },
    coffee_station: { at: [0.4, 5], vx: 0, rise: 1, life: 1 },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const condOf = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

export function steamOptions(cfg) {
    const c = isObj(cfg) ? cfg : {};
    const props = Array.isArray(c.props) ? c.props.filter(p => typeof p === 'string' && p).map(p => p.toLowerCase()) : DEFAULT_PROPS;
    const at = [];
    for (const a of Array.isArray(c.at) ? c.at : []) {
        const x = Number(Array.isArray(a) ? a[0] : a?.x), y = Number(Array.isArray(a) ? a[1] : a?.y);
        if (Number.isFinite(x) && Number.isFinite(y)) at.push({ x, y, when: Array.isArray(a) ? null : condOf(a.when) });
    }
    const s = Number(c.strength);
    return { props, at, when: condOf(c.when), strength: Number.isFinite(s) && c.strength !== null ? clamp(s, 0.1, 0.8) : 0.65 };
}

/** Does a texture key name a steaming prop from the list? */
export function steamsFrom(key, props) {
    if (typeof key !== 'string') return false;
    const k = key.toLowerCase();
    return props.some(p => k.includes(p));
}

/** A globalVars condition holds now (no condition: true). */
export function conditionHolds(cond, globalVars = {}) {
    if (!cond) return true;
    try { return evaluateGlobalCondition(cond, globalVars || {}) === true; } catch (e) { return false; }
}

/** The SPOUTS entry for a texture key, or null. */
export function spoutProfile(key) {
    if (typeof key !== 'string') return null;
    const k = key.toLowerCase();
    for (const name in SPOUTS) if (k.includes(name)) return SPOUTS[name];
    return null;
}

/** Where steam leaves a sprite (world px): its SPOUTS point, else the middle of its top edge, a few px down. */
export function spoutOf(s, prof = spoutProfile(s?.texture?.key)) {
    const w = s.displayWidth ?? s.width ?? 0, h = s.displayHeight ?? s.height ?? 0;
    const left = s.x - w * (s.originX ?? 0.5), top = s.y - h * (s.originY ?? 0.5);
    if (prof) return { x: left + w * prof.at[0], y: top + Math.min(prof.at[1], h) };
    return { x: left + w / 2, y: top + Math.min(6, h * 0.2) };
}

/** The steam sources of a room: `at` positions first, then matching prop sprites, up to MAX_SOURCES. */
export function findSources(objects, pos, opts, rnd = Math.random) {
    const out = [];
    for (const a of opts.at) {
        if (out.length >= MAX_SOURCES) break;
        out.push({ x: pos.x + a.x * TILE, y: pos.y + a.y * TILE, spr: null, when: a.when, depth: null, on: true, next: rnd() * 1200 });
    }
    if (opts.props.length) {
        for (const id in objects || {}) {
            if (out.length >= MAX_SOURCES) break;
            const s = objects[id];
            if (!steamsFrom(s?.texture?.key, opts.props)) continue;
            const prof = spoutProfile(s.texture.key);
            const p = spoutOf(s, prof);
            out.push({ x: p.x, y: p.y, spr: s, prof, when: null, depth: null, on: true, next: rnd() * 1200 });
        }
    }
    return out;
}

/** Is a prop source on: its sprite shown, and its lighting emitter (if it has one) lit. */
export function propOn(spr, lightState) {
    if (!spr) return true;
    if (spr.active === false || spr.visible === false) return false;
    const em = lightState?.emitters;
    if (Array.isArray(em)) {
        for (const e of em) if (e?.obj === spr && e.def) return (e.def.intensity ?? 1) > 0.01;
    }
    return true;
}

/** Re-read which sources are on (the config's `when`, each source's own `when`, switched-off props). */
export function refreshSources(state, globalVars, lightState) {
    const all = conditionHolds(state.opts.when, globalVars);
    for (const src of state.sources) src.on = all && conditionHolds(src.when, globalVars) && propOn(src.spr, lightState);
}

/**
 * One puff's start values for a source: a small pixel cloud that rises 10..13 px/s and grows, widens and breaks
 * up over 1.8..2.4 s. Puffs leave a source every 450..800 ms, so they overlap into one thin column, and each
 * takes the source's sway phase plus a step, so the column bends as one wisp rather than each dot wobbling on
 * its own. It shows almost at once (fade-in 0.1 of its life), so it is seen leaving its spout, and holds
 * most of its strength until late (tail 0.5), so the column reads as one. A SPOUTS profile
 * scales the rise and life and adds drift.
 */
export function steamPuff(src, strength, rnd = Math.random) {
    const pr = src.prof || null;
    src.wave = ((src.wave ?? rnd() * Math.PI * 2) + 0.8) % (Math.PI * 2);
    return {
        x: src.x + (rnd() - 0.5) * 2, y: src.y,
        vx: (pr?.vx ?? 0) + (rnd() - 0.5) * 3, vy: -(10 + rnd() * 3) * (pr?.rise ?? 1),
        sway: 2 + rnd(), phase: src.wave,
        life: (1800 + rnd() * 600) * (pr?.life ?? 1), peak: strength, fadeIn: 0.1, tail: 0.5,
        shape: Math.floor(rnd() * 4),
    };
}

export const steamEffect = {
    label: 'Steam',
    cheap: false,
    build(roomId, cfg, ctx) {
        const room = window.rooms?.[roomId];
        const state = { opts: steamOptions(cfg), sources: [], pool: [], acc: WHEN_MS };
        if (!ctx.scene || !room?.position) return state;
        state.sources = findSources(room.objects, room.position, state.opts);
        if (!state.sources.length) return state;
        state.pool = makePool(ctx.scene, ctx, state.sources.length * PUFFS_PER_SOURCE);
        return state;
    },

    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            if (!state?.pool.length) continue;
            state.acc += dt;
            if (state.acc >= WHEN_MS) {
                state.acc = 0;
                refreshSources(state, window.gameState?.globalVariables, window.lightingSystem?.rooms?.get?.(ctx.roomId));
            }
            for (const src of state.sources) {
                if (!src.on) continue;
                src.next -= dt;
                if (src.next > 0) continue;
                src.next = (450 + Math.random() * 350) * (src.prof?.life ?? 1);
                const p = freePuff(state.pool);
                if (!p) continue;
                startPuff(p, steamPuff(src, state.opts.strength));
                const d = src.spr?.depth;
                p.spr.setDepth(Number.isFinite(d) ? d + 0.002 : src.y + 0.002);
            }
            stepPool(state.pool, dt, roomLight(ctx.roomId));   // a source that went off lets its puffs finish
        }
    },
};

registerEffect('steam', steamEffect);
