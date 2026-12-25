// A pixel "SCROLL >" cue for wide tables that scroll sideways on phones (sweep 3, K10 B).
// The cue is an in-flow line of its own, placed directly before the scroller in the same parent
// and aligned right, so it never covers table content. While more columns lie to the right it is
// visible; at the scroll end it is visibility:hidden (it keeps its height, so nothing jumps); when
// the table does not overflow, or the viewport is not touch-size (the framework's phone rule, so a
// landscape phone counts), it is display:none and takes no space. Text is set with textContent.

export const SCROLL_CUE_PHONE_QUERY = '(max-width: 600px), (max-height: 500px)';
const END_SLACK_PX = 2;

// Pure show/hide rule: phone viewport and at least END_SLACK_PX of content still to the right.
export function shouldShowScrollCue({ isPhone, scrollLeft, clientWidth, scrollWidth }) {
    if (!isPhone) return false;
    return (scrollWidth - clientWidth - scrollLeft) > END_SLACK_PX;
}

const CUE_STYLE = {
    display: 'none',
    flex: '0 0 auto',
    width: 'fit-content',
    marginLeft: 'auto',
    marginBottom: '4px',
    pointerEvents: 'none',
    fontFamily: "'VT323', monospace",
    fontSize: '16px',
    lineHeight: '16px',
    padding: '2px 6px',
    border: '2px solid #ffffff',
    background: '#000000',
    color: '#ffffff',
    boxSizing: 'border-box',
    whiteSpace: 'nowrap'
};

// Attach a cue for `scroller` (an overflow-x:auto element). Returns { update, destroy, cue }.
// opts.group: an array shared by side-by-side scrollers. When any member overflows every member's
// cue takes its line (the others visibility:hidden), so paired panels keep their headers level.
// opts.insetToPadding: right margin = the scroller's own padding-right, so a cue that sits outside
// a padded scroller lines up with the content inside it.
export function attachScrollCue(scroller, opts = {}) {
    const doc = opts.document || scroller.ownerDocument || document;
    const win = opts.window || doc.defaultView || globalThis;
    const host = scroller.parentElement;
    if (!host) return { update() {}, destroy() {}, cue: null };

    const cue = doc.createElement('div');
    cue.className = 'scroll-cue';
    cue.setAttribute('aria-hidden', 'true');
    cue.textContent = 'SCROLL >';
    Object.assign(cue.style, CUE_STYLE);
    host.insertBefore(cue, scroller);

    const isPhone = () => !!(win.matchMedia && win.matchMedia(SCROLL_CUE_PHONE_QUERY).matches);

    const overflowsNow = (el) => (el.scrollWidth - el.clientWidth) > END_SLACK_PX;
    const group = Array.isArray(opts.group) ? opts.group : null;
    if (group) group.push(scroller);

    function update() {
        const phone = isPhone();
        const overflows = group ? group.some(overflowsNow) : overflowsNow(scroller);
        if (opts.insetToPadding && typeof win.getComputedStyle === 'function') {
            const pr = parseFloat(win.getComputedStyle(scroller).paddingRight);
            cue.style.marginRight = (pr > 0 ? pr : 0) + 'px';
        }
        const more = shouldShowScrollCue({
            isPhone: phone,
            scrollLeft: scroller.scrollLeft,
            clientWidth: scroller.clientWidth,
            scrollWidth: scroller.scrollWidth
        });
        // No overflow (or not a phone): no space. Overflow: always takes its line, hidden at the end.
        cue.style.display = (phone && overflows) ? 'block' : 'none';
        cue.style.visibility = more ? 'visible' : 'hidden';
    }

    // Scroll events can fire many times a frame: do the measuring once per animation frame.
    let pendingFrame = 0;
    const cancelFrame = (id) => { if (win.cancelAnimationFrame) win.cancelAnimationFrame(id); };
    function onScroll() {
        if (pendingFrame) return;
        if (typeof win.requestAnimationFrame !== 'function') { update(); return; }
        pendingFrame = win.requestAnimationFrame(() => { pendingFrame = 0; update(); });
    }

    scroller.addEventListener('scroll', onScroll);
    win.addEventListener('resize', update);
    let observer = null;
    if (typeof win.ResizeObserver === 'function') {
        observer = new win.ResizeObserver(update);
        observer.observe(scroller);
    }
    let mutations = null;
    if (typeof win.MutationObserver === 'function') {
        mutations = new win.MutationObserver(update);
        mutations.observe(scroller, { childList: true, subtree: true });
    }
    update();

    return {
        cue,
        update,
        destroy() {
            scroller.removeEventListener('scroll', onScroll);
            win.removeEventListener('resize', update);
            if (pendingFrame) { cancelFrame(pendingFrame); pendingFrame = 0; }
            if (observer) observer.disconnect();
            if (mutations) mutations.disconnect();
            if (group) { const i = group.indexOf(scroller); if (i >= 0) group.splice(i, 1); }
            cue.remove();
        }
    };
}

// A finger's reach on a cue, in px: the drawn label is only 24 px tall
export const CUE_REACH_PX = 44;
// Two presses this close in time and place are one gesture, and what stays on screen from the last
// view: the same values as the person chat's strip (minigames/person-chat/more-below.js)
const DOUBLE_TAP_MS = 500;
const DOUBLE_TAP_PX = 48;
const OVERLAP_PX = 32;
// A tap in the reach round the label, but on one of these, belongs to the control
const CONTROLS = 'a, button, input, select, textarea, label, [role="button"], [tabindex], [onclick]';

/**
 * Make a tap on a "More below" label scroll `box` on by most of what can be seen, as the person
 * chat's strip does. The label hides at the end of the scroll, so the second tap of a double tap
 * would land on whatever has just come into its place: that tap is dropped.
 * @param {HTMLElement} box - what scrolls
 * @param {HTMLElement} cue - the label
 * @param {object} [o]
 * @param {HTMLElement} [o.root] - holds both; taps are watched here (default: box)
 * @param {() => number} [o.coverPx] - height of the label where it lies over the box's foot
 * @param {boolean} [o.reach] - also take a finger's tap just above or beside the label
 * @returns {() => void} detach
 */
export function scrollOnWhenTapped(box, cue, { root = box, coverPx = () => 0, reach = false } = {}) {
    let last = null; // the last tap on the label
    const isFollowOn = (x, y, at) => !!last && at - last.at >= 0 && at - last.at < DOUBLE_TAP_MS
        && Math.hypot(x - last.x, y - last.y) <= DOUBLE_TAP_PX;
    const scrollOn = () => {
        const view = box.clientHeight || 0;
        const step = Math.max(Math.round(view / 3), view - coverPx() - OVERLAP_PX, 1);
        const top = Math.min(step, Math.max(0, box.scrollHeight - view - box.scrollTop));
        const win = cue.ownerDocument?.defaultView;
        const reduced = !!win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        if (typeof box.scrollBy === 'function') box.scrollBy({ top, behavior: reduced ? 'auto' : 'smooth' });
        else box.scrollTop += top;
    };
    const shown = () => !cue.hidden && cue.style?.display !== 'none' && cue.style?.visibility !== 'hidden';
    // A box made focusable so that keys can scroll it is text to a finger, not a control: the box
    // itself, anything round the label, or a wrapper with no box of its own (display: contents)
    const onControl = (target) => {
        const hit = target?.closest?.(CONTROLS);
        if (!hit || hit === box || hit.contains?.(cue)) return false;
        return hit.ownerDocument?.defaultView?.getComputedStyle?.(hit)?.display !== 'contents';
    };
    const inReach = (e) => {
        if (!reach || !e.pointerType || e.pointerType === 'mouse' || onControl(e.target)) return false;
        const r = cue.getBoundingClientRect();
        const side = Math.max(0, (CUE_REACH_PX - r.width) / 2) + 8;
        return e.clientX >= r.left - side && e.clientX <= r.right + side
            && e.clientY <= r.bottom && e.clientY >= r.bottom - Math.max(CUE_REACH_PX, r.height);
    };
    const onPress = (e) => {
        const now = Date.now();
        const onCue = shown() && (e.target === cue || !!cue.contains?.(e.target) || inReach(e));
        if (onCue) {
            if (e.type !== 'click') return;
            e.preventDefault();
            e.stopImmediatePropagation();
            last = { x: e.clientX, y: e.clientY, at: now };
            scrollOn();
        } else if (isFollowOn(e.clientX, e.clientY, now)) {
            if (e.type === 'click') e.preventDefault();
            e.stopImmediatePropagation();
        }
    };
    const types = ['pointerdown', 'mousedown', 'pointerup', 'click'];
    for (const t of types) root.addEventListener(t, onPress, true);
    return () => { for (const t of types) root.removeEventListener(t, onPress, true); };
}

// The class on the box while its "MORE BELOW" cue shows, for CSS that makes room for the cue
// (css/notifications.css drops the read-only popup's bottom padding with it, never without it)
export const MORE_BELOW_SHOWN_CLASS = 'scroll-cue-below-shown';

// The same cue for a box that scrolls down: "MORE BELOW" held at the bottom of the box while
// content lies below (phone sweep 4, P80 and P81). The cue is the box's last child, sticky, and
// keeps its line at the scroll end so nothing jumps. The box must lay its children out in a column.
// A tap on it scrolls the box on (scrollOnWhenTapped).
// opts.anySize: show it on any screen size, for a box that can overflow a short desktop window too.
// opts.footer: a positioned row inside the box that sticks to its foot (a sticky confirm row). The
// cue then sits on that row's top edge at the right, a tab over the last strip of content, instead
// of a sticky line of its own that would land on top of the row. It takes no line in the box.
// opts.footerInset: the cue's right offset inside the footer (a CSS length), to line up with its padding.
export function attachMoreBelowCue(scroller, opts = {}) {
    const doc = opts.document || scroller?.ownerDocument || globalThis.document;
    const win = opts.window || doc?.defaultView || globalThis;
    if (!scroller?.appendChild || !doc?.createElement) return { update() {}, destroy() {}, cue: null };

    const cue = doc.createElement('div');
    cue.className = 'scroll-cue scroll-cue-below';
    cue.setAttribute('aria-hidden', 'true');
    cue.textContent = 'MORE BELOW';
    const footer = opts.footer?.appendChild ? opts.footer : null;
    if (footer) {
        // bottom: 100% puts the cue's 2px bottom border on the row's 2px top border
        Object.assign(cue.style, CUE_STYLE, {
            position: 'absolute', bottom: '100%', right: opts.footerInset || '0', zIndex: '2', marginBottom: '0'
        });
        footer.appendChild(cue);
    } else {
        Object.assign(cue.style, CUE_STYLE, { position: 'sticky', bottom: '0', zIndex: '1', marginBottom: '0' });
        scroller.appendChild(cue);
    }
    Object.assign(cue.style, { pointerEvents: 'auto', cursor: 'pointer' });
    const stopTaps = scrollOnWhenTapped(scroller, cue, {
        coverPx: () => (cue.offsetHeight || 0) + (footer?.offsetHeight || 0), reach: true
    });

    const styleOf = (el) => {
        const view = typeof win.getComputedStyle === 'function' ? win : doc.defaultView;
        try { return view?.getComputedStyle?.(el) || null; } catch (e) { return null; }
    };
    // With a footer row there is no empty strip to leave out: the row's negative margin covers the
    // box's bottom padding (backup-recovery-minigame.css, dusting.css), so content runs up to the row
    const padOf = () => (footer ? 0 : parseFloat(styleOf(scroller)?.paddingBottom) || 0);

    function update() {
        const phone = opts.anySize === true || !!(win.matchMedia && win.matchMedia(SCROLL_CUE_PHONE_QUERY).matches);
        // The cue's own line is not content to scroll to (on a footer it has no line)
        const own = (footer || cue.style.display === 'none') ? 0 : cue.offsetHeight || 0;
        const on = !!scroller.classList?.contains(MORE_BELOW_SHOWN_CLASS);
        // Nor is the box's bottom padding: a text that runs over by less than that is all in view. Taken
        // off at its size now, so CSS dropping it while the cue shows never changes the answer (no flip-flop)
        const hidden = scroller.scrollHeight - padOf() - own - scroller.clientHeight;
        const show = phone && hidden > END_SLACK_PX;
        cue.style.display = show ? 'block' : 'none';
        if (on !== show) scroller.classList?.toggle(MORE_BELOW_SHOWN_CLASS, show);
        const left = scroller.scrollHeight - padOf() - scroller.clientHeight - scroller.scrollTop;
        cue.style.visibility = left > END_SLACK_PX ? 'visible' : 'hidden';
    }

    scroller.addEventListener('scroll', update);
    win.addEventListener?.('resize', update);
    let observer = null;
    if (typeof win.ResizeObserver === 'function') {
        observer = new win.ResizeObserver(update);
        observer.observe(scroller);
    }
    let mutations = null;
    if (typeof win.MutationObserver === 'function') {
        mutations = new win.MutationObserver(update);
        mutations.observe(scroller, { childList: true, subtree: true });
    }
    update();

    return {
        cue,
        update,
        destroy() {
            stopTaps();
            scroller.removeEventListener('scroll', update);
            win.removeEventListener?.('resize', update);
            observer?.disconnect();
            mutations?.disconnect();
            scroller.classList?.remove(MORE_BELOW_SHOWN_CLASS);
            cue.remove();
        }
    };
}
