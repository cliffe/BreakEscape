/**
 * The bag (INVENTORY_PLAN.md stages 1 and 2; the owner's layout B, 28 Dec; pictures shots/b_*, b-open_*).
 *
 * The strip keeps the kit (Notepad, phone, laptop, casebook, key ring, and a held weapon) in fixed
 * places, then the two items the player pins, then a Bag button. Every other held item is hidden
 * from the strip by a tray rule and listed in the bag, in fixed groups and a fixed order. The
 * strip's nodes are put in that order in the page too, so Tab, screen readers and the tray's own
 * layout code read the order the player sees.
 *
 * The bag holds no item logic. Every item keeps its real tray element and its place in
 * window.inventory.items. The bag's buttons run the item's own menu entries
 * (inventory-menu.js runInventoryMenuEntry) or, for an item with no menu, send the same click the
 * tray sends. Decorations other code draws on a tray slot (badges, a written card's mark, worn
 * and drawn labels) are read off the hidden slot and drawn on the bag's cell.
 *
 * Nothing in the bag marks which item fits the thing in front of the player: the order never
 * depends on where the player is, and "Put in" is offered on every droppable item near a receptacle.
 *
 * Stage 2: an item picked up into the bag says so in one message slot ("Into your bag: <name>",
 * or "Into your bag: 3 things"), held back while a conversation or call is open; it is NEW until
 * the player chooses it in the bag, and the Bag button counts NEW items. Keys 1 to 7 use the
 * strip's places when nothing else is using number keys.
 *
 * Installed once from hud.js as window.inventoryBag. It replaces the old "All items" panel and
 * the strip's "+N" cue (retirement of those two paths: see INVENTORY_HANDOVER.md).
 */
import {
    kitPlaces, kitKind, groupBagItems, bagItemWords, createBagStore, safeStorage, effectivePins, isTechniqueCard,
} from './inventory-bag-model.js';
import { DOOR_INTERACTION_RANGE } from '../utils/constants.js';
import { playerBusy } from '../systems/player-idle.js';
import { somethingOverGame } from '../utils/overlay-open.js';

export const BAG_BUTTON_ID = 'inventory-bag-button';
export const BAG_PANEL_ID = 'bag-panel';
export const BAG_SHADE_ID = 'bag-panel-shade';
export const BAG_TOAST_ID = 'bag-toast';
const CONTAINER_ID = 'inventory-container';
const GROUP_ID = 'player-hud-buttons';
const PINNED_CLASS = 'bag-pinned';
export const PLAYER_CLEAR_PX = 56;  // the open panel's nearest edge stays this far from the screen's centre (the player)
const WIDE_CLEAR_PX = 64;        // a wide panel stands further off: 40px clear of the drawn player, who is 44 wide
export const BAG_COLS = 5;
const SHORT_PX = 500;            // a landscape screen lower than this gets the right-hand column with tabs
const STACK_PX = 560;            // a wide-layout panel narrower than this puts the detail under the grid
const POLL_MS = 250;
const TOAST_GATHER_MS = 250;     // arrivals this close together share one message
const TOAST_SHOW_MS = 3500;
const NUMBER_KEYS = 7;
const USE_KEYS = new Set(['e', 'f', ' ']);          // use, punch, jump: never behind an open bag
const WALK_KEYS = new Set(['w', 'a', 's', 'd']);   // walk: closes a bag opened by mouse
const ORDER_FIRST = 10;          // CSS order on each strip node, matching its place in the page
const SLOT_BADGES = ':scope > .tray-badge, :scope > .phone-badge';

export const PINS_FULL_TEXT = 'Two things are pinned already. Unpin one first.';
export const TOAST_LEAD = 'Into your bag';
export const CARD_LEAD = 'Filed under Techniques';
export const HEARD_LEAD = 'Heard of';
/** Short tab words for a phone's one-row tabs (shot b-open_667x375); the full name is the tab's aria-label. */
const TAB_WORDS = { tools: 'Tools', keys: 'Cards', papers: 'Papers', finds: 'Finds' };
export const SCANNER_OPEN_TEXT = 'Close the scanner first.';

/** True while a conversation, call (both minigames) or confirm is open. A fight does not count (review 1 B1). */
export function bagBusy(win = globalThis.window) {
    const cur = win?.MinigameFramework?.currentMinigame;
    try {
        return playerBusy({ minigame: cur && !cur._ending ? cur : null, confirms: true, ignoreDelayed: true });
    } catch {
        return false;
    }
}

/** True when a menu entry can't be taken back or spends the item: never the first button in the bag (review 1 M4). */
export function riskyAction(entry) {
    const id = String(entry?.id || '');
    return id === 'drop' || id.startsWith('put:') || /^(Eat|Drink)$/.test(String(entry?.label || ''));
}

/** The entries with the risky ones after the rest, each side in its own order. */
export function safeFirst(entries) {
    const list = entries || [];
    return [...list.filter(e => !riskyAction(e)), ...list.filter(e => riskyAction(e))];
}

/** The pick-up message's words: [lead, rest]. */
export function toastWords(names) {
    return names.length === 1 ? [TOAST_LEAD, names[0]] : [TOAST_LEAD, `${names.length} things`];
}

/** A card's name as the pick-up message says it: "Technique: Urgency" is "Urgency". */
const cardName = (el) => nameOf(el).replace(/^Technique:\s*/i, '');

/** Size a sprite to the largest whole multiple of its own pixels that fits `box`, and never below 1x. */
/**
 * Where the open panel sits, from the window's size alone (FIX_LIVE1 item 1). The player stands at the
 * screen's centre, so the panel never comes within PLAYER_CLEAR_PX of it:
 *   wide:     landscape, h >= 500: left-hand, at most 780 wide, right edge >= 56px left of centre
 *   side:     landscape, h < 500 (a phone held sideways): right-hand column, left edge >= 56px right of centre; tabs
 *   portrait: the lower half, full width; tabs
 * stack puts the detail under the grid. style is applied inline (left, right, width).
 */
export function bagLayout(w, h) {
    if (!(w > 0) || !(h > 0)) return { mode: 'wide', tabs: false, stack: false, style: { left: '', right: '', width: '' } };
    if (h > w) return { mode: 'portrait', tabs: true, stack: true, style: { left: '8px', right: '8px', width: 'auto' } };
    let room = Math.floor(w / 2) - PLAYER_CLEAR_PX - 8;
    if (h < SHORT_PX) return { mode: 'side', tabs: true, stack: true, style: { left: 'auto', right: '8px', width: `${room}px` } };
    room = Math.floor(w / 2) - WIDE_CLEAR_PX - 8;
    const width = Math.min(780, room);
    return { mode: 'wide', tabs: false, stack: width < STACK_PX, style: { left: '8px', right: 'auto', width: `${width}px` } };
}

const HIDES_OBJECTIVES = 'bag-hides-objectives';
/* An upright phone this tall keeps the panel under the player: tags by the name, three buttons a line */
const TALL_PX = 700;

export function fitArt(img, box) {
    const set = () => {
        const w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) return;
        const s = Math.max(1, Math.floor(box / Math.max(w, h)));
        img.style.width = `${w * s}px`;
        img.style.height = `${h * s}px`;
    };
    if (img.complete && img.naturalWidth) set();
    else img.addEventListener('load', set);
}

function nameOf(el) {
    return el?.scenarioData?.name || el?.alt || 'Item';
}

/** What other code has drawn on an item's tray slot: { badge, mark, worn, drawn }. */
export function slotDecor(el) {
    const slot = el?.parentElement;
    if (!slot?.querySelector) return { badge: '', mark: '', worn: false, drawn: '' };
    const badge = (slot.querySelector(SLOT_BADGES)?.textContent || '').trim();
    const mark = (slot.querySelector(':scope > .tray-mark')?.textContent || '').trim();
    const worn = !!slot.querySelector(':scope > .tray-worn-label') || !!slot.classList?.contains('tray-worn');
    const drawn = (slot.querySelector(':scope > .tray-gun-label')?.textContent || '').trim();
    return { badge: badge && badge !== '0' ? badge : '', mark, worn, drawn };
}

export function createInventoryBag(doc = document, win = window) {
    const store = createBagStore({ gameId: win.breakEscapeConfig?.gameId ?? null, storage: safeStorage(win) });
    const keyOf = (el) => {
        const d = el?.scenarioData;
        if (!d) return '';
        const base = baseKey(d);
        if (d.id) return base;
        // Two alike with no id (two coffees): the second and later are numbered, so each pins and selects alone
        const n = items().filter(it => !it.scenarioData?.id && baseKey(it.scenarioData) === base).indexOf(el);
        return n > 0 ? `${base}#${n + 1}` : base;
    };
    const baseKey = (d) => {
        try { return win.createItemIdentifier?.(d) || d?.id || d?.name || ''; } catch { return d?.id || d?.name || ''; }
    };
    const items = () => (Array.isArray(win.inventory?.items) ? win.inventory.items.filter(Boolean) : []);
    const container = () => doc.getElementById(CONTAINER_ID);

    function pinKeys(list = items(), kit = kitPlaces(list)) {
        // A card never takes a place, even one saved as a pin before cards left the strip
        const held = new Set(list.filter(el => !isTechniqueCard(el.scenarioData)).map(keyOf));
        return effectivePins(store.pins(), list, keyOf, kit).filter(k => held.has(k));
    }
    const filedElsewhere = (el) => !!win.trayStateOf?.(el)?.holderId;
    function bagItems(list = items(), kit = kitPlaces(list)) {
        return list.filter(el => !kit.has(el) && !filedElsewhere(el) && !isTechniqueCard(el.scenarioData));
    }

    function trayRule(el, list) {
        const kit = kitPlaces(list);
        if (kit.has(el)) return null;
        if (pinKeys(list, kit).includes(keyOf(el))) return null;
        return { hidden: true };
    }

    /** The items in the strip, left to right: kit places (weapon last), then the pins. */
    function stripItems(list = items(), kit = kitPlaces(list), pins = pinKeys(list, kit)) {
        const kitItems = [...kit.entries()].sort((a, b) => a[1] - b[1]).map(([el]) => el);
        const pinned = [];
        for (const k of pins) {
            const el = list.find(it => !kit.has(it) && keyOf(it) === k);
            if (el && !pinned.includes(el)) pinned.push(el);
        }
        return [...kitItems, ...pinned];
    }

    // ---- the strip ----
    /** A phone layout, either way up: the strip is short of room and reads in its own order. */
    const phone = () => bagLayout(win.innerWidth, win.innerHeight).mode !== 'wide';

    /** The order the slots are drawn in. On a phone: the casebook (EH's most used item, pinned first:
     *  trayLeadItem), Notepad and phone (they stay put), the weapon, the pins, then the rest of the kit.
     *  A held laptop comes forward so it is never behind the arrow: second, after the casebook
     *  (then phone, Notepad), or with no casebook third, after the Notepad and phone. With a
     *  weapon too, a narrow phone can't show all four whole: then the Notepad gives way and comes fourth.
     *  The number keys keep stripItems()'s order. */
    function drawnOrder(shown, kit) {
        if (!phone()) return shown;
        const has = (want) => shown.some(el => kit.has(el) && kitKind(el.scenarioData) === want);
        const order = !has('laptop') ? ['casebook', 'notepad', 'phone', 'weapon']
            : has('casebook') ? ['casebook', 'laptop', 'phone', 'notepad', 'weapon']
                : has('weapon') ? ['phone', 'laptop', 'weapon', 'notepad'] : ['notepad', 'phone', 'laptop'];
        const pinRank = order.length;   // the pins come after these, the rest of the kit after the pins
        const rank = (el) => {
            if (!kit.has(el)) return pinRank;
            const i = order.indexOf(kitKind(el.scenarioData));
            return i === -1 ? pinRank + 1 : i;
        };
        return [...shown].sort((a, b) => rank(a) - rank(b));
    }

    let button = null;
    let returnTimer = null;
    function buildButton() {
        const b = doc.createElement('button');
        b.type = 'button';
        b.id = BAG_BUTTON_ID;
        b.className = 'bag-button';
        b.setAttribute('aria-haspopup', 'dialog');
        b.setAttribute('aria-expanded', 'false');
        b.setAttribute('aria-controls', BAG_PANEL_ID);
        const assetsPath = win.breakEscapeConfig?.assetsPath || '/break_escape/assets';
        const img = doc.createElement('img');
        img.src = `${assetsPath}/icons/backpack.png`;
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        img.addEventListener('error', () => { img.remove(); });
        const label = doc.createElement('span');
        label.className = 'bag-button-label';
        label.textContent = 'Bag';
        const count = doc.createElement('span');
        count.className = 'bag-new-count';
        count.setAttribute('aria-hidden', 'true');
        count.hidden = true;
        const dot = doc.createElement('span');
        dot.className = 'bag-unread-dot';
        dot.setAttribute('aria-hidden', 'true');
        dot.hidden = true;
        b.append(img, label, count, dot);
        b.addEventListener('mousedown', (e) => e.preventDefault());
        // Enter or Space on the button sends a click with no pointer (detail 0)
        b.addEventListener('click', (e) => { e.stopPropagation(); toggle({ keyboard: e.detail === 0, onButton: e.detail === 0 }); });
        // A held key that closed the bag does not press the button
        b.addEventListener('keydown', (e) => {
            if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
        });
        return b;
    }

    function setOrder(el, n) {
        const v = String(n);
        if (el.style.order !== v) el.style.order = v;
    }

    /** Put the strip's nodes in the page in the order shown (review 1 M5); a moved node keeps the focus. */
    function placeNodes(c, wanted) {
        const group = c.querySelector(`:scope > #${GROUP_ID}`);
        let anchor = group ? group.nextSibling : c.firstChild;
        for (const node of wanted) {
            if (node === anchor) { anchor = anchor.nextSibling; continue; }
            const active = doc.activeElement;
            const hadFocus = !!active && node.contains?.(active);
            c.insertBefore(node, anchor);
            if (hadFocus) active.focus?.({ preventScroll: true });
        }
    }

    function layoutStrip() {
        const c = container();
        if (!c) return;
        const list = items();
        const kit = kitPlaces(list);
        const pins = pinKeys(list, kit);
        const shown = stripItems(list, kit, pins);
        const pinnedEls = new Set(shown.filter(el => !kit.has(el)));
        const slots = drawnOrder(shown, kit).map(el => el.parentElement).filter(s => s && s.parentElement === c);
        for (const el of list) {
            const slot = el.parentElement;
            if (!slot || slot.parentElement !== c) continue;
            const on = pinnedEls.has(el);
            if (slot.classList.contains(PINNED_CLASS) !== on) slot.classList.toggle(PINNED_CLASS, on);
        }
        if (!button) button = buildButton();
        watchBadges();
        placeNodes(c, [...slots, button]);
        slots.forEach((s, i) => setOrder(s, ORDER_FIRST + i));
        // The strip's small group labels (shot b_1920x1080): KIT over the first kit place, PINNED over the
        // first pin, BAG <count> over the button. Drawn by CSS from data-bag-group; never empty places
        const kitCount = shown.filter(el => kit.has(el)).length;
        slots.forEach((s, i) => {
            // No KIT or PINNED on a phone: the strip is too tight to show them whole
            const label = phone() ? '' : i === 0 && kitCount ? 'KIT' : (i === kitCount ? 'PINNED' : '');
            if (label) s.dataset.bagGroup = label;
            else if (s.dataset.bagGroup) delete s.dataset.bagGroup;
        });
        for (const el of list) {
            const s = el.parentElement;
            if (s && !slots.includes(s) && s.dataset?.bagGroup) delete s.dataset.bagGroup;
        }
        setOrder(button, ORDER_FIRST + slots.length);
        c.querySelectorAll(':scope > .bag-pin-empty').forEach(e => e.remove());   // retired (review 1 M5)
        updateButton(list, kit);
        if (open) render();
    }

    function updateButton(list = items(), kit = kitPlaces(list)) {
        if (!button) return;
        const inBag = bagItems(list, kit);
        const n = inBag.length;
        const fresh = inBag.filter(el => store.isNew(keyOf(el))).length;
        const unread = inBag.some(el => el.parentElement?.classList?.contains('tray-hidden') && slotDecor(el).badge);
        const count = button.querySelector('.bag-new-count');
        const text = fresh ? `${fresh} NEW` : '';   // reads as new things, not as the total (that is in BAG <n>)
        if (count.textContent !== text) count.textContent = text;
        if (count.hidden !== !fresh) count.hidden = !fresh;
        const dot = button.querySelector('.bag-unread-dot');
        if (dot.hidden !== !unread) dot.hidden = !unread;
        const parts = [`Bag, ${n} ${n === 1 ? 'thing' : 'things'}`];
        if (fresh) parts.push(`${fresh} new`);
        if (unread) parts.push('something inside has a badge');
        const aria = parts.join(', ');
        if (button.getAttribute('aria-label') !== aria) button.setAttribute('aria-label', aria);
        const label = button.querySelector('.bag-button-label');
        if (label.dataset.total !== `${n}`) label.dataset.total = `${n}`;   // CSS shows it where BAG <n> is left out
        const group = `BAG ${n}`;   // the strip's label over the button (CSS ::after)
        if (button.dataset.bagGroup !== group) button.dataset.bagGroup = group;
    }

    // Badges are drawn on the hidden slots by other code, at any time (a phone's unread count, a
    // tray rule's): each change redraws the button's dot and the open bag's cells
    let badgeWatch = null;
    const isBadge = (n) => !!n?.matches?.('.tray-badge, .phone-badge');
    function watchBadges() {
        const c = container();
        const Observer = win.MutationObserver || globalThis.MutationObserver;
        if (badgeWatch || !c || !Observer) return;
        badgeWatch = new Observer((records) => {
            const touched = records.some(r => isBadge(r.target) || isBadge(r.target.parentElement)
                || [...r.addedNodes, ...r.removedNodes].some(isBadge));
            if (!touched || stopped) return;
            updateButton();
            if (open) render();
        });
        badgeWatch.observe(c, { childList: true, subtree: true, characterData: true });
    }

    // ---- the panel ----
    let panel = null, shade = null, title = null, tabs = null, groupsEl = null, detail = null;
    let open = false, fromButton = false, poll = null, movedSinceOpen = false;
    let more = null, actionPage = 0, pageKey = null, selectedKey = null, activeTab = null, shownKey = '', message = '', restoring = false;

    function build() {
        if (panel) return;
        shade = doc.createElement('div');
        shade.id = BAG_SHADE_ID;
        shade.hidden = true;
        const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
        shade.addEventListener('pointerdown', swallow);
        shade.addEventListener('mousedown', swallow);
        shade.addEventListener('click', (e) => { swallow(e); close(); passToStrip(e.clientX, e.clientY); });
        doc.body.appendChild(shade);

        panel = doc.createElement('div');
        panel.id = BAG_PANEL_ID;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-label', 'Bag');
        panel.hidden = true;
        const head = doc.createElement('div');
        head.className = 'bag-head';
        title = doc.createElement('span');
        title.className = 'bag-title';
        const x = doc.createElement('button');
        x.type = 'button';
        x.className = 'bag-x';
        x.setAttribute('aria-label', 'Close the bag');
        x.textContent = 'X';
        x.addEventListener('click', (e) => { e.stopPropagation(); close({ refocus: true }); });
        head.append(title, x);
        tabs = doc.createElement('div');
        tabs.className = 'bag-tabs';
        tabs.setAttribute('role', 'tablist');
        const body = doc.createElement('div');
        body.className = 'bag-body';
        groupsEl = doc.createElement('div');
        groupsEl.className = 'bag-groups';
        groupsEl.addEventListener('scroll', markMore);
        more = doc.createElement('span');
        more.className = 'bag-more';
        more.setAttribute('aria-hidden', 'true');
        detail = doc.createElement('div');
        detail.className = 'bag-detail';
        detail.setAttribute('aria-live', 'polite');
        body.append(groupsEl, detail);
        const keys = doc.createElement('div');
        keys.className = 'bag-keys';
        keys.setAttribute('aria-hidden', 'true');
        keys.innerHTML = '<kbd>B</kbd> bag <kbd>arrows</kbd> move <kbd>Enter</kbd> actions <kbd>P</kbd> pin <kbd>Esc</kbd> close';
        panel.append(head, tabs, body, keys);
        panel.addEventListener('pointerdown', (e) => e.stopPropagation());
        doc.body.appendChild(panel);
    }

    /** A tap outside that lands on something in the bottom strip also does what it was for: the
     *  shade has swallowed the real click, so it is sent once, to what lies under the point. */
    function passToStrip(x, y) {
        const at = doc.elementFromPoint?.(x, y);
        const c = container();
        if (!at || !c || at === c || !c.contains(at) || button.contains(at)) return;
        const target = at.closest('.inventory-slot')?.querySelector('.inventory-item') || at;
        const MouseEv = win.MouseEvent || globalThis.MouseEvent;
        target.dispatchEvent(new MouseEv('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
    }

    const layoutNow = () => bagLayout(win.innerWidth || 0, win.innerHeight || 0);
    const tallNow = () => layoutNow().mode === 'portrait' && win.innerHeight >= TALL_PX;
    const narrow = () => layoutNow().tabs;

    /** The grid's sign that there is more: down while rows lie below, up at the end. */
    function markMore() {
        if (!more) return;
        const over = groupsEl.scrollHeight - groupsEl.clientHeight;
        more.hidden = !(over > 1);
        more.textContent = over - groupsEl.scrollTop > 1 ? '\u25BC' : '\u25B2';
    }

    function render() {
        if (!panel) return;
        const list = items();
        const kit = kitPlaces(list);
        const pins = pinKeys(list, kit);
        const groups = groupBagItems(bagItems(list, kit), keyOf);
        const total = groups.reduce((s, g) => s + g.items.length, 0);
        const lay = layoutNow();
        const isNarrow = lay.tabs;
        if (!groups.some(g => g.id === activeTab)) activeTab = groups[0]?.id || null;
        const all = groups.flatMap(g => g.items);
        // A selected thing that has gone passes to the next one in the grid, or the one before it
        const have = new Set(all.map(keyOf));
        const before = [...(groupsEl?.querySelectorAll('.bag-cell') || [])].map(c => c.dataset.bagKey);
        const at = before.indexOf(selectedKey);
        const gone = !!selectedKey && !have.has(selectedKey);
        if (gone && at >= 0) selectedKey = [...before.slice(at + 1), ...before.slice(0, at).reverse()].find(k => have.has(k)) || selectedKey;
        // Selected for the player, not chosen by them: it stays NEW (review 1 m1)
        if (!all.some(el => keyOf(el) === selectedKey)) selectedKey = all[0] ? keyOf(all[0]) : null;
        const decor = (el) => { const d = slotDecor(el); return `${d.badge}/${d.mark}/${d.worn}/${d.drawn}`; };
        const sig = [lay.mode, lay.stack, lay.style.width, activeTab, selectedKey, message, pins.join(','),
            ...groups.map(g => g.id + ':' + g.items.map(el =>
                `${keyOf(el)}|${el.src}|${el.alt}|${store.isNew(keyOf(el))}|${decor(el)}`).join(','))].join(';');
        if (sig === shownKey) { markMore(); return; }
        shownKey = sig;
        const focused = doc.activeElement;
        const focusedKey = focused?.dataset?.bagKey || null;
        const focusedTab = focused?.dataset?.bagTab || null;
        const focusedAction = detail.contains(focused) ? focused.dataset?.action || null : null;
        panel.classList.toggle('bag-narrow', isNarrow);
        panel.classList.toggle('bag-stack', lay.stack);
        panel.classList.toggle('bag-tall', tallNow());
        for (const m of ['wide', 'side', 'portrait']) panel.classList.toggle(`bag-mode-${m}`, lay.mode === m);
        Object.assign(panel.style, lay.style);
        // The wide panel leaves a strip of the objectives showing above it (live 3 item 10)
        doc.body.classList.toggle(HIDES_OBJECTIVES, open && lay.mode === 'wide');
        title.textContent = total ? `Bag (${total})` : 'Bag';

        tabs.replaceChildren();
        tabs.hidden = !isNarrow || groups.length < 2;
        for (const g of groups) {
            const t = doc.createElement('button');
            t.type = 'button';
            t.className = 'bag-tab';
            t.id = `bag-tab-${g.id}`;
            t.dataset.bagTab = g.id;
            t.setAttribute('role', 'tab');
            t.setAttribute('aria-selected', String(g.id === activeTab));
            t.setAttribute('aria-controls', `bag-group-${g.id}`);
            t.textContent = `${TAB_WORDS[g.id] || g.label} ${g.items.length}`;
            t.setAttribute('aria-label', `${g.label}, ${g.items.length}`);
            t.addEventListener('click', (e) => {
                e.stopPropagation();
                activeTab = g.id;
                selectedKey = keyOf(g.items[0]);   // shown, not chosen: stays NEW
                message = '';
                render();
            });
            tabs.appendChild(t);
        }

        // A redraw keeps the grid where the player scrolled it; another tab starts at the top
        const scrolled = groupsEl.dataset.tab === String(activeTab) ? groupsEl.scrollTop : 0;
        groupsEl.dataset.tab = String(activeTab);
        groupsEl.replaceChildren();
        if (!total) {
            const p = doc.createElement('p');
            p.className = 'bag-empty';
            p.textContent = 'Nothing in your bag yet.';
            groupsEl.appendChild(p);
        }
        for (const g of groups) {
            const sec = doc.createElement('section');
            sec.className = 'bag-group';
            sec.id = `bag-group-${g.id}`;
            sec.dataset.group = g.id;
            if (isNarrow) {
                sec.setAttribute('role', 'tabpanel');
                sec.setAttribute('aria-labelledby', `bag-tab-${g.id}`);
            }
            sec.hidden = isNarrow && g.id !== activeTab;
            const h = doc.createElement('h3');
            h.className = 'bag-group-title';
            h.textContent = `${g.label} (${g.items.length})`;
            const grid = doc.createElement('div');
            grid.className = 'bag-grid';
            for (const el of g.items) grid.appendChild(cell(el, pins.includes(keyOf(el))));
            sec.append(h, grid);
            groupsEl.appendChild(sec);
        }
        more.hidden = true;
        groupsEl.appendChild(more);
        drawDetail(all.find(el => keyOf(el) === selectedKey) || null, pins);
        groupsEl.scrollTop = scrolled;
        fitWords();
        markMore();
        // Focus follows the selection, so the grid never shows two yellow frames (FIX_LIVE1 item 6)
        restoring = true;
        if (focusedKey) ([...panel.querySelectorAll('.bag-cell')].find(c => c.dataset.bagKey === (selectedKey || focusedKey)) || panel.querySelector('.bag-x'))?.focus?.();
        else if (focusedTab) [...panel.querySelectorAll('.bag-tab')].find(t => t.dataset.bagTab === focusedTab)?.focus?.();
        else if (focusedAction) {
            // The same button; when its thing or the button has gone, the thing now selected
            const same = gone ? null : detail.querySelector(`.bag-action[data-action="${focusedAction}"]:not([disabled])`);
            (same || cells().find(c => c.dataset.bagKey === selectedKey) || panel.querySelector('.bag-x'))?.focus?.();
        }
        restoring = false;
    }

    function decorWords(el, pinned) {
        const d = slotDecor(el);
        const out = [];
        if (store.isNew(keyOf(el))) out.push('new');
        if (pinned) out.push('pinned');
        if (d.worn) out.push('worn');
        if (d.drawn) out.push('drawn');
        if (d.badge) out.push(`badge ${d.badge}`);
        if (d.mark) out.push(`marked ${d.mark}`);
        return out;
    }

    /** The thing's name in the bag: its WORN tag says worn, so wearables.js's "(worn)" is left off. */
    const bagName = (el) => (el.alt || nameOf(el)).replace(/\s*\(worn\)$/, '');

    function tag(cls, text) {
        const s = doc.createElement('span');
        s.className = cls;
        s.textContent = text;
        s.setAttribute('aria-hidden', 'true');
        return s;
    }

    function cell(el, pinned) {
        const k = keyOf(el);
        const d = slotDecor(el);
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'bag-cell';
        b.dataset.bagKey = k;
        if (k === selectedKey) b.classList.add('bag-cell-selected');
        if (d.worn) b.classList.add('bag-cell-worn');
        if (d.drawn) b.classList.add('bag-cell-drawn');
        b.setAttribute('aria-pressed', String(k === selectedKey));
        b.setAttribute('aria-label', [bagName(el), ...decorWords(el, pinned)].join(', '));
        b.title = bagName(el);   // two things can share a picture (two phones): the name on hover
        const img = doc.createElement('img');
        img.src = el.src || '';
        img.alt = '';
        img.draggable = false;
        const type = el.getAttribute?.('data-type');
        if (type) img.setAttribute('data-type', type);
        fitArt(img, 52);
        const art = doc.createElement('span');
        art.className = 'bag-art';
        art.appendChild(img);
        b.appendChild(art);
        if (store.isNew(k)) b.appendChild(tag('bag-cell-new', 'NEW'));
        if (pinned) b.appendChild(tag('bag-cell-pin', 'Pin'));
        if (d.badge) b.appendChild(tag('bag-cell-badge', d.badge));
        if (d.mark) b.appendChild(tag('bag-cell-mark', d.mark));
        if (d.worn) b.appendChild(tag('bag-cell-state', 'WORN'));
        else if (d.drawn) b.appendChild(tag('bag-cell-state', 'DRAWN'));
        b.addEventListener('click', (e) => { e.stopPropagation(); choose(k); });
        // Tab onto a thing shows its name (the detail pane); not when a redraw only puts the focus back
        b.addEventListener('focus', () => { if (!restoring && selectedKey !== k) choose(k); });
        return b;
    }

    /** The player chose an item (tap, click or arrow key): looked at, no longer NEW. */
    function choose(k) {
        if (selectedKey !== k) message = '';
        selectedKey = k;
        if (k) {
            const wasNew = store.isNew(k);
            store.markSeen(k);
            if (wasNew) updateButton();
        }
        render();
    }

    function actionsFor(el) {
        let entries = null;
        try { entries = win.inventoryMenuFor?.(el, {}) || null; } catch { entries = null; }
        if (entries && entries.length) return safeFirst(entries).map(e => ({ ...e, run: () => win.runInventoryMenuEntry?.(el, e.id) }));
        const paper = /^notes\d*$|text_file|document/.test(String(el.scenarioData?.type || ''));
        let label = paper ? 'Read' : 'Use';
        try { if (win.trayClickIsConnect?.(el)) label = 'Connect'; } catch { /* keep the plain label */ }
        return [{ id: 'click', label, run: () => useItem(el) }];
    }

    /** The bag's own Use: a card held up to the card door in reach that it opens is a click on that door. */
    function useItem(el) {
        const door = cardDoorInReach(el);
        if (door) win.handleDoorInteraction(door);
        else clickItem(el);
    }

    function cardDoorInReach(el) {
        const data = el.scenarioData;
        if (data?.type !== 'keycard' || !win.player || !win.handleDoorInteraction) return null;
        const card = data.card_id || win.lockRef?.(data);
        if (!card || win.isCardRevoked?.(card)) return null;
        return (win.rooms?.[win.currentPlayerRoom]?.doorSprites || []).find(d => {
            const p = d.doorProperties;
            return p?.locked && p.lockType === 'rfid' && !p.open && [].concat(p.requires).includes(card)
                && Math.hypot(d.x - win.player.x, d.y - win.player.y) <= DOOR_INTERACTION_RANGE;
        }) || null;
    }

    function clickItem(el) {
        const MouseEv = win.MouseEvent || globalThis.MouseEvent;
        el.dispatchEvent(new MouseEv('click', { bubbles: true, cancelable: true }));
    }

    function drawDetail(el, pins) {
        detail.replaceChildren();
        if (!el) return;
        const k = keyOf(el);
        const isPinned = pins.includes(k);
        const pic = doc.createElement('img');
        pic.className = 'bag-detail-img';
        pic.src = el.src || '';
        pic.alt = '';
        fitArt(pic, narrow() ? 64 : 96);
        const frame = doc.createElement('span');
        frame.className = 'bag-detail-frame';
        frame.appendChild(pic);
        const name = doc.createElement('h3');
        name.className = 'bag-detail-name';
        name.textContent = bagName(el);
        const d = slotDecor(el);
        const tags = doc.createElement('p');
        tags.className = 'bag-detail-tags';
        if (store.isNew(k)) tags.appendChild(tag('bag-cell-new', 'NEW'));
        if (d.badge) tags.appendChild(tag('bag-cell-badge', d.badge));
        if (d.mark) tags.appendChild(tag('bag-cell-mark', d.mark));
        if (d.worn) tags.appendChild(tag('bag-cell-state', 'WORN'));
        else if (d.drawn) tags.appendChild(tag('bag-cell-state', d.drawn));
        const words = doc.createElement('p');
        words.className = 'bag-detail-words';
        words.textContent = bagItemWords(el.scenarioData);
        const row = doc.createElement('div');
        row.className = 'bag-actions';
        for (const a of actionsFor(el)) {
            const b = doc.createElement('button');
            b.type = 'button';
            b.className = 'bag-action';
            b.textContent = a.label;
            b.dataset.action = a.id;
            if (a.disabled) {
                b.disabled = true;
                if (a.reason) b.title = a.reason;
            }
            b.addEventListener('click', (e) => { e.stopPropagation(); runAction(a); });
            row.appendChild(b);
        }
        const pin = doc.createElement('button');
        pin.type = 'button';
        pin.className = 'bag-action bag-pin-toggle';
        pin.dataset.action = 'pin';
        pin.textContent = isPinned ? 'Unpin' : (narrow() ? 'Pin' : 'Pin to bar');
        pin.setAttribute('aria-pressed', String(isPinned));
        pin.addEventListener('click', (e) => { e.stopPropagation(); togglePin(k); });
        row.appendChild(pin);
        if (narrow()) pageActions(row, k);
        // Name and buttons always show; what is between them scrolls if it must
        const text = doc.createElement('div');
        text.className = 'bag-detail-text';
        // On a phone with little height to spare, the tags go beside the name: a line saved for the words
        let head = name;
        if (tags.childNodes.length && (layoutNow().mode === 'side' || tallNow())) {
            head = doc.createElement('div');
            head.className = 'bag-detail-head';
            head.append(name, tags);
        } else if (tags.childNodes.length) text.append(tags);
        text.append(words);
        detail.append(frame, head, text, row);
        if (message) {
            const m = doc.createElement('p');
            m.className = 'bag-message';
            m.textContent = message;
            text.prepend(m);
        }
    }

    /** A worn thing's words show whole or not at all: never a line cut through (live 3 item 8). */
    function fitWords() {
        const words = detail.querySelector('.bag-detail-words');
        if (!words) return;
        words.hidden = false;
        if (!detail.querySelector('.bag-cell-state') || layoutNow().mode !== 'side') return;
        words.hidden = words.getBoundingClientRect().bottom > words.parentElement.getBoundingClientRect().bottom + 0.5;
    }

    /** A phone has room for two rows of two, a tall upright one for two rows of three. Past that the
     *  first page stays with "More", which swaps it for the rest ("More" beside them). */
    function pageActions(row, k) {
        if (pageKey !== k) { pageKey = k; actionPage = 0; }
        const all = [...row.children];
        const [fits, first, next] = tallNow() ? [6, 5, 5] : [4, 2, 3];
        if (all.length <= fits) return;
        const pages = [all.slice(0, first)];
        for (let i = first; i < all.length; i += next) pages.push(all.slice(i, i + next));
        actionPage %= pages.length;
        for (const el of all) el.hidden = !pages[actionPage].includes(el);
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'bag-action bag-more-actions';
        b.textContent = 'More';
        b.dataset.action = 'more';
        b.addEventListener('click', (e) => {
            e.stopPropagation();
            actionPage = (actionPage + 1) % pages.length;
            drawDetail(items().find(el => keyOf(el) === k) || null, pinKeys());
            fitWords();
            markMore();
            detail.querySelector('[data-action="more"]')?.focus?.();
        });
        row.appendChild(b);
    }

    function runAction(a) {
        if (bagBusy(win)) { close(); return; }
        close();
        try { a.run(); } catch (err) { console.error('[bag] action failed:', err); }
        returnFocus();
    }

    function togglePin(k) {
        const list = items();
        const current = pinKeys(list);
        const out = store.setPinned(k, !current.includes(k), current);
        message = out.ok ? '' : PINS_FULL_TEXT;
        shownKey = '';
        win.refreshInventoryTray?.();
        layoutStrip();
        render();
    }

    // ---- keys ----
    function cells() {
        return [...(panel?.querySelectorAll('.bag-cell') || [])].filter(c => !c.closest('[hidden]'));
    }

    /** Arrows: left and right step through the list; up and down keep the column, crossing groups (review 1 m5). */
    function moveFocus(dx, dy) {
        const list = cells();
        if (!list.length) return;
        const cur = list.includes(doc.activeElement) ? doc.activeElement
            : (list.find(c => c.dataset.bagKey === selectedKey) || null);
        let next = null;
        if (!cur) next = list[0];
        else if (dx) next = list[Math.max(0, Math.min(list.length - 1, list.indexOf(cur) + dx))];
        else {
            const grids = [...new Set(list.map(c => c.parentElement))];
            const gi = grids.indexOf(cur.parentElement);
            const inGrid = (g) => list.filter(c => c.parentElement === g);
            const row = inGrid(grids[gi]);
            const cols = BAG_COLS;   // the grid is always five across (inventory-bag.css)
            const at = row.indexOf(cur);
            const target = at + dy * cols;
            if (target >= 0 && target < row.length) next = row[target];
            else if (dy > 0 && Math.floor(at / cols) < Math.floor((row.length - 1) / cols)) next = row[row.length - 1];
            else {
                const g = grids[gi + dy];
                if (!g) next = cur;
                else {
                    const other = inGrid(g);
                    const start = dy < 0 ? Math.floor((other.length - 1) / cols) * cols : 0;
                    next = other[Math.min(other.length - 1, start + (at % cols))];
                }
            }
        }
        if (!next) return;
        choose(next.dataset.bagKey);
        cells().find(c => c.dataset.bagKey === next.dataset.bagKey)?.focus?.();
    }

    function onKey(e) {
        if (!open) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;   // the browser's keys (review 1)
        if (covered()) return;   // the keys are the overlay's
        if (e.key !== 'Escape' && typing(e.target)) return;   // a field's letters and arrows are its own
        const k = e.key;
        const onCell = !!doc.activeElement?.classList?.contains('bag-cell');
        let handled = true;
        // The game's use, punch and jump keys stay out of the game while the bag is open, and its walk keys too
        // while the focus is in the panel. Not in a fight, where the player still has to move and hit
        const low = k.toLowerCase();
        if ((USE_KEYS.has(low) || (WALK_KEYS.has(low) && panel.contains(doc.activeElement))) && !inFight()) {
            e.stopPropagation();
            if (k !== ' ') e.preventDefault();   // Space still presses the focused button
            return;
        }
        // A held Enter runs nothing: preventDefault also stops the focused button's own click
        if (k === 'Enter' && e.repeat && panel.contains(doc.activeElement)) handled = true;
        else if (k === 'Escape' || k === 'b' || k === 'B') close({ refocus: true });
        else if (k === 'ArrowLeft') moveFocus(-1, 0);
        else if (k === 'ArrowRight') moveFocus(1, 0);
        else if (k === 'ArrowUp') moveFocus(0, -1);
        else if (k === 'ArrowDown') moveFocus(0, 1);
        else if ((k === 'p' || k === 'P') && selectedKey) togglePin(selectedKey);
        else if (k === 'Enter' && onCell) {
            // Enter moves to the item's actions; it never runs one by itself (review 1 M4)
            choose(doc.activeElement.dataset.bagKey);
            detail.querySelector('.bag-action:not([disabled])')?.focus?.();
        } else handled = false;
        if (handled) { e.preventDefault(); e.stopPropagation(); }
    }

    function inFight() {
        try { return win.playerInFight?.() === true; } catch { return false; }
    }

    function typing(t) {
        return !!(t && typeof t.closest === 'function' && t.closest('input, textarea, select, [contenteditable="true"]'));
    }

    /** Something is over the game (or over the open bag). */
    const covered = () => somethingOverGame(win, doc, { ignore: panel });

    /** Something else owns the number keys: the open bag, a conversation or minigame, a dialog, an item menu, a field. */
    function numberKeysTaken(e) {
        if (open || typing(e.target) || e.defaultPrevented) return true;
        if (win.MinigameFramework?.currentMinigame) return true;
        return covered() || bagBusy(win);
    }

    function onGlobalKey(e) {
        if (open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        if (/^[1-9]$/.test(e.key)) {
            const n = Number(e.key);
            if (n > NUMBER_KEYS || numberKeysTaken(e)) return;
            const el = stripItems()[n - 1];
            if (!el) return;
            e.preventDefault();
            e.stopPropagation();
            clickItem(el);
            return;
        }
        if (e.key !== 'b' && e.key !== 'B') return;
        if (typing(e.target)) return;
        if (!win.MinigameFramework?.currentMinigame && covered()) return;   // a minigame: openPanel says why
        if (openPanel({ keyboard: true })) { e.preventDefault(); e.stopPropagation(); }
    }

    const playerMoving = () => win.player?.isMoving === true;

    /** A side panel the player can walk about with (the scanners) looks like it should not block the bag: say what does. */
    function sayWhyNot() {
        const cur = win.MinigameFramework?.currentMinigame;
        if (!cur || cur._ending || !/Scanner|Biometrics/.test(cur.constructor?.name || '')) return;
        win.gameAlert?.(SCANNER_OPEN_TEXT, 'warning', '', 3000);   // a warning is not held while a panel is open
    }

    function openPanel({ keyboard = false, onButton = false } = {}) {
        if (open) return true;
        if (bagBusy(win)) { sayWhyNot(); return false; }
        win.closeInteractionMenu?.();   // an item's menu never sits on top of the bag
        build();
        // Only a player who opened it with Enter or Space on the Bag button gets the focus back there
        // (on it, Space presses it). Everyone else gets the keys back to the game
        fromButton = onButton;
        clearInterval(returnTimer);
        open = true;
        message = '';
        shownKey = '';
        pageKey = null;
        movedSinceOpen = playerMoving();
        render();
        shade.hidden = false;
        panel.hidden = false;
        fitWords();
        markMore();
        button?.setAttribute('aria-expanded', 'true');
        win.addEventListener?.('keydown', onKey, true);
        win.addEventListener?.('resize', render);
        poll = setInterval(tick, POLL_MS);
        poll?.unref?.();
        if (keyboard) (panel.querySelector('.bag-cell-selected') || panel.querySelector('.bag-cell') || panel.querySelector('.bag-x'))?.focus?.();
        win.hudLanesRelayout?.();
        return true;
    }

    /** While open: a conversation, call or confirm closes it, and so does a walk starting. A fight does not. */
    function tick() {
        if (bagBusy(win)) { close(); return; }
        const moving = playerMoving();
        if (moving && !movedSinceOpen) { close(); return; }
        movedSinceOpen = moving;
        render();
    }

    function close({ refocus = false } = {}) {
        if (!open) return;
        open = false;
        panel.hidden = true;
        shade.hidden = true;
        doc.body.classList.remove(HIDES_OBJECTIVES);
        button?.setAttribute('aria-expanded', 'false');
        win.removeEventListener?.('keydown', onKey, true);
        win.removeEventListener?.('resize', render);
        clearInterval(poll);
        poll = null;
        const at = doc.activeElement;
        if (at && (at === button || panel.contains(at))) at.blur?.();
        if (refocus) returnFocus();
        win.hudLanesRelayout?.();
    }

    /** Give the Bag button the focus back to a player who opened the bag from it. While something the
     *  close or the action opened is up it waits; anything that takes the focus itself keeps it. */
    function returnFocus() {
        clearInterval(returnTimer);
        if (!fromButton) return;
        const give = () => {
            if (open || stopped) return true;
            if (win.MinigameFramework?.currentMinigame || covered() || bagBusy(win)) return false;
            const at = doc.activeElement;
            if (button && (!at || at === doc.body || at === button)) {
                button.focus?.({ preventScroll: true });
            }
            return true;
        };
        if (give()) return;
        returnTimer = setInterval(() => { if (give()) clearInterval(returnTimer); }, POLL_MS);
        returnTimer?.unref?.();
    }

    function toggle(opts) {
        return open ? (close({ refocus: opts?.keyboard === true && doc.activeElement === button }), false) : openPanel(opts);
    }

    // ---- stage 2: the pick-up message (one slot, never over a chat) ----
    let toast = null, toastTimer = null, gatherTimer = null, waitTimer = null;
    let pending = [], showing = [];
    let heardPending = [], heardUp = [], heardTimer = null;   // techniques just named: { key, name }

    function buildToast() {
        if (toast) return toast;
        toast = doc.createElement('div');
        toast.id = BAG_TOAST_ID;
        toast.setAttribute('role', 'status');
        toast.hidden = true;
        const pic = doc.createElement('img');
        pic.className = 'bag-toast-img';
        pic.alt = '';
        const text = doc.createElement('span');
        text.className = 'bag-toast-text';
        const lead = doc.createElement('span');
        lead.className = 'bag-toast-lead';
        const rest = doc.createElement('span');
        rest.className = 'bag-toast-rest';
        const note = doc.createElement('span');
        note.className = 'bag-toast-note';
        note.style.display = 'block';
        text.append(lead, rest, note);
        const frame = doc.createElement('span');
        frame.className = 'bag-toast-frame';
        frame.appendChild(pic);
        toast.append(frame, text);
        toast.addEventListener('click', (e) => {
            e.stopPropagation();
            if (heardUp.length) { hideToast(); win.techniquesButton?.open(); return; }
            const cardsOnly = showing.length && showing.every(a => isTechniqueCard(a.el.scenarioData));
            hideToast();
            if (cardsOnly) win.techniquesButton?.open();
            else openPanel();
        });
        doc.body.appendChild(toast);
        return toast;
    }

    function hideToast() {
        clearTimeout(toastTimer);
        toastTimer = null;
        showing = [];
        heardUp = [];
        if (toast) toast.hidden = true;
        win.hudLanesRelayout?.();
    }

    const chatOpen = () => !!win.MinigameFramework?.currentMinigame;
    const overContainer = () => win.MinigameFramework?.currentMinigame?.constructor?.name === 'ContainerMinigame';

    function flushToast() {
        gatherTimer = null;
        if (!pending.length) return;
        const over = overContainer();
        if (chatOpen() && !over) {
            if (toast && !toast.hidden) hideToast();
            clearTimeout(waitTimer);
            waitTimer = setTimeout(flushToast, 500);
            waitTimer?.unref?.();
            return;
        }
        const held = new Set(items());
        const arrivedNow = pending.filter(a => held.has(a.el));
        pending = [];
        if (!arrivedNow.length) return;
        buildToast();
        if (heardUp.length) {   // the arrival takes the slot: the heard-of message comes back after it
            heardPending = [...heardUp, ...heardPending];
            heardUp = [];
            waitHeard();
        }
        showing = toast.hidden ? arrivedNow : [...showing, ...arrivedNow];
        const cards = showing.filter(a => isTechniqueCard(a.el.scenarioData));
        const things = showing.filter(a => !cards.includes(a));
        const filed = cards.map(a => cardName(a.el)).join(', ');
        const [lead, rest] = things.length ? toastWords(things.map(a => nameOf(a.el))) : [CARD_LEAD, filed];
        toast.querySelector('.bag-toast-lead').textContent = `${lead}:`;
        toast.querySelector('.bag-toast-rest').textContent = rest;
        const advice = [...new Set(showing.map(a => a.note).filter(Boolean)),
            ...(cards.length && things.length ? [`${CARD_LEAD}: ${filed}`] : [])].join(' ');
        const note = toast.querySelector('.bag-toast-note');
        note.textContent = advice;
        note.hidden = !advice;
        note.style.display = advice ? 'block' : 'none';
        const pic = toast.querySelector('.bag-toast-img');
        pic.removeAttribute('style');
        pic.src = (things.length ? things : cards).at(-1).el.src || '';
        pic.hidden = !pic.src;
        fitArt(pic, 32);
        toast.setAttribute('aria-label', [`${lead}: ${rest}`, advice].filter(Boolean).join('. '));
        // Over the open container: on top of it, and no tap target (the bag cannot open there)
        toast.classList.toggle('bag-toast-over', over);
        toast.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(hideToast, TOAST_SHOW_MS);
        toastTimer?.unref?.();
        if (button && things.length) {
            button.classList.add('pulse');
            const t = setTimeout(() => button?.classList.remove('pulse'), 600);
            t?.unref?.();
        }
        win.hudLanesRelayout?.();
    }

    /** inventory.js addToInventory: an item picked up in play went into the bag. It is NEW, and the message says so. */
    function arrived(el, note = '') {
        if (!el?.scenarioData) return;
        const k = keyOf(el);
        if (k && !isTechniqueCard(el.scenarioData)) store.markNew(k);
        updateButton();
        if (open) { shownKey = ''; render(); }
        pending.push({ el, note });
        clearTimeout(gatherTimer);
        // Taken from a container: said now, before its reader can take the window's place
        if (overContainer()) { flushToast(); return; }
        gatherTimer = setTimeout(flushToast, TOAST_GATHER_MS);
        gatherTimer?.unref?.();
    }

    function waitHeard() {
        clearTimeout(heardTimer);
        heardTimer = setTimeout(flushHeard, 500);
        heardTimer?.unref?.();
    }

    /** "Heard of: <name>", in the same slot, once any note or chat is closed and the slot is free. */
    function flushHeard() {
        if (stopped || !heardPending.length) return;
        if (chatOpen() || bagBusy(win) || pending.length || (toast && !toast.hidden)) { waitHeard(); return; }
        // A card picked up meanwhile says more than having heard of it
        const held = new Set(items().filter(el => isTechniqueCard(el.scenarioData))
            .map(el => el.scenarioData.technique_card || el.scenarioData.id));
        const list = heardPending.filter(t => !held.has(t.key));
        heardPending = [];
        if (!list.length) return;
        buildToast();
        heardUp = list;
        const rest = list.map(t => t.name).join(', ');
        toast.querySelector('.bag-toast-lead').textContent = `${HEARD_LEAD}:`;
        toast.querySelector('.bag-toast-rest').textContent = rest;
        const note = toast.querySelector('.bag-toast-note');
        note.textContent = '';
        note.hidden = true;
        note.style.display = 'none';
        const pic = toast.querySelector('.bag-toast-img');
        pic.removeAttribute('style');
        pic.src = `${win.breakEscapeConfig?.assetsPath || '/break_escape/assets'}/objects/technique_card.png`;
        pic.hidden = false;
        fitArt(pic, 32);
        toast.setAttribute('aria-label', `${HEARD_LEAD}: ${rest}`);
        toast.classList.remove('bag-toast-over');
        toast.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(hideToast, TOAST_SHOW_MS);
        toastTimer?.unref?.();
        win.hudLanesRelayout?.();
    }

    /** systems/heard-techniques.js: these were named for the first time. */
    function heard(list) {
        heardPending.push(...(list || []));
        clearTimeout(heardTimer);
        heardTimer = setTimeout(flushHeard, TOAST_GATHER_MS);
        heardTimer?.unref?.();
    }

    // ---- start ----
    let unregister = null, listening = false, stopped = false;
    function attach() {
        if (!listening && typeof win.eventDispatcher?.on === 'function') {
            win.eventDispatcher.on('inventory_changed', () => { if (!stopped) layoutStrip(); });
            listening = true;
        }
        if (unregister || typeof win.registerTrayRule !== 'function') return !!unregister && listening;
        unregister = win.registerTrayRule(trayRule);
        return listening;
    }
    doc.addEventListener('keydown', onGlobalKey);
    const onResize = () => {
        if (stopped) return;
        layoutStrip();
        win.updateTrayOverflow?.();
    };
    win.addEventListener?.('resize', onResize);

    return {
        attach,
        open: openPanel,
        close,
        toggle,
        isOpen: () => open,
        layout: layoutStrip,
        refresh: render,
        arrived,
        heard,
        trayItemSticky: (data) => !phone() && kitKind(data) === 'laptop',
        // On a phone the casebook takes the first pinned place, ahead of the Notepad (systems/inventory.js)
        trayLeadItem: (data) => phone() && kitKind(data) === 'casebook',
        // and a held laptop the second, in the Notepad's or phone's place
        trayLeadSecond: (data) => phone() && kitKind(data) === 'laptop',
        // The strip scrolls freely up to the Bag button (systems/inventory.js): no snapping, no gutter
        trayFreeScroll: () => phone(),
        isPinned: (el) => pinKeys().includes(keyOf(el)),
        isNew: (el) => store.isNew(keyOf(el)),
        pinKeys: () => pinKeys(),
        bagItems: () => bagItems(),
        stripItems: () => stripItems(),
        store,
        stop() {
            close();
            hideToast();
            clearTimeout(gatherTimer);
            clearTimeout(waitTimer);
            clearTimeout(heardTimer);
            heardPending = [];
            clearInterval(returnTimer);
            pending = [];
            stopped = true;
            badgeWatch?.disconnect();
            unregister?.();
            unregister = null;
            doc.removeEventListener('keydown', onGlobalKey);
            win.removeEventListener?.('resize', onResize);
        },
    };
}

const ATTACH_TRIES = 300;   // about a minute at 200 ms (review 1 m10)

export function startInventoryBag(doc = document, win = window) {
    if (!doc || !win || win.inventoryBag) return win?.inventoryBag;
    const bag = createInventoryBag(doc, win);
    win.inventoryBag = bag;
    let tries = 0;
    const tryAttach = () => {
        if (bag.attach()) { bag.layout(); return; }
        if (++tries >= ATTACH_TRIES) { console.warn('[bag] the tray never appeared; the bag is not attached'); return; }
        const t = setTimeout(tryAttach, 200);
        t?.unref?.();
    };
    tryAttach();
    return bag;
}
