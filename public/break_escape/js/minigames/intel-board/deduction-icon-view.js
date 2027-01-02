// The deduction board's icon view (ICON_BOARD_PLAN §1, §2.2, §9; packet B1): the key, the supply pips, one row per
// suspect with a tile for every cell, the Sherlock "Fits" stamp, the result strip and the one-time count tip.
//
// It draws what A1's model.iconBoard says and nothing else: no rule is evaluated here, no truth is read, and nothing
// is written (the runtime's marks, markSeen and markTipSeen go through the handlers). Rules this file keeps:
//  - textContent everywhere, through the shared h() (which sets text with textContent, after displayDashes()).
//  - A hidden or destroyed tile carries no clue, icon, fact id or slot-specific art in its DOM: a frame, a "?" or a
//    cross badge, and its public accessible name.
//  - The kept classes and data-controls: .ded-card, .ded-radio, .ded-cell (data-state shown / hidden / destroyed),
//    .ded-marked, .ded-outcome, .ded-confirm; mark-<m>, profile-<id>, reason-<fact>, make-call, view-debrief.
//  - Icon sizes are one CSS variable (--ded-icon-size, intel-board-deduction-icons.css), not numbers here.
//  - Not colour alone: frames and badge shapes differ, and every state has its own accessible name.
//
// deduction-view.js and this file import each other; both only use the other's exports at call time.

import { ICON_ART_PX } from './icon-art.js';
import { jobKind } from '../helpers/choice-kinds.js';
import { fillString } from '../../systems/deduction-strings.js';
import { h, txt, icon, radioGroup, popState, teardownPop, popoverFor, headshot, outcomeRow, deducedStamp, scrollBoxIntoView } from './deduction-view.js';

const DIR = '/break_escape/assets/icons/deduction/';
const BASE = '/break_escape/assets/icons/';
const OUTCOME_KEY = { right_guilty: 'outcomeRightGuilty', wrong_guilty: 'outcomeWrongGuilty', missed_guilty: 'outcomeMissedGuilty', right_clear: 'outcomeRightClear' };
const GOOD = new Set(['right_guilty', 'right_clear']);
const ICON_ID = /^[a-z0-9-]+(\/none)?$/;
export const WORDS_KEY = 'ded_words';
// The small words of the key chips and the result strip leaves come from the strings (leafNo, leafHas, leafRuledOut,
// leafNotFound), so a case can say them in its own words or language.
const leafWord = (S, value) => (value === 'F' ? S.leafRuledOut : S.leafNotFound);

const okIcon = (id) => typeof id === 'string' && ICON_ID.test(id);
const baseOf = (id) => String(id).split('/')[0];

/** A pixel icon: an <img> from the deduction icon folder. */
function pic(id, cls, alt = '') {
    return h('img', { class: `ded-ic ${cls || ''}`.trim(), src: `${DIR}${baseOf(id)}.png`, alt, ...(alt ? {} : { 'aria-hidden': 'true' }) });
}

/** A clue icon with the in-tile slash when it is a /none icon. Returns null for an unusable id. */
function glyph(id, alt = '') {
    if (!okIcon(id)) return null;
    const box = h('span', { class: `ded-glyph${/\/none$/.test(id) ? ' ded-glyph-none' : ''}`, 'data-icon': id }, pic(id, 'ded-glyph-img', alt));
    if (/\/none$/.test(id)) box.appendChild(pic('overlay-none', 'ded-glyph-slash'));
    return box;
}

const badgeImg = (name, base = DIR) => h('img', { class: 'ded-badge', src: `${base}${name}.png`, alt: '', 'aria-hidden': 'true' });
const sr = (cls, text) => h('span', { class: `ded-sr ${cls}`, text });

// ---------------------------------------------------------------- view state (kept by the controller across renders)

export function newIconState() {
    let words = false;
    try { words = window.localStorage.getItem(WORDS_KEY) === '1'; } catch (e) { words = false; }
    return {
        words, keyOpen: false, infoOpen: false, tipOpen: false, tipShown: false, tilePop: null, supplyPop: null, rove: {},
        order: [], expanded: new Set(), announced: new Set(), fitsSig: {},
        session: { baseline: null, fullPulsed: false, readySeen: false }, rendered: false, tideLevel: null, passed: null, offTile: null
    };
}

function saveWords(on) {
    try { window.localStorage.setItem(WORDS_KEY, on ? '1' : '0'); } catch (e) { /* private window: the toggle still works for this visit */ }
}

/** The casebook book's key, opened from a clue (deduction-book-view.js): go back to that person, with the focus on the clue. */
export function leaveKeyMark(st) {
    const bs = st.book;
    const m = bs.keyMark;
    bs.keyMark = null; bs.person = m.suspect; bs.page = 'person'; bs.phone = 'person';
    st.keyOpen = false; st.clueTip = null;
    st.focusSel = `[data-control="${m.control}"]`;
}

/** Close the topmost open layer (tile popover, key sheet, (i) panel, count tip). True when one was open. */
export function closeIconLayers(st, refresh) {
    if (!st) return false;
    let done = false;
    // the casebook book's clue text (deduction-book-view.js), pinned or shown on hover or focus: it closes and stays closed
    if (st.clueTip || st.tipFor) { st.shut = '*'; st.clueTip = null; st.tipFor = null; done = true; }
    else if (st.tilePop) { st.tilePop = null; done = true; }
    else if (st.supplyPop) { st.supplyPop = null; done = true; }
    else if (st.book?.keyMark) { leaveKeyMark(st); done = true; }
    else if (st.keyOpen) { st.keyOpen = false; done = true; }
    else if (st.infoOpen) { st.infoOpen = false; done = true; }
    else if (st.tipOpen) { st.tipOpen = false; done = true; }
    if (done && refresh) refresh();
    return done;
}

// ---------------------------------------------------------------- the key

function termEl(t, S) {
    if (t.kind === 'anyOf') {
        const box = h('span', { class: 'ded-term ded-anyof' });
        t.of.forEach((alt, i) => {
            if (i > 0) box.appendChild(h('span', { class: 'ded-join', 'aria-hidden': 'true', text: S.partsOr }));
            box.appendChild(altEl(alt, S));
        });
        return box;
    }
    if (t.kind === 'marked') {
        return h('span', { class: 'ded-term ded-term-marked', 'data-kind': 'marked' },
            h('span', { class: 'ded-times', 'aria-hidden': 'true', text: `${t.n} x` }),
            h('span', { class: 'ded-keyframe' }, h('img', { class: 'ded-ic', src: `${BASE}star.png`, alt: t.alt }), h('span', { class: 'ded-cap', text: t.alt })));
    }
    if (t.kind === 'atLeast' || t.kind === 'notAtLeast') return atLeastEl(t);
    const g = glyph(t.icon, t.alt);
    if (t.kind === 'not') {
        return h('span', { class: 'ded-term ded-term-not', 'data-kind': 'not' },
            h('span', { class: 'ded-nochip' }, h('span', { class: 'ded-no-word', text: S.leafNo }), g),
            h('span', { class: 'ded-cap', text: t.alt }));
    }
    return h('span', { class: 'ded-term ded-term-has', 'data-kind': 'has' }, h('span', { class: 'ded-keyframe' }, g), h('span', { class: 'ded-cap', text: t.alt }));
}

// "any 3 of" (plan A 2.6): a small "3 of" caption, then each listed clue's icon in order. The sentence is the term's name.
function atLeastEl(t, small = false) {
    const named = small ? {} : { role: 'img', 'aria-label': t.alt }; // in a strip leaf the leaf carries the words
    const box = h('span', { class: `ded-term ded-term-atleast${t.kind === 'notAtLeast' ? ' ded-term-not-atleast' : ''}`, 'data-kind': t.kind, ...named },
        h('span', { class: 'ded-times', 'aria-hidden': 'true', text: t.caption }));
    for (const x of t.of) box.appendChild(h('span', { class: 'ded-keyframe', 'data-clue-icon': baseOf(x.icon) }, glyph(x.icon, small ? '' : x.alt)));
    return box;
}

function altEl(alt, S) {
    const box = h('span', { class: 'ded-alt' });
    alt.forEach((t, i) => {
        if (i > 0) box.appendChild(h('span', { class: 'ded-join', 'aria-hidden': 'true', text: '+' }));
        box.appendChild(termEl(t, S));
    });
    return box;
}

/** One key line: badge, one-word name, "=", then the alternatives (stacked, joined by "or"). */
function keyLineEl(line, S, extraClass = '') {
    const alts = h('div', { class: 'ded-alts' });
    line.alts.forEach((alt, i) => {
        if (i > 0) alts.appendChild(h('span', { class: 'ded-join ded-join-or', 'aria-hidden': 'true', text: S.partsOr }));
        alts.appendChild(altEl(alt, S));
    });
    return h('div', { class: `ded-keyline ${extraClass}`.trim(), role: 'group', 'aria-label': line.aria, 'data-profile': line.profile },
        okIcon(line.icon) ? pic(line.icon, 'ded-keybadge') : null,
        h('span', { class: 'ded-keyname', text: line.label }),
        h('span', { class: 'ded-eq', 'aria-hidden': 'true', text: '=' }),
        alts);
}

/** A header icon's words: "<label>: <found> of <count>", then "all found" and "a mark" when they apply. */
function supplyName(sp, ib, S, withMark = false) {
    // a kind with no declared count (eh_lodge) has no "0 of 0" to report: its caption is just its words
    return `${sp.count > 0 ? fillString(S.supplyCount, { label: sp.alt, found: sp.found, count: sp.count }) : sp.alt}${sp.allFound ? `, ${ib.labels.allFound}` : ''}${withMark && sp.marked ? `, ${S.supplyMarkedWord}` : ''}`;
}

// With `pick` ({ st, rerender }) a header icon is a button: a tap pins its words as a caption under the column heads (a second tap,
// or its X, closes it). Without it (a case with no legend) the icon stays the plain image it always was.
function supplyEl(sp, ib, S, pick) {
    const pips = h('span', { class: 'ded-pips', 'aria-hidden': 'true' });
    for (let i = 0; i < sp.count; i++) pips.appendChild(h('span', { class: i < sp.found ? 'ded-pip ded-pip-on' : 'ded-pip' }));
    const name = supplyName(sp, ib, S, !!pick);
    const kids = [glyph(sp.icon), pips, sp.allFound ? badgeImg('mark-tick', BASE) : null, sp.marked ? badgeImg('star', BASE) : null];
    const cls = `ded-supply${sp.allFound ? ' ded-supply-done' : ''}${sp.marked ? ' ded-supply-marked' : ''}`;
    if (!pick) return h('span', { class: cls, role: 'img', 'aria-label': name, 'data-clue-icon': baseOf(sp.icon) }, ...kids);
    const b = h('button', { type: 'button', class: `${cls} ded-supply-btn`, 'aria-label': name, 'aria-expanded': String(!!(pick.st.supplyPop && pick.st.supplyPop.clue === sp.clue)),
        'data-clue-icon': baseOf(sp.icon), 'data-control': 'supply-tip', 'data-clue': sp.clue }, ...kids);
    b.addEventListener('click', () => {
        pick.st.supplyPop = pick.st.supplyPop && pick.st.supplyPop.clue === sp.clue ? null : { clue: sp.clue };
        pick.rerender();
    });
    return b;
}

/** The pinned caption of a tapped header icon, or null. */
function supplyCaption(ib, st, S, rerender, inKey = false) {
    if (!st.supplyPop) return null;
    const sfx = inKey ? '-key' : '';
    let found = null;
    for (const hd of ib.heads) for (const sp of hd.supply) if (sp.clue === st.supplyPop.clue) found = sp;
    if (!found) { st.supplyPop = null; return null; }
    const x = h('button', { type: 'button', class: 'ded-btn ded-tilepop-close', 'data-control': `supplypop-close${sfx}`, text: 'X', 'aria-label': S.goBack });
    x.addEventListener('click', () => { st.supplyPop = null; rerender(); });
    return h('div', { class: `ded-tilepop ded-supplypop${inKey ? ' ded-supplypop-key' : ''}`, role: 'status', 'data-control': `supply-caption${sfx}`, 'data-clue': found.clue }, h('span', { class: 'ded-tilepop-text', text: supplyName(found, ib, S, true) }), x);
}

/** The visible legend: per slot, its icons with their words (a star on the ones that are marks), then the case's own notes. */
function legendEl(lg) {
    const box = h('section', { class: 'ded-legend', 'data-control': 'legend', 'aria-label': lg.heading }, h('h4', { class: 'ded-h ded-legend-heading', text: lg.heading }));
    const list = h('ul', { class: 'ded-legend-rows' });
    for (const r of lg.rows) {
        const items = r.items.map((it) => h('span', { class: `ded-legend-item${it.marked ? ' is-mark' : ''}` }, glyph(it.icon), h('span', { class: 'ded-legend-word', text: it.alt }), it.marked ? badgeImg('star', BASE) : null));
        list.appendChild(h('li', { class: 'ded-legend-row', 'data-slot': r.slot }, okIcon(r.icon) ? pic(r.icon, 'ded-slot-mini') : null, h('span', { class: 'ded-legend-slot', text: r.short }), h('span', { class: 'ded-legend-items' }, items)));
    }
    box.appendChild(list);
    for (const n of lg.notes) box.appendChild(h('p', { class: 'ded-line ded-legend-note', text: n }));
    return box;
}

function keySection(ib, st, handlers, rerender) {
    const S = handlers.S;
    const lines = ib.quests ? [] : ib.keyLines;
    const sec = h('section', { class: `ded-key${st.keyOpen ? ' is-open' : ''}`, 'aria-label': ib.keyHeading });
    // phone: a sticky bar of the profile badges; tapping opens the key as a sheet
    const bar = h('button', { type: 'button', class: 'ded-keybar', 'data-control': 'key-sheet', 'aria-expanded': String(st.keyOpen), 'aria-label': ib.keyHeading },
        h('span', { class: 'ded-keybar-word', text: ib.keyHeading }),
        lines.map((l) => (okIcon(l.icon) ? pic(l.icon, 'ded-keybadge') : null)));
    bar.addEventListener('click', () => {
        st.keyOpen = !st.keyOpen;
        if (st.keyOpen) globalThis.window?.tutorialCasebook?.noteKeyShown?.();
        rerender();
    });
    const head = h('div', { class: 'ded-key-head' }, h('h3', { class: 'ded-h ded-key-title', text: ib.keyHeading }));
    if (ib.tip.enabled && (ib.tip.seen || st.tipShown)) {
        const bulb = h('button', { type: 'button', class: `ded-bulb${ib.tip.seen || st.tipShown ? ' is-lit' : ''}`, 'data-control': 'tip-toggle', 'aria-expanded': String(st.tipOpen), 'aria-label': ib.tip.text, title: ib.tip.text },
            pic('lightbulb', 'ded-bulb-img'));
        bulb.addEventListener('click', () => { st.tipOpen = !st.tipOpen; rerender(); });
        head.appendChild(bulb);
    }
    const close = h('button', { type: 'button', class: 'ded-btn ded-key-close', 'data-control': 'key-close', text: 'X', 'aria-label': S.goBack });
    close.addEventListener('click', () => { st.keyOpen = false; rerender(); });
    const body = h('div', { class: 'ded-key-body' }, head);
    const chips = h('div', { class: 'ded-chips' });
    if (ib.labels.keyGuilty) chips.appendChild(h('span', { class: 'ded-chip ded-chip-count', 'data-control': 'guilty-count' }, pic('suspect-guilty', 'ded-chip-ic'), h('span', { text: ib.labels.keyGuilty })));
    if (ib.ready !== null) {
        chips.appendChild(h('span', { class: `ded-chip ded-chip-ready${ib.readyAppears ? ' is-new' : ''}`, 'data-control': 'ready-chip' }, pic('magnifier', 'ded-chip-ic'), h('span', { text: ib.labels.readyChip })));
    }
    if (chips.childNodes.length) body.appendChild(chips);
    for (const l of lines) body.appendChild(keyLineEl(l, S));
    if (ib.quests) for (const t of ib.quests.keyLines) body.appendChild(h('p', { class: 'ded-line ded-qkey-line', text: t }));
    // the supply pips again inside the sheet, grouped by slot (the column heads are hidden on a phone)
    const sup = h('div', { class: 'ded-key-supply' });
    for (const hd of ib.heads) {
        if (!hd.supply.length) continue;
        sup.appendChild(h('div', { class: 'ded-key-supply-slot', role: 'group', 'aria-label': hd.label },
            okIcon(hd.icon) ? pic(hd.icon, 'ded-slot-mini') : null, h('span', { class: 'ded-slot-short', text: hd.short }), hd.supply.map((x) => supplyEl(x, ib, S, ib.legend ? { st, rerender } : null))));
    }
    if (sup.childNodes.length) body.appendChild(sup);
    // a phone hides the column heads, so the tapped icon's caption also sits under the sheet's icons (CSS shows one of the two)
    const capKey = ib.legend ? supplyCaption(ib, st, S, rerender, true) : null;
    if (capKey) body.appendChild(capKey);
    body.appendChild(close);
    sec.append(bar, body);
    if (ib.tip.enabled && st.tipOpen) {
        const x = h('button', { type: 'button', class: 'ded-btn ded-tip-close', 'data-control': 'tip-close', text: 'X', 'aria-label': S.goBack });
        x.addEventListener('click', () => { st.tipOpen = false; rerender(); });
        sec.appendChild(h('div', { class: 'ded-tip', role: 'note', 'data-control': 'count-tip' }, pic('lightbulb', 'ded-tip-ic'), h('p', { class: 'ded-line', text: ib.tip.text }), x));
    }
    return sec;
}

// ---------------------------------------------------------------- the toolbar: tide chip, (i), Words

/** The tide chip for a shown level; keeps what it drew in `st`, so the next one flashes on a move or a new mark. */
export function tideChipEl(tc, st, msgs) {
    const lbl = tc.labels && typeof tc.labels === 'object' ? tc.labels : {};
    const marks = Array.isArray(lbl.marks) ? lbl.marks : [];
    const moved = st.tideLevel !== null && tc.level !== null && tc.level !== st.tideLevel;
    const passedNow = marks.filter((m) => m.passed).map((m) => m.id);
    const crossed = st.passed ? marks.filter((m) => m.passed && !st.passed.includes(m.id)) : [];
    const next = marks.find((m) => !m.passed);
    const chip = h('span', { class: `ded-tidechip${moved ? ' is-moving' : ''}${crossed.length ? ' is-crossed' : ''}`, 'data-control': 'tide-chip', role: 'img',
        'aria-label': `${lbl.name || ''}${lbl.name ? ': ' : ''}${tc.readout}${next && next.label ? `. ${next.label}` : ''}` },
    pic('tide', 'ded-chip-ic'), h('span', { class: 'ded-tide-read', text: `${lbl.name ? `${lbl.name} ` : ''}${tc.readout}` }));
    for (const m of crossed) chip.appendChild(h('span', { class: 'ded-tide-cross', text: m.label }));
    if (crossed.length) msgs.push(crossed.map((m) => m.label).join(', '));
    st.passed = passedNow;
    st.tideLevel = tc.level;
    return chip;
}

function toolbar(model, ib, st, handlers, rerender, msgs) {
    const S = handlers.S;
    const bar = h('div', { class: 'ded-iconbar' });
    const tc = ib.tideChip;
    if (tc && tc.shown) bar.appendChild(tideChipEl(tc, st, msgs));
    const info = h('button', { type: 'button', class: 'ded-btn ded-info-btn', 'data-control': 'stakes', 'aria-expanded': String(st.infoOpen), 'aria-label': model.stakes.line, title: model.stakes.line, text: 'i' });
    info.addEventListener('click', () => { st.infoOpen = !st.infoOpen; rerender(); });
    const words = h('button', { type: 'button', class: 'ded-btn ded-words-btn', 'data-control': 'words', 'aria-pressed': String(st.words), text: ib.labels.wordsToggle });
    words.addEventListener('click', () => {
        st.words = !st.words;
        saveWords(st.words);
        words.setAttribute('aria-pressed', String(st.words));
        const root = words.closest('.ded-icons');
        if (root) root.classList.toggle('ded-words-on', st.words);
    });
    bar.append(info, words);
    return bar;
}

function infoPanel(model) {
    const box = h('section', { class: 'ded-info', 'data-control': 'stakes-panel' }, h('p', { class: 'se-notice ded-stakes', text: model.stakes.line }));
    if (model.stakes.briefText) box.appendChild(h('p', { class: 'ded-line ded-brief', text: model.stakes.briefText }));
    if (model.clearsByDefaultLine && !model.closed) box.appendChild(h('p', { class: 'ded-line ded-clears', text: model.clearsByDefaultLine }));
    if (model.knockoutLine) box.appendChild(h('p', { class: 'ded-line ded-ko', text: model.knockoutLine }));
    return box;
}

// ---------------------------------------------------------------- mood, witnesses, leads

// One look per concept: the chat influence bar's threshold marks (ui/influence-bar.js ICON_FOR) in the same band order
// (wary, cold, burned), so the casebook pip and the bar show a band with the same icon and the same word.
const MOOD_ICON = { friendly: 'mark-tick', cool: 'mark-question', wary: 'mark-question', cold: 'mark-cross', refuses: 'mark-cross', burned: 'mark-exclamation', reported: 'mark-exclamation' };

/** The mood pip beside a name: a small chip (2px border, no radius) with the bar's mark icon and the word in the pixel font, an aria label with the name. */
export function moodPipEl(mood) {
    if (!mood) return null;
    return h('span', { class: 'ded-mood', 'data-mood': mood.id, role: 'img', 'aria-label': mood.aria }, h('img', { class: 'ded-mood-dot', src: `${BASE}${MOOD_ICON[mood.id] || 'mark-question'}.png`, alt: '', 'aria-hidden': 'true' }), h('span', { class: 'ded-mood-word', 'aria-hidden': 'true', text: mood.word }));
}

/** The people who are not suspects but whose mood matters (the barman), once they have moved. */
export function witnessesEl(model) {
    if (!Array.isArray(model.witnesses) || !model.witnesses.length) return null;
    return h('section', { class: 'ded-witnesses', 'data-control': 'witnesses' }, h('h4', { class: 'ded-h ded-witnesses-heading', text: model.witnessesHeading }),
        h('ul', { class: 'ded-witnesses-list' }, model.witnesses.map((w) => h('li', { class: 'ded-witness', 'data-witness': w.id },
            h('span', { class: 'ded-witness-name', text: w.name }), moodPipEl(w.mood)))));
}

/** Leads held, the ones whose cell you already hold last, tagged. */
export function leadsEl(model) {
    if (!Array.isArray(model.leads) || !model.leads.length) return null;
    return h('section', { class: 'ded-leads', 'data-control': 'leads' }, h('h4', { class: 'ded-h ded-leads-heading', text: model.leadsHeading }),
        h('ul', { class: 'ded-list ded-leads-list' }, model.leads.map((l) => h('li', { class: `ded-lead${l.have ? ' is-held' : ''}`, 'data-fact': l.fact, 'data-held': String(l.have) },
            h('span', { class: 'ded-lead-text', text: l.label || l.text }), l.tag ? h('span', { class: 'ded-lead-tag', text: l.tag }) : null))));
}

// ---------------------------------------------------------------- tiles

const STATE_OF = { found: 'shown', unknown: 'hidden', destroyed: 'destroyed', out: 'out', quiet: 'quiet' };

function tileEl(t, i, s, model, st, rerender, fitIdx) {
    const L = model.labels;
    const state = STATE_OF[t.state] || 'hidden';
    const b = h('button', { type: 'button', class: `ded-cell ded-tile ded-cell-${state}${fitIdx.has(i) ? ' is-fit' : ''}`, 'data-state': state, 'data-slot': t.slot,
        'data-control': `tile-${i}`, 'data-suspect': s, 'data-tile': i, 'aria-label': t.aria, tabindex: '-1' });
    if (t.state === 'found') {
        b.setAttribute('data-fact', t.fact);
        b.appendChild(glyph(t.icon) || h('span', { class: 'ded-q', 'aria-hidden': 'true', text: '?' }));
        b.appendChild(h('span', { class: 'ded-cap', 'aria-hidden': 'true', text: t.short || t.alt }));
        if (t.badges.includes('new')) b.append(badgeImg('badge-new'), sr('ded-new', L.cellNew));
        if (t.badges.includes('recovered')) b.appendChild(badgeImg('badge-recovered'));
        if (t.badges.includes('marked')) b.append(badgeImg('star', BASE), h('span', { class: 'ded-sr ded-marked', text: L.markedWord }));
    } else if (t.state === 'destroyed') {
        // the crossed cell, with words as well (a tamper's fade lands here, so this is the out-of-reach case a player meets)
        b.setAttribute('title', t.aria);
        b.appendChild(badgeImg('mark-cross', BASE));
        b.appendChild(h('span', { class: 'ded-cap', 'aria-hidden': 'true', text: 'x' }));
        b.appendChild(sr('ded-out-text', t.aria));
    } else if (t.state === 'out') {
        // out of reach: every route to it has closed. A crossed-out question mark, with the words for a screen reader
        // the same words as the aria-label, as a tooltip (the hatching alone says nothing to a colour-blind player) and in the DOM text
        b.setAttribute('title', t.aria);
        b.append(h('span', { class: 'ded-q', 'aria-hidden': 'true', text: '?' }), h('span', { class: 'ded-cap ded-cap-out', 'aria-hidden': 'true', text: t.short || 'out' }), sr('ded-out-text', t.aria));
    } else if (t.state === 'quiet') {
        // gone quiet: a route to it has closed but the cell is not out of reach. The question mark stays, with a hard-stop
        // dashed badge below the glyph (CSS) and the words in the cap, the tooltip and the DOM text
        b.setAttribute('title', t.aria);
        b.append(h('span', { class: 'ded-q', 'aria-hidden': 'true', text: '?' }), h('span', { class: 'ded-cap ded-cap-quiet', 'aria-hidden': 'true', text: t.short || 'quiet' }), sr('ded-quiet-text', t.aria));
    } else {
        b.append(h('span', { class: 'ded-q', 'aria-hidden': 'true', text: '?' }), h('span', { class: 'ded-cap', 'aria-hidden': 'true', text: '?' }));
    }
    b.addEventListener('click', () => {
        st.tilePop = st.tilePop && st.tilePop.suspect === s && st.tilePop.idx === i ? null : { suspect: s, idx: i };
        rerender();
    });
    b.addEventListener('focus', () => { st.rove[s] = i; });
    b.addEventListener('keydown', (e) => {
        const all = [...b.closest('.ded-card').querySelectorAll('.ded-tile')];
        const at = all.indexOf(b);
        const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        const target = all[Math.max(0, Math.min(all.length - 1, next))];
        all.forEach((x) => x.setAttribute('tabindex', '-1'));
        target.setAttribute('tabindex', '0');
        target.focus();
    });
    return b;
}

// ---------------------------------------------------------------- the result strip

function leafEl(l, row, S) {
    const t = l.term;
    const cls = `ded-leaf ded-leaf-${l.value}${l.byCount ? ' is-bycount' : ''}${l.deduced ? ' is-deduced' : ''}`;
    const word = l.value === 'T' ? t.clause : `${t.clause}: ${leafWord(S, l.value)}`;
    const box = h('span', { class: cls, 'data-value': l.value, role: 'img', 'aria-label': l.byCount ? `${word}, ${S.byCount}` : word });
    if (l.value === 'U') {
        box.appendChild(h('span', { class: 'ded-keyframe ded-leaf-unknown' }, h('span', { class: 'ded-q', 'aria-hidden': 'true', text: '?' })));
        return box;
    }
    if (t.kind === 'marked') box.appendChild(h('span', { class: 'ded-keyframe' }, h('img', { class: 'ded-ic', src: `${BASE}star.png`, alt: '' })));
    else if (t.kind === 'atLeast' || t.kind === 'notAtLeast') box.appendChild(atLeastEl(t, true));
    else if (t.kind === 'not') box.appendChild(h('span', { class: 'ded-nochip' }, h('span', { class: 'ded-no-word', text: S.leafNo }), glyph(t.icon)));
    else box.appendChild(h('span', { class: 'ded-keyframe' }, glyph(t.icon)));
    if (l.value === 'F') box.appendChild(badgeImg('mark-cross', BASE));
    if (l.byCount) box.appendChild(h('span', { class: 'ded-bycount' }, badgeImg('badge-count'), h('span', { class: 'ded-cap', text: S.byCount })));
    // a crossed "no" chip is never shown alone: the found tile that broke it sits beside it
    if (l.value === 'F' && Array.isArray(l.brokeBy) && l.brokeBy.length) {
        const broke = h('span', { class: 'ded-broke' }, h('span', { class: 'ded-join', 'aria-hidden': 'true', text: S.leafHas }));
        for (const idx of l.brokeBy) {
            const tile = row.tiles[idx];
            if (tile && tile.state === 'found') broke.appendChild(h('span', { class: 'ded-keyframe' }, glyph(tile.icon, tile.alt)));
        }
        box.appendChild(broke);
    }
    return box;
}

function stripEl(row, res, ib, S, name) {
    const strip = h('div', { class: 'ded-strip', 'data-outcome': res.outcome, 'data-case': res.case || '', 'data-live': String(res.live) });
    if (res.text) strip.appendChild(h('p', { class: 'ded-line ded-strip-text', text: res.text }));
    if (res.lines && res.lines.length) {
        for (const x of res.lines) {
            const one = h('div', { class: 'ded-strip-line' });
            if (x.line) one.appendChild(keyLineEl(x.line, S, 'ded-keyline-mini'));
            one.appendChild(h('div', { class: 'ded-leaves' }, x.leaves.map((l) => leafEl(l, row, S))));
            strip.appendChild(one);
        }
    } else {
        if (res.line) strip.appendChild(keyLineEl(res.line, S, 'ded-keyline-mini'));
        if (res.leaves.length) strip.appendChild(h('div', { class: 'ded-leaves' }, res.leaves.map((l) => leafEl(l, row, S))));
    }
    if (res.heldNow) strip.appendChild(h('p', { class: 'ded-small ded-holdnow', text: ib.labels.holdNow }));
    if (res.tide.length) {
        const tide = h('div', { class: 'ded-tide-chips' });
        for (const e of res.tide) {
            const amount = typeof e.amount === 'number' ? `${e.amount > 0 ? '+' : ''}${e.amount}` : String(e.amount);
            tide.appendChild(h('span', { class: 'ded-chip ded-chip-tide', 'data-control': 'tide-entry' }, pic('tide', 'ded-chip-ic'), h('span', { class: 'ded-tide-amount', text: amount }), h('span', { class: 'ded-tide-reason', text: e.reason })));
        }
        strip.appendChild(tide);
    }
    return strip;
}

function liveForResult(name, res, S, outcomeWord) {
    const parts = [`${name}: ${outcomeWord}.`];
    if (res.text) parts.push(res.text);
    else if (res.line) parts.push(res.line.aria);
    for (const e of res.tide) parts.push(`${typeof e.amount === 'number' && e.amount > 0 ? '+' : ''}${e.amount} ${e.reason}`);
    return parts.join(' ');
}


/** The quest or favour icon (choice-kinds.js JOB_KINDS), null with no kind: the same picture as the chats and the task list. */
function jobIcon(kind) {
    const job = jobKind(kind);
    return job ? h('img', { class: 'ded-jobicon', src: job.icon, alt: `${job.label}:`, title: job.hint, width: '32', height: '32' }) : null;
}

// ---------------------------------------------------------------- the Quests page (personal quests, plan 4.2)
function questsSection(q, handlers, st, rerender) {
    // phone: a header button folds the section, so the clue grid stays near the top; open by default only when a row is ready.
    // A topicClues case has a Quests page of its own, so there is nothing to fold: plain heading, cards showing
    const plain = !!handlers.social?.deduction?.topicClues;
    const open = plain || (st && typeof st.questsOpen === 'boolean' ? st.questsOpen : q.readyN > 0);
    const secWhole = h('section', { class: `ded-quests${open ? ' is-open' : ''}${plain ? ' is-plain' : ''}`, 'data-view': 'quests', 'aria-label': q.heading });
    const toggle = h('button', { type: 'button', class: 'ded-qtoggle', 'data-control': 'quests-toggle', 'aria-expanded': String(open), text: q.summary });
    toggle.addEventListener('click', () => { if (st) st.questsOpen = !open; rerender(); });
    if (!plain) secWhole.appendChild(toggle);
    const sec = h('div', { class: 'ded-qcontent' });
    secWhole.appendChild(sec);
    sec.appendChild(h('h3', { class: 'ded-h ded-quests-title', text: q.heading }));
    if (Array.isArray(q.rules) && q.rules.length) {
        sec.appendChild(h('ul', { class: 'ded-qrules', 'data-control': 'quest-rules' }, q.rules.map((t) => h('li', { class: 'ded-line ded-qrule', text: t }))));
    }
    if (!q.rows.length) sec.appendChild(h('p', { class: 'ded-line ded-quests-empty', text: q.empty }));
    const list = h('ul', { class: 'ded-qrows' });
    for (const r of q.rows) {
        const ticks = !r.ticks || r.sideTicks === false ? null : h('span', { class: 'ded-qticks', role: 'img', 'aria-label': r.progress }, (r.ticks || []).map((on, i) => {
            const lost = r.lost === true && !on;
            return h('span', { class: `ded-qtick${on ? ' is-on' : ''}${lost ? ' is-closed' : ''}`, 'data-step': String(i), text: lost ? '-' : '' });
        }));
        const li = h('li', { class: `ded-qrow ded-qrow-${r.state}`, 'data-quest': r.id, 'data-state': r.state },
            headshot(r.id, handlers.social),
            h('div', { class: 'ded-qbody' },
                h('p', { class: 'ded-qname' }, jobIcon(r.kind), h('span', { text: r.name })),
                h('p', { class: 'ded-line ded-qwant', text: r.outcomeLine ? '' : r.want || (r.name === r.title ? '' : r.title) }),
                r.stepLabels ? h('ul', { class: 'ded-qsteps' }, r.stepLabels.map((lbl, i) => {
                    if (!lbl) return null;
                    const on = !!(r.ticks && r.ticks[i]);
                    const lost = r.lost === true && !on;
                    return h('li', { class: `ded-qstep${on ? ' is-on' : ''}${lost ? ' is-closed' : ''}`, 'data-step': String(i) },
                        // done is the panel's tick badge (16px, native size in the 20px box); a text 'x' read as failed
                        on ? h('span', { class: 'ded-qstep-mark', 'aria-hidden': 'true' }, badgeImg('mark-tick', BASE))
                            : h('span', { class: 'ded-qstep-mark', 'aria-hidden': 'true', text: lost ? '-' : 'o' }),
                        h('span', { class: 'ded-qstep-text', text: lbl }),
                        h('span', { class: 'ded-sr', text: ` ${on ? 'done' : lost ? 'closed' : 'to do'}` }));
                })) : null,
                r.readyLine ? h('p', { class: 'ded-line ded-qready', text: r.readyLine }) : null,
                r.outcomeLine ? h('p', { class: 'ded-line ded-qoutcome', text: r.outcomeLine }) : null,
                r.departedLine ? h('p', { class: 'ded-line ded-qdeparted', text: r.departedLine }) : null),
            ticks,
            h('span', { class: 'ded-qstamps' }, r.stamps.map((x) => h('span', { class: `ded-qstamp ded-qstamp-${x.id}`, 'data-stamp': x.id, text: x.word }))));
        list.appendChild(li);
    }
    sec.appendChild(list);
    if (q.gateLine) sec.appendChild(h('p', { class: 'ded-line ded-qgate', 'data-control': 'quest-gate', text: q.gateLine }));
    if (q.below) {
        sec.appendChild(h('p', { class: 'ded-line ded-qbelow', 'data-control': 'below-now', text: q.below.tierLine }));
        if (q.below.because) sec.appendChild(h('p', { class: 'ded-line ded-qbecause', text: q.below.because }));
    }
    return secWhole;
}

// ---------------------------------------------------------------- the marks and their popover

function markCell(model, s, sx, row, handlers, pop, st) {
    const L = model.labels;
    const cell = h('div', { class: 'ded-markcell' });
    if (row.result) return cell; // the stamp replaces the marks
    if (model.iconBoard.quests) { // quests case: a row shows only what the player did, never a verdict control
        for (const st2 of row.stamps || []) cell.appendChild(h('span', { class: `ded-qstamp ded-qstamp-${st2.id}`, 'data-stamp': st2.id, text: st2.word }));
        return cell;
    }
    if (sx.locked) { cell.appendChild(h('p', { class: 'ded-locked', text: sx.lockedText })); return cell; }
    if (model.closed) return cell;
    const vrow = h('div', { class: 'ded-verdict-row' });
    const open = pop.suspect === s && popoverFor(model, sx, sx.mark);
    vrow.appendChild(radioGroup({
        label: model.notesMode ? `${sx.name}: ${L.notesLabel}` : sx.name, suspect: s, cls: model.notesMode ? 'ded-marks ded-marks-notes' : 'ded-marks', checked: sx.mark,
        options: [
            { value: 'undecided', label: L.markUndecided, control: 'mark-undecided', iconUrl: `${BASE}mark-question.png` },
            { value: 'guilty', label: L.markGuilty, control: 'mark-guilty', iconUrl: `${DIR}suspect-guilty.png` },
            { value: 'clear', label: L.markClear, control: 'mark-clear', iconUrl: `${DIR}suspect-clear.png` }
        ],
        onPick: (v, o) => {
            pop.suspect = popoverFor(model, sx, v) ? s : null;
            pop.focus = !(o && o.viaArrow);
            handlers.mark(s, v);
        },
        onReclick: (v) => {
            if (!popoverFor(model, sx, v)) return;
            pop.suspect = pop.suspect === s ? null : s;
            pop.focus = pop.suspect === s;
            handlers.refresh();
        }
    }));
    const extra = open ? h('div', { class: 'ded-extra ded-popover', 'data-suspect': s, 'data-kind': sx.mark, role: 'group' }) : null;
    if (extra && sx.mark === 'guilty') {
        extra.setAttribute('aria-label', L.profilePicker);
        extra.appendChild(h('p', { class: 'ded-line ded-picker-label', text: L.profilePicker }));
        const lines = model.iconBoard.keyLines;
        extra.appendChild(radioGroup({
            label: L.profilePicker, suspect: s, cls: model.notesMode ? 'ded-profile-pick ded-marks-notes' : 'ded-profile-pick', checked: sx.profile,
            options: model.profiles.map((p) => { const ln = lines.find((x) => x.profile === p.id); return { value: p.id, label: p.label, control: `profile-${p.id}`, iconUrl: ln && okIcon(ln.icon) ? `${DIR}${baseOf(ln.icon)}.png` : `${DIR}suspect-guilty.png` }; }),
            onPick: (v) => handlers.mark(s, 'guilty', { profile: v })
        }));
        const chosen = lines.find((x) => x.profile === sx.profile);
        if (chosen) extra.appendChild(keyLineEl(chosen, handlers.S, 'ded-keyline-mini'));
    }
    if (extra && sx.mark === 'clear') {
        const held = row.tiles.filter((t) => t.state === 'found');
        extra.setAttribute('aria-label', L.clearReasons);
        const fs = h('fieldset', { class: 'ded-reasons' }, h('legend', { text: L.clearReasons }));
        for (const c of held) {
            const box = h('input', { type: 'checkbox', 'data-suspect': s, 'data-control': `reason-${c.fact}`, checked: sx.because.includes(c.fact) });
            box.addEventListener('change', () => {
                const because = held.filter((x) => (x.fact === c.fact ? box.checked : sx.because.includes(x.fact))).map((x) => x.fact);
                handlers.mark(s, 'clear', { because });
            });
            fs.appendChild(h('label', { class: 'ded-reason' }, box, glyph(c.icon), h('span', { text: c.alt })));
        }
        if (held.length) extra.appendChild(fs);
    }
    // The icon board does not put the popover in the narrow mark cell: the card places it as a full-width row under
    // the card's own content (in the flow), so the rows below move down instead of being covered.
    if (extra) { cell.popoverEl = extra; cell.dataset.pop = '1'; }
    cell.appendChild(vrow);
    return cell;
}

// ---------------------------------------------------------------- the board

// The icon art size: one source, icon-art.js (this branch needs the 48 px art; no 32 px path). Re-exported for the tests.
export { ICON_ART_PX };

// Picks the board's size from its own measured width, not the viewport: .ded-narrow (card layout, 1x) on a phone (body.hud-compact)
// or when the 1x columns overflow the board; else .ded-2x when the columns, supply icons included, still fit at 2x. The panel
// is never widened. With no layout (a test DOM) the board stays at 1x in the grid layout.
// BOARD_2X_MIN_PX is the CSS container query's gate (@container ded-board (min-width: 1000px)); a test ties the two. The measure is
// the container's real content box (fractions kept, scrollbar and padding out), and JS asks for 1 px more than the CSS, so a
// rounding difference can never leave .ded-2x on a board the CSS still draws at 1x.
const BOARD_2X_MIN_PX = 1000;
const num = (v) => parseFloat(v) || 0;
function contentWidth(host) {
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(host) : null;
    const rect = typeof host.getBoundingClientRect === 'function' ? host.getBoundingClientRect().width : 0;
    if (!cs || !rect) return host.clientWidth - (cs ? num(cs.paddingLeft) + num(cs.paddingRight) : 0);
    const border = num(cs.borderLeftWidth) + num(cs.borderRightWidth);
    const scrollbar = Math.max(0, (host.offsetWidth || rect) - host.clientWidth - border);
    return rect - border - scrollbar - num(cs.paddingLeft) - num(cs.paddingRight);
}
export function fitBoard(wrap) {
    if (!wrap) return;
    sizeBoard(wrap);
    placeLegend(wrap);
    placeQuests(wrap);
}
// A phone board opens on the suspects: the casebook legend goes inside the key sheet (the sticky bar opens it), and back
// above the board when there is room. One node is moved, so the legend is never drawn twice.
function placeLegend(wrap) {
    const legend = wrap.querySelector('.ded-legend');
    const key = wrap.querySelector(':scope > .ded-key');
    const body = key && key.querySelector(':scope > .ded-key-body');
    if (!legend || !body) return;
    if (wrap.classList.contains('ded-narrow')) {
        if (legend.parentElement !== body) body.insertBefore(legend, body.querySelector(':scope > .ded-key-close'));
    } else if (legend.parentElement !== wrap) {
        wrap.insertBefore(legend, key.nextSibling);
    }
}
// A phone held sideways opens on the suspects: the quests block moves after the board (in the DOM, so reading and tab
// order match what is seen), and back above it otherwise.
export const SHORT_BOARD_QUERY = '(max-height: 500px) and (orientation: landscape)';
const shortBoard = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(SHORT_BOARD_QUERY).matches;
function placeQuests(wrap) {
    const quests = wrap.querySelector(':scope > .ded-quests');
    const board = wrap.querySelector(':scope > .ded-board');
    if (!quests || !board) return;
    const after = wrap.classList.contains('ded-narrow') && shortBoard();
    const ref = after ? board.nextSibling : board;
    if (ref !== quests && (after ? board.nextSibling : quests.nextSibling) !== (after ? quests : board)) wrap.insertBefore(quests, ref);
}
function sizeBoard(wrap) {
    wrap.classList.remove('ded-narrow', 'ded-2x');
    if (typeof document !== 'undefined' && document.body && document.body.classList.contains('hud-compact')) { wrap.classList.add('ded-narrow'); return; }
    const host = wrap.parentElement;
    if (!host || !host.clientWidth) return;
    const over = () => host.scrollWidth > host.clientWidth + 1;
    if (over()) { wrap.classList.add('ded-narrow'); return; }
    if (contentWidth(host) < BOARD_2X_MIN_PX + 1) return;
    wrap.classList.add('ded-2x');
    if (over()) wrap.classList.remove('ded-2x');
}

// Re-fit when the panel is resized (the viewport), when body.hud-compact toggles (it also turns on by height alone, which leaves the
// panel's width unchanged) and once when the fonts settle (the mark column is max-content). One watcher per host; it is stopped by
// stopWatch() (called by deduction-view.js) when the board is closed or replaced by the text, retry or debrief view. A redraw keeps it.
function watchBoard(host, st) {
    if (host._dedWatchOff) return;
    const compact = () => typeof document !== 'undefined' && !!document.body && document.body.classList.contains('hud-compact');
    let key = `${host.clientWidth}|${compact()}|${shortBoard()}`;
    let live = true;
    const refit = (force) => {
        if (!live) return;
        const k = `${host.clientWidth}|${compact()}|${shortBoard()}`;
        if (k === key && !force) return;
        key = k;
        const wrap = host.querySelector(':scope > .ded-icons');
        fitBoard(wrap);
        // The key sheet is a phone-layout (.ded-narrow) thing: on a wider board the key is a static section and its bar is hidden,
        // so a sheet left open could never be closed (and would hold the more-below cue off for good).
        if (st && st.keyOpen && wrap && !wrap.classList.contains('ded-narrow')) {
            st.keyOpen = false;
            const bar = host.querySelector('[data-control="key-sheet"]');
            if (bar) bar.setAttribute('aria-expanded', 'false');
            const sec = host.querySelector('.ded-key');
            if (sec) sec.classList.remove('is-open');
            if (host.ownerDocument.defaultView) host.dispatchEvent(new host.ownerDocument.defaultView.Event('scroll'));
        }
    };
    const stops = [];
    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => refit(false));
        ro.observe(host);
        stops.push(() => ro.disconnect());
    }
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
        const mo = new MutationObserver(() => refit(false));
        mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        stops.push(() => mo.disconnect());
    }
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
        document.fonts.ready.then(() => refit(true), () => {});
    }
    host._dedWatchOff = () => { live = false; for (const f of stops) f(); host._dedWatchOff = null; };
}
export function stopWatch(host) { if (host && host._dedWatchOff) host._dedWatchOff(); }

export function renderIconBoard(root, model, handlers, st) {
    teardownPop(root);
    if (st.offTile) { st.offTile(); st.offTile = null; }
    root.textContent = '';
    const ib = model.iconBoard;
    const S = handlers.S;
    const pop = popState(root);
    const rerender = () => handlers.refresh();
    const msgs = [];
    st.deducedFresh = [];
    const wrap = h('div', { class: `ded-icons${st.words ? ' ded-words-on' : ''}`, 'data-view': 'icons' });

    // column widths: tiles per slot (the widest suspect) against the supply icons the header must show
    const tileCount = {};
    for (const r of ib.rows) { const n = {}; for (const t of r.tiles) n[t.slot] = (n[t.slot] || 0) + 1; for (const k of Object.keys(n)) tileCount[k] = Math.max(tileCount[k] || 0, n[k]); }
    const cols = ib.heads.map((hd) => {
        const tiles = tileCount[hd.slot] || 1;
        const sup = Math.min(3, Math.max(1, hd.supply.length));
        return `max(calc(${tiles} * (var(--ded-tile-size) + 4px)), calc(${sup} * (var(--ded-icon-size) + 8px)))`;
    });
    const gridCols = `var(--ded-name-col) ${cols.join(' ')} var(--ded-mark-col)`;

    wrap.appendChild(toolbar(model, ib, st, handlers, rerender, msgs));
    if (st.infoOpen) wrap.appendChild(infoPanel(model));
    const keySec = keySection(ib, st, handlers, rerender);
    wrap.appendChild(keySec);
    if (ib.legend) wrap.appendChild(legendEl(ib.legend));
    if (ib.quests) wrap.appendChild(questsSection(ib.quests, handlers, st, rerender));

    const board = h('div', { class: 'ded-board', style: `--ded-cols: ${gridCols}` });
    const heads = h('div', { class: 'ded-colheads', 'aria-hidden': 'false' }, h('span', { class: 'ded-colhead-gap' }));
    for (const hd of ib.heads) {
        heads.appendChild(h('div', { class: `ded-colhead${hd.allFound ? ' ded-colhead-done' : ''}`, role: 'group', 'aria-label': hd.label, 'data-slot': hd.slot },
            h('div', { class: 'ded-colhead-top' }, okIcon(hd.icon) ? pic(hd.icon, 'ded-slot-ic') : null, h('span', { class: 'ded-slot-short', text: hd.short })),
            h('div', { class: 'ded-supply-row' }, hd.supply.map((x) => supplyEl(x, ib, S, ib.legend ? { st, rerender } : null)))));
    }
    heads.appendChild(h('span', { class: 'ded-colhead-gap' }));
    board.appendChild(heads);
    const cap = ib.legend ? supplyCaption(ib, st, S, rerender) : null;
    if (cap) board.appendChild(cap);

    const fitLines = new Set();
    const list = h('ul', { class: 'ded-cards ded-cards-icons' });
    // only the newest strip is expanded; older ones fold to their stamp
    const fresh = ib.rows.filter((r) => r.result && !st.order.includes(r.suspect));
    for (const r of fresh) st.order.push(r.suspect);
    if (fresh.length) st.expanded = new Set([fresh[fresh.length - 1].suspect]);
    for (const r of ib.rows) {
        const s = r.suspect;
        const sx = model.suspects.find((x) => x.id === s);
        if (!sx) continue;
        const fitIdx = new Set(r.fits ? r.fits.tileIdx : []);
        if (r.fits) fitLines.add(r.fits.profile);
        const card = h('li', { class: `ded-card ded-icon-row${r.full ? ' ded-card-full' : ''}${r.newlyFull ? ' is-pulse' : ''}${r.fits ? ' has-fit' : ''}`, 'data-suspect': s, 'data-full': String(r.full) });
        card.appendChild(h('div', { class: 'ded-card-head' }, headshot(s, handlers.social),
            h('div', { class: 'ded-card-who' }, h('div', { class: 'ded-name-row' }, h('h3', { class: 'ded-name', text: sx.name }), moodPipEl(sx.mood)), sx.role ? h('p', { class: 'ded-role', text: sx.role, title: sx.role }) : null)));
        if (r.full) {
            card.append(h('img', { class: 'ded-rowfull', src: `${DIR}row-full.png`, alt: '', 'aria-hidden': 'true' }), sr('ded-rowfull-text', r.fullText));
        }
        // the tiles, grouped by slot (the model lists them in slot order)
        const groups = [];
        r.tiles.forEach((t, i) => {
            let g = groups.find((x) => x.slot === t.slot);
            if (!g) groups.push(g = { slot: t.slot, items: [] });
            g.items.push([t, i]);
        });
        const rove = Number.isInteger(st.rove[s]) && st.rove[s] < r.tiles.length ? st.rove[s] : 0;
        for (const hd of ib.heads) {
            const g = groups.find((x) => x.slot === hd.slot);
            const box = h('div', { class: 'ded-tilegroup', role: 'group', 'aria-label': hd.label, 'data-slot': hd.slot }, okIcon(hd.icon) ? pic(hd.icon, 'ded-slot-mini') : null);
            for (const [t, i] of g ? g.items : []) {
                const el = tileEl(t, i, s, model, st, rerender, fitIdx);
                if (i === rove) el.setAttribute('tabindex', '0');
                // the caption hangs below the tile; the wrapper reserves its height (CSS, from data-cap) so nothing is drawn over it
                const cap = el.querySelector('.ded-cap');
                box.appendChild(h('span', { class: 'ded-tilebox', 'data-cap': cap ? cap.textContent : '' }, el));
            }
            // hearsay on this suspect for this slot: pencilled until a confirmed cell backs it (inked) or contradicts it (struck)
            // a clean claim names no clean value, so it shows the slot's own icon, not the first clean clue's
            for (const x of r.hearsay || []) {
                if (x.slot !== hd.slot) continue;
                // with `said`: only those words, never the evidence's icon or a star (the player makes the link)
                const ic = x.says === 'clean' ? hd.icon : x.icon;
                const title = x.said ? `${x.heard}: "${x.said}" (${x.stateWord})` : `${x.heard}: ${x.stateWord}`;
                box.appendChild(h('div', { class: `ded-hs ded-hs-${x.state}${x.said ? ' ded-hs-quote' : ''}`, 'data-fact': x.fact, 'data-state': x.state, role: 'img', 'aria-label': x.aria, title },
                    x.said ? h('span', { class: 'ded-hs-said', text: x.said })
                        : okIcon(ic) ? pic(ic, 'ded-hs-icon') : h('span', { class: 'ded-hs-short', text: x.says === 'clean' ? (hd.short || x.label) : (x.short || x.label) }),
                    h('span', { class: 'ded-hs-cap', text: x.heard }),
                    h('span', { class: 'ded-hs-word', text: x.stateWord })));
            }
            card.appendChild(box);
        }
        const mc = markCell(model, s, sx, r, handlers, pop, st);
        if (r.result) {
            const word = handlers.S[OUTCOME_KEY[r.result.outcome]] || '';
            const open = st.expanded.has(s);
            const stamp = h('button', { type: 'button', class: `ded-outcome ded-stamp ${GOOD.has(r.result.outcome) ? 'ded-good' : 'ded-bad'}`, 'data-control': 'result-toggle', 'data-suspect': s,
                'aria-expanded': String(open), 'aria-controls': `ded-strip-${s}` },
            icon(r.result.stamp.badge === 'tick' ? 'mark-tick' : 'mark-cross'), h('span', { class: 'ded-outcome-word', text: word }), h('span', { class: 'ded-stamp-noun', text: r.result.stamp.noun }));
            stamp.addEventListener('click', () => { if (st.expanded.has(s)) st.expanded.delete(s); else st.expanded.add(s); rerender(); });
            mc.appendChild(stamp);
            if (r.result.deduced) {
                // the Deduced stamp (plan 11.8): read from the case view by the model; flashes and reads out once per suspect
                const first = typeof handlers.deducedSeen === 'function' ? !handlers.deducedSeen(s) : false;
                const dline = ib.keyLines.find((x) => x.profile === r.result.deduced.profile);
                mc.appendChild(deducedStamp(S, r.result.deduced.profile, dline ? dline.label : '', first));
                if (first) {
                    st.deducedFresh.push(s);
                    msgs.push(`${sx.name}. ${fillString(S.deducedLive, { stamp: S.deducedStamp || 'Deduced' })}`);
                }
            }
            if (r.result.live && !st.announced.has(s)) { st.announced.add(s); msgs.push(liveForResult(sx.name, r.result, S, word)); }
        } else if (r.fits) {
            const line = ib.keyLines.find((x) => x.profile === r.fits.profile);
            mc.appendChild(h('span', { class: `ded-fits${st.rendered && st.fitsSig[s] !== r.fits.sig ? ' just-fit' : ''}`, 'data-control': 'fits-stamp', 'data-profile': r.fits.profile },
                icon('mark-tick'), h('span', { text: ib.labels.fitsStamp }), line ? sr('ded-fits-for', line.label) : null));
            if (st.fitsSig[s] !== r.fits.sig) { if (st.rendered) msgs.push(r.fits.live); st.fitsSig[s] = r.fits.sig; }
        }
        card.appendChild(mc);
        // the locked line in the marks cell already says it (a quests case draws no locked line)
        if (sx.verdictLine && !r.result && !(sx.locked && !ib.quests)) card.appendChild(h('p', { class: 'ded-verdict', text: sx.verdictLine }));
        if (mc.dataset.pop) { card.classList.add('ded-card-pop'); if (mc.popoverEl) card.appendChild(mc.popoverEl); }
        if (r.result) {
            const strip = stripEl(r, r.result, ib, S, sx.name);
            strip.id = `ded-strip-${s}`;
            if (!st.expanded.has(s)) strip.hidden = true;
            card.appendChild(strip);
        }
        if (st.tilePop && st.tilePop.suspect === s && r.tiles[st.tilePop.idx]) {
            const t = r.tiles[st.tilePop.idx];
            const x = h('button', { type: 'button', class: 'ded-btn ded-tilepop-close', 'data-control': 'tilepop-close', 'data-suspect': s, text: 'X', 'aria-label': handlers.S.goBack });
            x.addEventListener('click', () => { st.tilePop = null; rerender(); });
            card.appendChild(h('div', { class: 'ded-tilepop', role: 'status', 'data-suspect': s, 'data-tile': st.tilePop.idx }, h('span', { class: 'ded-tilepop-text', text: t.aria }), x));
        }
        list.appendChild(card);
    }
    board.appendChild(list);
    const witnessEl = witnessesEl(model);
    if (witnessEl) board.appendChild(witnessEl);
    const leadsSec = leadsEl(model);
    if (leadsSec) board.appendChild(leadsSec);
    wrap.appendChild(board);
    for (const l of fitLines) { const el = keySec.querySelector(`.ded-key-body .ded-keyline[data-profile="${l}"]`); if (el) el.classList.add('is-fit'); }

    const foot = h('footer', { class: 'ded-foot' });
    const note = model.notesMarkedLine || model.notesLine;
    if (note) foot.appendChild(h('p', { class: 'ded-notes ded-footer-line', 'data-marked': String(!!model.notesMarkedLine) }, icon('pencil'), h('span', { text: note })));
    if (model.reachLine) foot.appendChild(h('p', { class: 'ded-footer-line ded-reach-line', 'data-control': 'reach-line', text: model.reachLine }));
    if (model.footerLine) foot.appendChild(h('p', { class: 'ded-footer-line', text: model.footerLine }));
    // a go-below case shows the mission's line until the way down opens, and no button that could only fail
    if (model.callWaitingLine) foot.appendChild(h('p', { class: 'ded-footer-line ded-call-waiting', 'data-control': 'call-waiting', text: model.callWaitingLine }));
    if (model.callButton ?? model.canSubmit) {
        const b = h('button', { type: 'button', class: 'ded-btn ded-make-call', 'data-control': 'make-call', text: model.labels.makeCall });
        b.addEventListener('click', () => handlers.makeCall());
        foot.appendChild(b);
    }
    if (model.closed && !handlers.retryDue) {
        const b = h('button', { type: 'button', class: 'ded-btn ded-view-debrief', 'data-control': 'view-debrief', text: model.labels.viewDebrief });
        b.addEventListener('click', () => handlers.viewDebrief());
        foot.appendChild(b);
    }
    if (foot.childNodes.length) wrap.appendChild(foot);
    wrap.dataset.artPx = String(ICON_ART_PX); // the art size the JS was built for (a test compares it to --ded-art-px)
    root.appendChild(wrap);
    fitBoard(wrap);
    watchBoard(root, st);

    // a tap anywhere else closes the tile popover (the tile's own click toggles it)
    if (st.tilePop) {
        const onDown = (e) => { if (!e.target.closest || !e.target.closest('.ded-tile, .ded-tilepop')) { st.tilePop = null; st.offTile = null; document.removeEventListener('pointerdown', onDown, true); rerender(); } };
        document.addEventListener('pointerdown', onDown, true);
        st.offTile = () => document.removeEventListener('pointerdown', onDown, true);
    }
    st.rendered = true;
    return msgs;
}

/** getTestState().board.deduction additions (leak-safe: slot and state of every tile, never a hidden clue). */
export function iconTestState(model, st) {
    const ib = model.iconBoard;
    if (!ib) return { boardView: 'text' };
    const rowOf = (r) => ({
        suspect: r.suspect, full: r.full, newlyFull: r.newlyFull,
        tiles: r.tiles.map((t) => ({ slot: t.slot, state: t.state, badges: [...t.badges] })),
        fits: r.fits ? { profile: r.fits.profile, tileIdx: [...r.fits.tileIdx] } : null,
        result: r.result ? {
            outcome: r.result.outcome, case: r.result.case, text: r.result.text, line: r.result.line ? r.result.line.profile : null, heldNow: r.result.heldNow, stamp: { ...r.result.stamp }, deduced: r.result.deduced ? r.result.deduced.profile : null,
            leaves: r.result.leaves.map((l) => ({ kind: l.term.kind, value: l.value, byCount: l.byCount, deduced: l.deduced === true })), tide: r.result.tide.map((e) => ({ amount: e.amount, reason: e.reason }))
        } : null
    });
    const rows = ib.rows.map(rowOf);
    return {
        boardView: 'icons',
        tiles: Object.fromEntries(rows.map((r) => [r.suspect, r.tiles.map((t) => ({ slot: t.slot, state: t.state }))])),
        fits: Object.fromEntries(rows.filter((r) => r.fits).map((r) => [r.suspect, r.fits])),
        result: Object.fromEntries(rows.filter((r) => r.result).map((r) => [r.suspect, r.result])),
        iconBoard: {
            keyLines: ib.keyLines.map((l) => ({ profile: l.profile, aria: l.aria })), guiltyCount: ib.guiltyCount, ready: ib.ready, full: [...ib.full],
            heads: ib.heads.map((x) => ({ slot: x.slot, allFound: x.allFound, supply: x.supply.map((y) => ({ clue: y.clue, count: y.count, found: y.found, allFound: y.allFound })) })),
            tip: { enabled: ib.tip.enabled, seen: ib.tip.seen, fire: ib.tip.fire }
        },
        iconView: st ? { words: st.words, keyOpen: st.keyOpen, infoOpen: st.infoOpen, tipOpen: st.tipOpen, tilePop: st.tilePop ? { ...st.tilePop } : null } : null
    };
}

/**
 * Bring a tile's popup into view when it opens: under a tile low on the board it would open below the fold, X and all.
 * Once per opening, so a player who then scrolls away is left alone. `st` is the icon board's state.
 */
export function settleTilePop(body, st) {
    const open = st.tilePop ? `${st.tilePop.suspect}:${st.tilePop.idx}` : null;
    if (open === st.tilePopShown) return;
    st.tilePopShown = open;
    const box = open && body.querySelector('.ded-tilepop[data-tile]');
    if (box) scrollBoxIntoView(body, box);
}

// the casebook book (deduction-book-view.js) draws its pages from the same pieces
export { jobIcon, pic, glyph, okIcon, keyLineEl, markCell, questsSection, stripEl, sr, badgeImg, OUTCOME_KEY, GOOD, DIR, BASE };
