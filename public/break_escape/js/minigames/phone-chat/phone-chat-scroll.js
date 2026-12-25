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
 * hold survives the choices panel filling in, and ends when the player scrolls or the
 * thread is pinned to its end (pin). Until the newest line has been reached, onUnseen
 * says whether any of what the thread opened on is still below the fold.
 *
 * A chat's live lines go through follow() instead of pin(): what arrived since the player
 * last read to the end goes to the end when it all fits, else the thread holds at its
 * first row with "▼ new" (a feedback card and the answer under it on a sideways phone).
 * A line typing out or being spoken is never held above its start. The player's reply,
 * and every line of a call or a voiced thread, still pin to the end. An answer's bubbles land
 * about 1.4 s apart and never move the hold, and a player who pages to the end between two of
 * them keeps the ones on screen; only a row landing after QUIET_MS without one
 * counts what is in full view as read, so a chat trickling in with no reply moves on.
 */

/** Slack for sub-pixel rounding when deciding the thread is at the bottom. */
const AT_BOTTOM_SLACK = 4;
/** Space left above the first unread row, so it does not touch the header. */
const HOLD_MARGIN = 6;
/** Kept in view from the last screen by pageDown: about a line of text. */
const PAGE_OVERLAP = 24;
/** How long a smooth scroll's own scroll events are not read as the player's. */
const SMOOTH_SCROLL_MS = 800;
/** No new row for this long: what is in full view counts as read when the next one lands. */
const QUIET_MS = 10000;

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
 * @returns {{ pin: Function, openAt: Function, follow: Function, markRead: Function, settle: Function, pageDown: Function, isPinned: Function, destroy: Function }}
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
    let following = false; // live lines are judged (follow), so a resize judges again
    let lastRow = null;    // the thread's last row when it was last judged
    let runStart = null;   // the first row since the player's reply or last read to the end
    let liveRow = null;    // the row typing out or being spoken: never held above it
    let readAll = false;   // rows drawn since markRead() are history, already read
    let userInput = false; // a wheel or touch since the thread last moved itself
    let away = false;      // the player moved off where the thread put them
    let touching = false;  // a finger is down: arrivals wait until it lifts
    let waited = false;    // something arrived while it was down
    let touchTop = 0;      // where the thread was when it went down
    let lastArrival = 0;   // when a new row last landed
    let caughtUp = false;  // the player has been at the end since then

    const rowTop = (row) => row.offsetParent === container
        ? row.offsetTop : row.offsetTop - container.offsetTop;
    // pretext-chrome leaves a following thread's scroll to this file
    const setFollowing = (on) => {
        following = on;
        if (!container?.dataset) return;
        if (on) container.dataset.pinFollow = '';
        else delete container.dataset.pinFollow;
    };

    /** Some of the last row is below the fold (the thread's own bottom margin doesn't count). */
    const endHidden = () => {
        if (isAtBottom(container)) return false;
        const last = container.lastElementChild;
        return !last?.offsetHeight
            || rowTop(last) + last.offsetHeight > container.scrollTop + container.clientHeight + 1;
    };

    const reportUnseen = () => {
        if (!unseen) return;
        const below = endHidden();
        // A hold can fit now and not once the replies fill in, so only a player who moved ends it
        if (!below && !held) unseen = false;
        opts.onUnseen?.(below);
    };

    /** Put the held row at the top, or the thread at its end if that comes first. */
    const applyHold = () => {
        if (held.isConnected === false) { releaseHold(); return; }   // the thread was redrawn
        // offsetTop, not a rect: the row's slide-in animation has it a few px low at first
        const end = container.scrollHeight - container.clientHeight;
        heldTop = Math.max(0, Math.min(end, rowTop(held) - HOLD_MARGIN));
        container.scrollTop = heldTop;
    };
    const releaseHold = (byPlayer = false) => {
        if (!held) return;
        held = null;
        pinned = isAtBottom(container);
        if (byPlayer) playerMoved();
    };
    const inFullView = (row) => rowTop(row) >= container.scrollTop - 1
        && rowTop(row) + (row.offsetHeight || 0) <= container.scrollTop + container.clientHeight + 1;
    /**
     * The player moved the thread: off the end it stays put. At the end all of it is read,
     * except mid-answer (a tap on "▼ new" with bubbles still landing): the rows on screen then
     * start the run, give or take a line, so the next bubbles don't push them off.
     */
    const playerMoved = () => {
        if (!isAtBottom(container)) { away = true; return; }
        away = false;
        caughtUp = true;
        if (now() - lastArrival >= QUIET_MS) runStart = null;
        const top = container.scrollHeight - container.clientHeight - PAGE_OVERLAP;
        while (runStart && rowTop(runStart) < top) runStart = runStart.nextElementSibling;
    };

    const toEnd = (smooth) => {
        held = null;
        pinned = true;
        userInput = false;
        if (smooth && typeof container.scrollTo === 'function') {
            ignoreScrollUntil = now() + SMOOTH_SCROLL_MS;
            container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
        } else {
            ignoreScrollUntil = 0;
            container.scrollTop = container.scrollHeight;
        }
        reportUnseen();
    };
    const holdAt = (row) => {
        // A smooth scroll still under way would read as the player moving: stop it first
        if (now() < ignoreScrollUntil) container.scrollTo?.({ top: container.scrollTop, behavior: 'auto' });
        ignoreScrollUntil = 0;
        pinned = false;
        userInput = false;
        if (held !== row) { held = row; unseen = true; }
        applyHold();
        reportUnseen();
    };
    /** The thread can show everything from `row` down at once. */
    const fits = (row) => container.scrollHeight - container.clientHeight <= rowTop(row) - HOLD_MARGIN;

    /** Judge what arrived since the player last read to the end: all in view, or held at its start. */
    const decide = (smooth, live) => {
        if (!container) return;
        const last = container.lastElementChild || null;
        if (readAll) { readAll = false; runStart = null; lastRow = last; }
        if (live && last) liveRow = last;
        if (last !== lastRow) {
            // New rows after everything was read start the run (a redrawn thread counts as read)
            if (runStart?.isConnected === false) runStart = null;
            if (caughtUp && now() - lastArrival >= QUIET_MS) runStart = null;
            caughtUp = false;
            if (!runStart) {
                runStart = !lastRow ? container.firstElementChild
                    : (lastRow.isConnected === false ? null : lastRow.nextElementSibling);
            }
            const firstNew = !lastRow ? container.firstElementChild
                : (lastRow.isConnected === false ? null : lastRow.nextElementSibling);
            lastRow = last;
            // Too tall now, after a quiet spell: the run starts after the leading rows already read
            if (runStart && now() - lastArrival >= QUIET_MS && !fits(runStart)) {
                while (runStart && runStart !== firstNew && runStart !== last && inFullView(runStart)) runStart = runStart.nextElementSibling;
            }
            lastArrival = now();
        }
        // Scrolled away by the player, or a finger down: only "▼ new" changes
        if (away || touching) {
            if (touching) waited = true;
            if (away && runStart && !unseen) unseen = true;
            reportUnseen();
            return;
        }
        let from = runStart;
        // A line typing out or being spoken stays in view: held no higher than its start
        if (from && liveRow && liveRow.isConnected !== false && rowTop(liveRow) > rowTop(from) && !fits(from)) from = liveRow;
        if (!from || fits(from)) toEnd(smooth);
        else holdAt(from);
    };

    const toBottom = () => {
        if (following && (held || pinned)) decide(false);
        else if (held) applyHold();
        else if (pinned && container) container.scrollTop = container.scrollHeight;
        reportUnseen();
    };

    const onScroll = () => {
        if (held) {
            // Its own scroll, or the browser pulling the thread back when it got shorter
            const moved = container.scrollTop - heldTop;
            if (Math.abs(moved) <= AT_BOTTOM_SLACK || (moved < 0 && isAtBottom(container))) return;
            releaseHold(true);
            reportUnseen();
            return;
        }
        reportUnseen();
        if (userInput || away) playerMoved();
        if (isAtBottom(container)) { pinned = true; return; }
        if (now() >= ignoreScrollUntil) pinned = false;
    };
    // The wheel or a touch is always the player, even mid smooth scroll
    const onUserScroll = () => { ignoreScrollUntil = 0; userInput = true; releaseHold(true); };
    // A touch may be a tap: only a scroll that moves the thread ends a hold (onScroll)
    const onTouch = (e) => {
        if (e?.touches?.length > 1) return;   // a second finger
        // A tap can stop a scroll to the end part way: finish it, or it reads as the player leaving
        if (pinned && now() < ignoreScrollUntil) container.scrollTop = container.scrollHeight;
        ignoreScrollUntil = 0;
        userInput = true;
        touching = true;
        waited = false;
        touchTop = container.scrollTop;
        // The end of a touch goes to the element it began on, even once that has been removed
        // (a finished line's cursor, a redrawn thread), and then never reaches the container
        if (e?.target && e.target !== container) {
            e.target.addEventListener?.('touchend', onTouchEnd, { passive: true, once: true });
            e.target.addEventListener?.('touchcancel', onTouchEnd, { passive: true, once: true });
        }
    };
    const onTouchEnd = (e) => {
        if (!touching || e?.touches?.length) return;   // already ended, or another finger is still down
        touching = false;
        // A quick flick can lift before its scroll event: count the move first, so it isn't undone
        if (Math.abs(container.scrollTop - touchTop) > AT_BOTTOM_SLACK) onScroll();
        if (waited && following) decide(false);
        waited = false;
    };

    container?.addEventListener?.('scroll', onScroll, { passive: true });
    container?.addEventListener?.('wheel', onUserScroll, { passive: true });
    container?.addEventListener?.('touchstart', onTouch, { passive: true });
    container?.addEventListener?.('touchend', onTouchEnd, { passive: true });
    container?.addEventListener?.('touchcancel', onTouchEnd, { passive: true });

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
        /**
         * Scroll to the last bubble and keep it there until the player scrolls up. Everything
         * shown counts as read; with opts.follow, live lines after it are judged (follow).
         */
        pin(smooth = true, { follow = false } = {}) {
            held = null;
            pinned = true;
            away = false;
            userInput = false;
            touching = false;
            setFollowing(follow);
            runStart = null;
            liveRow = null;
            readAll = false;
            lastRow = container?.lastElementChild || null;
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
            away = false;
            userInput = false;
            touching = false;
            readAll = false;
            runStart = row;
            caughtUp = false;
            lastRow = container.lastElementChild || null;
            lastArrival = now();
            applyHold();
            reportUnseen();
        },
        /**
         * A live line in a chat: the end when everything since the player last read to it
         * fits, else held at the first unread row. opts.live: the last row is typing out or
         * being spoken, so it is never held above.
         */
        follow(smooth = true, { live = false } = {}) {
            setFollowing(true);
            decide(smooth, live);
        },
        /** Rows drawn before the next follow() are history, already read. */
        markRead() { readAll = true; },
        /** The player asked for the next lines: about a screen of the thread further down. */
        pageDown() {
            if (!container) return;
            onUserScroll();
            const top = container.scrollTop + Math.max(PAGE_OVERLAP, container.clientHeight - PAGE_OVERLAP);
            container.scrollTo({ top, behavior: 'smooth' });
        },
        /** The panels round the thread changed: a chat judges again, else a hold stays and the rest goes to the end. */
        settle() {
            if (following) decide(true);
            else if (held) { applyHold(); reportUnseen(); }
            else this.pin();
        },
        isPinned: () => pinned,
        /** Called by the size observers; exposed for tests. */
        _onResize: toBottom,
        _onScroll: onScroll,
        destroy() {
            held = null;
            setFollowing(false);
            resizeObserver?.disconnect();
            mutationObserver?.disconnect();
            container?.removeEventListener?.('scroll', onScroll);
            container?.removeEventListener?.('wheel', onUserScroll);
            container?.removeEventListener?.('touchstart', onTouch);
            container?.removeEventListener?.('touchend', onTouchEnd);
            container?.removeEventListener?.('touchcancel', onTouchEnd);
        }
    };
}
