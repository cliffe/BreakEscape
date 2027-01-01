/**
 * NETWORK VIEW: THE TERMINAL RENDERER (Ops S6 unit 14)
 * ====================================================
 *
 * The command-line look of the network view (skin `cli`, shown as "Terminal"). It draws the same
 * offers as the Panels renderer and sends them through the same `ctx.perform`: it offers nothing
 * the Panels do not. The scene's hooks write what a sent offer and its answer look like into the
 * foothold's log (terminal-format.js); this renderer draws that log, reads typed lines with the
 * grammar, and writes only the lines of commands that send nothing (a local command, a typo).
 *
 *   mount(root, ctx)             `root` is the framework's game area; `ctx` holds `perform(offer, echo)`,
 *                                `requestClose()` and `requestSkin(name)` and nothing else.
 *   render(view, offers, scene)  draws the quick commands and any new log lines. `scene` is
 *                                `{ notice, unplugNotice, message, stale, status, hint, lastGrant }`
 *                                and, for the log's key, `footholdId` (else the view's `id`).
 *   showResult(offer, answer, scene)
 *                                a redraw and a scroll; it writes no log line (the scene's hooks did).
 *   noteChange(scene, part)      with no `part`, the rows changed under the player: one line is added.
 *                                `'notice'` and `'unplug'` (Panels lines) are ignored: the log holds them.
 *   testState()                  `{ skin: 'cli', log, folded, mode }`.
 *   unmount()                    removes every listener and drops the local mode.
 *
 * Everything drawn from scenario or server text goes in with `textContent`. Local state that is part
 * of no offer (the prompt mode, the half-typed line, the history, the fold) lives here and ends in
 * one call of `ctx.perform` with one complete offer, or in nothing.
 */

import { maskKinds,
    pendingKey, findFinding, techniqueList, openWho, isHostRow
} from './ops-model.js';
import {
    SWEEPING_TEXT, SCANNING_TEXT, CHECKING_TEXT, CONFIRMING_TEXT, USING_TEXT, UNPLUGGING_TEXT
} from './view-texts.js';
import { CONTROLS, runGoesOn } from './view-controls.js';
import { parse, complete } from './terminal-grammar.js';
import {
    logFor, appendLine, localLines, cleanText, STRIP_LABEL, CHANGE_LINE_TEXT, PROMPT_LABEL, PRACTICE_TEXT
} from './terminal-format.js';
import { createLineView } from './terminal-log-lines.js';
import { SUGGEST_BAR_ON, SuggestBar, suggestions } from './terminal-suggest.js';
import { promptMark, creds as credsListing, MASKED_SECRET } from './cli-gen/framework-console.js';

export const HISTORY_MAX = 50;
export const BACK_LABEL = 'Back to all commands';
export const KEYS_LABEL = 'Console keys';
export const STOP_LABEL = 'Stop';
/** The one answer to any line but `stop` typed while a run goes (`name`: the assistant's, else Hail Mary). */
export const runningNote = (name) => `${name || 'Hail Mary'} is working. Type stop or press Ctrl+C to end the run.`;
const KEY_ROW = Object.freeze([['tab', 'Tab'], ['up', 'Up'], ['enter', 'Enter']]);
const PHONE_UPRIGHT = '(max-width: 600px) and (min-height: 500.02px) and (pointer: coarse)';
// No colon among the keys: it labels no list beside it
const STRIP_KEY_LABEL = 'Commands';
const BACK_MARK = 'X';
const PROMPT_AT_START = /^(\$|msf\s*(?:\(.*?\))?\s*>)(?:\s+|$)/i;

// The label a control wears while its request is out (the same words as the Panels)
const PENDING_LABELS = Object.freeze({
    sweep: SWEEPING_TEXT, scan: SCANNING_TEXT, check: CHECKING_TEXT, confirm: CONFIRMING_TEXT,
    use: USING_TEXT, unplug: UNPLUGGING_TEXT
});

const isObj = (o) => o !== null && typeof o === 'object';
const freshMode = () => ({ prompt: 'shell', module: null, technique: null });
const span = (text, cls) => (cls ? { text: String(text), cls } : { text: String(text) });

let counter = 0;

// `creds` shows a held password exactly where the Captured passwords list shows it (ui/captured-passwords.js): every
// row that list would draw, drawn the same way, by the stylesheet from a data-value attribute. The value is never a
// span's text, so it is in no log text, history line, Tab match or test state; it is kept here, by the log line that
// draws it, and goes when the log drops that line.
const SECRETS = new WeakMap();
/** A captured password is drawn as the Captured passwords list draws it: by the stylesheet, from the attribute. */
function drawSecret(part, s, line) {
    const secret = SECRETS.get(line);
    if (!secret || s !== line[secret.at]) return false;
    part.classList.add('network-term-secret');
    part.dataset.value = secret.value;
    return true;
}
const MAX_VALUE = 200;
const MAX_LABEL = 80;

/** The rows the Captured passwords list would draw for a sign-in screen, as `{ owner, source, where, value }`. */
export function credsRows(rows) {
    const text = (v) => (typeof v === 'string' ? v.slice(0, MAX_LABEL) : '');
    const out = [];
    for (const row of (Array.isArray(rows) ? rows : [])) {
        const value = isObj(row) ? row.value : null;
        if (typeof value !== 'string' || !value || value.length > MAX_VALUE) continue;
        out.push({ owner: text(row.owner), source: text(row.source), where: text(row.where), value });
    }
    return out;
}

/** No reader given (the scene passes the real one): the store cannot be read, and `creds` says to try again. */
async function noReader() { throw new Error('no credentials reader'); }

export class TerminalRenderer {
    /**
     * `options.readCreds()`: resolves to the Captured passwords rows, or throws. The scene passes the real request
     * (network-view-minigame.js), so this module reaches no server itself.
     * `options.suggest` (tests): true or false overrides SUGGEST_BAR_ON for this renderer.
     */
    constructor(options = {}) {
        this.options = options;
        this.readCreds = typeof options?.readCreds === 'function' ? options.readCreds : noReader;
        this.suggestOn = typeof options?.suggest === 'boolean' ? options.suggest : SUGGEST_BAR_ON;
        this.suggest = null;
        this.root = null;
        this.ctx = null;
        this.view = null;
        this.offers = [];
        this.scene = {};
        this.mode = freshMode();
        this.folded = true; // layout C1: the log has the frame; the commands list is one toggle above it
        this.lines = null; // the log's drawer and follow rule (terminal-log-lines.js)
        this.useStep = null;
        this.history = [];
        this.historyAt = null;
        this.draft = '';
        this._listeners = [];
        this._cleared = null;
        this._logKey = null;
        this._id = `network-term-${(counter += 1)}`;
    }

    // -----------------------------------------------------------------------------------------
    // Mounting
    // -----------------------------------------------------------------------------------------

    mount(root, ctx) {
        this.root = root;
        this.ctx = ctx;
        if (!root) return;
        const doc = root.ownerDocument;
        const make = (tag, cls, attrs = {}) => {
            const el = doc.createElement(tag);
            if (cls) el.className = cls;
            for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
            return el;
        };
        root.textContent = '';
        this.wrap = make('div', 'network-term');
        // Development and test servers only: a page that says nothing gets no line
        if (this.options.practiceNote ?? (window.breakEscapeConfig?.practiceNote === true)) {
            const practice = make('div', 'network-term-practice');
            practice.textContent = PRACTICE_TEXT;
            this.wrap.append(practice);
        }
        const body = make('div', 'network-term-body');
        this.logEl = make('div', 'network-term-log pixel-scroll', { role: 'log', 'aria-live': 'off' });
        this.stripEl = make('div', 'network-term-strip');
        this.toggle = make('button', 'minigame-button network-term-fold', { type: 'button', 'aria-expanded': 'true', 'aria-controls': `${this._id}-list` });
        this.toggle.textContent = STRIP_LABEL;
        this.listEl = make('div', 'network-term-list', { id: `${this._id}-list` });
        this.stripEl.append(this.toggle, this.listEl);
        body.append(this.stripEl, this.logEl);

        this.form = make('form', 'network-term-form');
        this.label = make('label', 'network-term-label', { for: `${this._id}-input` });
        this.label.textContent = PROMPT_LABEL;
        const line = make('div', 'network-term-line');
        this.markEl = make('span', 'network-term-mark prompt', { 'aria-hidden': 'true' });
        this.input = make('input', 'network-term-input', {
            type: 'text', id: `${this._id}-input`, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false'
        });
        line.append(this.markEl, this.input);
        this.form.append(this.label, line);
        // Layout C1: output, prompt, then the suggestion bar in the flow under it (never over anything)
        // The keys a touch keyboard lacks (the stylesheet shows them on coarse pointers only)
        this.keysEl = make('div', 'network-term-keys', { role: 'group', 'aria-label': KEYS_LABEL });
        for (const [key, label] of KEY_ROW) {
            const btn = make('button', 'network-term-key', { type: 'button', 'data-key': key });
            btn.textContent = label;
            // The prompt keeps the focus, so the on-screen keyboard stays up
            this._on(btn, 'pointerdown', (e) => e.preventDefault());
            this._on(btn, 'mousedown', (e) => e.preventDefault());
            this._on(btn, 'click', (e) => { e.preventDefault(); this._key(key); });
            this.keysEl.append(btn);
        }
        if (this.suggestOn) this.suggest = new SuggestBar(doc, (item) => this._pickSuggestion(item));
        this.wrap.append(body, this.form, this.keysEl);
        if (this.suggest) this.wrap.append(this.suggest.el);
        root.appendChild(this.wrap);
        this._placeToggleWith(doc.defaultView?.matchMedia?.(PHONE_UPRIGHT));
        this.lines = createLineView(this.logEl, { decorate: drawSecret });
        this.listEl.hidden = this.folded;
        this.toggle.setAttribute('aria-expanded', this.folded ? 'false' : 'true');
        // A keyboard coming up shrinks the log: keep the newest line in sight if it was
        const win = doc.defaultView;
        if (win?.addEventListener) this._on(win, 'resize', () => this._scrollLog());
        // iOS raises its keyboard without resizing the window
        if (win?.visualViewport?.addEventListener) this._on(win.visualViewport, 'resize', () => this._scrollLog());

        this._on(this.toggle, 'click', () => this.fold(!this.folded));
        this._on(this.form, 'submit', (e) => { e.preventDefault(); this._enter(); });
        this._on(this.input, 'keydown', (e) => this._onKey(e));
        this._on(doc, 'keydown', (e) => this._onCtrlC(e));
        this._on(this.input, 'input', () => this._tabAttr());
        // On a short screen the stylesheet hides the bars while the prompt has focus, so the log changes height
        this._on(this.input, 'focus', () => { this._soft(this.input); this._scrollLog(); });
        this._on(this.input, 'blur', () => this._scrollLog());
        this._drawMark();
        this._tabAttr();
        try { window.pauseKeyboardInput?.(); } catch (e) { /* a page with no key pause has nothing to pause */ }
        this.focusPrompt();
    }

    /** On an upright touch phone the fold button is a fourth key, so it costs no row of its own. */
    _placeToggleWith(query) {
        if (!query) return;
        const place = () => {
            const inKeys = query.matches === true;
            this.toggle.className = `${inKeys ? 'network-term-key' : 'minigame-button'} network-term-fold`;
            this.toggle.textContent = inKeys ? STRIP_KEY_LABEL : STRIP_LABEL;
            // The list opens beside its button: under the keys here, over the log elsewhere
            if (inKeys) { this.keysEl.append(this.toggle); this.keysEl.after(this.stripEl); }
            else { this.stripEl.prepend(this.toggle); this.logEl.before(this.stripEl); }
        };
        place();
        if (query.addEventListener) this._on(query, 'change', place);
    }

    unmount() {
        for (const [el, name, fn] of this._listeners) el.removeEventListener(name, fn);
        this._listeners = [];
        this.suggest?.destroy();
        this.suggest = null;
        this.ctx = null;
        this.mode = freshMode();
        this.useStep = null;
        this.draft = '';
        this.historyAt = null;
        this.lines?.destroy();
        this.lines = null;
        this._cleared = null;
        if (this.wrap?.parentNode) this.wrap.parentNode.removeChild(this.wrap);
        this.wrap = null;
        this.root = null;
        this.stopBtn = null;
    }

    // ----- while a run goes (hail-runner.js) -----

    _running() { return this.scene?.hail?.running === true; }

    /** A tappable Stop above the prompt, there only while a run goes. */
    _drawStop() {
        if (!this._running()) { this.stopBtn?.remove(); this.stopBtn = null; return; }
        if (!this.stopBtn) {
            const btn = this.root.ownerDocument.createElement('button');
            btn.type = 'button';
            btn.className = 'network-term-key network-term-stop';
            btn.textContent = STOP_LABEL;
            // The prompt keeps the focus, as with the key row
            btn.addEventListener('pointerdown', (e) => e.preventDefault());
            btn.addEventListener('mousedown', (e) => e.preventDefault());
            btn.addEventListener('click', (e) => { e.preventDefault(); this.ctx?.stopRun(); this.focusPrompt(); });
            this.wrap.insertBefore(btn, this.form);
            this.stopBtn = btn;
        }
        this.stopBtn.disabled = this.scene.hail.stopped === true;
    }

    /** Ctrl+C stops the run. With text selected it is still the browser's copy. */
    _onCtrlC(e) {
        if (!this._running() || !e.ctrlKey || e.altKey || e.metaKey || String(e.key).toLowerCase() !== 'c') return;
        const i = this.input;
        const win = i?.ownerDocument?.defaultView;
        if ((i && i.selectionStart !== i.selectionEnd) || String(win?.getSelection?.() ?? '') !== '') return;
        e.preventDefault();
        this.ctx?.stopRun();
    }

    /** A line typed during a run: `stop` ends it; anything else stays in the prompt with one note. */
    _enterWhileRunning(text) {
        const log = this._log(true);
        this.lines?.follow();
        if (text.trim().toLowerCase() === 'stop') {
            this._remember(text);
            this.input.value = '';
            this._tabAttr();
            if (log) appendLine(log, this._echo(text));
            this.ctx?.stopRun();
        } else {
            this._noteRunning();
        }
        this._syncLog();
    }

    /** Say once that a run is still going (not again while it is the last line). */
    _noteRunning() {
        const log = this._log(true);
        const note = runningNote(this.scene.assistant?.name);
        const last = log?.lines?.[log.lines.length - 1];
        if (log && last?.map(s => s.text).join('') !== cleanText(note)) appendLine(log, [span(note, 'note')]);
    }

    /** A quick command tapped during a run: the note a typed line gets, and nothing else. Unplug still goes. */
    _heldByRun(offer) {
        if (!this._running() || offer?.action === 'unplug') return false;
        this.lines?.follow();
        this._noteRunning();
        this._syncLog();
        return true;
    }

    _on(el, name, fn) {
        el.addEventListener(name, fn);
        this._listeners.push([el, name, fn]);
    }

    // -----------------------------------------------------------------------------------------
    // Drawing
    // -----------------------------------------------------------------------------------------

    render(view, offers, scene) {
        this.offers = Array.isArray(offers) ? offers : [];
        if (scene) this.scene = scene;
        // Everything here draws, parses, completes and lists from the masked view; `fullView` redraws it
        this.fullView = view || null;
        this.view = maskKinds(this.fullView, this.scene?.kindShown);
        if (!this.root || !this.wrap) return;
        if (this.useStep && !techniqueList(this.view).some(t => t.id === this.useStep)) this.useStep = null;
        const active = this.root.ownerDocument.activeElement;
        const hadFocus = !!this.listEl.contains(active);
        const focusKey = hadFocus ? this._focusKey(active) : null;
        this._drawStrip();
        this._drawMark();
        this._drawSuggest();
        this._drawStop();
        this._syncLog();
        // The first fill is silent: the lines already on screen are not read out again after a switch or a return
        if (this.logEl.getAttribute('aria-live') !== 'polite') this.logEl.setAttribute('aria-live', 'polite');
        if (hadFocus) {
            // keep a keyboard user on the command they were on, when the redraw still has it
            const again = focusKey ? [...this.listEl.querySelectorAll('button')].find(b => !b.disabled && this._focusKey(b) === focusKey) : null;
            if (again && again.focus) { again.focus(); this._soft(this.input); } else this.focusPrompt();
        }
    }

    /** What names a quick command across a redraw: its action and the Panels row attributes of its wrapper. */
    _focusKey(el) {
        const btn = el?.closest?.('button');
        if (!btn) return null;
        const wrap = btn.closest('.network-term-cmd');
        const own = btn.hasAttribute('data-unplug') ? 'unplug' : (btn.getAttribute('data-action') || (btn.classList.contains('network-term-back') ? 'back' : ''));
        const attrs = wrap ? [...wrap.attributes].filter(a => a.name.startsWith('data-')).map(a => `${a.name}=${a.value}`).sort() : [];
        return [own, ...attrs].join('|');
    }

    showResult(offer, answer, scene) {
        if (scene) this.scene = scene;
        if (!this.root) return;
        // A Run's check that goes no further (refused, unanswered or a false finding) ends the step as a use's answer does
        if (offer?.action === 'use' || (offer?.action === 'confirm' && !runGoesOn(answer))) this.useStep = null;
        this.render(this.fullView, this.offers, this.scene);
        this._scrollLog();
        this._soft(this.input);
    }

    noteChange(scene, part) {
        if (scene) this.scene = scene;
        if (part === 'notice' || part === 'unplug') return;
        const log = this._log(true);
        if (!log) return;
        appendLine(log, [span(CHANGE_LINE_TEXT, 'note')]);
        this._syncLog();
    }

    testState() {
        return {
            skin: 'cli',
            log: (this.lines?.drawn() || []).map(spans => spans.map(s => s.text).join('')),
            folded: this.folded,
            mode: { ...this.mode }
        };
    }

    /** The foothold's log (made when asked: a typed line is a live trip's), or null when no key is known. */
    _log(create = false) {
        const key = this.scene?.footholdId ?? this.view?.id ?? this.view?.footholdId ?? this._logKey;
        if (typeof key !== 'string' || key === '') return null;
        this._logKey = key;
        return logFor(key, { create });
    }

    /** Add the log's new lines to the screen (terminal-log-lines.js). */
    _syncLog() {
        if (!this.lines) return;
        const log = this._log(false);
        this.lines.draw(log ? log.lines : [], this._cleared);
    }

    /** To the newest line, unless the player has scrolled up to read. */
    _scrollLog() {
        this.lines?.toNewest();
    }

    /** A key of the touch row, as the keyboard's own key. */
    _key(key) {
        if (!this.input) return;
        if (key === 'tab') this._onKey({ key: 'Tab', shiftKey: false, preventDefault() {} });
        else if (key === 'up') this._walk(-1);
        else this._enter();
        this.focusPrompt();
    }

    _drawSuggest() {
        if (!this.suggest) return;
        let items = [];
        try { items = suggestions(this.view || {}, this.offers, this.mode); } catch (e) { items = []; }
        this.suggest.update(items);
    }

    /** A chip: a line that sends nothing runs at once; one that sends an offer fills the prompt for Enter. */
    _pickSuggestion(item) {
        if (!this.input || !item || typeof item.command !== 'string') return;
        this.input.value = item.command;
        this._tabAttr();
        if (item.run) {
            // On a touch screen, focusing the prompt raises the keyboard over the output: leave focus alone
            const win = this.input.ownerDocument?.defaultView;
            this._enter({ focus: !win?.matchMedia?.('(pointer: coarse)')?.matches });
            return;
        }
        this.focusPrompt();
        const end = this.input.value.length;
        try { this.input.setSelectionRange?.(end, end); } catch (e) { /* a field with no selection keeps its caret */ }
    }

    _drawMark() {
        if (!this.markEl) return;
        let mark;
        try { mark = promptMark(this.mode, this.view || {}); } catch (e) { mark = '$'; }
        this.markEl.textContent = cleanText(mark);
    }

    // ----- the quick commands -----

    _pendingOf(offer) {
        if (offer.pending === true) return true;
        const key = pendingKey(offer.action, offer.target);
        return this.offers.some(o => o.pending === true && o.action === offer.action && pendingKey(o.action, o.target) === key);
    }

    _drawStrip() {
        const list = this.listEl;
        list.textContent = '';
        list.hidden = this.folded;
        this.toggle.setAttribute('aria-expanded', this.folded ? 'false' : 'true');
        if (this.useStep) { this._drawUseStrip(); return; }
        for (const offer of this.offers) {
            if (offer.action === 'use') continue;
            list.appendChild(this._quick(offer));
        }
        for (const t of techniqueList(this.view)) list.appendChild(this._techniqueButton(t));
    }

    _button(doc, cls) {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = `minigame-button network-row-action ${cls}`;
        return btn;
    }

    /** One quick command: a wrapper with the Panels row attributes, holding the button with the Panels `data-action` and title. */
    _quick(offer) {
        const doc = this.root.ownerDocument;
        const ids = isObj(offer.ids) ? offer.ids : {};
        const wrap = doc.createElement('span');
        wrap.className = 'network-term-cmd';
        const set = (k, v) => { if (typeof v === 'string' && v !== '') wrap.setAttribute(k, v); };
        let who = '';
        switch (offer.action) {
            case 'sweep': set('data-network-id', ids.networkId); break;
            case 'scan': case 'sign-in': set('data-host-id', ids.hostId); break;
            case 'check': set('data-host-id', ids.hostId); set('data-service', ids.service); break;
            case 'confirm': {
                const hit = findFinding(this.view, ids.findingId);
                set('data-host-id', hit?.row?.id ?? hit?.finding?.hostId);
                set('data-service', hit?.finding?.service);
                set('data-finding', hit?.finding?.alias);
                break;
            }
            case 'open':
                if (ids.hostId) {
                    set('data-host-id', ids.hostId);
                    const row = this._rowById(ids.hostId);
                    if (row && isHostRow(row) && row.session) who = openWho(row.session);
                } else set('data-resource-id', ids.resourceId);
                break;
            case 'observe': set('data-resource-id', ids.resourceId); break;
            default: break;
        }
        const btn = this._button(doc, 'network-term-quick');
        if (offer.action === 'unplug') btn.setAttribute('data-unplug', '');
        else btn.setAttribute('data-action', offer.action);
        const title = offer.title ?? CONTROLS[offer.action]?.title;
        if (title) btn.title = cleanText(title);
        const busy = this._pendingOf(offer);
        const label = busy && PENDING_LABELS[offer.action] ? PENDING_LABELS[offer.action] : (offer.label ?? CONTROLS[offer.action]?.label ?? '');
        const name = doc.createElement('span');
        name.className = 'network-term-quick-label';
        name.textContent = cleanText(who && !busy ? `${label} (${who})` : label);
        btn.appendChild(name);
        if (typeof offer.command === 'string' && offer.command !== '') {
            const code = doc.createElement('code');
            code.textContent = cleanText(offer.command);
            btn.append(' ', code);
        }
        if (busy) btn.disabled = true;
        else btn.addEventListener('click', (e) => { e.preventDefault(); this._press(offer); });
        wrap.appendChild(btn);
        return wrap;
    }

    _rowById(id) {
        const v = this.view || {};
        const rows = [...(Array.isArray(v.hosts) ? v.hosts : [])];
        for (const b of (Array.isArray(v.networks) ? v.networks : [])) if (Array.isArray(b?.hosts)) rows.push(...b.hosts);
        return rows.find(r => r && r.id === id) || null;
    }

    _techniqueButton(t) {
        const doc = this.root.ownerDocument;
        const wrap = doc.createElement('span');
        wrap.className = 'network-term-cmd';
        wrap.setAttribute('data-technique', t.id);
        const btn = this._button(doc, 'network-term-quick');
        btn.setAttribute('data-action', 'select-technique');
        if (CONTROLS.use?.title) btn.title = cleanText(CONTROLS.use.title);
        const label = doc.createElement('span');
        label.className = 'network-term-quick-label';
        label.textContent = CONTROLS.use.label;
        const code = doc.createElement('code');
        code.textContent = cleanText(t.name);
        btn.append(label, ' ', code);
        btn.addEventListener('click', (e) => { e.preventDefault(); this._pickTechnique(t.id); });
        wrap.appendChild(btn);
        return wrap;
    }

    _drawUseStrip() {
        const doc = this.root.ownerDocument;
        const list = this.listEl;
        const uses = this.offers.filter(o => o.action === 'use' && o.ids?.techniqueId === this.useStep);
        // While a use is out the strip shows only what the Panels show (the pending label); the way back returns with the answer
        if (!uses.some(o => this._pendingOf(o))) {
            const back = this._button(doc, 'network-term-back');
            back.setAttribute('aria-label', BACK_LABEL);
            back.textContent = BACK_MARK;
            back.addEventListener('click', (e) => { e.preventDefault(); this._backToList(); });
            list.appendChild(back);
        }
        for (const offer of uses) {
            const hit = findFinding(this.view, offer.ids.findingId);
            const wrap = doc.createElement('span');
            wrap.className = 'network-term-cmd';
            wrap.setAttribute('data-technique', this.useStep);
            if (hit?.finding?.alias) wrap.setAttribute('data-finding', hit.finding.alias);
            const btn = this._button(doc, 'network-term-quick');
            btn.setAttribute('data-action', 'use');
            const title = offer.title ?? CONTROLS.use.title;
            if (title) btn.title = cleanText(title);
            const busy = this._pendingOf(offer);
            const text = doc.createElement('span');
            text.className = 'network-term-quick-label';
            text.textContent = cleanText(busy ? USING_TEXT : (hit?.finding?.alias ?? offer.ids.findingId ?? ''));
            btn.appendChild(text);
            if (busy) btn.disabled = true;
            else btn.addEventListener('click', (e) => { e.preventDefault(); this._pressUse(offer); });
            wrap.appendChild(btn);
            list.appendChild(wrap);
        }
    }

    // -----------------------------------------------------------------------------------------
    // Presses
    // -----------------------------------------------------------------------------------------

    _press(offer) {
        this.lines?.follow();
        if (!this.ctx || this._heldByRun(offer)) return;
        this.ctx.perform(offer, offer.command ?? undefined);
        this.focusPrompt();
    }

    _pickTechnique(id) {
        if (this._heldByRun()) return;
        this.useStep = id;
        this.input.value = cleanText(`use ${id} on `);
        this._tabAttr();
        this._drawStrip();
        this.focusPrompt();
    }

    _backToList() {
        this.useStep = null;
        this._drawStrip();
        this.focusPrompt();
    }

    _pressUse(offer) {
        this.lines?.follow();
        if (!this.ctx || this._heldByRun(offer)) return;
        // The strip stays on the findings while the request is out, so the held one wears "Using..."; the answer ends the step
        this.input.value = '';
        this._tabAttr();
        this.ctx.perform(offer, offer.command ?? undefined);
        // A press the scene did not hold (a refused one) ends the step now; a held one ends with its answer (showResult)
        // On an untested finding what is held first is the check: the step stays so the attack after it wears "Using..."
        const testing = this.offers.some(o => o.action === 'confirm' && o.target === offer.ids?.findingId && this._pendingOf(o));
        if (!testing && !this._pendingOf(offer)) { this.useStep = null; this._drawStrip(); }
        this.focusPrompt();
    }

    /** Fold or open the quick commands, by the `hidden` attribute alone. */
    fold(folded) {
        this.folded = folded === true;
        if (this.listEl) this.listEl.hidden = this.folded;
        this.toggle?.setAttribute('aria-expanded', this.folded ? 'false' : 'true');
    }

    // -----------------------------------------------------------------------------------------
    // The prompt
    // -----------------------------------------------------------------------------------------

    _tabAttr() {
        if (!this.input) return;
        if (this.input.value !== '') this.input.setAttribute('data-own-tab-cycle', '');
        else this.input.removeAttribute('data-own-tab-cycle');
    }

    _soft(el) {
        if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
    }

    focusPrompt() {
        if (!this.input) return;
        this.input.focus?.();
        this._soft(this.input);
    }

    _onKey(e) {
        if (e.key === 'ArrowUp') { e.preventDefault(); this._walk(-1); return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); this._walk(1); return; }
        if (e.key === 'Tab' && this.input.value !== '' && !e.shiftKey) {
            e.preventDefault();
            const before = this.input.value;
            const out = complete(before, this.offers, this.view, this.mode);
            this.input.value = cleanText(out.completed);
            // A Tab that adds nothing with several matches left lists them, as a shell does
            if (this.input.value === before && Array.isArray(out.matches) && out.matches.length > 1) {
                const log = this._log(true);
                const text = out.matches.join('  ');
                // A held Tab key repeats: the same matches line is not written twice running
                const last = log?.lines?.[log.lines.length - 1];
                const again = last && last.map(s => s.text).join('') === cleanText(text);
                if (log && !again) { appendLine(log, [span(text, 'note')]); this._syncLog(); }
            }
            this._tabAttr();
        }
    }

    /** Up (-1) and down (1) through the history; down past the newest restores what was being typed. */
    _walk(step) {
        if (!this.history.length) return;
        if (this.historyAt === null) {
            if (step > 0) return;
            this.draft = this.input.value;
            this.historyAt = this.history.length - 1;
        } else {
            const next = this.historyAt + step;
            if (next < 0) return;
            if (next >= this.history.length) {
                this.historyAt = null;
                this.input.value = this.draft;
                this._tabAttr();
                return;
            }
            this.historyAt = next;
        }
        this.input.value = this.history[this.historyAt];
        this._tabAttr();
    }

    _remember(text) {
        if (this.history[this.history.length - 1] !== text) this.history.push(text);
        while (this.history.length > HISTORY_MAX) this.history.shift();
        this.historyAt = null;
        this.draft = '';
    }

    _echo(text) {
        let mark = '$';
        try { mark = promptMark(this.mode, this.view || {}); } catch (e) { /* the shell mark stands */ }
        const at = PROMPT_AT_START.exec(text);
        if (at) return [span(`${at[1]} `, 'prompt'), span(text.slice(at[0].length))];
        return [span(`${mark} `, 'prompt'), span(text)];
    }

    /** Enter: an empty prompt does nothing; otherwise the line is read and acted on. */
    _enter({ focus = true } = {}) {
        // During a run the line goes no further (a blank one does nothing, as ever)
        if (this._running() && this.input.value.trim() !== '') { this._enterWhileRunning(this.input.value); if (focus) this.focusPrompt(); return; }
        const text = this.input.value;
        if (text.trim() === '') return;
        this._remember(text);
        this.lines?.follow(); // a line just sent: show what comes of it
        this.input.value = '';
        this._tabAttr();
        const result = parse(text, this.offers, this.view, this.mode);
        const log = this._log(true);
        const before = this.mode;
        const put = (spans) => { if (log) appendLine(log, spans); };
        const putText = (t, cls) => put([span(t, cls)]);
        const logLocal = (r) => {
            if (r.mode) this.mode = { ...r.mode };
            for (const l of localLines(r, this.view, this.mode, this.scene)) put(l);
        };

        if (result.kind === 'offer') {
            // A line with earlier local output: the echo comes first, so the scene is handed an empty echo
            const lead = (result.before && result.before.length) || (result.notes && result.notes.length);
            if (lead) put(this._echo(text));
            // The options this line set (USERNAME) are in force for the request it sends
            if (result.mode) this.mode = { ...result.mode };
            for (const r of (result.before || [])) logLocal(r);
            for (const n of (result.notes || [])) putText(n, 'note');
            if (result.mode) this.mode = { ...result.mode };
            this._drawMark();
            this._drawSuggest();
            this._syncLog();
            // An echo in the framework console carries its mark, so the scene's log line reads as typed there
            const echo = before.prompt === 'msf' && !PROMPT_AT_START.test(text) ? `${promptMark(before, this.view || {})} ${text}` : text;
            if (this.ctx) this.ctx.perform(result.offer, lead ? '' : echo);
            this.focusPrompt();
            return;
        }

        put(this._echo(text));
        if (result.kind === 'message') {
            for (const n of (result.notes || [])) putText(n, 'note');
            for (const l of (result.lines || [])) putText(l);
        } else if (result.kind === 'local') {
            for (const r of (result.before || [])) logLocal(r);
            this._local(result, logLocal);
        }
        this._drawMark();
        this._drawSuggest();
        this._syncLog();
        if (focus) this.focusPrompt();
    }

    _local(result, logLocal) {
        switch (result.name) {
            case 'clear': this._clear(); return;
            case 'panels': this.ctx?.requestSkin('gui'); return;
            case 'exit':
                if (result.mode) this.mode = { ...result.mode };
                else this.ctx?.requestClose();
                return;
            case 'back':
                if (result.mode) this.mode = { ...result.mode };
                return;
            case 'msf.creds':
                logLocal(result);
                this._readCreds();
                return;
            default: logLocal(result);
        }
    }

    /** `creds`: after the loading line, the held passwords as the Captured passwords list has them, or what to do next. */
    async _readCreds() {
        const log = this._log(true);
        if (!log) return;
        let rows = null;
        try { rows = credsRows(await this.readCreds()); } catch (e) { rows = null; }
        const lines = credsListing(rows);
        const first = rows ? lines.length - rows.length : lines.length;
        lines.forEach((spans, i) => {
            if (!appendLine(log, spans)) return;
            const row = i >= first ? rows[i - first] : null;
            if (!row) return;
            const line = log.lines[log.lines.length - 1];
            const at = line.findIndex(s => s.text.trim() === MASKED_SECRET);
            if (at >= 0) SECRETS.set(line, { at, value: row.value });
        });
        if (this.root) this._syncLog();
    }

    /** `clear`: the screen empties; the log keeps its lines (a later skin switch draws from here on). */
    _clear() {
        const log = this._log(false);
        this._cleared = log && log.lines.length ? log.lines[log.lines.length - 1] : null;
        this.lines?.reset();
    }
}
