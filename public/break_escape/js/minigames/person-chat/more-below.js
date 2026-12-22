/**
 * The "More below" strip of a person chat (BL1): a tap scrolls the caption on by most of what
 * can be seen, never picks a choice and never moves the dialogue on.
 *
 * Kept free of the DOM apart from the optional scroll call, so the arithmetic and the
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
