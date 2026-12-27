/**
 * The Wi-Fi panel's data and actions (ca20 plan E1). window.wifiPanel.
 *
 * Rows are the visible Wi-Fi access points (scenarioData.wifiAp === true) in the player's room,
 * strongest first. wifiTwin consoles (a planted rogue AP) are never rows. Picking a row does
 * exactly what clicking that access point does: it closes the panel, then calls
 * networkLinks.interactWifiAp(sprite). A laptop's `wifiPanel.extraRows` (a phone hotspot, say)
 * are display rows that write one global and post nothing.
 *
 * The client never reads or sends networks.<id>.wifi.ssid; a row's name is the object's own
 * `ssid` or its `name`. A joined network that carries a `portal` opens the portal page once
 * (see portalFor / maybeOpenPortal); an answered portal never opens again.
 *
 * Imports only the global writer. The panel minigame (minigames/wifi-panel) is reached through
 * window.MinigameFramework, so this file never imports it.
 */
import { writeGlobal } from './global-writer.js';

const win = () => (typeof window !== 'undefined' ? window : {});
const globals = () => win().gameState?.globalVariables || {};

function visible(data, sprite) {
    if (sprite?.visible === false) return false;
    const g = data?.revealOnGlobal;
    return !(typeof g === 'string' && g && globals()[g] !== true);
}

/** Loaded Wi-Fi access point sprites in the player's room, strongest first, then by label. */
function inRange(w = win()) {
    const room = w.rooms?.[w.currentPlayerRoom];
    const out = [];
    for (const sprite of Object.values(room?.objects || {})) {
        const d = sprite?.scenarioData;
        if (!d || d.wifiAp !== true || d.wifiTwin === true || !d.id) continue;
        if (!visible(d, sprite)) continue;
        out.push(sprite);
    }
    const label = (s) => s.scenarioData.ssid || s.scenarioData.name || s.scenarioData.id;
    const sig = (s) => (Number.isFinite(s.scenarioData.wifiSignal) ? s.scenarioData.wifiSignal : 0);
    out.sort((a, b) => sig(b) - sig(a) || String(label(a)).localeCompare(String(label(b))));
    return out;
}

// The network the player is on now: { apId } or { extraId }, set by the latest join in this
// session. Footholds pile up, so heldAt alone would mark every network ever joined. With no
// join yet this session (a reload), the held ones still read Joined.
let current = null;

function rowOf(sprite) {
    const d = sprite.scenarioData;
    const row = {
        apId: d.id,
        label: String(d.ssid || d.name || d.id),
        signal: Number.isFinite(d.wifiSignal) ? d.wifiSignal : 0,
        joined: current ? current.apId === d.id : win().networkLinks?.heldAt?.(d.id) != null
    };
    if (typeof d.wifiOpen === 'boolean') row.secured = !d.wifiOpen;
    return row;
}

const portalDone = (portal) => [portal?.submitGlobals, portal?.closeGlobals]
    .some((m) => m && typeof m === 'object' && Object.keys(m).some((k) => globals()[k] === true));

export const WIFI_OPEN_GLOBAL = 'wifi_panel_open';

export const wifiPanel = {
    inRange,

    /**
     * Mirror "the panel or its sign-in page is open" into the one boolean `wifi_panel_open`, so a
     * scenario can hold a bark back while the player is in it. Only written when the scenario
     * declares the global; the minigame sets it on init and clears it on cleanup (X, Esc, pick).
     */
    setOpen(open) {
        if (!(WIFI_OPEN_GLOBAL in globals())) return;
        writeGlobal(WIFI_OPEN_GLOBAL, !!open);
    },

    /** Forget the current network (tests). */
    _resetCurrent() { current = null; },

    /** The rows now: access points in range, then the extras the panel was opened with. */
    rows(extraRows = []) {
        const rows = inRange().map(rowOf);
        for (const x of Array.isArray(extraRows) ? extraRows : []) {
            if (!x || typeof x.id !== 'string' || typeof x.ssid !== 'string') continue;
            rows.push({ apId: null, extraId: x.id, label: x.ssid, signal: Number.isFinite(x.signal) ? x.signal : 0, joined: current?.extraId === x.id, extra: true });
        }
        return rows;
    },

    /** Open the panel for an object's `wifiPanel` config. Returns the minigame or null. */
    open(config = {}, { objectId = null } = {}) {
        const w = win();
        const mg = w.MinigameFramework;
        if (!mg?.startMinigame) return null;
        if (!mg.mainGameScene && w.game) mg.init(w.game);
        this._config = config || {};
        this._objectId = objectId;
        return mg.startMinigame('wifi-panel', null, { title: 'Wi-Fi', objectId, extraRows: this._config.extraRows || [] });
    },

    /** The same call a click on that access point makes, after the panel has closed. */
    async pick(apId) {
        const w = win();
        const sprite = inRange().find((s) => s.scenarioData.id === apId);
        if (!sprite) return { action: 'none' };
        await this._closePanel();
        return w.networkLinks?.interactWifiAp?.(sprite) ?? { action: 'none' };
    },

    /**
     * After X on a sign-in page: show the list again, as "back". Only when the list had been
     * opened with a config (a join made from an in-world access point click has no list to return to).
     */
    async reopenList() {
        if (!this._config) return null;
        const mg = win().MinigameFramework;
        for (let i = 0; i < 120 && mg?.currentMinigame; i++) await new Promise((r) => setTimeout(r, 16));
        if (mg?.currentMinigame) return null;
        return this.open(this._config, { objectId: this._objectId });
    },

    /** An extra row: write its one global, post nothing. */
    pickExtra(extraId, config = this._config) {
        const x = (config?.extraRows || []).find((r) => r?.id === extraId);
        if (!x) return { action: 'none' };
        current = { extraId };
        // emitAlways: choosing the hotspot again still tells the scenario the player moved onto it
        if (typeof x.setGlobal === 'string' && x.setGlobal) writeGlobal(x.setGlobal, true, { emitAlways: true });
        return { action: 'extra', id: extraId };
    },

    async _closePanel() {
        const mg = win().MinigameFramework;
        const cur = mg?.currentMinigame;
        if (cur && cur._sceneType === 'wifi-panel' && !cur._ending) {
            cur.gameResult = { closed: true };
            cur.complete(false);
        }
        for (let i = 0; i < 120 && mg?.currentMinigame; i++) await new Promise((r) => setTimeout(r, 16));
    },

    /** The portal of an access point's object data, or null when it has none or is answered. */
    portalFor(apId) {
        const sprite = inRange().find((s) => s.scenarioData.id === apId)
            || Object.values(win().rooms || {}).flatMap((r) => Object.values(r?.objects || {})).find((s) => s?.scenarioData?.id === apId);
        const portal = sprite?.scenarioData?.portal;
        if (!portal || typeof portal !== 'object' || portalDone(portal)) return null;
        return portal;
    },

    /** network_joined handler: open the portal page when the joined access point has an open one. */
    maybeOpenPortal(data) {
        const portal = this.portalFor(data?.apId);
        if (!portal) return null;
        const mg = win().MinigameFramework;
        if (mg?.currentMinigame && !mg.currentMinigame._ending) return null;
        if (!mg?.startMinigame) return null;
        if (!mg.mainGameScene && win().game) mg.init(win().game);
        return mg.startMinigame('wifi-panel', null, { title: 'Wi-Fi', portal, apId: data.apId });
    },

    answerPortal(portal, submitted) {
        const map = submitted ? portal?.submitGlobals : portal?.closeGlobals;
        // Written first, announced after: jsonb sorts the keys, so a row on one must see the rest.
        const events = [];
        for (const [k, v] of Object.entries(map || {})) events.push(...(writeGlobal(k, v, { deferEmit: true })?.events || []));
        // A key a listener has since changed is skipped: that write announced itself.
        for (const { event, data } of events) {
            if (Object.is(win()?.gameState?.globalVariables?.[data.name], data.value)) win().eventDispatcher?.emit(event, data);
        }
    },

    attach() {
        if (this._attached) return;
        const d = win().eventDispatcher;
        if (!d?.on) return;
        this._attached = true;
        current = null; // a new game or re-attach starts with no joined network
        this.setOpen(false); // a save taken with the panel open must not reload as open
        d.on('network_joined', (data) => {
            if (data?.apId) current = { apId: data.apId };
            this.maybeOpenPortal(data);
        });
    }
};

if (typeof window !== 'undefined') window.wifiPanel = wifiPanel;
