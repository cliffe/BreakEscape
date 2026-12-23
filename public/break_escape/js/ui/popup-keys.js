// The read-only popup's own keys, on document so they work with focus on nothing (a click on the
// text or the backdrop). Tab and Shift+Tab cycle the popup's controls (and its text when that
// scrolls, so arrows can read it); Enter with no control focused closes it. A dialog, a confirm
// or the game menu over the popup keeps its own keys. The listener drops itself once the popup
// has gone. notifications.js calls it through window, so it needs no import of its own.
const CONTROLS = 'button, a[href], input, textarea, select, summary, [role="button"], [contenteditable], [data-focus-trap-include]';

function displayPopupKeys(overlay, close) {
    // A popup opened by an Enter press must not be closed by that same event
    const openingEvent = window.event;
    const onKeyDown = (e) => {
        if (!overlay.isConnected) { document.removeEventListener('keydown', onKeyDown, true); return; }
        if (e === openingEvent || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key !== 'Tab' && e.key !== 'Enter') return;
        const dialogs = document.querySelectorAll('.game-confirm-overlay');
        if (dialogs[dialogs.length - 1] !== overlay || document.querySelector('.game-menu-overlay.visible')) return;
        if (e.key === 'Enter') {
            if (e.target?.closest?.(CONTROLS)) return;
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) close();
            return;
        }
        const body = overlay.querySelector('.game-display-body');
        if (body && body.scrollHeight > body.clientHeight + 1) body.tabIndex = 0;
        else body?.removeAttribute('tabindex');
        // The minigame trap's list (it adds the incoming-call banner, which rings above the popup)
        const items = window.MinigameFramework?._trapFocusables?.(overlay, true)
            || Array.from(overlay.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')).filter((el) => !el.disabled);
        e.preventDefault();
        if (!items.length) return;
        const i = items.indexOf(document.activeElement);
        const step = e.shiftKey ? -1 : 1;
        items[i === -1 ? (e.shiftKey ? items.length - 1 : 0) : (i + step + items.length) % items.length].focus();
    };
    document.addEventListener('keydown', onKeyDown, true);
}

window.displayPopupKeys = displayPopupKeys;
