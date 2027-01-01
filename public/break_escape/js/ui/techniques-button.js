/**
 * Techniques HUD button: opens the Techniques page from anywhere, with or without a laptop. Its badge
 * counts the held technique cards not yet looked at (systems/laptop-badges.js). Shown while a card
 * is held or a technique has been heard named, so a mission with neither has no button. Nothing is stored here.
 *
 * Imports only info-label.js, the forced-minigame guard and the heard-of store (which it starts).
 */

import { setHudLabel, clearHudLabel } from './info-label.js';
import { inventoryBlockedByForcedMinigame } from '../systems/forced-minigame-guard.js';
import { startHeardTechniques } from '../systems/heard-techniques.js';

export const TECHNIQUES_BUTTON_ID = 'hud-techniques-button';
const ANCHOR_ID = 'music-widget-btn-anchor';

const heldCards = (w) => (Array.isArray(w.inventory?.items) ? w.inventory.items : [])
    .filter((el) => el?.scenarioData?.type === 'technique_card');

/** Its own picture (a mask and a speech bubble), not the card's QR-style face: objects/, 32x32, shown at 2x. */
export const ICON_FILE = 'technique_social.png';

const labelFor = (count) => (count > 0 ? `Techniques: ${count} new` : 'Techniques');

export function startTechniquesButton(doc = document, w = window) {
    if (w.__techniquesButtonStarted) return w.__techniquesButtonStarted;
    let btn = null;
    let badge = null;
    let scheduled = false;
    let count = 0;

    function open() {
        if (inventoryBlockedByForcedMinigame()) return;
        if (w.MinigameFramework?.currentMinigame) return;
        w.laptopNotebook?.open({ from: 'hud' });
    }

    function build() {
        const el = doc.createElement('div');
        el.id = TECHNIQUES_BUTTON_ID;
        el.className = 'vm-controls-hud-btn';
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        const assetsPath = w.breakEscapeConfig?.assetsPath || '/break_escape/assets';
        el.innerHTML = '<img class="hud-techniques-icon" alt="" aria-hidden="true">'
            + '<span class="tray-badge" style="display:none"></span>';
        el.querySelector('img').setAttribute('src', `${assetsPath}/objects/${ICON_FILE}`);
        badge = el.querySelector('.tray-badge');
        el.addEventListener('mouseenter', () => setHudLabel(labelFor(count)));
        el.addEventListener('mouseleave', () => clearHudLabel());
        // A pointer press must not leave focus here: the next Space (the jump key) would reopen the page
        el.addEventListener('mousedown', (e) => e.preventDefault());
        el.addEventListener('click', (e) => { e.stopPropagation(); open(); });
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); open(); }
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
        const cards = heldCards(w);
        const keys = cards.map((el) => el.scenarioData.technique_card || el.scenarioData.id);
        if (!cards.length && !w.heardTechniques?.list(keys).length) {
            btn?.remove();
            return;
        }
        const anchor = doc.getElementById(ANCHOR_ID);
        if (!anchor) return;   // the next refresh mounts it
        if (!btn) btn = build();
        if (btn.parentNode !== anchor) mount(anchor);
        const unread = new Set(w.laptopBadges?.unread?.(w) || []);
        count = cards.filter((el) => unread.has(el.scenarioData.id)).length;
        badge.textContent = count > 9 ? '9+' : String(count);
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
        for (const name of ['inventory_changed', 'laptop_badges_changed', 'minigame_ended', 'game_loaded', 'techniques_heard']) d.on(name, schedule);
    }
    startHeardTechniques(w);
    refresh();
    w.techniquesButton = { open, refresh };
    w.__techniquesButtonStarted = w.techniquesButton;
    return w.__techniquesButtonStarted;
}
