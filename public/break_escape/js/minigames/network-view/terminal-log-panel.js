/**
 * READ-ONLY LOG PANEL
 * ===================
 * The console's log of a trip, drawn beside another view. `mountLogPanel(el, footholdId)` adds the
 * panel to `el`, follows the log as lines are written and returns `{ refresh(), destroy() }`.
 * It draws only what the log holds, as text: a password the console shows from its own memory is
 * not in the log, so here it stays the mask. No input, no storage, no network.
 */
import { logFor, onLogChange } from './terminal-format.js';
import { createLineView } from './terminal-log-lines.js';

export function mountLogPanel(el, footholdId) {
    const doc = el.ownerDocument;
    const panel = doc.createElement('div');
    panel.className = 'network-term-log pixel-scroll network-term-logpanel';
    panel.setAttribute('role', 'log');
    panel.setAttribute('aria-live', 'off');
    el.appendChild(panel);

    const view = createLineView(panel);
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
        view.draw(logFor(footholdId)?.lines || []);
    }

    off = onLogChange(footholdId, refresh);
    refresh();
    // The first fill is silent; lines written after it are read out
    panel.setAttribute('aria-live', 'polite');

    return { refresh, destroy };
}
