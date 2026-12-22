/**
 * companion/panel.js - the feedback drawer, its HUD button and keyboard isolation.
 *
 * Plain DOM, built with createElement; every string from the server or the player goes in
 * with textContent. The drawer never pauses the game and never closes or changes a minigame
 * under it (review T9).
 *
 * Keys (review T3): one window capture listener for keydown, keyup and keypress, added when
 * the panel is created. Window capture runs before the game's document listeners and before
 * Phaser's window listener, so a key whose target is inside the open drawer is stopped there:
 * the game never sees it, and Esc closes only the drawer. F8 toggles from anywhere. With the
 * drawer closed nothing is stopped except F8.
 *
 * Walking: opening the drawer outside a minigame cancels a tap-to-walk and releases held walk
 * keys. The release is one marked synthetic keyup on the field: it reaches the player's
 * document listener (core/player.js drops every held key for a key aimed at a text field)
 * and is stopped on document before Phaser's window listener sees it.
 */
export const CHIPS = [
    ['bug', 'Bug'], ['confusing', 'Confusing'], ['boring', 'Boring'],
    ['looks_wrong', 'Looks wrong'], ['great', 'Great'], ['idea', 'Idea']
];

const KEY_EVENTS = ['keydown', 'keyup', 'keypress'];
const POINTER_EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'wheel', 'contextmenu'];

function el(doc, tag, attrs = {}, text = null) {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === 'className') node.className = v;
        else node.setAttribute(k, v);
    }
    if (text !== null) node.textContent = text;
    return node;
}

/**
 * Builds the button and drawer and appends them to body.
 * `onOpen()` runs before the drawer is shown (the picture is taken there).
 * `onSubmit({ kind, text })` resolves to { ok, n } or { ok:false, message }.
 */
export function createPanel({ doc = globalThis.document, win = globalThis.window, onOpen = () => {}, onSubmit = async () => ({ ok: false, message: 'Not ready.' }) } = {}) {
    const passThrough = new WeakSet();
    let open = false;
    let kind = null;
    let sending = false;
    let prevFocus = null;

    const button = el(doc, 'button', { type: 'button', id: 'be-companion-button', className: 'be-companion-button', 'aria-label': 'Feedback panel (F8)', title: 'Feedback (F8)' }, 'Guide');

    const root = el(doc, 'aside', { id: 'be-companion-panel', className: 'be-companion-panel', role: 'dialog', 'aria-label': 'Feedback', hidden: '' });
    const header = el(doc, 'div', { className: 'be-companion-header' });
    const title = el(doc, 'span', { className: 'be-companion-title' }, 'Feedback (F8)');
    const more = el(doc, 'button', { type: 'button', className: 'be-companion-more' }, 'Write more');
    const close = el(doc, 'button', { type: 'button', className: 'be-companion-close', 'aria-label': 'Close' }, 'X');
    header.append(title, more, close);

    const status = el(doc, 'p', { className: 'be-companion-status' }, '');
    const chips = el(doc, 'div', { className: 'be-companion-chips', role: 'group', 'aria-label': 'Kind' });
    const chipButtons = CHIPS.map(([k, label]) => {
        const b = el(doc, 'button', { type: 'button', className: 'be-companion-chip', 'data-kind': k, 'aria-pressed': 'false' }, label);
        chips.append(b);
        return b;
    });
    const field = el(doc, 'textarea', { className: 'be-companion-field', rows: '3', maxlength: '2000', 'aria-label': 'Feedback text', placeholder: 'What did you notice?' });
    const hint = el(doc, 'p', { className: 'be-companion-hint' }, 'Enter saves. Shift+Enter for a new line. Esc closes.');
    const actions = el(doc, 'div', { className: 'be-companion-actions' });
    const save = el(doc, 'button', { type: 'button', className: 'be-companion-save' }, 'Save');
    actions.append(save);
    const result = el(doc, 'p', { className: 'be-companion-result', role: 'status', 'aria-live': 'polite' }, '');
    root.append(header, status, chips, field, hint, actions, result);

    const narrow = () => !!win?.matchMedia?.('(max-width: 600px)')?.matches;

    function setKind(k) {
        kind = k;
        for (const b of chipButtons) b.setAttribute('aria-pressed', b.dataset.kind === k ? 'true' : 'false');
    }

    function showResult(text, ok) {
        result.textContent = text;
        result.classList.toggle('be-companion-result--error', !ok);
    }

    // A Q released while the drawer has the focus never reaches the game, so lower the guard now
    function endGuard() {
        try { win?.playerCombat?.endBlock(); } catch (e) { /* the game may not be ready */ }
    }

    // K-b: Tab stays in the drawer, or Enter and Space would press something under it
    function cycleFocus(back) {
        const strip = root.classList.contains('be-companion--strip');
        const stops = strip ? [more, close] : [close, ...chipButtons, field, save].filter(n => !n.disabled);
        const at = stops.indexOf(doc.activeElement);
        const next = at < 0 ? (back ? stops.length - 1 : 0) : (at + (back ? -1 : 1) + stops.length) % stops.length;
        stops[next].focus();
    }

    function releaseMovement() {
        if (win?.MinigameFramework?.currentMinigame) return;
        try { win?.cancelClickToMove?.(); } catch (e) { /* the game may not be ready */ }
        try {
            const KE = win?.KeyboardEvent || globalThis.KeyboardEvent;
            const ev = new KE('keyup', { key: 'Unidentified', bubbles: true, cancelable: true });
            passThrough.add(ev);
            field.dispatchEvent(ev);
        } catch (e) { /* no KeyboardEvent here */ }
    }

    function expand() {
        root.classList.remove('be-companion--strip');
        try { field.focus({ preventScroll: true }); } catch (e) { field.focus(); }
    }

    function show() {
        if (open) return;
        try { onOpen(); } catch (e) { /* a failed picture must not stop the drawer */ }
        const active = doc.activeElement;
        prevFocus = (active && active !== doc.body && active !== button && !root.contains(active)) ? active : null;
        open = true;
        root.hidden = false;
        root.classList.remove('be-companion--strip');
        button.setAttribute('aria-expanded', 'true');
        expand();
        releaseMovement();
    }

    function hide() {
        if (!open) return;
        open = false;
        if (root.contains(doc.activeElement)) doc.activeElement.blur();
        root.hidden = true;
        if (!sending && !field.value.trim()) showResult('', true); // an old "Saved" must not greet the next open
        button.setAttribute('aria-expanded', 'false');
        const back = prevFocus;
        prevFocus = null;
        if (back && back.isConnected !== false && typeof back.focus === 'function') {
            try { back.focus({ preventScroll: true }); } catch (e) { /* gone */ }
        }
    }

    async function submit(chipKind = null) {
        if (sending) return;
        const text = field.value.trim();
        const k = chipKind || kind;
        if (!text && !k) { showResult('Type something or pick a chip.', false); return; }
        sending = true;
        save.disabled = true;
        showResult('Saving...', true);
        let r;
        try { r = await onSubmit({ kind: k, text }); } catch (e) { r = { ok: false, message: 'Not saved.' }; }
        sending = false;
        save.disabled = false;
        if (r?.ok) {
            showResult('Saved #' + String(r.n), true);
            field.value = '';
            setKind(null);
            if (narrow()) {
                // A phone: drop the keyboard and leave a one-line strip
                if (root.contains(doc.activeElement)) doc.activeElement.blur();
                root.classList.add('be-companion--strip');
            }
        } else {
            showResult(r?.message || 'Not saved.', false);
        }
    }

    // Keys: see the file comment
    const onKey = (e) => {
        if (passThrough.has(e)) return;
        if (e.key === 'F8' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.type === 'keydown' && !e.repeat) toggle();
            return;
        }
        if (!open || !root.contains(e.target)) return;
        e.stopImmediatePropagation();
        if (e.type !== 'keydown') return;
        if (e.key === 'Tab') {
            e.preventDefault();
            cycleFocus(e.shiftKey);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            hide();
        } else if (e.key === 'Enter' && e.target === field && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            submit();
        }
    };
    for (const t of KEY_EVENTS) win.addEventListener(t, onKey, true);
    // The release keyup reaches every document listener, then stops before window (Phaser)
    const onDocKeyUp = (e) => { if (passThrough.has(e)) e.stopPropagation(); };
    doc.addEventListener('keyup', onDocKeyUp);

    root.addEventListener('focusin', endGuard);

    // Taps on the drawer stay in the drawer
    const stop = (e) => e.stopPropagation();
    for (const t of POINTER_EVENTS) root.addEventListener(t, stop);

    // The HUD button never keeps the focus, so Space and Enter still reach the game after a click
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    close.addEventListener('click', () => hide());
    more.addEventListener('click', () => expand());
    save.addEventListener('click', () => submit());
    for (const b of chipButtons) {
        b.addEventListener('click', () => {
            const k = b.dataset.kind;
            // An empty field: the chip alone is the item (a quick "Great")
            if (!field.value.trim()) { submit(k); return; }
            setKind(kind === k ? null : k);
            try { field.focus({ preventScroll: true }); } catch (e) { /* headless */ }
        });
    }

    function toggle() { if (open) hide(); else show(); }

    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'be-companion-panel');
    doc.body.append(button, root);

    return {
        root, button, field, status,
        open: show,
        close: hide,
        toggle,
        isOpen: () => open,
        setStatus(text) { status.textContent = text; },
        showResult,
        submit,
        destroy() {
            for (const t of KEY_EVENTS) win.removeEventListener(t, onKey, true);
            doc.removeEventListener('keyup', onDocKeyUp);
            button.remove();
            root.remove();
        }
    };
}
