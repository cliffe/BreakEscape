/**
 * The casebook over a choose-one-clue screen (owner playtest point 15): the PC log's pick list and a
 * conversation's ask menu carry a Casebook button. It opens the carried casebook's board in its own layer over
 * the open minigame, which stays open underneath with the same options; closing the layer goes back to it.
 * Nothing is spent: the board is read-only here (no final call, no rite, no retry). Opening it changes no
 * timer and no clock: the world runs on, and the doom bar follows the mission's own `pauseIn` for the screen
 * underneath. If that screen ends or something else opens, the casebook closes first.
 *
 * The board is the real DeductionBoard (deduction-view.js), mounted on a small stand-in for the intel board
 * scene: the same params, social, globals, layers, close control and close that the board uses.
 */

import { registerModal } from './modal-stack.js';
import { heldCasebook } from './casebook-button.js';

const PEEK_ID = 'casebook-peek';
export const PEEK_FAILED = 'The casebook could not open.';
/** Shown over the casebook and used from the keyboard there: confirms, pop-ups, the incoming-call banner. */
const ABOVE = '.game-confirm-overlay, [data-focus-trap-include]';
/** Added to the page while the casebook is open, these are something else opening: the casebook closes. */
const TAKEOVER = '.minigame-container, [aria-modal="true"], [data-blocks-ring]';
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Runtime calls the peek refuses: each would end or replace the screen underneath. */
export const PEEK_BLOCKED = ['submitFinal', 'openRite', 'retryCall', 'declineRetry', 'finishDebrief', 'askHeldEnding'];

/** A view of the runtime with the blocked calls turned into no-ops (resolve false). */
export function peekRuntime(rt) {
    if (!rt) return null;
    return new Proxy(rt, {
        get(target, prop) {
            if (PEEK_BLOCKED.includes(prop)) return () => Promise.resolve(false);
            const v = target[prop];
            return typeof v === 'function' ? v.bind(target) : v;
        }
    });
}

/** True when the player carries a casebook for a deduction case, so the button has something to open. */
export function casebookPeekAvailable(w = window) {
    return !!(w?.gameScenario?.social?.deduction && heldCasebook(w));
}

export function isCasebookPeekOpen(w = window) {
    return !!w?.__casebookPeekOpen;
}

function addCss(doc, w, id, file) {
    if (doc.getElementById(id)) return;
    const link = doc.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    const ver = w.breakEscapeConfig?.assetsVersion;
    link.href = `/break_escape/css/${file}${ver ? `?v=${encodeURIComponent(ver)}` : ''}`;
    doc.head.appendChild(link);
}

/**
 * Open the casebook over the current screen. Resolves to the peek handle ({ close, board }) or null when there is
 * no casebook or one is already open. `loadModules` is for tests (defaults to the board's own modules).
 */
export async function openCasebookPeek({ doc = document, w = window, returnFocus = null, loadModules = null } = {}) {
    if (isCasebookPeekOpen(w) || !casebookPeekAvailable(w)) return null;
    const handle = { closed: false };
    w.__casebookPeekOpen = handle; // set before the import, so a double tap opens one
    const underneath = () => w.MinigameFramework?.currentMinigame || null;
    const opener = underneath();
    /** The board did not open: say so once, with the player back on the button. */
    const failed = (e) => {
        console.warn('casebook peek failed:', e);
        if (returnFocus?.isConnected !== false) returnFocus?.focus?.();
        w.gameAlert?.(PEEK_FAILED, 'warning', 'Casebook', 4000);
        return null;
    };
    let model;
    let view;
    try {
        addCss(doc, w, 'intel-board-deduction-css', 'intel-board-deduction.css');
        addCss(doc, w, 'intel-board-deduction-icons-css', 'intel-board-deduction-icons.css');
        [model, view] = await (loadModules ? loadModules()
            : Promise.all([import('../minigames/intel-board/deduction-model.js'), import('../minigames/intel-board/deduction-view.js')]));
    } catch (e) {
        if (w.__casebookPeekOpen === handle) w.__casebookPeekOpen = null;
        return failed(e);
    }
    if (underneath() !== opener) { // the screen underneath ended while the modules loaded
        if (w.__casebookPeekOpen === handle) w.__casebookPeekOpen = null;
        return null;
    }

    const outer = doc.createElement('div');
    outer.id = PEEK_ID;
    outer.className = 'minigame-container intel-board-container casebook-peek pixel-scroll';
    outer.setAttribute('role', 'dialog');
    outer.setAttribute('aria-modal', 'true');
    outer.setAttribute('aria-label', 'Casebook');
    outer.style.zIndex = '1600'; // over the minigame (1500), under the framework's own dialogs
    outer.style.background = '#06080c'; // solid: the book's own backdrop is see-through, and the screen underneath showed
    const inner = doc.createElement('div');
    inner.className = 'minigame-game-container intel-board-game-container pixel-scroll';
    outer.appendChild(inner);

    const layers = [];
    const listeners = [];
    let board = null;
    const scene = {
        params: { mode: 'deduction', view: 'board', allowSubmit: false, peek: true, runtime: peekRuntime(w.deductionRuntime) },
        get social() { return w.gameScenario?.social || {}; },
        get globals() { return w.gameState?.globalVariables || {}; },
        gameContainer: inner,
        root: null,
        closedByPlayer: false,
        playerCloseNoFollowUp: false,
        pushLayer(close, name = null) {
            const entry = { close, name };
            layers.push(entry);
            return () => { const i = layers.indexOf(entry); if (i !== -1) layers.splice(i, 1); };
        },
        buildCloseControl(label = 'Close casebook') {
            const btn = doc.createElement('button');
            btn.type = 'button';
            btn.className = 'se-overlay-close';
            btn.innerHTML = '&times;';
            btn.setAttribute('aria-label', label);
            btn.title = label;
            const onClick = (e) => { e.preventDefault?.(); e.stopPropagation?.(); scene.requestClose(); };
            btn.addEventListener('click', onClick);
            listeners.push(() => btn.removeEventListener('click', onClick));
            return btn;
        },
        requestClose() { if (board) board.requestClose(); else close(); },
        close() { close(); }
    };

    // Esc: the topmost board layer first, then the board's own close. The modal stack owns Esc while this is open,
    // so the screen underneath never sees it.
    const unregister = registerModal(() => {
        const top = layers[layers.length - 1];
        if (top) { top.close(); return; }
        scene.requestClose();
    });

    // Keys belong to the casebook while it is open. The chats and the log listen on window / document (Space to
    // continue, a number for a choice, the game's own keys), so a key pressed in the casebook stops at its edge,
    // and one aimed at anything underneath does nothing at all. A pop-up or call banner above keeps its keys.
    // Tab cycles inside the casebook (or the pop-up on top of it) and the banner. Esc is the modal stack's, above.
    const keepIn = (e) => { if (e.key !== 'Escape') e.stopPropagation?.(); };
    const guarded = new Set();
    const tabbable = (root) => {
        const mf = w.MinigameFramework;
        if (mf?._trapFocusables) return mf._trapFocusables(root, true);
        const roots = [root, ...Array.from(doc.querySelectorAll('[data-focus-trap-include]')).filter((h) => h !== root)];
        return roots.flatMap((r) => Array.from(r.querySelectorAll(FOCUSABLE))).filter((el) => !el.disabled && !el.hidden);
    };
    const cycle = (e) => {
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        const popups = doc.querySelectorAll('.game-confirm-overlay');
        const items = tabbable(popups[popups.length - 1] || outer);
        if (!items.length) return;
        const i = items.indexOf(doc.activeElement);
        const n = items.length;
        const next = i === -1 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n;
        items[next].focus?.();
        items[next].scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    };
    const keepOut = (e) => {
        if (e.key === 'Escape') return;
        if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) { cycle(e); return; }
        if (outer.contains(e.target)) return;
        const above = e.target?.closest?.(ABOVE);
        if (above) { // its own handlers hear the key; nothing further out does
            if (!guarded.has(above)) { guarded.add(above); above.addEventListener('keydown', keepIn); }
            return;
        }
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
    };
    outer.addEventListener('keydown', keepIn);
    w.addEventListener?.('keydown', keepOut, true);
    listeners.push(() => outer.removeEventListener('keydown', keepIn), () => w.removeEventListener?.('keydown', keepOut, true),
        () => { for (const el of guarded) el.removeEventListener('keydown', keepIn); });

    // The screen underneath ends, or something else opens: close first, so the player lands on the new thing.
    // Focus is left to the new thing.
    const leave = () => close({ refocus: false });
    const dispatcher = w.eventDispatcher;
    if (dispatcher?.on) {
        dispatcher.on('minigame_ended', leave);
        listeners.push(() => dispatcher.off?.('minigame_ended', leave));
    }
    if (w.MutationObserver) {
        const watch = new w.MutationObserver((records) => {
            const other = records.some((r) => Array.from(r.addedNodes).some((n) => n !== outer
                && n.nodeType === 1 && !n.matches(ABOVE) && n.matches(TAKEOVER)));
            if (other) leave();
        });
        watch.observe(doc.body, { childList: true });
        listeners.push(() => watch.disconnect());
    }

    function close({ refocus = true } = {}) {
        if (handle.closed) return;
        handle.closed = true;
        try { board?.leaving(); } catch (e) { /* the close goes on */ }
        try { board?.destroy(); } catch (e) { /* the close goes on */ }
        for (const off of listeners) off();
        unregister();
        outer.remove();
        if (w.__casebookPeekOpen === handle) w.__casebookPeekOpen = null;
        try { w.__casebookButtonStarted?.schedule?.(); } catch (e) { /* the badge catches up on the next event */ }
        if (refocus && returnFocus && typeof returnFocus.focus === 'function' && returnFocus.isConnected !== false) returnFocus.focus();
    }

    try {
        doc.body.appendChild(outer);
        board = new view.DeductionBoard(scene, model);
        board.mount();
        scene.root?.focus?.();
    } catch (e) {
        close({ refocus: false }); // no layer left, keys back
        return failed(e);
    }
    handle.close = close;
    handle.board = board;
    handle.element = outer;
    return handle;
}

/**
 * The Casebook button for a choose-one-clue screen, or null when the player has no casebook. `className` is the
 * screen's own button class, so it looks like that screen's other buttons. The press never reaches the screen's
 * own handlers (it would count as a pick).
 */
export function makeCasebookPeekButton({ doc = document, w = window, className = '', label = 'Casebook' } = {}) {
    if (!casebookPeekAvailable(w)) return null;
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = ['casebook-peek-button', className].filter(Boolean).join(' ');
    btn.setAttribute('data-control', 'casebook-peek');
    btn.textContent = label;
    btn.title = 'Open the casebook. Closing it brings you back here.';
    btn.addEventListener('click', (e) => {
        e.preventDefault?.();
        e.stopPropagation?.();
        openCasebookPeek({ doc, w, returnFocus: btn }).catch((err) => console.warn('casebook peek failed:', err));
    });
    return btn;
}
