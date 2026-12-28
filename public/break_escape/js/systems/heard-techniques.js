/**
 * Heard-of techniques: ids of techniques the player has heard named but holds no card for.
 *
 * Kept in localStorage (be-heard-techniques:<gameId>) as id => { name, worksOn: { class } }, or null
 * until the server has named it (GET /network?heard=a,b). An id the reply leaves out is dropped; a
 * failed request keeps it for next time. Display only: nothing here is trusted by the server.
 * Emits techniques_heard when an entry is named.
 *
 * Imports nothing. Started by ui/techniques-button.js; other code calls window.heardTechniques?.
 */

const ID = /^[a-z0-9_]{1,64}$/;
const MAX = 32; // per request, and in all (NetworkModel::HEARD_MAX)

export function startHeardTechniques(w = window) {
    if (w.heardTechniques) return w.heardTechniques;
    let entries = null;
    let key = null;
    let queue = Promise.resolve();

    const own = (o, id) => Object.prototype.hasOwnProperty.call(o, id);
    const named = (v) => (typeof v?.name === 'string' && typeof v?.worksOn?.class === 'string'
        ? { name: v.name, worksOn: { class: v.worksOn.class } } : null);

    /** The store for this game; memory alone when storage is blocked. */
    function load() {
        const gameId = w.breakEscapeConfig?.gameId;
        const now = `be-heard-techniques:${gameId == null ? 'local' : gameId}`;
        if (entries && key === now) return entries;
        key = now;
        entries = {};
        try {
            const saved = JSON.parse(w.localStorage.getItem(key) || '{}');
            for (const id of Object.keys(saved || {}).filter((i) => ID.test(i)).slice(0, MAX)) entries[id] = named(saved[id]);
        } catch (e) { /* blocked or broken: start empty */ }
        return entries;
    }

    function save() {
        try { w.localStorage.setItem(key, JSON.stringify(entries)); } catch (e) { /* storage full or off */ }
    }

    async function ask() {
        const store = load();
        const asked = Object.keys(store).filter((id) => !store[id]);
        if (!asked.length || !w.ApiClient) return;
        let body;
        try { body = await w.ApiClient.get(`/network?heard=${asked.join(',')}`); } catch (e) { return; }
        if (!body || typeof body !== 'object') return;
        const reply = body.heardTechniques || {};
        const fresh = [];
        for (const id of asked) {
            const info = own(reply, id) ? named(reply[id]) : null;
            if (info) { store[id] = info; fresh.push({ key: id, name: info.name }); } else delete store[id];
        }
        save();
        if (fresh.length) {
            // Named for the first time: the bag's message slot says so (never on a reload: a named entry is not asked again)
            try { w.inventoryBag?.heard?.(fresh); } catch (e) { /* the message is optional */ }
            try { w.eventDispatcher?.emit?.('techniques_heard', {}); } catch (e) { /* a listener threw */ }
        }
    }

    /** Ask the server for any names still missing; one request at a time. */
    function resolve() {
        queue = queue.then(ask).catch(() => {});
        return queue;
    }

    /** An id, or a list of them, just heard. */
    function add(ids) {
        const store = load();
        for (const id of [].concat(ids)) {
            if (typeof id !== 'string' || !ID.test(id) || own(store, id) || Object.keys(store).length >= MAX) continue;
            store[id] = null;
        }
        save();
        return resolve();
    }

    /** Something just opened or read: its `mentionsTechniques` list, when it has one. */
    function mentioned(thing) {
        const ids = thing?.mentionsTechniques;
        if (Array.isArray(ids) && ids.length) add(ids);
    }

    /** The named entries not held as cards: [{ key, name, worksOn, heard: true }]. */
    function list(heldKeys = []) {
        const held = new Set(heldKeys);
        return Object.entries(load())
            .filter(([id, info]) => info && !held.has(id))
            .map(([id, info]) => ({ key: id, ...info, heard: true }));
    }

    w.heardTechniques = { add, mentioned, resolve, list };
    resolve();
    return w.heardTechniques;
}
