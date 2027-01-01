/**
 * DISPENSERS: coffee machines, water coolers and fridges
 * ======================================================
 *
 * The player takes a coffee, a glass of water, or a cake or pizza from a fridge. This is the
 * client half: it knows which sprites are dispensers, asks the server (POST /dispense) and
 * shows the item the server built through window.applyInventoryDelta (no second inventory
 * POST). The server decides everything (lib/break_escape/dispensers.rb): whether the id is a
 * real dispenser in a room the player has reached, the item, the fridge's random pick and the
 * one-held-per-kind limit. The client keeps the interaction range, as for any object.
 *
 * Coffee and water are plain consumables: used from the inventory they are drunk with a sound
 * (consumables.js), at any health. Fridge cake and pizza are also droppable NPC magnets (the
 * placed-cake and pizza affordance in Dispensers::DISPENSED_ITEMS): the tray menu offers Drop
 * here, Eat and Examine. Eat consumes it with a sound. Drop here puts it in the room as
 * "dispensed_food__drop_<token>" (item-drop.js), not takeable, for staff with a hunger need to
 * crowd round and eat a serving at a time (npc-needs.js magnets); a room with no NPC that has
 * such a need logs magnet_unreachable and nobody comes. Eating or dropping frees the
 * one-held-per-kind slot. The player's own use never joins or waits on the NPC queue.
 * No spoken text, toasts only.
 *
 * A dispenser is a scenario object (its id) or Tiled decor (its object id,
 * "<roomId>_<imageName>_<tiledId>", core/rooms.js). A dispenser with a scenario role (readable,
 * text, contents, a lock, a trigger, actions) keeps it: a readable one (the lab's fridge with
 * its rota clue) gets a two-choice action menu (action-menu.js) instead of being claimed.
 *
 * No static imports here. interactions.js, rooms.js, action-menu.js and ui/info-label.js reach
 * this through window.dispensers; core/game.js (the entry module, imported by no test) imports
 * it statically. DISPENSER_KINDS is kept in step with Dispensers::DISPENSER_KINDS by
 * test/unit/break_escape/dispensers_test.rb.
 */

// Base names (an image or type with its trailing digits removed) per kind.
export const DISPENSER_KINDS = {
    coffee: ['coffee_station', 'coffee_machine', 'qdc_espresso', 'espresso_machine', 'kettle', 'hot_water_boiler', 'drinks_vending'],
    water: ['water_cooler', 'water_fountain', 'drinking_fountain', 'uni_fountain'],
    fridge: ['qdc_fridge', 'mini_fridge', 'undercounter_fridge', 'fridge', 'staff_fridge']
};

// office-presets.json preset ids (an object's officeType) that are dispensers.
export const OFFICE_TYPE_KINDS = { coffee: 'coffee', kettle: 'coffee', cooler: 'water', fridge: 'fridge' };

// The ids the server mints, one per kind (Dispensers::DISPENSED_ITEMS).
export const DISPENSED_IDS = { coffee: 'dispensed_coffee', water: 'dispensed_water', fridge: 'dispensed_food' };

// Fields that give a dispenser another job: it is then not claimed (a readable one gets the menu).
// The server holds the same rule (Dispensers::ROLE_FIELDS, offered?), so a crafted POST naming
// a container or a trigger is refused there too.
export const ROLE_FIELDS = ['readable', 'text', 'contents', 'locked', 'lockType', 'triggerOnInteract',
    'onInteract', 'actions', 'requires', 'interactionGate', 'hasFingerprint'];
// The only other job a dispenser may have and still be taken from (the Read / Take menu).
export const READ_ROLE_FIELDS = ['readable', 'text'];
// rooms.js copies these scenario fields onto the sprite, and a sprite that is inactive, hidden
// or not interactable is never interacted with: false on any of them, and it is no dispenser.
export const OUT_OF_PLAY_FIELDS = ['active', 'visible', 'interactable'];

export const ACTION_LABELS = {
    coffee: 'Pour a coffee',
    water: 'Fill a glass of water',
    fridge: 'Take something to eat'
};
export const READ_LABEL = 'Read it';
export const HINT_TEXT = {
    coffee: 'Take a coffee.',
    water: 'Take a glass of water.',
    fridge: 'Take something to eat.'
};
export const HELD_MESSAGES = {
    coffee: 'You already have a coffee.',
    water: 'You already have a glass of water.',
    fridge: 'You already have something from the fridge.'
};
export const MSG_RETRY = 'Nothing came out. Try again.';
export const MSG_OUT_OF_REACH = 'You cannot reach that from here.';

const win = () => (typeof window !== 'undefined' ? window : {});

/** The kind a texture or type name gives ('coffee', 'water', 'fridge'), or null. */
export function kindForName(name) {
    const base = String(name || '').replace(/\d+$/, '');
    if (!base) return null;
    for (const [kind, bases] of Object.entries(DISPENSER_KINDS)) {
        if (bases.includes(base)) return kind;
    }
    return null;
}

/**
 * The kind a scenario object's data names: `dispenses` wins (a kind, or false), then its sprite, type and officeType.
 * utils/inert-object.js uses the same test to keep a dispenser live.
 */
export function kindForData(d) {
    if (!d || d.dispenses === false) return null;
    if (typeof d.dispenses === 'string' && DISPENSER_KINDS[d.dispenses]) return d.dispenses;
    return kindForName(d.sprite) || kindForName(d.type) || OFFICE_TYPE_KINDS[String(d.officeType || '')] || null;
}

/** Whether a role field is set: a non-empty list, or anything but undefined, null, false and ''. */
function roleSet(v) {
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && v !== null && v !== false && v !== '';
}

function hasRole(data) {
    return ROLE_FIELDS.some(f => roleSet(data[f]));
}

/** True for a scenario room object (core/rooms.js gives those a roomId), false for Tiled decor. */
function isScenarioObject(sprite) {
    return sprite && sprite.roomId !== undefined && sprite.roomId !== null;
}

/**
 * The kind of a world sprite, or null. A scenario object: `dispenses` wins (a kind, or false),
 * then its sprite, type and officeType, never when takeable or locked (the server's
 * kind_for_object). Decor: its image name (sprite.name).
 */
export function kindOf(sprite) {
    if (!sprite || sprite._isNPC) return null;
    const d = sprite.scenarioData;
    if (isScenarioObject(sprite)) {
        if (!d || typeof d.id !== 'string' || !d.id) return null;
        if (d.takeable === true || d.locked === true || typeof d.lockType === 'string') return null;
        if (OUT_OF_PLAY_FIELDS.some(f => d[f] === false)) return null;
        return kindForData(d);
    }
    if (typeof sprite.objectId !== 'string' || !sprite.objectId || sprite.objectId.startsWith('inventory_')) return null;
    // Scenery only when the scenario says ambientConsumables: false (a mystery whose map props are not leads)
    if (win().gameScenario?.ambientConsumables === false) return null;
    return kindForName(sprite.name);
}

/** The id the server resolves: a scenario object's id, else the decor object id. */
export function dispenserId(sprite) {
    if (isScenarioObject(sprite)) return sprite.scenarioData?.id || null;
    return sprite?.objectId || null;
}

/** True when a tap on this sprite is ours: a dispenser with no other job. */
export function claims(sprite) {
    const kind = kindOf(sprite);
    if (!kind) return false;
    return !hasRole(sprite.scenarioData || {});
}

/** The kind of a readable dispenser (one that gets the Read / Take menu), or null. */
export function readableKind(sprite) {
    const kind = kindOf(sprite);
    const d = sprite?.scenarioData;
    if (!kind || !d || d.readable !== true) return null;
    // Only readable is allowed as the other job: anything else keeps its own interaction
    const others = ROLE_FIELDS.filter(f => !READ_ROLE_FIELDS.includes(f));
    return others.some(f => roleSet(d[f])) ? null : kind;
}

/** True when the player may take from this sprite at all: claimed, or a readable dispenser. */
export function offers(sprite) {
    return claims(sprite) || !!readableKind(sprite);
}

/** The hover/proximity line: the object's own text plus what E does here. */
export function label(sprite, text) {
    const kind = claims(sprite) ? kindOf(sprite) : readableKind(sprite);
    if (!kind) return text;
    const base = text || null;
    return base ? `${base} ${HINT_TEXT[kind]}` : HINT_TEXT[kind];
}

/** True when the tray already holds this kind's item. */
export function holdsKind(kind, items) {
    const id = DISPENSED_IDS[kind];
    const list = items ?? win().inventory?.items ?? [];
    return !!id && list.some(it => it?.scenarioData?.id === id);
}

export function takenMessage(item) {
    const kind = item?.dispensedFrom;
    if (kind === 'coffee') return 'You pour a coffee.';
    if (kind === 'water') return 'You fill a glass of water.';
    const name = String(item?.name || 'something').toLowerCase();
    return `You take a ${name} from the fridge.`;
}

export class Dispensers {
    constructor() {
        this._busy = false;
    }

    _toast(message, type = 'info', ms = 3000) {
        win().gameAlert?.(message, type, '', ms, { plainText: true });
    }

    _gameId() { return win().breakEscapeConfig?.gameId || null; }

    /**
     * POST the dispense, one retry on a network error or a 5xx. { status, body } or { error }.
     * A first try can commit and still fail on the way back, so the retry may answer `held`
     * with the server's item: use() then shows it (the tray would otherwise miss it).
     */
    async _post(id) {
        const gid = this._gameId();
        if (!gid || typeof fetch !== 'function') return { error: true };
        const csrf = win().document?.querySelector?.('meta[name="csrf-token"]')?.content || '';
        let last = { error: true };
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const resp = await fetch(`/break_escape/games/${gid}/dispense`, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': csrf },
                    body: JSON.stringify({ dispenser_id: id })
                });
                let body = null;
                try { body = await resp.json(); } catch (e) { body = null; }
                last = { status: resp.status, body };
                if (resp.status >= 500 && attempt === 1) continue;
                return last;
            } catch (err) {
                last = { error: true };
                if (attempt === 2) return last;
            }
        }
        return last;
    }

    /**
     * Take from a dispenser. Resolves to { action, kind?, item?, reason? } for tests:
     * taken | spoiled | held | refused | error | busy | none.
     */
    async use(sprite) {
        const kind = kindOf(sprite);
        const id = dispenserId(sprite);
        if (!kind || !id || !offers(sprite)) return { action: 'none' };
        if (win().spoiledRefusal?.(sprite)) return { action: 'spoiled', kind };
        if (holdsKind(kind)) {
            this._toast(HELD_MESSAGES[kind]);
            return { action: 'held', kind };
        }
        if (this._busy) return { action: 'busy' };
        this._busy = true;
        try {
            const res = await this._post(id);
            if (res.error || !res.body || res.status >= 500) {
                this._toast(MSG_RETRY, 'error');
                return { action: 'error', kind };
            }
            const body = res.body;
            if (body.held) {
                // The server holds one the tray lacks (a retry after a committed first try):
                // show it. applyInventoryDelta skips an id the tray already has.
                const heldItem = body.item && typeof body.item === 'object' ? body.item : null;
                if (heldItem && !holdsKind(kind)) win().applyInventoryDelta?.({ added: [heldItem], removed: [] });
                this._toast(body.message || HELD_MESSAGES[kind]);
                return { action: 'held', kind, item: heldItem };
            }
            if (!body.success) {
                this._toast(res.status === 403 ? MSG_OUT_OF_REACH : MSG_RETRY, 'info');
                return { action: 'refused', kind, reason: body.reason || null };
            }
            const added = Array.isArray(body.added) ? body.added : [];
            win().applyInventoryDelta?.({ added, removed: Array.isArray(body.removed) ? body.removed : [] });
            const item = added[0] || null;
            this._toast(takenMessage(item), 'success', 2500);
            try { win().soundManager?.play?.('item_interact_1'); } catch (e) { /* cosmetic */ }
            win().eventDispatcher?.emit?.('item_dispensed', { kind: body.kind || kind, itemType: item?.type || null, dispenserId: id });
            return { action: 'taken', kind: body.kind || kind, item };
        } finally {
            this._busy = false;
        }
    }

    /** A room's sprites have been made: decor dispensers become interactable. */
    syncRoom(roomId) {
        const room = win().rooms?.[roomId];
        if (!room?.objects) return 0;
        let n = 0;
        for (const sprite of Object.values(room.objects)) {
            if (!sprite || isScenarioObject(sprite) || !kindOf(sprite)) continue;
            if (!sprite.scenarioData) {
                const name = String(sprite.name || '').replace(/\d+$/, '');
                sprite.scenarioData = { name, type: name, takeable: false, readable: false };
            }
            sprite.interactable = true;
            win().inertObject?.restoreInteractive?.(sprite);   // decor flagged inert at creation: hand cursor and use pose back
            sprite._dispenser = true;
            n++;
        }
        return n;
    }
}

export const dispensers = new Dispensers();
/** What interactions.js, rooms.js, action-menu.js and info-label.js reach as window.dispensers. */
export const dispenserHooks = {
    claims, readableKind, offers, label, kindOf, dispenserId,
    use: (sprite) => dispensers.use(sprite),
    syncRoom: (roomId) => dispensers.syncRoom(roomId),
    ACTION_LABELS, READ_LABEL
};
if (typeof window !== 'undefined') window.dispensers = dispenserHooks;
