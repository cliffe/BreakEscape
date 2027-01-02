/**
 * cameraLook: a short look north in a room, so the player sees something above the view (R'lyeh's Door, eh04).
 * A room setting:
 *
 *   "cameraLook": { "y": 0.5, "x": 9, "global": "doom_level", "steps": [35, 55, 80, 100], "ms": 1800, "panMs": 450, "marginPx": 40 }
 *
 * y: the tile row (from the room's top) to bring into view, marginPx below the top edge. x (optional): the tile
 * column (from the room's left) to centre the view on as well; without it the look moves up only. global and steps:
 * the look plays on the first arrival in the room (per page load), and again each time the global reaches a higher
 * step while the player is in the room; a step reached while they were elsewhere shows on their next arrival. ms
 * (800-4000, default 1800) is the whole look: pan up, hold, pan back. panMs (100-1500, optional) is each pan; without
 * it each pan is a quarter of ms. Under prefers-reduced-motion it cuts up, holds, cuts back.
 *
 * It waits (polled every 200 ms) while anything covers the game or the player is busy: a chase, a fight, a
 * knock-out, the committed ending, a minigame or conversation, a dialog, panel or menu, the Mission Brief, or while
 * another system holds the camera (take/release: the Cthulhu fight's view), then settleMs after the cover goes.
 * Once playing, any new press (pointer or key, not a held key's repeat) ends it at once and still reaches the game;
 * so do leaving the room, any of those covers and the scene shutting down. It only moves the camera's follow offset
 * (the same way systems/cthulhu-view.js frames the fight) and always puts back the offset it found. Nothing is
 * stored or synced (apart from a glimpse's pair of globals, below); the player is never held. A room without the setting is never looked at.
 *
 * South: "side": "south" brings row y into view marginPx above the top of the bottom bar (#inventory-container, read
 * on screen and converted to world px by the view's scale), so a look can dip to water below a deck. Its "already in
 * view" rule is the mirror of north's: a look never raises the view. "arrival": false never plays on arriving: only
 * when `global` reaches a higher step while the player is in the room. A step already reached when the room is first
 * seen this page load (a reload) or reached while they are elsewhere is recorded as seen and never played.
 *
 * "glimpse": { texture, frame, edgeY, ..., seenGlobal, missedGlobal } (the glimpse action's fields; room is this
 * room) runs a glimpse inside the look: it starts on the frame after the view has settled on its target (driven by
 * the look, no timer of its own), and the look holds until it has finished, then CAMERA_LOOK.afterGlimpseMs more,
 * then pans back. If it is not on screen by the end of the hold, the look gives up. Whatever ends the look (a tap,
 * leaving, a cover, the camera taken) ends the glimpse too. As the glimpse ends (or the look, if it never started)
 * exactly one of seenGlobal / missedGlobal is set true (seen only if the shape was on screen for GLIMPSE.seenMs),
 * unless either already is; with no glimpse player installed the look sets it itself.
 * With arrival: false, a step that will never play (reached elsewhere, on reload, or left before it could play) sets
 * missedGlobal, so a mission's job waiting on the pair always completes.
 *
 * Installed as window.cameraLook by core/game.js. Other modules call it through window only (no static import).
 * The maths is in pure functions (lookSettings, stepFor, shouldLook, lookOffset, lookOffsetX, lookShare, lookBlockedBy).
 */

import { glimpseOutcomePair, settleGlimpseOutcome } from './glimpse.js';
import { writeGlobal } from './global-writer.js';

const TILE = 32;

export const CAMERA_LOOK = Object.freeze({
    pollMs: 200,
    settleMs: 500,                                   // after the last cover closes
    panShare: 0.25,                                  // each pan is this share of ms; the hold is the rest
    ms: Object.freeze({ min: 800, max: 4000, dflt: 1800 }),
    panMs: Object.freeze({ min: 100, max: 1500, dflt: null }), // null: each pan is panShare of ms
    marginPx: Object.freeze({ min: 0, max: 200, dflt: 40 }),
    minShiftPx: 8,                                   // a look that would move the view less than this is skipped
    afterGlimpseMs: 300                              // the hold after a glimpse inside the look ends
});

// ---- pure maths --------------------------------------------------------------------------------------------------

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, spec) => (num(v) ? Math.min(spec.max, Math.max(spec.min, v)) : spec.dflt);

/** The room setting made safe, or null (no look) when it is missing or unusable. steps sorted, numbers only. */
export function lookSettings(raw) {
    if (!raw || typeof raw !== 'object' || !num(raw.y)) return null;
    const global = typeof raw.global === 'string' && raw.global ? raw.global : null;
    const steps = Array.isArray(raw.steps) ? raw.steps.filter(num).slice().sort((a, b) => a - b) : [];
    const ms = Math.round(clamp(raw.ms, CAMERA_LOOK.ms));
    // A pan never takes more than half the look (so the hold is never negative).
    const panMs = num(raw.panMs) ? Math.min(Math.round(clamp(raw.panMs, CAMERA_LOOK.panMs)), Math.floor(ms / 2)) : null;
    const out = { y: raw.y, x: num(raw.x) ? raw.x : null, global, steps, ms, panMs, marginPx: Math.round(clamp(raw.marginPx, CAMERA_LOOK.marginPx)) };
    // The newer keys appear only when set, so an older setting reads exactly as before.
    if (raw.side === 'south') out.side = 'south';
    if (raw.arrival === false) out.arrival = false;
    if (raw.glimpse && typeof raw.glimpse === 'object' && !Array.isArray(raw.glimpse)) out.glimpse = raw.glimpse;
    return out;
}

/** How many steps the value has reached (0 to steps.length). A value that is not a number has reached none. */
export function stepFor(value, steps) {
    const v = typeof value === 'boolean' ? (value ? 1 : 0) : Number(value);
    if (!Number.isFinite(v) || !Array.isArray(steps)) return 0;
    let n = 0;
    for (const s of steps) if (v >= s) n++;
    return n;
}

/** Why a look is due in this room now: 'arrival' (not yet seen this load), 'step' (a higher step), or null. */
export function shouldLook({ seen, lastStep, step }) {
    if (!seen) return 'arrival';
    return step > (lastStep ?? 0) ? 'step' : null;
}

/**
 * The follow offset y (world px) that puts targetY marginPx below the top of the view, or null with a reason when
 * there is nothing to do. Phaser's follow: the view's centre y = playerY - offsetY, so looking north is a larger
 * offset. viewH is the camera's worldView height (world px: zoom included). bounds ({ y, height }, the camera's own,
 * only when it uses them): the view never goes past them. A look never lowers the view.
 */
export function lookOffset({ playerY, targetY, viewH, marginPx, currentY = 0, bounds = null }) {
    if (![playerY, targetY, viewH].every(num) || viewH <= 0) return { y: null, reason: 'no view' };
    let y = playerY - targetY + (marginPx ?? 0) - viewH / 2;
    if (bounds && num(bounds.y) && num(bounds.height)) {
        const hi = playerY - bounds.y - viewH / 2;                   // the view's top at the bounds' top
        const lo = playerY - (bounds.y + bounds.height) + viewH / 2;  // its bottom at the bounds' bottom
        y = Math.max(lo, Math.min(hi, y));
    }
    y = Math.round(y);
    if (y - currentY < CAMERA_LOOK.minShiftPx) return { y: null, reason: 'in view' };
    return { y, reason: null };
}

/**
 * South: the follow offset y that puts targetY marginPx above the top of the bottom bar, or null with a reason.
 * hudCut is the world px of the view hidden under the bar (hudCutPx). A larger view bottom is a smaller offset; a
 * south look never raises the view (the mirror of lookOffset's rule). bounds as for lookOffset.
 */
export function lookOffsetSouth({ playerY, targetY, viewH, marginPx, hudCut = 0, currentY = 0, bounds = null }) {
    if (![playerY, targetY, viewH].every(num) || viewH <= 0) return { y: null, reason: 'no view' };
    const cut = num(hudCut) ? Math.max(0, Math.min(viewH, hudCut)) : 0;
    let y = playerY - targetY - (marginPx ?? 0) - cut + viewH / 2;
    if (bounds && num(bounds.y) && num(bounds.height)) {
        const hi = playerY - bounds.y - viewH / 2;
        const lo = playerY - (bounds.y + bounds.height) + viewH / 2;
        y = Math.max(lo, Math.min(hi, y));
    }
    y = Math.round(y);
    if (currentY - y < CAMERA_LOOK.minShiftPx) return { y: null, reason: 'in view' };
    return { y, reason: null };
}

/**
 * World px of the view hidden under the bottom bar: the bar's top (client px) to the canvas's bottom, scaled from
 * the canvas's on-screen height to the view's world height (so zoom and CSS scaling are both counted). 0 without a
 * bar over the canvas.
 */
export function hudCutPx({ viewH, canvasRect, hudTop }) {
    if (!num(viewH) || viewH <= 0 || !canvasRect || !(canvasRect.height > 0) || !num(hudTop)) return 0;
    const below = canvasRect.top + canvasRect.height - hudTop;
    return below > 0 ? Math.min(viewH, below * viewH / canvasRect.height) : 0;
}

/**
 * The follow offset x (world px) that centres the view on targetX, or null when it would move the view less than
 * minShiftPx. The view's centre x = playerX - offsetX. bounds ({ x, width }, as for lookOffset): never past them.
 */
export function lookOffsetX({ playerX, targetX, viewW, currentX = 0, bounds = null }) {
    if (![playerX, targetX, viewW].every(num) || viewW <= 0) return null;
    let x = playerX - targetX;
    if (bounds && num(bounds.x) && num(bounds.width)) {
        const hi = playerX - bounds.x - viewW / 2;                   // the view's left at the bounds' left
        const lo = playerX - (bounds.x + bounds.width) + viewW / 2;  // its right at the bounds' right
        x = lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, x));
    }
    x = Math.round(x);
    return Math.abs(x - currentX) < CAMERA_LOOK.minShiftPx ? null : x;
}

const smooth = (k) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };

/** How far through the look the view is at t ms (0 resting, 1 at the target); -1 once it is over. */
export function lookShare(t, { ms, panMs = null, reduced = false }) {
    if (!num(t) || t < 0) return 0;
    if (t >= ms) return -1;
    if (reduced) return 1;
    const pan = num(panMs) && panMs > 0 ? Math.min(panMs, ms / 2) : ms * CAMERA_LOOK.panShare;
    if (t < pan) return smooth(t / pan);
    if (t < ms - pan) return 1;
    return smooth((ms - t) / pan);
}

/**
 * Why a look may not start or go on now (null when it may). win and doc are the window and document (fakes in
 * tests); taken is the owner holding the camera, if any. The cover checks match glimpse.js's.
 */
export function lookBlockedBy(win, doc, { taken = null, paused = false, following = true } = {}) {
    const ask = (f) => { try { return typeof f === 'function' ? !!f() : false; } catch (e) { return false; } };
    if (taken || !following) return 'camera taken';
    if (paused) return 'paused';
    if (ask(win?.endingStoodDown)) return 'ending';
    if (ask(() => win?.playerHealth?.isKO?.()) || ask(win?.playerIsKnockedOut)) return 'knocked out';
    if (ask(win?.playerHasChaser)) return 'chase';
    if (ask(win?.playerInFight) || ask(win?.playerInCombat)) return 'fight';
    if (win?.missionBriefPending === true) return 'brief';
    const cur = win?.MinigameFramework?.currentMinigame;
    if (cur && !cur._ending) return 'minigame';
    if (win?.breakEscapeSessionOverlayShowing) return 'session';
    if (ask(win?.isVmContextActive)) return 'vm';
    let modals = 0;
    try { modals = win?.openModalCount?.() || 0; } catch (e) { /* none */ }
    if (modals > 0 || ask(win?.gameConfirmOpen)) return 'modal';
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

// ---- runtime -----------------------------------------------------------------------------------------------------

function defaultEnv(scene) {
    const win = typeof window !== 'undefined' ? window : null;
    const doc = typeof document !== 'undefined' ? document : null;
    let mq = null;
    try { mq = win?.matchMedia?.('(prefers-reduced-motion: reduce)') || null; } catch (e) { /* none */ }
    return {
        scene,
        now: () => Date.now(),
        room: () => win?.currentPlayerRoom,
        // From the loaded room (core/rooms.js copies it: the bootstrap scenario strips room fields it does not list)
        setting: (id) => win?.rooms?.[id]?.cameraLook ?? win?.gameScenario?.rooms?.[id]?.cameraLook,
        roomTop: (id) => win?.rooms?.[id]?.position?.y,
        roomLeft: (id) => win?.rooms?.[id]?.position?.x,
        global: (name) => win?.gameState?.globalVariables?.[name],
        player: () => win?.player,
        cam: () => scene?.cameras?.main,
        reduced: () => !!mq?.matches,
        roomIds: () => Object.keys(win?.rooms || {}),
        hudCut: (viewH) => {
            let canvasRect = null, hudTop = NaN;
            try {
                canvasRect = scene?.game?.canvas?.getBoundingClientRect?.() || null;
                const r = doc?.getElementById?.('inventory-container')?.getBoundingClientRect?.();
                if (r && r.height > 0) hudTop = r.top;
            } catch (e) { /* no DOM */ }
            return hudCutPx({ viewH, canvasRect, hudTop });
        },
        glimpse: () => win?.glimpse,
        // Sets one of a glimpse's seenGlobal / missedGlobal: the glimpse player's, or the same rule here without one.
        settle: (action, seen) => (typeof win?.glimpse?.settleOutcome === 'function'
            ? win.glimpse.settleOutcome(action, seen)
            : settleGlimpseOutcome(glimpseOutcomePair(action), !!seen, (n) => win?.gameState?.globalVariables?.[n], writeGlobal)),
        blockedBy: (o) => lookBlockedBy(win, doc, o),
        listen: (fn) => { win?.addEventListener?.('pointerdown', fn, true); win?.addEventListener?.('keydown', fn, true); },
        unlisten: (fn) => { win?.removeEventListener?.('pointerdown', fn, true); win?.removeEventListener?.('keydown', fn, true); }
    };
}

/**
 * The camera look for one scene. Returns { stop, take, release, heldBy, onTake, state, memory, tickForTest, liveForTest }.
 * take(owner) ends a running look (its offset put back first) and holds new ones off until release(owner).
 * heldBy() lists the owners; onTake(fn) calls fn(owner) before each take and returns an unsubscribe.
 */
export function createCameraLook(scene, envOverrides = {}) {
    const env = { ...defaultEnv(scene), ...envOverrides };
    const memory = {};            // roomId -> { seen, lastStep } for this page load
    const owners = new Set();     // systems holding the camera
    const takers = new Set();     // told just before an owner takes the camera (onTake)
    let live = null;              // { room, cfg, saved: {x, y}, startedAt, onPress }
    let lastPoll = -Infinity, clearAt = -Infinity, lastResult = null, lastBlock = null;

    const cam = () => { try { return env.cam() || null; } catch (e) { return null; } };
    const setOffset = (x, y) => { try { cam()?.setFollowOffset?.(x, y); } catch (e) { /* none */ } };

    // The running look's glimpse outcome, once: when the glimpse ends, or when the look ends without one.
    const record = (g) => {
        if (g.recorded) return;
        g.recorded = true;
        try { env.settle(g.action, g.seen === true); } catch (e) { /* none */ }
    };

    const end = (why) => {
        const l = live;
        if (!l) return;
        live = null;
        try { env.unlisten(l.onPress); } catch (e) { /* gone */ }
        setOffset(l.saved.x, l.saved.y);
        if (l.gl) {
            // The creature goes with the look; its onEnd records whether it was truly seen.
            if (l.gl.state === 'playing') { try { env.glimpse()?.stop?.(`look ${why}`); } catch (e) { /* gone */ } }
            record(l.gl);
        }
        lastResult = why;
        console.log(`[cameraLook] ended: ${why}`);
    };

    const following = () => {
        const c = cam(), p = env.player();
        return !c || !p || !('_follow' in c) || c._follow === p;
    };
    const blocked = () => env.blockedBy({
        taken: owners.size ? [...owners][0] : null,
        paused: env.scene?.sys?.isPaused?.() === true,
        following: following()
    });

    /**
     * The offset the look is heading for now (the player may walk; the view may be resized), or null. x is null
     * (stay put sideways) without the setting's x or when the view is already centred there.
     */
    const target = (l) => {
        const c = cam(), p = env.player(), top = env.roomTop(l.room);
        if (!c || !p || !num(top)) return null;
        const viewH = c.worldView?.height || (c.height && c.zoom ? c.height / c.zoom : c.height);
        const b = c.useBounds ? c._bounds : null;
        const targetY = top + l.cfg.y * TILE;
        let o;
        if (l.cfg.side === 'south') {
            let hudCut = 0;
            try { hudCut = env.hudCut?.(viewH) || 0; } catch (e) { /* none */ }
            o = lookOffsetSouth({ playerY: p.y, targetY, viewH, marginPx: l.cfg.marginPx, hudCut, currentY: l.saved.y, bounds: b });
        } else {
            o = lookOffset({ playerY: p.y, targetY, viewH, marginPx: l.cfg.marginPx, currentY: l.saved.y, bounds: b });
        }
        let x = null;
        const left = l.cfg.x === null || l.cfg.x === undefined ? null : env.roomLeft?.(l.room);
        if (num(left)) {
            const viewW = c.worldView?.width || (c.width && c.zoom ? c.width / c.zoom : c.width);
            x = lookOffsetX({ playerX: p.x, targetX: left + l.cfg.x * TILE, viewW, currentX: l.saved.x, bounds: b });
        }
        return { ...o, x };
    };

    const frame = () => {
        const l = live;
        if (env.room() !== l.room) { end('left room'); return; }
        const why = blocked();
        if (why) { end(why); return; }
        const t = env.now() - l.startedAt;
        const g = l.gl;
        // A glimpse playing holds the look: its end is pushed on until the glimpse has finished.
        if (g && g.state === 'playing') l.ms = Math.max(l.ms, t + panFor(l) + CAMERA_LOOK.afterGlimpseMs);
        const k = lookShare(t, { ms: l.ms, panMs: l.cfg.panMs, reduced: l.reduced });
        if (k < 0) { end('done'); return; }
        const o = target(l);
        const toY = o?.y ?? l.saved.y;
        const toX = o?.x ?? l.saved.x;
        setOffset(Math.round(l.saved.x + (toX - l.saved.x) * k), Math.round(l.saved.y + (toY - l.saved.y) * k));
        if (g && g.state === 'waiting') {
            if (k < 1) return;
            if (t >= l.ms - panFor(l)) { g.state = 'gave up'; return; }   // never on screen in the hold: missed
            // The frame after the view reaches its target, so the camera has drawn there and worldView is current.
            if (!g.settled) { g.settled = true; return; }
            let r = 'bad';
            try {
                r = env.glimpse()?.playNow?.(g.action, { onEnd: (seen) => { g.seen = !!seen; g.state = 'ended'; record(g); } }) ?? 'bad';
            } catch (e) { r = 'bad'; }
            if (r === 'playing') { g.state = 'playing'; l.ms = Math.max(l.ms, t + panFor(l) + CAMERA_LOOK.afterGlimpseMs); }
            else if (r !== 'off screen') g.state = `failed: ${r}`;
        }
    };

    // Each pan's length for this look (the same rule as lookShare).
    const panFor = (l) => (num(l.cfg.panMs) && l.cfg.panMs > 0 ? Math.min(l.cfg.panMs, l.ms / 2) : l.ms * CAMERA_LOOK.panShare);

    /**
     * arrival: false rooms the player is not in: a step reached there is recorded and never plays (missed, for a
     * glimpse with a pair). A room first seen this page load takes its step as already seen.
     */
    const watchAway = (here) => {
        let ids = [];
        try { ids = env.roomIds?.() || []; } catch (e) { ids = []; }
        for (const id of ids) {
            if (id === here) continue;
            const cfg = lookSettings(env.setting(id));
            if (!cfg || cfg.arrival !== false) continue;
            const step = cfg.global ? stepFor(env.global(cfg.global), cfg.steps) : 0;
            const mem = memory[id];
            if (!mem) { baseline(id, cfg, step); continue; }
            if (step > mem.lastStep) {
                mem.lastStep = step;
                if (cfg.glimpse) { try { env.settle(cfg.glimpse, false); } catch (e) { /* none */ } }
            }
        }
    };

    // The first sight of an arrival: false room: its step counts as seen (never played); a reached step is missed.
    const baseline = (id, cfg, step) => {
        memory[id] = { seen: true, lastStep: step };
        if (step > 0 && cfg.glimpse) { try { env.settle(cfg.glimpse, false); } catch (e) { /* none */ } }
    };

    const poll = () => {
        const room = env.room();
        watchAway(room);
        const cfg = room ? lookSettings(env.setting(room)) : null;
        if (!cfg) return;
        const step = cfg.global ? stepFor(env.global(cfg.global), cfg.steps) : 0;
        if (cfg.arrival === false && !memory[room]) { baseline(room, cfg, step); return; }
        const mem = memory[room] || (memory[room] = { seen: false, lastStep: 0 });
        if (!shouldLook({ seen: mem.seen, lastStep: mem.lastStep, step })) return;
        const why = blocked();
        const t = env.now();
        if (why) { lastBlock = why; clearAt = t + CAMERA_LOOK.settleMs; lastResult = `waiting: ${why}`; return; }
        if (t < clearAt) return;
        const c = cam();
        if (!c) return;
        const fo = c.followOffset;
        const l = { room, cfg, ms: cfg.ms, saved: { x: fo?.x ?? 0, y: fo?.y ?? 0 }, startedAt: t, reduced: !!env.reduced(), onPress: null, gl: null };
        const o = target(l);
        if (!o) return;                              // no player or room yet: ask again
        mem.seen = true;
        mem.lastStep = Math.max(mem.lastStep, step);
        // A look with a glimpse still plays when the row is in view: the view stays put and the glimpse runs.
        if (o.y === null && o.x === null && !cfg.glimpse) { lastResult = o.reason; return; }
        if (cfg.glimpse) l.gl = { action: { ...cfg.glimpse, type: 'glimpse', room }, state: 'waiting', settled: false, seen: false };
        l.onPress = (e) => { if (e?.type === 'keydown' && e.repeat) return; end('pressed'); };
        live = l;
        try { env.listen(l.onPress); } catch (e) { /* no DOM */ }
        lastResult = 'playing';
        console.log(`[cameraLook] ${room}: ${lastBlock ? `after ${lastBlock}, ` : ''}looking to row ${cfg.y} (step ${step})`);
        lastBlock = null;
        frame();
    };

    const tick = () => {
        if (live) { frame(); return; }
        const t = env.now();
        if (t - lastPoll < CAMERA_LOOK.pollMs) return;
        lastPoll = t;
        poll();
    };

    const onShutdown = () => {
        end('shutdown');
        try { env.scene?.events?.off?.('update', tick); } catch (e) { /* gone */ }
    };
    try {
        env.scene?.events?.on?.('update', tick);
        env.scene?.events?.once?.('shutdown', onShutdown);
    } catch (e) { /* a scene without events: tests tick by hand */ }

    return {
        stop: (why = 'stopped') => end(why),
        take: (owner = 'other') => {
            end(`taken by ${owner}`);
            // Before the owner is added, so whoever moved the camera can put it back first
            for (const fn of [...takers]) { try { fn(owner); } catch (e) { console.warn('[cameraLook] onTake failed', e); } }
            owners.add(owner);
        },
        heldBy: () => [...owners],
        onTake: (fn) => { takers.add(fn); return () => { takers.delete(fn); }; },
        release: (owner = 'other') => { owners.delete(owner); },
        /** 'playing', 'waiting: <why>', 'in view', 'done', 'pressed' or another reason it ended; null before any. */
        state: () => (live ? 'playing' : lastResult),
        memory: () => memory,
        tickForTest: () => tick(),
        /** The glimpse inside the running look: 'waiting', 'playing', 'ended', 'gave up' or 'failed: <why>'; null. */
        glimpseStateForTest: () => live?.gl?.state ?? null,
        liveForTest: () => live
    };
}
