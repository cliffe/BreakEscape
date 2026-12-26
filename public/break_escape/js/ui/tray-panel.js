/**
 * The "All items" panel (TRAY_PLAN.md, 26 Dec): on a screen too narrow for the whole tray, the
 * tray's "more" cue (inventory.js #inventory-more) opens a grid of every carried item above it.
 *
 * The panel holds no item logic. A tap on a cell closes the panel and sends one click to the real
 * tray item, so locks, "use an item on", menus and keyring rules behave exactly as a tray tap.
 * X, Escape and a tap outside close it; it closes when a conversation, call or fight starts
 * (player-idle.js playerBusy) and will not open during one.
 *
 * Installed once from hud.js as window.trayPanel; inventory.js's cue calls window.trayPanel.toggle.
 */
import { playerBusy } from '../systems/player-idle.js';

export const TRAY_PANEL_ID = 'tray-panel';
const CUE_ID = 'inventory-more';
const CONTAINER_ID = 'inventory-container';
const HIDDEN_CLASS = 'tray-hidden';      // inventory.js TRAY_HIDDEN_CLASS
const BADGES = '.tray-badge, .phone-badge';
const NEW_CLASS = 'tray-panel-new';
const POLL_MS = 250;

/**
 * The tray's slots as the panel lists them (pure DOM read): every slot that holds an item and is
 * not hidden by a tray rule, in tray order, the pinned Notepad and phone included.
 */
export function trayPanelSlots(container) {
    if (typeof container?.querySelectorAll !== 'function') return [];
    return [...container.querySelectorAll(':scope > .inventory-slot')]
        .filter(s => !s.classList.contains(HIDDEN_CLASS) && s.querySelector('.inventory-item'));
}

/** True while a conversation, call (both minigames), confirm or fight is on. */
export function trayPanelBusy(win = globalThis.window) {
    const cur = win?.MinigameFramework?.currentMinigame;
    try {
        return playerBusy({ minigame: cur && !cur._ending ? cur : null, confirms: true, combat: true });
    } catch {
        return false;
    }
}

function itemName(item) {
    return item?.scenarioData?.name || item?.alt || 'Item';
}

/** What a cell shows for a slot: a change to any part draws the grid again. */
function cellKey(slot) {
    const item = slot.querySelector('.inventory-item');
    return [item?.src || '', itemName(item), slot.querySelector(BADGES)?.textContent || ''].join('|');
}

export function createTrayPanel(doc = document, win = window) {
    let panel = null;
    let grid = null;
    let title = null;
    let open = false;
    let byKeyboard = false;
    let shown = [];               // slots in the grid, in order
    let seen = null;              // slots shown when the panel last closed (null before the first open)
    let poll = null;
    let observer = null;

    const cue = () => doc.getElementById(CUE_ID);
    const container = () => doc.getElementById(CONTAINER_ID);

    function build() {
        if (panel) return panel;
        panel = doc.createElement('div');
        panel.id = TRAY_PANEL_ID;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'All items');
        panel.hidden = true;
        const head = doc.createElement('div');
        head.className = 'tray-panel-head';
        title = doc.createElement('span');
        title.className = 'tray-panel-title';
        title.textContent = 'All items';
        const x = doc.createElement('button');
        x.type = 'button';
        x.className = 'tray-panel-close';
        x.setAttribute('aria-label', 'Close');
        x.textContent = 'X';
        x.addEventListener('click', (e) => { e.stopPropagation(); close(); });
        head.append(title, x);
        grid = doc.createElement('div');
        grid.className = 'tray-panel-grid';
        panel.append(head, grid);
        doc.body.appendChild(panel);
        return panel;
    }

    function render() {
        if (!panel) return;
        const slots = trayPanelSlots(container());
        const same = slots.length === shown.length && slots.every((s, i) => s === shown[i] && grid.children[i]?.dataset.key === cellKey(s));
        if (same) return;
        const focusedAt = [...grid.children].indexOf(doc.activeElement);
        grid.replaceChildren();
        shown = slots;
        slots.forEach((slot) => {
            const item = slot.querySelector('.inventory-item');
            const cell = doc.createElement('button');
            cell.type = 'button';
            cell.className = 'tray-panel-item';
            cell.dataset.key = cellKey(slot);
            const name = itemName(item);
            cell.setAttribute('aria-label', name);
            if (seen && !seen.has(slot)) cell.classList.add(NEW_CLASS);
            const img = doc.createElement('img');
            img.src = item.src || '';
            img.alt = '';
            img.draggable = false;
            const type = item.getAttribute?.('data-type');
            if (type) img.setAttribute('data-type', type);
            cell.appendChild(img);
            const badge = slot.querySelector(BADGES);
            if (badge?.textContent) {
                const b = doc.createElement('span');
                b.className = 'tray-panel-badge';
                b.textContent = badge.textContent;
                cell.appendChild(b);
            }
            const label = () => { title.textContent = name; };
            cell.addEventListener('mouseenter', label);
            cell.addEventListener('focus', label);
            cell.addEventListener('mouseleave', () => { title.textContent = 'All items'; });
            cell.addEventListener('click', (e) => { e.stopPropagation(); pick(slot, e); });
            grid.appendChild(cell);
        });
        if (focusedAt >= 0) (grid.children[Math.min(focusedAt, grid.children.length - 1)] || panel.querySelector('.tray-panel-close'))?.focus?.();
    }

    /** One click on the real tray item, at the tap's point, after the panel has closed. */
    function pick(slot, e) {
        const item = slot?.isConnected ? slot.querySelector('.inventory-item') : null;
        const keyboard = byKeyboard;
        close({ refocus: keyboard });
        if (!item) return;
        // Bring the slot into the tray's view, so the player sees what was used (and a menu opened
        // with no pointer sits over it)
        try { win.revealTraySlot?.(slot); } catch { /* the click still goes */ }
        const MouseEv = win.MouseEvent || globalThis.MouseEvent;
        const at = e && (e.clientX || e.clientY) ? { clientX: e.clientX, clientY: e.clientY } : {};
        item.dispatchEvent(new MouseEv('click', { bubbles: true, cancelable: true, ...at }));
    }

    function place() {
        if (!panel) return;
        const c = container();
        const r = c?.getBoundingClientRect?.();
        const vw = win.innerWidth || 0;
        const vh = win.innerHeight || 0;
        if (!r || !(r.height > 0)) return;
        const cr = cue()?.getBoundingClientRect?.();
        const right = cr && cr.width > 0 ? Math.max(4, vw - cr.right) : 8;
        panel.style.right = `${Math.round(right)}px`;
        panel.style.bottom = `${Math.round(vh - r.top + 4)}px`;
        panel.style.maxWidth = `${Math.max(120, Math.round(vw - right - 8))}px`;
        panel.style.maxHeight = `${Math.max(100, Math.round(r.top - 8))}px`;
    }

    function setExpanded(v) {
        const b = cue();
        if (b) b.setAttribute('aria-expanded', v ? 'true' : 'false');
    }

    function onOutside(e) {
        const t = e.target;
        if (panel?.contains(t)) return;
        // The cue toggles on its own click: closing here too would reopen it at once
        if (t?.closest?.(`#${CUE_ID}`)) return;
        close();
    }

    function onKey(e) {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        close({ refocus: true });
    }

    function tick() {
        const b = cue();
        if (!b || b.hidden || trayPanelBusy(win)) { close(); return; }
        render();
    }

    function openPanel({ keyboard = false } = {}) {
        if (open) return true;
        if (trayPanelBusy(win)) return false;
        build();
        byKeyboard = keyboard;
        shown = [];
        render();
        if (!seen) seen = new Set(shown);
        place();
        panel.hidden = false;
        open = true;
        setExpanded(true);
        doc.addEventListener('pointerdown', onOutside, true);
        win.addEventListener?.('keydown', onKey, true);
        win.addEventListener?.('resize', place);
        const c = container();
        if (c && typeof win.MutationObserver === 'function') {
            observer = new win.MutationObserver(() => render());
            observer.observe(c, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'src'] });
        }
        poll = setInterval(tick, POLL_MS);
        poll?.unref?.();
        if (keyboard) (grid.querySelector('button') || panel.querySelector('.tray-panel-close'))?.focus?.();
        win.hudLanesRelayout?.();
        return true;
    }

    function close({ refocus = false } = {}) {
        if (!open) return;
        open = false;
        seen = new Set(shown);   // what the player has now seen: later arrivals are marked new
        const hadFocus = panel?.contains(doc.activeElement);
        panel.hidden = true;
        setExpanded(false);
        doc.removeEventListener('pointerdown', onOutside, true);
        win.removeEventListener?.('keydown', onKey, true);
        win.removeEventListener?.('resize', place);
        observer?.disconnect();
        observer = null;
        clearInterval(poll);
        poll = null;
        title.textContent = 'All items';
        if (refocus || hadFocus) cue()?.focus?.();
        win.hudLanesRelayout?.();
    }

    return {
        open: openPanel,
        close,
        toggle: (opts) => (open ? (close(opts), false) : openPanel(opts)),
        isOpen: () => open,
        refresh: render,
        tick,
    };
}

/** Install once as window.trayPanel. */
export function startTrayPanel(doc = document, win = window) {
    if (!doc || !win || win.trayPanel) return win?.trayPanel;
    win.trayPanel = createTrayPanel(doc, win);
    return win.trayPanel;
}
