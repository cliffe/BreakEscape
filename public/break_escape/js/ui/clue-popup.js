/**
 * The clue achievement popup (personal-quests plan section 7, slice 6a).
 *
 * When the player earns a clue in a deduction case that opts in (`social.deduction.cluePopup: true`), a card slides in
 * under the HUD: the NPC's headshot, the clue's short title and "n/of clues about <NPC>" (the runtime's `clueCard`: that person's
 * filled boxes over their boxes, as their casebook page counts them). Under the count sits a row of 2px pips, one per
 * box, filled up to the total. Several clues for one person that arrive while that person's card is still held merge
 * into it and fill its pips. After a hold (shorter while another card waits) it shrinks and flies into the casebook's slot in the kit row, which
 * pulses; with that slot not on screen it flies to the Bag button, else the inventory. Under reduced motion it fades in
 * place and the target still pulses.
 * Several clues at once queue; each card waits for the one before. The queue holds while a minigame or chat is open
 * (the card starts on `minigame_ended`); a panel that opens before a card has had its hold takes it down, and it goes back
 * to the front of the queue to show once the panel closes. A notify lane too
 * short for the card (hud-lanes sets data-yielded) gets the clue's ordinary "Noted" toast instead. X sends the card away early.
 *
 * A cell clue with a casebook picture (the runtime's clueCard gives `icon` only under the icon board view) shows it between
 * the headshot and the text, only when the card has a title: it never says more than the text. The picture is drawn at the
 * largest whole number of screen pixels per art pixel that fits the headshot's 64px, never stretched; a "/none" clue gets the
 * board's slash. It stays hidden until it loads, and a picture that fails is dropped, so the card is today's card.
 * It reads nothing but what the player holds: no count of unseen clues, nothing that differs by role. Text is set with
 * `textContent` only. It is started dynamically from hud.js (like casebook-button.js), so no module imports it.
 * Imports npc-headshot.js only.
 */

import { applyHeadshotBox, headshotSourceFor, npcRecordFor, SILHOUETTE_URL } from '../utils/npc-headshot.js';

// Time held before the flight: with FLIGHT_MS the card is up 3.5 s, or 2.5 s when another card is waiting
export const HOLD_MS = 3100;
export const QUEUED_HOLD_MS = 2100;
// A card with this many lines of text, or more, is held this much longer (with or without another card waiting)
export const LONG_CARD_LINES = 6;
export const LONG_EXTRA_MS = 1000;
export const FLIGHT_MS = 400;
export const FADE_MS = 400;
export const PULSE_MS = 240;
export const STEP_PX = 2;
export const PIC_BOX_PX = 64; // the headshot frame's inner size: the picture is never taller than the headshot
export const ICON_DIR = '/break_escape/assets/icons/deduction/';
const ICON_ID = /^[a-z0-9-]+(\/none)?$/;
const BAG_BUTTON_ID = 'inventory-bag-button';
const FALLBACK_ID = 'inventory-container';

/** "1 clue about Ngozi Okoro"; with the casebook's box count: "3/5 clues about Ngozi Okoro", as their casebook page has it. */
export function countLine(total, name, of = null) {
    const n = Number(of) > 0 ? `${total}/${of}` : `${total}`;
    return `${n} ${total === 1 && !(Number(of) > 0) ? 'clue' : 'clues'} about ${name}`;
}

/** The pip count (the casebook's boxes for the person, at most 8) and how many are filled. */
export function pipState(total, of) {
    const n = Math.min(8, Math.max(0, Math.floor(Number(of) || 0)));
    return { n, filled: Math.min(n, Math.max(0, Math.floor(Number(total) || 0))) };
}

/**
 * The size of a clue picture `art` px across, in the layer's CSS px: the largest whole number of screen pixels per art
 * pixel (the layer's zoom times the device pixel ratio) that fits `box` CSS px, at least one. Returns { k, css }.
 */
export function pictureSize(art, zoom = 1, dpr = 1, box = PIC_BOX_PX) {
    const a = Math.max(1, Math.floor(Number(art) || 0));
    const per = (Number(zoom) > 0 ? Number(zoom) : 1) * (Number(dpr) > 0 ? Number(dpr) : 1);
    const k = Math.max(1, Math.floor((box * per + 1e-6) / a));
    return { k, css: (a * k) / per };
}

/** The picture a card shows: a cell's valid icon id, and only with a title to say the same thing. Else null. */
export function pictureOf(info) {
    if (!info || info.kind !== 'cell' || typeof info.icon !== 'string' || !ICON_ID.test(info.icon)) return null;
    return typeof info.title === 'string' && info.title.trim() ? info.icon : null;
}

/** Only told, not proven: a hearsay item, or a clue the casebook pencils (the runtime's clueCard `told`). */
export const toldOf = (info) => info?.kind === 'hearsay' || info?.told === true;
/**
 * The card's heading. `confirmed` (the runtime's clueCard): 'clue' when something the player only had as hearsay is now
 * found, 'note' when a Mythos note is borne out but the clue itself is still only told. A new clue keeps its heading.
 */
export const headingOf = (info) => (info?.confirmed === 'note' ? 'NOTE CONFIRMED' : info?.confirmed ? 'CLUE CONFIRMED'
    : (toldOf(info) ? 'HEARD' : 'NEW CLUE'));
/** The small popup (kind 'again'): a clue held for certain, met again from another source. */
export const AGAIN_HEADING = 'CONFIRMED';
export const AGAIN_LABELS = 2; // clue names written out; the rest are counted
const labelsOf = (i) => (Array.isArray(i?.clueLabels) ? i.clueLabels : [i?.clueLabel]).filter((x) => typeof x === 'string' && x);
/** The second line of the small popup: who it is about and the clue or clues, in the casebook's words. */
export function againLine(info) {
    const all = labelsOf(info);
    const more = all.length > AGAIN_LABELS ? ` +${all.length - AGAIN_LABELS}` : '';
    return [info?.name, `${all.slice(0, AGAIN_LABELS).join(', ')}${more}`].filter((x) => typeof x === 'string' && x).join(': ');
}
const factsOf = (i) => (Array.isArray(i?.facts) ? i.facts : [i?.fact]).filter(Boolean);
/** Two small popups about one person as one. */
const mergedAgain = (a, b) => ({ ...a, facts: [...new Set([...factsOf(a), ...factsOf(b)])], clueLabels: [...new Set([...labelsOf(a), ...labelsOf(b)])] });
/** A card that never merges into another (and no other card merges into it): a confirmed card or the small popup. */
const standsAlone = (info) => !!info && (info.kind === 'again' || !!info.confirmed);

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
    const queuedHold = opts.queuedHoldMs ?? QUEUED_HOLD_MS;
    const flight = opts.flightMs ?? FLIGHT_MS;
    const reduced = () => {
        if (typeof opts.reducedMotion === 'function') return !!opts.reducedMotion();
        try { return !!w.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch (e) { return false; }
    };
    const queue = [];
    let current = null; // { el, info, holdTimer, shortTimer, due, leaving }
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

    /** Screen px per layer CSS px: the layer's zoom (the HUD zoom) times the device pixel ratio. */
    function screenPer() {
        let z = 1;
        try { z = parseFloat(w.getComputedStyle?.(layer())?.zoom) || 1; } catch (e) { z = 1; }
        return { zoom: z > 0 ? z : 1, dpr: Number(w.devicePixelRatio) > 0 ? Number(w.devicePixelRatio) : 1 };
    }

    /** Put the card's clue picture in (or take it out): hidden until it loads at a whole-number scale, dropped if it fails. */
    function setPicture(el, info) {
        const old = el.querySelector('.clue-popup-pic');
        if (old) old.parentNode.removeChild(old);
        const id = pictureOf(info);
        if (!id) return;
        const box = doc.createElement('span');
        box.className = `clue-popup-pic${/\/none$/.test(id) ? ' clue-popup-pic-none' : ''}`;
        box.setAttribute('aria-hidden', 'true');
        box.dataset.icon = id;
        box.hidden = true;
        const img = doc.createElement('img');
        img.className = 'clue-popup-pic-img';
        img.alt = '';
        const slash = /\/none$/.test(id) ? doc.createElement('img') : null;
        if (slash) { slash.className = 'clue-popup-pic-slash'; slash.alt = ''; }
        box.appendChild(img);
        if (slash) box.appendChild(slash);
        if (toldOf(info)) {
            const pencil = doc.createElement('img'); // the casebook's pencil mark on the box
            pencil.className = 'clue-popup-pencil';
            pencil.alt = '';
            pencil.src = '/break_escape/assets/ui/casebook_pencil.png';
            box.appendChild(pencil);
        }
        let done = false;
        const ready = () => {
            if (done || !box.parentNode) return;
            const art = Number(img.naturalWidth) || 0;
            if (!(art > 0)) { fail(); return; }
            done = true;
            const { zoom, dpr } = screenPer();
            const { k } = pictureSize(Math.max(art, Number(img.naturalHeight) || 0), zoom, dpr);
            box.dataset.scale = String(k);
            const px = (n) => `${(n * k) / (zoom * dpr)}px`;
            img.style.width = px(art);
            img.style.height = px(Number(img.naturalHeight) || art);
            if (slash) { slash.style.width = img.style.width; slash.style.height = img.style.height; }
            box.hidden = false;
            relayout();
        };
        const fail = () => {
            done = true;
            if (box.parentNode) { box.parentNode.removeChild(box); relayout(); }
        };
        img.addEventListener('load', ready);
        img.addEventListener('error', fail);
        img.src = `${ICON_DIR}${id.split('/')[0]}.png`;
        if (slash) slash.src = `${ICON_DIR}overlay-none.png`;
        el.insertBefore(box, el.querySelector('.clue-popup-text'));
        if (img.complete && Number(img.naturalWidth) > 0) ready();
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
            if (!on) p.classList.remove('on');
            if (on && !p.classList.contains('on')) { p.style.transitionDelay = step ? `${(fresh++) * 100}ms` : '0ms'; p.classList.add('on'); }
        });
    }

    /** The line saying who or what the clue came from (the runtime's `from`), under the title; none without one. */
    function setFrom(el, info, text = el.querySelector('.clue-popup-text')) {
        let line = el.querySelector('.clue-popup-from') || text.querySelector('.clue-popup-from');
        if (!info.from) { line?.remove(); return; }
        if (!line) {
            line = doc.createElement('div');
            line.className = 'clue-popup-from';
            text.insertBefore(line, text.querySelector('.clue-popup-count'));
        }
        line.textContent = info.from;
    }

    /** The small popup: two lines, no headshot, pips or picture. Text by textContent only. */
    function buildAgain(info) {
        const el = doc.createElement('div');
        el.className = 'clue-popup-card clue-popup-small';
        el.dataset.kind = 'again';
        const text = doc.createElement('div');
        text.className = 'clue-popup-text';
        const head = doc.createElement('div');
        head.className = 'clue-popup-kind';
        head.textContent = AGAIN_HEADING;
        const line = doc.createElement('div');
        line.className = 'clue-popup-title';
        line.textContent = againLine(info) || info.title || '';
        text.appendChild(head);
        text.appendChild(line);
        const x = doc.createElement('button');
        x.type = 'button';
        x.className = 'minigame-close-button clue-popup-x';
        x.setAttribute('aria-label', 'Close');
        x.textContent = 'X';
        x.dataset.pixelX = 'shared';
        x.addEventListener('click', (e) => { e.stopPropagation(); depart(); });
        el.appendChild(text);
        el.appendChild(x);
        return el;
    }

    function build(info) {
        if (info.kind === 'again') return buildAgain(info);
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
        head.textContent = headingOf(info);
        el.classList.toggle('clue-popup-told', toldOf(info));
        el.classList.toggle('clue-popup-confirmed', !!info.confirmed);
        const title = doc.createElement('div');
        title.className = 'clue-popup-title';
        title.textContent = info.title || '';
        text.appendChild(head);
        text.appendChild(title);
        setFrom(el, info, text);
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
        setPicture(el, info);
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
        stopHold(c);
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
        stopHold(c);
        if (c.panelTimer) timers.clear(c.panelTimer);
        const i = c.info || {};
        const named = i.name ? (i.kind === 'cell' && Number(i.total) > 0 ? countLine(Number(i.total), i.name, i.of) : `Clue from ${i.name}`) : '';
        const text = i.kind === 'again' ? (againLine(i) || i.title) : (i.title || named);
        let opts2 = {};
        try { const icon = i.fact ? w.deductionRuntime?.clueIcon?.(i.fact) : null; if (icon) opts2 = { icon }; } catch (e) { opts2 = {}; }
        if (text) { try { w.gameAlert?.(text, 'info', confirmTitle(i), 4000, opts2); } catch (e) { /* no toast */ } }
        finish();
        return true;
    }
    // hud-lanes sets data-yielded on a rAF pass, which a slow frame or a hidden tab can delay: look twice, and again when the card departs
    const watchYield = (c) => {
        if (!w.__hudLanesStarted?.relayout) return;
        timers.set(() => checkYield(c), opts.yieldCheckMs ?? 60);
        timers.set(() => checkYield(c), opts.yieldRecheckMs ?? 250);
    };
    /** A panel cut the card off before its hold ended: take it down and put it first in the queue, to show afterwards. */
    function requeue(c) {
        c.leaving = true;
        stopHold(c);
        if (c.panelTimer) timers.clear(c.panelTimer);
        current = null;
        if (c.el.parentNode) c.el.parentNode.removeChild(c.el);
        queue.unshift(c.info);
        relayout();
        later(opts.panelRetryMs ?? 400);
    }
    /** A panel that opens while the card is held would sit under it: the card comes down as soon as it is seen. */
    const watchPanel = (c) => {
        if (c.panelTimer) timers.clear(c.panelTimer);
        c.panelTimer = timers.set(() => {
            if (c !== current || c.leaving) return;
            if (panelOpen()) { requeue(c); return; }
            watchPanel(c);
        }, opts.panelWatchMs ?? 150);
    };
    /** The hold ran out. A panel opened since the last look cut it short, unless the lane had already dropped the card. */
    function holdOver() {
        const c = current;
        if (!c || c.leaving) return;
        if (panelOpen() && !checkYield(c)) { requeue(c); return; }
        depart();
    }
    function stopHold(c) {
        if (c.holdTimer) timers.clear(c.holdTimer);
        if (c.shortTimer) timers.clear(c.shortTimer);
        c.holdTimer = c.shortTimer = null;
    }
    /** The card's lines of text as laid out (the pips are not text); 0 where nothing is laid out. */
    function textLines(el) {
        let n = 0;
        for (const part of Array.from(el.querySelector('.clue-popup-text')?.children || [])) {
            if (part.classList.contains('clue-popup-pips') || !(part.offsetHeight > 0)) continue;
            const lh = parseFloat(w.getComputedStyle?.(part)?.lineHeight);
            n += lh > 0 ? Math.max(1, Math.round(part.offsetHeight / lh)) : 1;
        }
        return n;
    }
    /** (Re)start a card's hold: the full one, cut to the short one as soon as that has passed with a card waiting. */
    function arm(c) {
        stopHold(c);
        c.due = false;
        const extra = textLines(c.el) >= LONG_CARD_LINES ? LONG_EXTRA_MS : 0;
        // the small popup is held as long as a card with another waiting
        c.holdTimer = timers.set(holdOver, (c.info?.kind === 'again' ? Math.min(hold, queuedHold) : hold) + extra);
        if (queuedHold >= hold) return;
        c.shortTimer = timers.set(() => {
            if (c !== current || c.leaving) return;
            c.due = true;
            if (queue.length) holdOver();
        }, queuedHold + extra);
    }
    /** A waited card counts what the casebook counts now, not what it did when the clue came in. */
    function recount(info) {
        if (info.kind !== 'cell' || !info.fact) return info;
        let now = null;
        try { now = w.deductionRuntime?.clueCard?.(info.fact); } catch (e) { now = null; }
        return now && Number(now.total) > 0 ? { ...info, total: now.total, of: now.of, told: now.told } : info;
    }
    function next() {
        if (current || queue.length === 0) return;
        if (panelOpen()) { later(opts.panelRetryMs ?? 400); return; }
        const info = recount(queue.shift());
        const el = build(info);
        layer().appendChild(el);
        // Hidden until the HUD lanes place it (data-lane set), so it never paints at the CSS fallback spot
        if (w.__hudLanesStarted?.relayout) { const L = layer(); if (!L.dataset.lane) L.style.visibility = 'hidden'; }
        relayout();
        current = { el, info, leaving: false, holdTimer: null };
        arm(current);
        watchYield(current);
        watchPanel(current);
    }

    /** Queue one card. */
    function show(info) {
        if (!info) return false;
        // A confirmed card or small popup for a fact already on screen or waiting is the same notice: said once
        const twin = (a) => a && standsAlone(a) && standsAlone(info) && a.kind === info.kind && !!info.fact && factsOf(a).includes(info.fact);
        if ((current && !current.leaving && twin(current.info)) || queue.some(twin)) return true;
        // Small popups for one person are one popup, on screen or waiting. The one on screen keeps its own time.
        if (info.kind === 'again') {
            const samePerson = (a) => a?.kind === 'again' && !!info.suspect && a.suspect === info.suspect;
            if (current && !current.leaving && samePerson(current.info)) {
                current.info = mergedAgain(current.info, info);
                current.el.querySelector('.clue-popup-title').textContent = againLine(current.info);
                relayout(); // a longer line may wrap: the toasts below move with it
                watchYield(current);
                return true;
            }
            const at = queue.findIndex(samePerson);
            if (at >= 0) { queue[at] = mergedAgain(queue[at], info); return true; }
        }
        // The same person's cards merge: into the card on screen while it is held, else into one waiting. A confirmed card
        // and the small popup never merge either way, so a confirm and a new clue for one person both show.
        const same = (a, b) => a && b && a.kind === 'cell' && b.kind === 'cell' && a.suspect === b.suspect && !standsAlone(a) && !standsAlone(b);
        if (current && !current.leaving && same(current.info, info)) {
            current.info = { ...current.info, ...info, icon: info.icon, from: info.from, told: info.told, total: Number(info.total) || Number(current.info.total) || 0 };
            current.el.querySelector('.clue-popup-title').textContent = info.title || '';
            current.el.querySelector('.clue-popup-kind').textContent = headingOf(current.info);
            current.el.classList.toggle('clue-popup-told', toldOf(current.info));
            setFrom(current.el, current.info);
            paint(current.el, current.info, true);
            setPicture(current.el, current.info); // the picture follows the title to the newest clue
            relayout(); // a longer title may rewrap and grow the card: the toasts below move with it
            arm(current);
            watchYield(current);
            return true;
        }
        const waiting = queue.find((q) => same(q, info));
        if (waiting) {
            waiting.total = Number(info.total) || Number(waiting.total) || 0;
            if (info.of) waiting.of = info.of;
            waiting.title = info.title;
            waiting.icon = info.icon;
            waiting.from = info.from;
            waiting.told = info.told;
            if (info.fact) waiting.fact = info.fact;
            return true;
        }
        queue.push(info);
        next();
        // one more waiting now: a card already past its short hold leaves at once
        if (current?.due && queue.length && !current.leaving) holdOver();
        return true;
    }

    /** The toast title when the card cannot show: "Confirmed" for a confirm, else today's "Noted". */
    function confirmTitle(i) { return i && (i.kind === 'again' || i.confirmed) ? 'Confirmed' : 'Noted'; }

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
