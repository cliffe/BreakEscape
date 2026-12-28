/**
 * The "More below" strip of a person chat (BL1): a tap scrolls the caption on by most of what
 * can be seen, never picks a choice and never moves the dialogue on.
 *
 * Kept free of the DOM apart from the scroll call and the strip's listeners, so the arithmetic and the
 * double-tap guard can be tested in node.
 */

// Same values as the chat's Skip guard (ChoiceTapGuard): two presses this close, in one place, are one gesture
export const MORE_TAP_MS = 500;
export const MORE_TAP_PX = 48;
// What stays on screen from the last view, so a choice cut by the edge is never stepped over
export const MORE_OVERLAP_PX = 32;

/**
 * How far one tap scrolls: the height that can be seen, less the strip when it lies over the
 * foot, less a little overlap. Never less than a third of the box, never past the end.
 */
export function moreBelowStep({ clientHeight, scrollHeight, scrollTop, coverPx = 0, overlapPx = MORE_OVERLAP_PX }) {
    const view = Math.max(0, (clientHeight || 0) - Math.max(0, coverPx || 0));
    const step = Math.max(Math.round((clientHeight || 0) / 3), view - overlapPx, 1);
    const room = Math.max(0, (scrollHeight || 0) - (clientHeight || 0) - (scrollTop || 0));
    return Math.min(step, room);
}

/**
 * Remembers the last tap on the strip. When the caption reaches its end the strip hides, and the
 * second tap of a double tap would land on the choice that has just scrolled into that place.
 */
export class MoreBelowTapGuard {
    constructor() { this.last = null; }

    /** A tap on the strip, at client x/y, time `at` in ms. */
    tapped(x, y, at) { this.last = { x, y, at }; }

    /** Is a press at x/y, time `at`, the rest of a gesture begun on the strip? */
    isFollowOn(x, y, at) {
        const p = this.last;
        if (!p) return false;
        const dt = at - p.at;
        return dt >= 0 && dt < MORE_TAP_MS && Math.hypot(x - p.x, y - p.y) <= MORE_TAP_PX;
    }
}

/** Scroll `area` by one strip step. `reduced`: jump rather than glide. Returns the distance. */
/**
 * How much of the caption's box the "More below" strip covers, in px: the strip is laid over the
 * caption's foot in some layouts and sits outside it (in the Skip lane, or under a lifted column) in
 * others. Rects are getBoundingClientRect()s; none or no layout gives 0.
 */
export function stripOverlapPx(areaRect, stripRect) {
    if (!areaRect || !stripRect) return 0;
    if (!(stripRect.right > areaRect.left && stripRect.left < areaRect.right)) return 0;
    const top = Math.max(areaRect.top, stripRect.top);
    const bottom = Math.min(areaRect.bottom, stripRect.bottom);
    return Math.max(0, Math.round(bottom - top));
}

/** The smallest thing worth a "More below": one line of the chat's smallest text, in px. */
export const MORE_LINE_PX = 16;

/**
 * How much of what the caption box holds is under its bottom edge, in px. The scroll range also
 * counts padding, which hides nothing, so this measures to the lowest thing drawn: a button, or an
 * element with its own words or no children. With no layout to measure it is the scroll range.
 */
export function hiddenBelowPx(area) {
    const range = area.scrollHeight - area.clientHeight - area.scrollTop;
    if (!(range > 0) || typeof area.querySelectorAll !== 'function') return range;
    let lowest = null;
    for (const el of area.querySelectorAll('*')) {
        const drawn = el.tagName === 'BUTTON' || !el.firstElementChild
            || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!drawn) continue;
        const r = el.getBoundingClientRect();
        if (r.height > 0 && (lowest === null || r.bottom > lowest)) lowest = r.bottom;
    }
    return lowest === null ? range : Math.min(range, Math.round(lowest - area.getBoundingClientRect().bottom));
}

export function scrollCaptionOn(area, { coverPx = 0, reduced = false } = {}) {
    if (!area) return 0;
    const top = moreBelowStep({
        clientHeight: area.clientHeight, scrollHeight: area.scrollHeight, scrollTop: area.scrollTop, coverPx,
    });
    if (top <= 0) return 0;
    if (typeof area.scrollBy === 'function') area.scrollBy({ top, behavior: reduced ? 'auto' : 'smooth' });
    else area.scrollTop += top;
    return top;
}

// A press that moves further than this is a drag, not a tap
export const MORE_DRAG_PX = 10;
// A wheel that reports lines rather than pixels
const WHEEL_LINE_PX = 16;

/**
 * The strip is not inside the caption, so a wheel turn or a swipe begun on it would scroll
 * nothing: forward both to `area`. A drag never counts as a tap; `onDragEnd(x, y)` hears where
 * it finished. Returns { wasDrag, detach }; wasDrag() answers once, for the click after a drag.
 */
export function forwardStripScroll(strip, area, { onDragEnd } = {}) {
    let press = null;
    let dragged = false;
    const scroll = (top) => {
        if (!top) return;
        if (typeof area.scrollBy === 'function') area.scrollBy({ top, behavior: 'auto' });
        else area.scrollTop += top;
    };
    const wheel = (e) => {
        if (e.ctrlKey) return; // pinch zoom
        e.preventDefault();
        const unit = e.deltaMode === 1 ? WHEEL_LINE_PX : e.deltaMode === 2 ? area.clientHeight : 1;
        scroll(e.deltaY * unit);
    };
    const down = (e) => {
        dragged = false;
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, lastY: e.clientY };
    };
    const move = (e) => {
        if (!press || e.pointerId !== press.id) return;
        // A mouse button let go off the strip sends no pointerup here
        if (e.pointerType === 'mouse' && e.buttons === 0) { press = null; return; }
        if (!dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= MORE_DRAG_PX) return;
        dragged = true;
        // A mouse drag never scrolled the caption, so only a finger or pen moves it
        if (e.pointerType !== 'mouse') scroll(press.lastY - e.clientY);
        press.lastY = e.clientY;
    };
    const up = (e) => {
        if (!press || e.pointerId !== press.id) return;
        press = null;
        if (dragged) onDragEnd?.(e.clientX, e.clientY);
    };
    const listeners = { wheel, pointerdown: down, pointermove: move, pointerup: up, pointercancel: up };
    for (const [type, fn] of Object.entries(listeners)) strip.addEventListener(type, fn, { passive: false });
    return {
        wasDrag() { const was = dragged; dragged = false; return was; },
        detach() {
            for (const [type, fn] of Object.entries(listeners)) strip.removeEventListener(type, fn);
            press = null;
        },
    };
}
