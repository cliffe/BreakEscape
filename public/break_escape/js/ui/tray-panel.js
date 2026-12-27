/**
 * The "All items" panel (TRAY_PLAN.md, 26 Dec): on a screen too narrow for the whole tray, the
 * tray's "more" cue (inventory.js #inventory-more) opens a grid of every carried item above it.
 *
 * The panel holds no item logic. A tap on a cell closes the panel and sends one click to the real
 * tray item, so locks, "use an item on", menus and keyring rules behave exactly as a tray tap.
 * X, Escape and a tap outside close it; it closes when a conversation, call or fight starts
 * (player-idle.js playerBusy) and will not open during one.
 *
 * A clear full-screen shade sits under the open panel, so a tap outside only closes it
 * (interaction-menu.js does the same): it never reaches the game canvas or a HUD button.
 *
 * Installed once from hud.js as window.trayPanel; inventory.js's cue calls window.trayPanel.toggle.
 */
import { playerBusy } from '../systems/player-idle.js';
import { measureHud } from './hud-lanes.js';

export const TRAY_PANEL_ID = 'tray-panel';
export const TRAY_SHADE_ID = 'tray-panel-shade';
const CUE_ID = 'inventory-more';
const CONTAINER_ID = 'inventory-container';
const HIDDEN_CLASS = 'tray-hidden';      // inventory.js TRAY_HIDDEN_CLASS
const BADGES = '.tray-badge, .phone-badge';
const POLL_MS = 250;
const SHADE_WAIT_MS = 400;               // longest the shade waits for a dismissing tap's click
const SHADE_HOLD_MS = 5000;     // safety: a press whose release never comes
// Sizes in CSS px, as in hud.css #tray-panel
const CELL = 60;
const MIN_CELL = 44;
const GAP = 4;
const GRID_EXTRA = 12 + 4 + 16;          // grid padding, panel border, scrollbar gutter
const HEAD = 44;
const FRAME_Y = 12 + 4 + 2;              // grid padding, panel border, the head's rule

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
        // Delayed barks are pending most of the time in a busy office: they do not count
        return playerBusy({ minigame: cur && !cur._ending ? cur : null, confirms: true, combat: true, ignoreDelayed: true });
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
    return [item?.src || '', itemName(item), item?.alt || '', slot.querySelector(BADGES)?.textContent || ''].join('|');
}

export function createTrayPanel(doc = document, win = window) {
    let panel = null;
    let grid = null;
    let title = null;
    let shade = null;
    let shadeTimer = null;
    let shadePressed = false;     // a press began on the shade: its release is swallowed too
    let open = false;
    let byKeyboard = false;
    let shown = [];               // slots in the grid, in order
    let poll = null;
    let observer = null;

    const cue = () => doc.getElementById(CUE_ID);
    const container = () => doc.getElementById(CONTAINER_ID);

    function hideShade() {
        clearTimeout(shadeTimer);
        shadeTimer = null;
        shadePressed = false;
        if (shade) shade.hidden = true;
    }

    function waitShade(ms) {
        clearTimeout(shadeTimer);
        shadeTimer = setTimeout(hideShade, ms);
        shadeTimer?.unref?.();
    }

    function buildShade() {
        shade = doc.createElement('div');
        shade.id = TRAY_SHADE_ID;
        shade.hidden = true;
        const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
        shade.addEventListener('pointerdown', (e) => {
            swallow(e);
            shadePressed = true;
            // The shade stays for this tap's click: without it the click lands on what is beneath
            close({ keepShade: true });
            waitShade(SHADE_HOLD_MS);
        });
        // The wait for the click counts from the release, so a slow press keeps the shade
        shade.addEventListener('pointerup', () => { if (shadePressed) waitShade(SHADE_WAIT_MS); });
        shade.addEventListener('mousedown', swallow);
        shade.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
        // A release of a press that began elsewhere (a walk held on the canvas) must get through
        const release = (e) => { if (shadePressed) swallow(e); };
        shade.addEventListener('mouseup', release);
        shade.addEventListener('touchend', release);
        shade.addEventListener('click', (e) => { swallow(e); hideShade(); close(); });
        shade.addEventListener('pointercancel', hideShade);
        doc.body.appendChild(shade);
    }

    function build() {
        if (panel) return panel;
        buildShade();
        panel = doc.createElement('div');
        panel.id = TRAY_PANEL_ID;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'All items');
        panel.hidden = true;
        const head = doc.createElement('div');
        head.className = 'tray-panel-head';
        title = doc.createElement('span');
        title.className = 'tray-panel-title';
        title.textContent = heading();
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

    /** The count tells a player there is more to scroll to when the grid does not all fit. */
    function heading() {
        return shown.length ? `All items (${shown.length})` : 'All items';
    }

    function render() {
        if (!panel) return;
        const slots = trayPanelSlots(container());
        const same = slots.length === shown.length && slots.every((s, i) => s === shown[i] && grid.children[i]?.dataset.key === cellKey(s));
        if (same) return;
        const focusedAt = [...grid.children].indexOf(doc.activeElement);
        grid.replaceChildren();
        shown = slots;
        title.textContent = heading();
        slots.forEach((slot) => {
            const item = slot.querySelector('.inventory-item');
            const cell = doc.createElement('button');
            cell.type = 'button';
            cell.className = 'tray-panel-item';
            cell.dataset.key = cellKey(slot);
            const name = itemName(item);
            const badgeEl = slot.querySelector(BADGES);
            const badge = badgeEl?.textContent || '';
            // The phone's badge counts unread messages; a tray rule's (capture log, shared phone) counts new things
            const counted = badgeEl?.classList.contains('phone-badge') ? 'unread' : 'new';
            // alt carries "(worn)" for a worn wearable (wearables.js)
            cell.setAttribute('aria-label', `${item.alt || name}${badge ? `, ${badge} ${counted}` : ''}`);
            const img = doc.createElement('img');
            img.src = item.src || '';
            img.alt = '';
            img.draggable = false;
            const type = item.getAttribute?.('data-type');
            if (type) img.setAttribute('data-type', type);
            cell.appendChild(img);
            if (badge) {
                const b = doc.createElement('span');
                b.className = 'tray-panel-badge';
                b.textContent = badge;
                cell.appendChild(b);
            }
            const label = () => { title.textContent = name; };
            cell.addEventListener('mouseenter', label);
            cell.addEventListener('focus', label);
            cell.addEventListener('mouseleave', () => { title.textContent = heading(); });
            cell.addEventListener('click', (e) => { e.stopPropagation(); pick(slot, e); });
            grid.appendChild(cell);
        });
        if (focusedAt >= 0) (grid.children[Math.min(focusedAt, grid.children.length - 1)] || panel.querySelector('.tray-panel-close'))?.focus?.();
        // The grid changed size under an open panel: place it and the lanes again
        if (open) {
            place();
            win.hudLanesRelayout?.();
        }
    }

    /** One click on the real tray item, at the tap's point, after the panel has closed. */
    function pick(slot, e) {
        // Something may have started since the last poll: nothing runs under it
        if (trayPanelBusy(win)) { close(); return; }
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
        const vw = win.innerWidth || 0;
        const vh = win.innerHeight || 0;
        const cr = cue()?.getBoundingClientRect?.();
        const right = cr && cr.width > 0 ? Math.max(4, vw - cr.right) : 8;
        const maxWidth = Math.max(120, Math.round(vw - right - 8));
        // As many columns as the items need, up to what fits: the panel is no wider than that
        const zoom = parseFloat(win.getComputedStyle?.(doc.documentElement).getPropertyValue('--hud-zoom')) || 1;
        const cell = Math.max(MIN_CELL, CELL * zoom);
        const fit = Math.floor((maxWidth - GRID_EXTRA + GAP) / (cell + GAP));
        grid.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(shown.length, fit))}, var(--tray-cell))`;
        const r = container()?.getBoundingClientRect?.();
        if (!r || !(r.height > 0)) return;
        panel.style.right = `${Math.round(right)}px`;
        panel.style.bottom = `${Math.round(vh - r.top + 4)}px`;
        panel.style.maxWidth = `${maxWidth}px`;
        // Under the top bar, and no more than 60% of the screen: the grid scrolls. Where that leaves
        // less than a row and a half (large HUD on a phone held sideways) it runs up over the top bar
        const topBar = measureHud(doc, win).topBarBottom || 0;
        const under = Math.min(r.top - topBar - 8, 0.6 * vh);
        const need = Math.max(MIN_CELL, HEAD * zoom) + FRAME_Y + 1.5 * cell;
        const height = under >= need ? under : Math.min(r.top - 8, Math.max(under, need));
        panel.style.maxHeight = `${Math.max(100, Math.round(height))}px`;
    }

    function setExpanded(v) {
        const b = cue();
        if (b) b.setAttribute('aria-expanded', v ? 'true' : 'false');
    }

    /** A press on something stacked above the shade. The shade handles its own presses. */
    function onOutside(e) {
        const t = e.target;
        if (t === shade || panel?.contains(t)) return;
        close();
    }

    function onKey(e) {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        // A focused cue keeps Space (player.js keysBelongToUi): only a key user gets it back
        close({ refocus: byKeyboard });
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
        hideShade();
        shade.hidden = false;
        panel.hidden = false;
        open = true;
        place();
        setExpanded(true);
        doc.addEventListener('pointerdown', onOutside, true);
        win.addEventListener?.('keydown', onKey, true);
        win.addEventListener?.('resize', place);
        const c = container();
        if (c && typeof win.MutationObserver === 'function') {
            observer = new win.MutationObserver(() => render());
            observer.observe(c, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'src', 'alt'] });
        }
        poll = setInterval(tick, POLL_MS);
        poll?.unref?.();
        if (keyboard) (grid.querySelector('button') || panel.querySelector('.tray-panel-close'))?.focus?.();
        win.hudLanesRelayout?.();
        return true;
    }

    function close({ refocus = false, keepShade = false } = {}) {
        // Also when already closed: a shade still waiting for its click goes
        if (!keepShade) hideShade();
        if (!open) return;
        open = false;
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
        title.textContent = heading();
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
