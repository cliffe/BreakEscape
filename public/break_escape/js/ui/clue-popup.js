/**
 * The clue achievement popup (personal-quests plan section 7, slice 6a).
 *
 * When the player earns a clue in a deduction case that opts in (`social.deduction.cluePopup: true`), a card slides in
 * under the HUD: the NPC's headshot, the clue's short title and "n/of clues from <NPC>" (the clues of that NPC the player
 * holds now, from the runtime's `clueCard`, over the public slot count). Under the count sits a row of 2px pips, one per
 * slot, filled up to the total. Several clues for one person that arrive while that person's card is still held merge
 * into it and fill its pips. After a short hold it shrinks and flies into the casebook's slot in the kit row, which
 * pulses; with that slot not on screen it flies to the Bag button, else the inventory. Under reduced motion it fades in
 * place and the target still pulses.
 * Several clues at once queue; each card waits for the one before. The queue holds while a minigame or chat is open
 * (the card starts on `minigame_ended`), and a card already held when a panel opens leaves at once. A notify lane too
 * short for the card (hud-lanes sets data-yielded) gets the clue's ordinary "Noted" toast instead. X sends the card away early.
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
const BAG_BUTTON_ID = 'inventory-bag-button';
const FALLBACK_ID = 'inventory-container';

/** "1 clue from Ngozi Okoro", "3 clues from Ngozi Okoro"; with the public slot count: "2/4 clues from Ngozi Okoro". */
export function countLine(total, name, of = null) {
    const n = Number(of) > 0 ? `${total}/${of}` : `${total}`;
    return `${n} ${total === 1 && !(Number(of) > 0) ? 'clue' : 'clues'} from ${name}`;
}

/** The pip count (the public slot count, at most 8) and how many are filled. */
export function pipState(total, of) {
    const n = Math.min(8, Math.max(0, Math.floor(Number(of) || 0)));
    return { n, filled: Math.min(n, Math.max(0, Math.floor(Number(total) || 0))) };
}

const even = (n) => Math.round(n / STEP_PX) * STEP_PX;

/** The whole-pixel flight: from a card rect to a target rect, even offsets so the path moves in steps of 2px. */
export function flightPlan(card, target) {
    const dx = even((target.left + target.width / 2) - (card.left + card.width / 2));
    const dy = even((target.top + target.height / 2) - (card.top + card.height / 2));
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / STEP_PX));
    return { dx, dy, steps, scale: 0.25, w: card.width };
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

    /** Write the count line and the pips; with `step`, a newly filled pip takes a short delay of its own so they fill one by one. */
    function paint(el, info, step, count = el.querySelector('.clue-popup-count'), pips = el.querySelector('.clue-popup-pips')) {
        if (!(Number(info.total) > 0)) return; // a card built with no total has no count or pips to fill
        const text = el.querySelector('.clue-popup-text');
        if (!count && text) { count = doc.createElement('div'); count.className = 'clue-popup-count'; text.appendChild(count); }
        if (!pips && text) { pips = doc.createElement('div'); pips.className = 'clue-popup-pips'; pips.setAttribute('aria-hidden', 'true'); text.appendChild(pips); }
        if (!count || !pips) return;
        count.textContent = countLine(Number(info.total), info.name, info.of);
        const { n, filled } = pipState(info.total, info.of);
        while (pips.children.length < n) { const p = doc.createElement('span'); p.className = 'clue-popup-pip'; pips.appendChild(p); }
        let fresh = 0;
        Array.from(pips.children).forEach((p, i) => {
            const on = i < filled;
            if (on && !p.classList.contains('on')) { p.style.transitionDelay = step ? `${(fresh++) * 100}ms` : '0ms'; p.classList.add('on'); }
        });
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
            text.appendChild(count);
            const pips = doc.createElement('div');
            pips.className = 'clue-popup-pips';
            pips.setAttribute('aria-hidden', 'true');
            text.appendChild(pips);
            paint(el, info, false, count, pips);
        } else if (info.name) {
            const who = doc.createElement('div');
            who.className = 'clue-popup-count';
            who.textContent = info.name;
            text.appendChild(who);
        }
        const x = doc.createElement('button');
        x.type = 'button';
        x.className = 'minigame-close-button clue-popup-x';
        x.setAttribute('aria-label', 'Close');
        x.textContent = 'X';
        x.dataset.pixelX = 'shared';
        x.addEventListener('click', (e) => { e.stopPropagation(); depart(); });
        el.appendChild(frame);
        el.appendChild(text);
        el.appendChild(x);
        return el;
    }

    const hiddenEl = (t) => {
        const cs = w.getComputedStyle ? w.getComputedStyle(t) : null;
        return !!cs && (cs.display === 'none' || cs.visibility === 'hidden');
    };

    /** The held deduction casebook's tray slot, while it is on screen: not hidden, and not scrolled out of the strip. */
    function casebookSlot() {
        const el = (w.inventory?.items || []).find((it) => it?.scenarioData?.type === 'case-file'
            && it.scenarioData.minigameData?.mode === 'deduction');
        const slot = el?.parentElement;
        if (!slot || !slot.isConnected || slot.classList.contains('tray-hidden') || hiddenEl(slot)) return null;
        const r = slot.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return null;
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (x < 0 || y < 0 || x > w.innerWidth || y > w.innerHeight) return null;
        const strip = doc.getElementById(FALLBACK_ID);
        const s = strip?.contains(slot) ? strip.getBoundingClientRect() : null;
        return s && s.width > 0 && (x < s.left || x > s.right) ? null : slot;
    }

    /** The casebook's slot, else the Bag button, else the inventory container, else null. */
    function targetEl() {
        const slot = casebookSlot();
        if (slot) return slot;
        for (const id of [BAG_BUTTON_ID, FALLBACK_ID]) {
            const t = doc.getElementById(id);
            if (t && !hiddenEl(t)) return t;
        }
        return null;
    }

    function pulse(t) {
        if (!t) return;
        t.classList.add('clue-pulse');
        timers.set(() => t.classList.remove('clue-pulse'), PULSE_MS);
    }

    /** The HUD lanes place the layer (the notify lane's first member): ask for a pass when a card comes or goes. */
    const relayout = () => { try { w.__hudLanesStarted?.relayout?.(); } catch (e) { /* no lanes */ } };

    function finish() {
        const c = current;
        current = null;
        if (c?.el?.parentNode) c.el.parentNode.removeChild(c.el);
        relayout();
        next();
    }

    /** Send the current card away: fly to the target, or fade under reduced motion or with no target. */
    function depart() {
        const c = current;
        if (!c || c.leaving) return;
        if (checkYield(c)) return; // the lanes may have dropped it since the last look: toast once, no flight
        c.leaving = true;
        if (c.holdTimer) timers.clear(c.holdTimer);
        if (c.panelTimer) timers.clear(c.panelTimer);
        const target = targetEl();
        if (reduced() || !target) {
            c.el.classList.add('clue-popup-fade');
            timers.set(() => { pulse(target); finish(); }, opts.fadeMs ?? FADE_MS);
            return;
        }
        // Drop the slide-in before measuring, so pressing X mid-slide does not read a moving rect
        c.el.classList.add('clue-popup-fly');
        const from = c.el.getBoundingClientRect();
        const plan = flightPlan(from, target.getBoundingClientRect());
        c.plan = plan;
        // The layer is zoomed with the HUD: rects are screen px, inline lengths are zoomed px (as hud-lanes setPx)
        let z = 1;
        try { z = parseFloat(w.getComputedStyle?.(layer())?.zoom) || 1; } catch (e) { z = 1; }
        if (!(z > 0)) z = 1;
        // Whole-pixel flight: a few stepped frames on the timers, x, y and the card's width all on even pixels
        const frames = Math.max(1, Math.min(plan.steps, Math.round(flight / 50)));
        const wpx = Number(plan.w) > 0 ? plan.w : 0;
        for (let i = 1; i <= frames; i++) {
            timers.set(() => {
                const p = i / frames;
                const x = i === frames ? plan.dx : even(plan.dx * p);
                const y = i === frames ? plan.dy : even(plan.dy * p);
                let sc = 1 - (1 - plan.scale) * p;
                if (i < frames && wpx > 0) sc = Math.max(plan.scale, even(wpx * sc) / wpx);
                c.el.style.transform = `translate(${x / z}px, ${y / z}px) scale(${i === frames ? plan.scale : sc})`;
                c.el.style.opacity = i >= frames - 1 ? '0.2' : '1';
            }, Math.round((flight * i) / frames));
        }
        timers.set(() => { pulse(target); finish(); }, flight);
    }

    /** A minigame (a chat too) is open and not ending: the card would sit over its controls, so it waits. */
    const panelOpen = () => { try { const m = w.MinigameFramework?.currentMinigame; return !!m && !m._ending; } catch (e) { return false; } };
    let retry = null;
    const later = (ms) => { if (retry) return; retry = timers.set(() => { retry = null; next(); }, ms); };

    /** The lane was too short for the card (hud-lanes data-yielded): drop it and raise the clue's ordinary toast. */
    function checkYield(c) {
        if (!c || c !== current || c.leaving || !root || root.dataset.yielded !== '1') return false;
        c.leaving = true; // set first: every later check (the 250 ms look, depart) returns, so the toast fires once
        if (c.holdTimer) timers.clear(c.holdTimer);
        if (c.panelTimer) timers.clear(c.panelTimer);
        const i = c.info || {};
        const named = i.name ? (i.kind === 'cell' && Number(i.total) > 0 ? countLine(Number(i.total), i.name, i.of) : `Clue from ${i.name}`) : '';
        const text = i.title || named;
        let opts2 = {};
        try { const icon = i.fact ? w.deductionRuntime?.clueIcon?.(i.fact) : null; if (icon) opts2 = { icon }; } catch (e) { opts2 = {}; }
        if (text) { try { w.gameAlert?.(text, 'info', 'Noted', 4000, opts2); } catch (e) { /* no toast */ } }
        finish();
        return true;
    }
    // hud-lanes sets data-yielded on a rAF pass, which a slow frame or a hidden tab can delay: look twice, and again when the card departs
    const watchYield = (c) => {
        if (!w.__hudLanesStarted?.relayout) return;
        timers.set(() => checkYield(c), opts.yieldCheckMs ?? 60);
        timers.set(() => checkYield(c), opts.yieldRecheckMs ?? 250);
    };
    /** A panel that opens while the card is held would sit under it: the card leaves as soon as it is seen. */
    const watchPanel = (c) => {
        if (c.panelTimer) timers.clear(c.panelTimer);
        c.panelTimer = timers.set(() => {
            if (c !== current || c.leaving) return;
            if (panelOpen()) { depart(); return; }
            watchPanel(c);
        }, opts.panelWatchMs ?? 150);
    };
    function next() {
        if (current || queue.length === 0) return;
        if (panelOpen()) { later(opts.panelRetryMs ?? 400); return; }
        const info = queue.shift();
        const el = build(info);
        layer().appendChild(el);
        // Hidden until the HUD lanes place it (data-lane set), so it never paints at the CSS fallback spot
        if (w.__hudLanesStarted?.relayout) { const L = layer(); if (!L.dataset.lane) L.style.visibility = 'hidden'; }
        relayout();
        current = { el, info, leaving: false, holdTimer: null };
        current.holdTimer = timers.set(depart, hold);
        watchYield(current);
        watchPanel(current);
    }

    /** Queue one card. */
    function show(info) {
        if (!info) return false;
        // The same person's cards merge: into the card on screen while it is held, else into one waiting
        const same = (a, b) => a && b && a.kind === 'cell' && b.kind === 'cell' && a.suspect === b.suspect;
        if (current && !current.leaving && same(current.info, info)) {
            current.info = { ...current.info, ...info, total: Math.max(Number(current.info.total) || 0, Number(info.total) || 0) };
            current.el.querySelector('.clue-popup-title').textContent = info.title || '';
            paint(current.el, current.info, true);
            relayout(); // a longer title may rewrap and grow the card: the toasts below move with it
            if (current.holdTimer) timers.clear(current.holdTimer);
            current.holdTimer = timers.set(depart, hold);
            watchYield(current);
            return true;
        }
        const waiting = queue.find((q) => same(q, info));
        if (waiting) {
            waiting.total = Math.max(Number(waiting.total) || 0, Number(info.total) || 0);
            waiting.title = info.title;
            return true;
        }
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
        show({ ...card, fact: card.fact || fact, title: typeof d.label === 'string' ? d.label : '' });
    }

    w.eventDispatcher?.on?.('intel_collected', onCollected);
    w.eventDispatcher?.on?.('minigame_ended', () => { if (queue.length && !current) timers.set(next, opts.endedDelayMs ?? 150); });
    const api = {
        show,
        depart,
        pending: () => queue.length + (current ? 1 : 0),
        current: () => current?.el || null
    };
    w.__cluePopupStarted = api;
    return api;
}
