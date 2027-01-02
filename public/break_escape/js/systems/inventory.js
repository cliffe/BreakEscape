// Inventory System
// Handles inventory management and display

// IMPORTANT: version must match all other imports of rooms.js — mismatched ?v= strings
// create separate module instances with separate rooms objects, causing state to diverge.
import { rooms } from '../core/rooms.js';
import InkEngine from './ink/ink-engine.js';
import { CSRF_TOKEN } from '../config.js';
import { setHudLabel, clearHudLabel } from '../ui/info-label.js';
import { inventoryBlockedByForcedMinigame } from './forced-minigame-guard.js';
import { markObjectConsumed } from './consumables.js';
import { deferredReadAction, handedNoteWording, markPendingRead } from '../utils/note-read-on-open.js';
import { foundNotePictureKey } from './found-note-sprite.js';

// The img is only as big as its sprite (the phone is 22x44 px), but the slot is 64px: a click
// on the slot beside the img is forwarded to the img's own click handler, with the pointer
// position, so the whole slot is the click target (touch minimum 32 px). A click on the img
// itself, or on anything inside it, is left alone.
export function forwardSlotPointer(slot, img) {
    slot.addEventListener('click', (e) => {
        if (e.target === img || img.contains(e.target)) return;
        img.dispatchEvent(new MouseEvent('click', { clientX: e.clientX, clientY: e.clientY, bubbles: false }));
    });
}

// The hover label belongs to the whole slot, so moving between the img and the slot margin
// neither clears nor re-sets it: it is set once on entering the slot, cleared once on leaving.
export function bindSlotHover(slot, getLabel) {
    // the caption's click acts on the item, so it carries the slot's img (none for a slot with no img)
    slot.addEventListener('mouseenter', () => {
        const img = slot.querySelector('img');
        setHudLabel(getLabel(), img ? { target: img } : undefined);
    });
    slot.addEventListener('mouseleave', () => clearHudLabel());
}

// Helper function to create a unique identifier for an item
export function createItemIdentifier(scenarioData) {
    if (!scenarioData) return 'unknown';
    // Identity is 'id'; a key that carries only the lock it opens falls back to that.
    const itemId = scenarioData.id || window.lockRef(scenarioData) || '';
    const itemName = scenarioData.name || 'unnamed';
    const itemType = scenarioData.type || 'unknown';
    
    // If we have an ID, use it for precise matching
    if (itemId) {
        return `${itemType}_${itemId}`;
    }
    // Otherwise fall back to type + name
    return `${itemType}_${itemName}`;
}

// Hover label of an inventory item: its plain name. A droppable item no longer says
// "(click to drop)": its click opens a menu that offers the drop (inventory-menu.js),
// and a touch screen never showed the hover label anyway. A worn wearable adds "(worn)".
export function inventoryHoverLabel(scenarioData) {
    const worn = globalThis.window?.wearables?.isWorn?.(scenarioData) === true;
    return worn && scenarioData?.name ? `${scenarioData.name} (worn)` : scenarioData?.name;
}

// ---------------------------------------------------------------------------
// The tray refresh (engine plan 5c)
//
// The tray is never rebuilt from state: window.inventory.items holds the slot
// elements themselves, and many places read that array to answer "does the
// player hold X". So nothing here removes an element or reorders the array.
// refreshInventoryTray() walks the array and decorates the slots that exist:
// a hidden class and a badge, from the rules registered with registerTrayRule.
// ---------------------------------------------------------------------------

// What the player is told when the server refuses a pick-up, whatever its reason,
// save the two refusals the player can understand or act on (below).
export const PICKUP_REFUSED_TEXT = "You can't take that.";
// The server's NetworkAccess::DEVICE_IN_USE, shown as it is
export const DEVICE_IN_USE_TEXT = 'That device is already in use';
// For the server's "Not signed in: <pc id>": a desktop whose session lapsed while open
export const SIGN_IN_AGAIN_TEXT = 'Sign in again to take files.';

/**
 * An item's addGlobal (a side-quest find, such as a file of Mythos tokens on a PC), which the
 * server counted once for this game and sent back as the add answer's addedGlobals. Added to the
 * client's copy by the task code's writer (objectives-manager.js applyGlobalWrites), so the token
 * bar grows at its next refresh. A top-up of the assistant's token global says so:
 * "+1,400 Mythos tokens". Returns the notice text, or null.
 *
 * The server sends a counted credit again on every later add of that item, marked creditId, in case
 * the first answer never arrived. Each creditId is applied once: the ids in the load's
 * itemGlobalsCredited are already in the loaded totals.
 */
export function applyAddedGlobals(answer, w = window) {
    const added = answer?.addedGlobals;
    if (!added || typeof added !== 'object' || Array.isArray(added)) return null;
    const amounts = Object.fromEntries(Object.entries(added).filter(([, n]) => Number.isFinite(n) && n !== 0));
    if (!Object.keys(amounts).length || !w.objectivesManager?.applyGlobalWrites) return null;
    if (typeof answer.creditId === 'string' && answer.creditId) {
        w.itemCreditsApplied ||= new Set(w.gameScenario?.itemGlobalsCredited || []);
        if (w.itemCreditsApplied.has(answer.creditId)) return null;
        w.itemCreditsApplied.add(answer.creditId);
    }
    w.objectivesManager.applyGlobalWrites({ addGlobal: amounts });
    const assistant = w.gameScenario?.networkView?.assistant;
    const tokenGlobal = typeof assistant?.tokensGlobal === 'string' ? assistant.tokensGlobal : null;
    const amount = tokenGlobal ? amounts[tokenGlobal] : undefined;
    if (!(amount > 0)) return null;
    const name = typeof assistant.name === 'string' && assistant.name ? assistant.name : 'assistant';
    const text = `+${amount.toLocaleString('en-GB')} ${name} tokens`;
    w.gameAlert?.(text, 'success', '', 3000, { kind: 'feedback' });
    return text;
}

function refusalText(message) {
    if (message === DEVICE_IN_USE_TEXT) return DEVICE_IN_USE_TEXT;
    if (typeof message === 'string' && message.startsWith('Not signed in')) return SIGN_IN_AGAIN_TEXT;
    return PICKUP_REFUSED_TEXT;
}

export const TRAY_HIDDEN_CLASS = 'tray-hidden';
const TRAY_BADGE_CLASS = 'tray-badge';
const TRAY_FIELDS = ['hidden', 'holderId', 'badge', 'mark'];

const trayRules = [];
// Identifiers held at the previous refresh; null until a tray's first refresh,
// which only records what is held.
let trayHeld = null;
// Slot elements of items restored from the save (a reload, or a new game's start
// items, which the server delivers as playerInventory): never an arrival.
const trayRestored = new WeakSet();
// What the last refresh decided for each element: { hidden, holderId, badge }.
const trayDecided = new WeakMap();
let trayWalking = false;
let trayWalkAgain = false;
// While a batch of server-made changes is applied (showServerItem,
// syncInventoryFromServer) the refreshes the adds and removes ask for wait, and
// the batch runs one at its end.
let trayDeferred = 0;
let trayDeferredAsked = false;

function trayKey(item) {
    return item?.scenarioData ? createItemIdentifier(item.scenarioData) : null;
}

// Every rule's answer for one item, merged: for each field the first rule that
// sets it wins. A rule that throws is skipped, never the tray.
function trayStateFor(item, items) {
    const state = {};
    for (const rule of trayRules) {
        let out = null;
        try { out = rule(item, items); } catch (err) {
            console.error('[inventory] a tray rule failed:', err);
        }
        if (!out || typeof out !== 'object') continue;
        for (const field of TRAY_FIELDS) {
            if (out[field] !== undefined && state[field] === undefined) state[field] = out[field];
        }
    }
    return state;
}

function drawTrayBadge(slot, count) {
    let badge = slot.querySelector(`:scope > .${TRAY_BADGE_CLASS}`);
    const n = Number(count) > 0 ? Math.floor(Number(count)) : 0;
    if (!n) { badge?.remove(); return; }
    if (!badge) {
        badge = document.createElement('span');
        badge.className = TRAY_BADGE_CLASS;
        slot.appendChild(badge);
    }
    badge.textContent = String(n);
}

// A short mark in the slot's corner (a written card's initial)
function drawTrayMark(slot, text) {
    let mark = slot.querySelector(':scope > .tray-mark');
    if (!text) { mark?.remove(); return; }
    if (!mark) {
        mark = document.createElement('span');
        mark.className = 'tray-mark';
        slot.appendChild(mark);
    }
    mark.textContent = String(text);
}

function holderName(items, holderId) {
    const holder = items.find(it => it?.scenarioData?.id === holderId);
    return holder?.scenarioData?.name || holderId;
}

/**
 * Decorate the tray from the registered rules. Runs after every add, remove and
 * restore; slice 9.3's server-made item functions call it at their end, and any
 * module may call it when something a rule reads has changed. Per slot it sets
 * the hidden class and the badge; every item keeps its element and its place in
 * window.inventory.items. An item that arrives (an identifier not held at the
 * previous refresh, not restored from the save) and is filed in a holder is
 * announced as "Added to <holder name>: <item name>". Emits inventory_changed
 * once when it has run.
 */
export function refreshInventoryTray() {
    const items = window.inventory?.items;
    if (!Array.isArray(items)) return;
    if (trayDeferred > 0) { trayDeferredAsked = true; return; }
    // A rule that calls the refresh while it runs gets one more walk, not a nested
    // one (at most a few, so a rule that always asks cannot hang the page)
    if (trayWalking) { trayWalkAgain = true; return; }
    trayWalking = true;
    const filedArrivals = [];
    let walks = 0;
    try {
        do {
            trayWalkAgain = false;
            const before = trayHeld;
            const now = new Set();
            for (const item of items) {
                if (!item) continue;
                const key = trayKey(item);
                if (key) now.add(key);
                const state = trayStateFor(item, items);
                trayDecided.set(item, state);
                const slot = item.parentElement;
                if (slot?.classList) {
                    slot.classList.toggle(TRAY_HIDDEN_CLASS, state.hidden === true);
                    drawTrayBadge(slot, state.badge);
                    drawTrayMark(slot, state.mark);
                    // The worn frame and "(worn)" label of a worn wearable (wearables.js)
                    window.wearables?.decorateSlot?.(item);
                    // The drawn frame and tag of a drawn revolver (player-gun.js)
                    window.playerGun?.decorateSlot?.(item);
                }
                if (before && key && !before.has(key) && !trayRestored.has(item) && state.holderId) {
                    filedArrivals.push({ item, holderId: state.holderId });
                }
            }
            trayHeld = now;
        } while (trayWalkAgain && ++walks < 3);
    } finally {
        trayWalking = false;
    }
    for (const { item, holderId } of filedArrivals) {
        const name = item.scenarioData?.name || item.scenarioData?.type || 'item';
        window.gameAlert?.(`Added to ${holderName(items, holderId)}: ${name}`, 'info', '', 3000, { low: true });
    }
    trayPlaceLaptop(items);
    refreshHoveredLabel(items);
    window.eventDispatcher?.emit('inventory_changed', { items });
}

/**
 * A held attack laptop (laptopDesktop) sits at the start of the tray, next to the phone,
 * wherever it was picked up: its slot moves ahead of the other unpinned slots. A pinned one
 * ("trayPinned") is drawn there by the CSS order, but Tab and the "All items" panel follow
 * the node order, so its node moves too, once. Only the slot's place in the strip changes;
 * window.inventory.items keeps its order.
 */
function trayPlaceLaptop(items) {
    // On a phone the bag places every node itself (inventory-bag.js drawnOrder); moving one here
    // would only have it moved back on the next refresh
    if (trayFree()) return;
    const slot = items.find(i => i?.scenarioData?.laptopDesktop === true)?.parentElement;
    const container = slot?.parentElement;
    if (typeof container?.querySelectorAll !== 'function' || typeof container.insertBefore !== 'function') return;
    const pinned = new Set(trayPinnedSlots(container).map(p => p.el));
    const slots = [...container.querySelectorAll(':scope > .inventory-slot')];
    const first = slots.find(el => !pinned.has(el));
    if (!first || first === slot) return;
    // A pinned one already ahead of them stays: moving a node drops its keyboard focus and hover
    if (pinned.has(slot) && slots.indexOf(slot) < slots.indexOf(first)) return;
    const active = slot.ownerDocument?.activeElement;
    const hadFocus = !!active && !!slot.contains?.(active);
    container.insertBefore(slot, first);
    if (hadFocus) active.focus({ preventScroll: true });
}

// The hover label is set on mouseenter; a change while the pointer rests on the item
// (a wearable put on or taken off) would leave it stale, so the refresh sets it again
// (UX slice 4 R1 m2). A screen that cannot hover keeps :hover on the last-tapped item,
// and there setHudLabel shows a brief label, so a refresh there would flash that item's
// name after every wear, take or badge change: it does nothing (UX slice 4 R2 m1).
// The same test as cannotHover in ui/info-label.js. It is repeated here because the many
// test harnesses that load this file stub info-label.js with setHudLabel and clearHudLabel only.
function screenCannotHover() {
    try {
        return typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
            window.matchMedia('(hover: none)').matches;
    } catch {
        return false;
    }
}

function refreshHoveredLabel(items) {
    if (screenCannotHover()) return;
    const hovered = items.find(item => {
        try { return item?.matches?.(':hover') === true || item?.parentElement?.matches?.(':hover') === true; } catch { return false; }
    });
    if (hovered?.scenarioData) setHudLabel(inventoryHoverLabel(hovered.scenarioData), { target: hovered, refresh: true });
}

// ---------------------------------------------------------------------------
// The tray at narrow widths (UX slice 4 R1 M3): the bag (ui/inventory-bag.js) keeps the
// strip short. Should it still run past its end, it scrolls, with a gutter at the right,
// and a slot added for a take is scrolled into view.
// ---------------------------------------------------------------------------

export const TRAY_OVERFLOW_CLASS = 'tray-overflows';
const TRAY_GUTTER_PX = 44;   // the least the gutter takes, screen px

/**
 * Pure layout maths for the strip. The "more" cue sits in a gutter (a right border on the
 * strip, see ui-themes.css) that is outside the scrolling area, so no slot can sit under
 * it. The strip needs the cue only when its slots do not fit the FULL width, so the
 * decision always compares against clientWidth plus the gutter once the gutter is on
 * (no flip-flop for content that fits the full width but not the narrowed one).
 * Returns 'right', 'left' (scrolled to the end) or null.
 */
export function trayOverflowFromMetrics({ scrollWidth, clientWidth, scrollLeft, gutter = 0 }) {
    const fullWidth = clientWidth + Math.max(0, gutter);
    if (!(scrollWidth - fullWidth > 1)) return null;
    const hidden = scrollWidth - clientWidth;
    return scrollLeft < hidden - 1 ? 'right' : 'left';
}

/** Width of the gutter the strip reserves for the cue (0 while the cue is off). */
function trayGutter(container) {
    if (!container?.classList?.contains(TRAY_OVERFLOW_CLASS)) return 0;
    return Math.max(0, (container.offsetWidth || 0) - (container.clientWidth || 0));
}

/**
 * Snapped layout (pure; every length in the strip's own CSS px). The strip shows a whole
 * number k of slot pitches, so no slot is ever cut at the strip's end, and the leftover
 * width goes to the cue's gutter. Scroll positions are whole pitches too, offset by e so
 * the slot beside the pinned portrait group starts just clear of it:
 *   fullWidth    the strip's whole width, gutter included
 *   pinnedRight  where the portrait group ends (its stuck position)
 *   slotStart    where the first slot's margin box begins (scroll 0)
 *   pitch        slot width plus both margins; slotBox the slot's own width
 *   count        slots in the tray; minGutter the least the cue needs
 * Returns { overflow:false } when every slot fits, else { overflow, k, gutter, e, start,
 * pitch, jMax }. Window j shows slots j..j+k-1 at scrollLeft = e + j*pitch.
 */
export function trayLayoutSnap({ fullWidth, pinnedRight, slotStart, pitch, slotBox, count, minGutter }) {
    if (!(pitch > 0) || !(count > 0)) return { overflow: false };
    const margin = Math.max(0, (pitch - slotBox) / 2);
    const e = Math.max(0, slotStart - pinnedRight - margin);
    const start = slotStart - e;
    const k = Math.max(1, Math.floor((fullWidth - minGutter - start) / pitch + 1e-6));
    if (k >= count) return { overflow: false, k, e, start, pitch, jMax: 0 };
    return { overflow: true, k, gutter: fullWidth - (start + k * pitch), e, start, pitch, jMax: count - k };
}

/** scrollLeft for window j. */
export function traySnapScroll(layout, j) {
    return layout.e + Math.max(0, Math.min(layout.jMax, j)) * layout.pitch;
}

/** The window a scrollLeft is nearest to. */
export function traySnapWindow(layout, scrollLeft) {
    const j = Math.round((scrollLeft - layout.e) / layout.pitch);
    return Math.max(0, Math.min(layout.jMax, j));
}

/** The window to move to so slot i (0-based) is fully in view, moving as little as possible. */
export function trayRevealWindow(layout, currentJ, i) {
    if (i < currentJ) return Math.max(0, i);
    if (i > currentJ + layout.k - 1) return Math.min(layout.jMax, i - layout.k + 1);
    return currentJ;
}

/**
 * Which slots sit (even partly) under the pinned portrait group (pure). `lefts` are the
 * slots' left edges in the strip's own px (scroll already applied) and `pinnedRight` is
 * the group's stuck right edge. A slot that starts left of it is hidden outright, so no
 * item or icon overflow shows through or above the group. Returns the indexes to hide.
 */
export function trayHiddenUnderGroup(lefts, pinnedRight) {
    const hidden = [];
    lefts.forEach((l, i) => { if (l < pinnedRight - 0.5) hidden.push(i); });
    return hidden;
}

// Strip px of slop above and below the slot row: a thumb just over a slot's edge must not walk.
export const TRAY_ROW_SLOP = 4;

/**
 * The slot row's box, gaps included (pure; strip px, in the strip's scroll-content coordinates,
 * which is what an absolute ::before in the scroller is placed in). The strip itself lets taps
 * through to the game (hud.css); this band takes them back over the row, so a near miss between
 * two slots does nothing rather than walk, and a swipe or wheel there still scrolls the strip.
 * Its top is TRAY_ROW_SLOP above the slots; the strip above that stays open.
 * While the tray fits it starts at the portrait group's stuck right edge (scrollLeft + groupRight),
 * ends at the last slot's far margin and reaches TRAY_ROW_SLOP below the slots.
 * While it overflows it covers the whole visible width (scrollLeft to scrollLeft + clientWidth),
 * behind the portrait group too, down to the strip's bottom. It never passes the content's own end
 * (last slot's margin plus paddingRight), so it cannot widen scrollWidth.
 * `slots` are { left, top, width, height, marginRight } from offsetLeft/Top/Width/Height.
 * Returns { left, top, width, height }, or null when no slot is laid out.
 */
export function trayRowBand({ slots, scrollLeft = 0, groupRight = 0, overflow = false, clientWidth = 0, clientHeight = Infinity, paddingRight = 0 }) {
    const laid = (slots || []).filter(s => s && s.width > 0 && s.height > 0);
    if (!laid.length) return null;
    const rowRight = Math.max(...laid.map(s => s.left + s.width + Math.max(0, s.marginRight || 0)));
    const left = Math.max(0, overflow ? scrollLeft : scrollLeft + groupRight);
    const right = overflow ? Math.min(scrollLeft + clientWidth, rowRight + paddingRight) : rowRight;
    const top = Math.max(0, Math.min(...laid.map(s => s.top)) - TRAY_ROW_SLOP);
    const rowBottom = Math.max(...laid.map(s => s.top + s.height));
    const bottom = overflow && Number.isFinite(clientHeight)
        ? clientHeight : Math.min(clientHeight, rowBottom + TRAY_ROW_SLOP);
    if (!(right > left) || !(bottom > top)) return null;
    return { left, top, width: right - left, height: bottom - top };
}

/**
 * True when a screen point is on the strip's classic (desktop) scrollbar: the bottom `barPx`
 * (screen px) of the strip's box. Pure. The strip takes no pointer events (hud.css), so the
 * scrollbar could not be dragged; while the mouse is over it the strip takes them again.
 */
export function pointOnTrayScrollbar(rect, barPx, x, y) {
    if (!rect || !(barPx > 0)) return false;
    return x >= rect.left && x <= rect.right && y <= rect.bottom && y >= rect.bottom - barPx;
}

export const TRAY_BAR_HOVER_CLASS = 'tray-bar-hover';

/** Place the slot-row band (the strip's ::before, hud.css) from the live layout. */
function trayPlaceRowBand(container) {
    if (typeof getComputedStyle !== 'function' || !container?.style?.setProperty) return null;
    const els = [...container.querySelectorAll(':scope > .inventory-slot')].filter(el => el.offsetWidth > 0);
    const slots = els.map(el => ({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight }));
    // only the row's far end needs a margin: one style read, not one per slot, on each scroll
    const end = slots.reduce((m, s, i) => (m < 0 || s.left + s.width > slots[m].left + slots[m].width ? i : m), -1);
    if (end >= 0) slots[end].marginRight = parseFloat(getComputedStyle(els[end]).marginRight) || 0;
    const overflow = container.classList.contains(TRAY_OVERFLOW_CLASS);
    const band = trayRowBand({
        slots, overflow,
        scrollLeft: container.scrollLeft || 0,
        groupRight: trayGroupRight(container),
        clientWidth: container.clientWidth,
        clientHeight: container.clientHeight || Infinity,
        paddingRight: parseFloat(getComputedStyle(container).paddingRight) || 0,
    });
    const set = (name, v) => {
        const px = `${Math.round(v * 100) / 100}px`;
        if (container.style.getPropertyValue(name) !== px) container.style.setProperty(name, px);
    };
    set('--tray-row-left', band ? band.left : 0);
    set('--tray-row-top', band ? band.top : 0);
    set('--tray-row-width', band ? band.width : 0);
    set('--tray-row-height', band ? band.height : 0);
    return band;
}

const TRAY_GUTTER_ID = 'inventory-gutter';

/**
 * Cover the cue's gutter (the strip's right border while the tray overflows) from the band's top
 * to the strip's bottom. The band cannot: a border is outside the scrollport.
 */
function trayPlaceGutter(container, band) {
    let el = document.getElementById(TRAY_GUTTER_ID);
    const gutter = band ? trayGutter(container) : 0;
    if (!(gutter > 0)) {
        if (el) el.hidden = true;
        return;
    }
    if (!el) {
        if (!container.parentNode) return;
        el = document.createElement('div');
        el.id = TRAY_GUTTER_ID;
        container.parentNode.insertBefore(el, container.nextSibling);
    }
    const r = container.getBoundingClientRect();
    const z = r.width && container.offsetWidth ? r.width / container.offsetWidth : 1;
    const top = r.top + band.top * z;
    el.style.left = `${r.right - gutter * z}px`;
    el.style.top = `${top}px`;
    el.style.width = `${gutter * z}px`;
    el.style.height = `${Math.max(0, r.bottom - top)}px`;
    el.hidden = false;
}

export const TRAY_UNDER_CLASS = 'tray-under-hud';
export const TRAY_NOTEPAD_PIN_CLASS = 'tray-notepad-pinned';
export const TRAY_PHONE_PIN_CLASS = 'tray-phone-pinned';

/** Hide the slots scrolled under the portrait group; show the rest (all, while the tray fits). */
function trayApplyClip(container, layout) {
    const slots = trayVisibleSlots(container);
    let hidden = [];
    if (layout?.overflow && typeof container.getBoundingClientRect === 'function') {
        const rect = container.getBoundingClientRect();
        const z = rect.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
        const pinned = trayPinnedRight(container);
        const lefts = slots.map(el => (el.getBoundingClientRect().left - rect.left) / z);
        hidden = trayHiddenUnderGroup(lefts, pinned);
    }
    const set = new Set(hidden);
    slots.forEach((el, i) => el.classList?.toggle(TRAY_UNDER_CLASS, set.has(i)));
}

/**
 * The group's stuck right edge in the strip's own px, measured live (its width follows the
 * health style and --hud-zoom). Sticky with a left offset of -padding sits flush at 0.
 */
function trayGroupRight(container) {
    const group = container.querySelector(':scope > #player-hud-buttons');
    if (!group) return 0;
    const rect = container.getBoundingClientRect();
    const z = rect.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
    const gr = group.getBoundingClientRect();
    const w = gr.width ? gr.width / z : group.offsetWidth;
    const cs = (el) => getComputedStyle(el);
    const edge = Math.max(0, (parseFloat(cs(container).paddingLeft) || 0) + (parseFloat(cs(group).left) || 0));
    return edge + w;
}

/** The Notepad's slot: pinned beside the portrait group so a full tray never scrolls it away. */
export function trayNotepadSlot(container) {
    if (typeof container?.querySelectorAll !== 'function') return null;
    return [...container.querySelectorAll(':scope > .inventory-slot')]
        .find(el => el.querySelector?.('.inventory-item')?.scenarioData?.type === 'notepad') || null;
}

/**
 * The phone's slot (the first phone item in the tray): pinned right of the Notepad, so a full
 * tray never scrolls away HaX's hints and the story texts. A tray with no phone has none.
 */
export function trayPhoneSlot(container) {
    if (typeof container?.querySelectorAll !== 'function') return null;
    return [...container.querySelectorAll(':scope > .inventory-slot')]
        .find(el => el.querySelector?.('.inventory-item')?.scenarioData?.type === 'phone') || null;
}

export const TRAY_ITEM_PIN_CLASS = 'tray-item-pinned';
// At most this many opted-in items ("trayPinned": true) are pinned, and only as many as still
// leave TRAY_PIN_MIN_SCROLL slot(s) of the strip for the items that scroll.
export const TRAY_MAX_ITEM_PINS = 2;
export const TRAY_PIN_MIN_SCROLL = 1;

/**
 * How many opted-in items to pin (pure): the cap, then the room. `room` is the strip width left
 * right of the group, Notepad and phone, less the "+N" cue; `pitch` one slot box. With no width
 * to read (not laid out) only the cap applies.
 */
export function trayItemPinCount({ wanted, room, pitch, cap = TRAY_MAX_ITEM_PINS, minScroll = TRAY_PIN_MIN_SCROLL }) {
    const n = Math.max(0, Math.min(wanted, cap));
    if (!(pitch > 0) || !Number.isFinite(room)) return n;
    return Math.max(0, Math.min(n, Math.floor(room / pitch + 1e-6) - minScroll));
}

// With the bag (ui/inventory-bag.js) the player's own pins sit after the kit, so only the kit's
// laptop stays at the sticky left; without it, the scenario's opted-in items ("trayPinned": true).
function traySticky(data) {
    const ask = typeof window !== 'undefined' ? window.inventoryBag?.trayItemSticky : null;
    return typeof ask === 'function' ? ask(data) === true : data?.trayPinned === true;
}

/**
 * The slots of opted-in items ("trayPinned": true in scenario data), in strip order, that are
 * not the Notepad or phone (pinned anyway) and not hidden by a tray rule; capped by trayItemPinCount.
 */
function trayItemPinSlots(container, fixed) {
    const fixedSet = new Set(fixed.map(p => p.el));
    const wanted = [...container.querySelectorAll(':scope > .inventory-slot')].filter(el =>
        !fixedSet.has(el) && !el.classList.contains(TRAY_HIDDEN_CLASS) &&
        traySticky(el.querySelector?.('.inventory-item')?.scenarioData));
    if (!wanted.length) return [];
    let room = NaN;
    const pitch = trayPinBox(wanted[0]).w;
    if (container.offsetWidth > 0 && pitch > 0 && typeof container.getBoundingClientRect === 'function') {
        const rect = container.getBoundingClientRect();
        const z = rect.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
        const used = fixed.reduce((sum, p) => sum + trayPinBox(p.el).w, trayGroupRight(container));
        room = container.offsetWidth - used - (TRAY_GUTTER_PX + 4) / z;
    }
    return wanted.slice(0, trayItemPinCount({ wanted: wanted.length, room, pitch }));
}

/**
 * The pinned slots in strip order, each with the class it carries: the Notepad, then the phone,
 * then any opted-in items (trayItemPinSlots).
 */
function trayPinnedSlots(container) {
    const base = trayBasePinned(container);
    // Free scrolling (phones): never so many pinned that one whole slot and the arrow no longer fit
    const fit = trayFreeMeasure(container, base.length);
    const out = fit?.overflow ? base.slice(0, fit.pinned) : base;
    for (const el of trayItemPinSlots(container, out)) out.push({ el, cls: TRAY_ITEM_PIN_CLASS });
    return out;
}

/** The slot the bag puts first on a phone (the casebook: inventoryBag.trayLeadItem), or null.
 *  With 'trayLeadSecond', the one it puts after that (the laptop). */
function trayLeadSlot(container, which = 'trayLeadItem') {
    const ask = typeof window !== 'undefined' ? window.inventoryBag?.[which] : null;
    if (typeof ask !== 'function') return null;
    return [...container.querySelectorAll(':scope > .inventory-slot')].find(el =>
        !el.classList.contains(TRAY_HIDDEN_CLASS) && ask(el.querySelector?.('.inventory-item')?.scenarioData) === true) || null;
}

/** Notepad then phone; on a phone layout a held casebook goes first and takes one of their places,
 *  and a laptop held with it takes the other (never more pinned places than the Notepad and phone
 *  had: the row keeps room to scroll). With no casebook, the phone and the laptop when the bag
 *  drew the laptop ahead of the Notepad (a weapon is held too). */
function trayBasePinned(container) {
    const out = [];
    const np = trayNotepadSlot(container);
    if (np) out.push({ el: np, cls: TRAY_NOTEPAD_PIN_CLASS });
    const ph = trayPhoneSlot(container);
    if (ph && ph !== np) out.push({ el: ph, cls: TRAY_PHONE_PIN_CLASS });
    const lead = trayLeadSlot(container);
    if (lead && !out.some(p => p.el === lead)) {
        const n = Math.max(1, out.length);
        const second = trayLeadSlot(container, 'trayLeadSecond');
        if (second) out.unshift({ el: second, cls: TRAY_ITEM_PIN_CLASS });
        out.unshift({ el: lead, cls: TRAY_ITEM_PIN_CLASS });
        out.length = n;
        return out;
    }
    // No casebook, a laptop and a weapon held: the phone and the laptop are pinned, and the Notepad gives way
    const second = lead ? null : trayLeadSlot(container, 'trayLeadSecond');
    if (second && np && (second.compareDocumentPosition(np) & 4)) {   // 4: the Notepad comes after it
        const kept = out.filter(p => p.el === ph && p.el !== second);
        return [...kept, { el: second, cls: TRAY_ITEM_PIN_CLASS }].slice(0, Math.max(1, out.length));
    }
    return out;
}

/** Narrowest "more" arrow on a phone: a finger's width, never a sliver beside a slot. */
export const TRAY_ARROW_MIN_PX = 40;
/** With no casebook held (the released missions) the arrow may narrow to this, so an item that fitted
 *  beside the old 16px arrow stays whole; it then reaches over the gap to the Bag button. */
export const TRAY_ARROW_NARROW_PX = 16;

function trayArrowMin(container) {
    return trayLeadSlot(container) ? TRAY_ARROW_MIN_PX : TRAY_ARROW_NARROW_PX;
}

/**
 * Free scrolling (phones; pure, strip px). `room` is the width right of the portrait group, `count`
 * the visible slots, `pinnedWanted` how many would be pinned. While they do not all fit: at most as
 * many pinned as leave one whole slot plus the arrow, the k whole slots that show beside them, and
 * the gutter (the rest, at least `arrowMin`) where the arrow sits, so no slot is ever cut at the end.
 * `peek`: with the narrow arrow (no casebook), a rest two thirds of a slot or more shows the next
 * slot there, tappable, with the arrow over its edge; up to one pitch of the rest is end padding,
 * not gutter (no more, or the slot after would show as a sliver).
 */
export function trayFreeFit({ room, pitch, count, pinnedWanted, arrowMin = TRAY_ARROW_MIN_PX }) {
    if (!(pitch > 0) || !Number.isFinite(room) || count * pitch <= room + 0.5) {
        return { overflow: false, pinned: pinnedWanted, k: 0, gutter: 0 };
    }
    const maxPinned = Math.max(0, Math.floor((room - arrowMin) / pitch + 1e-6) - 1);
    const pinned = Math.min(pinnedWanted, maxPinned);
    const k = Math.max(0, Math.floor((room - pinned * pitch - arrowMin) / pitch + 1e-6));
    const gutter = Math.max(0, room - (pinned + k) * pitch);
    const peek = arrowMin < TRAY_ARROW_MIN_PX && gutter >= pitch * 2 / 3;
    return { overflow: true, pinned, k, gutter, peek };
}

/** How much of the strip's end a peeking strip leaves open for the next slot (end padding). */
function trayPeekPx(fit) {
    return fit.peek ? Math.min(fit.gutter, fit.pitch) : 0;
}

/** trayFreeFit for the strip as laid out, with its pitch; null when not free scrolling or not laid out. */
function trayFreeMeasure(container, pinnedWanted) {
    if (!trayFree() || !container?.offsetWidth || typeof container.querySelectorAll !== 'function') return null;
    const slots = [...container.querySelectorAll(':scope > .inventory-slot')].filter(el => el.offsetWidth > 0);
    if (!slots.length) return null;
    const pitch = trayPinBox(slots[0]).w;
    // The strip snaps (trayFreeSnap), so it always rests scrolled to the stuck places.
    const start = trayGroupRight(container);
    const room = container.offsetWidth - start;
    return { ...trayFreeFit({ room, pitch, count: slots.length, pinnedWanted, arrowMin: trayArrowMin(container) }), pitch };
}

/** One pinned slot's box (width plus margins, strip px); 0 when it is absent or not laid out. */
function trayPinBox(el) {
    if (!el || !el.offsetWidth || typeof getComputedStyle !== 'function') return { w: 0, mL: 0 };
    const s = getComputedStyle(el);
    const mL = parseFloat(s.marginLeft) || 0;
    return { w: el.offsetWidth + mL + (parseFloat(s.marginRight) || 0), mL };
}

/** Everything that stays at the strip's left while slots scroll: the group, the Notepad, the phone, opted-in items. */
function trayPinnedRight(container) {
    return trayPinnedSlots(container).reduce((sum, p) => sum + trayPinBox(p.el).w, trayGroupRight(container));
}

/** Stick the pinned slots just right of the group, in order (the group's own sticky offset is its padding). */
function trayPinNotepad(container) {
    const pinned = trayPinnedSlots(container);
    // A slot that stopped being pinned (a phone added before it, or the pinned one removed) drops its
    // pin class and stuck left, so two slots never overlap at the pinned edge. Only slots that carry a
    // pin class are touched. The class lives in CSS, which also carries the order.
    const pinnedEls = new Set(pinned.map(p => p.el));
    for (const el of container.querySelectorAll(':scope > .inventory-slot')) {
        if (pinnedEls.has(el)) continue;
        let was = false;
        for (const c of [TRAY_NOTEPAD_PIN_CLASS, TRAY_PHONE_PIN_CLASS, TRAY_ITEM_PIN_CLASS]) {
            if (el.classList.contains(c)) { el.classList.remove(c); was = true; }
        }
        if (was && el.style.left) el.style.left = '';
    }
    if (!pinned.length || typeof getComputedStyle !== 'function') return;
    const pad = parseFloat(getComputedStyle(container).paddingLeft) || 0;
    let edge = trayGroupRight(container);
    for (const { el, cls } of pinned) {
        // a slot scrolled under the group stays hidden otherwise: a pinned slot is never clipped
        if (el.classList.contains(TRAY_UNDER_CLASS)) el.classList.remove(TRAY_UNDER_CLASS);
        // classList.add of a token already present still rewrites the class attribute and queues a
        // mutation record; the tray's observer watches class, so guard it or the observer loops forever.
        if (!el.classList.contains(cls)) el.classList.add(cls);
        const box = trayPinBox(el);
        const left = `${Math.max(0, edge - pad + box.mL)}px`;
        if (el.style.left !== left) el.style.left = left;
        edge += box.w;
    }
}

/** The slots that scroll: every visible one except the pinned ones (Notepad, phone, opted-in items). */
function trayVisibleSlots(container) {
    const pinned = new Set(trayPinnedSlots(container).map(p => p.el));
    return [...container.querySelectorAll(':scope > .inventory-slot')].filter(el => !pinned.has(el) && el.offsetWidth > 0);
}

/** The bag asks for a strip that scrolls freely (phone layouts): no snapped windows, no gutter. */
function trayFree() {
    return typeof window !== 'undefined' && window.inventoryBag?.trayFreeScroll?.() === true;
}

/** Free scrolling: which way the arrow goes ('left' only once the last slot shows), or null when all show. */
function trayFreeSide(container) {
    if (typeof container.getBoundingClientRect !== 'function') return null;
    const fit = trayFreeMeasure(container, trayBasePinned(container).length);
    if (fit?.overflow) return container.scrollLeft < container.scrollWidth - container.clientWidth - 1 ? 'right' : 'left';
    if (fit) return null;   // all fit beside the pinned ones: nothing for an arrow to reach
    const c = container.getBoundingClientRect();
    const slots = [...container.querySelectorAll(':scope > .inventory-slot')].filter(el => el.offsetWidth > 0);
    if (slots.some(el => el.getBoundingClientRect().right > c.right + 1)) return 'right';
    return container.scrollLeft > 1 ? 'left' : null;
}

/** Free scrolling: cut each slot off at the pinned ones, so none shows through the gaps between them. */
function trayFreeClip(container, free) {
    const rect = container.getBoundingClientRect?.();
    const z = rect?.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
    const pinned = free ? trayPinnedRight(container) : 0;
    const scrolling = new Set(trayVisibleSlots(container));
    for (const el of container.querySelectorAll(':scope > .inventory-slot')) {
        const under = free && scrolling.has(el) ? pinned - (el.getBoundingClientRect().left - rect.left) / z : 0;
        const clip = under > 0.5 ? `inset(-4px -4px -4px ${Math.round(under)}px)` : '';
        if ((el.style.clipPath || '') !== clip) el.style.clipPath = clip;
    }
}

/** Free scrolling (phones, either way up): a swipe rests with a slot whole at the pinned edge, so no
 *  sliver of the one before shows beside the pinned ones. Elsewhere the strip does not snap. */
function trayFreeSnap(container, free) {
    if (!container.style || !container.querySelectorAll) return;
    const on = free;
    const type = on ? 'x mandatory' : '';
    if ((container.style.scrollSnapType || '') !== type) container.style.scrollSnapType = type;
    const scrolling = new Set(on ? trayVisibleSlots(container) : []);
    for (const el of container.querySelectorAll(':scope > .inventory-slot')) {
        const align = scrolling.has(el) ? 'start' : '';
        if ((el.style.scrollSnapAlign || '') !== align) el.style.scrollSnapAlign = align;
    }
    const first = [...scrolling][0];
    const pad = first ? `${Math.round(trayPinnedRight(container) + (parseFloat(getComputedStyle(first).marginLeft) || 0))}px` : '';
    if ((container.style.scrollPaddingLeft || '') !== pad) container.style.scrollPaddingLeft = pad;
}

// News on an item: the count a tray rule gives its slot, or a phone's unread count. (A tray
// `mark` is a written card's initial, which is always there, so it is not news.)
const TRAY_NEWS_SELECTOR = ':scope > .tray-badge, :scope > .phone-badge';
const TRAY_NEWS_MARK_CLASS = 'inventory-more-news';

/** Free scrolling: the slot with news whose badge is out of view and nearest, with which way it lies. */
function trayNewsOutOfView(container, arrow) {
    const rect = container.getBoundingClientRect();
    const z = rect.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
    const edge = rect.left + trayPinnedRight(container) * z;
    const end = Math.min(rect.left + (container.clientLeft + container.clientWidth) * z,
        arrow.getBoundingClientRect().left);
    let best = null;
    for (const slot of trayVisibleSlots(container)) {
        const badge = slot.querySelector(TRAY_NEWS_SELECTOR);
        if (!badge) continue;
        const s = slot.getBoundingClientRect();
        const b = badge.getBoundingClientRect();
        const x = b.left + b.width / 2;
        if (x <= end && Math.min(s.right, end) - Math.max(s.left, edge) >= s.width * 2 / 3) continue;
        const left = s.left < edge;
        const away = left ? edge - s.left : s.right - end;
        if (!best || away < best.away) best = { slot, dir: left ? -1 : 1, away };
    }
    return best;
}

/** The marked arrow's tap: scroll by whole slots until the nearest item with news shows. */
function trayGoToNews(container, arrow) {
    const news = trayNewsOutOfView(container, arrow);
    const fit = trayFreeMeasure(container, trayBasePinned(container).length);
    if (!news || !fit?.overflow) return false;
    // measured from where it is now: the first rest is not always at scrollLeft 0
    const rect = container.getBoundingClientRect();
    const z = rect.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
    const atEdge = (news.slot.getBoundingClientRect().left - rect.left) / z - trayPinnedRight(container) - trayPinBox(news.slot).mL;
    const back = news.dir > 0 ? (Math.max(1, fit.k) - 1) * fit.pitch : 0;   // going right it arrives last
    const max = Math.max(0, container.scrollWidth - container.clientWidth);
    container.scrollLeft = Math.max(0, Math.min(max, container.scrollLeft + atEdge - back));
    updateTrayOverflow();
    return true;
}

/** The small mark on the arrow while something out of view has news; it then points that way. */
function trayMarkArrow(container, el) {
    const news = trayNewsOutOfView(container, el);
    el.dataset.news = news ? '1' : '';
    const right = news ? news.dir > 0 : el.dataset.side === 'right';
    el.textContent = right ? '\u25B6' : '\u25C0';
    el.setAttribute('aria-label', news ? 'More items, something new'
        : right ? 'More items' : 'Back to the first items');
    if (!news) return;
    const mark = document.createElement('span');
    mark.className = TRAY_NEWS_MARK_CLASS;
    mark.setAttribute('aria-hidden', 'true');
    el.appendChild(mark);
}

const TRAY_ARROW_ID = 'inventory-more-arrow';

/** The arrow's tap: forward by the whole slots that show, or from the end all the way back to the start. */
export function trayPage(container, dir) {
    const fit = trayFreeMeasure(container, trayBasePinned(container).length);
    if (!fit?.overflow) return;
    const page = Math.max(1, fit.k) * fit.pitch;
    const max = Math.max(0, container.scrollWidth - container.clientWidth);
    // from where it rests: snap positions are whole pitches apart, so this never skips one
    container.scrollLeft = dir < 0 ? 0 : Math.min(max, container.scrollLeft + page);
    updateTrayOverflow();
}

/** Free scrolling: a yellow arrow filling the gutter at the strip's end while slots are out of view.
 *  It is a button: a tap pages the strip and never reaches the slot or the game beneath. */
function trayPlaceArrow(container, side) {
    let el = document.getElementById(TRAY_ARROW_ID);
    if (!side) {
        if (el) el.hidden = true;
        return;
    }
    if (!el) {
        if (!container.parentNode) return;
        el = document.createElement('button');
        el.type = 'button';
        el.id = TRAY_ARROW_ID;
        el.tabIndex = -1;
        const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
        el.addEventListener('pointerdown', stop);
        el.addEventListener('mousedown', stop);
        el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
        el.addEventListener('click', (e) => {
            stop(e);
            if (!(el.dataset.news && trayGoToNews(container, el))) trayPage(container, el.dataset.side === 'left' ? -1 : 1);
        });
        container.parentNode.insertBefore(el, container.nextSibling);
    }
    const r = container.getBoundingClientRect();
    const z = r.width && container.offsetWidth ? r.width / container.offsetWidth : 1;
    const min = trayArrowMin(container);
    let right = r.right;
    let w = Math.max(min, trayGutter(container) * z);
    // A narrow arrow takes the gap beside the Bag too: a wider tap, and still over no item
    const bag = document.getElementById('inventory-bag-button')?.getBoundingClientRect?.();
    if (w < TRAY_ARROW_MIN_PX && bag && bag.left > right && bag.left - right < 12) {
        w += bag.left - 1 - right;
        right = bag.left - 1;
    }
    const slot = trayVisibleSlots(container)[0] || container.querySelector(':scope > .inventory-slot');
    const s = slot?.getBoundingClientRect?.();
    const h = Math.max(44, s?.height || 0);
    const mid = s?.height ? s.top + s.height / 2 : r.top + r.height / 2;
    el.dataset.side = side;
    el.style.left = `${Math.round(right - w)}px`;
    el.style.top = `${Math.round(mid - h / 2)}px`;
    el.style.width = `${Math.round(w)}px`;
    el.style.height = `${Math.round(h)}px`;
    el.hidden = false;
    trayMarkArrow(container, el);   // once placed: what is out of view depends on where it sits
}

/** Measure the strip and work out its snapped layout (null where there is no layout to read). */
function trayMeasure(container) {
    if (trayFree()) return null;
    if (typeof container?.querySelector !== 'function') return null;
    const group = container.querySelector(':scope > #player-hud-buttons');
    const slots = container ? trayVisibleSlots(container) : [];
    if (!group || !slots.length || !container.offsetWidth) return null;
    const cs = (el) => getComputedStyle(el);
    const first = slots[0];
    const mL = parseFloat(cs(first).marginLeft) || 0;
    const mR = parseFloat(cs(first).marginRight) || 0;
    const pitch = slots.length > 1 && slots[1].offsetLeft > first.offsetLeft
        ? slots[1].offsetLeft - first.offsetLeft
        : first.offsetWidth + mL + mR;
    const rect = container.getBoundingClientRect();
    const z = rect.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
    return trayLayoutSnap({
        fullWidth: container.offsetWidth,
        pinnedRight: trayPinnedRight(container),
        slotStart: first.offsetLeft - mL,
        pitch,
        slotBox: first.offsetWidth,
        count: slots.length,
        minGutter: (TRAY_GUTTER_PX + 4) / z,
    });
}

let traySnapTimer = null;
function scheduleTraySnap(container) {
    if (traySnapTimer) clearTimeout(traySnapTimer);
    traySnapTimer = setTimeout(() => {
        traySnapTimer = null;
        const layout = trayMeasure(container);
        if (!layout?.overflow) return;
        const want = traySnapScroll(layout, traySnapWindow(layout, container.scrollLeft));
        if (Math.abs(container.scrollLeft - want) > 0.5) container.scrollLeft = want;
    }, 120);
    traySnapTimer?.unref?.();
}

/** Whether the strip has slots out of view: 'right', 'left' (scrolled to the end) or null. */
export function trayOverflowSide(container) {
    if (!container) return null;
    if (trayFree()) return trayFreeSide(container);
    const layout = trayMeasure(container);
    if (layout) {
        if (!layout.overflow) return null;
        return traySnapWindow(layout, container.scrollLeft) >= layout.jMax ? 'left' : 'right';
    }
    return trayOverflowFromMetrics({
        scrollWidth: container.scrollWidth,
        clientWidth: container.clientWidth,
        scrollLeft: container.scrollLeft,
        gutter: trayGutter(container),
    });
}

/** Screen width of what is pinned at the strip's left (the portrait group), up to its right edge. */
function trayPinnedWidth(container) {
    const group = container?.querySelector(':scope > #player-hud-buttons');
    if (!group) return 0;
    return Math.max(0, group.getBoundingClientRect().right - container.getBoundingClientRect().left);
}

/** Strips whose end padding updateTrayOverflow took away. */
const noEndPad = new WeakSet();

/** Place the strip's gutter, clip and band for its current scroll. */
export function updateTrayOverflow() {
    if (typeof document === 'undefined') return null;
    const container = document.getElementById('inventory-container');
    if (!container) return null;
    trayPinNotepad(container);
    let side = trayOverflowSide(container);
    const layout = trayMeasure(container);
    const free = trayFree();
    const freeFit = free ? trayFreeMeasure(container, trayBasePinned(container).length) : null;
    if (layout?.overflow) container.style.setProperty('--tray-gutter-px', `${layout.gutter}px`);
    else if (free) container.style.setProperty('--tray-gutter-px', `${freeFit?.overflow ? freeFit.gutter - trayPeekPx(freeFit) : 0}px`);
    else if (container.style.getPropertyValue?.('--tray-gutter-px') === '0px') container.style.removeProperty('--tray-gutter-px');
    // No end padding while phones page the strip: it would put the scroll's end past the last whole
    // slot, where a snapping strip never rests (the arrow would not turn round). A peeking strip
    // has the gutter's width as padding instead: the same scroll end, with the next slot showing
    if (freeFit?.overflow) {
        const end = trayPeekPx(freeFit);
        if (!(Math.abs(parseFloat(container.style.paddingRight) - end) < 0.5)) container.style.paddingRight = `${end}px`;
        noEndPad.add(container);
    } else if (noEndPad.delete(container)) container.style.paddingRight = '';
    const wasOn = container.classList.contains(TRAY_OVERFLOW_CLASS);
    container.classList.toggle(TRAY_OVERFLOW_CLASS, !!side);
    // The class adds the gutter, which changes the strip's width: read it again
    side = trayOverflowSide(container);
    // Newly overflowing, or off the snapped windows: rest on a whole window (never mid-slot)
    if (layout?.overflow) {
        const want = traySnapScroll(layout, traySnapWindow(layout, container.scrollLeft));
        if (!wasOn && Math.abs(container.scrollLeft - want) > 0.5) container.scrollLeft = want;
        else scheduleTraySnap(container);
    }
    trayApplyClip(container, layout);
    // A classic scrollbar takes height from the strip; the CSS adds it back
    const bar = Math.max(0, container.offsetHeight - container.clientHeight);
    trayBarHeight = bar;
    // no scrollbar to drag: the strip lets every tap through again (guarded: the observer watches class)
    if ((!bar || !side) && container.classList.contains(TRAY_BAR_HOVER_CLASS)) container.classList.remove(TRAY_BAR_HOVER_CLASS);
    const barPx = `${bar}px`;
    if (document.documentElement.style.getPropertyValue('--tray-scrollbar') !== barPx) {
        document.documentElement.style.setProperty('--tray-scrollbar', barPx);
    }
    // after --tray-scrollbar: the strip's height (and so the band's) includes the bar
    const band = trayPlaceRowBand(container);
    trayPlaceGutter(container, side ? band : null);
    trayFreeClip(container, free);
    trayFreeSnap(container, free);
    trayPlaceArrow(container, free ? side : null);
    return side;
}

/** Scroll the strip so this slot is fully in view, clear of the gutter. */
export function revealTraySlot(slot) {
    const container = slot?.parentElement;
    if (!container || container.id !== 'inventory-container') return;
    updateTrayOverflow();
    if (trayPinnedSlots(container).some(p => p.el === slot)) return; // pinned: always in view
    const layout = trayMeasure(container);
    if (layout?.overflow) {
        const i = trayVisibleSlots(container).indexOf(slot);
        if (i >= 0) {
            const j = trayRevealWindow(layout, traySnapWindow(layout, container.scrollLeft), i);
            container.scrollLeft = traySnapScroll(layout, j);
            updateTrayOverflow();
            return;
        }
    }
    // The last slot: scroll to the very end, so nothing is left to the right
    if (slot === container.lastElementChild) {
        container.scrollLeft = container.scrollWidth;
        updateTrayOverflow();
        return;
    }
    const c = container.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    const zoom = c.width && container.offsetWidth ? c.width / container.offsetWidth : 1;
    // the cue's space: the border outside the scrolling area, or a peeking strip's end padding
    const gutter = (trayGutter(container) + (trayFree() ? parseFloat(container.style.paddingRight) || 0 : 0)) * zoom;
    if (s.right > c.right - gutter) container.scrollLeft += (s.right - (c.right - gutter) + 4) / zoom;
    else if (s.left < c.left + trayPinnedWidth(container)) container.scrollLeft -= (c.left + trayPinnedWidth(container) - s.left + 4) / zoom;
    updateTrayOverflow();
}

// The classic scrollbar's height in strip px (0 on touch screens and overlay scrollbars)
let trayBarHeight = 0;

/**
 * A mouse over the strip's classic scrollbar turns the strip's pointer events back on (the class
 * in hud.css), so the bar can be dragged; moving off it turns them off again. A held button keeps
 * the state, so a drag that leaves the bar is not cut off. Touch and pen never change it.
 */
export function trayBarHoverMove(container, e) {
    if (!container?.classList || !e || e.pointerType !== 'mouse' || e.buttons) return;
    let on = false;
    if (trayBarHeight > 0 && container.classList.contains(TRAY_OVERFLOW_CLASS)) {
        const rect = container.getBoundingClientRect();
        const z = rect.width && container.offsetWidth ? rect.width / container.offsetWidth : 1;
        on = pointOnTrayScrollbar(rect, trayBarHeight * z, e.clientX, e.clientY);
    }
    if (container.classList.contains(TRAY_BAR_HOVER_CLASS) !== on) container.classList.toggle(TRAY_BAR_HOVER_CLASS, on);
}

/** Pure: whether a press (down) and its click (up) were a swipe: the strip scrolled, or the point moved
 *  further than a tap's wobble. */
export function trayWasSwipe(down, up, { slop = 12 } = {}) {
    return Math.abs((up.s || 0) - (down.s || 0)) > 2 || Math.hypot((up.x || 0) - (down.x || 0), (up.y || 0) - (down.y || 0)) > slop;
}

let trayOverflowWatched = null;
export function watchTrayOverflow(container) {
    if (!container || trayOverflowWatched === container) return;
    trayOverflowWatched = container;
    container.addEventListener('scroll', () => updateTrayOverflow(), { passive: true });
    // A swipe along the strip only scrolls it: a click that ends one (the strip moved, or the finger
    // or mouse did) never reaches the slot it ends on. Clicks with no pointer (keys, scripts) pass.
    let down = null;
    container.addEventListener('pointerdown', (e) => {
        down = { x: e.clientX, y: e.clientY, s: container.scrollLeft, t: Date.now() };
    }, { capture: true, passive: true });
    container.addEventListener('click', (e) => {
        const d = down;
        down = null;
        if (!d || !(e.detail > 0) || Date.now() - d.t > 2000) return;
        if (trayWasSwipe(d, { x: e.clientX, y: e.clientY, s: container.scrollLeft })) {
            e.preventDefault();
            e.stopPropagation();
        }
    }, { capture: true });
    window.addEventListener?.('pointermove', (e) => trayBarHoverMove(container, e), { passive: true });
    // No pointermove follows a mouse that left the window, and a finger or pen on a hybrid laptop
    // sends no mouse move: either would leave the whole strip taking taps
    const dropBarHover = () => {
        if (container.classList.contains(TRAY_BAR_HOVER_CLASS)) container.classList.remove(TRAY_BAR_HOVER_CLASS);
    };
    document.addEventListener?.('mouseout', (e) => { if (!e.relatedTarget && !e.buttons) dropBarHover(); }, { passive: true });
    document.addEventListener?.('pointerdown', (e) => { if (e.pointerType !== 'mouse') dropBarHover(); }, { capture: true, passive: true });
    // A health style or theme switch changes the group's width and sends no resize
    window.addEventListener?.('be:display-settings-changed', () => requestAnimationFrame(() => updateTrayOverflow()));
    if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(() => updateTrayOverflow()).observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener?.('resize', () => updateTrayOverflow());
    updateTrayOverflow();
}

/**
 * Register a tray rule: fn(item, items) gets one entry of window.inventory.items
 * and the whole array, and returns null or { hidden?, holderId?, badge? }.
 * hidden hides the item's slot, holderId names the held item it is filed in,
 * badge is a count drawn on the item's own slot (0 or absent draws none). Rules
 * run in the order registered; for each field the first rule that sets it wins.
 * Registering runs a refresh, so a module that loads after the restore files
 * what is already held. Returns a function that removes the rule (and refreshes).
 */
export function registerTrayRule(fn) {
    if (typeof fn !== 'function') throw new TypeError('registerTrayRule needs a function');
    trayRules.push(fn);
    refreshInventoryTray();
    return () => {
        const i = trayRules.indexOf(fn);
        if (i === -1) return;
        trayRules.splice(i, 1);
        refreshInventoryTray();
    };
}

// What the last refresh decided for one tray element: { hidden?, holderId?, badge? }
export function trayStateOf(item) {
    return { ...(trayDecided.get(item) || {}) };
}

// Initialize the inventory system
export function initializeInventory() {
    console.log('Inventory system initialized');
    
    // Initialize inventory state
    window.inventory = {
        items: [],
        container: null
    };
    trayHeld = null; // a new tray: its first refresh only records what is held
    
    // Get the HTML inventory container
    const inventoryContainer = document.getElementById('inventory-container');
    if (!inventoryContainer) {
        console.error('Inventory container not found');
        return;
    }
    
    inventoryContainer.innerHTML = '';
    
    // Store reference to container
    window.inventory.container = inventoryContainer;
    watchTrayOverflow(inventoryContainer);
    
    // Add notepad to inventory
    addNotepadToInventory();
    
    console.log('INVENTORY INITIALIZED', window.inventory);
}

// Helper function to preload intro messages for a phone
async function preloadPhoneIntroMessages(phoneId, allowedNpcIds = null) {
    console.log(`📱 preloadPhoneIntroMessages called for ${phoneId}`, { allowedNpcIds });
    
    if (!window.npcManager) {
        console.warn('❌ npcManager not available');
        return;
    }
    
    // Import PhoneChatConversation class (default export)
    const PhoneChatConversation = (await import('../minigames/phone-chat/phone-chat-conversation.js')).default;
    
    // Create a temporary ink engine for preloading
    const tempEngine = new InkEngine();
    
    let npcs = window.npcManager.getNPCsByPhone(phoneId);
    
    // Filter to only allowed NPCs if specified
    if (allowedNpcIds && allowedNpcIds.length > 0) {
        console.log(`🔍 Filtering NPCs: allowed = ${allowedNpcIds.join(', ')}`);
        npcs = npcs.filter(npc => allowedNpcIds.includes(npc.id));
    }
    
    console.log(`📱 Found ${npcs.length} NPCs on phone ${phoneId}:`, npcs.map(n => n.id));
    
    for (const npc of npcs) {
        try {
            // The same preload phone-chat runs (observer off, whole opening, deferred tags
            // and globals), so the thread's intro is complete and in order however the
            // phone is first reached
            await PhoneChatConversation.preloadOpening(npc, window.npcManager, tempEngine);
        } catch (error) {
            console.error(`❌ Error preloading intro for ${npc.id}:`, error);
        }
    }
    console.log(`📱 Finished preloading for phone ${phoneId}`);
}

/**
 * True when the saved item is the one the tray element already holds. Two items that
 * both carry an identity (id, else the lock a key opens) are the same item only when
 * those match: a second "Cup of coffee" with its own id is another cup, and the restore
 * used to skip it on type + name, so a reload held fewer cups than the server (sis02
 * engineering workshop). An item with no identity on either side (a start item such as
 * the phone or lockpick set, which the server may hold again with an id) still matches
 * on type + name, as before.
 */
export function isSameHeldItem(itemData, existing) {
    const itemId = itemData?.id || window.lockRef(itemData);
    const existingId = existing?.scenarioData?.id || window.lockRef(existing?.scenarioData);
    if (itemId && existingId) return itemId === existingId;
    const existingType = existing?.scenarioData?.type || existing?.name;
    return itemData?.type === existingType && itemData?.name === existing?.scenarioData?.name;
}

// Process initial inventory items
export function processInitialInventoryItems() {
    console.log('Processing initial inventory items');
    
    if (!window.gameScenario) {
        console.error('Game scenario not loaded');
        return;
    }
    
    // Ensure inventory is initialized before processing
    if (!window.inventory || !Array.isArray(window.inventory.items)) {
        console.warn('Inventory not initialized, initializing now');
        initializeInventory();
    }
    
    // Track if we've already processed initial items to prevent duplicates
    if (window.inventory._initialItemsProcessed) {
        console.warn('Initial inventory items already processed - skipping to prevent duplicates');
        return;
    }
    
    // Mark as processed before adding items
    window.inventory._initialItemsProcessed = true;
    
    // Priority 1: Use server-side inventory if available (for page reload recovery)
    if (window.gameScenario.playerInventory && Array.isArray(window.gameScenario.playerInventory)) {
        console.log(`Processing ${window.gameScenario.playerInventory.length} items from server inventory`);
        
        window.gameScenario.playerInventory.forEach(itemData => {
            // Skip notepad as it's already added in initializeInventory
            if (itemData.type === 'notepad') {
                console.log('Skipping notepad - already in inventory');
                return;
            }
            
            // A notes item given just before a reload reached the server but its notepad
            // entry is only written after the response (R10 m1); put it back quietly
            if (/^notes\d*$/.test(itemData.type)) restoreNoteFromSave(itemData);

            // Check if item already exists in inventory (by ID, type, or name)
            const alreadyExists = window.inventory.items.some(existing => isSameHeldItem(itemData, existing));
            
            if (alreadyExists) {
                console.log(`Skipping duplicate item: ${itemData.name || itemData.type} (already in inventory)`);
                return;
            }
            
            console.log(`Adding ${itemData.name || itemData.type} to inventory from server playerInventory`);
            
            // Create inventory sprite for this object
            const inventoryItem = createInventorySprite(itemData);
            if (inventoryItem) {
                inventoryItem._restoredFromSave = true; // its onPickup ran when first taken
                addToInventory(inventoryItem);
            }
        });
        refreshInventoryTray();
        return; // Don't process startItemsInInventory if we loaded from server
    }
    
    // Priority 2: Fall back to startItemsInInventory from scenario (for new games)
    if (window.gameScenario.startItemsInInventory && Array.isArray(window.gameScenario.startItemsInInventory)) {
        console.log(`Processing ${window.gameScenario.startItemsInInventory.length} starting inventory items`);
        
        window.gameScenario.startItemsInInventory.forEach(itemData => {
            // Skip notepad as it's already added in initializeInventory
            if (itemData.type === 'notepad') {
                console.log('Skipping notepad - already in inventory');
                return;
            }
            
            // Check if item already exists in inventory (by ID, type, or name)
            const alreadyExists = window.inventory.items.some(existing => isSameHeldItem(itemData, existing));
            
            if (alreadyExists) {
                console.log(`Skipping duplicate item: ${itemData.name || itemData.type} (already in inventory)`);
                return;
            }
            
            console.log(`Adding ${itemData.name || itemData.type} to inventory from startItemsInInventory`);
            
            // Create inventory sprite for this object
            const inventoryItem = createInventorySprite(itemData);
            if (inventoryItem) {
                addToInventory(inventoryItem);
            }
        });
    } else {
        console.log('No startItemsInInventory defined in scenario');
    }
    refreshInventoryTray();
}

// Image key of an item that has no world sprite (restored from the saved inventory
// after a reload, or a starting item). A scenario object's "sprite" names its picture
// and wins over the type, as it does when the room draws the object (rooms.js):
// with the type alone a reload turned a "usb" with sprite "charging_cable" into a
// missing usb.png.
// A found note drawn with notes5 shows its loose sheet (found-note-sprite.js); the Notepad keeps notes5.
export function inventoryImageKey(itemData) {
    const named = itemData?.sprite;
    const key = (typeof named === 'string' && named) ? named : itemData?.type;
    return foundNotePictureKey(key, itemData, globalThis.window?.gameScenario);
}

// Image key of an item going into the tray. The scenario's "sprite" names its picture
// first (inventoryImageKey), as for a restored item; then the world sprite's texture.
// A dropped item picked up while its own picture is still loading wears a stand-in
// texture (Phaser's __DEFAULT or the neutral dropped_item, item-drop.js), which is
// never the item's picture, so those fall through to the type.
const STAND_IN_TEXTURES = new Set(['__DEFAULT', '__MISSING', 'dropped_item']);
export function trayImageKey(sprite) {
    const data = sprite?.scenarioData;
    return foundNotePictureKey(rawTrayImageKey(sprite, data), data, globalThis.window?.gameScenario);
}
function rawTrayImageKey(sprite, data) {
    const named = data?.sprite;
    if (typeof named === 'string' && named) return named;
    const tex = sprite?.texture?.key;
    if (tex && !STAND_IN_TEXTURES.has(tex)) return tex;
    return data?.type || sprite?.name;
}

// A missing picture falls back to the item type's own, so a wrong "sprite" name cannot leave
// a broken image with its alt text spilling over the next slot. A type with no picture file
// of its own (there is no usb.png: a drop box with no "sprite") takes the stand-in below.
const TYPE_STAND_IN = { usb: 'usb1' };
export function fallbackInventoryImage(itemImg, type) {
    if (!type) return false;
    const url = (file) => `/break_escape/assets/objects/${file}.png`;
    const src = String(itemImg.src || '');
    if (!itemImg._triedTypeImage && !src.endsWith(url(type))) {
        itemImg._triedTypeImage = true;
        itemImg.src = url(type);
        return true;
    }
    itemImg._triedTypeImage = true;
    const standIn = TYPE_STAND_IN[type];
    if (!standIn || itemImg._triedStandIn) return false;
    itemImg._triedStandIn = true;
    itemImg.src = url(standIn);
    return true;
}

function createInventorySprite(itemData) {
    try {
        // Create a pseudo-sprite object that can be used in inventory
        const sprite = {
            name: itemData.type,
            objectId: `inventory_${itemData.type}_${Date.now()}`,
            scenarioData: itemData,
            texture: {
                key: inventoryImageKey(itemData)
            },
            // Copy critical properties for easy access
            keyPins: itemData.keyPins,  // Preserve keyPins for keys
            opens_lock: window.lockRef(itemData),  // the lock this item opens (keys)
            locked: itemData.locked,
            lockType: itemData.lockType,
            requires: itemData.requires,
            difficulty: itemData.difficulty,
            setVisible: function(visible) {
                // For inventory items, visibility is handled by DOM
                return this;
            }
        };
        
        console.log('Created inventory sprite:', {
            name: sprite.name,
            opens_lock: sprite.opens_lock,
            keyPins: sprite.keyPins,
            locked: sprite.locked,
            lockType: sprite.lockType
        });
        
        // Log if this is a key with keyPins
        if (sprite.keyPins) {
            console.log(`✓ Inventory key "${sprite.name}" has keyPins: [${sprite.keyPins.join(', ')}]`);
        }
        
        return sprite;
    } catch (error) {
        console.error('Error creating inventory sprite:', error);
        return null;
    }
}

/**
 * Restore a notes item's notepad entry after a reload, with no toast, no
 * item_picked_up and no onRead (all of those ran when it was first taken).
 * Skips when the notepad already holds a note with the item's title: world notes
 * are added with their conditional text resolved, so matching on text alone
 * could double one, and a title match also leaves an annotated note and its
 * read/unread state alone.
 */
export function restoreNoteFromSave(item) {
    // The wording a hand-over uses, from the current globals (nothing extra is saved per note): variants resolved,
    // never the searched-object default line, which the note did not have when it was taken
    const { text: itemText, observations: itemObs } = handedNoteWording(item);
    const text = itemText || itemObs || '';
    if (!text || !window.addNote) return false;
    // A note marked addToNotes:false was never put in the Notepad when it was read, so a
    // reload must not add it either (the Notepad would gain a page that was not there before)
    if (item.addToNotes === false) return false;
    const title = item.name || 'Note';
    if ((window.gameState?.notes || []).some(n => n.title === title)) return false;
    const body = itemObs && itemText ? `${itemText}\n\nObservation: ${itemObs}` : text;
    const added = window.addNote(title, body, !!item.important, item.noticeStyle);
    if (added && item.noObservations === true) added.noObservations = true;
    return true;
}

/**
 * The text for a note that went into the Notepad: the world pickup's wording, one source
 * for the toast and for the in-window message a container shows when it reopens.
 * A missing name falls back to 'Note', as the Notepad title does.
 */
export function noteAddedText(name) {
    return `Added "${name || 'Note'}" to your notes.`;
}

/** The in-window message for taking a note the Notepad already holds (an unreadable one: no reader opens). */
export function noteAlreadyText() {
    return 'Already in your notes.';
}

/**
 * The toast for a note that went into the Notepad, used by every route that reopens no
 * window (a note read in the world, a reward note, the last note of a container).
 * Returns true when the toast was raised, false when gameAlert is missing.
 */
export function announceNoteAdded(name) {
    if (!window.gameAlert) return false;
    // A new note is a reward, not action feedback: held through a chat, it must still
    // show at close even if the conversation ran longer than FEEDBACK_MAX_HELD_MS.
    window.gameAlert(noteAddedText(name), 'info', 'Note Added', 3000);
    return true;
}

/**
 * Put a notes item that arrived as a reward (no notes minigame) into the notepad,
 * apply its onRead/onPickup setVariable and emit item_picked_up. Mirrors
 * NPCGameBridge._receiveNote; window.addNote de-duplicates by title and text.
 */
function receiveRewardNote(item, { kept = false } = {}) {
    const wording = handedNoteWording(item);
    const text = wording.text || wording.observations;
    // readOnOpen: the onRead waits until the player first opens the note in the notes minigame
    let deferred = false;
    // A kept note (addToNotes:false) is a tray item: it is not added to the Notepad or announced as a note
    if (text && window.addNote && !kept) {
        const body = wording.observations && wording.text ? `${wording.text}\n\nObservation: ${wording.observations}` : text;
        const added = window.addNote(item.name || 'Note', body, !!item.important, item.noticeStyle);
        if (added && item.noObservations === true) added.noObservations = true;
        const deferredVars = deferredReadAction(item);
        if (deferredVars) deferred = markPendingRead(added, deferredVars) || added?.read === true;
        // addNote returns the existing note (marked read) for a duplicate: toast only a new one
        if (added && added.read !== true) announceNoteAdded(item.name);
    }

    const readAction = item.onRead || item.onPickup;
    if (!deferred && readAction?.setVariable && window.gameState?.globalVariables) {
        // Every key is written before any is announced: jsonb sorts the keys, so a row
        // on one key must already see the others.
        const announce = [];
        Object.entries(readAction.setVariable).forEach(([varName, value]) => {
            const oldValue = window.gameState.globalVariables[varName];
            window.gameState.globalVariables[varName] = value;
            window.npcConversationStateManager?.broadcastGlobalVariableChange(varName, value, null);
            announce.push({ name: varName, value, oldValue });
        });
        // A key a listener has since changed is skipped: that write announced itself.
        announce.forEach(data => {
            if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
        });
    }

    window.eventDispatcher?.emit(`item_picked_up:${item.type}`, {
        itemType: item.type,
        itemName: item.name,
        itemId: item.id,
        lockRef: item.opens_lock ?? item.key_id,
        collectionGroup: item.collection_group || null,
        roomId: window.currentPlayerRoom
    });
}

/**
 * Apply an item's onPickup.setVariable when the player takes it. Notes and text
 * files apply it when read (interactions.js, container-minigame.js); this covers
 * keys and every other takeable that gets an inventory slot. Only variables whose
 * value changes are set, so an item whose read already applied it, or a scenario
 * mapping that sets the same latch from item_picked_up, fires nothing twice.
 * Items restored from the server on reload are skipped: their pickup already ran
 * and the saved globals are authoritative.
 */
export function applyPickupAction(sprite) {
    const item = sprite?.scenarioData;
    const setVariable = item?.onPickup?.setVariable;
    if (!setVariable || sprite._restoredFromSave) return;
    const globals = window.gameState?.globalVariables;
    if (!globals) return;
    // Every key is written before any is announced: jsonb sorts the keys, so a row
    // on one key must already see the others.
    const announce = [];
    Object.entries(setVariable).forEach(([varName, value]) => {
        const oldValue = globals[varName];
        if (oldValue === value) return;
        globals[varName] = value;
        console.log(`🎒 onPickup.setVariable: ${varName} = ${value}`);
        window.npcConversationStateManager?.broadcastGlobalVariableChange(varName, value, null);
        announce.push({ name: varName, value, oldValue });
    });
    // A key a listener has since changed is skipped: that write announced itself.
    announce.forEach(data => {
        if (Object.is(globals[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
    });
}

/**
 * The toast for a world pickup that has no toast of its own (lab playtest round 2:
 * a pickup showed only in the tray, with a sound, and students read the silence as
 * nothing having happened). Returns null where something else already says it:
 * notes go to the Notepad ("Added to your notes"), and the lockpick set, the crypto
 * workstation and the lab workstation keep their own toasts in interactions.js.
 */
const OWN_PICKUP_TOAST_TYPES = new Set(['lockpick', 'lockpickset']);
const OPEN_FROM_INVENTORY_TEXT = (name) => `${name} added to inventory. Open it from your inventory to use it.`;
const PICKUP_TOAST_TEXT = {
    workstation: OPEN_FROM_INVENTORY_TEXT,
    'lab-workstation': OPEN_FROM_INVENTORY_TEXT,
    'vm-launcher': OPEN_FROM_INVENTORY_TEXT,
    vm_launcher: OPEN_FROM_INVENTORY_TEXT,
    'launch-device': OPEN_FROM_INVENTORY_TEXT
};
/** What an old pick-up toast advised, said as the second line of the bag's message instead. */
function bagAdvice(data) {
    if (PICKUP_TOAST_TEXT[data?.type]) return 'Open it from your bag to use it.';
    return OWN_PICKUP_TOAST_TYPES.has(data?.type) ? 'You can now use it to pick locks.' : '';
}
export function pickupToast(data) {
    if (!data || typeof data !== 'object') return null;
    const type = data.type || '';
    // A note that goes to the Notepad has its own toast; a kept one (addToNotes:false) is a tray item
    if ((/^notes\d*$/.test(type) && data.addToNotes !== false) || OWN_PICKUP_TOAST_TYPES.has(type)) return null;
    const name = String(data.name || type || 'item');
    const special = PICKUP_TOAST_TEXT[type];
    if (special) return { message: special(name), type: 'success', title: 'Item Acquired', duration: 5000 };
    return { message: `Picked up ${name}`, type: 'info', title: '', duration: 2500 };
}

/**
 * Say a world pickup happened, once addToInventory has answered. Only a new slot
 * ('added') is announced: 'already' has its own "Already in inventory", and a
 * refusal its own error. An item filed in a holder (a tray rule's holderId) is
 * announced by refreshInventoryTray as "Added to <holder>: <item>", so it is left to that.
 */
export function announcePickup(sprite, result) {
    if (!result || result.ok !== true || result.reason !== 'added' || result.bag) return false;
    const data = sprite?.scenarioData;
    const toast = pickupToast(data);
    if (!toast || !window.gameAlert) return false;
    const held = (window.inventory?.items || []).find(item => item?.scenarioData === data);
    if (held && trayStateOf(held).holderId) return false;
    // Feedback on the player's own click: it skips the waiting line behind aim and task toasts
    window.gameAlert(toast.message, toast.type, toast.title, toast.duration, { immediate: true });
    return true;
}

// Notes whose item_picked_up has been sent. Keyed on the scenarioData object, which a
// container note shares between its two adds (the reader's and the return on close), so
// nothing is added to the item or to the add's request body.
const announcedNotes = new WeakSet();

/**
 * Take a note: store it on the server first, announce it after.
 * The pickup sound and item_picked_up:<type> go out only once the add has answered ok, and
 * once per item. A failed add that has not been announced puts takeable back to previousTakeable (the value the
 * caller read before it cleared the flag; defaults to the value at entry), so the note
 * stays clickable and the next click retries (the add has already raised its error toast).
 * Returns the add's result. Offline play (no gameId) skips the POST and still counts.
 */
export async function takeNoteAndAnnounce(sprite, previousTakeable = sprite?.scenarioData?.takeable) {
    const data = sprite?.scenarioData;
    const roomId = window.currentPlayerRoom;
    let result;
    // The note reader runs onRead; this function sends item_picked_up. The slot adds neither (addToInventory)
    if (sprite) sprite._noteHandled = true;
    try {
        result = await addToInventory(sprite);
    } catch (error) {
        console.error('Note add threw:', error);
        result = { ok: false, reason: 'error', message: error?.message };
    }
    if (!data || typeof data !== 'object') return result;
    if (result && result.ok) {
        data.takeable = false; // held now: a failed first add may have put it back
        if (!announcedNotes.has(data)) {
            announcedNotes.add(data);
            window.playUISound?.('item');
            if (window.eventDispatcher) {
                window.eventDispatcher.emit(`item_picked_up:${data.type}`, {
                    itemType: data.type,
                    itemName: data.name,
                    itemId: data.id,
                    collectionGroup: data.collection_group || null,
                    roomId
                });
            }
        }
    } else if (!announcedNotes.has(data)) {
        data.takeable = previousTakeable; // what the item had before the take began, not forced true
    }
    return result;
}

/**
 * Put an item in the player's inventory, validating with the server first.
 *
 * Returns a result object, not a boolean, because callers need to tell two
 * very different outcomes apart:
 *
 *   { ok: true,  reason: 'added' }    slot created, item is held
 *   { ok: true,  reason: 'already', item }  was already held (item: the held copy); source may be removed
 *   { ok: false, reason: 'rejected' } the server refused it
 *   { ok: false, reason: 'error' }    network or unexpected failure
 *   { ok: false, reason: 'invalid' }  nothing usable was passed in
 *   { ok: false, reason: 'no-ui' }    server accepted but the UI is missing
 *
 * `ok` answers the only question most callers have: is the item in the
 * player's possession now? A caller that destroys the source -- an NPC
 * splicing it out of itemsHeld, a container removing the row -- must check
 * `ok` and do nothing when it is false. Returning a bare `false` for both
 * "already held" (success) and "server refused" (failure) is what let
 * giveItem() delete items outright: the NPC dropped the item and nothing
 * received it.
 *
 * Note this is async. `if (addToInventory(x))` tests a Promise and is always
 * true; callers must await the result before reading `ok`.
 */
export async function addToInventory(sprite) {
    let intoBag = false;
    if (!sprite || !sprite.scenarioData) {
        console.warn('Invalid sprite for inventory');
        return { ok: false, reason: 'invalid' };
    }

    try {
        console.log("Adding to inventory:", {
            objectId: sprite.objectId,
            name: sprite.name,
            type: sprite.scenarioData?.type,
            currentRoom: window.currentPlayerRoom
        });

        // Check if the item is already in the inventory (local check first)
        const itemIdentifier = createItemIdentifier(sprite.scenarioData);
        const itemData = sprite.scenarioData;
        
        // More robust duplicate check - compare by identifier, or by id/opens_lock if available
        // The key ring is one tray item carrying the first key's data: look at every key on it
        const held = window.inventory.items.flatMap(item =>
            item?.scenarioData?.type === 'key_ring' ? (window.inventory.keyRing?.keys || [item]) : [item]);
        const heldCopy = held.find(item => {
            if (!item || !item.scenarioData) return false;
            // Keys with no id and no lock are told apart by their cuts, not only by name
            if (itemData.type === 'key' && !(itemData.id || window.lockRef(itemData))
                && JSON.stringify(itemData.keyPins || itemData.key_pins) !== JSON.stringify(item.scenarioData.keyPins || item.scenarioData.key_pins)) {
                return false;
            }
            
            const existingIdentifier = createItemIdentifier(item.scenarioData);
            if (existingIdentifier === itemIdentifier) {
                return true;
            }
            // Opt-in (scenario data): any held item of this type counts, whatever its id
            if (itemData.onePerType === true && item.scenarioData.type === itemData.type) {
                return true;
            }
            
            // Also check by id/opens_lock if both items have them
            const itemId = itemData.id || window.lockRef(itemData);
            const existingId = item.scenarioData.id || window.lockRef(item.scenarioData);
            if (itemId && existingId && itemId === existingId) {
                return true;
            }
            
            return false;
        });

        // The same item (same id) hidden in a plant is still the player's (plant-hiding.js). Not for a
        // copy the server already holds: the tray follows the server.
        const hiddenAway = !sprite._restoredFromSave && !sprite._serverAdded && !!itemData.id &&
            window.plantHiding?.hidden?.has(itemData.id) === true;

        if (heldCopy || hiddenAway) {
            console.log(`Item ${itemIdentifier} (id: ${itemData.id || window.lockRef(itemData) || 'none'}) is already in inventory - removing from environment`);
            
            // Remove from environment even if already in inventory
            if (window.currentPlayerRoom && rooms[window.currentPlayerRoom] && rooms[window.currentPlayerRoom].objects) {
                if (rooms[window.currentPlayerRoom].objects[sprite.objectId]) {
                    const roomObj = rooms[window.currentPlayerRoom].objects[sprite.objectId];
                    if (roomObj.setVisible) {
                        roomObj.setVisible(false);
                    }
                    roomObj.active = false;
                    // Destroy proximity ghost immediately (interaction system stores it on roomObj)
                    if (roomObj.proximityGhost) {
                        roomObj.proximityGhost.destroy();
                        delete roomObj.proximityGhost;
                    }
                    console.log(`Removed duplicate object ${sprite.objectId} from room`);
                }
            }
            
            // Hide the sprite if it has setVisible method
            if (sprite.setVisible && typeof sprite.setVisible === 'function') {
                sprite.setVisible(false);
            }
            // Mark inactive so checkObjectInteractions won't re-create the proximity ghost
            sprite.active = false;
            sprite.isHighlighted = false;
            // Destroy proximity ghost on the sprite itself in case it differs from roomObj
            if (sprite.proximityGhost) {
                sprite.proximityGhost.destroy();
                delete sprite.proximityGhost;
            }
            if (window.eventDispatcher) {
                window.eventDispatcher.emit('item_removed_from_scene', { sprite });
            }
            
            // Show notification to player
            if (window.gameAlert) {
                const message = itemData.onePerType === true ? "You've already got one." : 'Already in inventory';
                window.gameAlert(message, 'info', itemData.name || 'Item', 2000, { kind: 'feedback' });
            }

            // The player holds it, so a caller that owns the source is safe to
            // remove it. This is the case that must not look like a refusal.
            // `item` is the held copy, so a pick-up-then-open caller can open that one.
            return { ok: true, reason: 'already', item: heldCopy };
        }

        // NEW: Validate with server before adding.
        // Not for an item restored from the server's own inventory on load: the server
        // already holds it, and re-validating it as a new pickup fails for an NPC gift.
        // With no source NPC the server takes the first NPC copy holding the item in its
        // room order, which can be one the player has not met (m10 F3: "NPC not
        // encountered: nightshade_lock" on every reload once his payment was held).
        // Nor for an item the server has already added itself (slice 9.3a: the link item
        // a plant answers with, showServerItem).
        const gameId = window.breakEscapeConfig?.gameId;
        // The add answer, kept for its facts map (deduction plan 5.5: in a case it can earn cells)
        let addAnswer = null;
        // Read before the server answers: its writes can set a fact's global ahead of the grant
        const factsBefore = knownFactGlobals();
        if (gameId && !sprite._restoredFromSave && !sprite._serverAdded) {
            try {
                // Create item data with ID from scenario if available
                const itemData = sprite.scenarioData;

                // A file taken from a sign-in desktop (access model 5.1) names its PC and
                // the player's choice, Copy or Move; the server checks the session there.
                const addBody = JSON.stringify({
                    action_type: 'add',
                    item: itemData,
                    source_npc_id: sprite.sourceNpcId || undefined,
                    ...(sprite.sourcePcId ? { source_pc_id: sprite.sourcePcId, transfer: sprite.transfer || 'move' } : {}),
                    // A file taken from a share opened in the network view (slice 9.3a, 4.5)
                    // names the share; the server checks a foothold or session reaches it.
                    ...(sprite.sourceResourceId && !sprite.sourcePcId
                        ? { source_resource_id: sprite.sourceResourceId, transfer: sprite.transfer || 'move' } : {})
                });
                // In a deduction case the answer can carry server writes: a clientTs taken at dispatch
                const inCase = !!window.deductionRuntime;
                const clientTs = inCase ? window.stateSync?.nextClientTs?.() : undefined;
                const response = await fetch(`/break_escape/games/${gameId}/inventory`, {
                    method: 'POST',
                    credentials: 'same-origin',
                    // A choice's reply flushes its give_item as the page unloads (person-chat
                    // _flushPendingReply); without keepalive the browser can cancel this POST
                    // and the item is lost. Keepalive bodies are capped at 64 KB (a bigger one
                    // makes fetch throw), so fall back to a plain request past 60 000 chars.
                    keepalive: addBody.length < 60000,
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-Token': CSRF_TOKEN
                    },
                    body: addBody
                });

                const result = await response.json();

                if (!result.success) {
                    // Server rejected - show error to player
                    console.warn('Server rejected inventory add:', result.message);
                    // _quietRefusal: the caller retries once and reports itself (NPCGameBridge.giveItem, server trust S8)
                    // The player sees plain words only (m01 touch play: "Item not found in scenario:
                    // office-misc-cup" was shown raw). Every refusal reads the same, so a hidden
                    // item cannot be told from an invented one; the server's reason is in the warn above.
                    if (window.gameAlert && !sprite._quietRefusal) {
                        window.gameAlert(refusalText(result.message), 'error', '', 3000);
                    }
                    return { ok: false, reason: 'rejected', message: result.message };
                }

                // The entries of the facts this add earned (R1-S1): in before the facts are granted
                mergeEarnedFactEntries(result.facts);
                addAnswer = result;
                // A side-quest find's addGlobal, counted once per game by the server
                applyAddedGlobals(result);
                // Server trust S8: a gated NPC item shipped without its text; the server returns the
                // content fields once its gate is met. Merged into the item the caller holds (for a give,
                // the NPC's own entry), so the note, tray file and pickpocket all read the text.
                if (result.released && typeof result.released === 'object') {
                    Object.assign(sprite.scenarioData, result.released);
                    delete sprite.scenarioData.textWithheld;
                }
                if (inCase && (result.serverGlobals || result.serverCompletedTasks || result.serverMissionConcluded)) {
                    window.stateSync?.applyServerWrites?.(result, clientTs);
                }

                // Server accepted - continue with local inventory update
                console.log('Server validated item collection:', result);
            } catch (error) {
                console.error('Failed to validate inventory with server:', error);
                // Fail closed - don't add if server can't validate
                if (window.gameAlert) {
                    window.gameAlert('Network error - please try again', 'error', 'Error', 3000);
                }
                return { ok: false, reason: 'error', message: error.message };
            }
        }

        // A room-map cup (decor) has no server room object: the used-up global
        // keeps it out of the room after a reload (consumables.js)
        // (A cup restored from the saved inventory is already recorded.)
        const isDecor = sprite.scenarioData?.decor === true;
        if (isDecor && !sprite._restoredFromSave) markObjectConsumed(sprite.objectId);

        // Remove from room if it exists and sync with server
        if (window.currentPlayerRoom && rooms[window.currentPlayerRoom] && rooms[window.currentPlayerRoom].objects) {
            if (rooms[window.currentPlayerRoom].objects[sprite.objectId]) {
                const roomObj = rooms[window.currentPlayerRoom].objects[sprite.objectId];
                if (roomObj.setVisible) {
                    roomObj.setVisible(false);
                }
                roomObj.active = false;
                // Destroy proximity ghost immediately (interaction system stores it on roomObj)
                if (roomObj.proximityGhost) {
                    roomObj.proximityGhost.destroy();
                    delete roomObj.proximityGhost;
                }
                console.log(`Removed object ${sprite.objectId} from room`);
                
                // Sync object removal with server's canonical room JSON.
                // Use sprite.roomId (stamped at load time) rather than window.currentPlayerRoom
                // in case the player moved rooms after picking up the item.
                if (window.RoomStateSync && !isDecor) {
                    const roomId = sprite.roomId || window.currentPlayerRoom;
                    // A just-dropped copy: let its add_object land first so the remove follows it
                    const afterDrop = typeof sprite._dropSync?.then === 'function'
                        ? Promise.resolve(sprite._dropSync).catch(() => {})
                        : Promise.resolve();
                    afterDrop.then(() => window.RoomStateSync.removeItemFromRoom(roomId, sprite.objectId)).catch(err => {
                        console.error('Failed to sync object removal to server:', err);
                        // Don't fail the pickup - local state is already updated
                    });
                }
            }
        }
        
        // Only call setVisible if it's a Phaser sprite with that method
        if (sprite.setVisible && typeof sprite.setVisible === 'function') {
            sprite.setVisible(false);
        }
        // Mark inactive so checkObjectInteractions won't re-create the proximity ghost
        sprite.active = false;
        sprite.isHighlighted = false;
        // Destroy proximity ghost on the sprite itself in case it differs from roomObj
        if (sprite.proximityGhost) {
            sprite.proximityGhost.destroy();
            delete sprite.proximityGhost;
        }
        if (window.eventDispatcher) {
            window.eventDispatcher.emit('item_removed_from_scene', { sprite });
        }
        
        // Special handling for keys - group them together
        if (sprite.scenarioData.type === 'key') {
            // The server stamps a key's facts on its add too (S7, R1-C17)
            const keyClue = grantRevealedFacts(sprite.scenarioData, addAnswer, factsBefore);
            // addKeyToInventory is synchronous and returns a bare boolean.
            return addKeyToInventory(sprite)
                ? { ok: true, reason: 'added', ...(keyClue ? { clue: true } : {}) }
                : { ok: false, reason: 'error' };
        }

        // Notes-family items (notes, notes2, ...) belong in the notepad, not the inventory UI.
        // The server POST above already registered them, so containers will filter them out on
        // next load. We skip the visual slot and the item_picked_up event here (interactions.js
        // already emitted it before opening the notes minigame).
        // Exception: notes that arrive without the notes minigame (flag rewards and timers via
        // apply-actions give_item, objectId 'action_item_*'). Nothing else will show them, so add
        // them to the notepad and fire onRead/item_picked_up as reading one in the world does.
        // World pickups, container takes and NPC gifts (which npc-game-bridge handles itself)
        // don't use that objectId, so they are never added twice.
        // A takeable note marked addToNotes:false is not a Notepad page, so it keeps a tray slot
        // and can be read again; without one it would be in neither place.
        if (/^notes\d*$/.test(sprite.scenarioData?.type) && sprite.scenarioData?.addToNotes !== false) {
            if (/^action_item_/.test(sprite.objectId || '')) {
                receiveRewardNote(sprite.scenarioData);
            }
            // The server stamped a notes item's facts on its add too (S7)
            const noteClue = grantRevealedFacts(sprite.scenarioData, addAnswer, factsBefore);
            return { ok: true, reason: 'added', ...(noteClue ? { clue: true } : {}) };
        }

        // Create a new slot for this item
        const inventoryContainer = document.getElementById('inventory-container');
        if (!inventoryContainer) {
            // The server already recorded it, so the item is not lost -- but
            // without a slot the player cannot use it, so report failure and
            // leave the source alone. Re-collecting is idempotent server-side.
            console.error('Inventory container not found');
            return { ok: false, reason: 'no-ui' };
        }
        
        // Create a new slot
        const slot = document.createElement('div');
        slot.className = 'inventory-slot';
        inventoryContainer.appendChild(slot);
        
        // Create inventory item
        const itemImg = document.createElement('img');
        itemImg.className = 'inventory-item';
        itemImg.src = `/break_escape/assets/objects/${trayImageKey(sprite)}.png`;
        itemImg.alt = sprite.scenarioData.name;
        itemImg.addEventListener('error', () => fallbackInventoryImage(itemImg, sprite.scenarioData?.type));
        
        // Add item data
        itemImg.scenarioData = sprite.scenarioData;
        itemImg.name = sprite.name;
        itemImg.objectId = 'inventory_' + sprite.objectId;
        
        // Explicitly preserve critical lock-related properties
        itemImg.keyPins = sprite.keyPins || sprite.scenarioData?.keyPins;
        itemImg.opens_lock = sprite.opens_lock || window.lockRef(sprite.scenarioData);
        itemImg.lockType = sprite.scenarioData?.lockType;
        itemImg.locked = sprite.scenarioData?.locked;
        itemImg.requires = sprite.scenarioData?.requires;
        itemImg.difficulty = sprite.scenarioData?.difficulty;
        
        // Add data-type attribute for CSS styling
        itemImg.setAttribute('data-type', sprite.scenarioData?.type);
        
        // For phones, add unread message count and badge
        if (sprite.scenarioData?.type === 'phone' && sprite.scenarioData?.phoneId) {
            const phoneId = sprite.scenarioData.phoneId;
            const npcIds = sprite.scenarioData.npcIds || null;  // Get allowed NPCs for this phone
            itemImg.setAttribute('data-phone-id', phoneId);
            
            if (window.npcManager) {
                // Preload intro messages for all NPCs on this phone
                preloadPhoneIntroMessages(phoneId, npcIds).then(() => {
                    const unreadCount = window.npcManager.getTotalUnreadCount(phoneId, npcIds);
                    console.log(`📱 Phone ${phoneId} added to inventory, unread count: ${unreadCount}`, { npcIds });
                    itemImg.setAttribute('data-unread-count', unreadCount);
                    
                    // Create badge element if there are unread messages
                    if (unreadCount > 0) {
                        console.log(`✅ Creating badge for phone ${phoneId}`);
                        const badge = document.createElement('span');
                        badge.className = 'phone-badge';
                        badge.textContent = unreadCount;
                        itemImg.parentElement.appendChild(badge);
                    } else {
                        console.log(`❌ Not creating badge, count is ${unreadCount}`);
                    }
                });
            } else {
                console.log('❌ npcManager not available when adding phone');
            }
        }
        
        // Mark as non-takeable once in inventory (so it won't try to be picked up again)
        itemImg.scenarioData.takeable = false;
        
        // Add click handler
        itemImg.addEventListener('click', function(e) {
            // A forced conversation (debrief, cutscene) can't be replaced from here.
            if (inventoryBlockedByForcedMinigame()) return;
            // An item with more than one action (a droppable one) opens its menu;
            // every other item keeps its one click (inventory-menu.js, loaded by
            // interactions.js; reached through window like handleObjectInteraction).
            if (window.openInventoryItemMenu?.(this, e?.clientX, e?.clientY)) return;
            if (window.handleObjectInteraction) {
                window.handleObjectInteraction(this);
            }
        });

        // Add to slot
        slot.appendChild(itemImg);
        forwardSlotPointer(slot, itemImg);
        window.bindRevolverMenu?.(slot, itemImg);
        bindSlotHover(slot, () => inventoryHoverLabel(sprite.scenarioData));
        
        // Add to inventory array
        window.inventory.items.push(itemImg);
        if (sprite._restoredFromSave) trayRestored.add(itemImg);
        // Decorate the tray (a rule may file this item in a held holder; then the
        // refresh says "Added to <holder>" and the hidden slot gets no pulse)
        refreshInventoryTray();

        // An item the server put back or made itself (slice 9.3a: the link item, a device
        // returned by an unplug) was not picked up: no onPickup, no item_picked_up.
        // A kept note (addToNotes:false) was read, and its onRead/onPickup and item_picked_up were
        // already run by the note reader and takeNoteAndAnnounce, so the slot adds neither again.
        // Not so a kept note from a route that does not run them itself (a give_item reward, a gameDisplay
        // note taken in the world): those run the pickup action here, and a reward its onRead too.
        const isNote = /^notes\d*$/.test(sprite.scenarioData?.type || '');
        const noteHandled = isNote && (sprite._noteHandled || sprite._restoredFromSave || sprite._serverAdded);
        const rewardNote = isNote && !noteHandled && /^action_item_/.test(sprite.objectId || '');
        if (rewardNote) receiveRewardNote(sprite.scenarioData, { kept: true });
        const keptNote = noteHandled || rewardNote;
        if (!sprite._serverAdded && !keptNote) applyPickupAction(sprite);

        // Emit NPC event for item pickup
        if (window.eventDispatcher && !sprite._serverAdded && !keptNote) {
            window.eventDispatcher.emit(`item_picked_up:${sprite.scenarioData.type}`, {
                itemType: sprite.scenarioData.type,
                itemName: sprite.scenarioData.name,
                itemId: sprite.scenarioData.id || window.lockRef(sprite.scenarioData),
                lockRef: window.lockRef(sprite.scenarioData),
                collectionGroup: sprite.scenarioData.collection_group || null,
                roomId: window.currentPlayerRoom,
                // From a sign-in desktop: which PC, and whether it was copied or moved
                ...(sprite.sourcePcId ? { sourcePcId: sprite.sourcePcId, transfer: sprite.transfer || 'move' } : {}),
                ...(sprite.sourceResourceId && !sprite.sourcePcId
                    ? { sourceResourceId: sprite.sourceResourceId, transfer: sprite.transfer || 'move' } : {})
            });
        }
        
        // Apply pulse animation to the slot instead of showing notification
        // (not to a filed item's hidden slot: its arrival was a toast)
        if (!slot.classList.contains(TRAY_HIDDEN_CLASS)) {
            // A narrow strip scrolls: bring the new slot into view (UX slice 4 R1 M3)
            if (!trayRestored.has(itemImg)) revealTraySlot(slot);
            slot.classList.add('pulse');
            // Remove the pulse class after the animation completes
            setTimeout(() => {
                slot.classList.remove('pulse');
            }, 600);
        } else if (!trayRestored.has(itemImg) && !trayStateOf(itemImg).holderId) {
            // Into the bag (ui/inventory-bag.js): NEW, and one "Into your bag" message
            if (window.inventoryBag?.arrived) {
                window.inventoryBag.arrived(itemImg, bagAdvice(sprite.scenarioData));
                intoBag = true; // the bag's message is the only one (callers check result.bag)
            }
        }
        
        // A Bluetooth scanner opens its screen when the player gets it, not when the bag is rebuilt after a
        // reload (or the server puts it back): then it covered the map with nobody asking for it. Nor when
        // it is handed over in a chat, which opening another screen would end.
        if (sprite.scenarioData.type === "bluetooth_scanner" && !sprite._restoredFromSave && !sprite._serverAdded &&
            window.startBluetoothScannerMinigame && !window.chatOpen?.()) {
            // Small delay to ensure the item is fully added to inventory
            setTimeout(() => {
                if (!window.chatOpen?.()) window.startBluetoothScannerMinigame(itemImg);
            }, 500);
        }
        
        
        // Fingerprint kit is now handled as a minigame when clicked from inventory
        
        // Handle crypto workstation - use the proper modal implementation from helpers.js
        if (sprite.scenarioData.type === "workstation") {
            // Don't override the openCryptoWorkstation function - it's already properly defined in helpers.js
            console.log('Crypto workstation added to inventory - modal function available');
        }
        
        // An item that reveals intel facts (S7): grant each on the client so the intel board
        // agrees with the server, which stamped the same ids when it accepted the add. Goes
        // through window.applyActions so this module takes no static import. The grant is
        // flip-only, so a restore on reload (the fact is already in the saved globals) says
        // and changes nothing.
        const clue = grantRevealedFacts(sprite.scenarioData, addAnswer, factsBefore);

        return { ok: true, reason: 'added', ...(intoBag ? { bag: true } : {}), ...(clue ? { clue: true } : {}) };
    } catch (error) {
        console.error('Error adding to inventory:', error);
        return { ok: false, reason: 'error', message: error.message };
    }
}

// The server withholds the entry of a fact the player has not earned (R1-S1) and sends it as the
// fact is earned. Merge each into the live social.intelFacts before the grant, as a feed fact is.
// An id already listed is left as it is.
function mergeEarnedFactEntries(map) {
    if (!map || typeof map !== 'object' || Array.isArray(map)) return;
    const sc = window.gameScenario;
    if (!sc || typeof sc !== 'object') return;
    for (const [id, entry] of Object.entries(map)) {
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        if (!sc.social || typeof sc.social !== 'object') sc.social = {};
        if (!sc.social.intelFacts || typeof sc.social.intelFacts !== 'object') sc.social.intelFacts = {};
        if (!Object.prototype.hasOwnProperty.call(sc.social.intelFacts, id)) sc.social.intelFacts[id] = entry;
    }
}

// Grant the intel facts an item reveals (its `revealsFacts` ids), once each. In a deduction case the
// add answer's `facts` map can also name cells the add earned (deduction plan 5.5): those ids too.
// True when at least one of them is newly held: not in `before` (the facts held before the take).
function grantRevealedFacts(data, answer = null, before = knownFactGlobals()) {
    const own = Array.isArray(data?.revealsFacts) ? data.revealsFacts : [];
    const map = window.deductionRuntime && answer?.facts && typeof answer.facts === 'object' && !Array.isArray(answer.facts)
        ? Object.keys(answer.facts) : [];
    const ids = map.length ? own.concat(map) : own;
    if (!ids.length || typeof window.applyActions !== 'function') return false;
    const seen = new Set();
    for (const id of ids) {
        if (typeof id !== 'string' || !id || seen.has(id)) continue;
        seen.add(id);
        try {
            window.applyActions([{ type: 'grant_fact', fact: id }], { source: 'item' });
        } catch (e) {
            console.warn('[inventory] grant_fact failed:', e);
        }
    }
    const after = knownFactGlobals();
    return [...seen].some((id) => {
        const name = id.startsWith('se_intel_') ? id : `se_intel_${id}`;
        return after.has(name) && !before.has(name);
    });
}

// The intel facts held now, by global name (social-intel.js writes se_intel_<id>)
function knownFactGlobals() {
    const globals = window.gameState?.globalVariables || {};
    return new Set(Object.keys(globals).filter((name) => name.startsWith('se_intel_') && globals[name] === true));
}

// Key management functions
function addKeyToInventory(sprite) {
    // Initialize key ring if it doesn't exist
    if (!window.inventory.keyRing) {
        window.inventory.keyRing = {
            keys: [],
            slot: null,
            itemImg: null
        };
    }
    
    // DEBUG: Check properties before adding
    const keyId = window.lockRef(sprite.scenarioData) || sprite.opens_lock;
    const keyPins = sprite.scenarioData?.keyPins || sprite.keyPins;
    console.log(`🔑 BEFORE adding key to ring (sprite object):`, {
        sprite_opens_lock: sprite.opens_lock,
        sprite_keyPins: sprite.keyPins,
        scenarioData_opens_lock: window.lockRef(sprite.scenarioData),
        scenarioData_keyPins: sprite.scenarioData?.keyPins,
        resolved_opens_lock: keyId,
        resolved_keyPins: keyPins
    });
    
    // Add the key to the key ring
    window.inventory.keyRing.keys.push(sprite);
    // The picker offers this room's keys first (minigames/lockpicking/key-order.js)
    if (!sprite._restoredFromSave) window.keyOrder?.pickedUp(sprite.scenarioData, window.currentPlayerRoom);
    
    // Log key storage with keyPins
    console.log(`✓ Key "${sprite.scenarioData?.name}" added to key ring:`, {
        opens_lock: keyId,
        keyPins: keyPins,
        locked: sprite.scenarioData?.locked,
        lockType: sprite.scenarioData?.lockType
    });
    
    applyPickupAction(sprite);

    // Emit item_picked_up event for keys (matching regular item pickup event format)
    if (window.eventDispatcher) {
        window.eventDispatcher.emit(`item_picked_up:key`, {
            itemType: 'key',
            itemName: sprite.scenarioData?.name || 'Unknown Key',
            itemId: sprite.scenarioData?.id || keyId,
            keyId: keyId,
            roomId: window.currentPlayerRoom
        });
    }
    
    // Update or create the key ring display
    updateKeyRingDisplay();
    if (sprite._restoredFromSave && window.inventory.keyRing.itemImg) trayRestored.add(window.inventory.keyRing.itemImg);
    refreshInventoryTray();
    
    // IMPORTANT: Reinitialize key-lock mappings now that we have a new key
    // This is critical for newly acquired keys (e.g., dropped by NPCs) to unlock doors
    if (window.initializeKeyLockMappings) {
        console.log('🔑 Reinitializing key-lock mappings after adding key to inventory');
        window.initializeKeyLockMappings();
    }
    
    // Apply pulse animation to the key ring slot instead of showing notification
    const keyRingSlot = window.inventory.keyRing.slot;
    if (keyRingSlot) {
        keyRingSlot.classList.add('pulse');
        setTimeout(() => {
            keyRingSlot.classList.remove('pulse');
        }, 600);
    }
    
    return true;
}

function updateKeyRingDisplay() {
    const keyRing = window.inventory.keyRing;
    if (!keyRing || keyRing.keys.length === 0) {
        // Remove key ring display if no keys
        if (keyRing && keyRing.slot) {
            if (keyRing.slot.matches(':hover')) clearHudLabel();
            keyRing.slot.remove();
            keyRing.slot = null;
            keyRing.itemImg = null;
        }
        return;
    }
    
    const inventoryContainer = document.getElementById('inventory-container');
    if (!inventoryContainer) {
        console.error('Inventory container not found');
        return;
    }
    
    // Rebuild the ring's slot where the old one sat, so the ring keeps its place in
    // the bar as keys are added (a reload replays the keys and lands it there too)
    const oldSlot = keyRing.slot;
    if (oldSlot && oldSlot.matches(':hover')) clearHudLabel();

    const slot = document.createElement('div');
    slot.className = 'inventory-slot';
    if (oldSlot && oldSlot.parentNode === inventoryContainer) {
        inventoryContainer.insertBefore(slot, oldSlot);
    } else {
        inventoryContainer.appendChild(slot);
    }
    if (oldSlot) oldSlot.remove();
    
    // Create key ring item
    const itemImg = document.createElement('img');
    itemImg.className = 'inventory-item';
    itemImg.src = keyRing.keys.length === 1 ? `/break_escape/assets/objects/key.png` : `/break_escape/assets/objects/key-ring.png`;
    itemImg.alt = keyRing.keys.length === 1 ? keyRing.keys[0].scenarioData.name : 'Key Ring';
    
    // Add data attributes for styling
    itemImg.setAttribute('data-type', 'key_ring');
    itemImg.setAttribute('data-key-count', keyRing.keys.length);
    
    // Add item data - use the first key's data as the primary data
    const allKeysData = keyRing.keys.map(k => k.scenarioData);
    console.log(`🔑 Building key ring scenarioData with ${keyRing.keys.length} keys:`, {
        firstKeyScenarioData: keyRing.keys[0].scenarioData,
        allKeysData: allKeysData
    });
    
    itemImg.scenarioData = {
        ...keyRing.keys[0].scenarioData,
        name: keyRing.keys.length === 1 ? keyRing.keys[0].scenarioData.name : 'Key Ring',
        type: 'key_ring',
        keyCount: keyRing.keys.length,
        allKeys: allKeysData
    };
    itemImg.name = 'key';
    itemImg.objectId = 'inventory_key_ring';
    
    // Add click handler for key ring
    itemImg.addEventListener('click', function() {
        if (inventoryBlockedByForcedMinigame()) return;
        if (window.handleKeyRingInteraction) {
            window.handleKeyRingInteraction(this);
        }
    });
    const keyRingLabel = keyRing.keys.length === 1 ? keyRing.keys[0].scenarioData.name : 'Key Ring';

    // Add to slot
    slot.appendChild(itemImg);
    forwardSlotPointer(slot, itemImg);
    bindSlotHover(slot, () => keyRingLabel);
    
    // Store references
    keyRing.slot = slot;
    keyRing.itemImg = itemImg;
    
    // Add to inventory array (replace any existing key ring item)
    const existingKeyRingIndex = window.inventory.items.findIndex(item => 
        item && item.scenarioData && item.scenarioData.type === 'key_ring'
    );
    
    if (existingKeyRingIndex !== -1) {
        window.inventory.items[existingKeyRingIndex] = itemImg;
    } else {
        window.inventory.items.push(itemImg);
    }
}

function handleKeyRingInteraction(keyRingItem) {
    const keyRing = window.inventory.keyRing;
    if (!keyRing || keyRing.keys.length === 0) {
        return;
    }
    
    if (keyRing.keys.length === 1) {
        // Single key - handle normally
        if (window.handleObjectInteraction) {
            window.handleObjectInteraction(keyRingItem);
        }
    } else {
        // Multiple keys - show list
        const keyNames = keyRing.keys.map(key => key.scenarioData.name).join('\n• ');
        const message = `Key Ring contains ${keyRing.keys.length} keys:\n• ${keyNames}`;
        
        if (window.gameAlert) {
            window.gameAlert(message, 'info', 'Key Ring', 0);
        }
    }
}

// The notepad's item data. Its "sprite" names the tray picture: the tray reads the item's
// sprite, then its type, and there is no notepad.png, so without it the slot showed a
// broken image with the alt text "Notepad" spilling out of it.
export function notepadItemData() {
    return {
        type: 'notepad',
        name: 'Notepad',
        sprite: 'notes5',
        takeable: true,
        readable: true,
        text: 'Use this notepad to review your collected notes and observations.',
        observations: 'A handy notepad for keeping track of important information.'
    };
}

// The server's own copy of the notepad: sent once, not awaited, and only when the
// inventory the server sent lacks it (a new game). A failure leaves the slot as it is;
// the next load sends it again. This hash only asks for the notepad: the server stores its own
// fixed copy (GamesController::NOTEPAD_ITEM), once per game, and ignores every field sent here.
function sendNotepadAddIfMissing(notepadData) {
    const gameId = window.breakEscapeConfig?.gameId;
    if (!gameId || typeof fetch !== 'function') return;
    const held = window.gameScenario?.playerInventory;
    if (Array.isArray(held) && held.some(i => i?.type === 'notepad')) return;
    try {
        Promise.resolve(fetch(`/break_escape/games/${gameId}/inventory`, {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-Token': CSRF_TOKEN
            },
            body: JSON.stringify({ action_type: 'add', item: notepadData })
        })).then(r => r?.json?.()).then(result => {
            if (result && result.success === false) console.warn('Server did not record the notepad:', result.message);
        }).catch(error => console.warn('Notepad server add failed:', error));
    } catch (error) {
        console.warn('Notepad server add failed:', error);
    }
}

// Add notepad to inventory
function addNotepadToInventory() {
    // Check if notepad is already in inventory
    const notepadExists = window.inventory.items.some(item => 
        item && item.scenarioData && item.scenarioData.type === 'notepad'
    );
    
    if (notepadExists) {
        console.log('Notepad already in inventory');
        return;
    }
    
    // Create notepad item data
    const notepadData = notepadItemData();
    
    // Create a mock sprite object for the notepad
    const notepadSprite = {
        name: 'notes5',
        objectId: 'notepad_inventory',
        scenarioData: notepadData,
        setVisible: function(visible) {
            // For inventory items, visibility is handled by DOM
            return this;
        }
    };
    
    // The slot is made at once, before any restored item, so the Notepad is first in
    // a fresh game and after a reload. _restoredFromSave skips addToInventory's
    // awaited server add (the cause of the Notepad landing after items on reload).
    notepadSprite._restoredFromSave = true;
    addToInventory(notepadSprite);
    sendNotepadAddIfMissing(notepadData);
    
    // Also add the notepad as a note at the beginning of the notes collection
    if (window.addNote) {
        const notepadText = 'Use this notepad to review your collected notes and observations.\n\nObservation: A handy notepad for keeping track of important information.';
        const notepadNote = window.addNote('Notepad', notepadText, false);
        if (notepadNote) {
            // Move the notepad note to the beginning of the notes array
            const notes = window.gameState.notes;
            const notepadIndex = notes.findIndex(note => note.id === notepadNote.id);
            if (notepadIndex !== -1) {
                const notepadNoteItem = notes.splice(notepadIndex, 1)[0];
                notes.unshift(notepadNoteItem); // Add to beginning
                console.log('Notepad note with observations added to beginning of notes collection during inventory setup');
            }
        }
    }
}

// Remove item from inventory
export function removeFromInventory(item) {
    try {
        // Find the item in the inventory array
        const itemIndex = window.inventory.items.indexOf(item);
        if (itemIndex === -1) return false;
        
        // Remove from array
        window.inventory.items.splice(itemIndex, 1);
        // A worn item that leaves the inventory comes off (wearables.js)
        try { window.wearables?.onItemLeft?.(item); } catch (e) { console.warn('[inventory] wearable take-off failed:', e); }
        
        // Remove the entire slot from DOM. A slot removed under the cursor (a
        // consumable used from the inventory) never gets mouseleave, so clear
        // its hover label here or it stays on screen.
        const slot = item.parentElement;
        if (slot && slot.classList.contains('inventory-slot')) {
            if (slot.matches(':hover')) clearHudLabel();
            slot.remove();
        }
        refreshInventoryTray();
        
        // Hide bluetooth toggle if we dropped the bluetooth scanner
        if (item.scenarioData.type === "bluetooth_scanner") {
            const bluetoothToggle = document.getElementById('bluetooth-toggle');
            if (bluetoothToggle) {
                bluetoothToggle.style.display = 'none';
            }
        }
        
        // Hide biometrics toggle if we dropped the fingerprint kit
        if (item.scenarioData.type === "fingerprint_kit") {
            const biometricsToggle = document.getElementById('biometrics-toggle');
            if (biometricsToggle) {
                biometricsToggle.style.display = 'none';
            }
        }
        
        return true;
    } catch (error) {
        console.error('Error removing from inventory:', error);
        return false;
    }
}

// ---------------------------------------------------------------------------
// Items the server has already added or removed (slice 9.3a, ACCESS_MODEL_SLICE_9_3_PLAN.md
// 4.1 and 13.4). A network route answers with the whole inventory: the link item a
// plant creates, the device it takes and the device an unplug gives back. These two
// put the tray in line with that answer with no inventory request, and each ends with
// one tray refresh, so a server-made item is filed (by its storeIn) and decorated like
// any other.
// ---------------------------------------------------------------------------

function trayItemWithId(id) {
    if (!id) return null;
    return (window.inventory?.items || []).find(it => it?.scenarioData?.id === id) || null;
}

function deferTray(fn) {
    trayDeferred++;
    try {
        return fn();
    } finally {
        trayDeferred--;
        if (trayDeferred === 0) {
            trayDeferredAsked = false;
            refreshInventoryTray();
        }
    }
}

function addServerItem(itemData, { restored = false } = {}) {
    if (!itemData || typeof itemData !== 'object') return false;
    if (itemData.id && trayItemWithId(itemData.id)) return false;
    const sprite = createInventorySprite({ ...itemData });
    if (!sprite) return false;
    sprite._serverAdded = true;
    // A restored item (a reload's missing handle) is not an arrival: no "Added to" toast
    if (restored) sprite._restoredFromSave = true;
    // With no request in the way addToInventory runs to its end at once; its
    // promise only carries the result.
    addToInventory(sprite);
    return !!trayItemWithId(itemData.id) || !itemData.id;
}

/**
 * Show an item the server has already added (no request): the path a reload takes for
 * the saved inventory, through createInventorySprite. `restored` marks it as part of a
 * restore, so a filed item gets no "Added to" toast. Nothing happens when the tray
 * already holds an item with that id. Ends with one tray refresh. Returns true when
 * the item was added.
 */
export function showServerItem(itemData, { restored = false } = {}) {
    return deferTray(() => addServerItem(itemData, { restored }));
}

/**
 * Bring the tray in line with the server's inventory for the item ids passed: an id the
 * list holds and the tray lacks is shown (showServerItem's path); an id the tray holds and
 * the list lacks is removed. Items with other ids are left alone. Ends with one tray
 * refresh. Returns { added: [ids], removed: [ids] }.
 */
export function syncInventoryFromServer(inventory, ids = []) {
    const list = Array.isArray(inventory) ? inventory : [];
    const wanted = [...new Set((Array.isArray(ids) ? ids : [ids]).filter(id => typeof id === 'string' && id))];
    const result = { added: [], removed: [] };
    deferTray(() => {
        for (const id of wanted) {
            const serverItem = list.find(it => it && typeof it === 'object' && it.id === id);
            const trayItem = trayItemWithId(id);
            if (serverItem && !trayItem) {
                if (addServerItem(serverItem)) result.added.push(id);
            } else if (!serverItem && trayItem) {
                if (removeFromInventory(trayItem)) result.removed.push(id);
            }
        }
    });
    return result;
}

/**
 * Apply the `added`/`removed` inventory delta a network route answers (sync deltas P2).
 * In one deferTray batch: each added item the tray lacks is shown through addServerItem (by
 * id, or by createItemIdentifier for an id-less item); each removed id the tray holds is
 * removed. `removed` carries ids only, so removeFromInventory is never asked for an id-less
 * item. Applying the same delta twice changes nothing. Returns { added: [ids], removed: [ids] }.
 */
export function applyInventoryDelta({ added = [], removed = [] } = {}) {
    const addList = Array.isArray(added) ? added : [];
    const removeList = Array.isArray(removed) ? removed : [];
    const result = { added: [], removed: [] };
    deferTray(() => {
        for (const itemData of addList) {
            if (!itemData || typeof itemData !== 'object') continue;
            if (itemData.id) {
                if (trayItemWithId(itemData.id)) continue;
            } else {
                // No id: add only when no tray item already matches it by identifier.
                const identifier = createItemIdentifier(itemData);
                const already = (window.inventory?.items || []).some(it => trayKey(it) === identifier);
                if (already) continue;
            }
            if (addServerItem(itemData)) result.added.push(itemData.id || createItemIdentifier(itemData));
        }
        for (const id of removeList) {
            if (typeof id !== 'string' || !id) continue;
            const trayItem = trayItemWithId(id);
            if (trayItem && removeFromInventory(trayItem)) result.removed.push(id);
        }
    });
    return result;
}

// Update phone badge with unread count
export function updatePhoneBadge(phoneId) {
    if (!window.npcManager) return;
    
    // Find phone items in inventory
    const phoneItems = window.inventory.items.filter(item => 
        item.scenarioData?.type === 'phone' && 
        item.getAttribute('data-phone-id') === phoneId
    );
    
    // Update badge for each phone with this ID
    phoneItems.forEach(phoneItem => {
        const npcIds = phoneItem.scenarioData?.npcIds || null;  // Get allowed NPCs for this phone
        const unreadCount = window.npcManager.getTotalUnreadCount(phoneId, npcIds);
        phoneItem.setAttribute('data-unread-count', unreadCount);
        
        // Get the inventory slot (parent element)
        const inventorySlot = phoneItem.parentElement;
        if (!inventorySlot) return;
        
        // Remove existing badge if present
        const existingBadge = inventorySlot.querySelector('.phone-badge');
        if (existingBadge) {
            existingBadge.remove();
        }
        
        // Create new badge if there are unread messages
        if (unreadCount > 0) {
            const badge = document.createElement('span');
            badge.className = 'phone-badge';
            badge.textContent = unreadCount;
            inventorySlot.appendChild(badge);
        }
    });
}

// Export for global access
window.initializeInventory = initializeInventory;
window.processInitialInventoryItems = processInitialInventoryItems;
window.addToInventory = addToInventory;
window.takeNoteAndAnnounce = takeNoteAndAnnounce;
window.announcePickup = announcePickup;
window.announceNoteAdded = announceNoteAdded;
window.noteAddedText = noteAddedText;
window.noteAlreadyText = noteAlreadyText;
window.removeFromInventory = removeFromInventory;
window.addNotepadToInventory = addNotepadToInventory;
window.createItemIdentifier = createItemIdentifier;
window.handleKeyRingInteraction = handleKeyRingInteraction;
window.updatePhoneBadge = updatePhoneBadge; window.refreshInventoryTray = refreshInventoryTray; window.updateTrayOverflow = updateTrayOverflow; window.revealTraySlot = revealTraySlot;
window.registerTrayRule = registerTrayRule;
window.trayStateOf = trayStateOf;
window.showServerItem = showServerItem;
window.syncInventoryFromServer = syncInventoryFromServer;
window.applyInventoryDelta = applyInventoryDelta;
