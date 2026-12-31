/**
 * READ-ONLY LOG PANEL
 * ===================
 * The console's log of a trip, drawn beside another view. `mountLogPanel(el, footholdId)` adds the
 * panel to `el`, follows the log as lines are written and returns `{ refresh(), destroy() }`.
 * It draws only what the log holds, as text: a password the console shows from its own memory is
 * not in the log, so here it stays the mask. No input, no storage, no network.
 */
import { logFor, onLogChange } from './terminal-format.js';

export function mountLogPanel(el, footholdId) {
    const doc = el.ownerDocument;
    const panel = doc.createElement('div');
    panel.className = 'network-term-log pixel-scroll network-term-logpanel';
    panel.setAttribute('role', 'log');
    panel.setAttribute('aria-live', 'off');
    el.appendChild(panel);

    let drawn = [];
    let gone = false;

    function refresh() {
        if (gone) return;
        const lines = logFor(footholdId)?.lines || [];
        while (drawn.length && !lines.includes(drawn[0].spans)) drawn.shift().el.remove();
        let from = 0;
        if (drawn.length) {
            const at = lines.indexOf(drawn[drawn.length - 1].spans);
            if (at < 0) { drawn = []; panel.textContent = ''; } else from = at + 1;
        }
        for (let i = from; i < lines.length; i++) {
            const row = doc.createElement('div');
            row.className = lines[i].some(s => s.w !== undefined) ? 'network-term-line-out network-term-row' : 'network-term-line-out';
            for (const s of lines[i]) {
                const part = doc.createElement('span');
                part.className = ['network-term-span', s.w !== undefined ? 'network-term-cell' : '', s.cls || ''].filter(Boolean).join(' ');
                if (Number.isInteger(s.w)) part.style.minWidth = `${s.w}ch`;
                part.textContent = s.text;
                row.appendChild(part);
            }
            panel.appendChild(row);
            drawn.push({ spans: lines[i], el: row });
        }
        if (from < lines.length) panel.scrollTop = panel.scrollHeight;
    }

    const off = onLogChange(footholdId, refresh);
    refresh();
    // The first fill is silent; lines written after it are read out
    panel.setAttribute('aria-live', 'polite');

    return {
        refresh,
        destroy() {
            gone = true;
            off();
            drawn = [];
            panel.remove();
        }
    };
}
