/**
 * Room around the fight buttons, so a thumb that just misses Punch or Block does not walk the player out of the fight.
 *
 *   on the button          the button's own handlers, unchanged
 *   within 12 px           presses the nearest of Punch, Block (or the Cthulhu fight's Full ahead)
 *   within 32 px           nothing happens; 64 px while a fight button was used in the last 4 seconds
 *   further                as before
 *
 * Distances are screen (CSS) px from the button's drawn edge: its box plus the bezel ring, which is a box-shadow and
 * so takes no presses of its own. Everything is measured at the press. Only presses on the game or on bare HUD
 * backing are judged; any other element (a control, a window, a menu) keeps its press.
 *
 * One capture-phase check on the window (mousedown, touchstart, and pointerdown for the page's own listeners), no
 * element laid over the game. A finger already down is never judged again, so a held walk carries on. No imports.
 */

export const NEAR_PX = 12;
export const DEAD_PX = 32;
export const DEAD_RECENT_PX = 64;
export const RECENT_MS = 4000;

/** nearOk: a near miss presses it (never Mythos: it costs tokens). ring: the bezel's reach (hud.css), unzoomed px. */
export const GUARDED = [
    { key: 'block', selector: '#hud-block-button', ring: 11, nearOk: true },
    { key: 'punch', selector: '#hud-punch-button', ring: 11, nearOk: true },
    { key: 'mythos', selector: '#hud-mythos-button', ring: 11, nearOk: false },
    // shown only while the Cthulhu fight runs, so it is guarded whenever it is on screen
    { key: 'fullahead', selector: '#cthulhu-full-ahead', ring: 0, nearOk: true, ownFight: true }
];
const BUTTONS = GUARDED.map((g) => g.selector).join(', ');
/** Bare backing: a press on one of these does nothing of its own (on the canvas it walks, uses or punches). */
const BACKING = '#game-container, #combat-buttons, #inventory-container, #inventory-gutter, #cthulhu-strip-fill';

const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let lastUsedAt = -Infinity;

export function noteFightButtonUse(now = clock()) { lastUsedAt = now; }
export function usedRecently(now = clock()) { return now - lastUsedAt < RECENT_MS; }
export function resetFightButtonUse() { lastUsedAt = -Infinity; }

/** Distance from a point to a rect, 0 inside it. */
export function distanceToRect(x, y, r) {
    return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
}

/** A button's box grown by its ring at the scale it is drawn at. */
export function drawnRect(box, ring, scale = 1) {
    const g = ring * scale;
    return { left: box.left - g, top: box.top - g, right: box.right + g, bottom: box.bottom + g };
}

/**
 * buttons: [{ key, rect, nearOk, dead }], rect as drawn, dead the radius of its dead area (0 = not guarded now).
 * The nearest guarded button decides a near miss, so two margins never overlap.
 * @returns {{kind: 'near', key: string} | {kind: 'dead'} | {kind: 'clear'}}
 */
export function judgePress(x, y, buttons) {
    let nearest = null, best = Infinity, dead = false;
    for (const b of buttons) {
        if (!(b.dead > 0)) continue;
        const d = distanceToRect(x, y, b.rect);
        if (d <= b.dead) dead = true;
        if (d < best) { best = d; nearest = b; }
    }
    if (nearest && best <= NEAR_PX && nearest.nearOk) return { kind: 'near', key: nearest.key };
    return dead ? { kind: 'dead' } : { kind: 'clear' };
}

/** The guarded buttons on screen now, with the dead radius each has at this moment. */
export function measureButtons(doc, { fighting, recent }) {
    const out = [];
    for (const g of GUARDED) {
        const el = doc.querySelector(g.selector);
        const box = el?.getBoundingClientRect();
        if (!box || !(box.width > 0 && box.height > 0)) continue;
        const active = g.ownFight || fighting || recent;
        const scale = el.offsetWidth ? box.width / el.offsetWidth : 1;
        out.push({ key: g.key, el, nearOk: g.nearOk, rect: drawnRect(box, g.ring, scale),
            dead: active ? (recent ? DEAD_RECENT_PX : DEAD_PX) : 0 });
    }
    return out;
}

const isBacking = (doc, t) => !!t && (t === doc.body || t === doc.documentElement
    || t.matches?.(BACKING) === true || (t.tagName === 'CANVAS' && !!t.closest('#game-container')));

/**
 * actions: () => ({ punch(e), blockOn(e), blockOff(e) }) from ui/hud.js, or null where there are no fight buttons.
 * @returns {Function} remove the listeners
 */
export function installFightButtonGuard({ win, doc, actions = () => null, now = clock } = {}) {
    if (!win?.addEventListener || !doc?.querySelector) return () => {};
    let held = null;            // a Block held by a near miss: { mouse: true } or { touch: identifier }
    let swallowUp = null;       // the mouse button whose press was taken, so its release is taken too

    const fighting = () => {
        try { return win.roomHasActiveHostile?.() === true || win.playerInCombat?.() === true; } catch (e) { return false; }
    };
    // A right click punches towards the pointer, so on a hostile person it is an attack and stays one.
    // (A tap or left click never strikes: game.js E7.)
    const attacks = (x, y, mouseButton) => {
        if (mouseButton !== 2) return false;
        const id = win.npcAtClientPoint?.(x, y)?.npcId;
        return !!id && win.npcHostileSystem?.isNPCHostile?.(id) === true && win.npcHostileSystem?.isNPCKO?.(id) !== true;
    };

    const measure = () => measureButtons(doc, {
        fighting: fighting(),
        // a Block still held counts as in use however long ago it went down
        recent: usedRecently(now()) || !!doc.querySelector('#hud-block-button.held')
    });

    /** null: leave the press alone. */
    const judge = (target, x, y, mouseButton = 0) => {
        if (win.MinigameFramework?.currentMinigame || win.gameConfirmOpen?.()) return null;
        if (target?.closest?.(BUTTONS) || !isBacking(doc, target) || attacks(x, y, mouseButton)) return null;
        const buttons = measure();
        const verdict = judgePress(x, y, buttons);
        if (verdict.kind === 'clear') return null;
        return { ...verdict, el: buttons.find((b) => b.key === verdict.key)?.el };
    };

    const press = (verdict, e, who) => {
        if (verdict.key === 'fullahead') {
            // its own listener does the rest, and ignores a disabled button
            verdict.el.dispatchEvent(new win.Event('pointerdown', { bubbles: true, cancelable: true }));
        } else if (verdict.key === 'punch') {
            actions()?.punch(e);
        } else if (verdict.key === 'block' && actions()) {
            held = who;
            actions().blockOn(e);
        }
    };
    const release = (e) => {
        if (!held) return;
        held = null;
        actions()?.blockOff(e);
    };
    const take = (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); };

    const onPointerDown = (e) => {
        if (e.target?.closest?.('#cthulhu-full-ahead')) noteFightButtonUse(now());
        // Keeps the page's own press listeners out of it (a dead press must not end a waiting walk).
        // Not preventDefault: that would stop the mousedown that follows
        else if (judge(e.target, e.clientX, e.clientY, e.button)) e.stopPropagation();
    };
    const onMouseDown = (e) => {
        swallowUp = null;
        const verdict = judge(e.target, e.clientX, e.clientY, e.button);
        if (!verdict) return;
        take(e);
        swallowUp = e.button;
        if (verdict.kind === 'near' && e.button === 0) press(verdict, e, { mouse: true });
    };
    const onMouseMove = (e) => {
        if (!held?.mouse) return;
        if (e.target?.closest?.('#hud-block-button')) return;
        const verdict = judgePress(e.clientX, e.clientY, measure());
        if (!(verdict.kind === 'near' && verdict.key === 'block')) release(e);   // slid off
    };
    const onMouseUp = (e) => {
        if (held?.mouse && e.button === 0) release(e);
        if (swallowUp === e.button) { swallowUp = null; e.stopPropagation(); }
    };
    const onTouchStart = (e) => {
        const touches = Array.from(e.changedTouches || []);
        const verdicts = touches.map((t) => judge(t.target || e.target, t.clientX, t.clientY));
        // Fingers landing together on one element share the event: if any is clear of the buttons, all go on
        if (!touches.length || verdicts.some((v) => !v)) return;
        take(e);
        verdicts.forEach((v, i) => { if (v.kind === 'near') press(v, e, { touch: touches[i].identifier }); });
    };
    // A finger's later events stay with the element it started on, so as on the button itself it holds until lifted
    const onTouchEnd = (e) => {
        if (held && Array.from(e.changedTouches || []).some((t) => t.identifier === held.touch)) release(e);
    };
    const onBlur = (e) => { if (held?.mouse) release(e); };

    const listeners = [['pointerdown', onPointerDown], ['mousedown', onMouseDown], ['mousemove', onMouseMove],
        ['mouseup', onMouseUp], ['touchstart', onTouchStart], ['touchend', onTouchEnd], ['touchcancel', onTouchEnd]];
    const options = { capture: true, passive: false };
    for (const [type, fn] of listeners) win.addEventListener(type, fn, options);
    win.addEventListener('blur', onBlur);
    return () => {
        for (const [type, fn] of listeners) win.removeEventListener(type, fn, options);
        win.removeEventListener('blur', onBlur);
        held = null;
    };
}
