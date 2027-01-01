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
 * `decorate(part, span, line)` may draw one span itself; it returns true when it has.
 */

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

export function createLineView(box, { decorate = null } = {}) {
    let drawn = [];
    let following = true;

    const noteScroll = () => { following = !(box.scrollHeight - box.scrollTop - box.clientHeight > FOLLOW_SLACK); };
    box.addEventListener('scroll', noteScroll);

    const toNewest = () => { if (following) box.scrollTop = box.scrollHeight; };

    function row(line) {
        const doc = box.ownerDocument;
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

    function reset() {
        drawn = [];
        box.textContent = '';
    }

    function draw(lines, after = null) {
        while (drawn.length && !lines.includes(drawn[0].spans)) drawn.shift().el.remove();
        let from = 0;
        if (drawn.length) {
            const at = lines.indexOf(drawn[drawn.length - 1].spans);
            if (at < 0) reset(); else from = at + 1;
        }
        if (!drawn.length && after) from = Math.max(from, lines.indexOf(after) + 1);
        for (let i = from; i < lines.length; i++) {
            const el = row(lines[i]);
            box.appendChild(el);
            drawn.push({ spans: lines[i], el });
        }
        const added = from < lines.length;
        // New lines start at the left edge: a table swiped sideways must not leave the next answer out of sight
        if (added && following) box.scrollLeft = 0;
        if (added) toNewest();
        return added;
    }

    return {
        draw,
        toNewest,
        reset,
        follow() { following = true; },
        drawn: () => drawn.map(d => d.spans),
        destroy() {
            box.removeEventListener('scroll', noteScroll);
            drawn = [];
        }
    };
}
