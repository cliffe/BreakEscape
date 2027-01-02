/**
 * phoneCallCamera: while the player is on the phone to somebody in the building, the camera's follow offset moves
 * just enough that the person is in the part of the screen the phone leaves clear, and goes back exactly afterwards.
 *
 *   start(personId, { side })  side: 'top' | 'bottom' (the ringing banner's edge) or 'left' | 'right' (the docked
 *                              phone and its X). Again during a call it retargets, from the first saved offset.
 *   stop()                     eases back to the offset it found, then lets the camera go.
 *   personScreenX(personId)    where the person is across the screen now (0 to 1, outside that when off screen),
 *                              or null if unknown.
 *
 * It does nothing when the person has no visible sprite, their room isn't drawn, the camera isn't following the
 * player, another system holds the camera, they are already clear of the phone, or they are more than half a view
 * away. If another system takes the camera (window.cameraLook.take) it puts the offset back first and stands down
 * until stop(). It only moves the camera: who can see whom, which rooms show and whether a call is allowed don't
 * change.
 *
 * Installed as window.phoneCallCamera by core/game.js. Other modules call it through window only.
 */

const OWNER = 'phone-call';

export const PHONE_CALL_CAMERA = Object.freeze({
    strip: Object.freeze({ top: 72, bottom: 72, left: 458, right: 458 }), // CSS px the phone covers at that edge
    marginPx: 64,                                    // world px kept between the person and the clear area's edge
    easeMs: 300,
    resizeMs: 500                                    // how long after a window resize the view is worked out again
});

// ---- pure maths --------------------------------------------------------------------------------------------------

const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** A view centre kept inside the bounds on one axis (their middle when they are smaller than the view). */
function within(c, size, start, length) {
    if (!num(start) || !num(length)) return c;
    const lo = start + size / 2, hi = start + length - size / 2;
    return lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, c));
}

/** How far outside lo..hi the point is (0 inside it). A range too small to hold it aims for the middle. */
function outside(p, lo, hi) {
    if (lo > hi) lo = hi = (lo + hi) / 2;
    return p < lo ? p - lo : p > hi ? p - hi : 0;
}

/**
 * The follow offset that brings the person clear of the phone, worked out from the saved one: { offset, reason }.
 * offset is null (reason 'no view' or 'too far') when nothing should move, and equals saved on an axis that needn't.
 * view is the camera's worldView size, strip the covered width in world px, bounds the camera's own (or null).
 * Phaser's follow: the view's centre = player - offset.
 */
export function callOffset({ person, player, saved, view, side, strip, bounds = null }) {
    const none = (reason) => ({ offset: null, reason });
    const all = [person?.x, person?.y, player?.x, player?.y, saved?.x, saved?.y, view?.width, view?.height, strip];
    if (!all.every(num) || !(side in PHONE_CALL_CAMERA.strip) || view.width <= 0 || view.height <= 0) return none('no view');
    const { width: w, height: h } = view;
    if (strip >= (side === 'left' || side === 'right' ? w : h)) return none('no view');
    const cx = within(player.x - saved.x, w, bounds?.x, bounds?.width);
    const cy = within(player.y - saved.y, h, bounds?.y, bounds?.height);
    const cover = (edge) => (side === edge ? strip : 0) + PHONE_CALL_CAMERA.marginPx;
    const dx = outside(person.x, cx - w / 2 + cover('left'), cx + w / 2 - cover('right'));
    const dy = outside(person.y, cy - h / 2 + cover('top'), cy + h / 2 - cover('bottom'));
    if (Math.abs(dx) > w / 2 || Math.abs(dy) > h / 2) return none('too far');
    const toX = within(cx + dx, w, bounds?.x, bounds?.width);
    const toY = within(cy + dy, h, bounds?.y, bounds?.height);
    return {
        offset: {
            x: toX === cx ? saved.x : Math.round(player.x - toX),
            y: toY === cy ? saved.y : Math.round(player.y - toY)
        },
        reason: null
    };
}

const smooth = (k) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
const same = (a, b) => a.x === b.x && a.y === b.y;

// ---- runtime -----------------------------------------------------------------------------------------------------

function defaultEnv(scene) {
    const win = typeof window !== 'undefined' ? window : null;
    let mq = null;
    try { mq = win?.matchMedia?.('(prefers-reduced-motion: reduce)') || null; } catch (e) { /* none */ }
    return {
        scene,
        now: () => Date.now(),
        npc: (id) => win?.npcManager?.getNPC?.(id),
        room: (id) => win?.rooms?.[id],
        dormant: (id) => win?.roomDormancy?.isNpcDormant?.(id) === true,
        player: () => win?.player,
        cam: () => scene?.cameras?.main,
        look: () => win?.cameraLook,
        canvasWidth: () => scene?.game?.canvas?.getBoundingClientRect?.().width,
        reduced: () => !!mq?.matches,
        listen: (fn) => win?.addEventListener?.('resize', fn),
        unlisten: (fn) => win?.removeEventListener?.('resize', fn)
    };
}

/** The phone call camera for one scene. Returns { start, stop, personScreenX, tickForTest }. */
export function createPhoneCallCamera(scene, envOverrides = {}) {
    const env = { ...defaultEnv(scene), ...envOverrides };
    // { personId, side, saved, from, to, t0, moving, returning, resizeUntil, off }
    let held = null;
    let stoodDown = false;        // another system took the camera during this call
    let asked = null;             // the last start() until stop(): { personId, side, size }, size the view it saw

    const cam = () => env.cam() || null;
    const offsetNow = () => { const o = cam()?.followOffset; return { x: o?.x ?? 0, y: o?.y ?? 0 }; };
    const setOffset = (o) => { try { cam()?.setFollowOffset?.(o.x, o.y); } catch (e) { /* none */ } };

    /** The person's sprite, if it is there to be seen: visible, awake, and in a room that is drawn. */
    const spriteOf = (id) => {
        const npc = env.npc(id);
        const s = npc?._sprite || npc?.sprite;
        if (!s || !num(s.x) || !num(s.y) || s.visible === false || s.active === false || env.dormant(id)) return null;
        const layers = Object.values(env.room(npc.roomId)?.layers || {});
        return layers.some(l => l && typeof l.getTileAt === 'function' && l.visible) ? s : null;
    };

    const viewSize = (c) => ({
        width: c.worldView?.width || c.width / (c.zoom || 1),
        height: c.worldView?.height || c.height / (c.zoom || 1)
    });

    const sizeKey = () => { const c = cam(); if (!c) return ''; const v = viewSize(c); return `${v.width}x${v.height}`; };

    const othersHold = () => (env.look()?.heldBy?.() || []).some(o => o !== OWNER);

    /** The offset to head for, or null to leave the view as it is. */
    const target = (personId, side, saved) => {
        const c = cam(), p = env.player();
        if (!c || !p || ('_follow' in c && c._follow !== p) || othersHold()) return null;
        const s = spriteOf(personId);
        if (!s) return null;
        const view = viewSize(c);
        const cssPerPx = (env.canvasWidth() || view.width) / view.width;
        return callOffset({
            person: s, player: p, saved, view, side,
            strip: PHONE_CALL_CAMERA.strip[side] / cssPerPx,
            bounds: c.useBounds ? c._bounds : null
        }).offset;
    };

    /** Puts the saved offset back and lets the camera go. */
    const finish = () => {
        const h = held;
        if (!h) return;
        held = null;
        setOffset(h.saved);
        try { env.unlisten(h.onResize); } catch (e) { /* gone */ }
        try { h.off?.(); env.look()?.release?.(OWNER); } catch (e) { /* none */ }
    };

    const step = () => {
        const h = held;
        if (!h?.moving) return;
        const k = env.reduced() ? 1 : smooth((env.now() - h.t0) / PHONE_CALL_CAMERA.easeMs);
        if (k >= 1) {
            h.moving = false;
            if (h.returning) finish();
            else setOffset(h.to);
            return;
        }
        setOffset({
            x: Math.round(h.from.x + (h.to.x - h.from.x) * k),
            y: Math.round(h.from.y + (h.to.y - h.from.y) * k)
        });
    };

    const head = (to) => {
        const h = held;
        h.from = offsetNow();
        h.to = to;
        h.t0 = env.now();
        h.moving = true;
        step();                                      // cuts at once under reduced motion
    };

    /** Takes the camera and notes the offset it finds. */
    const hold = () => {
        const look = env.look();
        look?.take?.(OWNER);                         // ends a running look, which puts its own offset back
        const saved = offsetNow();
        const h = { saved, to: saved, from: saved, t0: 0, moving: false, returning: false, resizeUntil: 0 };
        h.off = look?.onTake?.((owner) => {
            if (owner === OWNER || held !== h) return;
            if (!h.returning) stoodDown = true;
            finish();
        });
        h.onResize = () => { h.resizeUntil = env.now() + PHONE_CALL_CAMERA.resizeMs; };
        try { env.listen(h.onResize); } catch (e) { /* no DOM */ }
        held = h;
    };

    const start = (personId, { side } = {}) => {
        try {
            if (stoodDown || !(side in PHONE_CALL_CAMERA.strip)) return;
            asked = { personId, side, size: sizeKey() };
            const fresh = !held;
            if (fresh) {
                if (othersHold() || !spriteOf(personId)) return;
                hold();
            }
            const h = held;
            const to = target(personId, side, h.saved);
            if (!to || (fresh && same(to, h.saved))) {
                // Nothing to move. A view already moved (or easing back) stays as it was going.
                if (fresh) finish();
                else if (!h.returning) { h.personId = personId; h.side = side; }
                return;
            }
            h.personId = personId;
            h.side = side;
            h.returning = false;
            if (!same(to, h.to) || fresh) head(to);
        } catch (e) { console.warn('[phoneCallCamera] start failed', e); }
    };

    const stop = () => {
        try {
            stoodDown = false;
            asked = null;
            const h = held;
            if (!h || h.returning) return;
            h.returning = true;
            const s = env.scene?.sys;
            if (env.reduced() || s?.settings?.status >= 8 || s?.isPaused?.() === true || same(offsetNow(), h.saved)) { finish(); return; }
            head(h.saved);
        } catch (e) { console.warn('[phoneCallCamera] stop failed', e); finish(); }
    };

    const personScreenX = (personId) => {
        try {
            const view = cam()?.worldView, s = spriteOf(personId);
            return s && view?.width > 0 ? (s.x - view.x) / view.width : null;
        } catch (e) { return null; }
    };

    /**
     * Turning a phone on its side docks the call before the canvas has its new size, so the first answer can be
     * for the old view. Once the view's size changes, ask again.
     */
    const askAgain = () => {
        const size = asked ? sizeKey() : '';
        if (!asked || size === asked.size) return;
        asked.size = size;
        if (held && !held.returning) held.resizeUntil = env.now() + PHONE_CALL_CAMERA.resizeMs;
        else start(asked.personId, { side: asked.side });
    };

    const tick = () => {
        askAgain();
        const h = held;
        if (!h) return;
        if (!h.returning && env.now() < h.resizeUntil) {
            const to = target(h.personId, h.side, h.saved);
            if (to && !same(to, h.to)) { head(to); return; }
        }
        step();
    };

    const onShutdown = () => {
        finish();
        stoodDown = false;
        asked = null;
        try { env.scene?.events?.off?.('update', tick); } catch (e) { /* gone */ }
    };
    try {
        env.scene?.events?.on?.('update', tick);
        env.scene?.events?.once?.('shutdown', onShutdown);
    } catch (e) { /* a scene without events: tests tick by hand */ }

    return { start, stop, personScreenX, tickForTest: tick };
}
