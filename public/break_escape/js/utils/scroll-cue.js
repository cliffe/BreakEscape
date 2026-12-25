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

// A finger that moves further than this on a label outside its box is a swipe, not a tap
const DRAG_SLOP_PX = 6;
// Everything a press is made of: on the label these go no further, and for a follow-on press
// none of them reaches what lies under it
const PRESS_TYPES = ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click', 'dblclick'];
const DOWN_TYPES = ['pointerdown', 'mousedown', 'touchstart'];
const END_TYPES = ['pointerup', 'mouseup', 'touchend'];
const WHEEL_LINE_PX = 16; // a wheel that counts in lines (deltaMode 1)

/**
 * Make a tap on a "More below" label scroll `box` on by most of what can be seen, as the person
 * chat's strip does. The label hides at the end of the scroll, so the second tap of a double tap
 * would land on whatever has just come into its place: that tap is dropped, wherever it lands.
 * One behaviour for every label (phone panels, AFTER_RELEASE row 60):
 *  - the label takes taps (pointer-events: auto, set here, so a CSS `pointer-events: none` that
 *    let swipes through to the list no longer swallows the tap);
 *  - no part of a press on the label (down, up, click) passes on to anything under or round it;
 *  - a swipe that starts on the label scrolls the box: natively when the label lies inside the box
 *    (a sticky foot), and by following the finger when it is a strip outside the box (the label
 *    then takes touch-action: none so the page does not pan instead); a wheel on it scrolls the box;
 *  - a hidden label (hidden, display: none or visibility: hidden, inline or from CSS) takes nothing.
 * @param {HTMLElement} box - what scrolls
 * @param {HTMLElement} cue - the label
 * @param {object} [o]
 * @param {HTMLElement} [o.root] - holds both; taps are watched here (default: box). The label is
 *   always watched itself too, so a label outside `root`, or not yet in the page, still works.
 * @param {() => number} [o.coverPx] - height of the label where it lies over the box's foot
 * @param {boolean} [o.reach] - also take a finger's tap just above or beside the label
 * @returns {() => void} detach
 */
export function scrollOnWhenTapped(box, cue, { root = box, coverPx = () => 0, reach = false } = {}) {
    const doc = cue.ownerDocument || globalThis.document;
    const viewOf = () => cue.ownerDocument?.defaultView || doc?.defaultView || null;
    let last = null; // the last tap on the label
    let guard = null; // { win, timer }: the follow-on watch, armed only just after a tap
    let drag = null; // a finger that went down on a label outside the box
    let swallow = false; // the click that ends a swipe on the label is not a tap
    const seen = new WeakSet(); // a press heard at root and again on the label is handled once
    // Where the press now under way began: true on the label, false elsewhere, null when none is known
    // (a keyboard or script click). Only a press that began on the label has its end events taken.
    let press = null;
    const outside = () => !(box === cue || box.contains?.(cue));

    if (cue.style) {
        cue.style.pointerEvents = 'auto';
        cue.style.cursor = 'pointer';
        if (outside()) cue.style.touchAction = 'none';
    }

    const isFollowOn = (x, y, at) => !!last && at - last.at >= 0 && at - last.at < DOUBLE_TAP_MS
        && Math.hypot(x - last.x, y - last.y) <= DOUBLE_TAP_PX;
    const scrollOn = () => {
        const view = box.clientHeight || 0;
        const step = Math.max(Math.round(view / 3), view - coverPx() - OVERLAP_PX, 1);
        const top = Math.min(step, Math.max(0, box.scrollHeight - view - box.scrollTop));
        const reduced = !!viewOf()?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        if (typeof box.scrollBy === 'function') box.scrollBy({ top, behavior: reduced ? 'auto' : 'smooth' });
        else box.scrollTop += top;
    };
    const shown = () => {
        if (cue.hidden || cue.isConnected === false) return false;
        if (cue.style?.display === 'none' || cue.style?.visibility === 'hidden') return false;
        try {
            const cs = viewOf()?.getComputedStyle?.(cue);
            if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
        } catch (e) { /* no layout: the inline checks stand */ }
        return true;
    };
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
    const xy = (e) => {
        const t = e.changedTouches?.[0] || e.touches?.[0];
        return t ? { x: t.clientX, y: t.clientY } : { x: e.clientX, y: e.clientY };
    };
    // After a tap, for one double-tap time, a press at the same spot anywhere in the panel that holds
    // the box and the label is dropped, heard on the window before any handler in the page: what slid
    // or showed into the label's place (a reply, a tile, an item, the row under a strip) never takes it
    const panelOf = () => {
        let p = root && root !== cue ? root : box;
        while (p && !(p === cue || p.contains?.(cue))) p = p.parentElement;
        return p || cue.parentElement || cue;
    };
    const onFollowOn = (e) => {
        const { x, y } = xy(e);
        const followOn = isFollowOn(x, y, Date.now());
        // A drag begun elsewhere since the tap keeps its end events, wherever it is let go
        if (guard && DOWN_TYPES.includes(e.type)) guard.elsewhere = !followOn;
        if (guard?.elsewhere && END_TYPES.includes(e.type)) return;
        if (!followOn) return;
        if (!guard?.panel?.contains?.(e.target)) return;
        if (e.target === cue || cue.contains?.(e.target)) return; // the label itself scrolls on
        if (e.type === 'click' || e.type === 'dblclick' || e.type === 'mousedown') e.preventDefault();
        e.stopImmediatePropagation();
    };
    const disarm = () => {
        if (!guard) return;
        for (const t of PRESS_TYPES) guard.win.removeEventListener(t, onFollowOn, true);
        guard.win.clearTimeout?.(guard.timer);
        guard = null;
    };
    const arm = () => {
        const win = viewOf();
        if (!win?.addEventListener) return;
        if (!guard) for (const t of PRESS_TYPES) win.addEventListener(t, onFollowOn, true);
        else win.clearTimeout?.(guard.timer);
        guard = { win, panel: panelOf(), timer: win.setTimeout?.(disarm, DOUBLE_TAP_MS) };
    };

    const onCueOrIn = (target) => target === cue || !!cue.contains?.(target);
    const onPress = (e) => {
        // Nothing to do with a moving pointer unless a finger on the label is dragging the box
        if (e.type === 'pointermove' && !drag) return;
        if (seen.has(e)) return;
        // A move on the label is left to the label's own listener, which may preventDefault (the root's is passive)
        if (e.type === 'pointermove' && e.currentTarget !== cue && onCueOrIn(e.target)) return;
        seen.add(e);
        if (e.type === 'pointermove') {
            if (drag.id !== undefined && e.pointerId !== undefined && e.pointerId !== drag.id) return;
            const dy = e.clientY - drag.y;
            if (!drag.moved && Math.abs(dy) <= DRAG_SLOP_PX) return;
            drag.moved = true;
            box.scrollTop = drag.top - dy;
            if (e.currentTarget === cue) e.preventDefault();
            return;
        }
        const now = Date.now();
        const down = DOWN_TYPES.includes(e.type);
        const end = END_TYPES.includes(e.type);
        const here = () => onCueOrIn(e.target) || inReach(e);
        // A press that began on the label is taken to its end, even if the label has gone meanwhile.
        // A click with no press of its own (keyboard, script: detail 0) scrolls; an end event from a
        // press that began elsewhere passes untouched.
        let onCue;
        if (end) onCue = press === true && here();
        else if (e.type === 'click') onCue = here() && (press === true || ((press === null || e.detail === 0) && shown()));
        else onCue = shown() && here();
        if (e.type === 'pointerdown') press = onCue;
        else if (down) press = press === null || onCue ? onCue : press; // touch and mouse events after a pointerdown
        if (e.type === 'pointercancel') {
            drag = null;
            press = null;
            return;
        }
        if (e.type === 'pointerup' && drag && (drag.id === undefined || e.pointerId === undefined || e.pointerId === drag.id)) {
            if (drag.moved) swallow = true;
            drag = null;
        }
        const began = press;
        if (e.type === 'click') press = null;
        else if (end && !onCue && press === true && e.type !== 'touchend') press = null; // let go off the label
        if (!onCue) {
            // Before the guard is armed (a test clock, a slow frame) root still drops a follow-on
            const { x, y } = xy(e);
            if (PRESS_TYPES.includes(e.type) && !(end && began === false) && isFollowOn(x, y, now)) {
                if (e.type === 'click' || e.type === 'dblclick') e.preventDefault();
                e.stopImmediatePropagation();
            }
            return;
        }
        if (e.type === 'wheel') {
            if (!outside()) return; // inside the box the wheel scrolls it already
            e.preventDefault();
            e.stopImmediatePropagation();
            const unit = e.deltaMode === 1 ? WHEEL_LINE_PX : e.deltaMode === 2 ? box.clientHeight || 0 : 1;
            box.scrollTop += (e.deltaY || 0) * unit;
            return;
        }
        if (e.type === 'pointerdown') {
            swallow = false; // a swipe that brought no click leaves nothing over
            if (e.pointerType && e.pointerType !== 'mouse' && outside()) {
                drag = { id: e.pointerId, y: e.clientY, top: box.scrollTop, moved: false };
                try { cue.setPointerCapture?.(e.pointerId); } catch (err) { /* synthetic pointer */ }
            }
        }
        // No part of the press goes on: not to the list under the label, nor to the panel or the
        // game round it. Default actions stay (a finger on a sticky label still scrolls its box).
        if (e.type === 'mousedown' || e.type === 'click' || e.type === 'dblclick') e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type !== 'click') return;
        if (swallow) { swallow = false; return; }
        last = { x: e.clientX, y: e.clientY, at: now };
        arm();
        scrollOn();
    };
    const types = [...PRESS_TYPES, 'pointermove', 'pointercancel', 'wheel'];
    const targets = root && root !== cue ? [root, cue] : [cue];
    // The label's own listeners may preventDefault. On the root they are passive wherever nothing does,
    // and it takes no wheel (only the label's own wheel is acted on), so the panel's scrolling never waits.
    const listen = (method) => {
        for (const el of targets) {
            for (const t of types) {
                if (el !== cue && t === 'wheel') continue;
                const passive = el !== cue && !['mousedown', 'click', 'dblclick'].includes(t);
                el[method](t, onPress, { capture: true, passive });
            }
        }
    };
    listen('addEventListener');
    return () => {
        listen('removeEventListener');
        disarm();
    };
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
// opts.hiddenBelow: () => px of real content below the visible foot (negative when it ends above it),
// for a box whose padding and frames should not count. null leaves the box's own sizes to decide.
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
        const real = opts.hiddenBelow?.() ?? null;
        // With a measure, the label has its line when the content would not fit from the top
        const show = phone && (real === null ? hidden : real + scroller.scrollTop) > END_SLACK_PX;
        cue.style.display = show ? 'block' : 'none';
        if (on !== show) scroller.classList?.toggle(MORE_BELOW_SHOWN_CLASS, show);
        const left = scroller.scrollHeight - padOf() - scroller.clientHeight - scroller.scrollTop;
        cue.style.visibility = (real === null ? left : real) > END_SLACK_PX ? 'visible' : 'hidden';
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
