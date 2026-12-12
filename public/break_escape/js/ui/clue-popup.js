/**
 * The clue achievement popup (personal-quests plan section 7, slice 6a).
 *
 * When the player earns a clue in a deduction case that opts in (`social.deduction.cluePopup: true`), a card slides in
 * under the HUD: the NPC's headshot, the clue's short title and "N clues from <NPC>" (the clues of that NPC the player
 * holds now, from the runtime's `clueCard`). After a short hold it shrinks and flies into the casebook button, which
 * pulses; with no casebook button it flies to the inventory. Under reduced motion it fades in place and the button
 * still pulses. Several clues at once queue; each card waits for the one before. X sends the card away early.
 *
 * It reads nothing but what the player holds: no count of unseen clues, nothing that differs by role. Text is set with
 * `textContent` only. It is started dynamically from hud.js (like casebook-button.js), so no module imports it.
 * Imports npc-headshot.js only.
 */

import { applyHeadshotBox, headshotSourceFor, npcRecordFor, SILHOUETTE_URL } from '../utils/npc-headshot.js';

export const HOLD_MS = 1600;
export const FLIGHT_MS = 400;
export const FADE_MS = 400;
export const PULSE_MS = 240;
export const STEP_PX = 2;
const CASEBOOK_ID = 'hud-casebook-button';
const FALLBACK_ID = 'inventory-container';

/** "1 clue from Ngozi Okoro", "3 clues from Ngozi Okoro". */
export function countLine(total, name) {
    return `${total} ${total === 1 ? 'clue' : 'clues'} from ${name}`;
}

/** The whole-pixel flight: from a card rect to a target rect, even offsets so the path moves in steps of 2px. */
export function flightPlan(card, target) {
    const even = (n) => Math.round(n / STEP_PX) * STEP_PX;
    const dx = even((target.left + target.width / 2) - (card.left + card.width / 2));
    const dy = even((target.top + target.height / 2) - (card.top + card.height / 2));
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / STEP_PX));
    return { dx, dy, steps, scale: 0.25 };
}

export function startCluePopup(doc = document, w = window, opts = {}) {
    if (w.__cluePopupStarted) return w.__cluePopupStarted;
    const timers = opts.timers || { set: (fn, ms) => w.setTimeout(fn, ms), clear: (id) => w.clearTimeout(id) };
    const hold = opts.holdMs ?? HOLD_MS;
    const flight = opts.flightMs ?? FLIGHT_MS;
    const reduced = () => {
        if (typeof opts.reducedMotion === 'function') return !!opts.reducedMotion();
        try { return !!w.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch (e) { return false; }
    };
    const queue = [];
    let current = null; // { el, holdTimer, leaving }
    let root = null;

    function layer() {
        if (root && root.parentNode) return root;
        root = doc.createElement('div');
        root.id = 'clue-popup-layer';
        root.setAttribute('role', 'status');
        root.setAttribute('aria-live', 'polite');
        doc.body.appendChild(root);
        return root;
    }

    function headshotBox(info) {
        const box = doc.createElement('span');
        box.className = 'clue-popup-head';
        box.setAttribute('aria-hidden', 'true');
        const silhouette = () => { box.hidden = false; box.style.backgroundImage = `url("${SILHOUETTE_URL}")`; box.dataset.frame = 'silhouette'; };
        const record = npcRecordFor({ npcId: info.npcId }, w.npcManager);
        if (!record) { silhouette(); return box; }
        applyHeadshotBox(box, headshotSourceFor({}, record), { ImageCtor: w.Image, onResult: (r) => { if (!r) silhouette(); } });
        return box;
    }

    function build(info) {
        const el = doc.createElement('div');
        el.className = 'clue-popup-card';
        el.dataset.kind = info.kind;
        const frame = doc.createElement('span');
        frame.className = 'clue-popup-frame';
        frame.appendChild(headshotBox(info));
        const text = doc.createElement('div');
        text.className = 'clue-popup-text';
        const head = doc.createElement('div');
        head.className = 'clue-popup-kind';
        head.textContent = info.kind === 'hearsay' ? 'HEARD' : 'NEW CLUE';
        const title = doc.createElement('div');
        title.className = 'clue-popup-title';
        title.textContent = info.title || '';
        text.appendChild(head);
        text.appendChild(title);
        if (info.kind === 'cell' && Number(info.total) > 0) {
            const count = doc.createElement('div');
            count.className = 'clue-popup-count';
            count.textContent = countLine(Number(info.total), info.name);
            text.appendChild(count);
        } else if (info.name) {
            const who = doc.createElement('div');
            who.className = 'clue-popup-count';
            who.textContent = info.name;
            text.appendChild(who);
        }
        const x = doc.createElement('button');
        x.type = 'button';
        x.className = 'clue-popup-x';
        x.setAttribute('aria-label', 'Close');
        x.textContent = 'X';
        x.addEventListener('click', (e) => { e.stopPropagation(); depart(); });
        el.appendChild(frame);
        el.appendChild(text);
        el.appendChild(x);
        return el;
    }

    /** The visible casebook button, else the inventory container, else null. */
    function targetEl() {
        for (const id of [CASEBOOK_ID, FALLBACK_ID]) {
            const t = doc.getElementById(id);
            if (!t) continue;
            const cs = w.getComputedStyle ? w.getComputedStyle(t) : null;
            if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) continue;
            return t;
        }
        return null;
    }

    function pulse(t) {
        if (!t) return;
        t.classList.add('clue-pulse');
        timers.set(() => t.classList.remove('clue-pulse'), PULSE_MS);
    }

    function finish() {
        const c = current;
        current = null;
        if (c?.el?.parentNode) c.el.parentNode.removeChild(c.el);
        next();
    }

    /** Send the current card away: fly to the target, or fade under reduced motion or with no target. */
    function depart() {
        const c = current;
        if (!c || c.leaving) return;
        c.leaving = true;
        if (c.holdTimer) timers.clear(c.holdTimer);
        const target = targetEl();
        if (reduced() || !target) {
            c.el.classList.add('clue-popup-fade');
            timers.set(() => { pulse(target); finish(); }, opts.fadeMs ?? FADE_MS);
            return;
        }
        const plan = flightPlan(c.el.getBoundingClientRect(), target.getBoundingClientRect());
        c.plan = plan;
        c.el.classList.add('clue-popup-fly');
        c.el.style.transition = `transform ${flight}ms steps(${plan.steps}, end), opacity ${flight}ms steps(4, end)`;
        c.el.style.transform = `translate(${plan.dx}px, ${plan.dy}px) scale(${plan.scale})`;
        c.el.style.opacity = '0.2';
        timers.set(() => { pulse(target); finish(); }, flight);
    }

    function next() {
        if (current || queue.length === 0) return;
        const info = queue.shift();
        const el = build(info);
        layer().appendChild(el);
        current = { el, leaving: false, holdTimer: null };
        current.holdTimer = timers.set(depart, hold);
    }

    /** Queue one card. */
    function show(info) {
        if (!info) return false;
        queue.push(info);
        next();
        return true;
    }

    function onCollected(ev) {
        const d = ev?.data || ev || {};
        const fact = d.fact || d.id;
        if (!fact || d.source === 'deduction_restore') return;
        const card = w.deductionRuntime?.clueCard?.(fact);
        if (!card) return;
        show({ ...card, title: typeof d.label === 'string' ? d.label : '' });
    }

    w.eventDispatcher?.on?.('intel_collected', onCollected);
    const api = {
        show,
        depart,
        pending: () => queue.length + (current ? 1 : 0),
        current: () => current?.el || null
    };
    w.__cluePopupStarted = api;
    return api;
}
