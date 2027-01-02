/**
 * NETWORK VIEW: THE TERMINAL'S SUGGESTION BAR (hack redesign, mock-up C1)
 * =======================================================================
 *
 * Up to four next commands under the Terminal's output. Every one is a whole command, so a tap or
 * Enter on it runs it at once, a scan or `run` too: nothing here costs a try or locks anything.
 *
 * What a chip may be is fixed here, never taken from scenario text, and every chip is a line `parse`
 * accepts now, so it never names an offer that is not open:
 *   - only from what the player has done and found: the (masked) view, the open offers and the mode;
 *   - the same for a real finding and a decoy: no chip reads a finding's status, class, severity,
 *     reference or name, only that the player has found one;
 *   - no attack is ever singled out: with findings listed the bar offers `search` and `vulns`, and
 *     inside a module the player picked, that module's `show options`, `check`, `run` and `back`;
 *   - a module loaded with RHOSTS unset (a path several targets share) offers `set RHOSTS <address>` for
 *     every machine on that path, in address order, none marked, then `show options` and `back`; one that runs
 *     inside a session offers `set SESSION <n>` for every open session in the same way.
 *
 * `suggestions(view, offers, mode)` is pure. `SuggestBar` draws the chips (buttons, so keyboard and
 * touch both work) with `textContent` only. `SUGGEST_BAR_ON` is the one switch: false and the
 * renderer draws no bar, as mock-up C2 would.
 */

import { rowFindings, isHostRow } from './ops-model.js';
import { parse, commandFor, numberedSessions, rhostsTargets, sessionChoices } from './terminal-grammar.js';

/** The one setting: true shows the suggestion bar (mock-up C1); false leaves the Terminal without it. */
export const SUGGEST_BAR_ON = true;
export const SUGGEST_MAX = 4;
export const SUGGEST_LABEL = 'Suggested commands';
// At most this many `sessions -i <n>` chips at the msf prompt
export const SESSION_CHIPS = 3;
// At most this many chips in a session's shell
export const SHELL_CHIP_MAX = 8;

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
 * Up to SUGGEST_MAX chips, `{ command }`, for this view, offer list and prompt mode.
 */
export function suggestions(view, offers, mode) {
    const list = Array.isArray(offers) ? offers.filter(o => isObj(o) && o.pending !== true) : [];
    const msf = mode?.prompt === 'msf';
    const lines = [];
    const add = (line) => { if (typeof line === 'string' && line && !lines.includes(line)) lines.push(line); };

    let cap = SUGGEST_MAX;
    let targets = [];
    let picks = [];
    let choices = [];
    if (msf && mode.module) {
        try { targets = rhostsTargets(view, mode); picks = sessionChoices(view, mode); } catch (e) { targets = []; picks = []; }
    }
    if (targets.length) {
        // A path several targets share, loaded with RHOSTS unset: every one of them to set, in address order, none
        // marked, then the way out (check and run would only say RHOSTS is required)
        targets.forEach(a => add(`set RHOSTS ${a}`));
        ['show options', 'back'].forEach(add);
        cap = lines.length; // all of them: the way out is never cut
    } else if (picks.length) {
        choices = picks.map(n => `set SESSION ${n}`);
        choices.forEach(add);
        ['show options', 'sessions', 'back'].forEach(add);
        cap = lines.length;
    } else if (msf && mode.module) {
        // Inside the module the player picked: what it needs, test it, run it, or leave it
        ['show options', 'check', 'run', 'back'].forEach(add);
    } else {
        if (!msf) add('msfconsole');
        const rows = hostRows(view);
        const found = rows.some(r => rowFindings(r).length > 0);
        let held = [];
        try { held = numberedSessions(view).filter(e => !e.kept); } catch (e) { held = []; }
        // With sessions open: a way back into each shell, lowest number first (the list itself when there are more
        // than SESSION_CHIPS), and with one only, its desktop
        if (msf && held.length) {
            held.slice(0, SESSION_CHIPS).forEach(e => add(`sessions -i ${e.number}`));
            if (held.length > SESSION_CHIPS) add('sessions');
            if (held.length === 1) add('desktop');
        }
        if (msf && found) { add('search'); add('vulns'); }
        for (const action of OFFER_ORDER) {
            for (const o of list) if (o.action === action) add(offerLine(o, view, msf));
        }
        if (msf && rows.length) add('hosts');
        add('help');
    }

    const out = [];
    for (const command of lines) {
        if (out.length >= cap) break;
        let r;
        try { r = parse(command, list, view, mode); } catch (e) { r = null; }
        // A session pick stays even where it is the wrong one: dropping it would point at the right one
        if (!r || (r.kind === 'message' && !choices.includes(command))) continue;
        out.push({ command });
    }
    return out;
}

// A shell's chips: whole commands run on a tap; a start (`fill`) only goes into the prompt, for a name to be typed after it
const SHELL_CHIPS = Object.freeze({
    windows: [['dir'], ['type ', true], ['findstr /i ', true], ['tree'], ['ipconfig']],
    linux: [['ls'], ['cat ', true], ['grep -i ', true], ['find .'], ['ip a']]
});
// The folder tree: the first to give way when the bar would pass SHELL_CHIP_MAX (dir and ls look around too)
const TREE_CHIPS = Object.freeze(['tree', 'find .']);

/**
 * The chips inside a session's shell: look around, read and search (starts of a line, never a file named), the
 * machine's addresses, its neighbours when it has a second card or the map shows others near it (`neighbours`,
 * session-shell.js hasNeighbours), the desktop when its row can be opened, and the way out. The same for every
 * machine of a kind, so they say nothing of what one holds beyond what the map already shows.
 */
export function shellSuggestions(system, canOpen, neighbours = false) {
    const own = SHELL_CHIPS[system === 'windows' ? 'windows' : 'linux'].map(([command, fill]) => (fill ? { command, fill: true } : { command }));
    let out = [...own, ...(neighbours ? [{ command: 'arp -a' }] : []), { command: 'help' }, ...(canOpen ? [{ command: 'desktop' }] : []), { command: 'exit' }];
    if (out.length > SHELL_CHIP_MAX) out = out.filter(x => !TREE_CHIPS.includes(x.command));
    return out.slice(0, SHELL_CHIP_MAX);
}

// A press can redraw the chips under the finger: for this long after the last tap, another is part of the same burst,
// not a pick of the new chip (or of the same chip again)
const DOUBLE_TAP_MS = 400;
// Where the press has changed the chips, a longer gap still counts, and so does any tap too soon after the change for
// the new chip to have been read
const CHANGED_TAP_MS = 600;

/** The bar: a toolbar of chip buttons. `onPick({ command })` is called on a tap, Enter or Space. */
export class SuggestBar {
    constructor(doc, onPick) {
        this.onPick = onPick;
        this.items = [];
        this.tappedAt = -Infinity;
        this.picked = null;
        this.redrawn = false;
        this.redrawnAt = -Infinity;
        this.el = doc.createElement('div');
        this.el.className = 'network-term-suggest';
        this.el.setAttribute('role', 'toolbar');
        this.el.setAttribute('aria-label', SUGGEST_LABEL);
        this._click = (e) => {
            const btn = e.target?.closest?.('button.network-term-chip');
            if (!btn || !this.el.contains(btn)) return;
            // `detail` is 0 for a key press or a script, which never lands on a chip by accident
            const now = this.now();
            const gap = now - this.tappedAt;
            const changed = this.redrawn && this.picked;
            const burst = e.detail > 0 && (changed
                ? gap < CHANGED_TAP_MS || now - this.redrawnAt < CHANGED_TAP_MS
                : gap < DOUBLE_TAP_MS && btn === this.picked);
            this.tappedAt = now;
            if (burst) return;
            const item = this.items[Number(btn.dataset.index)];
            if (!item) return;
            this.picked = btn;
            this.redrawn = false;
            this.onPick?.(item);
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

    now() {
        return this.el.ownerDocument.defaultView?.performance?.now?.() ?? 0;
    }

    /** Draw these chips; the same list again redraws nothing, so focus stays where it was. */
    update(items) {
        const next = Array.isArray(items) ? items : [];
        const same = next.length === this.items.length && next.every((x, i) => x.command === this.items[i].command && !!x.fill === !!this.items[i].fill);
        if (same) return;
        this.items = next;
        this.redrawn = true;
        this.redrawnAt = this.now();
        const doc = this.el.ownerDocument;
        this.el.textContent = '';
        next.forEach((item, i) => {
            const btn = doc.createElement('button');
            btn.type = 'button';
            btn.className = 'network-term-chip';
            btn.dataset.index = String(i);
            // A start shows what it begins, with the space it leaves for the name
            btn.textContent = item.fill ? `${item.command.trimEnd()} \u2026` : item.command;
            if (item.fill) btn.setAttribute('aria-label', `Start: ${item.command.trimEnd()}`);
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
