import { displayDashes } from '../../utils/display-dashes.js';
/**
 * test-bridge/minigames.js — the __test.minigame namespace.
 *
 * Minigames in this game are DOM overlays (see minigames/framework/), so
 * "simulate real input" here means dispatching real click / key / input events
 * at the same elements a human clicks. Nothing in this file calls a minigame's
 * methods directly — no `minigame.selectChoice(2)`, no `complete(true)`.
 *
 * State comes from MinigameScene.getTestState(), which every minigame inherits
 * and the busier ones override. Adding a new minigame needs no change here.
 */

import { clickElement, disabledState, typeInto, keyDown, keyUp, sleepFrames, sleep } from './input.js';
import { logAction } from './log.js';
import { activeMinigameSummary } from './state.js';
import { openWorkstationPopup } from '../../utils/overlay-open.js';

function current() {
    return window.MinigameFramework?.currentMinigame || null;
}

/**
 * Whether an element is rendered. offsetParent is null for position:fixed elements, so it
 * hides visible controls such as the X (#minigame-close); checkVisibility (where present)
 * or the client rects do not. visibility:hidden and opacity:0 count as not rendered.
 */
export function isRendered(el) {
    if (!el) return false;
    if (typeof el.checkVisibility === 'function') {
        return el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    }
    return el.getClientRects().length > 0;
}

/**
 * The controls getState().controls lists, as elements, in the same order. The
 * minigame itself owns the list (MinigameScene#getTestControlElements), so
 * clickControl indices cannot drift from getState(). The isRendered filter is
 * only the fallback for a scene without the method.
 */
function controlElements(mg) {
    if (typeof mg.getTestControlElements === 'function') return mg.getTestControlElements();
    return Array.from(mg.container.querySelectorAll(
        'button, [role="button"], a[href], .clickable, input[type="button"], input[type="submit"], .tri-chip, [role="option"], .mail-create-option'
    )).filter(el => isRendered(el));
}

/**
 * The fields getState().fields lists, as elements, in the same order and cap
 * (MinigameScene#getTestFieldElements). Fallback only for a non-scene object.
 */
function fieldElements(mg) {
    if (typeof mg.getTestFieldElements === 'function') return mg.getTestFieldElements();
    return Array.from(mg.container.querySelectorAll(
        'input:not([type="button"]):not([type="submit"]), textarea, select'
    )).filter(el => isRendered(el));
}

/** The same visibility test getState() uses: the scene's isTestVisible, else isRendered. */
function isShown(mg, el) {
    if (typeof mg.isTestVisible === 'function') return mg.isTestVisible(el);
    return isRendered(el);
}

/**
 * A failure result. The `extra` fields are the diagnostic — the choices that
 * were actually on screen, the pattern that missed, what matched ambiguously.
 * A bare reason string is not enough to fix a broken trace, so always pass them.
 */
function fail(reason, extra = {}) {
    return { ok: false, reason, ...extra };
}

/**
 * The failure for a control a player cannot press, or null when it can be pressed.
 * `allowGreyed` lets an aria-disabled control through: some of those answer a tap by saying why
 * they are not ready, and a check of that message has to press them. It never lets a `disabled`
 * control through, because the browser gives a player no click on one.
 */
function refuseDisabled(el, action, { allowGreyed } = {}) {
    const state = disabledState(el);
    if (!state || (state === 'aria-disabled' && allowGreyed)) return null;
    const result = fail('button is disabled', {
        control: (el.innerText || el.value || el.getAttribute?.('aria-label') || el.id || '').trim().slice(0, 120),
        disabledBy: state,
        hint: state === 'disabled'
            ? 'A player cannot press this yet. Do what enables it first.'
            : 'This control is greyed (aria-disabled). Do what enables it first'
                + (allowGreyed === undefined ? '.' : ', or pass { allowGreyed: true } to check what a tap on it says.')
    });
    logAction(`minigame.${action}`, { control: result.control }, result);
    return result;
}

export const minigameBridge = {
    /** Is any minigame overlay open right now? */
    isActive() {
        const mg = current();
        return !!mg && !!mg.gameState?.isActive;
    },

    /** Which one, as { id, type, title, isActive } — or null. */
    which() {
        return activeMinigameSummary();
    },

    /**
     * One-call state for the open minigame. Shape varies by minigame; every
     * one guarantees { available, isActive, isComplete, text, controls, fields }
     * from the base class, plus whatever that minigame adds.
     */
    getState() {
        const mg = current();
        if (!mg) return { available: false, reason: 'no-active-minigame' };
        try {
            const state = mg.getTestState ? mg.getTestState() : { available: false, reason: 'no-getTestState' };
            return { ...activeMinigameSummary(), ...state };
        } catch (err) {
            return { available: false, reason: 'getTestState-threw', error: String(err) };
        }
    },

    /**
     * Click a control by its index in getState().controls, or by label. A disabled control is
     * refused with `button is disabled` (see refuseDisabled for `allowGreyed`).
     */
    async clickControl(indexOrLabel, { allowGreyed = false } = {}) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');
        const buttons = controlElements(mg);
        // Indices shift as a minigame re-renders, so allow a label too — a
        // caller that means "the SUBMIT button" should be able to say so.
        let el;
        if (typeof indexOrLabel === 'number') {
            el = buttons[indexOrLabel];
        } else {
            const needle = String(indexOrLabel).toLowerCase();
            // Exact label first, then a prefix, then a substring, so "Send"
            // does not hit "Use sender's name".
            const text = b => (b.innerText || b.value || '').trim().toLowerCase();
            el = buttons.find(b => text(b) === needle)
                || buttons.find(b => text(b).startsWith(needle))
                || buttons.find(b => text(b).includes(needle));
        }
        const index = buttons.indexOf(el);
        if (!el) {
            return fail(`no-control-matching:${indexOrLabel}`, {
                available: buttons.map((b, i) => ({ index: i, label: (b.innerText || b.value || '').trim() }))
            });
        }
        const refused = refuseDisabled(el, 'clickControl', { allowGreyed });
        if (refused) return refused;
        const label = (el.innerText || el.value || '').trim();
        clickElement(el);
        await sleepFrames(2);
        const result = { ok: true, clicked: label };
        logAction('minigame.clickControl', { index, label }, result);
        return result;
    },

    /**
     * Set a <select> in the open minigame and fire input then change, as a
     * human picking from the list does.
     *
     * `field` is a number (index among getState().fields, as for `type`) or a
     * string matched against the select's id, name, class, aria-label, its
     * <label> text and the text just before it. `option` matches an option
     * value exactly, then its text exactly, then its text by substring.
     * Failures list the selects and options that were there.
     */
    async select(field, option) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');
        const all = fieldElements(mg);
        const labelOf = el => {
            const bits = [el.id, el.name, el.className, el.getAttribute('aria-label')];
            if (el.id) {
                const l = mg.container.querySelector(`label[for="${CSS.escape(el.id)}"]`);
                if (l) bits.push(l.innerText);
            }
            const wrap = el.closest('label');
            if (wrap) bits.push(wrap.innerText);
            const prev = el.previousElementSibling;
            if (prev) bits.push(prev.innerText);
            const parentLabel = el.parentElement?.querySelector('label');
            if (parentLabel) bits.push(parentLabel.innerText);
            return bits.filter(Boolean).join(' | ');
        };
        const selects = all.map((el, index) => ({ el, index })).filter(x => x.el.tagName === 'SELECT');
        const describe = () => selects.map(x => ({ index: x.index, label: labelOf(x.el).slice(0, 80),
            value: x.el.value, options: Array.from(x.el.options).map(o => ({ value: o.value, text: o.text.trim() })) }));
        let el;
        if (typeof field === 'number') {
            el = all[field];
            if (el && el.tagName !== 'SELECT') return fail(`field-${field}-is-not-a-select`, { selects: describe() });
        } else {
            const needle = String(field).toLowerCase();
            const hit = selects.find(x => labelOf(x.el).toLowerCase().includes(needle));
            el = hit?.el;
        }
        if (!el) return fail(`no-select-matching:${field}`, { selects: describe() });
        const opts = Array.from(el.options);
        const want = String(option).toLowerCase();
        const text = o => o.text.trim().toLowerCase();
        const o = opts.find(x => x.value === String(option))
            || opts.find(x => text(x) === want)
            || opts.find(x => text(x).includes(want));
        if (!o) return fail(`no-option-matching:${option}`, { options: opts.map(x => ({ value: x.value, text: x.text.trim() })) });
        el.focus?.();
        el.value = o.value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        await sleepFrames(2);
        const result = { ok: true, value: el.value, text: o.text.trim() };
        logAction('minigame.select', { field, option }, result);
        return result;
    },

    /**
     * Click the first visible control whose label contains `text`. If that control is disabled it
     * is refused with `button is disabled`; a later match is never pressed in its place.
     */
    async clickText(text, { exact = false, allowGreyed = false } = {}) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');
        const needle = String(text).toLowerCase();
        // Not every clickable thing in a minigame is a <button>. Phone contact
        // lists, inventory rows and menu entries are plain divs with click
        // handlers, and omitting them made whole minigames undriveable.
        const el = Array.from(mg.container.querySelectorAll(
            'button, [role="button"], a[href], .clickable, .contact-item, [data-npc-id], li, '
            + '.lf-filter-category, .lf-filter-value-item'   // ops-log viewer's filter picker (divs)
        )).filter(e => isShown(mg, e)).find(e => {
            const label = (e.innerText || e.value || '').trim().toLowerCase();
            return exact ? label === needle : label.includes(needle);
        });
        if (!el) return fail(`no-control-matching:${text}`);
        const refused = refuseDisabled(el, 'clickText', { allowGreyed });
        if (refused) return refused;
        clickElement(el);
        await sleepFrames(2);
        const result = { ok: true, clicked: (el.innerText || '').trim() };
        logAction('minigame.clickText', { text }, result);
        return result;
    },

    /**
     * Ops-log viewer (log-filter minigame): add one filter through its picker, as a player does.
     * `category` is the picker label ("USER", "Source IP", ...; case-insensitive, substring ok),
     * `value` the option to click, or the text to type for a text category (Enter is sent).
     * With no `value` it only opens the category and lists the options it shows. A failure lists
     * the categories or options that were there.
     */
    async pickFilter(category, value) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');
        const text = e => (e.innerText || e.textContent || '').trim();
        const cats = () => Array.from(mg.container.querySelectorAll('.lf-filter-category')).filter(e => isShown(mg, e));
        const addBtn = Array.from(mg.container.querySelectorAll('button, [role="button"], div')).find(e =>
            /^\[?\s*\+\s*add filter/i.test(text(e)) && isShown(mg, e));
        const pressAdd = !cats().length && addBtn;
        const addRefused = pressAdd && refuseDisabled(addBtn, 'pickFilter');
        if (addRefused) return addRefused;
        if (pressAdd) { clickElement(addBtn); await sleepFrames(2); }
        const wantCat = String(category).toLowerCase();
        const catEl = cats().find(e => text(e).toLowerCase() === wantCat) || cats().find(e => text(e).toLowerCase().includes(wantCat));
        if (!catEl) return fail(`no-filter-category-matching:${category}`, { categories: cats().map(text) });
        const catRefused = refuseDisabled(catEl, 'pickFilter');
        if (catRefused) return catRefused;
        if (!catEl.classList.contains('lf-filter-category-open')) { clickElement(catEl); await sleepFrames(2); }
        const items = () => Array.from(mg.container.querySelectorAll('.lf-filter-value-item')).filter(e => isShown(mg, e));
        if (value === undefined) return { ok: true, category: text(catEl), options: items().map(text) };
        const input = mg.container.querySelector('.lf-filter-text-input');
        if (input && !items().length) {
            input.value = String(value);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            await sleepFrames(2);
            const result = { ok: true, category: text(catEl), typed: String(value) };
            logAction('minigame.pickFilter', { category, value }, result);
            return result;
        }
        const wantVal = String(value).toLowerCase();
        const item = items().find(e => text(e).toLowerCase() === wantVal) || items().find(e => text(e).toLowerCase().includes(wantVal));
        if (!item) return fail(`no-filter-value-matching:${value}`, { options: items().map(text) });
        const refused = refuseDisabled(item, 'pickFilter');
        if (refused) return refused;
        const picked = text(item);
        clickElement(item);
        await sleepFrames(2);
        const result = { ok: true, category: text(catEl), picked };
        logAction('minigame.pickFilter', { category, value }, result);
        return result;
    },

    /** Click by CSS selector, scoped to the overlay. A disabled control is refused. */
    async clickSelector(selector, { allowGreyed = false } = {}) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');
        const el = mg.container.querySelector(selector);
        if (!el) return fail(`no-element-matching:${selector}`);
        const refused = refuseDisabled(el, 'clickSelector', { allowGreyed });
        if (refused) return refused;
        clickElement(el);
        await sleepFrames(2);
        const result = { ok: true, selector };
        logAction('minigame.clickSelector', { selector }, result);
        return result;
    },

    /**
     * Type into a field by its index in getState().fields.
     * `submit: true` follows with an Enter keypress on the field, then the submit button if the
     * text is still there. A disabled submit button is left alone and named in `submitDisabled`.
     */
    async type(index, text, { submit = false, clear = true } = {}) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');
        const fields = fieldElements(mg);
        const el = fields[index];
        if (!el) return fail(`no-field-at-index-${index}`);
        if (clear) { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); }
        await typeInto(el, text);
        let submittedVia = null;
        let submitDisabled = null;
        if (submit) {
            el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
            el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
            submittedVia = 'enter';
            await sleepFrames(2);
            // Several minigames — flag stations among them — bind a button and
            // ignore Enter entirely, so submit:true silently did nothing and the
            // caller saw a typed value that was never sent. Click the button too.
            if (mg.container.contains(el) && el.value === text) {
                const btn = Array.from(mg.container.querySelectorAll('button, input[type="submit"], .clickable'))
                    .filter(b => isShown(mg, b))
                    .find(b => /submit|confirm|enter|send|unlock|verify|ok\b/i.test((b.innerText || b.value || '')));
                const btnLabel = btn ? (btn.innerText || btn.value || '').trim() : '';
                if (btn && disabledState(btn)) submitDisabled = btnLabel || 'submit';
                else if (btn) { clickElement(btn); submittedVia = 'button:' + btnLabel; }
            }
        }
        await sleepFrames(2);
        const result = { ok: true, typed: text, submit, submittedVia, ...(submitDisabled ? { submitDisabled } : {}) };
        logAction('minigame.type', { index, text, submit, submittedVia }, result);
        return result;
    },

    /**
     * Take an item from an open container, by name (substring, case-insensitive)
     * or by index into getState().items.
     *
     * Clicks the real element, whichever markup the container uses
     * (`.container-content-item` for bins and safes, `.desktop-icon` for PCs),
     * so a caller never has to know which.
     *
     * Some items open a viewer on top of the container (notes, text files).
     * The result says which happened: `openedViewer` is the id of the minigame
     * now on top, or null if the item just went into the inventory. Closing
     * that viewer returns to the container — see `returnsToContainer`.
     */
    async take(nameOrIndex) {
        // A blind tester sends {"action":"take","name":"..."}; the session harness passes only
        // `args`, so the item arrives undefined. Accept {name|item|index} here and answer a
        // missing item with a reason that says how to call it (eh_lodge blind run, robe).
        if (nameOrIndex && typeof nameOrIndex === 'object') {
            nameOrIndex = nameOrIndex.name ?? nameOrIndex.item ?? nameOrIndex.index;
        }
        if (nameOrIndex === undefined || nameOrIndex === null || nameOrIndex === '') {
            return fail('take-needs-item', { hint: 'Pass the item as args: {"cmd":"mg","action":"take","args":["Officer\'s robe"]} (a name substring, or an index from getState().items).' });
        }
        let mg = current();
        // A viewer just closed and its container is about to reopen (a real 100 ms timer)
        if (!mg && window.pendingContainerReturn) {
            const until = performance.now() + 5000;
            while (!mg && window.pendingContainerReturn && performance.now() < until) { await sleep(20); mg = current(); }
            if (!mg) { await sleep(60); mg = current(); }
        }
        if (!mg) return fail('no-active-minigame');

        const findNodes = (scene) => Array.from(
            scene.container.querySelectorAll('.container-content-item, .desktop-icon')
        ).filter(el => isShown(scene, el));
        let nodes = findNodes(mg);
        if (!nodes.length) {
            // A reopened container shows "Loading contents..." until its fetch returns: wait
            // for the items rather than reporting an empty box. Anything else on top (a note
            // viewer) is a different answer: close it, it returns to the container.
            const containerActive = () => activeMinigameSummary()?.id === 'container';
            const loadingNow = () => { const m = current(); return !!m && m.container.querySelector('.loading') && containerActive(); };
            // The container minigame can be up a few frames before its items are drawn, with no
            // ".loading" marker showing (BLIND_CHECK_3, sc3-favours-declined: a take 56 ms after the
            // container appeared saw an empty box). Give that case a short wait too; a box that stays
            // empty still answers no-takeable-items.
            const sawLoading = !!loadingNow();
            if (sawLoading || containerActive()) {
                const deadline = performance.now() + (sawLoading ? 5000 : 2000);
                while (performance.now() < deadline) {
                    await sleep(50);
                    const m = current();
                    if (m && containerActive()) {
                        nodes = findNodes(m);
                        if (nodes.length) break;
                        if (sawLoading && !m.container.querySelector('.loading')) break;
                    }
                }
            }
            if (!nodes.length) {
                const active = activeMinigameSummary();
                if (active && active.id !== 'container') {
                    return fail('note-open', { active, hint: 'close() the viewer; it returns to the container' });
                }
                return fail('no-takeable-items', { active });
            }
        }
        mg = current() || mg;

        const labelOf = (el) => (el.title || el.alt ||
            el.querySelector('.desktop-icon-label')?.dataset?.fullName ||
            el.querySelector('.desktop-icon-label')?.textContent || '').trim();

        let el;
        if (typeof nameOrIndex === 'number') {
            el = nodes[nameOrIndex];
            if (!el) return fail(`no-item-at-index:${nameOrIndex}`, { items: nodes.map(labelOf) });
        } else {
            const needle = String(nameOrIndex).toLowerCase();
            // Labels are shown with display dashes, so accept the author's " -- " form too.
            const needleShown = displayDashes(needle);
            const matches = nodes.filter(n => { const l = labelOf(n).toLowerCase(); return l.includes(needle) || l.includes(needleShown); });
            if (!matches.length) return fail(`no-item-matching:${nameOrIndex}`, { items: nodes.map(labelOf) });
            if (matches.length > 1) {
                return fail('item-ambiguous', {
                    pattern: String(nameOrIndex), matched: matches.map(labelOf),
                    hint: 'Use a longer substring, or the index from getState().items.'
                });
            }
            el = matches[0];
        }

        const before = activeMinigameSummary()?.id ?? null;
        const name = labelOf(el);
        const refused = refuseDisabled(el, 'take');
        if (refused) return { ...refused, control: name };
        clickElement(el);
        await sleepFrames(4);

        const after = activeMinigameSummary()?.id ?? null;
        const result = {
            ok: true,
            took: name,
            openedViewer: after && after !== before ? after : null,
            // From what is left in the box: the last note of an ordinary container closes to
            // the world, so no return is coming.
            returnsToContainer: !!window.pendingContainerReturn && !(
                window.pendingContainerReturn.itemToTake
                && Array.isArray(window.pendingContainerReturn.contents)
                && window.pendingContainerReturn.contents.length <= 1
                && window.lastNoteClosesToWorld?.({
                    ...window.pendingContainerReturn,
                    contents: window.pendingContainerReturn.contents.filter(c => c !== window.pendingContainerReturn.itemToTake)
                })
            )
        };
        logAction('minigame.take', { nameOrIndex }, result);
        return result;
    },

    /**
     * Send a key to the minigame. Dispatched on document (bubbling to window),
     * which is where minigames bind their keyboard handlers — person-chat uses
     * space to continue and 1-9 to pick a dialogue choice, and the base class
     * uses Escape to close. `shift: true` sets shiftKey on the event (dusting: Shift+arrow
     * is a 12 px step instead of 4 px). A press is down then up, so Space is never held:
     * brush with Enter (toggle) and arrows, see the playtest skill's dusting note.
     */
    async pressKey(key, { holdMs = 60, shift = false } = {}) {
        // A read note or confirm dialog over the game takes Escape from the engine's modal
        // stack (ui/modal-stack.js), minigame or not.
        const overlayEsc = key === 'Escape' && !![...document.querySelectorAll('.game-display-dialog, .game-confirm-dialog')].some(d => !d.closest('[data-call-aside]'));
        if (!current() && !overlayEsc) return fail('no-active-minigame');
        keyDown(key, { shift });
        await sleep(holdMs);
        keyUp(key, { shift });
        await sleepFrames(2);
        const result = { ok: true, key };
        logAction('minigame.pressKey', { key }, result);
        return result;
    },

    /**
     * Click inside a minigame's OWN nested Phaser canvas, in canvas pixels.
     *
     * A few minigames (lockpicking) render into a nested Phaser.Game rather
     * than DOM, so clickText/clickControl have nothing to act on. This
     * dispatches the same real mouse events at that canvas, scaled from its
     * displayed size to its internal resolution — the nested game's own input
     * handlers then run exactly as for a human click.
     *
     * Coordinates come from the minigame's getTestState() (e.g. `keyTarget`),
     * not from guessing pixels.
     */
    async clickCanvas(x, y, { holdMs = 60 } = {}) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');

        const canvas = mg.game?.canvas || mg.container?.querySelector('canvas');
        if (!canvas) return fail('minigame-has-no-canvas');

        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return fail('minigame-canvas-not-visible');

        // Canvas pixels -> viewport coordinates.
        const clientX = rect.left + (x / canvas.width) * rect.width;
        const clientY = rect.top + (y / canvas.height) * rect.height;

        const init = (buttons) => ({
            pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons,
            clientX, clientY, screenX: clientX, screenY: clientY,
            pageX: clientX + window.scrollX, pageY: clientY + window.scrollY,
            bubbles: true, cancelable: true, composed: true
        });

        // Phaser binds mousedown/mouseup, not pointerdown — send both, as
        // clickWorld does for the main canvas.
        canvas.dispatchEvent(new PointerEvent('pointermove', init(0)));
        canvas.dispatchEvent(new MouseEvent('mousemove', init(0)));
        await sleepFrames(1);
        canvas.dispatchEvent(new PointerEvent('pointerdown', init(1)));
        canvas.dispatchEvent(new MouseEvent('mousedown', init(1)));
        await sleep(holdMs);
        canvas.dispatchEvent(new PointerEvent('pointerup', init(0)));
        canvas.dispatchEvent(new MouseEvent('mouseup', init(0)));
        await sleepFrames(2);

        const result = { ok: true, canvas: { x, y }, client: { x: Math.round(clientX), y: Math.round(clientY) } };
        logAction('minigame.clickCanvas', { x, y }, result);
        return result;
    },

    /**
     * Drag a pointer along a path over an element in the overlay, with real
     * pointer events (pointerdown, a pointermove per point, pointerup).
     *
     * `points` are [{x, y}] or [x, y] pairs. For a <canvas> they are in the
     * canvas's own pixels (so a 128x128 work surface takes 0..127); for any
     * other element they are CSS pixels from its top-left. Each point is held
     * for `stepMs` so a minigame that samples on a timer sees the movement.
     * Mouse, touch and pen are all just pointers here: pass `pointerType` to
     * check that a minigame treats them alike.
     */
    async drag(selector, points, { stepMs = 16, pointerType = 'mouse' } = {}) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');
        const el = mg.container.querySelector(selector);
        if (!el) return fail(`no-element-matching:${selector}`);
        const pts = (points || []).map(p => Array.isArray(p) ? { x: p[0], y: p[1] } : p);
        if (pts.length < 2) return fail('drag-needs-at-least-two-points');
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return fail('element-not-visible', { selector });
        const sx = el.tagName === 'CANVAS' && el.width ? rect.width / el.width : 1;
        const sy = el.tagName === 'CANVAS' && el.height ? rect.height / el.height : 1;
        const toClient = (p) => ({ clientX: rect.left + p.x * sx, clientY: rect.top + p.y * sy });
        const init = (p, buttons) => ({
            pointerId: 7, pointerType, isPrimary: true, button: 0, buttons,
            ...toClient(p), bubbles: true, cancelable: true, composed: true
        });
        el.dispatchEvent(new PointerEvent('pointermove', init(pts[0], 0)));
        el.dispatchEvent(new PointerEvent('pointerdown', init(pts[0], 1)));
        await sleep(stepMs);
        for (let i = 1; i < pts.length; i++) {
            el.dispatchEvent(new PointerEvent('pointermove', init(pts[i], 1)));
            await sleep(stepMs);
        }
        el.dispatchEvent(new PointerEvent('pointerup', init(pts[pts.length - 1], 0)));
        await sleepFrames(2);
        const result = { ok: true, selector, points: pts.length, pointerType };
        logAction('minigame.drag', { selector, points: pts.length, stepMs, pointerType }, result);
        return result;
    },

    /**
     * ── THE SECOND DOCUMENTED EXCEPTION ──────────────────────────────────────
     *
     * Complete an open lockpicking minigame in PICK mode, without performing
     * the pick.
     *
     * Why this is allowed, when nothing else in this bridge is: picking is a
     * pure dexterity mechanic. Whether a pin sets is conveyed only by pixels
     * and feel, so an agent cannot perceive it, let alone perform it. It is the
     * one place where "can a machine do this" and "does the game work" come
     * apart entirely — the manual skill is the content, and it is not what a
     * scenario playtest is testing. Compare `moveTo`'s exception: skip the
     * input that cannot be expressed, keep every consequence.
     *
     * What it deliberately does NOT skip:
     *   - The lock must already have opened in pick mode, which means the game
     *     itself already decided this lock is pickable here and now.
     *   - The player must actually be carrying a lockpick kit. That is checked
     *     against inventory using the same test as unlock-system.js, not
     *     assumed from the minigame being open.
     *   - keyMode is refused outright: a key lock is a single clickCanvas on
     *     `keyTarget` and must be driven properly.
     *   - Completion goes through the minigame's own complete(true), which is
     *     exactly what a successful pick calls. So the unlock, the server
     *     notification, rewards, objectives and any watching NPC all run
     *     identically to a real pick.
     *
     * Never widen this into a generic forceComplete()/succeed() for other
     * minigames. Every other minigame in this game is drivable through real
     * input, and a general escape hatch would quietly stop testing them.
     *
     * Report a step cleared this way as PASS (assisted), never a plain PASS:
     * it verifies the unlock consequences, and nothing about the pick itself.
     */
    async completeLockpick({ reason = 'dexterity minigame not machine-playable' } = {}) {
        const mg = current();
        if (!mg) return fail('no-active-minigame');

        // Dev-only, like the rest of the bridge. Belt and braces: the module is
        // never imported in production, but state this locally too.
        if (window.breakEscapeConfig && window.breakEscapeConfig.testBridge !== true) {
            return fail('test-bridge-disabled');
        }

        const state = typeof mg.getTestState === 'function' ? mg.getTestState() : {};
        if (!state.nestedCanvas || typeof mg.keyMode === 'undefined') {
            return fail('not-the-lockpicking-minigame', { active: activeMinigameSummary() });
        }
        if (mg.keyMode) {
            return fail('lock-is-in-key-mode', {
                keyTarget: state.keyTarget,
                hint: 'A key lock is one clickCanvas(keyTarget.x, keyTarget.y) — drive it properly rather than skipping it.'
            });
        }

        // Same possession test as systems/unlock-system.js. If the player is
        // not carrying picks, this lock is not theirs to open.
        const hasLockpick = (window.inventory?.items || []).some(
            item => item?.scenarioData?.type === 'lockpick'
        );
        if (!hasLockpick) {
            return fail('no-lockpick-in-inventory', {
                hint: 'The player is not carrying a lockpick kit, so a real player could not pick this either.'
            });
        }

        // The lock the pick is on, read before the minigame closes and drops its params.
        const lockable = mg.params?.lockable || null;
        const lockIsOpen = () => {
            if (!lockable) return null;
            if (lockable.doorProperties) return lockable.doorProperties.locked === false;
            if (lockable.scenarioData) return lockable.scenarioData.locked === false;
            return lockable.locked === false;
        };

        // The same call a successful pick makes — everything downstream runs.
        mg.complete(true);
        await sleepFrames(3);

        // The unlock is not applied by complete(): the starter's callback first awaits the
        // server's /unlock answer, then unlockTarget runs 100 ms later and clears the lock
        // (unlock-system.js, the lockpicking onComplete). Returning at once let the next
        // command (an `enter` on the door) see the old lock and answer door-locked, and the
        // retry work. Wait for the lock to read open, as a player sees it once the door clicks.
        let unlockApplied = null;
        if (lockable) {
            const deadline = Date.now() + 8000;
            while (!lockIsOpen() && Date.now() < deadline) await sleep(50);
            unlockApplied = !!lockIsOpen();
        }

        const result = {
            ok: true,
            assisted: true,
            lockable: state.lockableName ?? null,
            reason,
            stillOpen: !!current(),
            unlockApplied,
            ...(unlockApplied === false ? {
                hint: 'The pick completed but the lock still reads locked after 8 s (the server refused, or a second step is pending). Check drainLog() before entering.'
            } : {})
        };
        logAction('minigame.completeLockpick', { reason }, result);
        return result;
    },

    /**
     * Close the overlay the way a player does — the × button if present,
     * otherwise the Escape key the base class listens for. Deliberately does
     * NOT call complete()/endMinigame(), so a minigame that refuses to close
     * (disableClose cutscenes) correctly stays open.
     *
     * In an app opened from the attack laptop (.laptop-app-framed) the X closes the whole
     * laptop, so a plain close() presses the frame's back button and the laptop comes back.
     * close({ closeLaptop: true }) presses the X.
     */
    async close({ closeLaptop = false } = {}) {
        // A gameDisplay modal (a read note, the NIS form) is a plain DOM overlay on top of
        // everything, not a minigame: close it the way a player does, with a click on its X.
        // It sits above any minigame, so it goes first; the game's own close logic is untouched.
        // A note set aside for a call (data-call-aside) is hidden: the call is what is open, not the note.
        const liveDisplay = (sel) => [...document.querySelectorAll(sel)].find(e => !e.closest('[data-call-aside]')) || null;
        const displayX = liveDisplay('.game-display-dialog .game-modal-close');
        if (displayX) {
            clickElement(displayX);
            await sleepFrames(2);
            const stillOpen = !!liveDisplay('.game-display-dialog');
            const result = {
                ok: !stillOpen,
                closed: 'game-display',
                stillOpen,
                ...(stillOpen ? { reason: 'game-display-did-not-close' } : {}),
                nowActive: activeMinigameSummary()?.id ?? null,
                returnedToContainer: false
            };
            logAction('minigame.close', { popup: 'game-display' }, result);
            return result;
        }
        const mg = current();
        if (!mg) {
            // The CyberChef and lab-sheet popups are plain DOM popups, not minigames: close them
            // through their own close functions, which re-enable input and drain barks and calls.
            const popup = openWorkstationPopup();
            const closeFn = popup === 'laptop' ? window.closeLaptop : popup === 'lab' ? window.closeLabWorkstation : null;
            if (!closeFn) return fail('no-active-minigame');
            closeFn();
            await sleepFrames(2);
            const result = { ok: true, closed: popup, stillOpen: openWorkstationPopup() !== null, nowActive: null, returnedToContainer: false };
            logAction('minigame.close', { popup }, result);
            return result;
        }
        // The reopen isn't next-frame: notes/text-file/phone viewers reopen
        // their parent container via a real `setTimeout(..., 100)` in their
        // own onComplete (see notes-minigame.js), fired from the CLOSE flow,
        // not from a rendered frame. window.pendingContainerReturn being set
        // now is the signal a reopen is coming, so wait on wall-clock time
        // for it rather than a fixed frame count that can — and, confirmed
        // in an m01 playtest run, did — read `returnedToContainer:false`
        // while the container was mid-reopen and showed up active on the
        // very next unrelated getState() a moment later.
        const framed = !!mg.container.classList?.contains('laptop-app-framed');
        const wholeLaptop = framed && closeLaptop;
        const willReturnToContainer = !wholeLaptop && !!window.pendingContainerReturn;
        const closeBtn = mg.container.querySelector(framed && !closeLaptop
            ? '.laptop-frame-back' : '.minigame-close-button');
        if (closeBtn && isShown(mg, closeBtn)) {
            const refused = refuseDisabled(closeBtn, 'close');
            if (refused) return refused;
            clickElement(closeBtn);
        } else {
            keyDown('Escape');
            await sleep(50);
            keyUp('Escape');
        }
        await sleepFrames(6);
        // If the close finished on the first Escape and a second one reached the world, the game
        // menu opens over the canvas: resume it so the next input is not swallowed.
        const strayMenu = document.querySelector('#game-menu-overlay.visible');
        const strayResume = strayMenu && strayMenu.querySelector('.game-menu-resume');
        if (strayResume) { clickElement(strayResume); await sleepFrames(4); }
        if (willReturnToContainer) {
            // The container is back when it is active and its contents have loaded (it shows
            // "Loading contents..." until its fetch returns)
            const deadline = performance.now() + 5000;
            while (performance.now() < deadline) {
                const summary = activeMinigameSummary();
                const m = current();
                if (summary?.id === 'container' && m && !m.container.querySelector('.loading')) break;
                // Nothing pending and nothing open: the last note closed to the world
                if (!window.pendingContainerReturn && !summary && !m) break;
                await sleep(20);
            }
        }
        const now = activeMinigameSummary();
        const result = {
            ok: true,
            stillOpen: !!current(),
            // Closing a viewer opened from a container lands back IN that
            // container rather than the overworld. Say so explicitly.
            nowActive: now?.id ?? null,
            returnedToContainer: !!now && now.id === 'container'
        };
        logAction('minigame.close', {}, result);
        return result;
    },

    // ── Dialogue convenience ────────────────────────────────────────────────
    // person-chat is by far the most-driven minigame, so its actions get
    // first-class names. All of them are plain key/click dispatches, exactly
    // what a player would press.

    /** Advance dialogue one line (spacebar, as the UI hint says). */
    async continue_() {
        return this.pressKey(' ');
    },

    /**
     * Pick a dialogue choice.
     *
     *   choose(2)                          — by 1-based on-screen number
     *   choose("^I'm the security")        — by regular expression (preferred)
     *
     * Prefer the pattern form in recorded traces. An index silently selects a
     * different line when the Ink is edited or when a conditional option
     * appears above it; a pattern turns that same edit into a loud, specific
     * failure naming the choices that were actually on screen.
     */
    async choose(selector, opts) {
        if (typeof selector === 'number') return this.chooseIndex(selector);
        return this.chooseMatching(selector, opts);
    },

    /** Pick by 1-based on-screen number. Fragile across dialogue edits. */
    async chooseIndex(n) {
        const choices = this.getState()?.dialogue?.choices || [];
        if (!choices.length) return fail('no-choices-visible');
        if (n < 1 || n > choices.length) {
            return fail(`choice-out-of-range:${n}/${choices.length}`, {
                choices: choices.map(c => `${c.number}. ${c.text}`)
            });
        }
        return this._pick(n - 1, choices);
    },

    /**
     * Pick the one choice whose text matches `pattern` (a regular expression,
     * case-insensitive by default).
     *
     * Deliberately strict in both directions:
     *   - no match      → fails, listing the choices that WERE on screen
     *   - several match → fails as ambiguous, rather than taking the first
     *
     * The second case matters as much as the first: a pattern that starts
     * matching two options after a rewrite would otherwise pick one silently,
     * which is exactly the wrong-path bug the pattern form exists to prevent.
     * Pass `{ allowMultiple: true }` to take the first match on purpose.
     *
     * Choice text is normalised before matching — leading "1." labels stripped,
     * whitespace collapsed, and typographic quotes/dashes/ellipses folded to
     * ASCII. That absorbs cosmetic churn from editors without hiding an actual
     * rewrite, which still fails.
     */
    async chooseMatching(pattern, { flags = 'i', allowMultiple = false } = {}) {
        const choices = this.getState()?.dialogue?.choices || [];
        if (!choices.length) return fail('no-choices-visible');

        let re;
        try {
            re = pattern instanceof RegExp ? pattern : new RegExp(String(pattern), flags);
        } catch (err) {
            return fail('bad-pattern', { pattern: String(pattern), error: String(err) });
        }

        const onScreen = choices.map(c => `${c.number}. ${c.text}`);
        const matches = choices.filter(c => re.test(normaliseChoiceText(c.text)));

        if (!matches.length) {
            return fail('choice-no-match', {
                pattern: String(re), choices: onScreen,
                hint: 'The dialogue may have been rewritten. Update the pattern, or fix the Ink if the option should still exist.'
            });
        }
        if (matches.length > 1 && !allowMultiple) {
            return fail('choice-ambiguous', {
                pattern: String(re),
                matched: matches.map(c => `${c.number}. ${c.text}`),
                choices: onScreen,
                hint: 'Tighten the pattern (anchor it with ^), or pass { allowMultiple: true } if taking the first is intended.'
            });
        }

        const chosen = matches[0];
        const result = await this._pick(chosen.index, choices);
        return result.ok
            ? { ...result, matchedPattern: String(re), chose: chosen.text, number: chosen.number }
            : result;
    },

    /**
     * Dispatch the actual selection. Number keys 1-9 are the documented
     * shortcut and cover almost every case; beyond nine there is no key, so
     * click the button element instead — still a real click on the real
     * control, not a call into the minigame.
     */
    async _pick(index, choices) {
        // The ending question takes the keys and holds the choice: report it, do not press into it.
        // (state.js endingCheckOverlayUi reports it in getState().blockingUi.)
        if (typeof document !== 'undefined' && document.getElementById('ending-check-overlay')) {
            return fail('ending-check-overlay-up', {
                hint: 'The end-of-mission question is up over the chat and holds this choice. Answer it with '
                    + '__test.dismissBlockingUi("End the mission now") to take the choice, or "Keep going" to leave the choices as they were.'
            });
        }
        if (index < 9) return this.pressKey(String(index + 1));
        const mg = current();
        const buttons = mg?.ui?.getChoiceButtons?.() || [];
        const el = buttons[index];
        if (!el) return fail(`no-choice-button-at-index:${index}`, { count: choices.length });
        const refused = refuseDisabled(el, 'choose');
        if (refused) return refused;
        clickElement(el);
        await sleepFrames(2);
        return { ok: true, index };
    },

    /**
     * Assert the current speaker line matches `pattern`, without acting.
     * Use it in a recorded trace to catch a rewrite that changes what an NPC
     * says while leaving the choice list intact.
     */
    matchDialogue(pattern, { flags = 'i' } = {}) {
        const d = this.getState()?.dialogue;
        if (!d) return fail('no-dialogue');
        let re;
        try {
            re = pattern instanceof RegExp ? pattern : new RegExp(String(pattern), flags);
        } catch (err) {
            return fail('bad-pattern', { pattern: String(pattern), error: String(err) });
        }
        const text = normaliseChoiceText(d.text);
        return re.test(text)
            ? { ok: true, matchedPattern: String(re), speaker: d.speaker }
            : fail('dialogue-no-match', { pattern: String(re), speaker: d.speaker, text: d.text });
    }
};

/**
 * Fold cosmetic variation so a pattern doesn't break on an editor's smart
 * quotes, while a genuine rewrite still fails to match.
 */
function normaliseChoiceText(text) {
    return String(text || '')
        .replace(/^\s*\d+[.)]\s*/, '')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\u2026/g, '...')
        .replace(/\s+/g, ' ')
        .trim();
}
