// The casebook as a book (mock-up A, tmp/handover/be0-casebook-look/NOTES.md): a case with `casebook: "book"` draws its
// icon board as an open spread. Left page: one ledger row per suspect (face, name, a tile per clue in topic order, the
// verdict). Right page: the open person, the key (with the copies of each key clue in play), the clue counts or quests,
// switched by page-edge tabs. A clue on a person's page opens the key with the lines that use that clue marked (never who
// fits), and one button there goes back to the same person. On a phone (or a short landscape screen) it folds to one page, and the tabs are
// Everyone / Key / Quests; a row's name opens that person.
//
// Every clue in the ledger (tile, hearsay) shows its text and where the player got it on hover or keyboard focus; a
// tap or click pins it, and a second tap, its X, a tap elsewhere or Escape (closeIconLayers) closes it. The words come
// from casebook-entries.js, the one adapter that reads clue sources. The person page's rows already say it, so they have
// no pop-up.
//
// Kept from the icon board (deduction-icon-view.js), so tests, the tutorial and saved state still hold: the `.ded-icons`
// wrapper (with `.ded-narrow` on a phone), `.ded-card` rows, `.ded-cell` tiles with data-state, no clue id or clue art in
// a hidden tile, the verdict controls (markCell: mark-*, profile-*, reason-*), `.ded-outcome`, make-call / view-debrief,
// and the Key tab as [data-control="key-sheet"] with aria-expanded = the key shown. View state (open person,
// page, pinned clue) lives only in the controller's icon state: nothing new is saved.
// Scenario text is set with textContent everywhere (the shared h()). No "fits a key line" numerals or chip: that is the
// player's job.

import { fillString } from '../../systems/deduction-strings.js';
import { topicCluesView } from '../helpers/choice-gate.js';
import { favourDone, costLine } from '../helpers/influence-view.js';
import { h, icon, popState, teardownPop, headshot, deducedStamp } from './deduction-view.js';
import { jobIcon, pic, glyph, okIcon, keyLineEl, leaveKeyMark, markCell, questsSection, stripEl, sr, badgeImg, OUTCOME_KEY, GOOD, BASE, DIR, stopWatch, SHORT_BOARD_QUERY } from './deduction-icon-view.js';
import { bookRows, checkedText, clueText, cluesText, joinNames, proofLine, boxesFilled, ledgerPlaces } from './casebook-entries.js';
export { ledgerPlaces };

const UI = '/break_escape/assets/ui/';
/** The book's faces are drawn at whole-number scales set by its stylesheet (1x, 2x, 3x). */
const BIG_FACE = { scaled: true };
/** The fold: a phone, or a short landscape screen, gets one page. */
export const BOOK_NARROW_QUERY = '(max-width: 1000px), (max-height: 560px)';
const narrowNow = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(BOOK_NARROW_QUERY).matches;
/** A phone held sideways: the footer's words end the page's scroll, so the list gets the height; "Make the call" is pinned under the book. */
const shortNow = () => narrowNow() && !!window.matchMedia?.(SHORT_BOARD_QUERY).matches;

/** The small type icon of a topic: location, interest or belongings, read from the topic's id; null when none fits. */
export function topicType(id) {
    const s = String(id || '').toLowerCase();
    if (/loc|where|place|haunt/.test(s)) return 'location';
    if (/interest|want|hobby|like/.test(s)) return 'interest';
    if (/belong|carry|item|own|thing|appear|wear/.test(s)) return 'belongings';
    return null;
}
/**
 * The topic picture. A slot's own `icon` wins when it names a topic picture: topic-location, topic-interest(s) and
 * topic-belongings draw the book's type art, any other topic-* icon its file in the deduction icon folder. Otherwise (no
 * icon, or the icon board's slot-* column icons) today's choice: the type read from the topic's id, else the slot icon.
 */
export function topicArt(tp) {
    const own = typeof tp.icon === 'string' && /^topic-[a-z0-9-]+$/.test(tp.icon) ? tp.icon : null;
    if (own) {
        const m = /^topic-(location|interests?|belongings)$/.exec(own);
        if (m) { const t = m[1] === 'interests' ? 'interest' : m[1]; return { type: t, src: `${UI}casebook_type_${t}.png` }; }
        return { type: null, src: `${DIR}${own}.png` };
    }
    const t = topicType(tp.id);
    if (t) return { type: t, src: `${UI}casebook_type_${t}.png` };
    return okIcon(tp.icon) ? { type: null, src: `${DIR}${String(tp.icon).split('/')[0]}.png` } : null;
}
function typeIcon(tp, cls = 'ded-book-type') {
    const a = topicArt(tp);
    if (!a) return null;
    return h('img', { class: cls, src: a.src, alt: '', 'aria-hidden': 'true', ...(a.type ? { 'data-type': a.type } : {}) });
}

/** The book's view state, added to the icon state on first use. */
function bookState(st) {
    if (!st.book) st.book = { page: 'person', person: null, phone: 'all' };
    if (!('clueTip' in st)) st.clueTip = null;
    return st.book;
}

// ---------------------------------------------------------------- the clue text (hover, focus, tap)

/** Place a tip box beside its anchor: below, else above, else to the side; inside the viewport; never over the anchor. */
export function placeTip(tip, anchor) {
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    // the anchor and its own label (a column head's short word hangs under the button): the words never cover either
    const r = anchor.getBoundingClientRect();
    const lab = anchor.querySelector ? anchor.querySelector('.ded-slot-short') : null;
    const lr = lab ? lab.getBoundingClientRect() : null;
    const a = lr && (lr.width || lr.height)
        ? { left: Math.min(r.left, lr.left), right: Math.max(r.right, lr.right), top: Math.min(r.top, lr.top), bottom: Math.max(r.bottom, lr.bottom) }
        : { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    a.width = a.right - a.left;
    const w = tip.offsetWidth || 0;
    const ht = tip.offsetHeight || 0;
    const gap = 4;
    const clampX = (x) => Math.max(gap, Math.min(x, vw - w - gap));
    const clampY = (y) => Math.max(gap, Math.min(y, vh - ht - gap));
    let x; let y; let side;
    if (a.bottom + gap + ht <= vh - gap) { side = 'below'; y = a.bottom + gap; x = clampX(a.left + a.width / 2 - w / 2); }
    else if (a.top - gap - ht >= gap) { side = 'above'; y = a.top - gap - ht; x = clampX(a.left + a.width / 2 - w / 2); }
    else if (a.right + gap + w <= vw - gap) { side = 'right'; x = a.right + gap; y = clampY(a.top); }
    else { side = 'left'; x = Math.max(gap, a.left - gap - w); y = clampY(a.top); }
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(y)}px`;
    tip.dataset.side = side;
    return side;
}

function tipBox(root, st, rerender, S) {
    let tip = root.querySelector('.ded-cluetip');
    if (!tip) {
        const x = h('button', { type: 'button', class: 'ded-btn ded-cluetip-close', 'data-control': 'cluetip-close', text: 'X', 'aria-label': S.bookCloseClue });
        // focus goes back to the clue, and its words stay shut there (as after a second click)
        x.addEventListener('click', () => { const id = st.clueTip; st.clueTip = null; st.shut = id; st.refocus = id; rerender(); });
        tip = h('div', { class: 'ded-cluetip', id: 'ded-cluetip', role: 'tooltip', hidden: true }, h('span', { class: 'ded-cluetip-text' }), x);
        root.appendChild(tip);
    }
    return tip;
}

function showTip(root, st, anchor, rerender, S, pinned) {
    const tip = tipBox(root, st, rerender, S);
    tip.querySelector('.ded-cluetip-text').textContent = anchor.dataset.tipText || '';
    tip.dataset.for = anchor.dataset.tip;
    tip.classList.toggle('is-pinned', !!pinned);
    tip.hidden = false;
    // pinned words hold a button, so they are a note, not a tooltip (m5)
    if (pinned) tip.setAttribute('role', 'note'); else tip.setAttribute('role', 'tooltip');
    st.tipFor = anchor.dataset.tip;
    for (const el of root.querySelectorAll('[aria-describedby="ded-cluetip"]')) el.removeAttribute('aria-describedby');
    anchor.setAttribute('aria-describedby', 'ded-cluetip');
    if (anchor.dataset.new === 'true') {
        // the card it was first shown for keeps its "New." while it stays open (a tap or Enter pins it next)
        st.newOpen = anchor.dataset.tip;
        if (!st.looked) st.looked = new Set();
        st.looked.add(anchor.dataset.fact);
        delete anchor.dataset.new;
        if (anchor.dataset.tipPlain) { anchor.dataset.tipText = anchor.dataset.tipPlain; delete anchor.dataset.tipPlain; }
        for (const el of anchor.querySelectorAll('.ded-book-new, .ded-new')) el.remove();
    }
    placeTip(tip, anchor);
}
function hideTip(root, st) {
    const tip = root.querySelector('.ded-cluetip');
    if (!tip || st.clueTip) return;
    tip.hidden = true;
    st.tipFor = null;
    for (const el of root.querySelectorAll('[aria-describedby="ded-cluetip"]')) el.removeAttribute('aria-describedby');
}

/** True when a mouse event comes from a pointer that has not moved since the last redraw (root._still, root._ptr). */
function stillPointer(root, e) {
    const p = root._ptr;
    return !!(root._still && p && e && e.clientX === p.x && e.clientY === p.y);
}

/** Make an element a clue: hover and focus show its words, a click pins or unpins them. */
function clueAnchor(el, id, text, ctx) {
    const { root, st, rerender, S } = ctx;
    el.dataset.tip = id;
    el.dataset.tipText = text;
    // only a pointer that moved opens words: a redraw puts a fresh element under a resting pointer, and the browser's
    // mouseenter for it (same place as the last move) must not reopen what Escape, X or a second click closed
    el.addEventListener('mouseenter', (e) => { if (stillPointer(root, e)) return; if (!st.clueTip) { st.shut = null; showTip(root, st, el, rerender, S, false); } });
    el.addEventListener('mouseleave', () => hideTip(root, st));
    // st.shut: the clue a second click closed, or '*' after Escape (the focus a redraw hands back shows nothing)
    // a focus moved here from another element is the player's own move: an earlier Escape no longer holds it shut
    el.addEventListener('focus', (e) => { if (e.relatedTarget && st.shut === '*') st.shut = null;
        if (st.shut === id || st.shut === '*') return;
        if (!st.clueTip || st.clueTip === id) showTip(root, st, el, rerender, S, st.clueTip === id); });
    // a blur from a redraw has no relatedTarget: the closed clue stays closed when its focus comes back
    el.addEventListener('blur', (e) => { if (e.relatedTarget && st.shut) st.shut = null; hideTip(root, st); });
    el.addEventListener('click', () => {
        const shut = st.clueTip === id;
        st.clueTip = shut ? null : id;
        st.refocus = id;
        // a second click closes the words: the focus handed back after the redraw must not show them again
        st.shut = shut ? id : null;
        rerender();
    });
    return el;
}

// ---------------------------------------------------------------- the ledger (left page, or the phone's Everyone)

const lookedOf = (ctx) => { if (!ctx.st.looked) ctx.st.looked = new Set(); return ctx.st.looked; };

/** Lines a column heading takes at `chars` letters a line: words wrap, and a longer word breaks. */
export function headLines(text, chars) {
    const per = Math.max(1, chars);
    let lines = 0, used = 0;
    for (const word of String(text).trim().split(/\s+/).filter(Boolean)) {
        if (used && used + 1 + word.length <= per) { used += 1 + word.length; continue; }
        lines += Math.ceil(word.length / per);
        used = word.length % per || per;
    }
    return lines;
}

function tileEl(t, i, s, tp, ctx, groups = null) {
    const state = t.state === 'found' ? 'shown' : t.state === 'destroyed' ? 'destroyed' : 'hidden';
    const b = h('button', { type: 'button', class: `ded-cell ded-tile ded-book-tile ded-cell-${state}`, 'data-state': state, 'data-slot': t.slot,
        'data-control': `tile-${i}`, 'data-suspect': s, 'data-tile': i, 'aria-label': t.aria || t.alt || '' });
    if (t.state === 'found') {
        b.setAttribute('data-fact', t.fact);
        // a clue someone only told you is drawn in pencil (hearsay) until something found backs it
        const told = !!(t.entry && t.entry.told);
        b.classList.add(told ? 'ded-book-told' : 'ded-ink');
        b.appendChild(glyph(t.icon) || h('span', { class: 'ded-q', 'aria-hidden': 'true', text: '?' }));
        if (told) b.appendChild(h('img', { class: 'ded-book-pencil', src: `${UI}casebook_pencil.png`, alt: '', 'aria-hidden': 'true' }));
        // "new": a clue that came in since the player last looked (the runtime's ded_seen, written when the board closes), and
        // not yet looked at in this sitting (hover, focus or tap): a small red mark in the tile's corner, never on an empty tile
        if (t.badges.includes('new') && !lookedOf(ctx).has(t.fact)) {
            b.dataset.new = 'true';
            b.append(h('span', { class: 'ded-book-new', 'aria-hidden': 'true' }), sr('ded-new', ctx.model.labels.cellNew));
        }
        if (t.badges.includes('marked')) b.append(badgeImg('star', BASE), h('span', { class: 'ded-sr ded-marked', text: ctx.model.labels.markedWord }));
        const words = groups ? cluesText(groups, ctx.S, ctx.topic) : clueText(t, ctx.S, ctx.topic);
        const id = `${s}:t${i}`;
        // seen already, but its pinned card is the one first shown as new: it says so for as long as it stays open
        if (b.dataset.new !== 'true' && ctx.st.clueTip === id && ctx.st.newOpen === id) return clueAnchor(b, id, `${ctx.model.labels.cellNew}. ${words}`, ctx);
        if (b.dataset.new !== 'true') return clueAnchor(b, id, words, ctx);
        // while new, its card says so; showTip drops the word once it has been seen (dataset.tipPlain)
        b.dataset.tipPlain = words;
        return clueAnchor(b, id, `${ctx.model.labels.cellNew}. ${words}`, ctx);
    }
    // not found: only the topic's type icon, faded, and the public words (no clue, no clue art)
    const ty = typeIcon(tp, 'ded-book-type ded-book-empty-ic');
    if (ty) b.appendChild(ty);
    if (t.state === 'destroyed') b.appendChild(badgeImg('mark-cross', BASE));
    b.appendChild(sr('ded-out-text', t.aria || t.alt || ''));
    b.setAttribute('title', t.aria || t.alt || '');
    return b;
}

function hearsayEl(x, k, s, ctx, inPlace = null, groups = null) {
    const b = h('button', { type: 'button', class: `ded-hs ded-book-hs ded-hs-${x.state}`, 'data-fact': x.fact, 'data-state': x.state, 'data-suspect': s, 'data-slot': x.slot, 'aria-label': x.aria,
        ...(inPlace === null ? {} : { 'data-tile': inPlace, 'data-control': `tile-${inPlace}` }) },
        okIcon(x.icon) ? pic(x.icon, 'ded-hs-icon') : h('span', { class: 'ded-hs-short', text: x.short || x.label }),
        h('img', { class: 'ded-book-pencil', src: `${UI}casebook_pencil.png`, alt: '', 'aria-hidden': 'true' }));
    return clueAnchor(b, `${s}:h${k}`, groups ? cluesText(groups, ctx.S, ctx.topic) : clueText(x, ctx.S, ctx.topic), ctx);
}

/** The ledger's verdict: read-only, the mark's icon and word (the buttons are on the person page). */
function markTag(model, s, sx) {
    const L = model.labels;
    if (sx.locked) return h('span', { class: 'ded-book-verdict is-locked', 'data-control': `verdict-${s}`, 'data-mark': sx.mark || 'undecided' }, h('span', { class: 'ded-book-vword', text: sx.lockedText || '' }));
    const mark = sx.mark === 'guilty' || sx.mark === 'clear' ? sx.mark : 'undecided';
    const prof = mark === 'guilty' && sx.profile ? (model.profiles || []).find((p) => p.id === sx.profile) : null;
    const word = mark === 'guilty' ? `${L.markGuilty}${prof && prof.label ? ` ${prof.label}` : ''}` : mark === 'clear' ? L.markClear : L.markUndecided;
    const src = mark === 'guilty' ? `${DIR}suspect-guilty.png` : mark === 'clear' ? `${DIR}suspect-clear.png` : `${BASE}mark-question.png`;
    return h('span', { class: `ded-book-verdict is-${mark}`, 'data-control': `verdict-${s}`, 'data-mark': mark, role: 'img', 'aria-label': `${sx.name}: ${word}` },
        h('img', { class: 'ded-book-vicon', src, alt: '', 'aria-hidden': 'true' }), h('span', { class: 'ded-book-vword', 'aria-hidden': 'true', text: word }));
}

function verdictEl(model, s, sx, row, handlers, pop, st, msgs, ctx) {
    // a quest case keeps markCell in the row (it shows only the stamps there); otherwise the row shows the mark, read-only
    const quests = !!model.iconBoard.quests;
    const mc = quests || row.result ? markCell(model, s, sx, row, handlers, pop, st) : h('div', { class: 'ded-markcell ded-book-vcell' }, model.closed ? null : markTag(model, s, sx));
    if (row.result) {
        const word = handlers.S[OUTCOME_KEY[row.result.outcome]] || '';
        mc.appendChild(h('span', { class: `ded-outcome ded-stamp ${GOOD.has(row.result.outcome) ? 'ded-good' : 'ded-bad'}`, 'data-suspect': s },
            icon(row.result.stamp.badge === 'tick' ? 'mark-tick' : 'mark-cross'), h('span', { class: 'ded-outcome-word', text: word }), h('span', { class: 'ded-stamp-noun', text: row.result.stamp.noun })));
        if (row.result.deduced) {
            const first = typeof handlers.deducedSeen === 'function' ? !handlers.deducedSeen(s) : false;
            const line = ctx.ib.keyLines.find((x) => x.profile === row.result.deduced.profile);
            mc.appendChild(deducedStamp(handlers.S, row.result.deduced.profile, line ? line.label : '', first));
            if (first) st.deducedFresh.push(s);
        }
        if (row.result.live && !st.announced.has(s)) { st.announced.add(s); msgs.push(`${sx.name}. ${word}`); }
    }
    return mc;
}

/**
 * One tab stop per ledger row, as on the icon board (m6): the row's last focused box (st.rove) takes Tab, the arrow keys,
 * Home and End move inside the row.
 */
function roveRow(tiles, s, st) {
    if (!st.rove) st.rove = {};
    const all = [...tiles.querySelectorAll('button[data-tile]')];
    if (!all.length) return;
    const at = all.findIndex((b) => Number(b.dataset.tile) === st.rove[s]);
    all.forEach((b, j) => {
        b.setAttribute('tabindex', j === (at < 0 ? 0 : at) ? '0' : '-1');
        b.addEventListener('focus', () => { st.rove[s] = Number(b.dataset.tile); });
        b.addEventListener('keydown', (e) => {
            const next = { ArrowRight: j + 1, ArrowDown: j + 1, ArrowLeft: j - 1, ArrowUp: j - 1, Home: 0, End: all.length - 1 }[e.key];
            if (next === undefined) return;
            e.preventDefault();
            const target = all[Math.max(0, Math.min(all.length - 1, next))];
            all.forEach((x) => x.setAttribute('tabindex', '-1'));
            target.setAttribute('tabindex', '0');
            target.focus();
        });
    });
}

function ledger(book, ctx, msgs) {
    const { model, handlers, st, ib } = ctx;
    const pop = ctx.pop;
    const list = h('ul', { class: 'ded-cards ded-book-ledger' });
    const S = ctx.S;
    const widest = Object.fromEntries(book.topics.map((tp) => [tp.id, Math.max(1, ...book.rows.map((r) => r.tiles.filter((t) => t.slot === tp.id).length))]));
    for (const br of book.rows) {
        const s = br.suspect;
        const r = br.row;
        const sx = model.suspects.find((x) => x.id === s);
        if (!sx) continue;
        const open = ctx.bs.person === s;
        const card = h('li', { class: `ded-card ded-book-row${open ? ' is-open' : ''}`, 'data-suspect': s, 'data-full': String(!!r.full) });
        const who = h('button', { type: 'button', class: 'ded-book-who', 'data-control': `person-${s}`, 'aria-pressed': String(open) },
            headshot(s, handlers.social, BIG_FACE), h('span', { class: 'ded-card-who' }, h('span', { class: 'ded-name', text: sx.name }), sx.role ? h('span', { class: 'ded-role', text: sx.role }) : null));
        // opening a person's page is looking at their clues: their "new" marks go (ded_seen is still written when the board closes)
        who.addEventListener('click', () => {
            // the page on show was looked at too: leaving it clears its marks (the first person's page the book opens on)
            const was = !narrowNow() && ctx.bs.page === 'person' && ctx.bs.person !== s ? book.rows.find((x) => x.suspect === ctx.bs.person) : null;
            if (was) for (const t of was.tiles) if (t.entry) lookedOf(ctx).add(t.fact);
            for (const t of br.tiles) if (t.entry) lookedOf(ctx).add(t.fact); ctx.bs.person = s; ctx.bs.page = 'person'; ctx.bs.phone = 'person'; st.keyOpen = false; st.clueTip = null; st.focusHead = narrowNow(); ctx.rerender(); });
        card.appendChild(who);
        const tiles = h('div', { class: 'ded-book-tiles' });
        const placed = ledgerPlaces(br);
        for (const tp of book.topics) {
            // as wide as the widest row's group for the topic, so every row's tiles stay under the heads (m7)
            const box = h('div', { class: 'ded-tilegroup', role: 'group', 'aria-label': tp.label, 'data-slot': tp.id, style: `--n: ${widest[tp.id]}` });
            // clues heard with no free box: a "+n" on the topic's last hearsay box (else its last found one), whose words
            // list them after its own, so one box shown plus n more; all of them are on the person page too
            const over = (placed.over[tp.id] || []).map((g) => g.map((j) => br.hearsay[j]));
            const mine = br.tiles.map((t, i) => i).filter((i) => br.tiles[i].slot === tp.id);
            const host = !over.length ? -1 : [...mine].reverse().find((i) => placed.has(i)) ?? [...mine].reverse().find((i) => br.tiles[i].entry) ?? -1;
            const moreWords = over.length ? fillString(S.bookMoreHeard, { n: over.length }) : '';
            for (const i of mine) {
                const t = br.tiles[i];
                const k = placed.get(i);
                const others = (placed.also.get(i) || []).map((j) => br.hearsay[j]);
                const groups = [[k === undefined ? t : br.hearsay[k], ...others], ...(i === host ? over : [])];
                const el = k === undefined ? tileEl(t, i, s, tp, ctx, groups) : hearsayEl(br.hearsay[k], k, s, ctx, i, groups);
                if (i === host) {
                    el.appendChild(h('span', { class: 'ded-book-moreheard', 'aria-hidden': 'true', text: `+${over.length}` }));
                    el.setAttribute('aria-label', `${el.getAttribute('aria-label') || ''}. ${moreWords}`.replace(/^\. /, ''));
                }
                box.appendChild(el);
            }
            // no box to carry them (every tile of the topic lost or out of reach): the count is a clue of its own
            if (over.length && host < 0) {
                const b = h('button', { type: 'button', class: 'ded-book-moreheard is-alone', 'aria-label': moreWords }, h('span', { 'aria-hidden': 'true', text: `+${over.length}` }));
                box.appendChild(clueAnchor(b, `${s}:m-${tp.id}`, cluesText(over, S, ctx.topic), ctx));
            }
            tiles.appendChild(box);
        }
        roveRow(tiles, s, st);
        card.appendChild(tiles);
        const mc = verdictEl(model, s, sx, r, handlers, pop, st, msgs, ctx);
        card.appendChild(mc);
        if (mc.dataset.pop) { card.classList.add('ded-card-pop'); if (mc.popoverEl) card.appendChild(mc.popoverEl); }
        if (r.result) card.appendChild(stripEl(r, r.result, ib, handlers.S, sx.name));
        list.appendChild(card);
    }
    return list;
}

// ---------------------------------------------------------------- the key, with the copies of each clue in play

function copiesOf(ib) {
    const out = {};
    for (const hd of ib.heads) for (const x of hd.supply) if (okIcon(x.icon)) out[String(x.icon).split('/')[0]] = x.count;
    return out;
}
/** "x1" says something only where a count can be more than one: in a case where every clue is one of a kind, it is left out. */
const showCount = (copies, n) => n !== 1 || Object.values(copies).some((v) => v > 1);

/**
 * The copies in play beside each clue of a key line. A has / not term holds one icon; an "any 3 of these" term
 * (.ded-term-atleast, be0/clue-engine) holds one .ded-keyframe per listed clue with data-clue-icon, and each gets its own.
 */
export function addCopies(el, copies, S, people = false) {
    const tag = (n) => (n && people ? peopleTag(n, S) : h('span', { class: `ded-copies${n ? '' : ' is-none'}`, 'data-copies': String(n),
        'aria-label': n ? copiesWords(n, S) : S.bookNoCopies, text: n ? copiesWords(n, S) : '-' }));
    const baseOfImg = (img) => (img ? (img.getAttribute('src') || '').split('/').pop().replace(/\.png$/, '') : null);
    for (const term of el.querySelectorAll('.ded-term-has, .ded-term-not, .ded-term-atleast')) {
        if (term.classList.contains('ded-term-atleast')) {
            for (const fr of term.querySelectorAll('.ded-keyframe')) {
                const base = fr.dataset.clueIcon || baseOfImg(fr.querySelector('.ded-glyph-img'));
                if (base && base in copies && showCount(copies, copies[base])) fr.appendChild(tag(copies[base]));
            }
            continue;
        }
        const base = baseOfImg(term.querySelector('.ded-glyph-img'));
        if (base && base in copies && showCount(copies, copies[base])) term.appendChild(tag(copies[base]));
    }
    return el;
}

/**
 * The key's clue icons as buttons: each shows the clue's name on hover, keyboard focus and tap, with the same card
 * the ledger's clues use (clueAnchor). Runs after addCopies, which reads the frames' classes and data.
 */
export function keyNames(el, ctx) {
    const { S } = ctx;
    const button = (vis, words) => {
        const b = h('button', { type: 'button', class: `${vis.className} ded-book-keybtn`, 'aria-label': words });
        for (const [k, v] of Object.entries(vis.dataset)) b.dataset[k] = v;
        while (vis.firstChild) b.appendChild(vis.firstChild);
        vis.replaceWith(b);
        ctx.keyTips = (ctx.keyTips || 0) + 1;
        clueAnchor(b, `key-${ctx.keyTips}`, words, ctx);
    };
    // "any N of these" (.ded-term-atleast, be0/clue-engine): one frame per clue, each named from its own cap, else its icon
    const byIcon = {};
    for (const [id, c] of Object.entries(ctx.handlers?.social?.deduction?.clues || {})) {
        if (c && typeof c.icon === 'string') byIcon[c.icon.split('/')[0]] = (typeof c.label === 'string' && c.label.trim()) || id;
    }
    const readable = (x) => { const w = String(x || '').replace(/^ic[_-]+/i, '').replace(/[_-]+/g, ' ').trim(); return w ? w[0].toUpperCase() + w.slice(1) : ''; };
    for (const term of el.querySelectorAll('.ded-term-atleast')) {
        for (const fr of [...term.querySelectorAll('.ded-keyframe')]) {
            const cap = fr.querySelector('.ded-cap');
            const img = fr.querySelector('.ded-glyph-img');
            const base = fr.dataset.clueIcon || (img ? (img.getAttribute('src') || '').split('/').pop().replace(/\.png$/, '') : '');
            const name = (cap && cap.textContent.trim()) || byIcon[base] || readable(base);
            if (name) button(fr, name);
        }
    }
    for (const term of el.querySelectorAll('.ded-term')) {
        if (term.classList.contains('ded-term-atleast')) continue;
        const cap = term.querySelector(':scope > .ded-cap, :scope > .ded-keyframe > .ded-cap');
        const vis = term.querySelector(':scope > .ded-keyframe, :scope > .ded-nochip');
        const name = cap ? cap.textContent.trim() : '';
        if (!vis || !name) continue;
        // the caption of a "no" term may already start with the word
        const says = name.toLowerCase().startsWith(`${S.leafNo} `.toLowerCase());
        button(vis, term.dataset.kind === 'not' && !says ? `${S.leafNo} ${name}` : name);
    }
    return el;
}

/** "1 copy", "2 copies": the key and the counts say copies in words, since "x2" read as a sum. */
export function copiesWords(n, S) {
    return fillString(n === 1 ? (S.bookCopyOne || '<n> copy') : (S.bookCopiesMany || '<n> copies'), { n });
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** How many suspects, as a word ("five"). */
const suspectsWord = (model) => { const n = (model.suspects || []).length; return NUMBER_WORDS[n] || String(n); };

/** "Two people have one of these": the Counts page of a topicClues case, where "2 copies" did not say of what. */
function haveWords(n, S) {
    const line = fillString(n === 1 ? S.bookHaveOne : S.bookHaveMany, { n: NUMBER_WORDS[n] || String(n) });
    return line.charAt(0).toUpperCase() + line.slice(1);
}

/** The tag beside an icon on the Key and Person pages of a topicClues case: the number, with the Counts page's words. */
function peopleTag(n, S) {
    const words = haveWords(n, S);
    return h('span', { class: 'ded-copies', 'data-copies': String(n), role: 'img', 'aria-label': words, title: words, text: String(n) });
}

/**
 * The book key's "any n of these" frames (topicClues cases): the caption in words ("Any three of these", n from the rule),
 * each frame's clue name as a visible caption under its picture, and the term a labelled group rather than an image,
 * since role="img" hides the clue buttons inside it from screen readers. Runs before addCopies and keyNames.
 */
function bookAtLeast(el, line, S) {
    const terms = [];
    for (const alt of line.alts || []) for (const t of alt || []) if (t && (t.kind === 'atLeast' || t.kind === 'notAtLeast')) terms.push(t);
    el.querySelectorAll('.ded-term-atleast').forEach((box, i) => {
        const t = terms[i];
        if (!t) return;
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', t.alt);
        const n = NUMBER_WORDS[t.n] || String(t.n);
        const cap = box.querySelector(':scope > .ded-times');
        const words = fillString(t.kind === 'notAtLeast' ? S.bookNotAtLeastOf : S.bookAtLeastOf, { n });
        if (cap && words) { cap.textContent = words[0].toUpperCase() + words.slice(1); cap.classList.add('ded-book-anycap'); }
        box.querySelectorAll(':scope > .ded-keyframe').forEach((fr, k) => {
            const x = t.of[k];
            if (x && x.alt && !fr.querySelector('.ded-cap')) fr.appendChild(h('span', { class: 'ded-cap', text: x.alt }));
        });
    });
    return el;
}

/** A "+" wraps with the term after it, so a row never ends on one. */
function keepPlus(el) {
    for (const join of el.querySelectorAll('.ded-alt > .ded-join')) {
        const pair = h('span', { class: 'ded-joined' });
        join.replaceWith(pair);
        pair.append(join, pair.nextElementSibling);
    }
}

/** Does this case draw its key as lines of clue pictures (a quests case without topicClues has its rules as text)? */
const drawsKeyLines = (ctx) => (!ctx.ib.quests || ctx.topic) && ctx.ib.keyLines.length > 0;

/** The clue picture a key button shows, by its full id: "x" and "x/none" share a file but are different clues. */
const keyIconOf = (b) => b.querySelector('.ded-glyph')?.dataset.icon || null;
const iconBase = (id) => String(id || '').split('/')[0];
const isNoTerm = (b) => !!b.closest('.ded-term-not');
/** A "no x" picture is about x both ways: a clue that somebody has it, and one that they have none. */
const usesClue = (b, icon) => { const id = keyIconOf(b); return !!id && (id === icon || (isNoTerm(b) && iconBase(id) === iconBase(icon))); };

/** Open the key from a clue on a person's page. Only the clue's own picture is matched to the lines: nothing about the person. */
function openKeyFor(ctx, mark) {
    const { bs, st } = ctx;
    bs.keyMark = mark;
    if (narrowNow()) st.keyOpen = true; else bs.page = 'key';
    st.clueTip = null;
    st.focusSel = '[data-control="key-back"]';
    st.scrollMark = true;
    globalThis.window?.tutorialCasebook?.noteKeyShown?.();
    ctx.rerender();
}

/** Mark the lines that use the clue the player came from, and return the way back with what the marks mean. */
function keyMarkEl(ctx, lines) {
    const { bs, st, S } = ctx;
    const m = bs.keyMark;
    let n = 0;
    let no = false;
    for (const line of lines.children) {
        const hits = [...line.querySelectorAll('.ded-book-keybtn')].filter((b) => usesClue(b, m.icon));
        if (!hits.length) continue;
        n += 1;
        if (hits.some(isNoTerm) && !String(m.icon).endsWith('/none')) no = true;
        line.classList.add('is-marked');
        line.setAttribute('aria-current', 'true');
        for (const b of hits) b.classList.add('is-marked');
    }
    const back = h('button', { type: 'button', class: 'ded-book-keybackbtn', 'data-control': 'key-back', 'aria-describedby': 'ded-book-keymark', text: fillString(S.bookKeyBack, { name: m.name }) });
    back.addEventListener('click', () => { leaveKeyMark(st); ctx.rerender(); });
    const where = fillString(n > 1 ? S.bookKeyOnLines : n ? S.bookKeyOnLine : S.bookKeyOnNone, { clue: m.label });
    return h('div', { class: 'ded-book-keyback' }, back,
        h('p', { class: 'ded-line ded-book-keymark', id: 'ded-book-keymark', text: no ? `${where} ${S.bookKeySaysNo}` : where }));
}

function keyPage(ctx) {
    const { ib, S } = ctx;
    const copies = copiesOf(ib);
    // a topicClues case keeps quests and still has a key of lines; only the lodge's quests cases show the rules as text here
    const topicCase = isObj(ctx.handlers?.social?.deduction?.topicClues);
    const drawLines = !ib.quests || topicCase;
    const sec = h('section', { class: 'ded-key ded-book-key', 'aria-label': ib.keyHeading }, h('h3', { class: 'ded-h ded-key-title', text: ib.keyHeading }));
    // a topicClues case says what the numbers count, under the title: never two of one clue to one person, so people
    if (topicCase && S.bookKeyCopies) sec.appendChild(h('p', { class: 'ded-line ded-book-keycopies', text: fillString(S.bookKeyCopies, { n: suspectsWord(ctx.model) }) }));
    // how to read the key goes above it; the count says "2 to find", since "x2" on a line means copies in play
    if (drawLines && S.bookKeyIntro) sec.appendChild(h('p', { class: 'ded-line ded-book-keyhow', text: S.bookKeyIntro }));
    // a case that words its own keyGuilty keeps it; else the book's shorter default
    const own = ctx.handlers?.social?.deduction?.strings?.keyGuilty;
    const count = (typeof own === 'string' && own.trim() ? ib.labels.keyGuilty : null) || ib.labels.bookKeyGuilty || ib.labels.keyGuilty;
    if (count) sec.appendChild(h('p', { class: 'ded-line ded-book-keyintro', 'data-control': 'guilty-count', text: count }));
    const lines = h('div', { class: 'ded-book-keylines' });
    for (const l of drawLines ? ib.keyLines : []) {
        const el = keyNames(addCopies(bookAtLeast(keyLineEl(l, S, 'ded-book-keyline'), l, S), copies, S, topicCase), ctx);
        if (topicCase) keepPlus(el);
        // each "any n" clue as picture and name (the button), then its copies outside it, where a screen reader reads them
        for (const b of el.querySelectorAll('.ded-term-atleast > .ded-book-keybtn')) {
            const item = h('span', { class: 'ded-book-anyitem' });
            b.replaceWith(item);
            item.appendChild(b);
            for (const c of b.querySelectorAll('.ded-copies')) item.appendChild(c);
        }
        if (el.querySelector('.ded-term-atleast')) el.classList.add('ded-book-keyline-any');
        lines.appendChild(el);
    }
    if (ib.quests && !topicCase) for (const t of ib.quests.keyLines) lines.appendChild(h('p', { class: 'ded-line ded-qkey-line', text: t }));
    sec.appendChild(lines);
    if (ctx.bs.keyMark && drawsKeyLines(ctx)) sec.insertBefore(keyMarkEl(ctx, lines), sec.firstChild);
    return sec;
}

function legendEl(S) {
    return h('p', { class: 'ded-book-legend' },
        h('span', { class: 'ded-book-leg ded-book-leg-ink' }, h('span', { class: 'ded-book-legbox', 'aria-hidden': 'true' }), h('span', { text: S.bookInk })),
        h('span', { class: 'ded-book-leg ded-book-leg-pencil' }, h('span', { class: 'ded-book-legbox', 'aria-hidden': 'true' }), h('span', { text: S.bookPencil })));
}

// ---------------------------------------------------------------- the right page: one person, the counts, quests

function personPage(book, ctx, msgs) {
    const { model, handlers, st, S, ib } = ctx;
    const s = ctx.bs.person;
    const br = book.rows.find((x) => x.suspect === s);
    const sx = br && model.suspects.find((x) => x.id === s);
    if (!sx) return h('section', { class: 'ded-book-person', 'data-page': 'person' });
    const copies = copiesOf(ib);
    // a topicClues case shows the key's number (explained under the key, in words on hover and to a screen reader), not "x2"
    const topicCase = isObj(handlers.social?.deduction?.topicClues);
    const found = boxesFilled(br);
    const head = h('header', { class: 'ded-book-phead' }, h('span', { class: 'ded-book-bigface' }, headshot(s, handlers.social, BIG_FACE)),
        h('div', { class: 'ded-card-who' }, h('h3', { class: 'ded-h ded-name', text: sx.name, tabindex: '-1', 'data-control': 'person-head', 'data-suspect': s }), sx.role ? h('p', { class: 'ded-role', text: sx.role }) : null,
            sx.usualPlace ? h('p', { class: 'ded-book-usual', text: fillString(S.bookUsualPlace, { usual: sx.usualPlace }) }) : null,
            h('p', { class: 'ded-book-count', text: fillString(S.bookCluesOf, { found, total: br.tiles.length }) })));
    const sec = h('section', { class: 'ded-book-person', 'data-page': 'person', 'data-suspect': s }, head);
    // the verdict buttons (markCell, as the icon board's) sit in the header; the guilty or clear popover goes under it
    if (!ib.quests && !br.row.result) {
        const mc = markCell(model, s, sx, br.row, handlers, ctx.pop, st);
        mc.classList.add('ded-book-marks');
        head.appendChild(mc);
        if (mc.popoverEl) sec.appendChild(mc.popoverEl);
    } else if (br.row.result) sec.appendChild(stripEl(br.row, br.row.result, ib, S, sx.name));
    // their errand's result line, as on the Quests page (topicClues cases only have one)
    const errand = ib.quests?.rows.find((r) => r.id === s);
    if (errand && errand.outcomeLine) sec.appendChild(h('p', { class: 'ded-line ded-book-errand' }, jobIcon(errand.kind), h('span', { text: errand.outcomeLine })));
    // a favour done for them: its own icon and the influence it gave, never worded as a clue
    const favour = topicCase ? favourDone(topicCluesView(), s) : null;
    if (favour !== null) {
        sec.appendChild(h('p', { class: 'ded-line ded-book-errand ded-book-favour' }, jobIcon('favour'),
            h('span', { text: [fillString(S.favourDone, { name: sx.name }), favour ? `+${costLine(favour, S)}.` : ''].filter(Boolean).join(' ') })));
    }
    if (ib.earlyCaught.includes(s)) sec.appendChild(h('p', { class: 'ded-book-count ded-book-caught', text: S.stoppedOnProof }));
    const list = h('ul', { class: 'ded-book-clues' });
    // a topicClues case: a clue only heard takes the place of one "not yet known" card of its topic, as on the ledger row
    // (in any other case only Mythos's own card does: "not yet known" above it would contradict it)
    const stoodIn = new Map([...ledgerPlaces(br)].filter(([, k]) => topicCase || br.hearsay[k].source === 'mythos'));
    for (const tp of book.topics) {
        const items = [];
        br.tiles.forEach((t, i) => { if (t.slot === tp.id && !stoodIn.has(i)) items.push(['t', t, i]); });
        // a topicClues case: hearsay a find backs up is no second card; its teller goes on the certain card as one line (bookToldSame)
        const toldSame = {};
        const checkedSame = {}; // Mythos's line on how the check came out goes with it
        const askedSame = {}; // a backed relic request keeps its own words: they asked for the thing, they told you nothing
        br.hearsay.forEach((x, k) => {
            if (x.slot !== tp.id) return;
            const backer = topicCase && x.state === 'inked' && x.sourceName && br.tiles.find((t) => t.slot === tp.id && t.entry && t.entry.certain && t.clue === x.clue);
            if (backer && x.asked) askedSame[x.clue] = x.heard;
            else if (backer && S.bookToldSame) {
                if (x.entry.checked) checkedSame[x.clue] = x.entry.checked;
                (toldSame[x.clue] = toldSame[x.clue] || []).includes(x.sourceName) || toldSame[x.clue].push(x.sourceName);
            } else {
                // the same clue heard from someone else is one card: its teller is one more line on the first card
                const same = x.state === 'pencil' && x.clue ? items.find(([kd, y]) => y.clue === x.clue && (kd === 'h' ? y.state === 'pencil' : !!(y.entry && y.entry.told))) : null;
                if (same) (same[3] = same[3] || []).push(x);
                else items.push(['h', x, k]);
            }
        });
        for (const [kind, x, i, more] of items) {
            const known = kind === 'h' || x.state === 'found';
            const told = kind === 't' && !!(x.entry && x.entry.told);
            const li = h('li', { class: `ded-book-clue ${kind === 'h' ? `is-pencil ded-hs-${x.state}` : told ? 'is-pencil ded-book-told' : known ? 'is-ink' : 'is-empty'}`, 'data-slot': tp.id });
            if (!known) {
                // an empty clue: the topic's type icon and what to do, nothing about the clue
                li.append(h('span', { class: 'ded-book-clueart is-empty' }, typeIcon(tp)), h('div', { class: 'ded-book-cluewords' },
                    h('p', { class: 'ded-book-cluename', text: fillString(S.bookNotYet, { topic: tp.label }) }), h('p', { class: 'ded-book-cluehow', text: ib.canSearch ? S.bookNotYetHow : S.bookNotYetAsk })));
                list.appendChild(li);
                continue;
            }
            const art = h('span', { class: 'ded-book-clueart' }, glyph(x.icon) || h('span', { class: 'ded-q', text: '?' }), typeIcon(tp, 'ded-book-type ded-book-corner'));
            const heardLine = (y) => h('p', { class: 'ded-book-cluehow' }, y.source ? headshot(y.source, handlers.social, BIG_FACE) : null, h('span', { text: y.heard ? `${S.bookHearsay}. ${y.heard}` : `${S.bookHearsay}.` }));
            const how = kind === 'h' || told
                ? heardLine(x)
                : h('p', { class: 'ded-book-cluehow' }, h('img', { class: 'ded-book-tick', src: `${UI}casebook_tick.png`, alt: '', 'aria-hidden': 'true' }),
                    h('span', { text: x.entry.origin ? `${S.bookCertain}. ${x.entry.origin}` : S.bookCertain }));
            const base = x.icon ? String(x.icon).split('/')[0] : null;
            const n = base && base in copies ? copies[base] : null;
            // no pop-up here: the row says it, so it is plain content and carries the backed or proved-false sentence itself
            // the clue's name opens the key at the lines that use it; a tap anywhere on the row does the same
            const name = x.label || x.alt || '';
            const toKey = base && name && drawsKeyLines(ctx) ? h('button', { type: 'button', class: 'ded-book-tokey', 'data-control': `clue-key-${kind}${i}`, 'aria-label': fillString(S.bookToKey, { clue: name.replace(/\.$/, '') }), text: name }) : null;
            const words = h('div', { class: 'ded-book-cluewords' }, toKey ? h('p', { class: 'ded-book-cluename' }, toKey) : h('p', { class: 'ded-book-cluename', text: name }), how, ...(more || []).map(heardLine));
            if (kind === 'h' && (x.state === 'inked' || x.state === 'struck') && x.by.length) words.appendChild(h('p', { class: 'ded-book-cluehow ded-book-proof', text: proofLine(x.state, x.sourceName, x.by, topicCase ? S : null) }));
            if (kind === 't' && x.entry.certain && toldSame[x.clue]) words.appendChild(h('p', { class: 'ded-book-cluehow ded-book-toldsame', text: fillString(S.bookToldSame, { source: joinNames(toldSame[x.clue]) }) }));
            const checked = kind === 'h' ? checkedText(x, S) : x.entry.certain && checkedSame[x.clue];
            if (checked) words.appendChild(h('p', { class: 'ded-book-cluehow ded-book-checked', text: checked }));
            if (kind === 't' && x.entry.certain && askedSame[x.clue] && !errand?.outcomeLine) words.appendChild(h('p', { class: 'ded-book-cluehow ded-book-asked', text: askedSame[x.clue] }));
            const row = h('div', { class: 'ded-book-cluebtn', 'data-suspect': s },
                art, words,
                n === null || !showCount(copies, n) || (!n && topicCase) ? null : topicCase ? peopleTag(n, S) : h('span', { class: 'ded-copies', 'data-copies': String(n), text: !n ? '-' : fillString(S.bookCopies, { n }) }));
            if (toKey) {
                row.classList.add('is-tokey');
                row.addEventListener('click', () => openKeyFor(ctx, { icon: x.icon, label: name.replace(/\.$/, ''), suspect: s, name: sx.name, control: toKey.dataset.control }));
            }
            li.appendChild(row);
            list.appendChild(li);
        }
    }
    sec.appendChild(list);
    return sec;
}

function countsPage(ctx) {
    const { ib, S } = ctx;
    const sec = h('section', { class: 'ded-book-counts', 'data-page': 'counts' }, h('h3', { class: 'ded-h', text: S.bookTabCounts }));
    const copies = copiesOf(ib);
    // a topicClues case: only key clues carry a count (README "How clues are dealt"), so they come first with their number
    // and ordinary clues show none, not "none in play": how those were dealt is never on the page
    const topicCase = isObj(ctx.handlers?.social?.deduction?.topicClues);
    if (topicCase) {
        sec.appendChild(h('p', { class: 'ded-line ded-book-countsintro', text: fillString(S.bookCountsKeyOnly, { n: suspectsWord(ctx.model) }) }));
    }
    for (const hd of ib.heads) {
        if (!hd.supply.length) continue;
        const ul = h('ul', { class: 'ded-book-countlist', 'aria-label': hd.label });
        const rows = topicCase ? [...hd.supply.filter((x) => x.count > 0), ...hd.supply.filter((x) => !(x.count > 0))] : hd.supply;
        for (const x of rows) {
            const num = topicCase ? x.count > 0 : showCount(copies, x.count);
            ul.appendChild(h('li', { class: 'ded-book-countrow' }, glyph(x.icon, ''), h('span', { class: 'ded-book-countname', text: x.alt }),
                !num ? null : topicCase ? peopleTag(x.count, S) : h('span', { class: `ded-copies${x.count ? '' : ' is-none'}`, text: x.count ? copiesWords(x.count, S) : S.bookNoCopies })));
        }
        sec.append(h('h4', { class: 'ded-book-counthead', text: hd.label }), ul);
    }
    return sec;
}

// ---------------------------------------------------------------- the footer (as the icon board's)

/** "View the debrief" once the case is closed (none while a retry is due). */
function debriefBtn(model, handlers) {
    if (!model.closed || handlers.retryDue) return null;
    const b = h('button', { type: 'button', class: 'ded-btn ded-view-debrief', 'data-control': 'view-debrief', text: model.labels.viewDebrief });
    b.addEventListener('click', () => handlers.viewDebrief());
    return b;
}

function footEl(model, handlers, narrow) {
    const foot = h('footer', { class: 'ded-foot ded-book-foot' });
    const plain = model.notesMarkedLine || model.notesLine;
    const note = plain && model.notesFinal && handlers.S?.bookNotes ? handlers.S.bookNotes : plain;
    if (note) foot.appendChild(h('p', { class: 'ded-notes ded-footer-line', 'data-marked': String(!!model.notesMarkedLine) }, icon('pencil'), h('span', { text: note })));
    if (model.reachLine) foot.appendChild(h('p', { class: 'ded-footer-line ded-reach-line', 'data-control': 'reach-line', text: model.reachLine }));
    // "Send the final call from the report form" says nothing while the player is at that form (Make the call is here)
    const route = handlers.social?.deduction?.closeRoute;
    const atForm = model.canSubmit && typeof route === 'string' && model.footerLine === route;
    if (model.footerLine && !atForm) foot.appendChild(h('p', { class: 'ded-footer-line', text: model.footerLine }));
    // a go-below case shows the mission's line until the way down opens, and no button that could only fail
    if (model.callWaitingLine) foot.appendChild(h('p', { class: 'ded-footer-line ded-call-waiting', 'data-control': 'call-waiting', text: model.callWaitingLine }));
    if (model.callButton ?? model.canSubmit) {
        const b = h('button', { type: 'button', class: 'ded-btn ded-make-call', 'data-control': 'make-call', text: model.labels.makeCall });
        b.addEventListener('click', () => handlers.makeCall());
        foot.appendChild(b);
    }
    // on the fold the button sits at the top of the page on show (renderBookBoard), where it is always on screen
    const deb = narrow ? null : debriefBtn(model, handlers);
    if (deb) foot.appendChild(deb);
    return foot.childNodes.length ? foot : null;
}

// ---------------------------------------------------------------- the threat (a doom bar: tide or storm), only when the case has one

export function threatEl(ib, st, msgs, topic = false) {
    const tc = ib.tideChip;
    if (!tc || !tc.shown) return null;
    const lbl = tc.labels && typeof tc.labels === 'object' ? tc.labels : {};
    const marks = Array.isArray(lbl.marks) ? lbl.marks : [];
    // a topic case with no mark left ahead names the one reached ("The Tide: 100% High water")
    const next = marks.find((m) => !m.passed) || (topic ? marks[marks.length - 1] : undefined);
    const crossed = st.passed ? marks.filter((m) => m.passed && !st.passed.includes(m.id)) : [];
    if (crossed.length) msgs.push(crossed.map((m) => m.label).join(', '));
    st.passed = marks.filter((m) => m.passed).map((m) => m.id);
    st.tideLevel = tc.level;
    const read = `${lbl.name ? `${lbl.name}: ` : ''}${tc.readout === null || tc.readout === undefined ? '' : tc.readout}`;
    return h('p', { class: `ded-book-threat${crossed.length ? ' is-crossed' : ''}`, 'data-control': 'tide-chip' },
        pic('tide', 'ded-book-threat-ic'), h('span', { class: 'ded-book-threat-read', text: read }),
        next && next.label ? h('span', { class: 'ded-book-threat-next', text: next.label }) : null);
}

// ---------------------------------------------------------------- the book

function tabEl(word, on, attrs, onClick) {
    const b = h('button', { type: 'button', class: `ded-book-tab${on ? ' is-on' : ''}`, 'aria-pressed': String(on), ...attrs }, h('span', { class: 'ded-book-tabword', text: word }));
    b.addEventListener('click', onClick);
    return b;
}

function watch(root, st, rerender) {
    if (root._bookWatch) return;
    let narrow = narrowNow();
    let short = shortNow();
    const onResize = () => {
        if (narrowNow() !== narrow || shortNow() !== short) { narrow = narrowNow(); short = shortNow(); rerender(); return; }
        const tip = root.querySelector('.ded-cluetip:not([hidden])');
        const anchor = tip && root.querySelector(`[data-tip="${tip.dataset.for}"]`);
        if (tip && anchor) placeTip(tip, anchor);
    };
    window.addEventListener('resize', onResize);
    root._bookWatch = true;
    root._dedWatchOff = () => { window.removeEventListener('resize', onResize); root._bookWatch = false; root._dedWatchOff = null; };
}

export function renderBookBoard(root, model, handlers, st) {
    teardownPop(root);
    if (st.offTile) { st.offTile(); st.offTile = null; }
    const keepTip = root.querySelector('.ded-cluetip');
    // the old words go with this redraw: nothing is open until showTip draws a tip again (else the next Escape or X is swallowed)
    st.tipFor = null;
    root._bookSt = st;
    if (!root._bookKeys) {
        root._bookKeys = true;
        // any key but Escape after an Escape: the shut words may show again on the next focus
        root.addEventListener('keydown', (e) => { const b = root._bookSt; if (b && e.key !== 'Escape' && b.shut === '*') b.shut = null; });
        // where the pointer is: a move to a new place ends the stillness a redraw starts (stillPointer)
        const at = (e) => { const p = root._ptr; if (!p || p.x !== e.clientX || p.y !== e.clientY) { root._ptr = { x: e.clientX, y: e.clientY }; root._still = false; } };
        root.addEventListener('mousemove', at, true);
        root.addEventListener('mousedown', at, true);
    }
    // a redraw: until the pointer moves, a mouseenter on the fresh elements under it is not the player's move
    root._still = true;
    // the "New." kept on a pinned card lasts only while that card is open
    if (st.newOpen && st.clueTip !== st.newOpen) st.newOpen = null;
    // the list keeps its place while a person's page is on show (a phone) and over every redraw
    const wasList = root.querySelector('.ded-book-left');
    if (wasList) bookState(st).listTop = wasList.scrollTop;
    root.textContent = '';
    const ib = model.iconBoard;
    const S = handlers.S;
    const bs = bookState(st);
    const rerender = () => handlers.refresh();
    const msgs = [];
    st.deducedFresh = [];
    const people = Object.fromEntries((Array.isArray(handlers.social?.people) ? handlers.social.people : []).filter((p) => p && p.id).map((p) => [p.id, p]));
    const heard = Array.isArray(handlers.heard) ? handlers.heard : (typeof window !== 'undefined' ? window.gameState?.deductionCase?.heard : null);
    const book = bookRows(ib, S, { heard, clues: handlers.social?.deduction?.clues || {}, people });
    if (!bs.person || !book.rows.some((r) => r.suspect === bs.person)) bs.person = book.rows.length ? book.rows[0].suspect : null;
    if (bs.page === 'quests' && !ib.quests) bs.page = 'person';
    const narrow = narrowNow();
    // the key is a page on both layouts: a window crossing the fold keeps it open (an opening's openKey is for a phone only)
    if (!narrow && st.keyOpen && !st.openKeyFirst) { st.keyOpen = false; bs.page = 'key'; }
    if (narrow && bs.page === 'key') { st.keyOpen = true; bs.page = 'person'; }
    if (!st.keyOpen && bs.page !== 'key') bs.keyMark = null;
    const ctx = { model, handlers, st, ib, S, bs, topic: isObj(handlers.social?.deduction?.topicClues), root, rerender, pop: popState(root) };

    // which page shows: desktop has the ledger always (left) and one right page; a phone has one page
    const phonePage = st.keyOpen ? 'key' : bs.phone;
    const wrap = h('div', { class: `ded-icons ded-book${narrow ? ' ded-narrow' : ''}${isObj(handlers.social?.deduction?.topicClues) ? ' ded-topic' : ''}`, 'data-view': 'icons', 'data-page': narrow ? phonePage : bs.page });
    const left = h('section', { class: 'ded-book-page ded-book-left' });
    const foundN = book.rows.reduce((n, r) => n + boxesFilled(r), 0);
    const totalN = book.rows.reduce((n, r) => n + r.tiles.length, 0);
    const top = h('header', { class: 'ded-book-top' }, h('h2', { class: 'ded-h ded-book-title', text: model.title || ib.keyHeading }),
        h('p', { class: 'ded-book-total', 'data-control': 'book-total', text: fillString(S.bookCluesOf, { found: foundN, total: totalN }) }));
    left.appendChild(top);
    const threat = threatEl(ib, st, msgs, ctx.topic);
    if (threat) left.appendChild(threat);
    if (!narrow || phonePage === 'all') {
        // the topic heads, one type icon over each tile column (the widest row's count per topic)
        // each head is a button: its topic's name on hover, focus and tap, as a clue's (small words under it on a desktop)
        const heads = h('div', { class: 'ded-book-heads' });
        const headTiles = h('div', { class: 'ded-book-headtiles' });
        for (const tp of book.topics) {
            const n = Math.max(1, ...book.rows.map((r) => r.tiles.filter((t) => t.slot === tp.id).length));
            const head = h('button', { type: 'button', class: 'ded-book-head', 'data-slot': tp.id, 'aria-label': tp.label || tp.short || '' },
                ...Array.from({ length: n }, () => h('span', { class: 'ded-book-headcell', 'aria-hidden': 'true' }, typeIcon(tp))),
                h('span', { class: 'ded-slot-short', 'aria-hidden': 'true', text: tp.short || tp.label || '' }));
            head.style.setProperty('--n', String(n));
            // the heading gets two lines at most: one that would need a third takes the smaller size
            if (headLines(tp.short || tp.label || '', Math.floor((52 * n + 6 * (n - 1) + 4) / 8)) > 2) head.classList.add('is-small');
            if (tp.label || tp.short) clueAnchor(head, `head-${tp.id}`, tp.label || tp.short, ctx);
            headTiles.appendChild(head);
        }
        heads.append(h('span'), headTiles, h('span'));
        left.append(heads, ledger(book, ctx, msgs));
    }
    if (!narrow) left.append(legendEl(S));

    const right = h('section', { class: 'ded-book-page ded-book-right' });
    if (narrow) {
        if (phonePage === 'key') right.append(keyPage(ctx), legendEl(S));
        else if (phonePage === 'quests' && ib.quests) right.appendChild(questsSection(ib.quests, handlers, st, rerender));
        else if (phonePage === 'person') right.appendChild(personPage(book, ctx, msgs));
    } else if (bs.page === 'key') right.appendChild(keyPage(ctx));
    else if (bs.page === 'counts') right.appendChild(countsPage(ctx));
    else if (bs.page === 'quests' && ib.quests) right.appendChild(questsSection(ib.quests, handlers, st, rerender));
    else right.appendChild(personPage(book, ctx, msgs));

    const tabs = h('nav', { class: 'ded-book-tabs', 'aria-label': ib.keyHeading });
    const go = (fn) => () => { bs.keyMark = null; fn(); st.clueTip = null; rerender(); };
    const keyShown = () => globalThis.window?.tutorialCasebook?.noteKeyShown?.();
    if (narrow) {
        tabs.appendChild(tabEl(S.bookTabAll, phonePage === 'all', { 'data-control': 'book-all' }, go(() => { st.keyOpen = false; bs.phone = 'all'; })));
        tabs.appendChild(tabEl(S.bookTabKey, phonePage === 'key', { 'data-control': 'key-sheet', 'aria-expanded': String(!!st.keyOpen) }, go(() => { st.keyOpen = !st.keyOpen; if (st.keyOpen) keyShown(); })));
        if (ib.quests) tabs.appendChild(tabEl(S.bookTabQuests, phonePage === 'quests', { 'data-control': 'book-quests' }, go(() => { st.keyOpen = false; bs.phone = 'quests'; })));
    } else {
        tabs.appendChild(tabEl(S.bookTabPerson, bs.page === 'person', { 'data-control': 'book-person' }, go(() => { bs.page = 'person'; })));
        tabs.appendChild(tabEl(S.bookTabKey, bs.page === 'key', { 'data-control': 'key-sheet', 'aria-expanded': String(bs.page === 'key') }, go(() => { bs.page = 'key'; keyShown(); })));
        tabs.appendChild(tabEl(S.bookTabCounts, bs.page === 'counts', { 'data-control': 'book-counts' }, go(() => { bs.page = 'counts'; })));
        if (ib.quests) tabs.appendChild(tabEl(S.bookTabQuests, bs.page === 'quests', { 'data-control': 'book-quests' }, go(() => { bs.page = 'quests'; })));
    }
    tabs.addEventListener('keydown', (e) => {
        const all = [...tabs.children];
        const j = all.indexOf(e.target);
        const next = { ArrowDown: j + 1, ArrowRight: j + 1, ArrowUp: j - 1, ArrowLeft: j - 1, Home: 0, End: all.length - 1 }[e.key];
        if (j < 0 || next === undefined) return;
        e.preventDefault();
        all[Math.max(0, Math.min(all.length - 1, next))].focus();
    });
    const spread = h('div', { class: 'ded-book-spread' }, narrow ? null : left, narrow ? null : h('div', { class: 'ded-book-gutter', 'aria-hidden': 'true' }), narrow ? (phonePage === 'all' ? left : right) : right, tabs);
    wrap.appendChild(h('div', { class: 'ded-book-cover' }, spread));
    // the fold: "View the debrief" heads the page on show, clear of the X and the tabs (the footer can fall off a short screen)
    const deb = narrow ? debriefBtn(model, handlers) : null;
    if (deb) { const pg = phonePage === 'all' ? left : right; pg.insertBefore(h('div', { class: 'ded-book-act' }, deb), pg.firstChild); }
    const foot = footEl(model, handlers, narrow);
    if (foot && shortNow()) {
        // the button itself moves out of the footer, so the length of the list never hides it; any words stay in the page
        const call = foot.querySelector('.ded-make-call');
        if (call) wrap.appendChild(h('div', { class: 'ded-book-callbar' }, call));
        if (foot.childNodes.length) { foot.classList.add('is-inpage'); (phonePage === 'all' ? left : right).appendChild(foot); }
    } else if (foot) wrap.appendChild(foot);
    root.appendChild(wrap);
    if (root.contains(left) && bs.listTop) left.scrollTop = bs.listTop;
    if (keepTip) keepTip.remove();

    // a pinned clue: draw its words again beside it, give it focus back after a keyboard pin, and close it on a tap elsewhere
    const anchor = st.clueTip ? root.querySelector(`[data-tip="${st.clueTip}"]`) : null;
    if (st.clueTip && !anchor) st.clueTip = null;
    if (anchor) {
        showTip(root, st, anchor, rerender, S, true);
        const onDown = (e) => {
            if (e.target.closest && e.target.closest('.ded-cluetip, [data-tip]')) return;
            st.clueTip = null; st.offTile = null;
            document.removeEventListener('pointerdown', onDown, true);
            const tip = root.querySelector('.ded-cluetip');
            if (tip) { tip.hidden = true; tip.classList.remove('is-pinned'); }
            st.tipFor = null;
            for (const el of root.querySelectorAll('[aria-describedby="ded-cluetip"]')) el.removeAttribute('aria-describedby');
        };
        document.addEventListener('pointerdown', onDown, true);
        st.offTile = () => document.removeEventListener('pointerdown', onDown, true);
    }
    if (st.refocus) { const el = root.querySelector(`[data-tip="${st.refocus}"]`); st.refocus = null; if (el) el.focus({ preventScroll: true }); }
    if (st.focusHead) { st.focusHead = false; const el = root.querySelector('[data-control="person-head"]'); if (el) el.focus({ preventScroll: true }); }
    if (st.focusSel) { const el = root.querySelector(st.focusSel) || root.querySelector('[data-control="person-head"]'); st.focusSel = null; if (el) el.focus({ preventScroll: true }); }
    if (st.scrollMark) {
        st.scrollMark = false;
        const line = root.querySelector('.ded-book-keyline.is-marked');
        // a line cut off by the fold goes right under the way back; one already in view stays where it is
        const cut = line && line.getBoundingClientRect().bottom > line.closest('.ded-book-page').getBoundingClientRect().bottom;
        line?.scrollIntoView?.({ block: cut ? 'start' : 'nearest' });
    }
    watch(root, st, rerender);
    st.rendered = true;
    return msgs;
}

export { stopWatch };
