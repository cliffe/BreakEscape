/**
 * window.__test.wifiPanel: the Wi-Fi panel driven as a player drives it (ca20 plan E1).
 *
 *   open()      opens the panel with every Wi-Fi access point in range and no extra rows, the way
 *               the laptop's "Wi-Fi" entry does (without needing the laptop). Resolves { rows }.
 *   rows()      the rows on the open panel: { apId, extraId, label }, as drawn.
 *   pick(id)    clicks the row for that access point id (or extra row id) on the panel itself.
 *
 * pick() is a real click on the row element; the panel then closes and the access point's own
 * click flow runs, as a world click would.
 */
import { clickElement, disabledState, sleepFrames } from './input.js';

const json = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const panel = () => {
    const m = window.MinigameFramework?.currentMinigame;
    return m && m._sceneType === 'wifi-panel' && typeof m.getTestState === 'function' ? m : null;
};

export const wifiPanelBridge = {
    async open() {
        if (!panel()) window.wifiPanel?.open?.({}, { objectId: null });
        await sleepFrames(3);
        return json({ rows: this.rows() });
    },
    rows() {
        const m = panel();
        return m ? json(m.getTestState().wifiPanel.rows) : [];
    },
    async pick(id) {
        const m = panel();
        if (!m) throw new Error('wifiPanel: no panel open');
        const row = [...m.frame.querySelectorAll('.wifi-panel-row')].find((n) => n.dataset.apId === id || n.dataset.extraId === id);
        if (!row) throw new Error(`wifiPanel: no row ${id}`);
        if (disabledState(row)) throw new Error(`wifiPanel: row ${id} is disabled`);
        await clickElement(row);
        await sleepFrames(3);
        return { ok: true, id };
    }
};
