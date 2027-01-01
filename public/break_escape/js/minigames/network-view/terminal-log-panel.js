/**
 * READ-ONLY LOG PANEL
 * ===================
 * The console's log of a trip, drawn beside another view. `mountLogPanel(el, footholdId)` adds the
 * panel to `el`, follows the log as lines are written and returns `{ refresh(), destroy() }`.
 * It draws only what the log holds, as text: a password the console shows from its own memory is
 * not in the log, so here it stays the mask. No input, no storage, no network.
 */
import { logFor, onLogChange, OPENING_TEXT } from './terminal-format.js';
import { createLineView } from './terminal-log-lines.js';

/** The console's opening line offers commands this panel has none of: these words stand in for it here. */
export const PANEL_OPENING_TEXT = 'Commands show here as you work.';
// One stand-in per line, so the line view knows it again on the next draw
const STAND_INS = new WeakMap();
function standIn(line) {
    if (line.length !== 1 || line[0]?.text !== OPENING_TEXT) return line;
    if (!STAND_INS.has(line)) STAND_INS.set(line, [{ ...line[0], text: PANEL_OPENING_TEXT }]);
    return STAND_INS.get(line);
}

export function mountLogPanel(el, footholdId) {
    const doc = el.ownerDocument;
    const panel = doc.createElement('div');
    panel.className = 'network-term-log pixel-scroll network-term-logpanel';
    panel.setAttribute('role', 'log');
    panel.setAttribute('aria-live', 'off');
    el.appendChild(panel);

    // The "?" hint is the console's to show, not this panel's
    const view = createLineView(panel, { hint: false });
    let gone = false;
    let shown = panel.isConnected;
    let off = () => {};

    function destroy() {
        gone = true;
        off();
        view.destroy();
        panel.remove();
    }

    function refresh() {
        if (gone) return;
        // A host taken off the page without destroy(): stop watching
        if (panel.isConnected) shown = true;
        else if (shown) { destroy(); return; }
        const lines = (logFor(footholdId)?.lines || []).map(standIn);
        // Nothing run yet: one line high, so the vulnerabilities stay readable on a short screen
        panel.classList.toggle('network-term-logpanel-empty', lines.length < 2);
        view.draw(lines);
    }

    off = onLogChange(footholdId, refresh);
    refresh();
    // The first fill is silent; lines written after it are read out
    panel.setAttribute('aria-live', 'polite');

    return { refresh, destroy };
}
