/**
 * Keylogger take-back: an object with `takeBack` (true, or { clearGlobal }) that a device was
 * fitted to offers "Take it back". The server keeps the fitted item's held entry and judges the
 * take-back (POST /inventory 'retrieve' with used_on, Game#retrieve_device!); this module only
 * remembers what is fitted where and asks.
 *
 *   fitted   objectId -> itemId   (takeBackFitted from the bootstrap, then each fit)
 *
 * The POST goes through plantHiding._post (the hidden access point's take-back), reached
 * through window.plantHiding; only constants are imported. interactions.js calls
 * window.takeBack.offerFor(objectData) before its requiresItem hint, and noteFitted after a fit.
 */
import { TAKE_BACK_LABEL, LEAVE_LABEL, MSG_TAKE_BACK_RETRY } from './plant-hiding.js';

export { TAKE_BACK_LABEL };
// Both are names ("Mira's keyboard lead"), so no article goes before either.
export const takeBackConfirmText = (item, object) =>
    `Take back: ${item || 'your device'}?` + (object ? `\nFitted to: ${object}` : '');

/** Said when the server is slow to answer, so the wait isn't silent. */
export const MSG_TAKING_BACK = 'Taking it back...';
export const SLOW_MS = 700;
export const takenBackText = (item) => `Back in your bag: ${item || 'your device'}`;

const win = () => (typeof window !== 'undefined' ? window : {});

/** Whether an object's takeBack setting is on. */
export function takeBackOn(data) {
    const v = data?.takeBack;
    return v === true || (!!v && typeof v === 'object' && !Array.isArray(v));
}

/** Whether a fitted item is a keylogger, by its id, name or picture. */
const isKeylogger = (...words) => words.some((t) => typeof t === 'string' && /key[ _-]?logger/i.test(t));

/**
 * What the player knows the fitted object as: the PC a keyboard lead belongs to
 * (affordance.busyBlocksFitting.of), the thing they tapped, else the object's own name.
 */
function fittedToName(data) {
    const host = data?.affordance?.busyBlocksFitting?.of;
    if (typeof host === 'string' && host) {
        for (const room of Object.values(win().rooms || {})) {
            const name = Object.values(room?.objects || {}).find(o => o?.scenarioData?.id === host)?.scenarioData?.name;
            if (typeof name === 'string' && name.trim()) return name;
        }
    }
    return data?.name;
}

export class TakeBack {
    constructor() {
        this.fitted = new Map();
        this.names = new Map();   // itemId -> the item's name, for the confirm
        this._busy = false;
    }

    /** The bootstrap's takeBackFitted ([{ item, on, name? }]). */
    load(list = []) {
        this.fitted.clear();
        this.names.clear();
        for (const e of Array.isArray(list) ? list : []) {
            if (e && typeof e.item === 'string' && typeof e.on === 'string') this.fitted.set(e.on, e.item);
            else continue;
            this._noteName(e.item, e.name);
        }
    }

    /** After a fit on an object with takeBack (the server records it from the remove's used_on). */
    noteFitted(objectData, itemId, itemName, itemData) {
        const on = objectData?.id;
        if (isKeylogger(itemId, itemName, itemData?.sprite)) win().laptopBadges?.noteLogger?.(on || itemId, true);
        if (!takeBackOn(objectData) || typeof on !== 'string' || !itemId) return;
        this.fitted.set(on, itemId);
        this._noteName(itemId, itemName);
    }

    _noteName(itemId, name) {
        if (typeof name === 'string' && name.trim()) this.names.set(itemId, name);
    }

    /** Whether one of the takeBack fits (the server's list, after a reload) is a keylogger. */
    keyloggerFitted() {
        return [...this.fitted.values()].some((id) => isKeylogger(id, this.names.get(id)));
    }

    fittedItemFor(objectId) { return this.fitted.get(objectId) || null; }

    /**
     * A tap on a fitted object with takeBack: confirm, then take it back. Resolves to
     * { action, reason? }: retrieved | cancelled | refused | error | busy | none.
     */
    async offerFor(objectData) {
        const on = objectData?.id;
        const itemId = on && this.fittedItemFor(on);
        if (!itemId || !takeBackOn(objectData)) return { action: 'none' };
        const confirmFn = win().gameConfirm;
        const ok = typeof confirmFn === 'function'
            ? await confirmFn(takeBackConfirmText(this.names.get(itemId), fittedToName(objectData)), TAKE_BACK_LABEL, LEAVE_LABEL, { plainText: true })
            : false;
        return ok ? this.retrieve(objectData) : { action: 'cancelled' };
    }

    async retrieve(objectData) {
        const on = objectData?.id;
        const itemId = on && this.fittedItemFor(on);
        if (!itemId) return { action: 'none' };
        if (this._busy) return { action: 'busy' };
        const post = win().plantHiding?._post;
        if (typeof post !== 'function') return { action: 'error' };
        this._busy = true;
        const slow = setTimeout(() => this._toast(MSG_TAKING_BACK), SLOW_MS);
        try {
            // A capture made while the device was fitted must reach the server first
            if (await win().stateSync?.settlePart?.('captures') === false) {
                this._toast(MSG_TAKE_BACK_RETRY, 'error');
                return { action: 'error' };
            }
            const res = await post.call(win().plantHiding, itemId, null, 'retrieve', { used_on: on });
            if (res.error || res.status >= 500 || !res.body) {
                this._toast(MSG_TAKE_BACK_RETRY, 'error');
                return { action: 'error' };
            }
            const body = res.body;
            if (res.status >= 200 && res.status < 300 && body.success) {
                return this._afterRetrieve(objectData, itemId, body.item);
            }
            if (body.reason === 'not_fitted') {
                // body.item: the server already gave it back (the first answer was lost)
                if (body.item) return this._afterRetrieve(objectData, itemId, body.item);
                this.fitted.delete(on);
                win().laptopBadges?.noteLogger?.(on, false);
            }
            this._toast(body.message || MSG_TAKE_BACK_RETRY, 'info', 4000);
            return { action: 'refused', reason: body.reason || null };
        } finally {
            clearTimeout(slow);
            this._busy = false;
        }
    }

    /** Forget the fit, show the server's item in the tray, clear the global. */
    _afterRetrieve(objectData, itemId, item) {
        const on = objectData.id;
        this.fitted.delete(on);
        win().laptopBadges?.noteLogger?.(on, false);
        const held = (win().inventory?.items || []).some(i => i?.scenarioData?.id === itemId);
        if (item && typeof item === 'object' && !held) {
            try { win().showServerItem?.(item); } catch (e) { console.warn('[takeBack] tray add failed:', e); }
        }
        this._toast(takenBackText(item?.name || this.names.get(itemId)));
        this._clearGlobal(objectData);
        win().spotChanged?.(objectData);
        win().eventDispatcher?.emit?.(`item_taken_back:${on}`, { objectId: on, itemId });
        return { action: 'retrieved' };
    }

    /** The server set clearGlobal false (serverGlobals); the same locally if that did not land. */
    _clearGlobal(objectData) {
        const name = objectData?.takeBack?.clearGlobal;
        if (typeof name !== 'string' || !name) return;
        if (win().gameState?.globalVariables?.[name] === false) return;
        win().applyActions?.([{ type: 'set_global', key: name, value: false }], { source: 'object_interact', objectId: objectData.id });
    }

    _toast(message, type = 'info', ms = 3500) {
        win().gameAlert?.(message, type, '', ms);
    }
}

export const takeBack = new TakeBack();
if (typeof window !== 'undefined') window.takeBack = takeBack;
