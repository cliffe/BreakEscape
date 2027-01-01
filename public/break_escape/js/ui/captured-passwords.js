/**
 * The "Captured passwords" button and its list, shared by Join Wi-Fi, computer sign-in, the password
 * lock and the PIN pad. CSS: css/captured-passwords.css.
 *
 * INTERFACE (for the host minigames)
 *
 *   const captured = mountCapturedPasswordsButton(host, options);
 *
 *   Returns null, and draws nothing, when the mission's bootstrap flag says this kind of screen can
 *   never hold anything (window.breakEscapeConfig.capturedPasswords: { text, pin }). Every use of the
 *   handle must allow for null. The button is appended to `host`, the row the screen reserves for it.
 *
 *   options:
 *     screen        'wifi' | 'signin' | 'password' | 'pin'   (required)
 *     target        AP id, PC id, or the lock's object/door id   (required)
 *     type          'door' | 'object'   (password and pin)
 *     route         { foothold, from, relay }   (remote sign-in only)
 *     account()     sign-in only: the chosen account's username, or nothing. Sent with hints on, so
 *                   the badge speaks for that account. Call accountChanged() when it may have changed.
 *     pinLength     pin only: rows that are not exactly this many digits are not listed (the pad draws
 *                   that many slots, so the length is already on screen). On 'pin' the button, list
 *                   heading and accessible names say "Codes you've found", and the button is hidden
 *                   until at least one code is listed. Nothing is compared with the lock's answer.
 *     panelHost     element the panel covers. Pass one that does not scroll (in monitor mode the
 *                   monitor's screen area). Default: host.
 *     over          element the panel is laid over where that element itself scrolls (the PIN pad's
 *                   frame). panelHost is then the shell round it, so the panel moves with the shell.
 *     keepClear()   with `over`: an element the panel must not cover when it sits to one side (the
 *                   PIN keys in the sideways layout)
 *     onPick(value, { id, source, where, owner })   write the value in. The panel is already closed.
 *                   Return false to say the pick was ignored; focus then goes back to the button.
 *     submitControl()   element to focus after a pick (Submit / Join / ENTER). Never a text field:
 *                   that would open the soft keyboard on a phone.
 *     first(row)    true for rows to list before the others (the chosen account's). An order only.
 *     buttonClass   extra class(es) for the button, e.g. 'pc-os-btn'
 *     compact       label "Captured" ("Codes" on 'pin') instead of the full name (accessible name unchanged)
 *     signal        AbortSignal; aborting it destroys the button
 *     deps          tests only: { ApiClient, stateSync, attachMoreBelowCue }
 *
 *   handle:
 *     element       the button
 *     open(), close(), isOpen()
 *     handleEscapeKey()   closes the panel and returns true if it was open; else false. Call it from
 *                   the minigame's own handleEscapeKey().
 *     refresh()     fetch again (after a capture, a crack or a Wi-Fi card seen). Returns a promise.
 *     setDisabled(bool)   PIN lockout. Closes the panel.
 *     setCompact(bool)
 *     accountChanged()    ask again if account() differs; the badge hides until the answer is in
 *     testState()   { status, count, available, open, rows: [{ id, source, where, owner }] } with no
 *                   values: the host adds it to getTestState().
 *     destroy()     call from cleanup()
 *
 *   While isOpen(), a host with a document-level key handler should return early. Keys pressed inside
 *   the panel do not reach the document anyway.
 *
 * The button fetches on mount and follows the "Password hints" display setting by itself. Passwords are
 * held in this closure; they are in the page only while the panel is open, as data-value attributes,
 * never as text. Nothing is ever filled without a pick, and nothing is submitted.
 */

const SETTINGS_EVENT = 'be:display-settings-changed';
const SOURCE_LABELS = { captured: 'Captured', cracked: 'Cracked', reset: 'Reset', wifi: 'Wi-Fi', found: 'Found' };
const OWN_SOURCES = { wifi: ['wifi'], signin: ['captured', 'cracked', 'reset'], password: ['found'], pin: ['found'] };
const MAX_ROWS = 100;
const MAX_VALUE = 200;
const MAX_LABEL = 80;

export const TITLE_TEXT = 'Captured passwords';
export const SHORT_TEXT = 'Captured';
// A pad that takes digits only lists only codes it could take, under its own name
export const PIN_TITLE_TEXT = 'Codes you\'ve found';
export const PIN_SHORT_TEXT = 'Codes';
export const BADGE_TEXT = 'AVAILABLE';
export const EMPTY_TEXT = 'None yet. Passwords you capture or find are listed here.';
export const LOADING_TEXT = 'Loading…';
export const FAILED_TEXT = 'Couldn\'t load your captured passwords. Close and try again.';

let panelSerial = 0;

/** Whether this mission can ever put something in the list on this kind of screen. */
export function capturedPasswordsEnabled(screen, config = globalThis.window?.breakEscapeConfig) {
    const flags = config?.capturedPasswords;
    return (screen === 'pin' ? flags?.pin : flags?.text) === true;
}

/** GET /captured_passwords, after any pending state sync so what was just read counts. Throws on failure. */
export async function loadCapturedPasswords({ screen, target, type, route, hints, account } = {}, deps = {}) {
    const stateSync = deps.stateSync !== undefined ? deps.stateSync : globalThis.window?.stateSync;
    try { await stateSync?.syncConfirmed?.(); } catch { /* best effort: ask anyway */ }
    let api = deps.ApiClient || globalThis.window?.ApiClient;
    if (!api) ({ ApiClient: api } = await import('../api-client.js'));
    const query = new URLSearchParams();
    const add = (key, value) => { if (value !== undefined && value !== null && value !== '') query.set(key, value); };
    add('screen', screen);
    add('target', target);
    add('type', type);
    add('foothold', route?.foothold);
    add('from', route?.from);
    add('relay', route?.relay);
    if (hints) {
        add('hints', '1');
        add('account', account);
    }
    const answer = await api.get(`/captured_passwords?${query}`, { signal: deps.signal });
    if (!answer || !Array.isArray(answer.rows)) throw new Error('unexpected answer');
    return { rows: answer.rows, available: answer.available === true };
}

function cleanRows(rows, screen, pinLength) {
    const text = (v) => (typeof v === 'string' ? v.slice(0, MAX_LABEL) : '');
    const out = [];
    for (const row of rows) {
        const value = row?.value;
        if (typeof value !== 'string' || !value || value.length > MAX_VALUE) continue;
        if (screen === 'pin' && (!/^[0-9]+$/.test(value) || (pinLength && value.length !== Number(pinLength)))) continue;
        out.push({ id: String(row.id ?? out.length), value, source: text(row.source), where: text(row.where), owner: text(row.owner) });
        if (out.length >= MAX_ROWS) break;
    }
    return out;
}

const publicRow = ({ id, source, where, owner }) => ({ id, source, where, owner });

export function mountCapturedPasswordsButton(host, options = {}) {
    const {
        screen, target, type, route, pinLength, onPick, submitControl, first, buttonClass, signal, deps = {}
    } = options;
    if (!host || signal?.aborted || !capturedPasswordsEnabled(screen)) return null;

    const doc = host.ownerDocument;
    const win = doc.defaultView;
    const panelHost = options.panelHost || host;
    const el = (tag, className, text) => {
        const node = doc.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    let status = 'loading';   // 'loading' | 'ready' | 'failed'
    let rows = [];
    let available = false;
    let compact = !!options.compact;
    let panel = null;
    let list = null;
    let cue = null;
    let fetcher = null;
    let askedHints = false;
    const accountNow = () => (screen === 'signin' && options.account?.()) || '';
    let askingFor = accountNow();   // the account of the latest request
    let answerFor = askingFor;      // and of the answer `available` came from
    let destroyed = false;
    let attachCue = deps.attachMoreBelowCue || null;

    const button = el('button', 'captured-pw-btn');
    button.type = 'button';
    if (buttonClass) button.classList.add(...String(buttonClass).split(/\s+/).filter(Boolean));
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    const label = el('span', 'captured-pw-label');
    const count = el('span', 'captured-pw-count');
    const badge = el('span', 'captured-pw-badge', BADGE_TEXT);
    button.append(label, count, badge);
    host.appendChild(button);

    const hintsOn = () => win.bePasswordHints === true;
    const showingBadge = () => hintsOn() && askedHints && answerFor === accountNow() && available && status === 'ready';
    const pinPad = screen === 'pin';
    const title = pinPad ? PIN_TITLE_TEXT : TITLE_TEXT;
    // A digits-only pad shows the button only once it has a code to list: none (or none loaded) shows nothing
    const hiddenNow = () => pinPad && !(status === 'ready' && rows.length > 0);

    function paintButton() {
        label.textContent = compact ? (pinPad ? PIN_SHORT_TEXT : SHORT_TEXT) : title;
        button.hidden = hiddenNow();
        // The stylesheet's display beats [hidden], so the hide is said inline as well
        button.style.display = button.hidden ? 'none' : '';
        const n = status === 'ready' ? String(rows.length) : status === 'loading' ? '…' : '?';
        count.textContent = `(${n})`;
        // With hints on the badge keeps its space while hidden, so the button never changes size
        button.classList.toggle('has-hints', hintsOn());
        button.classList.toggle('is-available', showingBadge());
        badge.setAttribute('aria-hidden', showingBadge() ? 'false' : 'true');
        let name = title;
        if (status === 'loading') name += ', loading';
        else if (status === 'failed') name += ', not loaded';
        else name += `, ${rows.length} saved`;
        if (showingBadge()) name += ', one of them works here';
        button.setAttribute('aria-label', name);
    }

    function ordered() {
        const own = OWN_SOURCES[screen] || [];
        const rank = (row) => (first?.(publicRow(row)) ? 0 : 2) + (own.includes(row.source) ? 0 : 1);
        return rows.map((row, i) => ({ row, i, r: rank(row) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.row);
    }

    const rowButtons = () => (list ? Array.from(list.querySelectorAll('.captured-pw-row')) : []);
    const closeButton = () => panel.querySelector('.captured-pw-close');

    function addCue() {
        if (!panel || cue || !attachCue) return;
        cue = attachCue(list, { document: doc, window: win });
    }

    function removeCue() {
        cue?.destroy?.();
        cue = null;
    }

    function paintList() {
        if (!panel) return;
        const active = doc.activeElement;
        const hadFocus = panel.contains(active);
        const focusedId = rowButtons().find(b => b === active)?.captureId;
        removeCue();
        list.textContent = '';
        if (status !== 'ready' || !rows.length) {
            const message = status === 'loading' ? LOADING_TEXT : status === 'failed' ? FAILED_TEXT : EMPTY_TEXT;
            const note = el('p', 'captured-pw-note', message);
            note.setAttribute('role', 'status');
            list.appendChild(note);
        } else {
            for (const row of ordered()) {
                const item = el('button', 'captured-pw-row');
                item.type = 'button';
                item.captureId = row.id;   // a property, not an attribute
                const sourceLabel = SOURCE_LABELS[row.source] || SOURCE_LABELS.found;
                const from = row.where && row.where.toLowerCase() !== sourceLabel.toLowerCase()
                    ? `${sourceLabel}: ${row.where}` : sourceLabel;
                // The value is drawn by the stylesheet from data-value (read out with the row by a screen
                // reader), so it is in no text of the page: the test state reads text, and must hold none
                const value = el('span', 'captured-pw-value');
                value.dataset.value = row.value;
                item.append(value, el('span', 'captured-pw-meta', from));
                if (row.owner) item.appendChild(el('span', 'captured-pw-owner', `Account: ${row.owner}`));
                item.addEventListener('click', () => pick(row));
                list.appendChild(item);
            }
        }
        addCue();
        const buttons = rowButtons();
        const same = buttons.find(b => b.captureId === focusedId);
        if (same) same.focus();
        else if (hadFocus && (focusedId !== undefined || active === closeButton())) (buttons[0] || closeButton()).focus();
    }

    function onPanelKey(e) {
        e.stopPropagation();   // nothing typed here reaches the screen behind
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
            return;
        }
        const buttons = rowButtons();
        if (e.key === 'Tab') {
            e.preventDefault();
            const ring = [closeButton(), ...buttons];
            const at = ring.indexOf(doc.activeElement);
            const next = at < 0 ? 0 : (at + (e.shiftKey ? ring.length - 1 : 1)) % ring.length;
            ring[next].focus();
        } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && buttons.length) {
            e.preventDefault();
            const at = buttons.indexOf(doc.activeElement);
            const step = e.key === 'ArrowDown' ? 1 : -1;
            const next = at < 0 ? (step > 0 ? 0 : buttons.length - 1) : (at + step + buttons.length) % buttons.length;
            buttons[next].focus();
        }
    }

    function open() {
        if (destroyed || panel || button.disabled || button.hidden) return;
        panel = el('div', 'captured-pw-panel');
        panel.dataset.screen = screen;
        panel.tabIndex = -1;   // a tap on blank space keeps focus, and so the keys, inside
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        const titleId = `captured-pw-title-${++panelSerial}`;
        panel.setAttribute('aria-labelledby', titleId);
        const header = el('div', 'captured-pw-header');
        const heading = el('h3', 'captured-pw-title', title);
        heading.id = titleId;
        const x = el('button', 'captured-pw-close', 'X');
        x.type = 'button';
        x.setAttribute('aria-label', `Close ${pinPad ? title.toLowerCase() : 'captured passwords'}`);
        x.addEventListener('click', () => close());
        header.append(heading, x);
        list = el('div', 'captured-pw-list');
        panel.append(header, list);
        panel.addEventListener('keydown', onPanelKey);
        panel.addEventListener('click', (e) => e.stopPropagation());
        if (win.getComputedStyle(panelHost).position === 'static') panelHost.style.position = 'relative';
        panelHost.appendChild(panel);
        if (options.over) {
            place();
            win.addEventListener('resize', place);
        }
        button.setAttribute('aria-expanded', 'true');
        if (status === 'failed') refresh();
        paintList();
        (rowButtons()[0] || x).focus();
    }

    /** Lay the panel over `over`, in the shell's own coordinates so a scroll of the shell carries both. */
    function place() {
        if (!panel || !options.over) return;
        const shell = panelHost.getBoundingClientRect();
        const frame = options.over.getBoundingClientRect();
        let { width } = frame;
        const clear = options.keepClear?.()?.getBoundingClientRect();
        // Only when it is off to the right (a column of its own); stacked, it is in the middle
        if (clear?.width && clear.left + clear.width / 2 > frame.left + frame.width / 2 + 20) width = clear.left - frame.left;
        Object.assign(panel.style, {
            left: `${frame.left - shell.left - panelHost.clientLeft + panelHost.scrollLeft}px`,
            top: `${frame.top - shell.top - panelHost.clientTop + panelHost.scrollTop}px`,
            width: `${width}px`,
            height: `${frame.height}px`,
            right: 'auto',
            bottom: 'auto'
        });
    }

    function removePanel() {
        if (!panel) return false;
        win.removeEventListener('resize', place);
        removeCue();
        panel.remove();
        panel = null;
        list = null;
        button.setAttribute('aria-expanded', 'false');
        return true;
    }

    function close() {
        if (removePanel() && !button.disabled) button.focus();
    }

    function pick(row) {
        removePanel();
        let taken;
        try {
            taken = onPick?.(row.value, publicRow(row));
        } catch (e) {
            console.warn('[captured-passwords] pick failed', e?.name);
            taken = false;
        }
        const submit = taken === false ? null : submitControl?.();
        (submit && !submit.disabled ? submit : button).focus();
    }

    async function refresh() {
        if (destroyed) return;
        fetcher?.abort();
        const mine = new AbortController();
        fetcher = mine;
        const hints = hintsOn();
        const account = accountNow();
        askingFor = account;
        if (status !== 'ready') {
            status = 'loading';
            paintButton();
            paintList();
        }
        try {
            const answer = await loadCapturedPasswords({ screen, target, type, route, hints, account }, { ...deps, signal: mine.signal });
            if (destroyed || fetcher !== mine) return;
            rows = cleanRows(answer.rows, screen, pinLength);
            available = answer.available && rows.length > 0;
            askedHints = hints;
            answerFor = account;
            status = 'ready';
        } catch (e) {
            if (destroyed || fetcher !== mine) return;
            console.warn('[captured-passwords] could not load', e?.status || e?.name);
            // A failed refetch keeps the list already shown, but not a badge that may be out of date
            available = false;
            if (status !== 'ready') status = 'failed';
        }
        paintButton();
        if (button.hidden) removePanel();
        paintList();
    }

    function onSettings() {
        paintButton();
        if (hintsOn() && (!askedHints || answerFor !== accountNow())) refresh();
        else if (!hintsOn()) askedHints = false;
    }

    function accountChanged() {
        if (destroyed || accountNow() === askingFor) return;
        askingFor = accountNow();
        available = false;
        paintButton();
        if (hintsOn()) refresh();
    }

    function destroy() {
        if (destroyed) return;
        destroyed = true;
        fetcher?.abort();
        removePanel();
        rows = [];
        button.remove();
        win.removeEventListener(SETTINGS_EVENT, onSettings);
        signal?.removeEventListener('abort', destroy);
    }

    button.addEventListener('click', (e) => { e.preventDefault(); open(); });
    // Enter and Space press this button; they must not also submit the screen behind it
    button.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
    win.addEventListener(SETTINGS_EVENT, onSettings);
    signal?.addEventListener('abort', destroy);

    paintButton();
    refresh();
    if (!attachCue) {
        // Loaded on the side: without it the list still scrolls
        import('../utils/scroll-cue.js').then((m) => { attachCue = m.attachMoreBelowCue; addCue(); }, () => {});
    }

    return {
        element: button,
        open,
        close,
        isOpen: () => !!panel,
        handleEscapeKey() {
            if (!panel) return false;
            close();
            return true;
        },
        refresh,
        accountChanged,
        setDisabled(off) {
            if (off) removePanel();
            button.disabled = !!off;
        },
        setCompact(on) {
            compact = !!on;
            paintButton();
        },
        testState: () => ({
            status,
            count: rows.length,
            available: showingBadge(),
            open: !!panel,
            rows: ordered().map(publicRow)
        }),
        destroy
    };
}
