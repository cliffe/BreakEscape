/**
 * glimpse: a moment the player may or may not have seen. A dark shape (the top rows of any atlas frame) shows at a
 * water line, sinks under it, and a pale ring opens where it went. About 1.6 s, no text, nothing to click; nothing
 * is stored or synced unless it has the seenGlobal / missedGlobal pair (below). Run by the `glimpse` action (apply-actions.js calls window.glimpse.play), usually from a
 * scenario timer whose setGlobal makes it once per game.
 *
 * action: { type: 'glimpse', room, texture, frame, tint ('#rrggbb'), alpha (0.1-1), showPx (4-80, rows above the
 *           line at the start), edgeY (tiles from the room's top: the water line), xFromPlayer (tiles, from the
 *           player's x when it starts), xRange ([min, max] tiles from the room's left), fadeMs, sinkMs, ripple (bool),
 *           settleMs (0-3000, default 500: the pause after the last cover closes), sound (a SoundManager key;
 *           leave it out for none), seenGlobal, missedGlobal (optional, a pair of global names) }
 *
 * seenGlobal / missedGlobal: when it ends, exactly one is set true (through global-writer.js, so it syncs as a
 * small delta): seenGlobal when the shape was drawn inside the visible band (above the HUD strip) for at least
 * GLIMPSE.seenMs, missedGlobal on every other ending (never shown, held too long, the player left, a value it
 * cannot use, another glimpse busy). Once either is true neither is written again, so a mission's job that waits
 * on them always completes, once. A room's cameraLook can run a glimpse inside the look (playNow, below).
 *
 * When asked, it waits (polling every 200 ms, for at most 15 s) until nothing covers the game (a minigame or chat,
 * the Mission Brief, a dialog, a full-screen card, the tutorial prompt, the session overlay), settleMs after the last
 * cover closes (a paused scene, as under the game menu, is a cover too), and until the shape (not its ring) is on
 * screen above the HUD strip. While it plays, info toasts wait (expectPanelWithin); the player is never held. The player leaving `room` ends it for good, at
 * any point; so does the scene shutting down. It never locks controls. It still plays under prefers-reduced-motion:
 * the motion is a crop of a few dozen pixels, with no shake and no camera move.
 *
 * The maths is in small pure functions (glimpseDepth, glimpseSpot, glimpseFrameTop, glimpseCropRows,
 * glimpseRipple, glimpseVisibleBand, glimpseOnScreen) so the tests cover them without Phaser.
 */
import { roomLayerDepths } from '../utils/room-stacking.js';
import { LIGHT_DEPTH } from '../utils/constants.js';
import { writeGlobal } from './global-writer.js';

const TILE = 32;
// The water overlay's lift over the room's 'other' tile layer (systems/atmosphere/water-lap.js DEPTH_ABOVE_ROOM;
// not imported, so this module pulls in no effect registry). The glimpse sits just over it.
const WATER_ABOVE_ROOM = 0.05;
const ABOVE_WATER = 0.01;

export const GLIMPSE = Object.freeze({
    pollMs: 200,
    maxWaitMs: 15000,
    settleMs: Object.freeze({ min: 0, max: 3000, dflt: 500 }),
    quickPollMs: 50,     // the poll under a cover when settleMs is shorter than pollMs
    marginPx: 12,        // the shape must be this far inside the visible band, top and sides
    bottomMarginPx: 4,   // less at the bottom: it starts as a player heading north is about to lose sight of it
    seenMs: 300,         // drawn on screen this long (ms) counts as seen (seenGlobal)
    seenStepMs: 100,     // the most one frame adds to that: a hidden tab stops frames while the clock runs on
    alpha: Object.freeze({ min: 0.1, max: 1, dflt: 0.85 }),
    showPx: Object.freeze({ min: 4, max: 80, dflt: 36 }),
    fadeMs: Object.freeze({ min: 0, max: 1000, dflt: 250 }),
    sinkMs: Object.freeze({ min: 300, max: 4000, dflt: 1050 }),
    xFromPlayer: Object.freeze({ min: -10, max: 10, dflt: 5 }),
    ripple: Object.freeze({ atFrac: 0.62, ms: 700, w0: 6, w1: 26, a0: 0.5, color: 0xcfe3ea }),
    tint: 0x0b1418
});

// ---- pure maths --------------------------------------------------------------------------------------------------

/** Depth: just over the room's water overlay, under people (feet-y depths) and always under the light map. */
export function glimpseDepth(widthTiles, position) {
    const d = roomLayerDepths(widthTiles, position).other + WATER_ABOVE_ROOM + ABOVE_WATER;
    return Math.min(d, LIGHT_DEPTH - 1);
}

/**
 * Where it shows, in world px: x is the player's x plus xFromPlayer tiles, clamped to xRange tiles of the room;
 * lineY is the water line (edgeY tiles below the room's top). Whole pixels.
 */
export function glimpseSpot({ roomX, roomY, playerX, xFromPlayer, xRange, edgeY }) {
    const [lo, hi] = Array.isArray(xRange) && xRange.length === 2 ? xRange : [-Infinity, Infinity];
    const tx = Math.min(hi, Math.max(lo, (playerX - roomX) / TILE + xFromPlayer));
    return { x: Math.round(roomX + tx * TILE), lineY: Math.round(roomY + edgeY * TILE) };
}

/** The frame's top y at t ms after it starts: showPx above the line through the fade, then eased down to the line. */
export function glimpseFrameTop(t, lineY, showPx, fadeMs, sinkMs) {
    const k = Math.min(1, Math.max(0, (t - fadeMs) / sinkMs));
    const eased = k * k * (3 - 2 * k);   // smoothstep: a slow start, a slow last inch
    return Math.round(lineY - showPx + showPx * eased);
}

/** Rows of the frame drawn: those above the line, never one below it, never more than the frame has. */
export function glimpseCropRows(frameTop, lineY, frameH) {
    return Math.max(0, Math.min(frameH, Math.floor(lineY - frameTop)));
}

/** The ring at t ms (null before it opens or after it fades): width and alpha, height a third of the width. */
export function glimpseRipple(t, fadeMs, sinkMs, spec = GLIMPSE.ripple) {
    const at = fadeMs + sinkMs * spec.atFrac;
    if (t < at || t >= at + spec.ms) return null;
    const k = (t - at) / spec.ms;
    const w = Math.round(spec.w0 + (spec.w1 - spec.w0) * k);
    return { w, h: Math.max(2, Math.round(w / 3)), alpha: spec.a0 * (1 - k) };
}

/** Total length in ms: the sink, or the ring's end if that is later. */
export function glimpseTotalMs(fadeMs, sinkMs, ripple, spec = GLIMPSE.ripple) {
    const sink = fadeMs + sinkMs;
    return ripple ? Math.max(sink, fadeMs + sinkMs * spec.atFrac + spec.ms) : sink;
}

/**
 * The part of the world the player can see, in world px: the camera's worldView, cut off at the top of the HUD
 * strip (#inventory-container) when that sits over the canvas. hudTop and canvasRect are client (CSS) px.
 */
export function glimpseVisibleBand(worldView, canvasRect, hudTop) {
    const band = { x0: worldView.x, y0: worldView.y, x1: worldView.x + worldView.width, y1: worldView.y + worldView.height };
    if (canvasRect && canvasRect.height > 0 && Number.isFinite(hudTop)) {
        const cut = worldView.y + (hudTop - canvasRect.top) * (worldView.height / canvasRect.height);
        band.y1 = Math.min(band.y1, cut);
    }
    return band;
}

/**
 * The outcome pair of a glimpse: { seen, missed } global names, or null when it has none or they are unusable
 * (missing, not strings, or the same name, which would set both).
 */
export function glimpseOutcomePair(action) {
    const s = action?.seenGlobal, m = action?.missedGlobal;
    if (typeof s !== 'string' || !s || typeof m !== 'string' || !m || s === m) return null;
    return { seen: s, missed: m };
}

/**
 * Sets one of the pair true (seen or missed), unless either is already true. get(name) reads a global, set(name,
 * value) writes it. Returns the name written, or null.
 */
export function settleGlimpseOutcome(pair, seen, get, set) {
    if (!pair) return null;
    if (get(pair.seen) === true || get(pair.missed) === true) return null;
    const name = seen ? pair.seen : pair.missed;
    set(name, true);
    return name;
}

/** True when the rect (world px) lies inside the band, margin px in from the top and sides, bottom px from below. */
export function glimpseOnScreen(rect, band, margin = GLIMPSE.marginPx, bottom = GLIMPSE.bottomMarginPx) {
    return rect.x0 >= band.x0 + margin && rect.x1 <= band.x1 - margin &&
        rect.y0 >= band.y0 + margin && rect.y1 <= band.y1 - bottom;
}

// ---- runtime -----------------------------------------------------------------------------------------------------

const warned = new Set();
function warnOnce(key, msg) {
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(`[glimpse] ${msg}`);
}

function clampNum(action, k, spec) {
    const v = action[k];
    if (v === undefined || v === null) return spec.dflt;
    if (typeof v !== 'number' || !Number.isFinite(v)) { warnOnce(`nan:${k}`, `'${k}' is not a number; using ${spec.dflt}`); return spec.dflt; }
    if (v < spec.min || v > spec.max) warnOnce(`range:${k}`, `'${k}' ${v} is outside ${spec.min} to ${spec.max}; clamped`);
    return Math.min(spec.max, Math.max(spec.min, v));
}

/** Why it cannot play now (null when it can). The same covers screen_shake waits for, plus the Mission Brief. */
function defaultBlockedBy() {
    if (window.missionBriefPending === true) return 'brief';
    const cur = window.MinigameFramework?.currentMinigame;
    if (cur && !cur._ending) return 'minigame';
    if (window.breakEscapeSessionOverlayShowing) return 'session';
    if (window.isVmContextActive?.()) return 'vm';
    if ((window.openModalCount?.() || 0) > 0 || window.gameConfirmOpen?.()) return 'modal';
    const doc = typeof document !== 'undefined' ? document : null;
    if (doc?.hidden) return 'hidden';
    if (doc?.querySelector?.('.game-menu-overlay.visible')) return 'menu';
    if (doc?.querySelector?.('.game-confirm-overlay, .rite-overlay')) return 'dialog';
    if (doc?.querySelector?.('.tutorial-prompt-overlay, .tutorial-overlay')) return 'tutorial';
    for (const id of ['laptop-popup', 'lab-popup']) {
        const display = doc?.getElementById?.(id)?.style?.display;
        if (display && display !== 'none') return 'popup';
    }
    for (const el of doc?.querySelectorAll?.('[data-blocks-ring]') || []) {
        const shown = typeof el.getClientRects === 'function' ? el.getClientRects().length > 0 : true;
        if (el.isConnected && shown) return 'screen';
    }
    return null;
}

function defaultBand(scene) {
    const cam = scene?.cameras?.main;
    if (!cam?.worldView) return null;
    let canvasRect = null, hudTop = NaN;
    try {
        canvasRect = scene.game?.canvas?.getBoundingClientRect?.() || null;
        const hud = typeof document !== 'undefined' ? document.getElementById('inventory-container') : null;
        const r = hud?.getBoundingClientRect?.();
        if (r && r.height > 0) hudTop = r.top;
    } catch (e) { /* no DOM: the camera's view alone */ }
    return glimpseVisibleBand(cam.worldView, canvasRect, hudTop);
}

function defaultEnv(scene) {
    return {
        scene,
        now: () => Date.now(),
        setTimeout: (fn, ms) => setTimeout(fn, ms),
        clearTimeout: (id) => clearTimeout(id),
        room: () => window.currentPlayerRoom,
        rooms: () => window.rooms || {},
        player: () => window.player,
        blockedBy: defaultBlockedBy,
        band: () => defaultBand(scene),
        playSound: (key) => window.soundManager?.play?.(key),
        // Holds info and success toasts for ms (systems/notifications.js); it does not stop or slow the player.
        expectPanel: (ms) => window.expectPanelWithin?.(ms),
        getGlobal: (name) => window.gameState?.globalVariables?.[name],
        setGlobal: (name, value) => writeGlobal(name, value)
    };
}

/**
 * The glimpse player for one scene. play(action) returns what happened, for tests: 'held' (waiting), 'bad' (a value
 * it cannot use; nothing plays) or 'busy' (one is already held or playing). Never throws.
 */
export function createGlimpse(scene, envOverrides = {}) {
    const env = { ...defaultEnv(scene), ...envOverrides };
    let pending = null;   // { cfg, requestedAt, waited, readyAt, timer }
    let live = null;      // { cfg, startedAt, sprite, ring, sound, onUpdate }
    let onShutdown = null; // hooked from play() to end(), so a held glimpse dies with its scene too
    let lastResult = null;

    // The pair's outcome (standalone) or the owner's callback (a cameraLook's glimpse, which settles it itself).
    const outcome = (cfg, seen, why, onEnd) => {
        if (onEnd) { try { onEnd(seen, why); } catch (e) { /* the owner's */ } return; }
        try { settleGlimpseOutcome(cfg?.pair, seen, env.getGlobal, env.setGlobal); } catch (e) { console.warn('[glimpse] outcome failed:', e); }
    };

    const end = (why) => {
        if (pending?.timer != null) { try { env.clearTimeout(pending.timer); } catch (e) { /* gone */ } }
        const held = pending;
        pending = null;
        if (onShutdown) {
            try { env.scene?.events?.off?.('shutdown', onShutdown); } catch (e) { /* gone */ }
            onShutdown = null;
        }
        if (live) {
            const l = live;
            live = null;
            try { env.scene?.events?.off?.('update', l.onUpdate); } catch (e) { /* gone */ }
            try { l.sprite?.destroy?.(); } catch (e) { /* gone */ }
            try { l.ring?.destroy?.(); } catch (e) { /* gone */ }
            try { l.sound?.stop?.(); } catch (e) { /* gone */ }
            outcome(l.cfg, l.visibleMs >= GLIMPSE.seenMs, why, l.onEnd);
        } else if (held) {
            outcome(held.cfg, false, why, null);
        }
        lastResult = why;
        if (why !== 'done') console.log(`[glimpse] ended: ${why}`);
    };

    // A scene with no sys.isActive (a test double) counts as running; no scene at all does not.
    const sceneAlive = () => {
        const sc = env.scene;
        if (!sc) return false;
        return typeof sc.sys?.isActive === 'function' ? sc.sys.isActive() === true : true;
    };

    const where = (cfg) => {
        const room = env.rooms()?.[cfg.room];
        const p = env.player();
        if (!room?.position || !p) return null;
        const spot = glimpseSpot({ roomX: room.position.x, roomY: room.position.y, playerX: p.x, xFromPlayer: cfg.xFromPlayer, xRange: cfg.xRange, edgeY: cfg.edgeY });
        const half = cfg.frameW / 2;
        // The shape alone: the ring below the line must not put the start off.
        const rect = { x0: spot.x - half, x1: spot.x + half, y0: spot.lineY - cfg.showPx, y1: spot.lineY };
        return { spot, rect, room };
    };

    const start = (cfg, w, onEnd = null) => {
        const sc = env.scene;
        const top = glimpseFrameTop(0, w.spot.lineY, cfg.showPx, cfg.fadeMs, cfg.sinkMs);
        const sprite = sc.add.sprite(w.spot.x, top, cfg.texture, cfg.frame).setOrigin(0.5, 0);
        sprite.setTint?.(cfg.tint);
        sprite.setAlpha(0);
        const depth = glimpseDepth(w.room.map?.width ?? 0, w.room.position);
        sprite.setDepth(depth);
        sprite.setCrop?.(0, 0, cfg.frameW, glimpseCropRows(top, w.spot.lineY, cfg.frameH));
        const ring = cfg.ripple ? sc.add.graphics().setDepth(depth) : null;
        let sound = null;
        if (cfg.sound) { try { sound = env.playSound(cfg.sound) || null; } catch (e) { warnOnce('sound', `sound '${cfg.sound}' failed`); } }
        live = { cfg, spot: w.spot, startedAt: env.now(), sprite, ring, sound, onUpdate: null, onEnd, visibleMs: 0, lastT: 0 };
        live.onUpdate = () => step();
        sc.events?.on?.('update', live.onUpdate);
        try { env.expectPanel(glimpseTotalMs(cfg.fadeMs, cfg.sinkMs, cfg.ripple)); } catch (e) { /* toasts only */ }
        lastResult = 'playing';
        console.log(`[glimpse] playing in ${cfg.room} at (${w.spot.x}, ${w.spot.lineY})`);
    };

    // One frame of a playing glimpse (the scene's update event; tests call it through stepForTest).
    const step = () => {
        const l = live;
        if (!l) return;
        if (env.room() !== l.cfg.room) { end('left room'); return; }
        const t = env.now() - l.startedAt;
        const c = l.cfg;
        if (t >= glimpseTotalMs(c.fadeMs, c.sinkMs, c.ripple)) { end('done'); return; }
        const top = glimpseFrameTop(t, l.spot.lineY, c.showPx, c.fadeMs, c.sinkMs);
        const rows = glimpseCropRows(top, l.spot.lineY, c.frameH);
        l.sprite.setY(top);
        l.sprite.setCrop?.(0, 0, c.frameW, rows);
        const alpha = rows > 0 ? c.alpha * (c.fadeMs > 0 ? Math.min(1, t / c.fadeMs) : 1) : 0;
        l.sprite.setAlpha(alpha);
        // Seen: time the shape was drawn inside the visible band (its drawn rows, at its spot).
        if (alpha > 0) {
            let band = null;
            try { band = env.band(); } catch (e) { /* none */ }
            const half = c.frameW / 2;
            if (band && glimpseOnScreen({ x0: l.spot.x - half, x1: l.spot.x + half, y0: top, y1: l.spot.lineY }, band)) l.visibleMs += Math.min(GLIMPSE.seenStepMs, Math.max(0, t - l.lastT));
        }
        l.lastT = t;
        if (l.ring) {
            l.ring.clear();
            const r = glimpseRipple(t, c.fadeMs, c.sinkMs);
            if (r) {
                l.ring.lineStyle(1, GLIMPSE.ripple.color, r.alpha);
                l.ring.strokeEllipse(l.spot.x, l.spot.lineY + 1, r.w, r.h);
            }
        }
    };

    const tick = () => {
        const p = pending;
        if (!p) return;
        p.timer = null;
        const now = env.now();
        // A paused scene (game menu, preferences, rite screen) is not gone: sys.isActive is false then, so ask first.
        const paused = env.scene?.sys?.isPaused?.() === true;
        if (!paused && !sceneAlive()) { end('scene gone'); return; }
        if (env.room() !== p.cfg.room) { end('left room'); return; }
        if (now - p.requestedAt > GLIMPSE.maxWaitMs) { end(`held over ${GLIMPSE.maxWaitMs} ms`); return; }
        const again = (ms = GLIMPSE.pollMs) => { p.timer = env.setTimeout(tick, ms); };
        const blocker = paused ? 'paused' : env.blockedBy();
        if (blocker) {
            p.waited = true;
            p.readyAt = null;
            again(p.cfg.settleMs < GLIMPSE.pollMs ? GLIMPSE.quickPollMs : GLIMPSE.pollMs);
            return;
        }
        if (p.waited && p.readyAt == null) p.readyAt = now + p.cfg.settleMs;
        if (p.readyAt != null && now < p.readyAt) { again(Math.min(GLIMPSE.pollMs, p.readyAt - now)); return; }
        const w = where(p.cfg);
        const band = env.band();
        if (!w || !band || !glimpseOnScreen(w.rect, band)) { again(); return; }   // off screen: keep waiting
        pending = null;
        try { start(p.cfg, w); } catch (e) { console.warn('[glimpse] could not start:', e); end('failed'); }
    };

    // The action made safe: a cfg, or null (a value it cannot use; warned once).
    const parse = (action) => {
        if (typeof action.room !== 'string' || !action.room) { warnOnce('room', "'room' is required"); return null; }
        if (typeof action.texture !== 'string' || !action.texture) { warnOnce('texture', "'texture' is required"); return null; }
        const edgeY = Number(action.edgeY);
        if (!Number.isFinite(edgeY)) { warnOnce('edgeY', "'edgeY' (tiles) is required"); return null; }
        const tex = env.scene?.textures;
        if (!tex?.exists?.(action.texture)) { warnOnce(`tex:${action.texture}`, `texture '${action.texture}' is not loaded; nothing plays`); return null; }
        const frame = action.frame ?? undefined;
        const f = tex.getFrame?.(action.texture, frame);
        // Phaser's getFrame answers a missing name with the texture's first frame, so ask the texture too.
        if (frame !== undefined && (!f || tex.get?.(action.texture)?.has?.(frame) === false)) { warnOnce(`frame:${action.texture}:${frame}`, `frame '${frame}' is not in '${action.texture}'; nothing plays`); return null; }
        const tintStr = typeof action.tint === 'string' && /^#[0-9a-fA-F]{6}$/.test(action.tint) ? action.tint : null;
        if (action.tint != null && !tintStr) warnOnce('tint', `'tint' must be '#rrggbb'; using the default`);
        let xRange = null;
        if (Array.isArray(action.xRange) && action.xRange.length === 2 && action.xRange.every(Number.isFinite) && action.xRange[0] <= action.xRange[1]) xRange = action.xRange.slice();
        else if (action.xRange != null) warnOnce('xRange', "'xRange' must be [min, max] tiles; not clamped");
        const frameW = f?.realWidth ?? f?.width ?? 80;
        const frameH = f?.realHeight ?? f?.height ?? 80;
        const cfg = {
            room: action.room, texture: action.texture, frame, edgeY, xRange, frameW, frameH,
            tint: tintStr ? parseInt(tintStr.slice(1), 16) : GLIMPSE.tint,
            alpha: clampNum(action, 'alpha', GLIMPSE.alpha),
            showPx: Math.min(frameH, Math.round(clampNum(action, 'showPx', GLIMPSE.showPx))),
            fadeMs: Math.round(clampNum(action, 'fadeMs', GLIMPSE.fadeMs)),
            sinkMs: Math.round(clampNum(action, 'sinkMs', GLIMPSE.sinkMs)),
            settleMs: Math.round(clampNum(action, 'settleMs', GLIMPSE.settleMs)),
            xFromPlayer: clampNum(action, 'xFromPlayer', GLIMPSE.xFromPlayer),
            ripple: action.ripple !== false,
            sound: typeof action.sound === 'string' && action.sound ? action.sound : null,
            pair: glimpseOutcomePair(action)
        };
        if ((action.seenGlobal != null || action.missedGlobal != null) && !cfg.pair) warnOnce('pair', "'seenGlobal' and 'missedGlobal' must be two different global names; neither is set");
        return cfg;
    };

    const play = (action = {}) => {
        // Nothing plays ('busy' or 'bad'): the mission's job still completes (missed).
        const none = (why) => { outcome({ pair: glimpseOutcomePair(action) }, false, why, null); return why; };
        if (pending || live) return none('busy');
        const cfg = parse(action);
        if (!cfg) return none('bad');
        pending = { cfg, requestedAt: env.now(), waited: false, readyAt: null, timer: null };
        lastResult = 'held';
        onShutdown = () => end('shutdown');
        env.scene?.events?.once?.('shutdown', onShutdown);
        tick();
        return 'held';
    };

    /**
     * A glimpse run by its owner (a room's cameraLook) at the moment the owner's view has settled: starts now if the
     * shape is on screen, with no wait, no poll and no cover check (the owner checks covers). onEnd(seen, why) is
     * called once when it ends, and the owner settles seenGlobal / missedGlobal itself. Returns 'playing', 'bad',
     * 'busy' or 'off screen' (nothing started: the owner may ask again next frame).
     */
    const playNow = (action = {}, { onEnd = null } = {}) => {
        if (pending || live) return 'busy';
        const cfg = parse(action);
        if (!cfg) return 'bad';
        if (env.room() !== cfg.room) return 'off screen';
        const w = where(cfg);
        const band = env.band();
        if (!w || !band || !glimpseOnScreen(w.rect, band)) return 'off screen';
        try { start(cfg, w, onEnd); } catch (e) { console.warn('[glimpse] could not start:', e); end('failed'); return 'bad'; }
        onShutdown = () => end('shutdown');
        env.scene?.events?.once?.('shutdown', onShutdown);
        return 'playing';
    };

    return {
        play,
        playNow,
        /** Sets one of a glimpse's seenGlobal / missedGlobal true, unless either already is (cameraLook's endings). */
        settleOutcome: (action, seen) => settleGlimpseOutcome(glimpseOutcomePair(action), !!seen, env.getGlobal, env.setGlobal),
        stop: (why = 'stopped') => end(why),
        /** 'held', 'playing', 'done', or why it ended. */
        state: () => (pending ? 'held' : live ? 'playing' : lastResult),
        stepForTest: () => step(),
        liveForTest: () => live
    };
}

/** Clears the warn-once memory (tests). */
export function resetGlimpseWarnings() { warned.clear(); }
