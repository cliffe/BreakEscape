// The deduction board's views (deduction plan §6.1, §6.4 to §6.8; packet P10-H2): the board (cards,
// marks, the final call), the retry panel and the debrief, inside the intel board's own overlay.
//
// Loaded only by the intel board's deduction branch, through import() (§4.10 invariants 2 and 3), together
// with deduction-model.js and the deduction stylesheet. The recon, defender and engagement modes load none
// of them.
//
// Rules this file keeps:
//  - It writes nothing. Marks, "seen" flags, the final call, the retry and Finish all go through the
//    runtime (`params.runtime` in tests, else window.deductionRuntime). After submitFinal(), retryCall()
//    and declineRetry() the board does not re-render itself: the runtime calls showView() (§5.5).
//  - Every string comes from the model (P10-H1), from deductionStrings() or from authored data. All of it
//    is set with textContent, after displayDashes() (authored labels, places, notes, closingLine and
//    briefText reach the view inside the model's lines, so every line goes through it; engine text has no
//    "--" and passes unchanged).
//  - A hidden or destroyed cell puts no clue or fact id in the DOM (no data-clue, no data-fact).
//  - Marks are the board's pixel icons (star, mark-tick, mark-cross) beside words; no glyphs.
//  - One live region for the overlay's life, outside the re-rendered body, cleared then set per message.
//  - Every control carries data-suspect (when it belongs to a suspect) and data-control; focus returns to
//    the same control after every rebuild.
//  - Closing: the shared pixel × (buildCloseControl) and Esc. Board: markSeen() then a normal close.
//    Retry panel: they act as "See the debrief". Debrief: they act as Finish.

import { applyHeadshotBox, headshotSourceFor, npcRecordFor, SILHOUETTE_URL } from '../../utils/npc-headshot.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { deductionStrings, fillString, heldItemIds, belowNowView } from '../../systems/deduction-strings.js';
import { readout as doomReadout } from '../../systems/doom-model.js';
import { ICON_ART_PX } from './icon-art.js';
import { renderBookBoard, threatEl } from './deduction-book-view.js';
import { renderIconBoard, settleTilePop, closeIconLayers, newIconState, iconTestState, tideChipEl, stopWatch, moodPipEl, witnessesEl, leadsEl } from './deduction-icon-view.js';

const ICON = '/break_escape/assets/icons/';
export const DEDUCTION_VIEWS = ['board', 'retry', 'debrief'];
export const DEDUCTION_ROOT_CLASS = 'ded-root';

/** The case's board skin (social.deduction.skin): "safetynet" re-colours the text board in the spy theme's kit;
    absent, "paper" or anything else is today's paper look (returns null, so the root gets no attribute). */
export const DEDUCTION_SKINS = ['safetynet'];
export function deductionSkin(social) {
    const skin = social?.deduction?.skin;
    return DEDUCTION_SKINS.includes(skin) ? skin : null;
}
/** The case's casebook look (social.deduction.casebook): "book" draws the icon board as an open book (deduction-book-view.js).
    Appearance only. Anything else, or absent, is today's board (returns null, so the root gets no attribute). */
export function deductionCasebook(social) {
    return social?.deduction?.casebook === 'book' ? 'book' : null;
}
/** The icon art size in px: the one source is icon-art.js (the board shows it at 1x, and at 2x when the board's measured width fits). */
export const ICON_PX = ICON_ART_PX;

export const txt = (s) => displayDashes(s == null ? '' : String(s));

export function h(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = txt(v);
        else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) {
        if (kid === undefined || kid === null || kid === false) continue;
        node.appendChild(typeof kid === 'string' ? document.createTextNode(txt(kid)) : kid);
    }
    return node;
}

export function icon(name, size = 16) {
    return h('img', { class: 'ib-icon ded-icon', src: `${ICON}${name}.png`, alt: '', 'aria-hidden': 'true', width: size, height: size });
}

const OUTCOME_KEY = { right_guilty: 'outcomeRightGuilty', wrong_guilty: 'outcomeWrongGuilty', missed_guilty: 'outcomeMissedGuilty', right_clear: 'outcomeRightClear' };
const GOOD = new Set(['right_guilty', 'right_clear']);

export function outcomeRow(word, good) {
    return h('p', { class: `ded-outcome ${good ? 'ded-good' : 'ded-bad'}` }, icon(good ? 'mark-tick' : 'mark-cross'), h('span', { class: 'ded-outcome-word', text: word }));
}

// The Deduced stamp's art (plan 11.8): one ICON_PX square PNG, drawn at 1x (2x on a wide debrief, set in the stylesheet).
export const DEDUCED_ART = '/break_escape/assets/icons/deduced.png';

/** The Deduced stamp: one element for the board row and the debrief card. `first` flashes it once (the first show). */
export function deducedStamp(S, profile, label, first) {
    const stamp = S.deducedStamp || 'Deduced';
    return h('span', { class: `ded-deduced${first ? ' just-deduced' : ''}`, 'data-control': 'deduced-stamp', 'data-profile': profile },
        h('img', { class: 'ded-deduced-img', src: DEDUCED_ART, alt: '', 'aria-hidden': 'true', width: ICON_PX, height: ICON_PX }),
        h('span', { class: 'ded-deduced-word', text: stamp }),
        h('span', { class: 'ded-sr ded-deduced-for', text: fillString(S.deducedFor, { stamp, 'profile label': label || '' }) }));
}

/** A radio group with a roving tabindex: Tab enters on the checked one, the arrow keys move and select. */
export function radioGroup({ label, suspect, options, checked, onPick, onReclick, cls }) {
    const group = h('div', { class: `ded-radios ${cls || ''}`.trim(), role: 'radiogroup', 'aria-label': label });
    let viaArrow = false;
    const btns = options.map((o) => {
        const on = o.value === checked;
        const b = h('button', { type: 'button', class: `ded-radio${on ? ' is-on' : ''}`, role: 'radio', 'aria-checked': String(on),
            tabindex: on || (checked == null && o === options[0]) ? '0' : '-1', 'data-suspect': suspect, 'data-control': o.control, text: o.iconUrl ? null : o.label, 'aria-label': o.iconUrl ? o.label : null, title: o.iconUrl ? o.label : null },
            o.iconUrl ? [h('img', { class: 'ded-radio-icon', src: o.iconUrl, alt: '', 'aria-hidden': 'true', width: ICON_PX, height: ICON_PX }), h('span', { class: 'ded-radio-word', text: o.label })] : null);
        b.addEventListener('click', () => { if (!on) onPick(o.value, { viaArrow }); else if (onReclick) onReclick(o.value); });
        return b;
    });
    btns.forEach((b, i) => b.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = btns[(i + step + btns.length) % btns.length];
        next.focus();
        viaArrow = true;
        try { next.click(); } finally { viaArrow = false; }
    }));
    btns.forEach((b) => group.appendChild(b));
    return group;
}

// ---------------------------------------------------------------- the board

function profileCard(model) {
    const L = model.labels;
    const sec = h('section', { class: 'ded-profiles', 'aria-label': L.profilesHeading },
        h('h3', { class: 'ded-h', text: L.profilesHeading }),
        h('p', { class: 'ded-line', text: L.profilesIntro }));
    if (model.knockoutLine) sec.appendChild(h('p', { class: 'se-notice ded-ko', text: model.knockoutLine }));
    for (const p of model.profiles) {
        const box = h('div', { class: 'ded-profile', 'data-profile': p.id }, h('h4', { class: 'ded-h', text: p.label }));
        if (p.parts) box.appendChild(partsList(p.parts, true));
        else if (p.text) box.appendChild(h('p', { class: 'ded-line', text: p.text }));
        sec.appendChild(box);
    }
    // the counts, in a <details>: closed below 700 px, open above (§6.4)
    const wide = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth >= 700 : true;
    const counts = h('details', { class: 'ded-counts', open: wide },
        h('summary', { class: 'ded-counts-summary', 'data-control': 'counts', text: L.countsSummary }),
        h('h4', { class: 'ded-h', text: L.countsHeading }));
    const bySlot = [];
    for (const row of model.counts) {
        let grp = bySlot.find((g) => g.slot === row.slot);
        if (!grp) bySlot.push(grp = { slot: row.slot, label: row.slotLabel, rows: [] });
        grp.rows.push(row);
    }
    for (const grp of bySlot) {
        const div = h('div', { class: 'ded-count-slot' }, h('h5', { class: 'ded-h', text: grp.label }));
        if (model.countsView === 'grid') {
            div.appendChild(h('ul', { class: 'ded-count-list ded-count-grid' }, grp.rows.map((r) => h('li', { class: 'ded-count ded-count-row' },
                h('span', { class: 'ded-count-label', text: r.label }),
                h('span', { class: 'ded-pips', role: 'img', 'aria-label': `${r.found} of ${r.count}` }, r.pips.map((on) => h('span', { class: on ? 'ded-pip ded-pip-on' : 'ded-pip', 'aria-hidden': 'true', text: on ? '\u25cf' : '\u25cb' }))),
                h('span', { class: 'ded-count-names', text: r.foundOn.join(', ') })))));
            counts.appendChild(div);
            continue;
        }
        div.appendChild(h('ul', { class: 'ded-count-list' }, grp.rows.map((r) => h('li', { class: 'ded-count', text: r.line }))));
        const left = model.remainingBySlot.find((x) => x.slot === grp.slot);
        if (left) div.appendChild(h('p', { class: 'ded-remaining', text: left.line }));
        counts.appendChild(div);
    }
    sec.appendChild(counts);
    sec.appendChild(h('p', { class: 'se-notice ded-stakes', text: model.stakes.line }));
    if (model.stakes.briefText) sec.appendChild(h('p', { class: 'ded-line ded-brief', text: model.stakes.briefText }));
    return sec;
}

/** A profile's parts: the lead line, then one item per line joined by a bold "or" / "and". */
function partsList(parts, withLead) {
    const box = h('div', { class: `ded-parts ded-parts-${parts.join}` });
    if (withLead && parts.lead) box.appendChild(h('p', { class: 'ded-line', text: parts.lead }));
    const ul = h('ul', { class: 'ded-parts-list' });
    parts.items.forEach((item, i) => {
        if (i > 0) ul.appendChild(h('li', { class: 'ded-joiner', 'aria-hidden': 'true' }, h('b', { text: parts.joiner })));
        ul.appendChild(h('li', { class: 'ded-part', text: item }));
    });
    box.appendChild(ul);
    return box;
}

// ---------------------------------------------------------------- the verdict popover

/** The popover state lives on the board's body, which outlives every re-render: { suspect, focus, off, lastH, lastSuspect }. */
export function popState(root) {
    if (!root._dedPop) root._dedPop = { suspect: null, focus: false, off: null, lastH: null, lastSuspect: null };
    return root._dedPop;
}

export function teardownPop(root) {
    const pop = root._dedPop;
    if (pop && pop.off) { pop.off(); pop.off = null; }
}

/** Does this mark have anything to open? Guilty with several profiles, or clear with a clue held. */
export function popoverFor(model, s, mark) {
    if (mark === 'guilty') return model.profiles.length > 1;
    if (mark === 'clear') return s.slots.some((y) => y.cells.some((c) => c.state === 'shown'));
    return false;
}

/**
 * After a render: place the open popover (flip it above its row when there is no room below, and cap its
 * height to the room there is), move focus into it when it was opened by a pick or click, and listen for
 * Esc and a click outside. On the text board the popover is absolutely positioned, so nothing below it moves. On
 * the icon board it is a row in the card's flow (rows below move down) and nothing is flipped or capped; the board's
 * scroll area is moved by hand so the picker (Done included) shows when it opens or changes size.
 */
export function settlePopover(root) {
    const pop = popState(root);
    teardownPop(root);
    const box = pop.suspect ? root.querySelector(`.ded-popover[data-suspect="${pop.suspect}"]`) : null;
    // No picker now (a re-render dropped it): forget the last one too, so reopening it scrolls again.
    if (!box) { pop.suspect = null; pop.lastSuspect = null; pop.lastH = null; return; }
    const row = box.parentNode;
    // On the icon board the picker is a row in the card's flow: nothing to flip or cap, the scroll area carries it.
    const inFlow = row.classList.contains('ded-card');
    if (!inFlow) {
        const vh = (typeof window !== 'undefined' && window.innerHeight) || 0;
        const area = root.getBoundingClientRect();
        const top = Math.max(area.top, 0);
        const bottom = vh ? Math.min(area.bottom || vh, vh) : (area.bottom || 0);
        box.classList.remove('ded-popover-up');
        box.style.maxHeight = '';
        const rr = row.getBoundingClientRect();
        const need = box.scrollHeight + 4;
        const below = bottom - rr.bottom;
        const above = rr.top - top;
        // The clear reasons are ticked from the card's own clues, which sit above the row: they open upward
        // only when there is no usable room below and the whole box fits above (otherwise capped, below).
        const clearBox = box.dataset.kind === 'clear';
        const flip = clearBox ? (below < 88 && above >= need) : above > below;
        if (bottom > top && need > below && flip) {
            box.classList.add('ded-popover-up');
            if (need > above) box.style.maxHeight = `${Math.max(88, Math.floor(above - 4))}px`;
        } else if (bottom > top && need > below) {
            box.style.maxHeight = `${Math.max(88, Math.floor(below - 4))}px`;
        }
    }
    // What counts as "inside": the popover, plus its row (text board) or, in the flow, only the card's mark cell. A tap on
    // a clue tile in the same card is outside, so it closes the picker.
    const inside = (t) => {
        if (!t || !t.nodeType) return false;
        if (box.contains(t)) return true;
        if (!inFlow) return row.contains(t);
        const mc = row.querySelector(':scope > [data-pop]');
        return !!(mc && mc.contains(t));
    };
    const mark = row.querySelector('.ded-marks .ded-radio.is-on');
    const close = (refocus) => {
        teardownPop(root);
        pop.suspect = null; pop.lastSuspect = null; pop.lastH = null;
        const card = row.closest('.ded-card');
        box.remove();
        if (card) card.classList.remove('ded-card-pop');
        if (refocus && mark && mark.isConnected) mark.focus();
        pingBody(root);
    };
    const onKey = (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        close(true);
    };
    const onDown = (e) => { if (!inside(e.target)) close(false); };
    // On window, not document: the overlay's own Esc rule (blur a focused input, stop the event) listens on
    // document in the capture phase, and window capture runs before it, so one Esc closes the popover.
    const win = typeof window !== 'undefined' ? window : document;
    win.addEventListener('keydown', onKey, true);
    // Tab (or a click) out of the row closes it; a focus loss with no target (a re-render) does not.
    const onOut = (e) => { if (e.relatedTarget && !inside(e.relatedTarget)) close(false); };
    row.addEventListener('focusout', onOut);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('click', onDown, true);
    pop.off = () => {
        win.removeEventListener('keydown', onKey, true);
        row.removeEventListener('focusout', onOut);
        document.removeEventListener('pointerdown', onDown, true);
        document.removeEventListener('click', onDown, true);
    };
    // A visible way out for touch and keyboard players: Esc and a click outside still close it too.
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'ded-btn ded-popover-done';
    done.setAttribute('data-control', 'popover-done');
    done.textContent = deductionStrings().popoverDone || 'Done';
    done.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); close(true); });
    const bar = document.createElement('div');
    bar.className = 'ded-popover-actions';
    bar.appendChild(done);
    box.appendChild(bar);
    const focusNow = pop.focus;
    if (pop.focus) {
        pop.focus = false;
        const first = box.querySelector('.ded-radio.is-on, .ded-radio, input');
        if (first) first.focus({ preventScroll: true });
    }
    // Bring the popover (Done included) into view when it opens or changes size (the chosen profile's line), not on
    // every re-render, so a player who scrolled away on purpose is left alone.
    const h0 = box.offsetHeight;
    const changed = pop.lastSuspect !== pop.suspect || pop.lastH !== h0 || focusNow;
    pop.lastSuspect = pop.suspect;
    pop.lastH = h0;
    if (changed) scrollBoxIntoView(root, box);
}

/**
 * Scroll only the board's own scroll area (never the minigame shell or the page, which element.scrollIntoView would also
 * move). Done, at the bottom of the box, has priority: a box taller than the area ends with its bottom edge in view.
 */
export function scrollBoxIntoView(body, box) {
    const br = body.getBoundingClientRect();
    const xr = box.getBoundingClientRect();
    if (xr.bottom > br.bottom) body.scrollTop += xr.bottom - br.bottom;
    else if (xr.top < br.top && xr.height <= br.height) body.scrollTop -= br.top - xr.top;
}

/**
 * How far one click of the more-below cue scrolls. Where the sticky key bar shows (phone or narrow board), the page
 * is shortened by the bar, and the card that runs past the fold starts just below the bar. A bar that scrolls away
 * (a phone held sideways) takes nothing off the page.
 */
export function pageDownStep(body) {
    const page = Math.max(80, body.clientHeight - 60);
    const bar = body.querySelector?.('[data-control="key-sheet"]'); // the icon view's key bar
    // The button's own section is what sticks (found by tag, so the text view's class list stays true); a style that can't be read counts as sticky
    const key = bar && (bar.closest?.('section') || bar);
    const position = key && body.ownerDocument?.defaultView?.getComputedStyle?.(key)?.position;
    const barHeight = bar && (!position || position === 'sticky') ? bar.offsetHeight : 0;
    if (!barHeight) return page;
    const step = Math.max(80, page - barHeight);
    const view = body.getBoundingClientRect();
    const limit = barHeight + 16; // the body's 8 px top padding, then an 8 px gap under the bar
    for (const card of body.querySelectorAll('.ded-card')) {
        const r = card.getBoundingClientRect();
        const top = r.top - view.top;
        if (r.bottom - view.top > body.clientHeight && top > limit + 1 && top <= limit + step) return top - limit;
    }
    return step;
}

/** Tell the view the picker closed (it was hiding the more-below cue); a scroll event on the body refreshes the cue. */
function pingBody(root) {
    const view = root.ownerDocument && root.ownerDocument.defaultView;
    if (view && view.Event) root.dispatchEvent(new view.Event('scroll'));
}

/** Close an open popover (the board's Esc reaches here first). True when one was open. */
export function closePopover(root) {
    const pop = root && root._dedPop;
    if (!pop || !pop.suspect) return false;
    const box = root.querySelector(`.ded-popover[data-suspect="${pop.suspect}"]`);
    teardownPop(root);
    pop.suspect = null; pop.lastSuspect = null; pop.lastH = null;
    if (box) {
        const card = box.closest('.ded-card');
        const mark = box.parentNode.querySelector('.ded-marks .ded-radio.is-on');
        box.remove();
        if (card) card.classList.remove('ded-card-pop');
        if (mark) mark.focus();
        pingBody(root);
    }
    return true;
}

export function headshot(suspectId, social, { scaled = false } = {}) {
    const person = (Array.isArray(social?.people) ? social.people : []).find((p) => p && p.id === suspectId) || {};
    const box = h('span', { class: 'ded-headshot', 'aria-hidden': 'true' });
    // no room loaded (a reload): the bootstrap's `face`, sent for people already met
    const record = npcRecordFor({ npcId: person.npcId || person.npc || suspectId }) || person.face || null;
    const silhouette = () => { box.hidden = false; box.style.backgroundImage = `url("${SILHOUETTE_URL}")`; box.dataset.frame = 'silhouette'; };
    if (!record) { silhouette(); return box; }
    applyHeadshotBox(box, headshotSourceFor({}, record), { scaled, onResult: (r) => { if (!r) silhouette(); } });
    return box;
}

function suspectCard(s, model, social, handlers, pop) {
    const L = model.labels;
    const card = h('li', { class: 'ded-card', 'data-suspect': s.id },
        h('div', { class: 'ded-card-head' }, headshot(s.id, social),
            h('div', { class: 'ded-card-who' },
                h('div', { class: 'ded-name-row' }, h('h3', { class: 'ded-name', text: s.name }), moodPipEl(s.mood)),
                s.role ? h('p', { class: 'ded-role', text: s.role }) : null,
                h('p', { class: 'ded-card-progress', text: s.progressLine }))));
    // R3-1.4: the nudge sits under the name, above the clues
    for (const line of s.nudgeLines || []) card.appendChild(h('p', { class: 'ded-nudge', text: line }));
    for (const y of s.slots) {
        const ul = h('ul', { class: 'ded-cells', 'aria-label': y.label });
        for (const c of y.cells) {
            const shown = c.state === 'shown';
            const li = h('li', { class: `ded-cell ded-cell-${c.state}`, 'data-state': c.state, 'data-fact': shown ? c.fact : null,
                'aria-label': txt(c.aria) + (shown && c.marked ? `, ${L.markedWord}` : '') },
            h('span', { class: 'ded-cell-text', text: c.text }));
            if (shown && c.marked) li.append(icon('star'), h('span', { class: 'ded-marked', text: L.markedWord }));
            if (shown && c.isNew) li.appendChild(h('span', { class: 'ded-new', text: L.cellNew }));
            ul.appendChild(li);
        }
        card.appendChild(h('div', { class: 'ded-slot' }, h('h4', { class: 'ded-slot-label', text: y.label }), ul));
    }

    if (s.locked) {
        card.appendChild(h('p', { class: 'ded-locked', text: s.lockedText }));
    } else if (!model.closed) {
        // Where the board cannot make the call, the marks are notes: a pencil and "Your note:" before the
        // buttons, and the notes look (blind playtests read the bare buttons as the calls).
        if (model.notesMode) card.appendChild(h('p', { class: 'ded-notes-label' }, icon('pencil'), h('span', { text: L.notesLabel })));
        // The verdict row: the three marks, and (after a pick or a click on the chosen mark) a popover
        // anchored under it that holds the profile picker, its parts or the clear reasons. The popover is
        // absolutely positioned over the card, so no space is reserved and nothing below it moves.
        const row = h('div', { class: 'ded-verdict-row' });
        const open = pop.suspect === s.id && popoverFor(model, s, s.mark);
        row.appendChild(radioGroup({
            label: model.notesMode ? `${s.name}: ${L.notesLabel}` : s.name, suspect: s.id, cls: model.notesMode ? 'ded-marks ded-marks-notes' : 'ded-marks', checked: s.mark,
            options: [
                { value: 'undecided', label: L.markUndecided, control: 'mark-undecided' },
                { value: 'guilty', label: L.markGuilty, control: 'mark-guilty' },
                { value: 'clear', label: L.markClear, control: 'mark-clear' }
            ],
            onPick: (v, o) => {
                pop.suspect = popoverFor(model, s, v) ? s.id : null;
                pop.focus = !(o && o.viaArrow);
                handlers.mark(s.id, v);
            },
            onReclick: (v) => {
                if (!popoverFor(model, s, v)) return;
                pop.suspect = pop.suspect === s.id ? null : s.id;
                pop.focus = pop.suspect === s.id;
                handlers.refresh();
            }
        }));
        const extra = open ? h('div', { class: 'ded-extra ded-popover', 'data-suspect': s.id, 'data-kind': s.mark, role: 'group' }) : null;
        if (extra && s.mark === 'guilty') {
            extra.setAttribute('aria-label', L.profilePicker);
            extra.appendChild(h('p', { class: 'ded-line ded-picker-label', text: L.profilePicker }));
            extra.appendChild(radioGroup({
                label: L.profilePicker, suspect: s.id, cls: model.notesMode ? 'ded-profile-pick ded-marks-notes' : 'ded-profile-pick', checked: s.profile,
                options: model.profiles.map((p) => ({ value: p.id, label: p.label, control: `profile-${p.id}` })),
                onPick: (v) => handlers.mark(s.id, 'guilty', { profile: v })
            }));
            const chosen = model.profiles.find((p) => p.id === s.profile);
            if (chosen && chosen.parts) extra.appendChild(partsList(chosen.parts, false));
        }
        if (extra && s.mark === 'clear') {
            const held = s.slots.flatMap((y) => y.cells).filter((c) => c.state === 'shown');
            extra.setAttribute('aria-label', L.clearReasons);
            const fs = h('fieldset', { class: 'ded-reasons' }, h('legend', { text: L.clearReasons }));
            for (const c of held) {
                const box = h('input', { type: 'checkbox', 'data-suspect': s.id, 'data-control': `reason-${c.fact}`, checked: s.because.includes(c.fact) });
                box.addEventListener('change', () => {
                    const because = held.filter((x) => (x.fact === c.fact ? box.checked : s.because.includes(x.fact))).map((x) => x.fact);
                    handlers.mark(s.id, 'clear', { because });
                });
                fs.appendChild(h('label', { class: 'ded-reason' }, box, h('span', { text: c.label })));
            }
            if (held.length) extra.appendChild(fs);
        }
        if (extra) { row.appendChild(extra); card.classList.add('ded-card-pop'); }
        card.appendChild(row);
    }
    if (s.verdictLine && !s.locked) card.appendChild(h('p', { class: 'ded-verdict', text: s.verdictLine }));
    if (s.outcome && OUTCOME_KEY[s.outcome]) card.appendChild(outcomeRow(handlers.S[OUTCOME_KEY[s.outcome]], GOOD.has(s.outcome)));
    return card;
}

/**
 * Draw the board into `root` (the overlay's body). handlers: { S, social, mark(s, mark, opts),
 * makeCall(), viewDebrief(), retryDue }. Returns { destroy, getState }.
 */
export function renderDeductionBoard(root, model, handlers) {
    stopWatch(root); // the text view replaces an icon board: its re-fit observers go
    teardownPop(root);
    root.textContent = '';
    const L = model.labels;
    const pop = popState(root);
    if (model.introLine) root.appendChild(h('p', { class: 'se-notice ded-intro', text: model.introLine }));
    root.appendChild(profileCard(model));
    if (model.clearsByDefaultLine && !model.closed) root.appendChild(h('p', { class: 'se-notice ded-clears', text: model.clearsByDefaultLine }));
    // Notes mode: one banner above the cards. After a mark, with no call made yet, it says so in the same
    // place (one line swapped for one of the same length, so no row moves).
    if (model.notesLine) {
        root.appendChild(h('p', { class: 'ded-notes', 'data-marked': String(!!model.notesMarkedLine) },
            icon('pencil'), h('span', { text: model.notesMarkedLine || model.notesLine })));
    }
    if (model.nudgeSummary) root.appendChild(h('p', { class: 'se-notice ded-nudge-summary', text: model.nudgeSummary }));
    root.appendChild(h('ul', { class: 'ded-cards' }, model.suspects.map((s) => suspectCard(s, model, handlers.social, handlers, pop))));

    // slice I: the witnesses and the leads held, as on the icon board
    for (const sec of [witnessesEl(model), leadsEl(model)]) if (sec) root.appendChild(sec);

    const foot = h('footer', { class: 'ded-foot' });
    if (model.reachLine) foot.appendChild(h('p', { class: 'ded-footer-line ded-reach-line', 'data-control': 'reach-line', text: model.reachLine }));
    if (model.footerLine) foot.appendChild(h('p', { class: 'ded-footer-line', text: model.footerLine }));
    // a go-below case shows the mission's line until the way down opens, and no button that could only fail
    if (model.callWaitingLine) foot.appendChild(h('p', { class: 'ded-footer-line ded-call-waiting', 'data-control': 'call-waiting', text: model.callWaitingLine }));
    if (model.callButton ?? model.canSubmit) {
        const b = h('button', { type: 'button', class: 'ded-btn ded-make-call', 'data-control': 'make-call', text: L.makeCall });
        b.addEventListener('click', () => handlers.makeCall());
        foot.appendChild(b);
    }
    if (model.closed && !handlers.retryDue) {
        const b = h('button', { type: 'button', class: 'ded-btn ded-view-debrief', 'data-control': 'view-debrief', text: L.viewDebrief });
        b.addEventListener('click', () => handlers.viewDebrief());
        foot.appendChild(b);
    }
    if (foot.childNodes.length) root.appendChild(foot);
    return { destroy: () => { teardownPop(root); pop.suspect = null; root.textContent = ''; }, getState: () => ({ view: 'board' }) };
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/**
 * The "more below" cue: a pixel-art down chevron in a 2px-bordered tab, laid over the bottom edge of the scroll area.
 * Hidden until updateMoreCue() shows it. Not a control (pointer-events none, out of the tab order and the reading order).
 */
export function moreBelowCue() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 9 5');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('class', 'ded-more-chevron');
    svg.setAttribute('aria-hidden', 'true');
    // a chevron drawn in whole pixels: 9 wide, 5 tall, two cells thick
    for (const [x, y, w] of [[0, 0, 2], [7, 0, 2], [1, 1, 2], [6, 1, 2], [2, 2, 2], [5, 2, 2], [3, 3, 3], [4, 4, 1]]) {
        const r = document.createElementNS(SVG_NS, 'rect');
        r.setAttribute('x', String(x)); r.setAttribute('y', String(y)); r.setAttribute('width', String(w)); r.setAttribute('height', '1');
        r.setAttribute('fill', 'currentColor');
        svg.appendChild(r);
    }
    const tab = document.createElement('div');
    tab.className = 'ded-more-cue';
    tab.setAttribute('data-control', 'more-below');
    tab.setAttribute('aria-hidden', 'true');
    tab.hidden = true;
    tab.appendChild(svg);
    return tab;
}

/** The final call's confirm: a modal panel in the shared confirm look, focus on "Go back". */
export function renderFinalConfirm(host, panel, { onConfirm, onGoBack }) {
    const titleId = 'ded-confirm-title';
    const dlg = h('div', { class: 'game-confirm-dialog ded-confirm', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
        h('p', { class: 'ded-confirm-title', id: titleId, text: panel.confirmText }),
        h('ul', { class: 'ded-confirm-rows' }, panel.rows.map((r) => h('li', { class: 'ded-confirm-row' }, h('b', { text: r.name }), h('span', { text: r.text })))),
        panel.undecidedLine ? h('p', { class: 'ded-line', text: panel.undecidedLine }) : null,
        panel.stakesLine ? h('p', { class: 'ded-line', text: panel.stakesLine }) : null,
        panel.guessLine ? h('p', { class: 'ded-line', text: panel.guessLine }) : null);
    const ok = h('button', { type: 'button', class: 'game-confirm-btn game-confirm-ok', 'data-control': 'confirm-call', text: panel.confirmLabel });
    const back = h('button', { type: 'button', class: 'game-confirm-btn game-confirm-cancel', 'data-control': 'go-back', text: panel.goBackLabel });
    ok.addEventListener('click', () => onConfirm());
    back.addEventListener('click', () => onGoBack());
    // keep Tab inside the dialog
    dlg.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        e.preventDefault();
        (document.activeElement === ok ? back : ok).focus();
    });
    dlg.appendChild(h('div', { class: 'ded-confirm-buttons' }, ok, back));
    const wrap = h('div', { class: 'ded-confirm-wrap' }, dlg);
    host.appendChild(wrap);
    back.focus();
    return { destroy: () => wrap.remove(), node: dlg };
}

// ---------------------------------------------------------------- retry and debrief

/** The retry panel: names nobody (§5.5 Retry). handlers: { S, retry(), decline() }. */
export function renderRetry(root, retryModel, handlers) {
    root.textContent = '';
    const S = handlers.S;
    const a = h('button', { type: 'button', class: 'ded-btn ded-retry', 'data-control': 'retry', text: S.retryAgain });
    const b = h('button', { type: 'button', class: 'ded-btn ded-decline', 'data-control': 'decline', text: S.retryDecline });
    a.addEventListener('click', () => handlers.retry());
    b.addEventListener('click', () => handlers.decline());
    root.appendChild(h('section', { class: 'ded-retry-panel', 'data-offered': String(!!retryModel.offered) },
        h('p', { class: 'ded-line', text: S.retryBody }),
        h('div', { class: 'ded-buttons' }, a, b),
        h('p', { class: 'ded-small', text: S.retrySmall })));
    return { destroy: () => { root.textContent = ''; }, getState: () => ({ view: 'retry' }) };
}

/** The debrief: one card per suspect, then the closing lines and Finish. handlers: { S, finish() }. */
export function renderDebrief(root, dm, handlers) {
    root.textContent = '';
    const S = handlers.S;
    const H = dm.headings;
    const list = h('ul', { class: 'ded-cards ded-debrief' });
    const fresh = []; // stamps drawn for the first time: flashed, announced once, then marked seen
    for (const c of dm.cards) {
        const card = h('li', { class: 'ded-card ded-dcard', 'data-suspect': c.id, 'data-outcome': c.outcome },
            h('h3', { class: 'ded-name', text: c.name }),
            h('p', { class: 'ded-truth', text: c.truth.line }),
            h('p', { class: 'ded-verdict', text: c.verdict ? c.verdict.line : S.notNamed }));
        if (c.mark) card.append(h('h4', { class: 'ded-h', text: H.note }), h('p', { class: 'ded-line ded-note', text: c.mark.text }));
        if (c.outcomeWord) card.appendChild(outcomeRow(c.outcomeWord, !!c.outcomeGood));
        if (c.deduced) {
            const first = typeof handlers.deducedSeen === 'function' ? !handlers.deducedSeen(c.id) : false;
            card.appendChild(deducedStamp(S, c.deduced.profile, c.deduced.label, first));
            if (first) fresh.push({ id: c.id, name: c.name });
        }
        if (c.otherProfile) card.appendChild(h('p', { class: 'ded-line', text: c.otherProfile.line }));
        for (const n of c.notes) card.appendChild(h('p', { class: 'ded-line ded-authored-note', text: n }));
        card.append(h('h4', { class: 'ded-h', text: H.held }), c.held.length || !c.heldNone
            ? h('ul', { class: 'ded-list ded-held' }, c.held.map((l) => h('li', { text: l })))
            : h('p', { class: 'ded-line ded-held ded-held-none', text: c.heldNone }));
        // the book: hearsay about them, under its own heading
        if (c.told && c.told.length) card.append(h('h4', { class: 'ded-h ded-told-heading', text: H.told }), h('ul', { class: 'ded-list ded-told' }, c.told.map((l) => h('li', { text: l }))));
        card.append(h('h4', { class: 'ded-h', text: H.why }), h('ul', { class: 'ded-list ded-why' }, c.why.map((w) => h('li', { class: `ded-why-line ${w.met ? 'ded-met' : 'ded-unmet'}`, text: w.line }))));
        if (c.alreadyHeld) {
            card.append(h('h4', { class: 'ded-h', text: H.alreadyHeld }), h('ul', { class: 'ded-list ded-already' }, c.alreadyHeld.labels.map((l) => h('li', { text: l }))));
        }
        if (c.settling && !(c.early && GOOD.has(c.outcome))) { // an early right call names it in its early line
            card.append(h('h4', { class: 'ded-h', text: H.settling }), h('ul', { class: 'ded-list ded-settling' }, c.settling.map((e) => h('li', { 'data-closed': String(!!e.closed), text: e.line }))));
        }
        if (c.notRuledOut) card.appendChild(h('p', { class: 'ded-line ded-ruled-out', text: c.notRuledOut.line }));
        if (c.earlyLine) card.appendChild(h('p', { class: 'ded-line ded-early', text: c.earlyLine }));
        if (c.outOfReachLine) card.appendChild(h('p', { class: 'ded-line ded-out-of-reach', text: c.outOfReachLine }));
        for (const b of c.byCount) card.appendChild(h('p', { class: 'ded-line ded-bycount', text: b.line }));
        list.appendChild(card);
    }
    root.appendChild(list);
    const end = h('section', { class: 'ded-debrief-end' });
    if ((dm.lies || []).length) end.appendChild(h('h4', { class: 'ded-h ded-lies-heading', text: dm.headings.hearsay }));
    for (const l of dm.lies || []) end.appendChild(h('p', { class: 'ded-line ded-lie', 'data-fact': l.fact, text: l.line }));
    for (const f of dm.favoursBackfired) end.appendChild(h('p', { class: 'ded-line ded-favour', text: f.line }));
    for (const d of dm.destroyed) end.appendChild(h('p', { class: 'ded-line ded-destroyed', text: d.line }));
    for (const s of dm.saved) end.appendChild(h('p', { class: 'ded-line ded-saved', text: s.line }));
    if (dm.closingLine) end.appendChild(h('p', { class: 'ded-line ded-closing', text: dm.closingLine }));
    end.appendChild(h('p', { class: 'se-notice ded-noblame', 'data-noblame': dm.noBlame, text: dm.noBlameLine }));
    end.appendChild(h('p', { class: 'ded-line ded-summary', text: dm.summary.line }));
    if (dm.finishLine) end.appendChild(h('p', { class: 'ded-line ded-finish-line', text: dm.finishLine }));
    const fin = h('button', { type: 'button', class: 'ded-btn ded-finish', 'data-control': 'finish', text: H.finish });
    fin.addEventListener('click', () => handlers.finish());
    end.appendChild(fin);
    root.appendChild(end);
    if (fresh.length && typeof handlers.deducedFirst === 'function') handlers.deducedFirst(fresh);
    return { destroy: () => { root.textContent = ''; }, getState: () => ({ view: 'debrief' }) };
}

// ---------------------------------------------------------------- the controller

/**
 * Drive the deduction views inside the intel board scene. `model` is the deduction-model.js module.
 * The scene forwards requestClose(), showView() and getTestState() here.
 */
export class DeductionBoard {
    constructor(scene, model) {
        this.scene = scene;
        this.M = model;
        this.view = 'board';
        this.model = null;
        this.dmodel = null;
        this.liveText = '';
        this._popLayer = null;
        this._confirm = null;
        this._busy = false;
        this._seenDone = false;
        this._notesPointed = false;
        this._icon = null; // the icon view's own state (words, key sheet, tip, strips), made on first use
    }

    /** The doom bar's state for the header tide chip: { shown, readout, labels, level }, or null without a bar. */
    doomView() {
        try {
            const bar = typeof window !== 'undefined' ? window.doomBar : null;
            if (!bar || typeof bar.getView !== 'function') return null;
            const v = bar.getView();
            const cfg = bar.config || {};
            const max = Number(cfg.max) || 100;
            const level = typeof v.level === 'number' ? v.level : 0;
            const marks = (cfg.thresholds || []).filter((t) => t && typeof t.at === 'number').map((t) => {
                const passed = (v.crossed || []).includes(t.id);
                // as the bar's own labels (markLabel, doom-bar-ui.js): hideLabelsUntilNear within 15 % of max, and a
                // topic case never names a mark still ahead
                let label = !cfg.hideLabelsUntilNear || passed || level >= t.at - 0.15 * max ? (t.label || t.id) : '?';
                if (!passed && window.gameScenario?.social?.deduction?.topicClues) label = cfg.strings?.markAhead?.[t.id] || '';
                return { id: t.id, at: t.at, passed, label };
            });
            return { shown: v.shown === true, readout: doomReadout(cfg.display, level, max), labels: { name: cfg.label || '', marks }, level };
        } catch (e) { return null; }
    }

    /** What the runtime remembers of each call this session (memory only), for the result strips. */
    lastVerdicts() {
        const out = {};
        const rt = this.runtime;
        if (!rt || typeof rt.lastVerdict !== 'function') return out;
        for (const id of this.social?.deduction?.suspects || []) {
            try { const v = rt.lastVerdict(id); if (v) out[id] = v; } catch (e) { /* no memory of that call */ }
        }
        return out;
    }

    get runtime() {
        return this.scene.params.runtime || (typeof window !== 'undefined' ? window.deductionRuntime : null) || null;
    }

    get social() { return this.scene.social; }
    get S() { return deductionStrings(this.social?.deduction?.strings); }

    caseView() {
        const st = this.runtime?.getState?.();
        return (st && st.case) || {};
    }

    /** The host's "hide results" setting, read the way the episode runner reads it (§6.7). */
    hideScore() {
        const host = (typeof window !== 'undefined' ? window.breakEscapeConfig?.awareness : null) || {};
        const own = this.social?.awareness || {};
        const v = host.showResult !== undefined && host.showResult !== null ? host.showResult : own.showResult;
        return v === false;
    }

    /** The first view: the asked one, else by the case view (§6.1, §5.5 "Runtime and board"). */
    pickView(asked) {
        const cv = this.caseView();
        let view = DEDUCTION_VIEWS.includes(asked) ? asked : null;
        if (!view) view = cv.closed === true && cv.finished !== true ? (cv.retry === 'due' ? 'retry' : 'debrief') : 'board';
        if (view === 'debrief' && cv.retry === 'due') view = 'retry';
        if (view === 'debrief' && cv.disclosed !== true) view = cv.retry === 'due' ? 'retry' : 'board';
        return view;
    }

    mount() {
        const sc = this.scene;
        sc.gameContainer.textContent = '';
        this.title = h('h2', { class: 'ib-title se-window-title ded-title' });
        this.progress = h('p', { class: 'ib-progress ded-progress' });
        this.live = h('div', { class: 'ib-live ded-live', role: 'status', 'aria-live': 'polite' });
        this.body = h('div', { class: 'ib-scroll ded-body pixel-scroll', tabindex: '0', role: 'region' });
        const head = h('header', { class: 'ib-head ded-head' }, this.title, this.progress, sc.buildCloseControl());
        this.moreCue = moreBelowCue();
        // a click on the cue scrolls the board down one page, so the rows under the fold are reachable by mouse or tap
        this.moreCue.addEventListener('click', () => { const sc = this._moreScroller(); if (sc) sc.scrollBy({ top: pageDownStep(sc) }); });
        sc.root = h('div', { class: `ib-root ${DEDUCTION_ROOT_CLASS}`, tabindex: '-1', 'data-mode': 'deduction' }, head, this.live, this.body, this.moreCue);
        const skin = deductionSkin(this.social);
        if (skin) sc.root.setAttribute('data-skin', skin);
        if (deductionCasebook(this.social)) {
            sc.root.setAttribute('data-casebook', 'book');
            // The book's own stylesheet, only for a book case (every rule in it is scoped to [data-casebook="book"])
            if (typeof document !== 'undefined' && !document.getElementById('intel-board-casebook-book-css')) {
                const ver = typeof window !== 'undefined' ? window.breakEscapeConfig?.assetsVersion : null;
                document.head.appendChild(h('link', { id: 'intel-board-casebook-book-css', rel: 'stylesheet',
                    href: `/break_escape/css/intel-board-casebook-book.css${ver ? `?v=${encodeURIComponent(ver)}` : ''}` }));
            }
        }
        sc.gameContainer.appendChild(sc.root);
        this._watchMore();
        this._watchTide();
        this.showView(this.pickView(sc.params.view));
    }

    /** The level can move while the casebook is open (the server lowers it after a won fight): listen until destroy(). */
    _watchTide() {
        const bus = typeof window !== 'undefined' ? window.eventDispatcher : null;
        if (!bus?.on || this._tideOff) return;
        const changed = () => this.updateTide();
        bus.on('doom_changed', changed);
        this._tideOff = () => { bus.off?.('doom_changed', changed); this._tideOff = null; };
    }

    /**
     * Redraw only what shows the level (the tide chip, or the book's threat line, and the quests page's "below now"),
     * so the scroll, the open rows, the tab, the focus and a half-made choice stay. A render() would lose some.
     */
    updateTide() {
        if (this.view !== 'board' || this.model?.boardView !== 'icons' || !this._icon) return;
        const tc = this.doomView();
        if (!tc || !tc.shown) return;
        const msgs = [];
        const chip = this.body.querySelector('[data-control="tide-chip"]');
        if (chip) {
            const book = deductionCasebook(this.social) === 'book';
            const topics = this.social?.deduction?.topicClues;
            chip.replaceWith(book
                ? threatEl({ tideChip: tc }, this._icon, msgs, !!topics && typeof topics === 'object')
                : tideChipEl(tc, this._icon, msgs));
        }
        const below = this.body.querySelector('[data-control="below-now"]');
        const now = below && belowNowView({ level: tc.level, tiers: this.social?.deduction?.tiers });
        if (now) below.textContent = txt(now.tierLine);
        if (msgs.length) this.announce(msgs.join(' '));
    }

    announce(msg) {
        this.liveText = msg || '';
        let next = txt(this.liveText);
        // The same text twice: toggle a zero-width space so a screen reader reads it again
        if (next && this.live.textContent === next) next += '\u200b';
        this.live.textContent = next;
    }

    /** The runtime's one hook: switch the open board to `view` and draw it once. */
    showView(view) {
        if (!DEDUCTION_VIEWS.includes(view)) return false;
        this._closeConfirm();
        if (view !== 'board') { teardownPop(this.body); stopWatch(this.body); }
        if (this._popLayer) { this._popLayer(); this._popLayer = null; }
        this._busy = false;
        this.view = view;
        if (view === 'retry') this._popLayer = this.scene.pushLayer(() => this.decline(), 'retry');
        this.render();
        return true;
    }

    _focusKey() {
        const a = typeof document !== 'undefined' ? document.activeElement : null;
        if (!a || !this.scene.root?.contains?.(a) || !a.dataset?.control) return null;
        return { control: a.dataset.control, suspect: a.dataset.suspect || null };
    }

    _restoreFocus(key) {
        if (!key) return;
        const sel = `[data-control="${key.control}"]` + (key.suspect ? `[data-suspect="${key.suspect}"]` : ':not([data-suspect])');
        const el = this.scene.root?.querySelector(sel);
        if (el) el.focus();
    }

    /** Quests page ticks: ask on a render at most once per 2 s, redraw only when the answer changed (so it never loops). */
    _askQuestSteps() {
        const rt = this.runtime;
        if (!rt || typeof rt.refreshQuestSteps !== 'function' || this._stepsAsked) return;
        this._stepsAsked = true;
        const before = JSON.stringify(rt.questSteps ? rt.questSteps() : null);
        Promise.resolve(rt.refreshQuestSteps()).then(() => {
            if (JSON.stringify(rt.questSteps ? rt.questSteps() : null) !== before && this.view === 'board' && this.body && this.body.isConnected !== false) this.render();
        }).catch(() => {}).finally(() => { setTimeout(() => { this._stepsAsked = false; }, 2000); });
    }

    /** "Gone quiet" (EH1): ask which cells have lost a route, at most once per 2 s, redraw only when the list changed. */
    _askReach() {
        const rt = this.runtime;
        if (!rt || typeof rt.refreshReach !== 'function' || this._reachAsked) return;
        this._reachAsked = true;
        const read = () => JSON.stringify([typeof rt.quietCells === 'function' ? rt.quietCells() : null, typeof rt.closedCells === 'function' ? rt.closedCells() : null, this.caseView().quietText || null]);
        const before = read();
        Promise.resolve(rt.refreshReach()).then(() => {
            if (read() !== before && this.view === 'board' && this.body && this.body.isConnected !== false) this.render();
        }).catch(() => {}).finally(() => { setTimeout(() => { this._reachAsked = false; }, 2000); });
    }

    render() {
        const key = this._focusKey();
        // The rebuild empties the body, which would drop the scroll position: keep it across re-renders of the
        // same view only. A view change saves the old view's position and starts the new one at its own (or 0).
        if (this._scrollView && this._scrollView !== this.view) (this._scrolls ||= {})[this._scrollView] = this.body.scrollTop;
        const scrollTop = this._scrollView === this.view ? this.body.scrollTop : ((this._scrolls || {})[this.view] || 0);
        this._scrollView = this.view;
        const cv = this.caseView();
        const S = this.S;
        const icons = this.social?.deduction?.boardView === 'icons';
        const session = icons ? this._iconState().session : null;
        // doomMax: the public doom view's max, for the go-below call's tide rule (riteTideFull, as the server's)
        const doomMax = typeof window !== 'undefined' ? (window.gameScenario?.doom?.max ?? null) : null;
        const opts = { allowSubmit: this.scene.params.allowSubmit === true, hideScore: this.hideScore(), doomMax };
        if (icons && this.view === 'board') {
            Object.assign(opts, {
                iconSession: { baseline: session.baseline, tipSeen: (this.scene.globals || {})['ded_tip:count'] === true, fullPulsed: session.fullPulsed, readySeen: session.readySeen },
                lastVerdicts: this.lastVerdicts(), doomView: this.doomView(),
                questSteps: (typeof this.runtime?.questSteps === 'function' ? this.runtime.questSteps() : null),
                questItemIn: (typeof this.runtime?.questItemIn === 'function' ? this.runtime.questItemIn() : null),
                itemsHeld: heldItemIds(window.inventory?.items)
            });
            this._askQuestSteps();
        }
        if (this.view === 'board') this._askReach();
        this.model = this.M.buildDeductionModel(this.social, this.scene.globals, cv, opts);
        // The intro stays for this visit once shown: dropping it on the first mark would move every row up.
        if (this.model.introLine) this._intro = this.model.introLine;
        else if (this._intro && !this.model.closed) this.model.introLine = this._intro;
        this.dmodel = null;
        let tipFire = false;
        this._iconMsgs = [];
        this.progress.textContent = txt(this.model.progress.line);
        if (this.view === 'debrief') {
            this.dmodel = this.M.buildDebriefModel(this.social, this.scene.globals, cv, { finishEnds: this.runtime?.getState?.()?.finishEnds });
            this.title.textContent = txt(this.dmodel.heading);
            renderDebrief(this.body, this.dmodel, {
                S, finish: () => this.finish({ pressed: true }),
                deducedSeen: (s) => this.deducedSeen(s),
                deducedFirst: (list) => this.deducedFirst(list)
            });
        } else if (this.view === 'retry') {
            this.title.textContent = txt(this.model.title);
            renderRetry(this.body, this.M.buildRetryModel(cv), { S, retry: () => this.retry(), decline: () => this.decline() });
        } else {
            this.title.textContent = txt(this.model.title);
            const handlers = {
                S, social: this.social, retryDue: cv.retry === 'due', heard: cv.heard,
                mark: (s, m, o) => this.setMark(s, m, o),
                refresh: () => this.render(),
                makeCall: () => this.makeCall(),
                viewDebrief: () => this.showView('debrief'),
                deducedSeen: (s) => this.deducedSeen(s)
            };
            if (this.model.boardView === 'icons') {
                tipFire = this._renderIcons(handlers);
            } else {
                renderDeductionBoard(this.body, this.model, handlers);
            }
        }
        this.body.setAttribute('aria-label', txt(this.title.textContent));
        this._restoreFocus(key);
        this.body.scrollTop = scrollTop;
        if (this.view === 'board') settlePopover(this.body);
        if (this.view === 'board' && this._icon) settleTilePop(this.body, this._icon);
        this._observeContent();
        this.updateMoreCue();
        // The one-time count tip is marked seen last, after the baseline is kept (the runtime's write may re-render)
        if (tipFire) { try { this.runtime?.markTipSeen?.('count'); } catch (e) { /* the tip shows again next time */ } }
    }

    /** Whether the Deduced stamp for `s` has been shown before (the runtime's `ded_dseen:<s>` mark). */
    deducedSeen(s) {
        return (this.scene.globals || {})[`ded_dseen:${s}`] === true;
    }

    /** The first show of the stamps in `list` ({ id, name }): read out once in this screen's live region, then marked seen. */
    deducedFirst(list) {
        const S = this.S;
        const stamp = S.deducedStamp || 'Deduced';
        this.announce(list.map((x) => `${x.name}. ${fillString(S.deducedLive, { stamp })}`).join(' '));
        for (const x of list) { try { this.runtime?.markDeducedSeen?.(x.id); } catch (e) { /* it shows once more next time */ } }
    }

    /**
     * The icon view's state, made on first use. A launch with params.openKey (an opening's tag) makes it with the
     * key sheet open; the first draw keeps that only on a phone layout (.ded-narrow), where the key is a sheet.
     * Later draws never reopen it: the player's close stands.
     */
    _iconState() {
        if (!this._icon) {
            this._icon = newIconState();
            if (this.scene.params.openKey === true) { this._icon.keyOpen = true; this._icon.openKeyFirst = true; }
        }
        return this._icon;
    }

    /** Draw the icon board, then keep the session facts the next build needs. True when the count tip fired. */
    _renderIcons(handlers) {
        const st = this._icon;
        const ib = this.model.iconBoard;
        if (ib.tip.fire) { st.tipOpen = true; st.tipShown = true; }
        const draw = deductionCasebook(this.social) === 'book' ? renderBookBoard : renderIconBoard;
        let msgs = draw(this.body, this.model, handlers, st) || [];
        if (st.openKeyFirst) {
            st.openKeyFirst = false;
            // Off a phone the key is a static section: an open sheet there could not be closed and would eat an Esc
            if (st.keyOpen && !this.body.querySelector('.ded-icons.ded-narrow')) {
                st.keyOpen = false;
                msgs = draw(this.body, this.model, handlers, st) || [];
            }
            if (st.keyOpen) globalThis.window?.tutorialCasebook?.noteKeyShown?.(); // an opening's sheet
        }
        if (ib.ready !== null) { st.session.readySeen = true; if (ib.readyAppears) msgs.push(ib.labels.readyLive); }
        if (ib.rows.some((r) => r.newlyFull)) st.session.fullPulsed = true;
        st.session.baseline = ib.full.slice();
        this._iconMsgs = msgs.filter(Boolean);
        if (this._iconMsgs.length) this.announce(this._iconMsgs.join(' '));
        // a Deduced stamp drawn for the first time: its announcement is in the msgs; mark it seen so it flashes once
        for (const s of st.deducedFresh || []) { try { this.runtime?.markDeducedSeen?.(s); } catch (e) { /* it shows once more next time */ } }
        return ib.tip.fire;
    }

    // ── marks ──
    async setMark(suspect, mark, opts = {}) {
        const rt = this.runtime;
        if (!rt?.setMark) return;
        const before = this.model?.suspects.find((x) => x.id === suspect);
        const profiles = this.model?.profiles || [];
        const o = {};
        if (mark === 'guilty') o.profile = opts.profile || (profiles.length === 1 ? profiles[0].id : (before?.mark === 'guilty' ? before.profile : null));
        if (mark === 'clear') o.because = Array.isArray(opts.because) ? opts.because : [];
        const res = await rt.setMark(suspect, mark, o);
        if (res && res.ok === false) { this.render(); return; }
        this.render();
        const s = this.model.suspects.find((x) => x.id === suspect);
        if (!s) return;
        let said = null;
        if (mark === 'guilty') { if (o.profile && s.confirmations.guilty[o.profile]) said = s.confirmations.guilty[o.profile]; }
        else if (mark === 'clear') { if (!opts.because) said = s.confirmations.clear; }
        else said = s.confirmations.undecided;
        // The first note of a visit, with no call made yet: the banner now says how a call is made; read it out once
        const pointer = mark !== 'undecided' && !this._notesPointed ? this.model.notesMarkedLine : null;
        if (pointer) this._notesPointed = true;
        // the Sherlock click (or any icon cue) that this mark just caused is read after the confirmation, not instead of it
        if (said || pointer) this.announce([said, pointer, ...(this._iconMsgs || [])].filter(Boolean).join(' '));
    }

    // ── the final call ──
    makeCall() {
        const p = this.model?.finalPanel;
        if (!this.model?.canSubmit || !p) return;
        // A case that ends by going below: the board closes and the rite opens, as the mission's way-below object does.
        // The rite screen asks before anything is stamped, but some of its triggers have no X. A topic-clue case asks first
        // while there is still somebody to accuse: Not yet goes back to the room.
        if (p.goBelow) {
            if (!p.trigger || this.model.callButton === false) { if (this.model.callWaitingLine) this.announce(this.model.callWaitingLine); return; }
            const rt = this.runtime;
            if (typeof rt?.openRite !== 'function') { this.announce(this.S.callRefused); return; }
            this.scene.close();
            if (this.model.askBeforeCall && typeof window.gameConfirm === 'function') {
                Promise.resolve(window.gameConfirm(this.S.makeCallAsk, this.S.makeCall, 'Not yet'))
                    .then((yes) => (yes ? rt.openRite({ trigger: p.trigger }) : null)).catch(() => {});
                return;
            }
            try { const r = rt.openRite({ trigger: p.trigger }); r?.catch?.(() => {}); } catch (e) { /* the runtime reports its own failures */ }
            return;
        }
        if (p.blockedLine) { this.announce(p.blockedLine); return; }
        this._closeConfirm();
        const pop = this.scene.pushLayer(() => this.goBack(), 'final-confirm');
        const view = renderFinalConfirm(this.scene.root, p, { onConfirm: () => this.confirmCall(), onGoBack: () => this.goBack() });
        this._confirm = { pop, view };
        this.updateMoreCue();
    }

    _closeConfirm() {
        if (!this._confirm) return false;
        this._confirm.pop();
        this._confirm.view.destroy();
        this._confirm = null;
        this.updateMoreCue();
        return true;
    }

    goBack() {
        if (this._closeConfirm()) this._restoreFocus({ control: 'make-call' });
    }

    async confirmCall() {
        if (this._busy) return;
        this._busy = true;
        this._closeConfirm();
        let res;
        try { res = await this.runtime?.submitFinal?.(); } catch (e) { res = { ok: false, reason: 'network' }; }
        this._busy = false;
        if (res && res.ok === false) {
            if (res.reason === 'network' || res.reason === 'offline' || res.reason === 'request') this.announce(this.S.reachFailed);
            if (res.reason === 'not_dealt') this.announce(this.S.caseNotReady);
            if (res.refused === true) this.announce(this.S.callRefused);
            this._restoreFocus({ control: 'make-call' });
        }
        // on success the runtime calls showView(); the board does not re-render itself
    }

    // ── retry ──
    async retry() {
        if (this._busy) return;
        this._busy = true;
        try { await this.runtime?.retryCall?.(); } finally { this._busy = false; }
    }

    async decline() {
        if (this._busy) return;
        this._busy = true;
        try { await this.runtime?.declineRetry?.(); } finally { this._busy = false; }
    }

    // ── leaving ──
    /** `pressed`: the Finish button itself, not the × or Esc. On a debrief already finished, only the button asks
     *  about an ending the player held back with "Keep going"; leaving a debrief being read again asks nothing. */
    finish({ pressed = false } = {}) {
        const again = pressed && this.caseView().finished === true;
        this.scene.close();
        this.runFinish();
        if (again) { try { this.runtime?.askHeldEnding?.()?.catch?.(() => {}); } catch (e) { /* the objectives button still ends it */ } }
    }

    /** The runtime's Finish, once per board (F-093): its client effects (reveal_hostiles, lose_ally) live here. */
    runFinish() {
        if (this._finishRun) return;
        this._finishRun = true;
        try { const p = this.runtime?.finishDebrief?.(); p?.catch?.(() => {}); } catch (e) { /* the runtime reports its own failures */ }
    }

    /**
     * The scene is going away by any route (F-093): a close that never reached requestClose (the framework's own
     * Esc, a forced close, a harness dismiss) still has to run Finish, or the finish effects are skipped. Only a
     * debrief that is still showing; the runtime refuses it when the case is not closed and disclosed.
     */
    leaving() {
        if (this.view === 'debrief') this.runFinish();
        // Esc, a forced close or a harness dismiss also count as having looked (casebook "new" badge).
        if (this.view === 'board') this.markSeen();
    }

    /** × and Esc (when no layer is open) reach here through the scene's requestClose(). */
    requestClose() {
        if (this.view === 'board' && closePopover(this.body)) return;
        if (this.view === 'board' && this.model?.boardView === 'icons' && closeIconLayers(this._icon, () => this.render())) return;
        if (this.view === 'retry') { this.decline(); return; }
        if (this.view === 'debrief') { this.finish(); return; }
        this.markSeen();
        // The player's own X: the same marks as the overlay's requestClose, so a PC desktop
        // that opened the board comes back at once
        this.scene.closedByPlayer = true;
        this.scene.playerCloseNoFollowUp = true;
        this.scene.close();
    }

    markSeen() {
        if (this._seenDone) return;
        this._seenDone = true;
        try { this.runtime?.markSeen?.(); } catch (e) { /* nothing to undo */ }
    }

    closeResult() {
        return { mode: 'deduction', view: this.view, completed: this.caseView().closed === true };
    }

    /** getTestState().board.deduction (§6.8): from the same model; never the truth before disclosure. */
    getTestState() {
        const m = this.model;
        if (!m) return null;
        const counts = {};
        for (const c of m.counts) counts[c.clue] = { count: c.count, found: c.found };
        const dm = this.dmodel;
        const icons = iconTestState(m, this._icon);
        return {
            ...icons,
            view: this.view, title: m.title, closed: m.closed, canSubmit: m.canSubmit, callButton: m.callButton, callWaitingLine: m.callWaitingLine,
            submitBlockedBy: m.submitBlockedBy ? [...m.submitBlockedBy] : null,
            progress: { found: m.progress.found, total: m.progress.total },
            footerLine: m.footerLine, clearsByDefault: m.clearsByDefault, notesMode: m.notesMode, notesLine: m.notesLine,
            profiles: m.profiles.map((p) => ({ id: p.id, parts: p.parts ? { join: p.parts.join, items: [...p.parts.items] } : null })),
            counts,
            remainingBySlot: m.remainingBySlot.map((r) => ({ slot: r.slot, hidden: r.hidden })),
            stakesLine: m.stakes.line, briefText: m.stakes.briefText,
            suspects: m.suspects.map((s) => ({
                id: s.id, found: s.found, total: s.total, destroyed: s.destroyed,
                cells: s.slots.flatMap((y) => y.cells).map((c) => ({ fact: c.fact, state: c.state, marked: !!c.marked, isNew: !!c.isNew, recovered: !!c.recovered })),
                mark: s.mark, profile: s.profile, locked: s.locked, verdict: s.verdict, outcome: s.outcome,
                decidable: s.decidable, nudge: s.nudge, nudgeHow: s.nudgeHow
            })),
            live: this.liveText,
            debrief: dm ? {
                cards: dm.cards.map((c) => ({
                    id: c.id, outcome: c.outcome, verdictKind: c.verdict ? c.verdict.kind : 'none',
                    why: c.why.map((w) => w.line), notRuledOut: c.notRuledOut, alreadyHeld: c.alreadyHeld,
                    settling: c.settling, early: c.early, outOfReachLine: c.outOfReachLine || null, byCount: c.byCount, notes: [...c.notes], otherProfile: c.otherProfile,
                    deduced: c.deduced ? { ...c.deduced } : null
                })),
                saved: dm.saved, noBlame: dm.noBlame, summary: dm.summary
            } : null
        };
    }

    /** Show the "more below" tab while the scroll area has more under the fold; hide it at the end (or with no overflow). */
    /**
     * What scrolls: the board's body, or in the casebook book (whose body never scrolls) the first page with more below,
     * the left page first (the ledger), else the left page.
     */
    _moreScroller() {
        const b = this.body;
        if (!b) return null;
        const pages = [...b.querySelectorAll('.ded-book-page')];
        if (!pages.length) return b;
        return pages.find((p) => p.scrollHeight - p.scrollTop - p.clientHeight > 2) || pages[0];
    }

    updateMoreCue() {
        const b = this.body;
        if (!b || !this.moreCue) return;
        const sc = this._moreScroller();
        // Not while a modal layer sits over the board (the final-call confirm, the phone key sheet) or the verdict picker is open.
        // The casebook's Key tab shares the key sheet's data-control, but it is a page, not a layer over one.
        // (the cue would sit on the picker's lower edge, by Done).
        const covered = !!(this.scene.root && this.scene.root.querySelector('.ded-confirm-wrap, [data-control="key-sheet"][aria-expanded="true"]:not(.ded-book-tab)'))
            || !!b.querySelector('.ded-popover');
        this.moreCue.hidden = covered || !(sc.scrollHeight - sc.scrollTop - sc.clientHeight > 2);
        // the book: the cue sits at the foot of the page that has more (left or right)
        if (sc !== b) this.moreCue.dataset.page = sc.classList.contains('ded-book-right') ? 'right' : 'left';
        else delete this.moreCue.dataset.page;
        this._liftMoreCue();
    }

    /** The book: the cue stands on top of the footer (its fold background reaches 6px above it), clear of its words and buttons. */
    _liftMoreCue() {
        const cue = this.moreCue, root = this.scene.root;
        const foot = this.body.querySelector('.ded-book-foot:not(.is-inpage)');
        if (!cue.style) return;
        const f = foot?.getBoundingClientRect?.(), r = root?.getBoundingClientRect?.();
        cue.style.bottom = f && r && f.height > 0 ? `${Math.ceil(r.bottom - f.top) + 8}px` : '';
    }

    /** Watch the board's content box too (the body's own box does not change when the content does), after each render. */
    _observeContent() {
        const ro = this._moreRo;
        if (!ro) return;
        if (this._moreContent && typeof ro.unobserve === 'function') ro.unobserve(this._moreContent);
        this._moreContent = this.body.firstElementChild || null;
        if (this._moreContent) ro.observe(this._moreContent);
    }

    _watchMore() {
        const b = this.body;
        const update = () => this.updateMoreCue();
        // capture: the casebook book's pages scroll inside the body, and scroll events do not bubble
        b.addEventListener('scroll', update, true);
        const stops = [() => b.removeEventListener('scroll', update, true)];
        if (typeof window !== 'undefined') { window.addEventListener('resize', update); stops.push(() => window.removeEventListener('resize', update)); }
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(update);
            ro.observe(b);
            this._moreRo = ro;
            stops.push(() => { ro.disconnect(); this._moreRo = null; this._moreContent = null; });
        }
        this._moreOff = () => { for (const f of stops) f(); this._moreOff = null; };
        this.updateMoreCue();
    }

    destroy() {
        if (this._tideOff) this._tideOff();
        if (this._moreOff) this._moreOff();
        teardownPop(this.body);
        stopWatch(this.body); // the icon board's re-fit observers (ResizeObserver, body class, fonts)
        if (this._icon?.offTile) { this._icon.offTile(); this._icon.offTile = null; }
        this._closeConfirm();
        if (this._popLayer) { this._popLayer(); this._popLayer = null; }
    }
}
