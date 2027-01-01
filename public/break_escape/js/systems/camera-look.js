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
 * stored or synced; the player is never held. A room without the setting is never looked at.
 *
 * Installed as window.cameraLook by core/game.js. Other modules call it through window only (no static import).
 * The maths is in pure functions (lookSettings, stepFor, shouldLook, lookOffset, lookOffsetX, lookShare, lookBlockedBy).
 */

const TILE = 32;

export const CAMERA_LOOK = Object.freeze({
    pollMs: 200,
    settleMs: 500,                                   // after the last cover closes
    panShare: 0.25,                                  // each pan is this share of ms; the hold is the rest
    ms: Object.freeze({ min: 800, max: 4000, dflt: 1800 }),
    panMs: Object.freeze({ min: 100, max: 1500, dflt: null }), // null: each pan is panShare of ms
    marginPx: Object.freeze({ min: 0, max: 200, dflt: 40 }),
    minShiftPx: 8                                    // a look that would move the view less than this is skipped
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
    return { y: raw.y, x: num(raw.x) ? raw.x : null, global, steps, ms, panMs, marginPx: Math.round(clamp(raw.marginPx, CAMERA_LOOK.marginPx)) };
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

    const end = (why) => {
        const l = live;
        if (!l) return;
        live = null;
        try { env.unlisten(l.onPress); } catch (e) { /* gone */ }
        setOffset(l.saved.x, l.saved.y);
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
        const o = lookOffset({ playerY: p.y, targetY: top + l.cfg.y * TILE, viewH, marginPx: l.cfg.marginPx, currentY: l.saved.y, bounds: b });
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
        const k = lookShare(env.now() - l.startedAt, { ms: l.cfg.ms, panMs: l.cfg.panMs, reduced: l.reduced });
        if (k < 0) { end('done'); return; }
        const o = target(l);
        const toY = o?.y ?? l.saved.y;
        const toX = o?.x ?? l.saved.x;
        setOffset(Math.round(l.saved.x + (toX - l.saved.x) * k), Math.round(l.saved.y + (toY - l.saved.y) * k));
    };

    const poll = () => {
        const room = env.room();
        const cfg = room ? lookSettings(env.setting(room)) : null;
        if (!cfg) return;
        const step = cfg.global ? stepFor(env.global(cfg.global), cfg.steps) : 0;
        const mem = memory[room] || (memory[room] = { seen: false, lastStep: 0 });
        if (!shouldLook({ seen: mem.seen, lastStep: mem.lastStep, step })) return;
        const why = blocked();
        const t = env.now();
        if (why) { lastBlock = why; clearAt = t + CAMERA_LOOK.settleMs; lastResult = `waiting: ${why}`; return; }
        if (t < clearAt) return;
        const c = cam();
        if (!c) return;
        const fo = c.followOffset;
        const l = { room, cfg, saved: { x: fo?.x ?? 0, y: fo?.y ?? 0 }, startedAt: t, reduced: !!env.reduced(), onPress: null };
        const o = target(l);
        if (!o) return;                              // no player or room yet: ask again
        mem.seen = true;
        mem.lastStep = Math.max(mem.lastStep, step);
        if (o.y === null && o.x === null) { lastResult = o.reason; return; }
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
        liveForTest: () => live
    };
}
