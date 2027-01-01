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
            if (!decorate?.(part, s, line)) part.textContent = s.text;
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
