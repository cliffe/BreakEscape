/**
 * Item flash: the ink tag `#show_item:<item>` shows that item's icon for a moment over the conversation,
 * above the portrait and clear of the caption and replies (which sit at the foot of the chat).
 *
 * <item> is matched against the held items first (scenario id, then type, then sprite name), so the icon is
 * the one in the player's bag; failing that it is an image name in assets/objects that the game has loaded
 * (`casebook` is objects/casebook.png). Anything else shows nothing. Only pictures already loaded are used, so
 * a missing file is never asked for. One flash at a time: a second tag replaces the first.
 * Person chats only. Motion: a short rise in, a hold, a fade; with prefers-reduced-motion only a slower fade.
 * The icon is scaled by whole numbers into the space above the caption, and skipped if it won't fit at 1x.
 * Nothing is stored or synced.
 *
 * Imports nothing (chat-helpers.js reaches it through window.itemFlash).
 */

export const ITEM_FLASH_ID = 'item-flash';
export const HOLD_MS = 2200;
export const FADE_MS = 400;
const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;

const heldItem = (want, w) => {
    const items = Array.isArray(w?.inventory?.items) ? w.inventory.items : [];
    for (const field of ['id', 'type', 'sprite']) {
        const hit = items.find((el) => el?.scenarioData?.[field] === want);
        if (hit) return hit;
    }
    return null;
};

/** The URL of an object picture the game has loaded under this name, or null. */
function loadedObjectUrl(name, w) {
    const textures = w?.game?.textures;
    if (!textures?.exists?.(name)) return null;
    // As a data URL: Phaser's own blob URL is revoked once loaded
    const src = textures.getBase64?.(name);
    return typeof src === 'string' && src.startsWith('data:image/') ? src : null;
}

/** The picture for <item> as a URL, or null when there is nothing the game has loaded to show. */
export function itemImageUrl(name, w = globalThis.window) {
    const want = String(name || '').trim();
    if (!NAME_RE.test(want)) return null;
    const held = heldItem(want, w);
    if (!held) return loadedObjectUrl(want, w);
    // The bag's own picture; a tray <img> that failed to load has no width
    const src = held.getAttribute?.('src') || held.src;
    if (typeof src !== 'string' || !src || (held.complete === true && held.naturalWidth === 0)) return null;
    return src;
}

/** A name for screen readers: the held item's, else "Casebook" for the casebook picture, else "Item". */
export function itemLabel(name, w = globalThis.window) {
    const label = heldItem(String(name || '').trim(), w)?.scenarioData?.name;
    if (typeof label === 'string' && label) return label;
    return name === 'casebook' ? 'Casebook' : 'Item';
}

/** Whole-number scale that brings the icon's longer side to at most TARGET_PX (never below 1x). */
export const TARGET_PX = 96;
export function flashScale(width, height) {
    const side = Math.max(Number(width) || 0, Number(height) || 0);
    return side > 0 ? Math.max(1, Math.floor(TARGET_PX / side)) : 1;
}

// The box round the picture (hud.css .item-flash): border and padding, both sides
const BOX_EXTRA_PX = 20;
const GAP_PX = 4;

/** The scale for a picture in the space above the caption: 0 when it won't fit at 1x. */
export function fitScale(width, height, room) {
    let s = flashScale(width, height);
    while (s > 0 && height * s + BOX_EXTRA_PX > room) s -= 1;
    return s;
}

/** Height between the flash's top and the caption; Infinity when there is no caption to measure. */
function roomAboveCaption(el, doc) {
    const caption = doc.querySelector('.person-chat-caption-area');
    const rect = caption?.getBoundingClientRect?.();
    if (!rect || !rect.height) return Infinity;
    return rect.top - el.getBoundingClientRect().top - GAP_PX;
}

function reducedMotion(w) {
    try { return w.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; }
}

export function startItemFlash(doc = document, w = window) {
    if (w.itemFlash) return w.itemFlash;
    let timers = [];
    let observer = null;
    const clearTimers = () => { timers.forEach((t) => w.clearTimeout(t)); timers = []; };

    function remove() {
        clearTimers();
        observer?.disconnect();
        observer = null;
        doc.getElementById(ITEM_FLASH_ID)?.remove();
    }

    /** Shows the icon; returns true when a flash was put up. */
    function show(name) {
        const src = itemImageUrl(name, w);
        const host = doc.querySelector('.person-chat-portrait-section');
        if (!src || !host) return false;
        remove();
        const reduced = reducedMotion(w);
        const el = doc.createElement('div');
        el.id = ITEM_FLASH_ID;
        el.className = 'item-flash' + (reduced ? ' item-flash--calm' : '');
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', itemLabel(name, w));
        const img = doc.createElement('img');
        img.className = 'item-flash-icon';
        img.alt = '';
        // A late failure takes down its own flash only
        img.addEventListener('error', () => { if (doc.getElementById(ITEM_FLASH_ID) === el) remove(); });
        const fit = () => {
            if (doc.getElementById(ITEM_FLASH_ID) !== el || !img.naturalWidth) return;
            const s = fitScale(img.naturalWidth, img.naturalHeight, roomAboveCaption(el, doc));
            if (!s) { remove(); return; }
            img.style.width = `${img.naturalWidth * s}px`;
            img.style.height = `${img.naturalHeight * s}px`;
        };
        img.addEventListener('load', fit);
        img.setAttribute('src', src);
        el.appendChild(img);
        host.appendChild(el);
        // The choices can arrive after the line and raise the caption: measured again when it grows
        const caption = doc.querySelector('.person-chat-caption-area');
        if (caption && w.ResizeObserver) {
            observer = new w.ResizeObserver(fit);
            observer.observe(caption);
        }
        // Next frame, so the entry transition runs
        timers.push(w.setTimeout(() => el.classList.add('item-flash--in'), 20));
        const hold = reduced ? HOLD_MS + 600 : HOLD_MS;
        timers.push(w.setTimeout(() => el.classList.remove('item-flash--in'), 20 + hold));
        timers.push(w.setTimeout(remove, 20 + hold + (reduced ? FADE_MS * 2 : FADE_MS)));
        return true;
    }

    // A flash never outlives its conversation
    w.eventDispatcher?.on?.('minigame_ended', remove);
    w.itemFlash = { show, remove };
    return w.itemFlash;
}
