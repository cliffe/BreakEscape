/**
 * NETWORK VIEW: THE TERMINAL'S SUGGESTION BAR (hack redesign, mock-up C1)
 * =======================================================================
 *
 * Up to four next commands under the Terminal's output. A tap or Enter on one fills the prompt with
 * it, or runs it at once when it changes nothing on the server (a listing, `search`, `show options`,
 * `back`): `parse` says which, as `kind: 'offer'` (fill) or anything else (run).
 *
 * What a chip may be is fixed here, never taken from scenario text, and every chip is a line `parse`
 * accepts now, so it never names an offer that is not open:
 *   - only from what the player has done and found: the (masked) view, the open offers and the mode;
 *   - the same for a real finding and a decoy: no chip reads a finding's status, class, severity,
 *     reference or name, only that the player has found one;
 *   - no attack is ever singled out: with findings listed the bar offers `search` and `vulns`, and
 *     inside a module the player picked, that module's `show options`, `check`, `run` and `back`.
 *
 * `suggestions(view, offers, mode)` is pure. `SuggestBar` draws the chips (buttons, so keyboard and
 * touch both work) with `textContent` only. `SUGGEST_BAR_ON` is the one switch: false and the
 * renderer draws no bar, as mock-up C2 would.
 */

import { rowFindings, isHostRow } from './ops-model.js';
import { parse, commandFor, sessionRows } from './terminal-grammar.js';

/** The one setting: true shows the suggestion bar (mock-up C1); false leaves the Terminal without it. */
export const SUGGEST_BAR_ON = true;
export const SUGGEST_MAX = 4;
export const SUGGEST_LABEL = 'Suggested commands';

// The offers a chip may come from: finding machines, listing their services and scanning for weaknesses.
// An attack's offers (confirm, use) never: those come through `search` and a module the player picks.
const OFFER_ORDER = ['check', 'scan', 'sweep'];

const isObj = (o) => o !== null && typeof o === 'object';

/** Every host row the view lists (own network first, then the others), once each. */
function hostRows(view) {
    const v = isObj(view) ? view : {};
    const out = [];
    const add = (r) => { if (isObj(r) && isHostRow(r) && !out.some(x => x.id === r.id)) out.push(r); };
    for (const r of (Array.isArray(v.hosts) ? v.hosts : [])) add(r);
    for (const b of (Array.isArray(v.networks) ? v.networks : [])) {
        if (isObj(b) && b.route !== 'down') for (const r of (Array.isArray(b.hosts) ? b.hosts : [])) add(r);
    }
    return out;
}

/** The typed line for an offer, as the framework console writes a scan (`db_nmap`) inside msf. */
function offerLine(offer, view, msf) {
    let line = null;
    try { line = commandFor(offer, view); } catch (e) { line = null; }
    if (typeof line !== 'string' || line === '') return null;
    return msf && line.startsWith('nmap ') ? `db_${line}` : line;
}

/**
 * Up to SUGGEST_MAX chips, `{ command, run }`, for this view, offer list and prompt mode. `run` true:
 * the line sends nothing, so a tap runs it; false: a tap fills the prompt and Enter sends it.
 */
export function suggestions(view, offers, mode) {
    const list = Array.isArray(offers) ? offers.filter(o => isObj(o) && o.pending !== true) : [];
    const msf = mode?.prompt === 'msf';
    const lines = [];
    const add = (line) => { if (typeof line === 'string' && line && !lines.includes(line)) lines.push(line); };

    if (msf && mode.module) {
        // Inside the module the player picked: what it needs, test it, run it, or leave it
        ['show options', 'check', 'run', 'back'].forEach(add);
    } else {
        if (!msf) add('msfconsole');
        const rows = hostRows(view);
        const found = rows.some(r => rowFindings(r).length > 0);
        let held = [];
        try { held = sessionRows(view); } catch (e) { held = []; }
        if (msf && held.length) add(held.length === 1 ? 'desktop' : 'sessions');
        if (msf && found) { add('search'); add('vulns'); }
        for (const action of OFFER_ORDER) {
            for (const o of list) if (o.action === action) add(offerLine(o, view, msf));
        }
        if (msf && rows.length) add('hosts');
        add('help');
    }

    const out = [];
    for (const command of lines) {
        if (out.length >= SUGGEST_MAX) break;
        let r;
        try { r = parse(command, list, view, mode); } catch (e) { r = null; }
        if (!r || r.kind === 'message') continue;
        out.push({ command, run: r.kind !== 'offer' });
    }
    return out;
}

/** The bar: a toolbar of chip buttons. `onPick({ command, run })` is called on a tap, Enter or Space. */
export class SuggestBar {
    constructor(doc, onPick) {
        this.onPick = onPick;
        this.items = [];
        this.el = doc.createElement('div');
        this.el.className = 'network-term-suggest';
        this.el.setAttribute('role', 'toolbar');
        this.el.setAttribute('aria-label', SUGGEST_LABEL);
        this._click = (e) => {
            const btn = e.target?.closest?.('button.network-term-chip');
            if (!btn || !this.el.contains(btn)) return;
            const item = this.items[Number(btn.dataset.index)];
            if (item) this.onPick?.(item);
        };
        this._key = (e) => {
            // Left and Right move along the chips, as in any toolbar
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            const chips = [...this.el.querySelectorAll('button.network-term-chip')];
            const at = chips.indexOf(e.target);
            if (at < 0) return;
            e.preventDefault();
            chips[(at + (e.key === 'ArrowRight' ? 1 : chips.length - 1)) % chips.length].focus();
        };
        this.el.addEventListener('click', this._click);
        this.el.addEventListener('keydown', this._key);
    }

    /** Draw these chips; the same list again redraws nothing, so focus stays where it was. */
    update(items) {
        const next = Array.isArray(items) ? items : [];
        const same = next.length === this.items.length && next.every((x, i) => x.command === this.items[i].command && x.run === this.items[i].run);
        if (same) return;
        this.items = next;
        const doc = this.el.ownerDocument;
        this.el.textContent = '';
        next.forEach((item, i) => {
            const btn = doc.createElement('button');
            btn.type = 'button';
            btn.className = 'network-term-chip';
            btn.dataset.index = String(i);
            btn.dataset.run = item.run ? 'run' : 'fill';
            btn.textContent = item.command;
            this.el.appendChild(btn);
        });
        this.el.hidden = next.length === 0;
    }

    destroy() {
        this.el.removeEventListener('click', this._click);
        this.el.removeEventListener('keydown', this._key);
        this.el.remove();
    }
}
