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
 *   holdsWin(findingId)          true: a Run that opens a session stays at the prompt (the scene opens no
 *                                desktop); lines typed before the refetch lands wait for it, so `sessions`
 *                                and `sessions -i <n>` see the new session.
 *   focusWin(findingId)          the refetch has landed: the waiting lines run, the prompt keeps the focus.
 *
 * One foreground command at a time, as a real terminal has: while a request this console sent is unanswered
 * (the promise `ctx.perform` returns has not settled), a typed line is echoed and waits, with the lines held
 * for a win, in one list; they run in order once the answer is printed.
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
    pendingKey, findFinding, parseUseTarget, techniqueList, openWho, isHostRow
} from './ops-model.js';
import {
    SWEEPING_TEXT, SCANNING_TEXT, CHECKING_TEXT, CONFIRMING_TEXT, USING_TEXT, UNPLUGGING_TEXT
} from './view-texts.js';
import { CONTROLS, runGoesOn, sessionLive } from './view-controls.js';
import { onPeople } from './attack-order.js';
import { parse, complete, shownLine, maskLine, hideTyped, numberedSessions, hostAddress, hostDnsName, playerWord, addressRecord, moduleOf, sessionNumberOf } from './terminal-grammar.js';
import {
    logFor, appendLine, markShell, localLines, withTyped, cleanText, STRIP_LABEL, STRIP_OPEN_LABEL, changeLineText, PROMPT_LABEL, PRACTICE_TEXT,
    emptyScanRepeat, scannedEmpty, onTough,
    startListed, addSwept, listingChanged, markListed, listedGame
} from './terminal-format.js';
import { createLineView } from './terminal-log-lines.js';
import { SUGGEST_BAR_ON, SUGGEST_MAX, SuggestBar, suggestions, shellSuggestions } from './terminal-suggest.js';
import { promptMark, creds as credsListing, MASKED_SECRET, rhostsPick, openLine } from './cli-gen/framework-console.js';
import { staysBehind, hidesAnswer } from './cli-gen/run-lands.js';
import * as shell from './cli-gen/session-shell.js';
import { systemOf, scanOf } from './cli-gen/session-fs.js';
import { macOf } from './cli-gen/host-address.js';
import { nowMs } from './terminal-clock.js';
import { createCrackRun } from './cracker-run.js';
import { Reveal } from './cli-gen/reveal.js';
import { planRange, rangeStep, rangeDone } from './cli-gen/range-scan.js';
import { MAX_FETCHES, itemKey } from './cli-gen/session-desktop.js';
import { fetchDesktopAnswer, noteDesktopRefused } from '../../utils/desktop-answer.js';
import { readInShell, warningUnanswered } from '../../utils/container-read.js';
import { lookOn, withLocal, addLocalOffers, isLocalOffer, performLocal, postLook, lookOf, lookedOf, localLinesOf, loadRecords, NO_SESSION_TEXT, watchSessionEnd } from './local-console.js';
import { LOOK_NOTE } from './cli-gen/local-look.js';

export const HISTORY_MAX = 50;
export const BACK_LABEL = 'Back to all commands';
export const KEYS_LABEL = 'Console keys';
// Read with the prompt by a screen reader: how the keys behave and how focus leaves the console
export const KEYS_HINT = 'Tab completes a command; at an empty prompt Tab moves on to the next control. Up and Down recall earlier lines. Escape closes the console.';
const KEY_ROW = Object.freeze([['tab', 'Tab'], ['up', 'Up'], ['ctrlc', 'Ctrl+C'], ['ctrlz', 'Ctrl+Z'], ['enter', 'Enter']]);
const BACK_MARK = 'Back';
export const STOP_LABEL = 'Stop';
/** The one answer to any line but `stop` typed while a run goes (`name`: the assistant's, else Hail Mary). */
export const runningNote = (name) => `${name || 'Hail Mary'} is working. Type stop or press Ctrl+C to end the run.`;
// An upright touch phone: the Commands button is a key of the key row and its list opens under the keys
const PHONE_UPRIGHT = '(max-width: 600px) and (min-height: 500.02px) and (pointer: coarse)';
// A touch phone on its side: too short for the Commands button to have a row of its own
const PHONE_SIDE = '(max-height: 500px) and (pointer: coarse)';
// No colon among the keys: it labels no list beside it
const STRIP_KEY_LABEL = 'Commands';
// A small screen (the stylesheet's rule for the open commands list): open, the list takes the log's place
export const SMALL_SCREEN_QUERY = '(max-width: 600px), (max-height: 600px)';
const PROMPT_AT_START = /^(\$|msf6?(?:\s*[a-z]*\(.*?\))?\s*>)(?:\s+|$)/i;
// A refetch that never calls focusWin (a failed request still does) cannot hold typed lines for longer than this
export const WIN_WAIT_MS = 8000;
// A request whose promise never settles cannot hold typed lines for longer than this
export const TYPEAHEAD_WAIT_MS = 15000;
// `help` and a command-name Tab wait this long at most to hear whether `records` is offered, then go on without it
export const RECORDS_CHECK_MS = 2000;
/** The answer, or a failed one after `ms`: a later answer changes nothing. */
const within = (ms, asked) => {
    let timer = null;
    const late = new Promise((done) => { timer = setTimeout(() => done({ ok: false, failed: true }), ms); });
    return Promise.race([asked, late]).finally(() => clearTimeout(timer));
};
// The width a second Tab lays its matches out in, as an 80-column terminal does
const TAB_COLUMNS = 80;

// The label a control wears while its request is out (the same words as the Panels)
const PENDING_LABELS = Object.freeze({
    sweep: SWEEPING_TEXT, scan: SCANNING_TEXT, check: CHECKING_TEXT, confirm: CONFIRMING_TEXT,
    use: USING_TEXT, unplug: UNPLUGGING_TEXT
});

// Our notes when the view no longer holds the session the shell is in (the note class, never the shell's own wording)
export const SHELL_GONE_TEXT = 'Session <n> is no longer open, so you are back at the msf prompt.';
// `exit` in a shell: the session stays open (our note, once per console), never the framework's "closed" line
export const SHELL_EXIT_TEXT = 'Session <n> is still open: sessions lists it, and sessions -i <n> opens a shell on it again.';
// Ctrl+C at the framework's prompt, as msfconsole answers it
export const MSF_INTERRUPT = "Interrupt: use the 'exit' command to quit";
const CLOSED_LINE = /Command shell session \d+ closed\./;
const EXIT_NOTED = new Set();
// Log keys that have shown the note under a second network card: once per console
const PIVOT_NOTED = new Set();
// Log keys that have shown the note about where the desktop is (after dir or ls): once per console
const DESK_NOTED = new Set();
// After `help` in an administrator session: the same line on every one, so it never tells which machine holds any
export const SHELL_ADMIN_HELP_TEXT = 'This is an administrator session: the machine\'s desktop (type desktop) also has the saved accounts screen.';
// The same on a NAS or door controller, where `desktop` in the shell opens nothing when no files are kept
export const SHELL_ADMIN_SCREENLESS_TEXT = 'This is an administrator session: for its saved accounts screen, type background, then desktop <n>.';
export const SHELL_KEPT_TEXT = 'Session <n> is not responding (its link is down), so you are back at the msf prompt. sessions -i <n> returns to the same place once it answers.';
// An answer a shell line asked for did not come (desktop list or look: no answer, an error, a wrong body): one plain line of ours
export const DESK_FAILED_TEXT = 'The answer did not arrive this time, so that line did not run. Press Up and Enter to try it again.';
// The machine refused the desktop list: the framework's closing line, then ours with the reason
export const DESK_CLOSED_LINE = '[*] <address> - Command shell session <n> closed.  Reason: Died';
export const DESK_CLOSED_TEXTS = Object.freeze({
    no_session: 'The machine holds no session <n> any more, so you are back at the msf prompt.',
    expired: 'The sign-in token behind session <n> ran out, so you are back at the msf prompt. Signing in again gives a new session.',
    off: 'The machine behind session <n> is switched off, so you are back at the msf prompt.',
    not_responding: SHELL_KEPT_TEXT,
    unreachable: 'The machine behind session <n> cannot be reached from here now, so you are back at the msf prompt.'
});
// A line typed in a shell and not run before the console closed or the shell ended (ours)
export const NOT_RUN_TEXT = 'Not run: <line>. Type it again.';

const isObj = (o) => o !== null && typeof o === 'object';
const freshMode = () => ({ prompt: 'shell', module: null, technique: null });
const span = (text, cls) => (cls ? { text: String(text), cls } : { text: String(text) });

let counter = 0;

// The session shells, for the life of the page: `<log key>|<number>` to `{ rowId, state, system, opened, since }`, and
// the log key to the number of the shell the console is in. The state is session-shell.js's own (opaque here).
const SHELLS = new Map();
const IN_SHELL = new Map();
// The log key to the framework's prompt (module, set values, listing) the shell was entered from: a remount while in
// a shell starts this renderer at `$`, and leaving the shell returns here
const SHELL_FROM = new Map();
const MAX_SHELLS = 64;
// Desktop files whose read has been applied this page: `<PC id>|<item key>`
const DESK_READ = new Set();
// The desktop fetches on their way, per desktop record (a fresh record on entering a shell starts with none)
const DESK_INFLIGHT = new WeakMap();
/** A session shell's desktop record: nothing fetched yet (session-shell.js reads it through its opts). */
// `asks`: an item whose interactionWarning is unanswered is left to the desktop, which asks it first
const freshDesk = () => ({ items: null, folders: new Map(), settled: false, asks: (item) => warningUnanswered(item) });
// Bumped when the desktop may have changed under a kept list (the desktop opened from a shell, a Terminal mounted): a
// shell whose record is older starts its next line with a fresh one. Files read stay credited (DESK_READ).
let deskGen = 0;

/** The desktop item a read key names (the key session-desktop.js gives it), on the desktop or in a fetched folder. */
function deskItem(desk, key) {
    const lists = [desk.items, ...[...desk.folders.values()].map(f => f?.items)];
    for (const list of lists) {
        if (!Array.isArray(list)) continue;
        const item = list.find(it => isObj(it) && itemKey(it) === key);
        if (item) return item;
    }
    return null;
}

// The log key to the framework's prompt a console was closed at (module and set values, never a secret's value),
// for the life of the page: a reopen starts there. The log itself goes when the console closes
// (network-view-minigame.js cleanup keeps it only through a handover), so only the prompt comes back.
const KEPT_MODES = new Map();
// The sessions each log has seen open, for the life of the page: log key to `{ open: Map(number -> { rowId, address }),
// said: Set('<row id>|<n>') }`. One that is gone gets the framework's closed line once, when a console is on screen.
const SEEN_SESSIONS = new Map();
// The framework's line for a session that ended with no reason in the data (ours never guesses one)
export const SESSION_CLOSED_LINE = '[*] <address> - Command shell session <n> closed.';
// Option names whose value is a secret (terminal-grammar.js masks the same names)
const SECRET_OPTION = /(pass|password|passwd|passphrase|secret|hash|ntlm|key|token|mysql_pwd)$/i;

/** A mode to keep past the console: the prompt, the module and the options that are not secrets. */
function keepableMode(mode) {
    if (!isObj(mode) || mode.prompt !== 'msf') return null;
    const opts = {};
    if (isObj(mode.opts)) for (const [k, v] of Object.entries(mode.opts)) if (typeof v === 'string' && !SECRET_OPTION.test(k)) opts[k] = v;
    const out = { ...mode, opts };
    // `extra` holds the names set that no module uses (their values are never kept there): a secret's name goes too
    if (isObj(mode.extra)) out.extra = Object.fromEntries(Object.entries(mode.extra).filter(([k]) => !SECRET_OPTION.test(k)).map(([k]) => [k, '']));
    return out;
}

/** `YYYY-MM-DD HH:MM:SS UTC` for the shell's clock; '' with no clock. */
function shellStamp(ms) {
    const d = new Date(ms);
    return Number.isFinite(d.getTime()) ? `${d.toISOString().slice(0, 19).replace('T', ' ')} UTC` : '';
}

/** The prefix length of the network a row is listed on (24 when the view names no range). */
function prefixOf(view, row) {
    const v = isObj(view) ? view : {};
    const rangeOf = (b) => String(b?.range ?? b?.cli?.range ?? '');
    const block = (Array.isArray(v.networks) ? v.networks : []).find(b => isObj(b) && Array.isArray(b.hosts) && b.hosts.some(h => h?.id === row?.id));
    const m = /\/(\d{1,2})\s*$/.exec(rangeOf(block || v.network));
    const n = m ? Number(m[1]) : 24;
    return n >= 8 && n <= 32 ? n : 24;
}

/** A shell state whose history (the `history` command, Up) holds typed lines only as the echo shows them. */
function keepMasked(state) {
    if (!isObj(state) || !Array.isArray(state.history)) return state;
    // A pasted tab is stored as U+FFFD, which hides the word break from the mask: read it as the space it was
    return { ...state, history: state.history.map(h => {
        const spaced = String(h).replace(/\uFFFD/g, ' ');
        const masked = maskLine(spaced);
        return masked === spaced ? h : masked;
    }) };
}

/** The prompt the console on this log was left at: 'msf', else null (the ordinary one, or a session's shell). */
export const keptPrompt = (key) => KEPT_MODES.get(key)?.prompt ?? null;

/** Drop every kept shell (tests). */
export function _resetShells() {
    SHELLS.clear();
    for (const key of IN_SHELL.keys()) markShell(key, null);
    IN_SHELL.clear();
    SHELL_FROM.clear();
    EXIT_NOTED.clear();
    PIVOT_NOTED.clear();
    DESK_NOTED.clear();
    DESK_READ.clear();
    KEPT_MODES.clear();
    SEEN_SESSIONS.clear();
}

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
/** No hash counter given: `creds` adds no line about held hashes. */
const noHashes = () => 0;

export class TerminalRenderer {
    /**
     * `options.readCreds()`: resolves to the Captured passwords rows, or throws. The scene passes the real request
     * (network-view-minigame.js), so this module reaches no server itself.
     * `options.heldHashes()`: how many captured password hashes the player holds and has not cracked (a count, never a
     * hash); `creds` says so under its list. The scene passes it; none, no such line.
     * `options.suggest` (tests): true or false overrides SUGGEST_BAR_ON for this renderer.
     * On Tough no chip is offered; only the answers to a question on screen (y, n) are.
     */
    constructor(options = {}) {
        this.options = options;
        this.readCreds = typeof options?.readCreds === 'function' ? options.readCreds : noReader;
        this.heldHashes = typeof options?.heldHashes === 'function' ? options.heldHashes : noHashes;
        this.suggestOn = typeof options?.suggest === 'boolean' ? options.suggest : SUGGEST_BAR_ON;
        this.suggest = null;
        this.root = null;
        this.ctx = null;
        this.view = null;
        this.offers = [];
        this.scene = {};
        this.mode = freshMode();
        this.folded = true; // layout C1: the log has the frame; the commands list is one toggle above it
        this._keyed = false; // a touch phone: Commands is one of the keys (_placeToggleWith)
        this._side = false; // that phone on its side
        this.lines = null; // the log's drawer and follow rule (terminal-log-lines.js)
        this.useStep = null;
        this.history = [];
        this.historyAt = null;
        this.draft = '';
        this._listeners = [];
        this._cleared = null;
        this._logKey = null;
        this._deskWait = null; // the shell line waiting for a desktop list: { n, rec, desk, text, secret, tries, hold }
        this._tabWait = null; // a Tab waiting for a desktop list: { before, rec }
        // { held: [typed lines, { open: n } or { press: offer }], busy: requests out, win: holdsWin until focusWin, timer }: while
        // set, a typed line waits (one list for a request out, a desktop list asked for and a session just granted)
        this._wait = null;
        this._releasing = false;
        this._releaseList = null; // the held lines a release is running through (a shell that closes drops the rest)
        this._landing = new Map(); // finding id to { rowId, late }: a run sent from here that will enter its session
        this._begunInShell = false; // the field held a shell line when the shell closed: the next Enter keeps it
        this._id = `network-term-${(counter += 1)}`;
        this.crack = null; // john at `$` (cracker-run.js), made when first typed
        // A scanner answer drawn at a pace: typed lines wait for it as they do for a request
        this._revealHold = null;
        this.reveal = new Reveal({ timers: options?.pace ?? null, onStep: () => this._syncLog(), onDone: () => this._revealDone() });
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
        // Whatever happened while the Terminal was away (a desktop used, a file taken) shows in the next list
        deskGen += 1;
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
        this.listEl = make('div', 'network-term-list', { id: `${this._id}-list` });
        this.stripEl.append(this.toggle, this.listEl);
        body.append(this.stripEl, this.logEl);

        this.form = make('form', 'network-term-form');
        this.label = make('label', 'network-term-label', { for: `${this._id}-input` });
        this.label.textContent = PROMPT_LABEL;
        const line = make('div', 'network-term-line');
        // The mark is hidden from the reading order but describes the prompt, so the shell's place and questions are heard
        this.markEl = make('span', 'network-term-mark prompt', { 'aria-hidden': 'true', id: `${this._id}-mark` });
        this.input = make('input', 'network-term-input', {
            type: 'text', id: `${this._id}-input`, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
            'aria-describedby': `${this._id}-mark ${this._id}-hint`
        });
        line.append(this.markEl, this.input);
        const hint = make('span', 'network-term-hint', { id: `${this._id}-hint` });
        hint.textContent = KEYS_HINT;
        // A question the shell asks (Ctrl+Z's "Background session 1? [y/N]") appears only as the prompt: said here
        this.statusEl = make('span', 'network-term-status', { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
        this.form.append(this.label, line, hint, this.statusEl);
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
        this._placeToggleWith(doc.defaultView?.matchMedia?.(PHONE_UPRIGHT), doc.defaultView?.matchMedia?.(PHONE_SIDE));
        this.lines = createLineView(this.logEl, { decorate: drawSecret });
        this._drawFold();
        // A keyboard coming up shrinks the log: keep the newest line in sight if it was
        const win = doc.defaultView;
        if (win?.addEventListener) this._on(win, 'resize', () => this._scrollLog());
        // iOS raises its keyboard without resizing the window
        if (win?.visualViewport?.addEventListener) this._on(win.visualViewport, 'resize', () => this._scrollLog());

        this._on(this.toggle, 'click', () => {
            this.fold(!this.folded);
            // Sideways, the prompt's focus keeps the list away (room for the keyboard), and iOS leaves it there on a tap
            if (this._side && !this.folded) this.input?.blur?.();
        });
        // On a small screen the open list hides the log: a command pressed in it folds the list, so its output is seen
        // (the Use picker's steps and its Back stay in the list)
        this._on(this.listEl, 'click', (e) => {
            const btn = e.target?.closest?.('button');
            if (!btn || btn.disabled || btn.classList.contains('network-term-back') || btn.getAttribute('data-action') === 'select-technique') return;
            this._foldIfSmall();
        });
        this._on(this.form, 'submit', (e) => { e.preventDefault(); this._foldIfSmall(); this._enter(); });
        this._on(this.input, 'keydown', (e) => this._onKey(e));
        // A soft keyboard may send no key: what it types while john runs is read and dropped
        this._on(this.input, 'input', () => {
            if (!this._cracking() || this.input.value === '') return;
            const typed = this.input.value.slice(-1);
            this.input.value = '';
            this.crack.key(typed);
        });
        this._on(this.input, 'input', () => { this._spaceForStats(); if (this.input.value !== this._tabAt) this._tabAt = null; this._tabAttr(); });
        // Ctrl+C away from the prompt stops a run (at the prompt _ctrl takes it first)
        this._on(doc, 'keydown', (e) => this._onCtrlC(e));
        // On a short screen the stylesheet hides the bars while the prompt has focus, so the log changes height
        this._on(this.input, 'focus', () => { if (this._side) this._foldIfSmall(); this._soft(this.input); this._scrollLog(); });
        this._on(this.input, 'blur', () => this._scrollLog());
        this._drawMark();
        this._tabAttr();
        try { window.pauseKeyboardInput?.(); } catch (e) { /* a page with no key pause has nothing to pause */ }
        this._focusAfterPress();
    }

    /**
     * On an upright touch phone the fold button is a key in Ctrl+Z's place, so it costs no row of its own, and the list opens
     * under the keys in place of the chips (network-term-keyed). On its side the button is a sixth key and the list takes the
     * log's place, as there is no room under the keys. The same button and the same `fold` everywhere.
     */
    _placeToggleWith(upright, sideways) {
        if (!upright) return;
        const place = () => {
            const inKeys = upright.matches === true;
            const side = this._side = !inKeys && sideways?.matches === true;
            this._keyed = inKeys || side;
            this.wrap?.classList.toggle('network-term-side', side);
            this.wrap?.classList.toggle('network-term-keyed', inKeys);
            this.toggle.className = `${this._keyed ? 'network-term-key' : 'minigame-button'} network-term-fold`;
            // The list opens beside its button: under the keys here, over the log elsewhere
            // Six keys do not fit a 320px screen at 44px each: upright, Ctrl+Z gives Commands its place (typing
            // `background` in a shell does the same)
            const ctrlz = this.keysEl.querySelector('[data-key="ctrlz"]');
            if (ctrlz) ctrlz.hidden = inKeys;
            if (inKeys) { this.keysEl.append(this.toggle); this.keysEl.after(this.stripEl); }
            else { if (side) this.keysEl.append(this.toggle); else this.stripEl.prepend(this.toggle); this.logEl.before(this.stripEl); }
            this._drawFold();
        };
        place();
        for (const query of [upright, sideways]) if (query?.addEventListener) this._on(query, 'change', place);
    }

    unmount() {
        this._revealHold = null;
        this.reveal.finish();
        for (const [el, name, fn] of this._listeners) el.removeEventListener(name, fn);
        this._listeners = [];
        this.crack?.dispose();
        this.crack = null;
        this.suggest?.destroy();
        this.suggest = null;
        this._closeRecords();
        this.ctx = null;
        // At the framework's prompt (not in a shell, which keeps its own): the next console on this log starts there
        if (typeof this._logKey === 'string' && this._logKey !== '' && !IN_SHELL.has(this._logKey)) {
            const kept = keepableMode(this.mode);
            if (kept) KEPT_MODES.set(this._logKey, kept);
            else KEPT_MODES.delete(this._logKey);
        }
        this._restored = false;
        this.mode = freshMode();
        this.useStep = null;
        this.draft = '';
        this.historyAt = null;
        this.lines?.destroy();
        this.lines = null;
        this._cleared = null;
        // A shell line waiting for a desktop list, then the lines held (echoed already): switched away before they ran,
        // each says so (the log outlives this renderer); a late answer finds no wait and does nothing.
        // A press that waited in the queue says so too, by the command it stood for
        this._dropDeskWait({ say: true });
        this._tabWait = null;
        this._landing.clear();
        this._noteNotRun(this._endWait().map(x => (typeof x === 'string' ? x : typeof x?.press?.command === 'string' ? x.press.command : null))
            .filter(x => typeof x === 'string' && x.trim() !== ''));
        this._begunInShell = false;
        if (this.wrap?.parentNode) this.wrap.parentNode.removeChild(this.wrap);
        this.wrap = null;
        this.root = null;
        this.stopBtn = null;
    }

    // ----- while a run goes (hail-runner.js) -----

    _running() { return this.scene?.hail?.running === true; }

    /** A tappable Stop above the prompt, there only while a run goes. */
    _drawStop() {
        if (!this._running() && !this._cracking()) { this.stopBtn?.remove(); this.stopBtn = null; return; }
        if (!this.stopBtn) {
            // A run's lines need the room on a phone: an open list folds as it starts
            this._foldIfSmall();
            const btn = this.root.ownerDocument.createElement('button');
            btn.type = 'button';
            btn.className = 'network-term-key network-term-stop';
            btn.textContent = STOP_LABEL;
            // The prompt keeps the focus, as with the key row
            btn.addEventListener('pointerdown', (e) => e.preventDefault());
            btn.addEventListener('mousedown', (e) => e.preventDefault());
            btn.addEventListener('click', (e) => { e.preventDefault(); if (this._cracking()) { this.crack.abort(); this._drawStop(); } else this.ctx?.stopRun(); this.focusPrompt(); });
            this.wrap.insertBefore(btn, this.form);
            this.stopBtn = btn;
        }
        this.stopBtn.disabled = this._cracking() ? false : this.scene.hail.stopped === true;
    }

    /** Ctrl+C stops the run. With text selected it is still the browser's copy. */
    _onCtrlC(e) {
        if (e.defaultPrevented || !(this._running() || this._cracking() || this.reveal.active || this.reveal.asked) || !e.ctrlKey || e.altKey || e.metaKey || String(e.key).toLowerCase() !== 'c') return;
        const i = this.input;
        const win = i?.ownerDocument?.defaultView;
        if ((i && i.selectionStart !== i.selectionEnd) || String(win?.getSelection?.() ?? '') !== '') return;
        e.preventDefault();
        if (!this._cracking() && !this._running() && (this.reveal.active || this.reveal.asked)) { this._interrupt(); return; }
        // As at the prompt: lines typed ahead are dropped with it. The Stop button only ends the run
        if (this._wait) this._wait.held = [];
        if (this._cracking()) this.crack.abort();
        else this.ctx?.stopRun();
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

    // ----- while john runs in the foreground (cracker-run.js) -----

    _cracking() { return this.crack?.holding() === true; }

    _crackLine(words) {
        this.crack ??= createCrackRun({
            ...this.options.crack,
            print: (lines) => {
                const log = this._log(true);
                if (log) for (const l of lines) appendLine(log, l);
                this._syncLog();
            },
            done: () => { this._drawStop(); this._release(); this._drawSuggest(); this._syncLog(); }
        });
        this.crack.run(words);
        this._drawStop();
    }

    /** A quick command tapped during a run: the note a typed line gets, and nothing else. Unplug still goes. */
    _heldByRun(offer) {
        if (this._cracking() && offer?.action !== 'unplug') { this.crack.key(); return true; }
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
        this.view = maskKinds(withLocal(this.fullView), this.scene?.kindShown);
        // Looking round: the PC's own findings take `check`, `use` and `run` like any other (local-console.js)
        this.sceneOffers = this.offers;
        this.offers = addLocalOffers(this.view, this.offers);
        if (!this.root || !this.wrap) return;
        if (this.view) startListed(this._log(true), this.view);
        this._restoreMode();
        this._noteEnded();
        if (this.useStep && !techniqueList(this.view).some(t => t.id === this.useStep)) this.useStep = null;
        this._checkShell();
        const active = this.root.ownerDocument.activeElement;
        const hadFocus = !!this.listEl.contains(active);
        const focusKey = hadFocus ? this._focusKey(active) : null;
        this._drawStrip();
        this._drawMark();
        // Before the chips: while an answer is being drawn they stay as they were
        this._takeReveal();
        this._drawSuggest();
        this._drawStop();
        // A run just over: what was held behind it goes now
        if (this._wait && !this._running()) this._release();
        this._syncLog();
        // The first fill is silent: the lines already on screen are not read out again after a switch or a return
        if (this.logEl.getAttribute('aria-live') !== 'polite') this.logEl.setAttribute('aria-live', 'polite');
        if (hadFocus) {
            // keep a keyboard user on the command they were on, when the redraw still has it
            const again = focusKey ? [...this.listEl.querySelectorAll('button')].find(b => !b.disabled && this._focusKey(b) === focusKey) : null;
            if (again && again.focus) { again.focus(); this._soft(this.input); } else this._focusAfterPress();
        }
    }

    /**
     * Once per mount, when the log key is known: the framework's prompt this console was last closed at. A module whose
     * finding or attack has gone comes back as the bare `msf >`; a session number no longer open is dropped.
     */
    _restoreMode() {
        if (this._restored) return;
        this._log(false);
        const key = this._logKey;
        if (typeof key !== 'string' || key === '') return;
        this._restored = true;
        // An answer written while no Terminal was up (a Panels scan, a console closed) is shown whole, not typed out
        const log = this._log(false);
        if (log) this.reveal.take(log, true);
        const kept = KEPT_MODES.get(key);
        KEPT_MODES.delete(key);
        if (!kept || IN_SHELL.has(key) || this.mode.prompt !== 'shell') return;
        let mode = { ...kept, opts: { ...(kept.opts || {}) } };
        let m = null;
        try { m = mode.module ? moduleOf(this.view || {}, mode) : null; } catch (e) { m = null; }
        if (mode.module && !m) mode = { ...mode, module: null, technique: null, session: null, opts: {} };
        if (mode.session != null) {
            let open = false;
            try { open = numberedSessions(this.view).some(x => String(x.number) === String(mode.session) && !x.kept); } catch (e) { open = false; }
            if (!open) mode = { ...mode, session: null };
        }
        this.mode = mode;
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
        if (offer?.action === 'sweep') addSwept(this._log(false), answer);
        // A Run's check that goes no further (refused, unanswered or a false finding) ends the step as a use's answer does
        if (offer?.action === 'use' || (offer?.action === 'confirm' && !runGoesOn(answer))) this.useStep = null;
        this.render(this.fullView, this.offers, this.scene);
        this._scrollLog();
        this._soft(this.input);
    }

    /**
     * A Run that opened a session (network-view-minigame.js handOverSession): the console stays at the prompt.
     * The session line and our note saying what to type are in the log already; until the refetch lands the
     * view may not list the session, so a line typed now waits for it rather than read "no session".
     */
    holdsWin() {
        const wait = this._waitNow();
        wait.win = true;
        this._armWait(wait, WIN_WAIT_MS);
        this._focusAfterPress();
        return true;
    }

    /** The refetch after a session grant has landed: run the lines typed meanwhile, in order, and keep the prompt's focus. */
    focusWin(findingId) {
        if (!this.root || !this.input) { this._endWait(); return false; }
        if (this._wait) this._wait.win = false;
        this._land(findingId);
        this._release();
        this._focusAfterPress();
        return true;
    }

    /**
     * A run sent from here has opened a session and the view lists it: entering it goes ahead of the lines typed
     * meanwhile, which are shown again under the session's prompt as they run. A session that cannot be entered
     * (not listed, or the wait gave up on it) leaves the player at msf with the line that says how.
     */
    _land(findingId) {
        const landing = this._landing.get(findingId);
        if (!landing) return;
        this._landing.delete(findingId);
        // Where the run's own lines said how to use it (entersByItself was false), there is nothing to add
        const can = this._canLand();
        if (!can && !landing.quiet) return;
        const e = this._sessionOn(landing.rowId);
        // One session is entered: a second run that answers meanwhile says how to use its own
        if (!can || !e || landing.late || this._wait?.held.some(x => x?.enter)) {
            const number = String(sessionNumberOf(this.view, landing.rowId));
            this._putLines([[span(openLine('', number, { prompt: 'msf' }), 'note')]]);
            return;
        }
        const wait = this._waitNow();
        wait.held.reecho = wait.held.filter(x => typeof x === 'string').length;
        wait.held.unshift({ enter: landing.rowId });
    }

    /** At the framework's prompt, with no run of attacks going: a new session may be entered. */
    _canLand() {
        return !!this.root && !this._running() && this._shellNumber() === null && this.mode?.prompt === 'msf';
    }

    /** The answering session on `rowId` as `sessions` lists it, else null. */
    _sessionOn(rowId) {
        try { return numberedSessions(this.view).find(x => x.row.id === rowId && !x.kept) || null; } catch (e) { return null; }
    }

    /** What `sessions -i <n>` does, for the session on `rowId`. */
    _enterRow(rowId) {
        const e = this._sessionOn(rowId);
        if (!e) return;
        this._enterShell({ number: e.number, rowId });
        this._drawMark();
        this._drawSuggest();
        this._syncLog();
    }

    /** The wait typed lines go into, made when first needed. */
    _waitNow() {
        if (!this._wait) this._wait = { held: [], busy: 0, win: false, timer: null };
        return this._wait;
    }

    /** (Re)start the wait's time limit: at the limit the lines run whatever is still out. */
    _armWait(wait, ms) {
        clearTimeout(wait.timer);
        wait.timer = setTimeout(() => {
            if (this._wait !== wait) return;
            // A desktop list still out at the limit: that line fails as an unanswered one does, then the rest run
            const desk = this._deskWait;
            if (desk && desk.hold === wait) {
                this._deskWait = null;
                // Trying again sends a new request; the hung one, should it answer, changes nothing
                this._deskForget(desk);
                const sh = this._shellNow();
                if (sh && sh.rec === desk.rec) this._deskFailed(sh, desk);
            }
            wait.busy = 0;
            wait.win = false;
            // The lines are about to run at msf: a session answering after this is not entered under them
            for (const landing of this._landing.values()) landing.late = true;
            this.focusWin();
        }, ms);
    }

    /** Stop waiting; the lines typed meanwhile. */
    _endWait() {
        const wait = this._wait;
        this._wait = null;
        if (!wait) return [];
        clearTimeout(wait.timer);
        return wait.held;
    }

    /** Nothing is out and no session is awaited: the held lines run in order (one that sends holds the rest again). */
    _release() {
        const wait = this._wait;
        // During a run the held lines and presses wait for its end (draw calls this again then), so none is refused and lost
        if (!wait || wait.busy > 0 || wait.win || this._running() || this._cracking()) return;
        const held = this._endWait();
        if (!held.length || !this.root || !this.input) return;
        const draft = this.input.value;
        this._releasing = true;
        this._releaseList = held;
        try {
            while (held.length) {
                const item = held.shift();
                if (typeof item === 'string') {
                    this.input.value = item;
                    // Typed before a session was entered: shown again under the prompt it now runs at
                    const again = held.reecho > 0;
                    if (again) held.reecho -= 1;
                    this._enter({ focus: false, echoed: !again });
                } else if (this._wait) this._wait.held.push(item);
                else if (item.range) this._rangeStep(item.range);
                else if (item.enter) this._enterRow(item.enter);
                else if (item.press) this._send(item.press, item.press.command ?? undefined);
                else this._openDesktop(item.open);
            }
        } finally {
            this._releasing = false;
            this._releaseList = null;
        }
        if (this.input) this.input.value = draft;
    }

    /** `nmap -sV <range>`: its start line, then the hosts' scans as held items, so typed lines stay behind them. */
    _startRange(result) {
        const plan = planRange(this.view, result.args);
        const log = this._log(true);
        if (!log) return;
        for (const text of [...(result.notes || []), ...(plan.note ? [plan.note] : [])]) appendLine(log, [span(text, 'note')]);
        if (plan.note) return;
        for (const l of plan.lines) appendLine(log, l);
        if (!plan.steps) return;
        const done = plan.steps[plan.steps.length - 1].done;
        done.after = log.lines[log.lines.length - 1];
        const items = plan.steps.map(step => ({ range: step }));
        // Typed ahead and released now: the steps go before whatever was typed after it
        if (this._releasing) this._releaseList.unshift(...items);
        else {
            this._waitNow().held.push(...items);
            this._release();
        }
    }

    /** One host of a range scan (a request, or its report from the view), or the closing line. */
    _rangeStep(step) {
        const log = this._log(true);
        if (!log) return;
        if (step.done) {
            for (const l of rangeDone(step.done, log.lines.slice(log.lines.indexOf(step.done.after) + 1))) appendLine(log, l);
        } else {
            const next = rangeStep(step, this.view, this.offers, log);
            for (const l of next.lines || []) appendLine(log, l);
            if (next.offer) {
                if (this.ctx) withTyped(next.offer, { ...step.typed, range: true }, () => this._send(next.offer, ''));
                this.reveal.range = { done: step.before, total: step.of };
                return;
            }
        }
        this._syncLog();
    }

    /** `ctx.perform`, and while the promise it returns is unsettled (a request out) typed lines wait. */
    _send(offer, echo, ...rest) {
        if (!this.ctx) return undefined;
        this.reveal.range = null; // a range step sets it again
        let out;
        const local = isLocalOffer(this.view, offer);
        // Ctrl+C on a scan still out: the typed lines stop waiting for it (`hold`, its wait; other requests still count)
        let hold = null;
        let stopped = false;
        // A request already out is turned away by the scene: it must not clear the first one's Ctrl+C
        const landed = this._pendingOf(offer) ? () => {} : this.reveal.sending(this._log(true), offer, () => {
            stopped = true;
            this._unbusy(hold);
        });
        // A use sent from the msf prompt without -z lands in the session it opens
        const mode = rest[0] ?? this.mode;
        let finding = null;
        // The scene reads the loaded module's SESSION again once a run's own check has answered
        if (offer?.action === 'use' && mode?.prompt === 'msf') rest = [mode];
        if (offer?.action === 'use' && !mode?.stays && mode?.prompt === 'msf' && this._canLand()) {
            const id = offer.ids?.findingId ?? parseUseTarget(offer.target)?.finding;
            const rowId = findFinding(this.view, id)?.row.id;
            if (rowId) {
                finding = id;
                const landing = { rowId, late: false, quiet: false }; // quiet: the run's lines left the hint out
                this._landing.set(id, landing);
                rest = [{ ...mode, enters: () => { const can = this._canLand(); landing.quiet ||= can; return can; } }];
            }
        }
        try { out = local ? this._sendLocal(offer, echo, rest[0] ?? this.mode) : this.ctx.perform(offer, echo, ...rest); } catch (e) { out = null; }
        if (!out || typeof out.then !== 'function') landed();
        if (out && typeof out.then === 'function') {
            Promise.resolve(out).then(landed, landed);
            const wait = this._waitNow();
            hold = wait;
            wait.busy += 1;
            if (!wait.win) this._armWait(wait, TYPEAHEAD_WAIT_MS);
            // Answered, refused or failed alike: the lines go on (a wait ended meanwhile is not this one)
            const done = () => {
                // Over with no session entered (refused, failed or another grant): nothing left to land
                if (finding !== null) this._landing.delete(finding);
                if (stopped || this._wait !== wait) return;
                wait.busy = Math.max(0, wait.busy - 1);
                this._release();
            };
            Promise.resolve(out).then(done, done);
        }
        return out;
    }

    /** A move on a PC's own finding: sent here with `pc`, not through the scene, which works from a foothold. */
    _sendLocal(offer, echo, mode = this.mode) {
        const log = this._log(true);
        const redraw = () => {
            if (!this.input) return;
            this.render(this.fullView, this.sceneOffers, this.scene);
        };
        // Taken now: the console may be unmounted by the time the answer comes
        const refetch = this.ctx?.refetch;
        return performLocal(offer, echo, {
            view: () => this.view, offers: () => this.offers, log, mode, kindShown: this.scene?.kindShown, refetch,
            changed: () => { redraw(); this._syncLog(); },
            // A session won: the same road the scene takes for its own runs (run-lands.js)
            won: () => { if (this.root) this.holdsWin(); },
            landed: (findingId) => this.focusWin(findingId)
        });
    }

    noteChange(scene, part) {
        if (scene) this.scene = scene;
        if (part === 'notice' || part === 'unplug') return;
        const log = this._log(true);
        // Only when a machine or network has come or gone: a finding or a session alone changes no listing
        const change = log ? listingChanged(log, this.view) : false;
        if (!change) return;
        let inSession = false;
        try { inSession = !!this._shellNow(); } catch (e) { inSession = false; }
        appendLine(log, [span(changeLineText(this.mode, inSession, change), 'note')]);
        this._syncLog();
    }

    testState() {
        return {
            skin: 'cli',
            log: (this.lines?.drawn() || []).map(spans => spans.map(s => s.text).join('')),
            folded: this.folded,
            mode: { ...this.mode },
            shell: this._shellNumber()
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
        this._takeReveal();
        const log = this._log(false);
        this.lines.draw(log ? this.reveal.visible(log) : [], this._cleared);
    }

    /** Start pacing a scanner answer that has just landed (not with reduced motion, nor during a run). */
    _takeReveal() {
        const log = this.lines ? this._log(false) : null;
        if (!log) return;
        // A player who has typed or tapped the next thing already is not kept waiting
        const still = this._running() || !!this._wait?.held.some(x => !x?.range)
            || !!this.root?.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        if (!this.reveal.take(log, still)) return;
        const wait = this._waitNow();
        wait.busy += 1;
        if (!wait.win) this._armWait(wait, TYPEAHEAD_WAIT_MS);
        this._revealHold = wait;
    }

    /** The reveal is over: draw the rest, then the lines typed meanwhile. */
    _revealDone() {
        const hold = this._revealHold;
        this._revealHold = null;
        this._syncLog();
        this._drawSuggest();
        this._scrollLog();
        if (!hold) return;
        this._unbusy(hold);
        this._release();
    }

    /** To the newest line, unless the player has scrolled up to read. */
    _scrollLog() {
        this.lines?.toNewest();
    }

    /** A key of the touch row, as the keyboard's own key. */
    _key(key) {
        if (!this.input) return;
        if (this._cracking() && key !== 'ctrlc') { this.crack.key(''); this.focusPrompt(); return; }
        if (key === 'tab') this._onKey({ key: 'Tab', shiftKey: false, preventDefault() {} });
        else if (key === 'up') this._walk(-1);
        else if (key === 'ctrlc') this._interrupt();
        else if (key === 'ctrlz') this._suspend();
        else this._enter();
        this.focusPrompt();
    }

    _drawSuggest() {
        // A new chip could name a port the report has not reached (_revealDone draws them)
        if (!this.suggest || this.reveal.active) return;
        let items = [];
        const tough = onTough();
        // In a session's shell the framework's commands would not run: the shell's own, and none while it asks a question
        if (this._shellNumber() !== null) {
            const sh = this._shellNow();
            const open = sh && parse(`desktop ${sh.n}`, this.offers, this.view, { ...this.mode, prompt: 'msf' }).kind === 'offer';
            // While it asks "Background session 1? [y/N]" the answers are the chips
            const asks = sh && isObj(sh.rec.state) && sh.rec.state.pending === 'background';
            let near = false;
            if (sh && !asks) { try { near = shell.hasNeighbours(sh.row, this.view, { addressRecord: addressRecord(this.view || {}) }); } catch (e) { near = false; } }
            this.suggest.update(!sh ? [] : asks ? [{ command: 'y' }, { command: 'n' }] : tough || sh.rec.state?.pending || this._deskWait ? [] : shellSuggestions(sh.rec.system, open, near));
            return;
        }
        if (tough) { this.suggest.update([]); return; }
        // No chip for a scan this console already knows finds nothing
        const log = this._log(false);
        const offers = (this.offers || []).filter(o => !(o?.action === 'scan' && scannedEmpty(log, o.ids?.hostId ?? o.target, this.view)));
        try { items = suggestions(this.view || {}, offers, this.mode); } catch (e) { items = []; }
        const won = this._wonSession();
        if (won !== null) {
            const line = `sessions -i ${won}`;
            items = [{ command: line }, ...items.filter(x => x.command !== line)].slice(0, SUGGEST_MAX);
        }
        this.suggest.update(items);
    }

    /** At msf with a module loaded: the number of a live session on that module's machine (the win it just had), or null. */
    _wonSession() {
        // (with RHOSTS unset the module has no target yet, so no win of its own: the chips are the targets to set)
        if (this.mode?.prompt !== 'msf' || !this.mode.module || this.mode.opts?.RHOSTS === '') return null;
        try {
            const m = moduleOf(this.view || {}, this.mode);
            const row = m ? findFinding(this.view, m.findingId)?.row : null;
            if (!row?.id) return null;
            const e = numberedSessions(this.view).find(x => !x.kept && x.row?.id === row.id);
            return e ? e.number : null;
        } catch (e) { return null; }
    }

    /** A chip is a whole command: a tap runs it. */
    _pickSuggestion(item) {
        if (!this.input || !item || typeof item.command !== 'string') return;
        this._foldIfSmall();
        this.input.value = item.command;
        // A start of a line (`type `): it waits in the prompt for the name, the keyboard up to type it
        if (item.fill) { this._tabAttr(); this.focusPrompt(); this.input.setSelectionRange?.(item.command.length, item.command.length); return; }
        this._tabAttr();
        this._enter({ focus: !this._touch() });
    }

    /** On a touch screen, focusing the prompt raises the keyboard over the output: a press leaves focus alone there. */
    _touch() {
        return !!this.input?.ownerDocument?.defaultView?.matchMedia?.('(pointer: coarse)')?.matches;
    }

    _focusAfterPress() {
        if (!this._touch()) this.focusPrompt();
    }

    /** The status line a screen reader speaks (only a shell's question goes there). */
    _say(text) {
        if (this.statusEl && this.statusEl.textContent !== text) this.statusEl.textContent = text;
    }

    _drawMark() {
        if (!this.markEl) return;
        let mark;
        const sh = this._shellNow();
        if (sh) {
            try { mark = shell.promptFor(sh.row, sh.rec.state, this.view, this._shellOpts(sh)); } catch (e) { mark = '$'; }
            this.markEl.textContent = cleanText(mark);
            this._say(isObj(sh.rec.state) && sh.rec.state.pending ? cleanText(mark) : '');
            return;
        }
        this._say('');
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
        this._drawFold();
        if (this.useStep) { this._drawUseStrip(); return; }
        for (const offer of this.offers) {
            if (offer.action === 'use') continue;
            list.appendChild(this._quick(offer));
        }
        // A card only for people (e.g. impersonating someone) is not offered on a machine (terminal-grammar.js
        // does the same), unless the server's own fits list names it there. Typed commands are unchanged
        for (const t of techniqueList(this.view)) {
            if (onPeople(this.view, t.id) && !this._machineUses(t.id).length) continue;
            list.appendChild(this._techniqueButton(t));
        }
    }

    /** The Use offers for a held card the strip shows: all of them, or for a card only for people those the server's fits list names. */
    _machineUses(techniqueId) {
        const uses = this.offers.filter(o => o.action === 'use' && o.ids?.techniqueId === techniqueId);
        if (!onPeople(this.view, techniqueId)) return uses;
        return uses.filter(o => {
            const fits = findFinding(this.view, o.ids.findingId)?.finding?.fits;
            return Array.isArray(fits) && fits.includes(techniqueId);
        });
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
        let place = '';
        switch (offer.action) {
            case 'sweep': set('data-network-id', ids.networkId); break;
            case 'scan': case 'sign-in': set('data-host-id', ids.hostId); break;
            case 'check': set('data-host-id', ids.hostId); set('data-service', ids.service); break;
            case 'confirm': {
                const hit = findFinding(this.view, ids.findingId);
                set('data-host-id', hit?.row?.id ?? hit?.finding?.hostId);
                set('data-service', hit?.finding?.service);
                set('data-finding', hit?.finding?.alias);
                // The button names the machine and service, as a Use button does, never the finding's id
                place = this._confirmPlace(offer, hit);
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
        if (place && !busy) btn.append(' ', this._placeSpan(doc, place));
        // A confirm with no module would show the game verb and the finding's id: the place above says it instead
        const idCommand = offer.action === 'confirm' && !/^msf /.test(String(offer.command ?? ''));
        if (typeof offer.command === 'string' && offer.command !== '' && !idCommand) {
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
        // Where it can be used: one machine by name (and service when there is one place), several by their number
        const where = this._techniquePlaces(t.id);
        if (where) btn.append(' ', this._placeSpan(doc, where));
        btn.addEventListener('click', (e) => { e.preventDefault(); this._pickTechnique(t.id); });
        wrap.appendChild(btn);
        return wrap;
    }

    /** Where a finding is, as a button says it: the machine and its service, never our own id for the finding. */
    _placeOf(hit) {
        const row = hit?.row;
        const service = (Array.isArray(row?.services) ? row.services : []).find(s => s?.name === hit?.finding?.service);
        return [row?.name ?? hostDnsName(this.view || {}, row), service?.label ?? service?.name ?? hit?.finding?.service]
            .filter(x => typeof x === 'string' && x !== '').join(': ');
    }

    /** A button's place, in a span of its own beside the label: "(BACKUP-PC: smb)". */
    _placeSpan(doc, text) {
        const el = doc.createElement('span');
        el.className = 'network-term-quick-place';
        el.textContent = `(${cleanText(text)})`;
        return el;
    }

    /** A confirm button's place; two findings in one place are told apart as the Use strip does ("1 of 2"). */
    _confirmPlace(offer, hit) {
        const place = this._placeOf(hit);
        if (!place) return '';
        const confirms = this.offers.filter(o => o.action === 'confirm' && o.ids?.findingId);
        const places = confirms.map(o => this._placeOf(findFinding(this.view, o.ids.findingId)));
        const same = places.filter(p => p === place).length;
        if (same < 2) return place;
        const at = confirms.findIndex(o => o === offer || o.ids.findingId === offer.ids?.findingId);
        return `${place} (${places.slice(0, at + 1).filter(p => p === place).length} of ${same})`;
    }

    /** Where a held attack can be used now: the one place, the one machine, or how many machines; '' for none. */
    _techniquePlaces(techniqueId) {
        const hits = this._machineUses(techniqueId)
            .map(o => findFinding(this.view, o.ids.findingId)).filter(h => h?.row);
        const places = [...new Set(hits.map(h => this._placeOf(h)).filter(Boolean))];
        const rows = [...new Set(hits.map(h => h.row))];
        if (places.length === 1) return places[0];
        if (rows.length === 1) return this._placeOf({ row: rows[0], finding: {} });
        return rows.length > 1 ? `${rows.length} machines` : '';
    }

    _drawUseStrip() {
        const doc = this.root.ownerDocument;
        const list = this.listEl;
        const uses = this._machineUses(this.useStep);
        const places = uses.map(o => this._placeOf(findFinding(this.view, o.ids.findingId)));
        for (const [i, offer] of uses.entries()) {
            const hit = findFinding(this.view, offer.ids.findingId);
            const same = places.filter(p => p === places[i]).length;
            const place = same > 1 ? `${places[i]} (${places.slice(0, i + 1).filter(p => p === places[i]).length} of ${same})` : places[i];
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
            text.textContent = cleanText(busy ? USING_TEXT : place);
            btn.appendChild(text);
            if (busy) btn.disabled = true;
            else btn.addEventListener('click', (e) => { e.preventDefault(); this._pressUse(offer); });
            wrap.appendChild(btn);
            list.appendChild(wrap);
        }
        // While a use is out the strip shows only what the Panels show (the pending label); the way back returns with the answer.
        // Back comes after the targets, so the first thing under a thumb is a target
        if (!uses.some(o => this._pendingOf(o))) {
            const back = this._button(doc, 'network-term-back');
            back.setAttribute('aria-label', BACK_LABEL);
            back.textContent = BACK_MARK;
            back.addEventListener('click', (e) => { e.preventDefault(); this._backToList(); });
            list.appendChild(back);
        }
    }

    // -----------------------------------------------------------------------------------------
    // Presses
    // -----------------------------------------------------------------------------------------

    _press(offer) {
        this.lines?.follow();
        if (!this.ctx || this._heldByRun(offer)) return;
        // A press during a reveal draws the rest of it at once.
        // Behind typed lines that wait, a press waits at the end of their queue; with none, it goes at once.
        // A press already waiting (queued, or out and not yet answered) is not queued again: a double tap sends once.
        // Unplug never waits, as it doesn't for a run: it takes the cable out now
        if (offer.action !== 'unplug') this.reveal.finish();
        if (offer.action !== 'unplug' && this._wait?.held.length && !this._releasing) {
            if (!this._pressWaiting(offer)) this._wait.held.push({ press: offer });
        } else this._send(offer, offer.command ?? undefined);
        this._focusAfterPress();
    }

    /** The same action on the same target is out, or already in the queue. Typed lines are not compared: they may repeat. */
    _pressWaiting(offer) {
        if (this._pendingOf(offer)) return true;
        const key = pendingKey(offer.action, offer.target);
        return (this._wait?.held || []).some(x => x && typeof x === 'object' && x.press
            && x.press.action === offer.action && pendingKey(x.press.action, x.press.target) === key);
    }

    _pickTechnique(id) {
        if (this._heldByRun()) return;
        this.useStep = id;
        this._drawStrip();
        this._focusAfterPress();
    }

    _backToList() {
        this.useStep = null;
        this._drawStrip();
        this._focusAfterPress();
    }

    _pressUse(offer) {
        this.lines?.follow();
        if (!this.ctx || this._heldByRun(offer)) return;
        // The strip stays on the findings while the request is out, so the held one wears "Using..."; the answer ends the step
        this.reveal.finish();
        this.input.value = '';
        this._tabAttr();
        this._send(offer, offer.command ?? undefined);
        // A press the scene did not hold (a refused one) ends the step now; a held one ends with its answer (showResult)
        // On an untested finding what is held first is the check: the step stays so the attack after it wears "Using..."
        const testing = this.offers.some(o => o.action === 'confirm' && o.target === offer.ids?.findingId && this._pendingOf(o));
        if (!testing && !this._pendingOf(offer)) { this.useStep = null; this._drawStrip(); }
        this._focusAfterPress();
    }

    /** Fold or open the quick commands, by the `hidden` attribute alone. */
    fold(folded) {
        this.folded = folded === true;
        this._drawFold();
    }

    /** A small screen: fold the open list, so the log it covers comes back. */
    _foldIfSmall() {
        if (this.folded) return;
        let small = false;
        try { small = !!this.root?.ownerDocument?.defaultView?.matchMedia?.(SMALL_SCREEN_QUERY)?.matches; } catch (e) { small = false; }
        if (small) this.fold(true);
    }

    _drawFold() {
        if (this.listEl) this.listEl.hidden = this.folded;
        // The stylesheet lets the open list take the log's place on a small screen
        this.wrap?.classList.toggle('network-term-open', !this.folded);
        if (!this.toggle) return;
        this.toggle.setAttribute('aria-expanded', this.folded ? 'false' : 'true');
        // Among the keys the label stays one word; aria-expanded says whether it is open
        this.toggle.textContent = this._keyed ? STRIP_KEY_LABEL : this.folded ? STRIP_LABEL : STRIP_OPEN_LABEL;
    }

    // -----------------------------------------------------------------------------------------
    // The prompt
    // -----------------------------------------------------------------------------------------

    _tabAttr() {
        if (!this.input) return;
        if (this.input.value !== '') this.input.setAttribute('data-own-tab-cycle', '');
        else {
            this.input.removeAttribute('data-own-tab-cycle');
            if (!this._releasing) this._begunInShell = false;
        }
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
        // An input method is composing: its keys are its own (Up, Tab and Ctrl pick and confirm there)
        if (e.isComposing || e.keyCode === 229) return;
        // While john runs, a key is q or a status request. Tab, Escape and the browser's own chords keep their use
        if (this._cracking() && !e.ctrlKey && !e.metaKey && !e.altKey && (String(e.key).length === 1 || /^(Enter|Arrow|Backspace)/.test(e.key))) {
            e.preventDefault();
            this.crack.key(e.key);
            return;
        }
        // Space on an empty prompt while a scan is drawn: nmap's status line (Enter's is in _enter)
        if (e.key === ' ' && this.reveal.active && this.input.value === '' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            this.reveal.stats();
            return;
        }
        if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && this._ctrl(String(e.key || '').toLowerCase(), e)) return;
        if (e.key === 'ArrowUp') { e.preventDefault(); this._walk(-1); return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); this._walk(1); return; }
        if (e.key === 'Tab' && this.input.value !== '' && !e.shiftKey) {
            e.preventDefault();
            this._tab(this.input.value, 0);
        }
    }

    /**
     * Tab on `before`. In a session shell, a path into a desktop folder not yet fetched asks for it first: the answer
     * is stored and Tab completes then, unless the line has changed or the shell has gone meanwhile.
     */
    _tab(before, tries) {
        // Completing a command's name on an admin session: ask first whether this desk offers `records`
        const now0 = tries === 0 ? this._shellNow() : null;
        const check = !!now0 && this._mayHaveRecords(now0) && !(isObj(now0.rec.state) && now0.rec.state.pending)
            && !/\s/.test(before.split(/[;|&]/).pop().trimStart());
        const out = check ? { action: 'request', request: { kind: 'records-check' } } : this._complete(before, tries >= MAX_FETCHES);
        if (out && out.action === 'request') {
            const sh = this._shellNow();
            if (!sh) return;
            const wait = { before, rec: sh.rec };
            this._tabWait = wait;
            this._deskFetch(sh, out.request).then((answer) => {
                if (this._tabWait !== wait) return;
                this._tabWait = null;
                const now = this._shellNow();
                if (!this.input || !now || now.rec !== wait.rec || this.input.value !== before) return;
                // A refused desktop is said when a line runs; Tab only rings
                if (!this._deskStore(now, out.request, answer)) return;
                this._tab(before, tries + 1);
            });
            return;
        }
        this._tabWait = null;
        this.input.value = cleanText(out.completed);
        const stuck = this.input.value === before && Array.isArray(out.matches) && out.matches.length > 1;
        // As a shell does: the first Tab that adds nothing rings; the second lists the matches in columns
        if (stuck && this._tabAt === before) this._listMatches(before, out.matches);
        this._tabAt = stuck ? before : null;
        this._tabAttr();
    }

    /** The matches under an echo of the line, in columns filled downwards; a held Tab writes them once. */
    _listMatches(line, matches) {
        const log = this._log(true);
        if (!log) return;
        const names = matches.map(m => cleanText(String(m)));
        const key = `${line}\u0000${names.join('\u0000')}`;
        if (this._listed?.key === key && this._listed.at === log.lines.length) return;
        let mark = '$';
        const sh = this._shellNow();
        try { mark = sh ? shell.promptFor(sh.row, sh.rec.state, this.view, this._shellOpts(sh)) : promptMark(this.mode, this.view || {}); } catch (e) { mark = '$'; }
        appendLine(log, [span(`${cleanText(mark)} `, 'prompt'), span(cleanText(shownLine(line)))]);
        const width = Math.min(TAB_COLUMNS, Math.max(...names.map(n => n.length)) + 2);
        const cols = Math.max(1, Math.floor(TAB_COLUMNS / width));
        const rows = Math.ceil(names.length / cols);
        for (let r = 0; r < rows; r++) {
            const cells = [];
            for (let c = 0; c < cols; c++) {
                const i = r + c * rows;
                if (i < names.length) cells.push(i + rows < names.length && c < cols - 1 ? { text: names[i], w: width } : { text: names[i] });
            }
            appendLine(log, cells);
        }
        this._listed = { key, at: log.lines.length };
        this._syncLog();
    }

    /** `sessions -i ` at the framework's prompt completes the numbers `sessions` lists (open ones only). */
    _sessionNumbers(line) {
        if (this._shellNow() || this.mode?.prompt === 'shell') return null;
        const m = /^(\s*sessions\s+-i\s+)(\d*)$/.exec(line);
        if (!m) return null;
        let nums = [];
        try { nums = numberedSessions(this.view).filter(x => !x.kept).map(x => String(x.number)); } catch (e) { nums = []; }
        const matches = nums.filter(n => n.startsWith(m[2]));
        if (matches.length === 1) return { completed: `${m[1]}${matches[0]} `, matches };
        return { completed: line, matches };
    }

    /**
     * The terminal's Ctrl keys; true when taken. Ctrl+W, T, N and R stay the browser's (a player needs them), so
     * there is no delete-word key. A selection always wins over Ctrl+C: the copy happens.
     */
    _ctrl(k, e) {
        const input = this.input;
        const len = input.value.length;
        const place = (at) => { try { input.setSelectionRange(at, at); } catch (err) { /* no caret to move */ } };
        switch (k) {
        case 'c':
            if (this._selected()) return false;
            e.preventDefault(); this._interrupt(); return true;
        case 'z':
            // Only a shell has a job to suspend; elsewhere Ctrl+Z is the field's undo
            if (!this._shellNow()) return false;
            e.preventDefault(); this._suspend(); return true;
        case 'l': e.preventDefault(); this._clear(); this._syncLog(); return true;
        case 'u': {
            e.preventDefault();
            const at = Number.isInteger(input.selectionStart) ? input.selectionStart : len;
            input.value = input.value.slice(at);
            place(0);
            this._tabAttr();
            return true;
        }
        case 'a': e.preventDefault(); place(0); return true;
        case 'e': e.preventDefault(); place(len); return true;
        case 'd': {
            // End of input at an empty shell prompt leaves the shell, as `exit` does
            if (this._shellNumber() !== null) {
                // Always taken, so the browser's bookmark box never opens over a shell
                e.preventDefault();
                const sh = this._shellNow();
                if (input.value !== '' || !sh || (isObj(sh.rec.state) && sh.rec.state.pending)) return true;
                input.value = 'exit';
                this._enter();
                return true;
            }
            // At `$` and the framework's prompt it never reaches the browser: at an empty msf prompt it is `exit`
            // there; at `$`, or with text in the field, nothing happens
            e.preventDefault();
            if (input.value === '' && this.mode?.prompt && this.mode.prompt !== 'shell') {
                input.value = 'exit';
                this._enter();
            }
            return true;
        }
        default: return false;
        }
    }

    /** Text selected in the prompt or on the page. */
    _selected() {
        const s = this.input?.selectionStart;
        const end = this.input?.selectionEnd;
        if (Number.isInteger(s) && Number.isInteger(end) && s !== end) return true;
        try { return String(this.input?.ownerDocument?.defaultView?.getSelection?.() ?? '').length > 0; } catch (e) { return false; }
    }

    /** Ctrl+C: the line is dropped with `^C`; at msf the framework's interrupt line; a shell's question is dropped. */
    _interrupt() {
        if (!this.input) return;
        // Lines typed ahead are dropped, as a terminal drops them; the request out goes on and is not said to stop
        // A won session about to be entered is not a typed line: it stays
        if (this._wait) this._wait.held = this._wait.held.filter(x => x?.enter);
        if (this._cracking()) { this.input.value = ''; this._tabAttr(); this.crack.abort(); return; }
        const text = this.input.value;
        // A scan asked for or still being drawn stops where it is, as nmap does: `^C` and nothing more
        if (!this._running() && (this.reveal.active || this.reveal.asked)) {
            this.input.value = '';
            this._tabAttr();
            this.historyAt = null;
            this.draft = '';
            this.lines?.follow();
            const scanLog = this._log(true);
            this.reveal.stopAsked();
            this.reveal.cancel();
            if (scanLog) appendLine(scanLog, [span('^C')]);
            this._syncLog();
            this._release();
            return;
        }
        this.input.value = '';
        this._tabAttr();
        this.historyAt = null;
        this.draft = '';
        this.lines?.follow();
        const log = this._log(true);
        const sh = this._shellNow();
        if (sh && this._deskWait) {
            // The line waiting for a desktop list stops, as a running command does: `^C` and the prompt; lines typed
            // behind it go with it. Its answer, when it comes, changes nothing.
            const wait = this._deskWait;
            this._dropDeskWait();
            if (!wait.secret) this._rememberShell(sh, wait.text);
            if (log) appendLine(log, [span('^C')]);
            // Nothing held is left (dropped above): the wait ends unless another request is out
            this._release();
            this._drawMark();
            this._drawSuggest();
            this._syncLog();
            return;
        }
        if (sh) {
            const secret = hidesAnswer(sh.rec.state, text);
            let mark = '$';
            try { mark = shell.promptFor(sh.row, sh.rec.state, this.view, this._shellOpts(sh)); } catch (e) { mark = '$'; }
            if (log) appendLine(log, secret ? [span(`${mark} `, 'prompt'), span('^C')] : [span(`${mark} `, 'prompt'), span(`${shownLine(text)}^C`)]);
            if (sh.rec.state?.pending) sh.rec.state = { ...sh.rec.state, pending: null };
        } else if (log) {
            const echo = this._echo(shownLine(text));
            echo[echo.length - 1] = span(`${echo[echo.length - 1].text}^C`);
            appendLine(log, echo);
            if (this.mode?.prompt && this.mode.prompt !== 'shell') appendLine(log, [span(MSF_INTERRUPT)]);
        }
        this._drawMark();
        this._syncLog();
        // Ctrl+C (the key, the touch key or the keyboard's) also ends a run
        if (this._running()) this.ctx?.stopRun();
    }

    /** Ctrl+Z in a session's shell asks to background it (the shell's own question); elsewhere it does nothing. */
    _suspend() {
        if (!this.input) return;
        const sh = this._shellNow();
        if (!sh || (isObj(sh.rec.state) && sh.rec.state.pending) || this._deskWait) return;
        const opts = this._shellOpts(sh);
        let mark = '$';
        try { mark = shell.promptFor(sh.row, sh.rec.state, this.view, opts); } catch (e) { mark = '$'; }
        let out;
        try { out = shell.suspend(sh.rec.state, sh.row, this.view, opts); } catch (e) { return; }
        const text = this.input.value;
        this.input.value = '';
        this._tabAttr();
        this.historyAt = null;
        this.draft = '';
        this.lines?.follow();
        const log = this._log(true);
        if (log) appendLine(log, [span(`${mark} `, 'prompt'), span(`${shownLine(text)}^Z`)]);
        sh.rec.state = out.state;
        this._putLines(out.lines);
        this._drawMark();
        this._syncLog();
    }

    /** What Tab makes of the line: the shell's completion in a session, else the grammar's. */
    _complete(line, settled = false) {
        const sh = this._shellNow();
        const numbers = this._sessionNumbers(line);
        if (numbers) return numbers;
        if (!sh) return complete(line, this.offers, this.view, this.mode);
        try { return shell.complete(line, sh.rec.state, sh.row, this.view, this._shellOpts(sh, settled)); } catch (e) { return { completed: line, matches: [] }; }
    }

    /** The lines Up and Down walk: the shell's own history in a session, else the console's. */
    _historyNow() {
        const sh = this._shellNow();
        if (!sh) return this.history;
        return Array.isArray(sh.rec.state?.history) ? sh.rec.state.history : [];
    }

    /** Up (-1) and down (1) through the history; down past the newest restores what was being typed. */
    _walk(step) {
        const history = this._historyNow();
        if (history !== this._walking) { this._walking = history; this.historyAt = null; }
        if (!history.length) return;
        if (this.historyAt === null) {
            if (step > 0) return;
            this.draft = this.input.value;
            this.historyAt = history.length - 1;
        } else {
            const next = this.historyAt + step;
            if (next < 0) return;
            if (next >= history.length) {
                this.historyAt = null;
                this.input.value = this.draft;
                this._tabAttr();
                return;
            }
            this.historyAt = next;
        }
        this.input.value = history[this.historyAt];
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

    /** A touch keyboard's Space arrives as `input` alone: on an empty prompt it asks for Stats and is not kept. */
    _spaceForStats() {
        if (!this.reveal.active || this.input.value !== ' ') return;
        this.input.value = '';
        this.reveal.stats();
    }

    /**
     * Enter: an empty prompt does nothing; otherwise the line is read and acted on. `echoed`: the line was held for
     * a win and is in the log already.
     */
    _enter({ focus = true, echoed = false } = {}) {
        // During a run a new line goes no further (a blank one does nothing, as ever); a held line waits for the run's end (_release)
        if (this._running() && this.input.value.trim() !== '') { this._enterWhileRunning(this.input.value); if (focus) this.focusPrompt(); return; }
        // john holds the prompt: a line held from before waits for it; Enter is a key like any other
        if (this._cracking()) {
            if (echoed) { this._waitNow().held.push(this.input.value); return; }
            const key = this.input.value;
            this.input.value = '';
            this._tabAttr();
            this.crack.key(key);
            if (focus) this.focusPrompt();
            return;
        }
        // A scan being drawn: a blank Enter asks for Stats; a command draws the rest at once and then runs
        if (this.reveal.active && !echoed) {
            if (this.input.value.trim() === '') { this.reveal.stats(); return; }
            this.reveal.finish();
        }
        const text = this.input.value;
        // A shell never needs a session just granted: its lines run now, under its own prompt, while a win is awaited too
        if (this._shellNumber() !== null) { this._shellLine(text, { focus, echoed }); return; }
        // A line begun in a shell that has since closed was never meant for msf: it stays in the field, unrun
        if (!echoed && this._begunInShell) {
            this._begunInShell = false;
            if (text.trim() !== '') { if (focus) this.focusPrompt(); return; }
        }
        if (text.trim() === '') return;
        // What is shown and remembered; the line itself runs as typed
        const shown = shownLine(text);
        // One command at a time: while a request is out, or a session just granted is not yet in the view, the line
        // waits and runs once that is over (_release); a held line run again and held again is not echoed twice
        if (this._wait) {
            this._wait.held.push(text);
            this.input.value = '';
            this._tabAttr();
            const held = this._log(true);
            if (held && !echoed) appendLine(held, this._echo(shown));
            this.lines?.follow();
            this._syncLog();
            return;
        }
        this._remember(shown);
        this.lines?.follow(); // a line just sent: show what comes of it
        this.input.value = '';
        this._tabAttr();
        const log = this._log(true);
        // A host this console has seen answer "nothing to scan" prints its report again and sends nothing
        const result = emptyScanRepeat(log, parse(text, this.offers, this.view, this.mode), text, this.view);
        const before = this.mode;
        const put = (spans) => { if (log) appendLine(log, spans); };
        const putText = (t, cls) => put([span(t, cls)]);
        const logLocal = (r) => {
            if (r.name === 'crack.console') { this._crackLine(r.args.words); return; }
            if (r.mode) this.mode = { ...r.mode };
            for (const l of localLines(r, this.view, this.mode, this.scene)) put(l);
        };

        if (result.kind === 'offer') {
            // A line with earlier local output: the echo comes first, so the scene is handed an empty echo
            const lead = (result.before && result.before.length) || (result.notes && result.notes.length);
            if (lead && !echoed) put(this._echo(shown));
            // The options this line set (USERNAME) are in force for the request it sends
            if (result.mode) this.mode = { ...result.mode };
            for (const r of (result.before || [])) logLocal(r);
            for (const n of (result.notes || [])) putText(n, 'note');
            if (result.mode) this.mode = { ...result.mode };
            this._drawMark();
            this._drawSuggest();
            this._syncLog();
            // An echo in the framework console carries its mark, so the scene's log line reads as typed there
            const echo = before.prompt === 'msf' && !PROMPT_AT_START.test(text) ? `${promptMark(before, this.view || {})} ${shown}` : shown;
            // The typed -p list and version choice reach the scanner's lines (recordSent runs before perform's first wait)
            const sendMode = staysBehind(text) ? { ...(result.sendMode || this.mode), stays: true } : result.sendMode;
            if (this.ctx) withTyped(result.offer, result.typed, () => this._send(result.offer, lead || echoed ? '' : echo,
                ...(sendMode ? [sendMode] : [])));
            if (focus) this.focusPrompt();
            return;
        }

        if (!echoed) put(this._echo(shown));
        if (result.kind === 'message') {
            for (const r of (result.before || [])) logLocal(r);
            for (const n of (result.notes || [])) putText(n, 'note');
            // The framework's own error lines read as errors; our notes follow the real line
            for (const l of (result.lines || [])) putText(l, String(l).startsWith('[-] ') ? 'bad' : undefined);
            for (const n of (result.after || [])) putText(n, 'note');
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
            case 'nmap.range':
                this._startRange(result);
                break;
            case 'show':
                logLocal(result);
                markListed(this._log(false), this.view);
                return;
            case 'crack.console': logLocal(result); return;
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
            case 'msf.interact': this._enterShell(result.args); return;
            case 'msf.hosts':
            case 'msf.services':
                logLocal(result);
                if (result.args?.rhosts) this._setRhosts(result, logLocal);
                return;
            default: logLocal(result);
        }
    }

    /**
     * `hosts -R` / `services -R`: with one address listed, the line `set RHOSTS <address>` runs as if typed (doSet:
     * nothing is sent); otherwise our note says why RHOSTS is unchanged.
     */
    _setRhosts(result, logLocal) {
        const log = this._log(true);
        const put = (spans) => { if (log) appendLine(log, spans); };
        const pick = rhostsPick(this.view || {}, result.name === 'msf.services' ? 'services' : 'hosts', { ...result.args, game: listedGame() });
        for (const l of pick.lines) put(l);
        if (!pick.address) return;
        const set = parse(`set RHOSTS ${pick.address}`, this.offers, this.view, this.mode);
        if (set.kind === 'local') {
            for (const r of (set.before || [])) logLocal(r);
            logLocal(set);
        } else if (set.kind === 'message') {
            for (const r of (set.before || [])) logLocal(r);
            for (const n of (set.notes || [])) put([span(n, 'note')]);
            for (const l of (set.lines || [])) put([span(l, String(l).startsWith('[-] ') ? 'bad' : undefined)]);
            for (const n of (set.after || [])) put([span(n, 'note')]);
        }
    }

    /** `creds`: after the loading line, the held passwords as the Captured passwords list has them, or what to do next. */
    async _readCreds() {
        const log = this._log(true);
        if (!log) return;
        let rows = null;
        try { rows = credsRows(await this.readCreds()); } catch (e) { rows = null; }
        let hashes = 0;
        try { const got = this.heldHashes(); hashes = Number.isInteger(got) && got > 0 ? got : 0; } catch (e) { hashes = 0; }
        const lines = credsListing(rows, hashes);
        // The n-th line with a masked cell is the n-th row, whatever the table prints around the rows
        let k = 0;
        lines.forEach((spans) => {
            const masked = rows && k < rows.length && spans.some(s => s.text.trim() === MASKED_SECRET);
            const row = masked ? rows[k++] : null;
            if (!appendLine(log, spans) || !row) return;
            const line = log.lines[log.lines.length - 1];
            const at = line.findIndex(s => s.text.trim() === MASKED_SECRET);
            if (at >= 0) SECRETS.set(line, { at, value: row.value });
        });
        if (this.root) this._syncLog();
    }

    // -----------------------------------------------------------------------------------------
    // The session shell (`sessions -i <n>`): cli-gen/session-shell.js makes every line; nothing typed here is sent.
    // Only `desktop` sends, and it sends the row's Open offer, as `desktop <n>` at the msf prompt does.
    // -----------------------------------------------------------------------------------------

    _shellKey(n) {
        this._log(true);
        return `${this._logKey ?? ''}|${n}`;
    }

    /** The number of the session whose shell the console is in, or null. */
    _shellNumber() {
        this._log(false);
        const n = IN_SHELL.get(this._logKey ?? '');
        return Number.isInteger(n) ? n : null;
    }

    /** `{ n, row, rec }` for the shell the console is in while the view holds its session, else null. */
    _shellNow() {
        const n = this._shellNumber();
        if (n === null) return null;
        const rec = SHELLS.get(this._shellKey(n));
        let e = null;
        try { e = numberedSessions(this.view).find(x => x.number === n) || null; } catch (err) { e = null; }
        if (!rec || !e || e.kept || e.row.id !== rec.rowId) return null;
        return { n, row: e.row, rec };
    }

    /** What the shell is told about the machine: the console's address book, the clock, how the session opened. */
    _shellOpts(sh, settled = false) {
        const view = this.view || {};
        const opts = {
            mac: macOf(sh.row), prefix: prefixOf(view, sh.row), env: { when: shellStamp(nowMs()), since: sh.rec.since },
            session: { opened: sh.rec.opened }, system: sh.rec.system, scan: sh.rec.scan
        };
        // A PC's shell has its real desktop under ~/Desktop, fetched only when looked into (session-desktop.js)
        if (sh.row?.kind === 'pc' && sh.rec) {
            if (!isObj(sh.rec.desk) || sh.rec.deskGen !== deskGen) { sh.rec.desk = freshDesk(); sh.rec.deskGen = deskGen; }
            opts.desktop = settled ? { ...sh.rec.desk, settled: true } : sh.rec.desk;
        }
        // Looking round: the session's `look` is in the machine, and `looked` switches the tracking on
        if (lookOn(view) && sh.row?.kind === 'pc' && sh.rec && sessionLive(sh.row, window.pcSessions)) {
            opts.look = lookOf(sh.row);
            opts.looked = [...lookedOf(sh.row), ...(sh.rec.lookSkip || [])];
            opts.localLines = localLinesOf(sh.row);
            opts.lookSeen = sh.rec.lookSeen;
            opts.lookFined = sh.rec.lookFined;
        }
        try {
            opts.address = hostAddress(view, sh.row);
            opts.hostname = hostDnsName(view, sh.row);
            opts.from = playerWord(view);
            opts.addressRecord = addressRecord(view);
        } catch (e) { /* no book: the shell uses the row's own words */ }
        return opts;
    }

    _putLines(lines) {
        const log = this._log(true);
        if (!log) return;
        for (const l of (Array.isArray(lines) ? lines : [])) if (Array.isArray(l)) appendLine(log, l);
    }

    /** `sessions -i <n>`: the framework's line, then the shell's prompt. A shell kept from before goes on where it was. */
    _enterShell(args) {
        const n = args?.number;
        let e = null;
        try { e = numberedSessions(this.view).find(x => x.number === n && !x.kept) || null; } catch (err) { e = null; }
        if (!Number.isInteger(n) || !e || e.row.id !== args?.rowId) return;
        const key = this._shellKey(n);
        let rec = SHELLS.get(key);
        if (!rec || rec.rowId !== e.row.id) {
            let system = 'linux';
            try { system = systemOf(e.row); } catch (err) { system = 'linux'; }
            rec = {
                rowId: e.row.id, state: null, system, scan: scanOf(e.row),
                opened: isObj(e.row.session) && e.row.session.finding != null ? 'attack' : 'signin',
                since: shellStamp(nowMs())
            };
            while (SHELLS.size >= MAX_SHELLS) SHELLS.delete(SHELLS.keys().next().value);
            SHELLS.set(key, rec);
        }
        let out;
        try { out = shell.enter(e.row, this.view, this._shellOpts({ n, row: e.row, rec })); } catch (err) { return; }
        if (!rec.state) rec.state = out.state;
        // Each time the shell is taken, the desktop is asked for afresh when looked into
        rec.desk = freshDesk();
        rec.deskGen = deskGen;
        IN_SHELL.set(this._logKey ?? '', n);
        markShell(this._logKey ?? '', n);
        SHELL_FROM.set(this._logKey ?? '', { ...this.mode });
        this._putLines(out.lines);
        this.historyAt = null;
        this.draft = '';
    }

    /** Back to `msf >`; `drop` forgets the shell's state (a session that closed). */
    _leaveShell(n, { drop = false } = {}) {
        this._closeRecords();
        // Closed under a line still waiting for its desktop list: it and the lines held behind it never run
        const stopped = !!this._deskWait;
        this._dropDeskWait({ say: true });
        if (stopped) this._noteNotRun(this._takeHeld());
        this._tabWait = null;
        IN_SHELL.delete(this._logKey ?? '');
        markShell(this._logKey ?? '', null);
        const from = SHELL_FROM.get(this._logKey ?? '');
        SHELL_FROM.delete(this._logKey ?? '');
        this.mode = isObj(from) && from.prompt && from.prompt !== 'shell' ? { ...from } : { ...this.mode, prompt: 'msf', module: null, technique: null };
        if (drop) SHELLS.delete(this._shellKey(n));
        this.historyAt = null;
        this.draft = '';
        // Nothing of that wait is left: it ends unless another request is out
        if (stopped) this._release();
    }

    /**
     * Sessions seen open that the view no longer holds (signed out, the way in unplugged, a session through it): the
     * framework's closed line for each, in number order, once. The first view after a page load only records.
     */
    _noteEnded() {
        const key = this._logKey;
        if (typeof key !== 'string' || key === '' || !this.view) return;
        let now = [];
        try { now = numberedSessions(this.view); } catch (e) { return; }
        let seen = SEEN_SESSIONS.get(key);
        const fresh = !seen;
        if (fresh) { seen = { open: new Map(), said: new Set() }; SEEN_SESSIONS.set(key, seen); }
        const gone = [...seen.open.entries()].filter(([n, s]) => !now.some(e => e.number === n && e.row.id === s.rowId))
            .sort((a, b) => a[0] - b[0]);
        for (const [n] of gone) seen.open.delete(n);
        for (const e of now) {
            let address = '';
            try { address = hostAddress(this.view, e.row) || ''; } catch (err) { address = ''; }
            const was = seen.open.get(e.number);
            seen.open.set(e.number, { rowId: e.row.id, address: address || (was?.rowId === e.row.id ? was.address : '') });
        }
        if (fresh) return;
        const lines = [];
        for (const [n, s] of gone) {
            if (seen.said.has(`${s.rowId}|${n}`)) continue;
            seen.said.add(`${s.rowId}|${n}`);
            const line = s.address ? SESSION_CLOSED_LINE.replace('<address>', () => s.address) : SESSION_CLOSED_LINE.replace('<address> - ', '');
            lines.push([span(cleanText(line.replace('<n>', () => String(n))))]);
        }
        this._putLines(lines);
    }

    /** The view no longer holds the session the console is in: our note, and back to `msf >` (state kept while the session is). */
    _checkShell() {
        const n = this._shellNumber();
        if (n === null || this._shellNow()) return;
        let kept = false;
        try { kept = numberedSessions(this.view).some(x => x.number === n && x.kept); } catch (e) { kept = false; }
        if (!SHELLS.has(this._shellKey(n))) kept = false;
        this._leaveShell(n, { drop: !kept });
        if (!this._releasing && this.input && this.input.value.trim() !== '') this._begunInShell = true;
        const log = this._log(true);
        if (log) appendLine(log, [span((kept ? SHELL_KEPT_TEXT : SHELL_GONE_TEXT).replace(/<n>/g, () => String(n)), 'note')]);
    }

    /** A line typed in the shell. While the shell asks a question, what is typed is never logged or remembered. */
    _shellLine(text, { focus = true, echoed = false } = {}) {
        // The shell waits for a desktop list: the line is held and runs (echoed then, masked as ever) once it is in
        // One command at a time: while a request is out (a desktop list, say) the line is echoed now, masked, and
        // waits in the one list; it runs in order once the answer is printed (_release). A win alone holds nothing here.
        if (this._wait && this._wait.busy > 0 && this._shellNumber() !== null) { this._holdShellLine(text, echoed); if (focus) this.focusPrompt(); return; }
        this._checkShell();
        const sh = this._shellNow();
        // The shell closed under this line: it stays in the field (this Enter was the one that keeps it); a held
        // line, echoed already, says it did not run
        if (!sh) {
            this._begunInShell = false;
            if (echoed) this._noteNotRun([text, ...this._takeHeld()]);
            this._drawMark(); this._drawSuggest(); this._syncLog(); if (focus) this.focusPrompt(); return;
        }
        const secret = hidesAnswer(sh.rec.state, text);
        const echo = echoed ? null : this._shellEchoLine(sh);
        this.lines?.follow();
        this.input.value = '';
        this._tabAttr();
        this.historyAt = null;
        this.draft = '';
        const log = this._log(true);
        // Shown masked and clipped, as the msf prompt shows a line; the shell runs what was typed
        if (log && echo) appendLine(log, secret ? echo : [...echo, span(shownLine(text))]);
        this._shellRun(sh, text, secret, 0);
        this._drawMark();
        this._drawSuggest();
        this._syncLog();
        if (focus) this.focusPrompt();
    }

    /** The shell's lines with the second-network-card note kept only the first time this console shows it. */
    _pivotNoteOnce(lines) {
        if (!Array.isArray(lines)) return lines;
        const key = this._logKey ?? '';
        const isNote = (l) => Array.isArray(l) && l.length === 1 && shell.isPivotNote(l[0]?.text);
        if (!lines.some(isNote)) return lines;
        const seen = PIVOT_NOTED.has(key);
        PIVOT_NOTED.add(key);
        let kept = seen;
        return lines.filter(l => !isNote(l) || (kept ? false : (kept = true)));
    }

    /** The shell's lines with the note about where the desktop is kept only the first time this console shows it. */
    _deskNoteOnce(lines) {
        if (!Array.isArray(lines)) return lines;
        const key = this._logKey ?? '';
        // Notes only: `help` on a screenless machine prints the files line as output, every time
        const isNote = (l) => Array.isArray(l) && l.length === 1 && l[0]?.cls === 'note' && shell.SHELL_DESK_NOTES.includes(l[0]?.text);
        if (!lines.some(isNote)) return lines;
        // The files note is counted apart, so one about a desktop seen elsewhere does not hide it
        const mark = lines.some(l => isNote(l) && l[0].text === shell.SHELL_FILES_NOTE) ? `${key}|files` : key;
        const seen = DESK_NOTED.has(mark);
        DESK_NOTED.add(mark);
        let kept = seen;
        return lines.filter(l => !isNote(l) || (kept ? false : (kept = true)));
    }

    /** The prompt a line typed now is echoed after: the shell's mark, or the question it is asking. */
    _shellEchoLine(sh) {
        let mark = '';
        try { mark = shell.promptFor(sh.row, sh.rec.state, this.view, this._shellOpts(sh)); } catch (e) { mark = '$'; }
        return [span(`${mark} `, 'prompt')];
    }

    /**
     * Run a shell line (echoed already). A line that looks into a desktop folder not yet fetched asks for it: the
     * shell waits, and the same line runs again once the list is in (after MAX_FETCHES lists, with the rest unlisted).
     */
    _shellRun(sh, text, secret, tries) {
        if (text.trim() === 'records' && !secret && tries === 0 && sh.row?.kind === 'pc') {
            this._deskAsk(sh, text, secret, tries, { kind: 'records' });
            return;
        }
        // `help` lists `records` exactly when typing it would work, which only the desktop's answer says
        if (tries === 0 && !secret && /^\s*help\s*$/i.test(text) && this._mayHaveRecords(sh)) {
            this._deskAsk(sh, text, secret, tries, { kind: 'records-check' });
            return;
        }
        let out;
        try { out = shell.run(text, sh.rec.state, sh.row, this.view, this._shellOpts(sh, tries >= MAX_FETCHES)); } catch (e) { out = null; }
        if (out && out.action === 'request') {
            if (tries < MAX_FETCHES) this._deskAsk(sh, text, secret, tries, out.request);
            return;
        }
        if (!out) return;
        // A look that failed is left out of this run only: the next one sends it again
        delete sh.rec.lookSkip;
        const lookNote = sh.rec.lookNote === true;
        delete sh.rec.lookNote;
        sh.rec.state = keepMasked(out.state);
        // An error line that quotes a hidden password back shows it masked (an answer to a question has none)
        if (!secret && Array.isArray(out.lines) && maskLine(text) !== text) {
            out = { ...out, lines: out.lines.map(l => (Array.isArray(l) ? l.map(x => (isObj(x) && typeof x.text === 'string' ? { ...x, text: hideTyped(x.text, text) } : x)) : l)) };
        }
        if (out.action === 'clear') this._clear();
        const exit = out.action === 'exit';
        // The session stays open after `exit`: never the framework's "closed" line; our note says so once
        this._putLines(exit ? (out.lines || []).filter(l => !(Array.isArray(l) && CLOSED_LINE.test(l.map(x => x?.text ?? '').join('')))) : this._deskNoteOnce(this._pivotNoteOnce(out.lines)));
        if (Array.isArray(out.reads)) this._applyDeskReads(sh, out.reads);
        if (isObj(out.look)) this._keepLook(sh, out.look);
        if (lookNote) this._putLines([[span(LOOK_NOTE, 'note')]]);
        if (exit && !EXIT_NOTED.has(this._logKey ?? '')) {
            EXIT_NOTED.add(this._logKey ?? '');
            this._putLines([[span(SHELL_EXIT_TEXT.replace(/<n>/g, () => String(sh.n)), 'note')]]);
        }
        if (!secret && !out.action && /^\s*help\s*$/.test(text) && isObj(sh.row.session) && sh.row.session.access === 'admin') {
            let screenless = false;
            try { screenless = shell.isScreenless(sh.row, this.view, this._shellOpts(sh)); } catch (e) { screenless = false; }
            this._putLines([[span(screenless ? SHELL_ADMIN_SCREENLESS_TEXT.replace('<n>', () => String(sh.n)) : SHELL_ADMIN_HELP_TEXT, 'note')]]);
        }
        if (out.action === 'background') this._leaveShell(sh.n);
        else if (exit) this._leaveShell(sh.n, { drop: true });
        else if (out.action === 'desktop') this._openDesktop(sh.n);
    }

    /**
     * What a line showed of the harmless things on this PC: why they are fine, said once a kind, and a kind with nothing
     * wrong and everything seen marked as looked at (nothing waits for that answer, and a failed one says nothing).
     */
    _keepLook(sh, look) {
        sh.rec.lookSeen = look.seen;
        sh.rec.lookFined = [...(sh.rec.lookFined || []), ...look.fine.map(f => f.via)];
        this._putLines(look.fine.map(f => [span(f.text, 'note')]));
        if (!look.quiet.length) return;
        this._deskFetch(sh, { kind: 'look', via: look.quiet }).then((answer) => {
            if (answer?.ok && this.input) this.render(this.fullView, this.sceneOffers, this.scene);
        });
    }

    /** The server offers the records desk to an admin session at a PC only: others, and a machine with no screen, need not ask. */
    _mayHaveRecords(sh) {
        if (sh.row?.kind !== 'pc' || !isObj(sh.row.session) || sh.row.session.access !== 'admin') return false;
        try { return !shell.isScreenless(sh.row, this.view, this._shellOpts(sh)); } catch (e) { return true; }
    }

    /** A line typed while the shell waits: echoed once now (masked, as the prompt shows any line) and held, in order. */
    _holdShellLine(text, echoed) {
        const sh = this._shellNow();
        this._wait.held.push(text);
        this.input.value = '';
        this._tabAttr();
        this.historyAt = null;
        this.draft = '';
        const log = echoed || !sh ? null : this._log(true);
        if (log) {
            const echo = this._shellEchoLine(sh);
            const secret = hidesAnswer(sh.rec.state, text);
            appendLine(log, secret ? echo : [...echo, span(shownLine(text))]);
        }
        this.lines?.follow();
        this._syncLog();
    }

    /** The held lines (and those a release has yet to run), taken out unrun: their text, for the note. */
    _takeHeld() {
        const out = [];
        for (const list of [this._releaseList, this._wait?.held]) {
            if (!Array.isArray(list)) continue;
            for (const item of list.splice(0)) if (typeof item === 'string') out.push(item);
        }
        return out;
    }

    /** Lines echoed already that never ran: one note each, masked (the log outlives the wait). */
    _noteNotRun(texts) {
        const log = texts.length ? this._log(false) : null;
        if (log) for (const text of texts) appendLine(log, [span(NOT_RUN_TEXT.replace('<line>', () => shownLine(text)), 'note')]);
    }

    /** The foothold the console's trip went from (the desktop's own route names it). */
    _footholdId() {
        const f = this.scene?.footholdId ?? this.view?.footholdId ?? this.view?.id;
        return typeof f === 'string' && f !== '' ? f : null;
    }

    /** Ask for a desktop list for a waiting line. */
    _deskAsk(sh, text, secret, tries, request) {
        const hold = this._waitNow();
        hold.busy += 1;
        if (!hold.win) this._armWait(hold, TYPEAHEAD_WAIT_MS);
        const wait = { n: sh.n, rec: sh.rec, desk: sh.rec.desk, text, secret, tries, hold, key: this._deskKey(sh, request) };
        this._deskWait = wait;
        this._deskFetch(sh, request).then((answer) => this._deskAnswer(wait, request, answer));
    }

    /** GET /container for the PC (kind desktop) or a folder on it, by the session's route; one request per list at a time. */
    _deskFetch(sh, request) {
        const desk = sh.rec.desk;
        const id = request?.kind === 'folder' ? request.id : sh.row.id;
        const key = this._deskKey(sh, request);
        let map = DESK_INFLIGHT.get(desk);
        if (!map) { map = new Map(); DESK_INFLIGHT.set(desk, map); }
        if (map.has(key)) return map.get(key);
        const route = isObj(sh.row.session) ? sh.row.session.route : null;
        const from = isObj(route) && typeof route.from === 'string' ? route.from : null;
        const refetch = this.ctx?.refetch;
        const look = () => postLook(sh.row, request.via).then((answer) => {
            // Something changed on the server, or the session went: the map has to hear of it
            if (answer.added || answer.keyringChanged || answer.gone) refetch?.();
            return answer;
        });
        const p = Promise.resolve()
            .then(() => {
                if (request?.kind === 'look') return look();
                const asked = fetchDesktopAnswer({ id, footholdId: this._footholdId(), fromPcId: from });
                return request?.kind === 'records-check' ? within(this.options.recordsCheckMs ?? RECORDS_CHECK_MS, asked) : asked;
            })
            .catch(() => ({ ok: false, failed: true }))
            .then((answer) => { if (map.get(key) === p) map.delete(key); return answer; });
        map.set(key, p);
        return p;
    }

    /** `records`: the records window when the PC has one, else the answer for an unknown command. */
    _records(sh, wait, answer) {
        const records = isObj(answer) && answer.ok ? answer.records : null;
        if (isObj(sh.rec.desk)) sh.rec.desk.records = !!records;
        if (!records) {
            this._shellRun(sh, wait.text, wait.secret, wait.tries + 1);
            return;
        }
        const pcId = sh.row.id;
        const route = isObj(sh.row.session?.route) ? sh.row.session.route : null;
        const unknown = () => this._putLines([[span('records: could not open the window.', 'note')]]);
        this._closeRecords();
        // Held from now, so leaving the shell or the session ending while the module loads keeps it shut
        const ticket = { off: null };
        this._recordsTicket = ticket;
        ticket.off = watchSessionEnd(pcId, () => { if (this._recordsTicket === ticket) this._closeRecords(); });
        const onClose = () => {
            if (this._recordsTicket !== ticket) return;
            this._recordsWin = null;
            this._closeRecords();
            if (this.input) this.input.focus?.();
        };
        Promise.resolve()
            .then(() => (this.options.loadRecords ?? loadRecords)())
            .then((m) => {
                if (this._recordsTicket === ticket) this._recordsWin = m.openRecordsWindow({ pcId, records, route, onClose });
            })
            .catch(() => { unknown(); this._syncLog(); });
    }

    /** Shut the records window this console opened, or stop one still loading from opening. */
    _closeRecords() {
        const win = this._recordsWin;
        this._recordsTicket?.off?.();
        this._recordsTicket = null;
        this._recordsWin = null;
        win?.close?.();
    }

    /** The in-flight key of a desktop request: its kind and the list's id. */
    _deskKey(sh, request) {
        const id = request?.kind === 'folder' ? request.id : sh.row.id;
        return request?.kind === 'look' ? `look|${id}|${request.via}` : `${request?.kind}|${id}`;
    }

    /** A request given up on (no answer in time): out of the in-flight map, so the next line asks again. */
    _deskForget(wait) {
        const map = isObj(wait?.desk) ? DESK_INFLIGHT.get(wait.desk) : null;
        if (map) map.delete(wait.key);
    }

    /** Keep a list that came: the desktop's, a folder's, or a folder refused (ls then says Permission denied). */
    _deskStore(sh, request, answer) {
        const desk = sh.rec.desk;
        if (!isObj(desk) || !isObj(answer)) return false;
        if (request.kind === 'look') {
            if (answer.gone) {
                this._putLines([[span(NO_SESSION_TEXT, 'note')]]);
                this.render(this.fullView, this.sceneOffers, this.scene);
                this._syncLog();
                return false;
            }
            // A settings file not read has no lines here (running on would print it empty on that PC alone), and a
            // job file printed without its look would be read uncounted: either way the line fails
            if (!answer.ok && (request.via.includes('config') || request.via.includes('cron'))) return false;
            if (answer.added) sh.rec.lookNote = true;
            if (!answer.ok) sh.rec.lookSkip = request.via;
            return true;
        }
        // Only whether `records` is offered: refused or failed means it is not, and the line or Tab goes on
        if (request.kind === 'records-check') {
            desk.records = !!(answer.ok && answer.records);
            return true;
        }
        if (answer.ok) {
            if (request.kind === 'folder') desk.folders.set(request.id, { items: answer.contents });
            else desk.items = answer.contents;
            if (request.kind !== 'folder') desk.records = !!answer.records; // `help` and Tab offer `records`
            return true;
        }
        if (answer.status === 403 && request.kind === 'folder') {
            desk.folders.set(request.id, { refused: true });
            return true;
        }
        return false;
    }

    /**
     * The answer for a waiting line. Only the wait still on counts: after Ctrl+C, leaving the shell, a remount or
     * in another session's shell the answer changes nothing and prints nothing.
     */
    _deskAnswer(wait, request, answer) {
        if (this._deskWait !== wait) return;
        const sh = this._shellNow();
        if (!this.input || !sh || sh.rec !== wait.rec || sh.rec.desk !== wait.desk) {
            this._dropDeskWait({ say: true });
            this._noteNotRun(this._takeHeld());
            this._release();
            return;
        }
        this._deskWait = null;
        if (request.kind === 'records') {
            this._records(sh, wait, answer);
        } else if (this._deskStore(sh, request, answer)) {
            // A look's answer changes the view: findings, and the config file's lines
            if (request.kind === 'look') this.render(this.fullView, this.sceneOffers, this.scene);
            // Run again (a further list asked for holds the lines once more before this wait lets go)
            this._shellRun(sh, wait.text, wait.secret, wait.tries + 1);
        } else if (isObj(answer) && answer.gone) {
            // Said already: the line is not run on a machine the player is no longer signed in to
        } else if (isObj(answer) && answer.status === 403) {
            this._deskClosed(sh, answer.reason);
        } else {
            this._deskFailed(sh, wait);
        }
        // The lines typed meanwhile, in order, unless something else is still out
        this._unbusy(wait.hold);
        this._release();
        this._drawMark();
        this._drawSuggest();
        this._syncLog();
    }

    /** No answer, an error or a body that is no list: one plain line, the prompt back, Up brings the line again. */
    _deskFailed(sh, wait) {
        if (!wait.secret) this._rememberShell(sh, wait.text);
        this._putLines([[span(DESK_FAILED_TEXT, 'note')]]);
    }

    /** A request this wait counted is over (answered, dropped or timed out). */
    _unbusy(hold) {
        if (hold && this._wait === hold) hold.busy = Math.max(0, hold.busy - 1);
    }

    /** The machine refused the desktop list: the framework's closing line, ours with the reason, back to msf. */
    _deskClosed(sh, reason) {
        const closed = noteDesktopRefused(sh.row.id, reason);
        // The closing line is said here: not again when the view drops the session
        SEEN_SESSIONS.get(this._logKey ?? '')?.said.add(`${sh.row.id}|${sh.n}`);
        const text = DESK_CLOSED_TEXTS[Object.prototype.hasOwnProperty.call(DESK_CLOSED_TEXTS, reason) ? reason : closed];
        let address = '';
        try { address = hostAddress(this.view || {}, sh.row) || ''; } catch (e) { address = ''; }
        const line = address ? DESK_CLOSED_LINE.replace('<address>', () => address) : DESK_CLOSED_LINE.replace('<address> - ', '');
        this._putLines([[span(cleanText(line.replace(/<n>/g, () => String(sh.n))))], [span(text.replace(/<n>/g, () => String(sh.n)), 'note')]]);
        sh.rec.desk = freshDesk();
        this._leaveShell(sh.n);
        // Lines typed for that shell never reach msf: each says it did not run
        this._noteNotRun(this._takeHeld());
    }

    /** A line that did not finish goes into the shell's history (masked), as bash keeps one stopped by Ctrl+C. */
    _rememberShell(sh, text) {
        const st = sh.rec.state;
        if (!isObj(st) || !Array.isArray(st.history) || String(text).trim() === '') return;
        sh.rec.state = { ...st, history: [...st.history, maskLine(text)] };
    }

    /**
     * Stop waiting for a desktop list (its answer, when it comes, changes nothing); `say` notes the line that never
     * ran. The lines held behind it stay in the one list: the caller releases or clears them.
     */
    _dropDeskWait({ say = false } = {}) {
        const wait = this._deskWait;
        this._deskWait = null;
        if (!wait) return;
        this._unbusy(wait.hold);
        if (say && !wait.secret) this._noteNotRun([wait.text]);
    }

    /** Apply the read of each desktop file whose text reached the screen, once per file per page. */
    _applyDeskReads(sh, keys) {
        const desk = sh.rec.desk;
        if (!isObj(desk)) return;
        for (const key of keys) {
            if (typeof key !== 'string' || key === '') continue;
            const mark = `${sh.row.id}|${key}`;
            if (DESK_READ.has(mark)) continue;
            const item = deskItem(desk, key);
            if (!item) continue;
            DESK_READ.add(mark);
            try { readInShell(item); } catch (e) { /* a read that throws leaves the shell as it is */ }
        }
    }

    /** `desktop` in a shell: the row's Open offer, found as `desktop <n>` at the msf prompt finds it; else what that says. */
    _openDesktop(n) {
        const r = parse(`desktop ${n}`, this.offers, this.view, { ...this.mode, prompt: 'msf' });
        if (r.kind === 'offer') {
            this._syncLog();
            if (this._wait && !this._releasing) { this._wait.held.push({ open: n }); return; }
            // Files taken, unlocked or added there show in the shell's next list
            deskGen += 1;
            this._send(r.offer, '');
            return;
        }
        const lines = [...(r.notes || []).map(t => [span(t, 'note')]),
            ...(r.lines || []).map(t => [span(t, String(t).startsWith('[-] ') ? 'bad' : undefined)]),
            ...(r.after || []).map(t => [span(t, 'note')])];
        this._putLines(lines);
    }

    /** `clear`: the screen empties; the log keeps its lines (a later skin switch draws from here on). */
    _clear() {
        this.reveal.finish();
        const log = this._log(false);
        this._cleared = log && log.lines.length ? log.lines[log.lines.length - 1] : null;
        this.lines?.reset();
    }
}
