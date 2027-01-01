/**
 * LOG LINES
 * =========
 * The one drawer and follow rule for a trip's log, shared by the console and the read-only panel.
 * `createLineView(box, { decorate })` draws log lines into `box`, as text, and follows the newest
 * line until the player scrolls up.
 *
 *   draw(lines, after)  adds what is new; a line the log dropped goes. `after` is a line the screen
 *                       was cleared at: nothing up to it is drawn again. True when rows were added.
 *   toNewest()          scrolls to the end, while following.
 *   follow()            follow again (a line was just sent).
 *   reset()             empties the box.
 *   drawn()             the lines on screen (their span lists).
 *   destroy()           stops listening to the box.
 *
 * A change in the box's size is not a scroll: while following it goes to the newest line, and a player who has
 * scrolled up stays where they are.
 *
 * `decorate(part, span, line)` may draw one span itself; it returns true when it has.
 * `explain(line)` gives a line's note (cli-gen/explain.js by default; null turns notes off) and `weigh(line)` says
 * which is most worth one: of the lines since the last typed one that are in view, the heaviest (the first, on a
 * tie) shows "?". Until the player opens a note, once per game, a line at the end of the log says what the mark
 * is (`hint: false`: never).
 * A tap or click on
 * a line with one opens its note under it, and a second tap, or a tap on another line, closes it. With the
 * log focused, Up and Down pick such a line, "?" or Enter opens or closes its note, Escape closes it. One
 * note at a time; it is page-only (never in the log's lines) and goes with its line, on reset and on destroy.
 * A picked or opened line carries aria-expanded (and aria-describedby while open). A mouse click opens or closes
 * its note only after CLICK_DELAY, and a second press in that time cancels it, so no line moves before the browser
 * has selected a double-clicked word. Touch and keys act at once. A touch tap goes to the row under the finger's
 * own point (touchstart), and leaves the focus (and the phone keyboard) where it was, so that row does not move.
 */
import { explain as explainLine, explainWeight } from './cli-gen/explain.js';
import { hintWanted, hintDone } from './explain-hint.js';

/** Within this many pixels of the end counts as at the end. */
export const FOLLOW_SLACK = 24;

/** An advisory id (realism/advisory.js: `CVE-2027-924117`): a narrow log would break it at a hyphen. */
const ADVISORY_ID = /CVE-\d{4}-\d+/g;
/** The class of the span an id is kept whole in (css/network-console.css); the line's text is unchanged. */
export const NOBREAK_CLASS = 'network-term-nobreak';

/** `text` into `part`: as one text node, or with each advisory id in a no-break span when it has one. */
function fillText(part, text) {
    const t = String(text ?? '');
    const ids = [...t.matchAll(ADVISORY_ID)];
    if (!ids.length || part.classList.contains('network-term-id')) { part.textContent = t; return; }
    const doc = part.ownerDocument;
    let at = 0;
    for (const m of ids) {
        if (m.index > at) part.appendChild(doc.createTextNode(t.slice(at, m.index)));
        const keep = doc.createElement('span');
        keep.className = NOBREAK_CLASS;
        keep.textContent = m[0];
        part.appendChild(keep);
        at = m.index + m[0].length;
    }
    if (at < t.length) part.appendChild(doc.createTextNode(t.slice(at)));
}

/** Classes of the note feature (css/network-console.css). */
export const EXPLAINABLE_CLASS = 'network-term-explainable';
export const EXPLAIN_LAST_CLASS = 'network-term-explain-last';
export const NOTE_CLASS = 'network-term-explain';
/** The once-per-game line under the first "?", gone for good when any note is opened. */
export const HINT_CLASS = 'network-term-explain-hint';
export const HINT_TEXT = 'Lines marked ? have an explanation. Tap or click one to read it.';
/** How long a mouse click waits before it opens or closes a note: a double click's second press comes sooner. */
export const CLICK_DELAY = 250;
/** A press that moves further than this many pixels is a scroll or a drag, not a tap. */
const TAP_SLACK = 8;
/** What in a line is its own control: a press on it is that control's, never the note's. */
const CONTROL = 'button, a, input, select, textarea, label, [role="button"], [role="link"]';

/** Said of a log with no name of its own, for a screen reader. */
const KEYS_NOTE = 'Up and Down pick a line with an explanation; Enter opens it.';

let noteIds = 0;

export function createLineView(box, { decorate = null, explain = explainLine, weigh = explainWeight, hint = true } = {}) {
    let drawn = [];
    let following = true;
    // The open note: { entry, el }, or null
    let open = null;
    // The line picked with Up and Down (an entry of drawn), or null
    let picked = null;
    let press = null;
    // The line showing the "?" (an entry of drawn), the hint, and a mouse click's action still to come
    let marked = null;
    let hintEl = null;
    let clickTimer = null;
    // The note a mouse click opened, for a slow double click's second press to take back
    let tapped = null;
    const notes = typeof explain === 'function';
    const doc = box.ownerDocument;
    const win = doc.defaultView;

    // The box's height at the last scroll or draw: a change (the Stop button, a keyboard) is not the player's scroll
    let height = box.clientHeight;
    const noteScroll = () => {
        if (following && box.clientHeight !== height) { toNewest(); return; }
        height = box.clientHeight;
        const was = following;
        following = !(box.scrollHeight - box.scrollTop - box.clientHeight > FOLLOW_SLACK);
        // Back at the end: an answer that came while scrolled up gets its "?" now
        if (following && !was && notes) markLine();
    };
    box.addEventListener('scroll', noteScroll);
    // A change of size with no new line and no scroll. Scrolled up, the player's place is left alone
    const sizes = win?.ResizeObserver ? new win.ResizeObserver(() => toNewest()) : null;
    sizes?.observe(box);

    /** To the end, while following; the "?" is then chosen again from what is in view. Scrolled up, nothing moves. */
    function toNewest() {
        height = box.clientHeight;
        if (!following) return;
        box.scrollTop = box.scrollHeight;
        if (notes) markLine();
    }

    function row(line) {
        const el = doc.createElement('div');
        el.className = line.some(s => s.w !== undefined) ? 'network-term-line-out network-term-row' : 'network-term-line-out';
        for (const s of line) {
            const part = doc.createElement('span');
            part.className = ['network-term-span', s.w !== undefined ? 'network-term-cell' : '', s.cls || ''].filter(Boolean).join(' ');
            // The column's width as a variable: the css sets min-width from it, and caps it at the line on a narrow log
            if (Number.isInteger(s.w)) part.style.setProperty('--cell-w', `${s.w}ch`);
            if (!decorate?.(part, s, line)) fillText(part, s.text);
            el.appendChild(part);
        }
        return el;
    }

    /** The line's sentence, asked once per line. */
    function sentenceOf(entry) {
        if (!notes) return null;
        if (entry.note === undefined) {
            let t = null;
            try { t = explain(entry.spans); } catch (e) { t = null; }
            entry.note = typeof t === 'string' && t !== '' ? t : null;
            let w = 0;
            if (entry.note) try { w = Number(weigh(entry.spans)) || 0; } catch (e) { w = 0; }
            entry.weight = w;
        }
        return entry.note;
    }

    const explainable = () => drawn.filter(d => d.note);

    function removeHint() {
        hintEl?.remove();
        hintEl = null;
    }

    /** The lines with a note drawn since the player last typed one: the answer on screen. */
    function answer() {
        let from = drawn.length;
        while (from > 0 && drawn[from - 1].spans[0]?.cls !== 'prompt') from--;
        return drawn.slice(from).filter(d => d.note);
    }

    /** The once-per-game hint: the last thing in the log, next to the prompt, while there is a "?" to speak of. */
    function placeHint() {
        if (!hint || !(marked || answer().length) || !hintWanted()) { removeHint(); return; }
        if (!hintEl) {
            hintEl = doc.createElement('div');
            hintEl.className = HINT_CLASS;
            hintEl.textContent = HINT_TEXT;
            // It moves below each answer, and would be read out every time; the log's own description covers the keys
            hintEl.setAttribute('aria-hidden', 'true');
        }
        if (box.lastChild !== hintEl) box.appendChild(hintEl);
    }

    /**
     * The "?" mark (drawn by the css, so it is never copied): on the line most worth explaining of the answer's
     * lines that are wholly in view, or the last of them when none is; of the whole answer when the box has no
     * size. The first on a tie. With nothing to explain in the answer it stays where it was.
     */
    function markLine() {
        let list = answer();
        const b = box.getBoundingClientRect?.();
        if (b?.height > 0) {
            const seen = list.filter(d => {
                const r = d.el.getBoundingClientRect();
                return r.height > 0 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5;
            });
            // None wholly in view (a short log with the hint up): the one nearest the prompt
            list = seen.length ? seen : list.slice(-1);
        }
        if (list.length) marked = list.reduce((best, d) => (d.weight > best.weight ? d : best));
        for (const el of box.querySelectorAll(`.${EXPLAIN_LAST_CLASS}`)) if (el !== marked?.el) el.classList.remove(EXPLAIN_LAST_CLASS);
        marked?.el.classList.add(EXPLAIN_LAST_CLASS);
    }

    function cancelClick() {
        if (clickTimer === null) return;
        win?.clearTimeout(clickTimer);
        clickTimer = null;
    }

    function close() {
        if (!open) return;
        open.el.remove();
        open.entry.el.classList.remove('network-term-explain-open');
        open.entry.el.setAttribute('aria-expanded', 'false');
        open.entry.el.removeAttribute('aria-describedby');
        open = null;
    }

    /** Scroll just enough to show `el` when it is below (or above) the visible part of the log. */
    function reveal(el) {
        const b = box.getBoundingClientRect?.();
        const r = el.getBoundingClientRect?.();
        if (!b || !r || (b.height === 0 && r.height === 0)) return;
        if (r.bottom > b.bottom) box.scrollTop += Math.min(r.bottom - b.bottom, Math.max(0, r.top - b.top));
        else if (r.top < b.top) box.scrollTop -= b.top - r.top;
    }

    function openFor(entry) {
        close();
        const text = sentenceOf(entry);
        if (!text || !entry.el.isConnected) return;
        removeHint();
        hintDone();
        const el = doc.createElement('div');
        el.className = NOTE_CLASS;
        el.id = `network-term-explain-${++noteIds}`;
        // The log reads out what is added to it; a log that is not live yet gets a status of its own
        if (box.getAttribute('aria-live') !== 'polite') el.setAttribute('role', 'status');
        el.textContent = text;
        entry.el.after(el);
        entry.el.classList.add('network-term-explain-open');
        entry.el.setAttribute('aria-expanded', 'true');
        entry.el.setAttribute('aria-describedby', el.id);
        open = { entry, el };
        reveal(el);
    }

    function toggle(entry) {
        if (open?.entry === entry) close(); else openFor(entry);
    }

    function pick(entry) {
        if (picked && picked !== entry) picked.el.removeAttribute('tabindex');
        picked = entry;
        if (!entry) return;
        entry.el.setAttribute('tabindex', '-1');
        entry.el.setAttribute('aria-expanded', open?.entry === entry ? 'true' : 'false');
        entry.el.focus?.({ preventScroll: true });
        reveal(entry.el);
    }

    function forget(entry) {
        if (open?.entry === entry) close();
        if (picked === entry) picked = null;
        if (marked === entry) marked = null;
    }

    function reset() {
        cancelClick();
        close();
        picked = null;
        marked = null;
        hintEl = null;
        drawn = [];
        box.textContent = '';
    }

    function draw(lines, after = null) {
        while (drawn.length && !lines.includes(drawn[0].spans)) {
            const gone = drawn.shift();
            forget(gone);
            gone.el.remove();
        }
        let from = 0;
        if (drawn.length) {
            const at = lines.indexOf(drawn[drawn.length - 1].spans);
            if (at < 0) reset(); else from = at + 1;
        }
        if (!drawn.length && after) from = Math.max(from, lines.indexOf(after) + 1);
        for (let i = from; i < lines.length; i++) {
            const el = row(lines[i]);
            const entry = { spans: lines[i], el };
            if (sentenceOf(entry)) el.classList.add(EXPLAINABLE_CLASS);
            box.appendChild(el);
            drawn.push(entry);
        }
        const added = from < lines.length;
        // The hint goes in before the scroll, and the "?" is chosen after it (in toNewest)
        if (added && notes) placeHint();
        // New lines start at the left edge: a table swiped sideways must not leave the next answer out of sight
        if (added && following) box.scrollLeft = 0;
        if (added || box.clientHeight !== height) toNewest();
        return added;
    }

    const entryOf = (target) => {
        const el = target?.closest?.('.network-term-line-out');
        return el ? drawn.find(d => d.el === el) || null : null;
    };

    /** Text chosen by dragging (in the log or anywhere on the page). */
    function selecting() {
        try {
            const sel = win?.getSelection?.();
            return !!sel && !sel.isCollapsed && String(sel) !== '';
        } catch (e) { return false; }
    }

    function onPointerDown(e) {
        press = {
            x: e.clientX, y: e.clientY, top: box.scrollTop, left: box.scrollLeft, target: e.target,
            touch: e.pointerType === 'touch' || e.pointerType === 'pen', mouse: e.pointerType === 'mouse'
        };
    }

    /**
     * Chrome moves a touch's pointerdown and click to a nearby row (touch adjustment); touchstart's point is the
     * finger's own. What is under it is noted on the press for the click: a control, the note, the hint, a row, or
     * nothing (the box). A tap with more than one finger is ignored.
     */
    function onTouchStart(e) {
        if (!press) return;
        if (e.touches.length > 1) { press.many = true; return; }
        const { clientX: x, clientY: y } = e.touches[0];
        const hit = doc.elementFromPoint?.(x, y);
        const own = hit && box.contains(hit) ? hit : null;
        const held = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && y >= r.top && y < r.bottom; };
        press.spot = own?.closest?.(CONTROL) || own?.closest?.(`.${NOTE_CLASS}, .${HINT_CLASS}`)
            || drawn.find(d => held(d.el))?.el || box;
    }

    /**
     * A touch tap on a line would take the focus off the prompt: the keyboard goes, the console lays out again
     * and the tap lands on another row, or none. Stopping the mousedown keeps the focus; mouse selection is not touched.
     */
    function onMouseDown(e) {
        // A second press inside CLICK_DELAY: a double click, which selects a word and moves nothing
        cancelClick();
        if (!press?.touch || !doc.activeElement?.matches?.('input, textarea')) return;
        const lines = `.network-term-line-out, .${NOTE_CLASS}, .${HINT_CLASS}`;
        if ((press.spot || press.target)?.closest?.(lines)) e.preventDefault();
    }

    function onClick(e) {
        const p = press;
        press = null;
        if (e.defaultPrevented || e.button > 0) return;
        // The second click of a mouse's double click does nothing (a second tap is a tap)
        if (!p?.touch && e.detail > 1) {
            cancelClick();
            if (tapped && open === tapped) close();
            tapped = null;
            return;
        }
        tapped = null;
        if (p?.many) return;
        // A touch tap goes by the finger's own point; with no touchstart (a pen), by where the press landed
        const spot = p?.spot ?? p?.target;
        const target = p?.touch && spot?.isConnected ? spot : e.target;
        if (e.target?.closest?.(CONTROL) || target?.closest?.(CONTROL)) return;
        // A drag or a swipe is not a tap (a touch swipe makes no click, and a touch click's point may be moved)
        if (p && ((!p.touch && (Math.abs(e.clientX - p.x) > TAP_SLACK || Math.abs(e.clientY - p.y) > TAP_SLACK))
            || box.scrollTop !== p.top || box.scrollLeft !== p.left)) return;
        if (selecting()) return;
        const onNote = !!target?.closest?.(`.${NOTE_CLASS}`);
        const entry = onNote ? null : entryOf(target);
        if (!p?.mouse || !win) { act(entry); return; }
        cancelClick();
        clickTimer = win.setTimeout(() => {
            clickTimer = null;
            // The line may have left the log meanwhile, or text been chosen
            if ((entry && !(drawn.includes(entry) && entry.el.isConnected)) || selecting()) return;
            act(entry);
            tapped = open;
        }, CLICK_DELAY);
    }

    /** What a click does: opens or closes the line's note; anywhere else (the note, a line with none) closes. */
    function act(entry) {
        if (!entry || !entry.note) { close(); return; }
        if (picked && picked !== entry) picked.el.removeAttribute('tabindex');
        picked = entry;
        toggle(entry);
    }

    function onKey(e) {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        const list = explainable();
        if (['Escape', 'ArrowUp', 'ArrowDown', '?', 'Enter'].includes(e.key)) cancelClick();
        if (e.key === 'Escape') {
            if (!open) return;
            e.preventDefault();
            e.stopPropagation();
            close();
            return;
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            if (!list.length) return;
            e.preventDefault();
            const at = picked ? list.indexOf(picked) : -1;
            let next;
            if (at < 0) next = list[list.length - 1];
            else next = list[Math.max(0, Math.min(list.length - 1, at + (e.key === 'ArrowUp' ? -1 : 1)))];
            pick(next);
            return;
        }
        if (e.key === '?' || e.key === 'Enter') {
            // A button or link drawn in a line keeps its own Enter
            if (e.target !== box && e.target?.closest?.(CONTROL)) return;
            // A mark left on an older answer (this one came while scrolled up) is not the one meant
            const now = answer();
            const meant = now.length && !now.includes(marked) ? now[now.length - 1] : marked || list[list.length - 1];
            const entry = picked && drawn.includes(picked) ? picked : meant;
            if (!entry) return;
            e.preventDefault();
            if (picked !== entry) pick(entry);
            toggle(entry);
        }
    }

    /** A copy from the log leaves the notes and the hint out (the "?" mark is css, so it is never in the text). */
    function onCopy(e) {
        const extras = [open?.el, hintEl].filter(Boolean);
        if (!extras.length || !e.clipboardData) return;
        let sel;
        try { sel = win?.getSelection?.(); } catch (err) { return; }
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
        const range = sel.getRangeAt(0);
        if (!extras.some(el => range.intersectsNode?.(el))) return;
        const copy = range.cloneContents();
        for (const n of copy.querySelectorAll(`.${NOTE_CLASS}, .${HINT_CLASS}`)) n.remove();
        const holder = doc.createElement('div');
        holder.appendChild(copy);
        const text = [...holder.childNodes].map(n => n.textContent).join('\n');
        e.clipboardData.setData('text/plain', text);
        e.preventDefault();
    }

    if (notes) {
        if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '0');
        if (!box.hasAttribute('aria-label')) box.setAttribute('aria-description', KEYS_NOTE);
        box.addEventListener('pointerdown', onPointerDown);
        box.addEventListener('touchstart', onTouchStart, { passive: true });
        box.addEventListener('mousedown', onMouseDown);
        box.addEventListener('click', onClick);
        box.addEventListener('keydown', onKey);
        box.addEventListener('copy', onCopy);
    }

    return {
        draw,
        toNewest,
        reset,
        follow() { following = true; },
        drawn: () => drawn.map(d => d.spans),
        /** The open note's sentence, or null. */
        openNote: () => (open ? open.el.textContent : null),
        closeNote() { cancelClick(); close(); },
        destroy() {
            cancelClick();
            close();
            removeHint();
            box.removeEventListener('scroll', noteScroll);
            sizes?.disconnect();
            if (notes) {
                box.removeEventListener('pointerdown', onPointerDown);
                box.removeEventListener('touchstart', onTouchStart);
                box.removeEventListener('mousedown', onMouseDown);
                box.removeEventListener('click', onClick);
                box.removeEventListener('keydown', onKey);
                box.removeEventListener('copy', onCopy);
            }
            drawn = [];
            picked = null;
            marked = null;
        }
    };
}
