// Records window (H7b R1): an admin at a staff desk copies one guest record. The "<name>" button sits on the
// sign-in desktop, and only when the server's desktop answer carries `records` (CONTRACT_PICK.md). The window
// asks Who, then Topic (the chat's AskMenu with no speaker, so "Yourself" never shows), then confirms once.
// The pick goes through deductionRuntime.recordsPick, which earns and announces the clue as a break-in does.
// Who and Topic are listed from what the page already holds; that filter is comfort only, the server decides.
// Every server- or scenario-sourced string is set by textContent.
import { AskMenu, TOPICS } from '../helpers/ask-menu.js';
import { registerModal } from '../../ui/modal-stack.js';

export const RECORDS_INTRO_TEXT = 'You can copy one record from here. Choose with care: once it is copied, you can\'t swap it.';
export const RECORDS_CONFIRM_TEXT = 'Copy this one record? You can only take one.';
export const RECORDS_COPY_TEXT = 'Copy it';
export const RECORDS_BACK_TEXT = 'Back';
export const RECORDS_COPIED_TAG_TEXT = 'copied';
export const RECORDS_LOST_ADMIN_TEXT = 'You are no longer signed in as admin here.';
export const RECORDS_CLOSED_TEXT = 'The case is closed. Nothing more can be copied.';
export const RECORDS_REFUSED_TEXT = "That record can't be copied from here.";
export const RECORDS_FAILED_TEXT = 'That did not go through. Try again.';
export const RECORDS_STYLE_ID = 'records-panel-style';

// The server's defaults, used only if a line is missing from the answer
const DEFAULT_LINES = Object.freeze({
    done: 'Export logged. Duty manager notified.',
    again: "You've copied one record already. Another export tonight would be noticed.",
    empty: 'You already hold everything these records could tell you.'
});

const STYLE = `
.records-panel { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; padding: 4px 8px; background: #1c1c1c; border-bottom: 2px solid #3a3a3a; color: #e8f0e8; font: 18px/20px 'VT323', monospace; }
.records-btn { border-radius: 0; border: 2px solid #8a8a8a; min-height: 40px; }
.records-tag { border: 2px solid #8a8a8a; padding: 0 4px; border-radius: 0; }
.records-overlay { position: fixed; inset: 0; z-index: 1800; display: flex; align-items: center; justify-content: center; padding: 8px; box-sizing: border-box; background: rgba(0, 0, 0, 0.75); }
.records-window { display: flex; flex-direction: column; width: min(520px, 100%); max-height: 100%; min-height: 0; box-sizing: border-box; background: #1c1c1c; border: 2px solid #8a8a8a; border-radius: 0; color: #e8f0e8; font: 20px/22px 'VT323', monospace; }
.records-head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 4px 4px 12px; border-bottom: 2px solid #3a3a3a; }
.records-title { margin: 0; font: 8px/16px 'Press Start 2P', monospace; color: #e8f0e8; }
.records-x { flex: 0 0 auto; min-width: 40px; min-height: 40px; border: 2px solid #8a8a8a; border-radius: 0; background: #2a2a2a; color: #e8f0e8; font: 8px/16px 'Press Start 2P', monospace; cursor: pointer; }
.records-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding: 8px; }
.records-text { margin: 0 0 8px; overflow-wrap: anywhere; }
.records-note { color: #ffd866; }
.records-choice { display: block; width: 100%; box-sizing: border-box; min-height: 40px; margin: 0 0 4px; padding: 8px 12px; text-align: left; border: 2px solid #8a8a8a; border-radius: 0; background: #2a2a2a; color: #e8f0e8; font: inherit; overflow-wrap: anywhere; cursor: pointer; }
.records-choice:hover, .records-choice:focus-visible, .records-x:hover, .records-x:focus-visible { background: #3a4a3a; outline: 2px solid #ffd866; }
.records-choice:disabled { opacity: 0.6; cursor: default; }
`;

function ensureStyle(doc) {
    if (!doc?.head || doc.getElementById(RECORDS_STYLE_ID)) return;
    const s = doc.createElement('style');
    s.id = RECORDS_STYLE_ID;
    s.textContent = STYLE;
    doc.head.appendChild(s);
}

function el(doc, tag, cls, text) {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
}

const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

/** "the front desk records" -> "Front desk records". */
export function recordsLabel(name) {
    const bare = String(name ?? '').trim().replace(/^the\s+/i, '');
    return bare ? bare.charAt(0).toUpperCase() + bare.slice(1) : 'Records';
}

export function recordsLine(records, key) {
    const v = records?.lines?.[key];
    return typeof v === 'string' && v ? v : DEFAULT_LINES[key];
}

/** True once this desk's one record is taken: the desktop answer says so, or the case view does. */
export function recordsSpent(records, runtime = null) {
    if (!records) return false;
    if (records.spent === true) return true;
    const picks = runtime?.case?.recordsPicks;
    return !!picks && typeof records.pc === 'string' && Object.prototype.hasOwnProperty.call(picks, records.pc);
}

/**
 * What AskMenu reads: the suspects and names the chat would show, the desk's topics only (others dealt as
 * none), and `known` (topics held for certain). A clue only heard is not in `known`, so it stays on offer.
 */
export function recordsContext(records, win, runtime = null) {
    const social = win?.gameScenario?.social || {};
    const ded = social.deduction || {};
    const view = runtime?.topicClues?.() || ded.topicClues || {};
    const suspects = Array.isArray(ded.suspects) ? ded.suspects.map(String) : [];
    const people = Array.isArray(social.people) ? social.people : [];
    const names = {};
    for (const s of suspects) {
        const p = people.find((x) => x && x.id === s);
        const npc = typeof win?.npcManager?.getNPC === 'function' ? win.npcManager.getNPC(s) : null;
        names[s] = (p && (p.forms?.full || p.name)) || npc?.displayName || s;
    }
    const offered = Array.isArray(records?.topics) ? records.topics : TOPICS;
    const tiles = {};
    for (const t of TOPICS) {
        if (!offered.includes(t)) tiles[t] = 0;
        else if (view.tiles && view.tiles[t] !== undefined) tiles[t] = view.tiles[t];
    }
    const strings = isObj(ded.strings) ? ded.strings : {};
    return { suspects, names, asked: [], questions: view.chat?.questions, strings, tiles, known: view.known };
}

let openWindow = null;

/**
 * Opens the records window and returns { el, close }, or null with no `records` (a clean machine).
 *   pcId: the sign-in PC; records: the desktop answer's `records` key; route: the session's route, accepted
 *   for the callers' sake (the request carries only the PC); onClose(); onSpent() after a pick or a repeat.
 */
export function openRecordsWindow({ pcId, records, route = null, onClose = null, onSpent = null,
    runtime = null, doc = null, win = null } = {}) {
    if (!isObj(records) || typeof pcId !== 'string' || !pcId) return null;
    const w = win || (typeof window !== 'undefined' ? window : {});
    const d = doc || w.document || document;
    const rt = () => runtime || w.deductionRuntime || null;
    ensureStyle(d);
    openWindow?.close();

    const overlay = el(d, 'div', 'records-overlay');
    const box = el(d, 'div', 'records-window');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const head = el(d, 'div', 'records-head');
    const title = el(d, 'h3', 'records-title', recordsLabel(records.name));
    box.setAttribute('aria-label', title.textContent);
    const x = el(d, 'button', 'records-x', 'X');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    head.append(title, x);
    const body = el(d, 'div', 'records-body pixel-scroll');
    body.setAttribute('aria-live', 'polite');
    box.append(head, body);
    overlay.appendChild(box);

    const menu = new AskMenu({ speaker: null, ctx: () => recordsContext(records, w, rt()) });
    let busy = false;
    let gone = false;
    let unregister = null;
    const handle = { el: overlay, close };

    function close() {
        if (gone) return;
        gone = true;
        unregister?.();
        overlay.remove();
        if (openWindow === handle) openWindow = null;
        try { onClose?.(); } catch (e) { /* the opener's own business */ }
    }

    const text = (line, cls = '') => body.appendChild(el(d, 'p', cls ? `records-text ${cls}` : 'records-text', line));
    const choice = (label, onPress) => {
        const b = el(d, 'button', 'records-choice', label);
        b.type = 'button';
        b.addEventListener('click', (e) => { e.preventDefault?.(); e.stopPropagation?.(); if (!busy && !gone) onPress(); });
        body.appendChild(b);
        return b;
    };
    const clear = () => { body.replaceChildren(); body.scrollTop = 0; };
    const focusFirst = () => { try { (body.querySelector('button') || x).focus(); } catch (e) { /* no focus here */ } };

    /** One closing message: only X is left. */
    function showEnd(line, items = []) {
        clear();
        text(line);
        for (const item of items) text(item.text, 'records-note');
        focusFirst();
    }

    /** The current AskMenu level, with an optional note above it. */
    function showLevel(note = '') {
        const items = menu.items();
        clear();
        text(RECORDS_INTRO_TEXT);
        if (note) text(note, 'records-note');
        items.forEach((item, i) => choice(item.text, () => pick(i)));
        focusFirst();
    }

    function openWho(note = '') {
        if (!menu.open().length) { showEnd(note || recordsLine(records, 'empty')); return; }
        showLevel(note);
    }

    function pick(i) {
        const r = menu.choose(i);
        if (r.type === 'level') showLevel();
        else if (r.type === 'hub') close();
        else if (r.type === 'ask') showConfirm(r);
    }

    function showConfirm(r, note = '') {
        clear();
        if (note) text(note, 'records-note');
        text(r.question);
        text(RECORDS_CONFIRM_TEXT);
        choice(RECORDS_COPY_TEXT, () => send(r));
        choice(RECORDS_BACK_TEXT, () => showLevel());
        focusFirst();
    }

    const spent = () => {
        records.spent = true;
        try { onSpent?.(); } catch (e) { /* the button's tag only */ }
    };

    async function send(r) {
        if (busy || gone) return;
        busy = true;
        for (const b of body.querySelectorAll('button')) b.disabled = true;
        let res;
        try {
            const run = rt()?.recordsPick;
            res = typeof run === 'function'
                ? await run({ pc: pcId, suspect: r.about, topic: r.topic, place: records.name })
                : { ok: false, reason: 'request' };
        } catch (e) {
            res = { ok: false, reason: 'request' };
        }
        busy = false;
        // A pick that landed is recorded even with the window shut; nothing is drawn then
        if (res?.ok) spent();
        if (gone) return;
        if (res?.ok) {
            showEnd(res.line || recordsLine(records, res.repeat ? 'again' : 'done'), res.items || []);
        } else if (res?.reason === 'nothing_new') {
            openWho(res.line || recordsLine(records, 'empty'));
        } else if (res?.reason === 'not_admin') {
            showEnd(RECORDS_LOST_ADMIN_TEXT);
        } else if (res?.reason === 'closed') {
            showEnd(RECORDS_CLOSED_TEXT);
        } else if (res?.reason === 'not_staff' || res?.reason === 'not_offered') {
            showEnd(RECORDS_REFUSED_TEXT);
        } else {
            showConfirm(r, res?.reason === 'busy' ? '' : RECORDS_FAILED_TEXT);
        }
    }

    x.addEventListener('click', (e) => { e.preventDefault?.(); e.stopPropagation?.(); close(); });
    unregister = registerModal(close);
    openWindow = handle;
    d.body.appendChild(overlay);
    if (recordsSpent(records, rt())) showEnd(recordsLine(records, 'again'));
    else openWho();
    return handle;
}

/**
 * Mounts the button into `host` (the sign-in desktop) and returns { el, open, refresh, destroy }, or null
 * when the desktop answer has no `records`. Destroying it (the desktop closed) closes its window.
 */
export function mountRecordsPanel(host, { pcId, records, route = null, runtime = null, win = null } = {}) {
    if (!host || !isObj(records) || typeof pcId !== 'string' || !pcId) return null;
    const doc = host.ownerDocument || document;
    const w = win || doc.defaultView || window;
    ensureStyle(doc);
    const root = el(doc, 'div', 'records-panel');
    root.dataset.pcId = pcId;
    const button = el(doc, 'button', 'minigame-button records-btn', recordsLabel(records.name));
    button.type = 'button';
    button.id = 'records-btn';
    const tag = el(doc, 'span', 'records-tag', RECORDS_COPIED_TAG_TEXT);
    root.append(button, tag);
    host.insertBefore(root, host.querySelector('.desktop-background') || null);

    let current = null;
    const refresh = () => {
        const spent = recordsSpent(records, runtime || w.deductionRuntime);
        tag.hidden = !spent;
        tag.style.display = spent ? '' : 'none';
        root.dataset.spent = String(spent);
    };
    const open = () => {
        current = openRecordsWindow({ pcId, records, route, runtime, doc, win: w, onSpent: refresh, onClose: () => { current = null; refresh(); } });
        return current;
    };
    button.addEventListener('click', (e) => { e.preventDefault?.(); e.stopPropagation?.(); open(); });
    refresh();
    return { el: root, open, refresh, destroy() { current?.close(); root.remove(); } };
}
