/**
 * Keep the phone thread scrolled to its last bubble (engine round 7, m06 M2).
 *
 * scrollToBottom() used to aim a smooth scroll at the thread's scrollHeight once. The
 * choices panel then filled in under the thread and took its height, so the scroll
 * ended short and the last bubble sat partly behind the choices. A window resize, or
 * the choices list changing height, left it short again.
 *
 * While the thread is "pinned" (the player hasn't scrolled up), any change in the
 * size of the thread, the choices panel or a bubble puts it back at the bottom. The
 * player scrolling up unpins it; scrolling back to the bottom pins it again. No
 * imports, so tests can load it on its own.
 *
 * A thread opened on unread messages is "held" on the first of them instead (openAt):
 * that row sits at the top, or the thread at its end when everything unread fits. The
 * hold survives the choices panel filling in, and ends when the player scrolls or a
 * new line arrives (pin). Until the newest line has been reached, onUnseen says whether
 * any of what the thread opened on is still below the fold.
 */

/** Slack for sub-pixel rounding when deciding the thread is at the bottom. */
const AT_BOTTOM_SLACK = 4;
/** Space left above the first unread row, so it does not touch the header. */
const HOLD_MARGIN = 6;
/** Kept in view from the last screen by pageDown: about a line of text. */
const PAGE_OVERLAP = 24;
/** How long a smooth scroll's own scroll events are not read as the player's. */
const SMOOTH_SCROLL_MS = 800;

/** True when `el` is scrolled to (or within a few px of) its end. */
export function isAtBottom(el) {
    if (!el) return true;
    return el.scrollTop + el.clientHeight >= el.scrollHeight - AT_BOTTOM_SLACK;
}

/**
 * @param {HTMLElement} container - the scrolling thread (messages container)
 * @param {Object} [opts]
 * @param {Array<HTMLElement>} [opts.watch] - other elements whose size moves the thread
 *   (the choices panel, the typing indicator)
 * @param {Function} [opts.onUnseen] - called with true while lines the thread was opened on
 *   are still hidden below, false once the player has reached the last
 * @param {Function} [opts.now] - clock, for tests
 * @param {Function} [opts.ResizeObserver] - for tests; defaults to the browser's
 * @param {Function} [opts.MutationObserver] - for tests; defaults to the browser's
 * @returns {{ pin: Function, openAt: Function, settle: Function, pageDown: Function, isPinned: Function, destroy: Function }}
 */
export function createBottomPin(container, opts = {}) {
    const now = opts.now || (() => Date.now());
    const RO = opts.ResizeObserver || globalThis.ResizeObserver;
    const MO = opts.MutationObserver || globalThis.MutationObserver;
    let pinned = true;
    let ignoreScrollUntil = 0;
    let held = null;      // the first unread row while the thread is held on it
    let heldTop = 0;      // where the hold last put the thread
    let unseen = false;   // opened on unread lines, and the last one not reached yet

    const reportUnseen = () => {
        if (!unseen) return;
        const below = !isAtBottom(container);
        // A hold can fit now and not once the replies fill in, so only a player who moved ends it
        if (!below && !held) unseen = false;
        opts.onUnseen?.(below);
    };

    /** Put the held row at the top, or the thread at its end if that comes first. */
    const applyHold = () => {
        if (held.isConnected === false) { releaseHold(); return; }   // the thread was redrawn
        // offsetTop, not a rect: the row's slide-in animation has it a few px low at first
        const rowTop = held.offsetParent === container
            ? held.offsetTop : held.offsetTop - container.offsetTop;
        const end = container.scrollHeight - container.clientHeight;
        heldTop = Math.max(0, Math.min(end, rowTop - HOLD_MARGIN));
        container.scrollTop = heldTop;
    };
    const releaseHold = () => {
        if (!held) return;
        held = null;
        pinned = isAtBottom(container);
    };

    const toBottom = () => {
        if (held) applyHold();
        else if (pinned && container) container.scrollTop = container.scrollHeight;
        reportUnseen();
    };

    const onScroll = () => {
        if (held) {
            // Its own scroll, or the browser pulling the thread back when it got shorter
            const moved = container.scrollTop - heldTop;
            if (Math.abs(moved) <= AT_BOTTOM_SLACK || (moved < 0 && isAtBottom(container))) return;
            releaseHold();
            reportUnseen();
            return;
        }
        reportUnseen();
        if (isAtBottom(container)) { pinned = true; return; }
        if (now() >= ignoreScrollUntil) pinned = false;
    };
    // The wheel or a touch is always the player, even mid smooth scroll
    const onUserScroll = () => { ignoreScrollUntil = 0; releaseHold(); };

    container?.addEventListener?.('scroll', onScroll, { passive: true });
    container?.addEventListener?.('wheel', onUserScroll, { passive: true });
    container?.addEventListener?.('touchstart', onUserScroll, { passive: true });

    const resizeObserver = RO ? new RO(toBottom) : null;
    if (resizeObserver && container) {
        resizeObserver.observe(container);
        for (const el of opts.watch || []) if (el) resizeObserver.observe(el);
        for (const child of container.children || []) resizeObserver.observe(child);
    }
    // Bubbles added later are watched too: a font or portrait loading can grow one
    const mutationObserver = (MO && resizeObserver && container) ? new MO(records => {
        for (const r of records) for (const n of r.addedNodes || []) {
            if (n && n.nodeType === 1) resizeObserver.observe(n);
        }
    }) : null;
    mutationObserver?.observe(container, { childList: true });

    return {
        /** Scroll to the last bubble and keep it there until the player scrolls up. */
        pin(smooth = true) {
            held = null;
            pinned = true;
            if (unseen) { unseen = false; opts.onUnseen?.(false); }
            if (!container) return;
            if (smooth && typeof container.scrollTo === 'function') {
                ignoreScrollUntil = now() + SMOOTH_SCROLL_MS;
                container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
            } else {
                ignoreScrollUntil = 0;
                container.scrollTop = container.scrollHeight;
            }
        },
        /** Hold the thread on `row`, the first unread one, until the player scrolls or a line arrives. */
        openAt(row) {
            if (!container || !row) return;
            ignoreScrollUntil = 0;
            pinned = false;
            held = row;
            unseen = true;
            applyHold();
            reportUnseen();
        },
        /** The player asked for the next lines: about a screen of the thread further down. */
        pageDown() {
            if (!container) return;
            onUserScroll();
            const top = container.scrollTop + Math.max(PAGE_OVERLAP, container.clientHeight - PAGE_OVERLAP);
            container.scrollTo({ top, behavior: 'smooth' });
        },
        /** The panels round the thread changed: keep a hold where it is, else go to the last bubble. */
        settle() {
            if (held) { applyHold(); reportUnseen(); }
            else this.pin();
        },
        isPinned: () => pinned,
        /** Called by the size observers; exposed for tests. */
        _onResize: toBottom,
        _onScroll: onScroll,
        destroy() {
            held = null;
            resizeObserver?.disconnect();
            mutationObserver?.disconnect();
            container?.removeEventListener?.('scroll', onScroll);
            container?.removeEventListener?.('wheel', onUserScroll);
            container?.removeEventListener?.('touchstart', onUserScroll);
        }
    };
}
