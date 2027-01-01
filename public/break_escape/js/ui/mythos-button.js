/**
 * The Mythos HUD button: in the row with Block and Punch, only in a mission whose
 * networkView.assistant is set (systems/mythos-run.js mythosConfig()).
 */
import { setHudLabel, clearHudLabel } from './info-label.js';
import { installMythosCast } from '../systems/mythos-cast.js';

export const MYTHOS_BUTTON_ID = 'hud-mythos-button';
const REFRESH_MS = 500;

export const buttonLabel = (cfg) => `${cfg.name}, ${cfg.tokens} tokens left`;
/** The badge: whole numbers only, thousands as "12k" (rounded down, so it never overstates). */
export const badgeText = (n) => (n >= 1000 ? `${Math.floor(n / 1000)}k` : String(Math.max(0, n)));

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
    const part = (cls) => {
        const el = doc.createElement('span');
        el.className = cls;
        el.setAttribute('aria-hidden', 'true');
        btn.appendChild(el);
        return el;
    };
    part('combat-button-icon');
    const badge = part('mythos-tokens');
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
        const label = buttonLabel(now);
        if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
        const text = badgeText(now.tokens);
        if (badge.textContent !== text) badge.textContent = text;
    }
    refresh();
    const timer = w.setInterval(refresh, REFRESH_MS);

    const press = () => { if (!w.MinigameFramework?.currentMinigame) cast.toggle(); };
    btn.addEventListener('mousedown', (e) => e.preventDefault());   // no focus left behind for Space
    btn.addEventListener('click', (e) => { e.stopPropagation(); press(); });
    btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(); }
    });
    btn.addEventListener('mouseenter', () => setHudLabel(btn.getAttribute('aria-label')));
    btn.addEventListener('mouseleave', () => clearHudLabel());

    return { button: btn, cast, refresh, destroy() { w.clearInterval(timer); cast.destroy(); btn.remove(); } };
}
