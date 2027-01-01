/**
 * The Mythos HUD button: in the row with Block and Punch, only in a mission whose
 * networkView.assistant is set (systems/mythos-run.js mythosConfig()).
 */
import { setHudLabel, clearHudLabel } from './info-label.js';
import { installMythosCast } from '../systems/mythos-cast.js';

export const MYTHOS_BUTTON_ID = 'hud-mythos-button';
const REFRESH_MS = 500;

/** `key` names the M key (player.js), left out where there is no keyboard. */
export const buttonLabel = (cfg, key = false) => `${cfg.name}${key ? ' — M' : ''}, ${cfg.tokens} tokens left`;

/** False only when the pointer is coarse and there is no fine one: a phone or a tablet. */
const hasKeyboard = (w) => !(w.matchMedia?.('(pointer: coarse)')?.matches && !w.matchMedia('(any-pointer: fine)')?.matches);
/** Null, and nothing on the page, when the mission has no assistant. */
export function startMythosButton({ api, scene = null, doc = document, w = window }) {
    const cfg = api?.mythosConfig?.();
    if (!cfg || doc.getElementById(MYTHOS_BUTTON_ID)) return null;

    let box = doc.getElementById('combat-buttons');
    if (!box) {   // a mission with no fighting has no row yet
        box = doc.createElement('div');
        box.id = 'combat-buttons';
        doc.body.appendChild(box);
    }
    const btn = doc.createElement('div');
    btn.id = MYTHOS_BUTTON_ID;
    btn.className = 'combat-button';
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.setAttribute('aria-pressed', 'false');
    const keys = hasKeyboard(w);
    if (keys) btn.setAttribute('aria-keyshortcuts', 'M');
    const part = (cls) => {
        const el = doc.createElement('span');
        el.className = cls;
        el.setAttribute('aria-hidden', 'true');
        btn.appendChild(el);
        return el;
    };
    part('combat-button-icon');
    part('combat-button-label').textContent = cfg.name;
    box.insertBefore(btn, box.firstChild);   // left of Block, so Block and Punch stay put

    const cast = installMythosCast({
        api, w, doc, scene,
        onChange: (on) => {
            btn.setAttribute('aria-pressed', String(on));
            btn.classList.toggle('armed', on);
        }
    });

    function refresh() {
        const now = api.mythosConfig();
        if (!now) return;
        const label = buttonLabel(now, keys);
        if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
        // The token bar by the portrait (health-ui.js); it may be built after this button
        const meter = api.mythosMeter?.();
        if (meter) w.healthUI?.setTokens?.(meter);
    }
    refresh();
    const timer = w.setInterval(refresh, REFRESH_MS);

    // The one press, for the button and for M
    const press = () => {
        if (w.MinigameFramework?.currentMinigame || w.playerHealth?.isKO?.() === true) return;
        if (w.getTutorialManager?.()?.isPromptShowing?.()) return;   // "Quick tutorial?" is being asked
        cast.toggle();
    };
    w.mythosSwitch = { press };
    btn.addEventListener('mousedown', (e) => e.preventDefault());   // no focus left behind for Space
    btn.addEventListener('click', (e) => { e.stopPropagation(); press(); });
    btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(); }
    });
    // A tap shows the caption over the room, and the next press is the cast: it must not be caught
    btn.addEventListener('mouseenter', () => setHudLabel(btn.getAttribute('aria-label'), { passThrough: true }));
    btn.addEventListener('mouseleave', () => clearHudLabel());

    return { button: btn, cast, refresh, destroy() { delete w.mythosSwitch; w.clearInterval(timer); cast.destroy(); btn.remove(); } };
}
