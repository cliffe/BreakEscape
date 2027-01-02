/**
 * The bag's rules, with no DOM (INVENTORY_PLAN.md stage 1, owner's layout B, 28 Dec).
 *
 * The strip shows the kit (Notepad, phone, laptop, casebook, key ring) in fixed places, then up to
 * two items the player pins, then the Bag button. Everything else is in the bag, in four groups,
 * each in a fixed order (never pick-up order, and never sorted by what is near the player, so no
 * item is marked as the one that fits).
 *
 * Pins and "looked at" are kept per game in the browser (localStorage), with an in-memory store
 * when the browser's store is missing or refuses.
 */

export const MAX_PINS = 2;

/**
 * Kit places, left to right. A held weapon (the revolver, player-gun.js) has its own place after the
 * key ring, so drawing and holstering it stays one press, in a fight too (review 1 B1).
 */
export const KIT_ORDER = ['notepad', 'phone', 'laptop', 'casebook', 'key_ring', 'weapon'];

/** Item types that take the weapon place (player-gun.js GUN_ITEM_TYPE). */
export const WEAPON_TYPES = ['revolver'];

/** The bag's groups, in the order they are shown. Technique cards are in none: they are on the Techniques page (techniques-button.js). */
export const BAG_GROUPS = [
    { id: 'tools', label: 'Tools' },
    { id: 'keys', label: 'Keys and cards' },
    { id: 'papers', label: 'Papers' },
    { id: 'finds', label: 'Relics and finds' },
];

// Types per group, in their fixed order inside it. A type not listed goes after the listed ones.
const GROUP_TYPES = {
    tools: ['lockpick', 'lockpickset', 'fingerprint_kit', 'rfid_cloner', 'bluetooth_scanner', 'pin-cracker',
        'laptop', 'tablet', 'phone', 'workstation', 'usb', 'usb_storage', 'cable', 'rogue_ap', 'drop_box',
        'code_device', 'capture_log', 'tool', 'phone_friendface'],
    keys: ['key', 'key_ring', 'keycard', 'rfid_card', 'swipe_card', 'id_badge', 'card'],
    papers: ['notes', 'text_file', 'document', 'text', 'letter', 'folder', 'clipboard', 'checklist', 'reference',
        'book', 'journal', 'case-file', 'hash_file', 'zip_archive'],
};

const TYPE_GROUP = new Map();
for (const [group, types] of Object.entries(GROUP_TYPES)) types.forEach(t => TYPE_GROUP.set(t, group));

function typeOf(data) {
    const t = String(data?.type || '');
    // notes1, notes4 ... are notes
    return /^notes\d*$/.test(t) ? 'notes' : t;
}

/** True for the carried deduction casebook (as casebook-button.js heldCasebook). */
export function isCasebook(data) {
    return data?.type === 'case-file' && data?.minigameData?.mode === 'deduction';
}

/** True for a technique card: held, but neither in the strip nor in the bag. */
export function isTechniqueCard(data) {
    return data?.type === 'technique_card';
}

/** The kit name an item could take ('notepad', 'phone', ..., 'weapon') or null. Only the first phone takes the place. */
export function kitKind(data) {
    if (!data) return null;
    if (data.type === 'notepad') return 'notepad';
    if (data.type === 'phone') return 'phone';
    if (data.laptopDesktop === true) return 'laptop';
    if (isCasebook(data)) return 'casebook';
    if (data.type === 'key_ring') return 'key_ring';
    if (WEAPON_TYPES.includes(data.type)) return 'weapon';
    return null;
}

/**
 * Which held items sit in the kit: a Map from item to its place (0 to 5). The first item of each
 * kind takes the place; a second phone or laptop goes in the bag.
 * @param {Array} items window.inventory.items (elements with scenarioData)
 */
export function kitPlaces(items) {
    const out = new Map();
    const taken = new Set();
    for (const item of items || []) {
        const kind = kitKind(item?.scenarioData);
        if (!kind || taken.has(kind)) continue;
        taken.add(kind);
        out.set(item, KIT_ORDER.indexOf(kind));
    }
    return out;
}

/** The bag group of an item's data ('tools', 'keys', 'papers', 'finds'), or null for a technique card. */
export function bagGroupOf(data) {
    if (isTechniqueCard(data)) return null;
    const t = typeOf(data);
    if (TYPE_GROUP.has(t)) return TYPE_GROUP.get(t);
    if (/card|badge/.test(t)) return 'keys';
    if (/usb|cable|drop/.test(t)) return 'tools';
    return 'finds';
}

function rankIn(group, data) {
    const list = GROUP_TYPES[group] || [];
    const i = list.indexOf(typeOf(data));
    return i < 0 ? list.length : i;
}

function nameOf(data) {
    return String(data?.name || data?.type || '');
}

/**
 * The bag's contents grouped and ordered: [{ id, label, items: [...] }], empty groups left out.
 * The order inside a group is the type's rank, then the name, then the item's own id, so the
 * same items are always in the same places.
 */
export function groupBagItems(items, keyOf = (it) => it?.scenarioData?.id || '') {
    const by = new Map(BAG_GROUPS.map(g => [g.id, []]));
    for (const item of items || []) by.get(bagGroupOf(item?.scenarioData))?.push(item);
    const out = [];
    for (const g of BAG_GROUPS) {
        const list = by.get(g.id);
        if (!list.length) continue;
        list.sort((a, b) => {
            const da = a.scenarioData, db = b.scenarioData;
            return (rankIn(g.id, da) - rankIn(g.id, db))
                || nameOf(da).localeCompare(nameOf(db))
                || String(keyOf(a)).localeCompare(String(keyOf(b)));
        });
        out.push({ id: g.id, label: g.label, items: list });
    }
    return out;
}

/** The words shown for an item in the bag: its observations, else its description, else nothing. */
export function bagItemWords(data) {
    for (const k of ['observations', 'description', 'shortDescription']) {
        const v = data?.[k];
        // A link item's words put "Your " before the device's name, which may start with it already
        if (typeof v === 'string' && v.trim()) return v.trim().replace(/^your (?=your )/i, '');
    }
    return TOOL_USE_LINES[typeOf(data)] || '';
}

// How a carried tool is used, shown when it has no words of its own. interactions.js says the
// lock picks' and the PIN cracker's lines on a tap.
const TOOL_USE_LINES = {
    rfid_cloner: 'Use it at a card reader, or next to somebody carrying a card.',
    'pin-cracker': 'Use it at a PIN pad: its lights help you work out the code.',
    fingerprint_kit: 'Tap something with prints on it to lift them.',
    lockpick: 'Used to pick pin tumbler locks.',
    lockpickset: 'Used to pick pin tumbler locks.',
};

// ---------------------------------------------------------------------------------------------
// Pins and "looked at", per game

function memoryStorage() {
    const m = new Map();
    return {
        getItem: (k) => (m.has(k) ? m.get(k) : null),
        setItem: (k, v) => { m.set(k, String(v)); },
    };
}

/** The browser's store if it works, else one kept in memory for this page. */
export function safeStorage(win = globalThis.window) {
    try {
        const s = win?.localStorage;
        if (s) {
            const probe = '__be_bag_probe';
            s.setItem(probe, '1');
            s.removeItem?.(probe);
            return s;
        }
    } catch { /* private mode, a full store or a blocked one */ }
    return memoryStorage();
}

export function bagStorageKey(gameId) {
    return `be.bag.${gameId == null || gameId === '' ? 'local' : String(gameId)}`;
}

/**
 * The per-game record: { pins: [key, ...] | null, seen: [key, ...], fresh: [key, ...] }. pins is
 * null until the player first pins or unpins, so the scenario's own pins (trayPinned) apply until
 * then. `fresh` holds the items picked up in play and not looked at yet (NEW); an item restored
 * from the save, or held before the bag ran, is never NEW.
 */
export function createBagStore({ gameId = null, storage = null } = {}) {
    const store = storage || memoryStorage();
    const key = bagStorageKey(gameId);
    let state = { pins: null, seen: [], fresh: [] };
    try {
        const raw = store.getItem(key);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
            state.pins = Array.isArray(parsed.pins) ? parsed.pins.filter(p => typeof p === 'string').slice(0, MAX_PINS) : null;
            state.seen = Array.isArray(parsed.seen) ? parsed.seen.filter(p => typeof p === 'string') : [];
            state.fresh = Array.isArray(parsed.fresh) ? parsed.fresh.filter(p => typeof p === 'string') : [];
        }
    } catch { /* a damaged record starts fresh */ }
    const save = () => {
        try { store.setItem(key, JSON.stringify(state)); } catch { /* kept in memory for this page */ }
    };
    return {
        /** The saved pins, or null when the player has never set any. */
        pins: () => (state.pins ? [...state.pins] : null),
        /**
         * Pin or unpin an item's key. `current` is the pins in effect now (the scenario's when none
         * are saved). Returns { ok, pins, reason }: a third pin is refused, never swapped silently.
         */
        setPinned(itemKey, on, current = state.pins || []) {
            const pins = current.filter(p => p !== itemKey);
            if (on) {
                if (pins.length >= MAX_PINS) return { ok: false, pins: [...current], reason: 'full' };
                pins.push(itemKey);
            }
            state.pins = pins;
            save();
            return { ok: true, pins: [...pins] };
        },
        /** Drop pins whose item is no longer held (used up, dropped, handed over). */
        prunePins(heldKeys) {
            if (!state.pins) return;
            const held = new Set(heldKeys);
            const next = state.pins.filter(p => held.has(p));
            if (next.length !== state.pins.length) { state.pins = next; save(); }
        },
        isSeen: (itemKey) => state.seen.includes(itemKey),
        /** The player chose the item in the bag: it is looked at, and no longer NEW. */
        markSeen(itemKey) {
            if (!itemKey) return;
            const wasFresh = state.fresh.includes(itemKey);
            if (state.seen.includes(itemKey) && !wasFresh) return;
            if (!state.seen.includes(itemKey)) state.seen.push(itemKey);
            if (wasFresh) state.fresh = state.fresh.filter(k => k !== itemKey);
            save();
        },
        isNew: (itemKey) => state.fresh.includes(itemKey),
        /** An item just picked up in play: NEW until the player chooses it in the bag. */
        markNew(itemKey) {
            if (!itemKey || state.fresh.includes(itemKey)) return;
            state.fresh.push(itemKey);
            save();
        },
    };
}

/**
 * The pins in effect: the saved ones, else the scenario's opted-in items ("trayPinned": true)
 * that are not kit, up to MAX_PINS, in held order.
 */
export function effectivePins(saved, items, keyOf, kit = kitPlaces(items)) {
    if (Array.isArray(saved)) return saved.slice(0, MAX_PINS);
    const out = [];
    for (const item of items || []) {
        if (out.length >= MAX_PINS) break;
        if (kit.has(item) || item?.scenarioData?.trayPinned !== true || isTechniqueCard(item.scenarioData)) continue;
        const k = keyOf(item);
        if (k && !out.includes(k)) out.push(k);
    }
    return out;
}
