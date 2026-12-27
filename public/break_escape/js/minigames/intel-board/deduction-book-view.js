// The casebook as a book (mock-up A, tmp/handover/be0-casebook-look/NOTES.md): a case with `casebook: "book"` draws its
// icon board as an open spread. Left page: one ledger row per suspect (face, name, a tile per clue in topic order, the
// verdict) and the key below, with the copies of each key clue in play. Right page: the open person, the clue counts or
// quests, switched by page-edge tabs. On a phone (or a short landscape screen) it folds to one page, and the tabs are
// Everyone / Key / Quests; a row's name opens that person.
//
// Every clue (tile, hearsay, person-page row) shows its text and where the player got it on hover or keyboard focus; a
// tap or click pins it, and a second tap, its X, a tap elsewhere or Escape (closeIconLayers) closes it. The words come
// from casebook-entries.js, the one adapter that reads clue sources.
//
// Kept from the icon board (deduction-icon-view.js), so tests, the tutorial and saved state still hold: the `.ded-icons`
// wrapper (with `.ded-narrow` on a phone), `.ded-card` rows, `.ded-cell` tiles with data-state, no clue id or clue art in
// a hidden tile, the verdict controls (markCell: mark-*, profile-*, reason-*), `.ded-outcome`, make-call / view-debrief,
// and on a phone the Key tab as [data-control="key-sheet"] with aria-expanded = the key shown. View state (open person,
// page, pinned clue) lives only in the controller's icon state: nothing new is saved.
// Scenario text is set with textContent everywhere (the shared h()). No "fits a key line" numerals or chip: that is the
// player's job.

import { fillString } from '../../systems/deduction-strings.js';
import { h, icon, popState, teardownPop, headshot, deducedStamp } from './deduction-view.js';
import { pic, glyph, okIcon, keyLineEl, markCell, questsSection, stripEl, sr, badgeImg, OUTCOME_KEY, GOOD, BASE, stopWatch } from './deduction-icon-view.js';
import { bookRows, clueText } from './casebook-entries.js';

const UI = '/break_escape/assets/ui/';
/** The fold: a phone, or a short landscape screen, gets one page. */
export const BOOK_NARROW_QUERY = '(max-width: 1000px), (max-height: 560px)';
const narrowNow = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(BOOK_NARROW_QUERY).matches;

/** The small type icon of a topic: location, interest or belongings, read from the topic's id; null when none fits. */
export function topicType(id) {
    const s = String(id || '').toLowerCase();
    if (/loc|where|place|haunt/.test(s)) return 'location';
    if (/interest|want|hobby|like/.test(s)) return 'interest';
    if (/belong|carry|item|own|thing|appear|wear/.test(s)) return 'belongings';
    return null;
}
function typeIcon(tp, cls = 'ded-book-type') {
    const t = topicType(tp.id);
    if (t) return h('img', { class: cls, src: `${UI}casebook_type_${t}.png`, alt: '', 'aria-hidden': 'true', 'data-type': t });
    return okIcon(tp.icon) ? pic(tp.icon, cls) : null;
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
    const a = anchor.getBoundingClientRect();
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
        const x = h('button', { type: 'button', class: 'ded-btn ded-cluetip-close', 'data-control': 'cluetip-close', text: 'X', 'aria-label': S.goBack });
        x.addEventListener('click', () => { st.clueTip = null; rerender(); });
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
    anchor.setAttribute('aria-describedby', 'ded-cluetip');
    placeTip(tip, anchor);
}
function hideTip(root, st) {
    const tip = root.querySelector('.ded-cluetip');
    if (!tip || st.clueTip) return;
    tip.hidden = true;
}

/** Make an element a clue: hover and focus show its words, a click pins or unpins them. */
function clueAnchor(el, id, text, ctx) {
    const { root, st, rerender, S } = ctx;
    el.dataset.tip = id;
    el.dataset.tipText = text;
    el.addEventListener('mouseenter', () => { if (!st.clueTip) showTip(root, st, el, rerender, S, false); });
    el.addEventListener('mouseleave', () => hideTip(root, st));
    el.addEventListener('focus', () => { if (!st.clueTip || st.clueTip === id) showTip(root, st, el, rerender, S, st.clueTip === id); });
    el.addEventListener('blur', () => hideTip(root, st));
    el.addEventListener('click', () => { st.clueTip = st.clueTip === id ? null : id; st.refocus = id; rerender(); });
    return el;
}

// ---------------------------------------------------------------- the ledger (left page, or the phone's Everyone)

function tileEl(t, i, s, tp, ctx) {
    const state = t.state === 'found' ? 'shown' : t.state === 'destroyed' ? 'destroyed' : 'hidden';
    const b = h('button', { type: 'button', class: `ded-cell ded-tile ded-book-tile ded-cell-${state}`, 'data-state': state, 'data-slot': t.slot,
        'data-control': `tile-${i}`, 'data-suspect': s, 'data-tile': i, 'aria-label': t.aria || t.alt || '' });
    if (t.state === 'found') {
        b.setAttribute('data-fact', t.fact);
        b.classList.add('ded-ink');
        b.appendChild(glyph(t.icon) || h('span', { class: 'ded-q', 'aria-hidden': 'true', text: '?' }));
        if (t.badges.includes('new')) b.append(badgeImg('badge-new'), sr('ded-new', ctx.model.labels.cellNew));
        if (t.badges.includes('marked')) b.append(badgeImg('star', BASE), h('span', { class: 'ded-sr ded-marked', text: ctx.model.labels.markedWord }));
        return clueAnchor(b, `${s}:t${i}`, clueText(t, ctx.S), ctx);
    }
    // not found: only the topic's type icon, faded, and the public words (no clue, no clue art)
    const ty = typeIcon(tp, 'ded-book-type ded-book-empty-ic');
    if (ty) b.appendChild(ty);
    if (t.state === 'destroyed') b.appendChild(badgeImg('mark-cross', BASE));
    b.appendChild(sr('ded-out-text', t.aria || t.alt || ''));
    b.setAttribute('title', t.aria || t.alt || '');
    return b;
}

function hearsayEl(x, k, s, ctx) {
    const b = h('button', { type: 'button', class: `ded-hs ded-book-hs ded-hs-${x.state}`, 'data-fact': x.fact, 'data-state': x.state, 'data-suspect': s, 'aria-label': x.aria },
        okIcon(x.icon) ? pic(x.icon, 'ded-hs-icon') : h('span', { class: 'ded-hs-short', text: x.short || x.label }),
        h('img', { class: 'ded-book-pencil', src: `${UI}casebook_pencil.png`, alt: '', 'aria-hidden': 'true' }));
    return clueAnchor(b, `${s}:h${k}`, clueText(x, ctx.S), ctx);
}

function verdictEl(model, s, sx, row, handlers, pop, st, msgs, ctx) {
    const mc = markCell(model, s, sx, row, handlers, pop, st);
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

function ledger(book, ctx, msgs) {
    const { model, handlers, st, ib } = ctx;
    const pop = ctx.pop;
    const list = h('ul', { class: 'ded-cards ded-book-ledger' });
    for (const br of book.rows) {
        const s = br.suspect;
        const r = br.row;
        const sx = model.suspects.find((x) => x.id === s);
        if (!sx) continue;
        const open = ctx.bs.person === s;
        const card = h('li', { class: `ded-card ded-book-row${open ? ' is-open' : ''}`, 'data-suspect': s, 'data-full': String(!!r.full) });
        const who = h('button', { type: 'button', class: 'ded-book-who', 'data-control': `person-${s}`, 'aria-pressed': String(open) },
            headshot(s, handlers.social), h('span', { class: 'ded-card-who' }, h('span', { class: 'ded-name', text: sx.name }), sx.role ? h('span', { class: 'ded-role', text: sx.role }) : null));
        who.addEventListener('click', () => { ctx.bs.person = s; ctx.bs.page = 'person'; ctx.bs.phone = 'person'; st.keyOpen = false; st.clueTip = null; ctx.rerender(); });
        card.appendChild(who);
        const tiles = h('div', { class: 'ded-book-tiles' });
        for (const tp of book.topics) {
            const box = h('div', { class: 'ded-tilegroup', role: 'group', 'aria-label': tp.label, 'data-slot': tp.id });
            br.tiles.forEach((t, i) => { if (t.slot === tp.id) box.appendChild(tileEl(t, i, s, tp, ctx)); });
            br.hearsay.forEach((x, k) => { if (x.slot === tp.id) box.appendChild(hearsayEl(x, k, s, ctx)); });
            tiles.appendChild(box);
        }
        card.appendChild(tiles);
        const mc = verdictEl(model, s, sx, r, handlers, pop, st, msgs, ctx);
        card.appendChild(mc);
        if (mc.dataset.pop) { card.classList.add('ded-card-pop'); if (mc.popoverEl) card.appendChild(mc.popoverEl); }
        if (r.result && ctx.bs.person === s) card.appendChild(stripEl(r, r.result, ib, handlers.S, sx.name));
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

function keyPage(ctx) {
    const { ib, S } = ctx;
    const copies = copiesOf(ib);
    const sec = h('section', { class: 'ded-key ded-book-key', 'aria-label': ib.keyHeading }, h('h3', { class: 'ded-h ded-key-title', text: ib.keyHeading }));
    if (ib.labels.keyGuilty) sec.appendChild(h('p', { class: 'ded-line ded-book-keyintro', 'data-control': 'guilty-count', text: ib.labels.keyGuilty }));
    const lines = h('div', { class: 'ded-book-keylines' });
    for (const l of ib.quests ? [] : ib.keyLines) {
        const el = keyLineEl(l, S, 'ded-book-keyline');
        for (const term of el.querySelectorAll('.ded-term-has, .ded-term-not')) {
            const img = term.querySelector('.ded-glyph-img');
            const base = img ? (img.getAttribute('src') || '').split('/').pop().replace(/\.png$/, '') : null;
            if (base && base in copies) {
                const n = copies[base];
                term.appendChild(h('span', { class: `ded-copies${n ? '' : ' is-none'}`, 'data-copies': String(n), 'aria-label': n ? fillString(S.bookCopies, { n }) : S.bookNoCopies,
                    text: n ? fillString(S.bookCopies, { n }) : '-' }));
            }
        }
        lines.appendChild(el);
    }
    if (ib.quests) for (const t of ib.quests.keyLines) lines.appendChild(h('p', { class: 'ded-line ded-qkey-line', text: t }));
    sec.appendChild(lines);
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
    const found = br.tiles.filter((t) => t.entry).length;
    const head = h('header', { class: 'ded-book-phead' }, h('span', { class: 'ded-book-bigface' }, headshot(s, handlers.social)),
        h('div', { class: 'ded-card-who' }, h('h3', { class: 'ded-h ded-name', text: sx.name }), sx.role ? h('p', { class: 'ded-role', text: sx.role }) : null,
            h('p', { class: 'ded-book-count', text: fillString(S.bookCluesOf, { found, total: br.tiles.length }) })));
    const sec = h('section', { class: 'ded-book-person', 'data-page': 'person', 'data-suspect': s }, head);
    const list = h('ul', { class: 'ded-book-clues' });
    for (const tp of book.topics) {
        const items = [];
        br.tiles.forEach((t, i) => { if (t.slot === tp.id) items.push(['t', t, i]); });
        br.hearsay.forEach((x, k) => { if (x.slot === tp.id) items.push(['h', x, k]); });
        for (const [kind, x, i] of items) {
            const known = kind === 'h' || x.state === 'found';
            const li = h('li', { class: `ded-book-clue ${kind === 'h' ? `is-pencil ded-hs-${x.state}` : known ? 'is-ink' : 'is-empty'}`, 'data-slot': tp.id });
            if (!known) {
                // an empty clue: the topic's type icon and what to do, nothing about the clue
                li.append(h('span', { class: 'ded-book-clueart is-empty' }, typeIcon(tp)), h('div', { class: 'ded-book-cluewords' },
                    h('p', { class: 'ded-book-cluename', text: fillString(S.bookNotYet, { topic: tp.label }) }), h('p', { class: 'ded-book-cluehow', text: S.bookNotYetHow })));
                list.appendChild(li);
                continue;
            }
            const art = h('span', { class: 'ded-book-clueart' }, glyph(x.icon) || h('span', { class: 'ded-q', text: '?' }), typeIcon(tp, 'ded-book-type ded-book-corner'));
            const how = kind === 'h'
                ? h('p', { class: 'ded-book-cluehow' }, headshot(x.source, handlers.social), h('span', { text: `${S.bookHearsay}. ${x.heard}` }))
                : h('p', { class: 'ded-book-cluehow' }, h('img', { class: 'ded-book-tick', src: `${UI}casebook_tick.png`, alt: '', 'aria-hidden': 'true' }),
                    h('span', { text: x.entry.origin ? `${S.bookCertain}. ${x.entry.origin}` : S.bookCertain }));
            const base = x.icon ? String(x.icon).split('/')[0] : null;
            const n = base && base in copies ? copies[base] : null;
            const btn = h('button', { type: 'button', class: 'ded-book-cluebtn', 'data-suspect': s, 'aria-label': kind === 'h' ? x.aria : (x.aria || x.alt) },
                art, h('div', { class: 'ded-book-cluewords' }, h('p', { class: 'ded-book-cluename', text: x.label || x.alt || '' }), how),
                n === null ? null : h('span', { class: 'ded-copies', 'data-copies': String(n), text: n ? fillString(S.bookCopies, { n }) : '-' }));
            li.appendChild(clueAnchor(btn, `${s}:p${kind}${i}`, clueText(x, S), ctx));
            list.appendChild(li);
        }
    }
    sec.appendChild(list);
    return sec;
}

function countsPage(ctx) {
    const { ib, S } = ctx;
    const sec = h('section', { class: 'ded-book-counts', 'data-page': 'counts' }, h('h3', { class: 'ded-h', text: S.bookTabCounts }));
    for (const hd of ib.heads) {
        if (!hd.supply.length) continue;
        const ul = h('ul', { class: 'ded-book-countlist', 'aria-label': hd.label });
        for (const x of hd.supply) {
            ul.appendChild(h('li', { class: 'ded-book-countrow' }, glyph(x.icon, ''), h('span', { class: 'ded-book-countname', text: x.alt }),
                h('span', { class: `ded-copies${x.count ? '' : ' is-none'}`, text: x.count ? fillString(S.bookCopies, { n: x.count }) : S.bookNoCopies })));
        }
        sec.append(h('h4', { class: 'ded-book-counthead', text: hd.label }), ul);
    }
    return sec;
}

// ---------------------------------------------------------------- the footer (as the icon board's)

function footEl(model, handlers) {
    const foot = h('footer', { class: 'ded-foot ded-book-foot' });
    const note = model.notesMarkedLine || model.notesLine;
    if (note) foot.appendChild(h('p', { class: 'ded-notes ded-footer-line', 'data-marked': String(!!model.notesMarkedLine) }, icon('pencil'), h('span', { text: note })));
    if (model.reachLine) foot.appendChild(h('p', { class: 'ded-footer-line ded-reach-line', 'data-control': 'reach-line', text: model.reachLine }));
    if (model.footerLine) foot.appendChild(h('p', { class: 'ded-footer-line', text: model.footerLine }));
    if (model.canSubmit) {
        const b = h('button', { type: 'button', class: 'ded-btn ded-make-call', 'data-control': 'make-call', text: model.labels.makeCall });
        b.addEventListener('click', () => handlers.makeCall());
        foot.appendChild(b);
    }
    if (model.closed && !handlers.retryDue) {
        const b = h('button', { type: 'button', class: 'ded-btn ded-view-debrief', 'data-control': 'view-debrief', text: model.labels.viewDebrief });
        b.addEventListener('click', () => handlers.viewDebrief());
        foot.appendChild(b);
    }
    return foot.childNodes.length ? foot : null;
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
    const onResize = () => {
        if (narrowNow() !== narrow) { narrow = narrowNow(); rerender(); return; }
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
    const ctx = { model, handlers, st, ib, S, bs, root, rerender, pop: popState(root) };

    // which page shows: desktop has the ledger and key always (left) and one right page; a phone has one page
    const phonePage = st.keyOpen ? 'key' : bs.phone;
    const wrap = h('div', { class: `ded-icons ded-book${narrow ? ' ded-narrow' : ''}`, 'data-view': 'icons', 'data-page': narrow ? phonePage : bs.page });
    const left = h('section', { class: 'ded-book-page ded-book-left' });
    const top = h('header', { class: 'ded-book-top' }, h('h2', { class: 'ded-h ded-book-title', text: model.title || ib.keyHeading }));
    left.appendChild(top);
    if (!narrow || phonePage === 'all') {
        // the topic heads, one type icon over each tile column (the widest row's count per topic)
        const heads = h('div', { class: 'ded-book-heads', 'aria-hidden': 'true' });
        const headTiles = h('div', { class: 'ded-book-headtiles' });
        for (const tp of book.topics) {
            const n = Math.max(1, ...book.rows.map((r) => r.tiles.filter((t) => t.slot === tp.id).length + r.hearsay.filter((x) => x.slot === tp.id).length));
            headTiles.appendChild(h('span', { class: 'ded-book-head', 'data-slot': tp.id },
                ...Array.from({ length: n }, () => h('span', { class: 'ded-book-headcell' }, typeIcon(tp))), h('span', { class: 'ded-slot-short', text: tp.short })));
        }
        heads.append(h('span'), headTiles, h('span'));
        left.append(heads, ledger(book, ctx, msgs));
    }
    if (!narrow) left.append(legendEl(S), keyPage(ctx));

    const right = h('section', { class: 'ded-book-page ded-book-right' });
    if (narrow) {
        if (phonePage === 'key') right.append(keyPage(ctx), legendEl(S));
        else if (phonePage === 'quests' && ib.quests) right.appendChild(questsSection(ib.quests, handlers, st, rerender));
        else if (phonePage === 'person') right.appendChild(personPage(book, ctx, msgs));
    } else if (bs.page === 'counts') right.appendChild(countsPage(ctx));
    else if (bs.page === 'quests' && ib.quests) right.appendChild(questsSection(ib.quests, handlers, st, rerender));
    else right.appendChild(personPage(book, ctx, msgs));

    const tabs = h('nav', { class: 'ded-book-tabs', 'aria-label': ib.keyHeading });
    const go = (fn) => () => { fn(); st.clueTip = null; rerender(); };
    if (narrow) {
        tabs.appendChild(tabEl(S.bookTabAll, phonePage === 'all', { 'data-control': 'book-all' }, go(() => { st.keyOpen = false; bs.phone = 'all'; })));
        tabs.appendChild(tabEl(S.bookTabKey, phonePage === 'key', { 'data-control': 'key-sheet', 'aria-expanded': String(!!st.keyOpen) }, go(() => { st.keyOpen = !st.keyOpen; })));
        if (ib.quests) tabs.appendChild(tabEl(S.bookTabQuests, phonePage === 'quests', { 'data-control': 'book-quests' }, go(() => { st.keyOpen = false; bs.phone = 'quests'; })));
    } else {
        tabs.appendChild(tabEl(S.bookTabPerson, bs.page === 'person', { 'data-control': 'book-person' }, go(() => { bs.page = 'person'; })));
        tabs.appendChild(tabEl(S.bookTabCounts, bs.page === 'counts', { 'data-control': 'book-counts' }, go(() => { bs.page = 'counts'; })));
        if (ib.quests) tabs.appendChild(tabEl(S.bookTabQuests, bs.page === 'quests', { 'data-control': 'book-quests' }, go(() => { bs.page = 'quests'; })));
    }
    const spread = h('div', { class: 'ded-book-spread' }, narrow ? null : left, narrow ? null : h('div', { class: 'ded-book-gutter', 'aria-hidden': 'true' }), narrow ? (phonePage === 'all' ? left : right) : right, tabs);
    wrap.appendChild(h('div', { class: 'ded-book-cover' }, spread));
    const foot = footEl(model, handlers);
    if (foot) wrap.appendChild(foot);
    root.appendChild(wrap);
    if (keepTip) keepTip.remove();

    // a pinned clue: draw its words again beside it, give it focus back after a keyboard pin, and close it on a tap elsewhere
    const anchor = st.clueTip ? root.querySelector(`[data-tip="${st.clueTip}"]`) : null;
    if (st.clueTip && !anchor) st.clueTip = null;
    if (anchor) {
        showTip(root, st, anchor, rerender, S, true);
        const onDown = (e) => { if (!e.target.closest || !e.target.closest('.ded-cluetip, [data-tip]')) { st.clueTip = null; st.offTile = null; document.removeEventListener('pointerdown', onDown, true); rerender(); } };
        document.addEventListener('pointerdown', onDown, true);
        st.offTile = () => document.removeEventListener('pointerdown', onDown, true);
    }
    if (st.refocus) { const el = root.querySelector(`[data-tip="${st.refocus}"]`); st.refocus = null; if (el) el.focus({ preventScroll: true }); }
    watch(root, st, rerender);
    st.rendered = true;
    return msgs;
}

export { stopWatch };
