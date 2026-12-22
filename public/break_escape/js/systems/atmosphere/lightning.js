/**
 * lightning (slice A5): a soft camera flash, one at a time, from one scheduler for the whole game.
 *
 * The registry builds an instance per visible outdoor room with lightning set, but the schedule lives at module
 * level: it runs from update() (no timers), and only while the player is in an outdoor room with lightning set or
 * in a room directly connected to one. Otherwise it idles and the next gap starts when the player comes back.
 * Gap is at least 8 s (scenario default 14-40 s), peak alpha never above 0.2, one flash (rise 120 ms, fall 400 ms,
 * four alpha steps, no repeat), no audio. Lightning is not a cheap effect, so Reduced and reduced motion never
 * build it. One overlay draws at a time (the first live instance hosts it).
 *
 * Scenario: atmosphere.lightning = { gapS: [lo, hi], strength: 0..0.2 }.
 * Test hook: window.__atmoLightning.force() starts one flash on the next update; .alpha() and .flashes() read it.
 */
import { registerEffect, effectConfig } from './registry.js';
import { isOutdoorRoom } from './rain.js';
import { LIGHT_DEPTH } from '../../utils/constants.js';

export const MIN_GAP_S = 8;
export const MAX_STRENGTH = 0.2;
export const DEFAULT_GAP_S = [14, 40];
export const DEFAULT_STRENGTH = 0.12;
export const RISE_MS = 120;
export const FALL_MS = 400;
export const MIN_SPACING_MS = 3000;
const STEPS = 4;
const FLASH_PAD = 128;             // px added to each side of the flash overlay
const STALE_MS = 1000;             // a due time this far gone (tab was hidden) is rescheduled, not fired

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

/** The peak alpha for a config: its strength, never above MAX_STRENGTH. */
export function peakOf(cfg) {
    const s = Number.isFinite(cfg?.strength) ? cfg.strength : DEFAULT_STRENGTH;
    return Math.min(MAX_STRENGTH, Math.max(0, s));
}

/** The gap range in ms from a config, the lower bound held to MIN_GAP_S. */
export function gapRangeMs(cfg) {
    const g = Array.isArray(cfg?.gapS) && cfg.gapS.length >= 2 ? cfg.gapS : DEFAULT_GAP_S;
    const lo = Math.max(MIN_GAP_S, Number(g[0]) || MIN_GAP_S);
    const hi = Math.max(lo, Number(g[1]) || lo);
    return [lo * 1000, hi * 1000];
}

/** Flash alpha at `ms` after the start: rise, fall, quantised to STEPS levels. 0 outside the flash. */
export function envelope(ms, peak) {
    if (!(ms >= 0) || ms >= RISE_MS + FALL_MS) return 0;
    const e = ms < RISE_MS ? ms / RISE_MS : 1 - (ms - RISE_MS) / FALL_MS;
    return peak * Math.round(e * STEPS) / STEPS;
}

/**
 * The config of the lightning the player is entitled to see: the room they are in if it is outdoor with
 * lightning set, else the first directly connected room that is. Null otherwise (the scheduler idles).
 */
export function lightningSource(scenario, roomId) {
    const rooms = scenario?.rooms;
    if (!rooms || !roomId || !rooms[roomId]) return null;
    // The flash is a whole-view light, so a visible neighbour with atmosphere switched off is lit too; that is intended.
    const own = isOutdoorRoom(scenario, roomId) ? effectConfig('lightning', scenario, roomId) : null;
    if (own) return own;
    const conns = rooms[roomId].connections;
    if (!conns || typeof conns !== 'object') return null;
    for (const side in conns) {
        const v = conns[side];
        const list = Array.isArray(v) ? v : [v];
        for (const id of list) {
            if (typeof id !== 'string' || !rooms[id] || !isOutdoorRoom(scenario, id)) continue;
            const cfg = effectConfig('lightning', scenario, id);
            if (cfg) return cfg;
        }
    }
    return null;
}

/** The one schedule. step(time, cfg) is called each update; cfg null means the player may not see lightning now. */
export function createScheduler({ random = mulberry32(0x11f7) } = {}) {
    const s = { nextAt: null, startAt: null, lastStart: -Infinity, peak: 0, flashes: 0, forced: false };
    const begin = (time, cfg) => {
        s.startAt = time; s.lastStart = time; s.peak = peakOf(cfg); s.flashes++;
        const [lo, hi] = gapRangeMs(cfg);
        s.nextAt = time + lo + random() * (hi - lo);
    };
    return {
        state: s,
        random,
        force() { s.forced = true; },
        alpha(time) { return s.startAt === null ? 0 : envelope(time - s.startAt, s.peak); },
        step(time, cfg) {
            if (s.startAt !== null && time - s.startAt >= RISE_MS + FALL_MS) s.startAt = null;
            if (s.startAt !== null) return this.alpha(time);
            if (s.forced && time - s.lastStart >= MIN_SPACING_MS) { s.forced = false; begin(time, cfg); return this.alpha(time); }
            if (!cfg) { s.nextAt = null; return 0; }
            if (s.nextAt === null || time - s.nextAt > STALE_MS) {
                const [lo, hi] = gapRangeMs(cfg);
                s.nextAt = time + lo + random() * (hi - lo);
            } else if (time >= s.nextAt && time - s.lastStart >= MIN_GAP_S * 1000) {
                begin(time, cfg);
            }
            return this.alpha(time);
        },
    };
}

let scheduler = createScheduler();
let live = 0;                       // built instances, for the window hook

/** Inject a seeded random source (tests). Resets the schedule. */
export function setLightningRandom(fn) { scheduler = createScheduler(typeof fn === 'function' ? { random: fn } : {}); }
export const getScheduler = () => scheduler;

function installHook() {
    if (typeof window === 'undefined') return;
    window.__atmoLightning = {
        force: () => scheduler.force(),
        alpha: () => scheduler.alpha(typeof window.game?.time?.now === 'number' ? window.game.time.now : 0),
        flashes: () => scheduler.state.flashes,
        state: () => ({ ...scheduler.state }),
        live: () => live,
    };
}

export const lightningEffect = {
    label: 'Lightning',
    cheap: false,
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        if (!scene || !isOutdoorRoom(ctx.scenario, roomId)) return null;
        const key = ctx.trackTexture(`atmo_lightning_${roomId}`);
        if (!scene.textures.exists(key)) {
            const tex = scene.textures.createCanvas(key, 1, 1);
            const g = tex.getContext();
            g.fillStyle = '#d8e4ff';
            g.fillRect(0, 0, 1, 1);
            tex.refresh();
            tex.setFilter?.(1);
        }
        const img = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(LIGHT_DEPTH + 40)
            .setBlendMode('ADD').setAlpha(0).setVisible(false);
        if (!ctx.track(img)) return null;
        live++;
        installHook();
        return { img, scene };
    },
    update(time, dt, rooms) {
        let host = null;
        let reduced = false;
        let scenario = null;
        for (const { state, ctx } of rooms.values()) {
            if (!state) continue;
            if (ctx.reduced) reduced = true;
            scenario = scenario || ctx.scenario;
            if (!host) host = state; else if (state.img.visible) state.img.setVisible(false);
        }
        if (!host) return;
        const cfg = reduced ? null : lightningSource(scenario, typeof window !== 'undefined' ? window.currentPlayerRoom : null);
        const a = scheduler.step(time, cfg);
        const img = host.img;
        if (a <= 0) { if (img.visible) img.setVisible(false); return; }
        const v = host.scene.cameras?.main?.worldView;
        if (!v) return;
        // Padded on every side: the camera can travel about 117 px in the 520 ms flash at running speed (225 px/s)
        img.setPosition(Math.round(v.x) - FLASH_PAD, Math.round(v.y) - FLASH_PAD)
            .setDisplaySize(Math.ceil(v.width) + 2 * FLASH_PAD, Math.ceil(v.height) + 2 * FLASH_PAD)
            .setAlpha(a).setVisible(true);
    },
    destroy(roomId, state) {
        if (!state) return;
        live = Math.max(0, live - 1);
        if (live > 0) return;
        scheduler.state.startAt = null; scheduler.state.forced = false; scheduler.state.nextAt = null;
        if (typeof window !== 'undefined') delete window.__atmoLightning;
    },
};

registerEffect('lightning', lightningEffect);
