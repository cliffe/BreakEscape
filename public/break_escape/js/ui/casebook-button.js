/**
 * Casebook HUD button: opens the carried deduction casebook from any room and shows how many held clues
 * the board has not yet shown ("new"). Nothing is stored here: the count is read from the deduction
 * runtime (held intel globals against the ded_seen:* globals), so a reload restores it.
 *
 * Shown only while the player holds a case-file item whose minigameData.mode is 'deduction' and the
 * deduction runtime is installed. Imports only info-label.js and the forced-minigame guard.
 */

import { setHudLabel, clearHudLabel } from './info-label.js';
import { inventoryBlockedByForcedMinigame } from '../systems/forced-minigame-guard.js';

const BUTTON_ID = 'hud-casebook-button';
const ANCHOR_ID = 'music-widget-btn-anchor';

/** The first held case-file item that opens the deduction board, or null. */
export function heldCasebook(w = window) {
    const items = w.inventory?.items;
    if (!Array.isArray(items)) return null;
    return items.find((el) => el?.scenarioData?.type === 'case-file'
        && el.scenarioData.minigameData?.mode === 'deduction') || null;
}

export function badgeText(count) {
    return count > 9 ? '9+' : String(count);
}

function labelFor(count) {
    return count > 0 ? `Casebook: ${count} new` : 'Casebook';
}

export function startCasebookButton(doc = document, w = window) {
    if (w.__casebookButtonStarted) return w.__casebookButtonStarted;
    let btn = null;
    let badge = null;
    let scheduled = false;
    let count = 0;

    function build() {
        const el = doc.createElement('div');
        el.id = BUTTON_ID;
        el.className = 'vm-controls-hud-btn';
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        const assetsPath = w.breakEscapeConfig?.assetsPath || '/break_escape/assets';
        el.innerHTML = `<img class="hud-casebook-icon" src="${assetsPath}/objects/casebook.png" alt="" aria-hidden="true">`
            + '<span class="tray-badge" style="display:none"></span>';
        badge = el.querySelector('.tray-badge');
        el.addEventListener('mouseenter', () => setHudLabel(labelFor(count)));
        el.addEventListener('mouseleave', () => clearHudLabel());
        const open = (e) => {
            e.stopPropagation();
            if (inventoryBlockedByForcedMinigame()) return;
            if (w.MinigameFramework?.currentMinigame) return;
            const held = heldCasebook(w);
            if (held) w.handleObjectInteraction?.(held);
        };
        // A pointer click must not leave focus here: the minigame manager hands focus back to the opener on
        // close, and a focused button would turn the next Space or Enter (the jump key) into a reopen.
        el.addEventListener('mousedown', (e) => e.preventDefault());
        el.addEventListener('click', open);
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); }
        });
        return el;
    }

    function mount(anchor) {
        const menu = doc.getElementById('hud-menu-button');
        if (menu && menu.parentNode === anchor) anchor.insertBefore(btn, menu);
        else anchor.appendChild(btn);
    }

    function refresh() {
        scheduled = false;
        const shown = !!heldCasebook(w) && !!w.deductionRuntime;
        if (!shown) {
            if (btn?.parentNode) btn.parentNode.removeChild(btn);
            return;
        }
        const anchor = doc.getElementById(ANCHOR_ID);
        if (!anchor) return;   // the next refresh mounts it
        if (!btn) btn = build();
        if (btn.parentNode !== anchor) mount(anchor);
        count = Number(w.deductionRuntime.unseenCount?.() || 0);
        badge.textContent = badgeText(count);
        badge.style.display = count > 0 ? '' : 'none';
        btn.setAttribute('aria-label', labelFor(count));
    }

    /** Batched to one refresh per tick. */
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        Promise.resolve().then(refresh);
    }

    const d = w.eventDispatcher;
    if (d?.on) {
        for (const name of ['global_variable_changed:se_intel_*', 'global_variable_changed:ded_seen:*',
            'minigame_ended', 'game_loaded', 'inventory_changed']) d.on(name, schedule);
    }
    refresh();
    try { w.deductionRuntime?.loadSettled?.().then(refresh, () => {}); } catch (e) { /* the next event refreshes */ }
    w.__casebookButtonStarted = { refresh, schedule };
    return w.__casebookButtonStarted;
}
