/**
 * Break-in picker (topic clues, plan B 5.5): opening a suspect's break-in object (their locker, their
 * desk) offers "Look for:" Location / Interests / Belongings and "Leave it". A pick spends the
 * break-in through `deductionRuntime.breakIn(suspect, topic)`, which shows the clue as a clue card;
 * "Leave it" costs nothing and the picker shows again on the next open.
 *
 * A topic whose every cell the player already holds is greyed ("You already know this."), as the chat's
 * greyed choices (choice-gate.js). The client knows only the cell ids (`tc_<s>_<topic>_<i>`, fixed by
 * the engine) and whether their se_intel_ globals are true: never an unread clue.
 *
 * Pure apart from mountBreakInPicker, which only builds inside the host it is given.
 *
 * @module breakin-picker
 */

import { deductionStrings, fillString } from '../../systems/deduction-strings.js';
import { fillKindButton } from './choice-kinds.js';
import { makeCasebookPeekButton } from '../../ui/casebook-peek.js';
import { ASK_TOPICS, INTEL_PREFIX, applyGate, showNudge, refusalText } from './choice-gate.js';

const DEFAULT_LABELS = Object.freeze({ location: 'Location', interests: 'Interests', belongings: 'Belongings' });

/** Each topic's picture: the casebook's type art (24 px, drawn at 2x). */
const TOPIC_ICONS = Object.freeze({
    location: '/break_escape/assets/ui/casebook_type_location.png',
    interests: '/break_escape/assets/ui/casebook_type_interest.png',
    belongings: '/break_escape/assets/ui/casebook_type_belongings.png'
});

/** The strings table with the mission's overrides (so the container needs no import of its own). */
export const pickerStrings = (overrides) => deductionStrings(overrides);

/** Break-ins spent in this page, so a reopen before the view refreshes does not offer it again. */
export const usedLocal = new Set();

/** A topic cell's fact id, as the server names it (lib/break_escape/topic_clues.rb). */
export const topicCellId = (suspect, topic, index) => `tc_${suspect}_${topic}_${index}`;

/** The suspect whose unspent break-in is this object, or null. */
export function breakInSuspectFor(objectId, view) {
    if (!objectId || !view || typeof view.breakIns !== 'object' || !view.breakIns) return null;
    for (const [s, b] of Object.entries(view.breakIns)) {
        if (b && b.object === objectId && b.used !== true && !usedLocal.has(s)) return s;
    }
    return null;
}

/** True when the view says how many cells the topic has and every one is held. */
export function topicAllHeld(suspect, topic, view, held) {
    const n = Number(view?.tiles?.[topic]);
    if (!Number.isInteger(n) || n <= 0) return false;
    const g = held || {};
    for (let i = 0; i < n; i++) if (g[INTEL_PREFIX + topicCellId(suspect, topic, i)] !== true) return false;
    return true;
}

/**
 * The picker's buttons: one per topic (labels from `deduction.slots`), greyed when all held, then Leave it.
 * @returns {Array<{text: string, tags: string[], topic?: string, leave?: true, gate: null|{reason: string}}>}
 */
export function breakInItems({ suspect, view, slots, held, strings } = {}) {
    const S = strings || deductionStrings();
    const slotList = Array.isArray(slots) ? slots : [];
    const items = [];
    for (const topic of ASK_TOPICS) {
        if (Number(view?.tiles?.[topic]) === 0) continue;
        const slot = slotList.find((y) => y && y.id === topic);
        const text = (slot && typeof slot.label === 'string' && slot.label.trim()) || DEFAULT_LABELS[topic];
        const gate = topicAllHeld(suspect, topic, view, held) ? { reason: S.breakinKnown } : null;
        items.push({ text, tags: [], topic, gate });
    }
    items.push({ text: S.breakinLeave, tags: ['kind:leave'], leave: true, gate: null });
    return items;
}

/**
 * Build the picker at the top of `host`. Returns the panel element.
 * opts: { suspect, view, slots, held, strings, runtime, show(heading, items), onDone(result|null) }
 */
export function mountBreakInPicker(host, opts = {}) {
    const doc = host.ownerDocument || document;
    const S = opts.strings || deductionStrings();
    const panel = doc.createElement('section');
    panel.className = 'breakin-picker';
    panel.dataset.suspect = opts.suspect || '';
    const heading = doc.createElement('h4');
    heading.className = 'breakin-heading';
    heading.textContent = S.breakinHeading;
    panel.appendChild(heading);
    // Whose things they are, and that it is one go: the break-in's own name, else the object's
    const whoseName = opts.view?.breakIns?.[opts.suspect]?.name || opts.name || '';
    if (whoseName) {
        const whose = doc.createElement('p');
        whose.className = 'breakin-whose';
        whose.textContent = fillString(S.breakinWhose, { name: whoseName });
        panel.appendChild(whose);
    }
    const list = doc.createElement('div');
    list.className = 'breakin-choices';
    panel.appendChild(list);

    const items = breakInItems(opts);
    const buttons = [];
    let busy = false;
    const close = (result) => {
        panel.remove();
        try { opts.onDone?.(result); } catch (e) { /* the picker never breaks the container */ }
    };
    items.forEach((item, i) => {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'minigame-button breakin-choice';
        btn.dataset.index = String(i);
        if (item.topic) btn.dataset.topic = item.topic;
        fillKindButton(btn, item.text, item.tags, doc);
        const topicIcon = item.topic && TOPIC_ICONS[item.topic];
        const slot = topicIcon && btn.querySelector('.choice-kind-slot');
        if (slot) {
            const img = doc.createElement('img');
            img.className = 'choice-kind-icon breakin-topic-icon';
            img.src = topicIcon;
            img.alt = '';
            img.width = 48;
            img.height = 48;
            img.draggable = false;
            slot.appendChild(img);
        }
        applyGate(btn, item.gate);
        btn.addEventListener('click', async () => {
            if (busy) return;
            if (item.gate?.reason) { showNudge(panel, item.gate.reason); return; }
            if (item.leave) { close(null); return; }
            const run = opts.runtime?.breakIn;
            if (typeof run !== 'function') { showNudge(panel, refusalText('request', { strings: S })); return; }
            busy = true;
            buttons.forEach((b) => b.setAttribute('aria-busy', 'true'));
            let res = null;
            const extra = opts.show ? [{ show: opts.show }] : [];
            try { res = await run.call(opts.runtime, opts.suspect, item.topic, ...extra); } catch (e) { res = { ok: false, reason: 'request' }; }
            busy = false;
            buttons.forEach((b) => b.removeAttribute('aria-busy'));
            if (!res || res.ok === false) {
                // a failed call ('request') or one already running ('busy') says so; an unknown reason too
                showNudge(panel, refusalText(res?.reason, { strings: S }) || refusalText('request', { strings: S }));
                return;
            }
            usedLocal.add(opts.suspect);
            close(res);
        });
        buttons.push(btn);
        list.appendChild(btn);
    });
    // Owner point 15: the casebook over this choice too; not a choice, so it is not one of `buttons`
    const peek = makeCasebookPeekButton({ doc, w: doc.defaultView || window, className: 'minigame-button breakin-casebook' });
    if (peek) panel.appendChild(peek);
    host.insertBefore(panel, host.firstChild);
    return panel;
}
