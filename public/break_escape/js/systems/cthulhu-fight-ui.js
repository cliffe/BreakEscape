/**
 * The Cthulhu fight's page parts (systems/cthulhu-fight.js uses them): the Full ahead button, the call-out line, the
 * tap-to-skip layer over the rise, hiding Block and Punch (ui/hud.js reads window.__combatButtonsHiddenBy), and the
 * view measures the controller needs (the view height and the HUD strip, in game px; whether a rect is on screen).
 *
 * Words: the call-out text and both button labels come from the scenario's cthulhuFight block, never from here.
 * Pixel-art UI: 2px borders, pixel fonts, no radius. The button sits where Punch does (hud.css
 * #combat-buttons: the same offsets and zoom), and is never under 72 px on screen.
 */
import { glimpseVisibleBand, glimpseOnScreen } from './glimpse.js';

const STYLE_ID = 'cthulhu-fight-style';
const CSS = `
#cthulhu-full-ahead { --fa-size: max(80px, calc(72px / var(--hud-zoom, 1))); position: fixed; right: 24px;
  bottom: calc(116px + var(--tray-scrollbar, 0px)); width: var(--fa-size); height: var(--fa-size); z-index: 1100;
  box-sizing: border-box; border: 2px solid #e8e0c8; border-radius: 0; background: #7a1f14; color: #f4ecd8;
  font-family: 'Press Start 2P', monospace; font-size: 10px; line-height: 14px; padding: 4px; text-align: center;
  touch-action: manipulation; user-select: none; -webkit-user-select: none; cursor: pointer; zoom: var(--hud-zoom, 1); }
@media (min-width: 900px), (orientation: landscape) and (max-height: 500px) {
  #cthulhu-full-ahead { bottom: max(0px, calc((var(--combat-strip-height, 108px) - var(--fa-size)) / 2 + 8px)); }
}
[data-ui-theme] #cthulhu-full-ahead { --combat-strip-height: calc(108px + var(--tray-scrollbar, 0px)); }
#cthulhu-full-ahead:active { background: #a12a1b; }
#cthulhu-full-ahead[disabled] { background: #3a3a3a; color: #a0a0a0; border-color: #707070; cursor: default; }
@media (min-width: 900px), (orientation: landscape) and (max-height: 500px) {
  #cthulhu-full-ahead { bottom: calc(88px + var(--tray-scrollbar, 0px)); }
}
#cthulhu-callout { position: fixed; left: 50%; transform: translateX(-50%); top: 8px; z-index: 1100; max-width: min(80vw, 560px);
  box-sizing: border-box; border: 2px solid #e8e0c8; border-radius: 0; background: rgba(10, 14, 16, 0.88); color: #f4ecd8;
  font-family: 'VT323', monospace; font-size: 22px; line-height: 24px; padding: 4px 10px; pointer-events: none; }
body.has-doom-top #cthulhu-callout { top: calc(var(--doom-top-clear, 46px) + 4px); }
#cthulhu-callout .speaker { color: #e8c86a; margin-right: 8px; }
#cthulhu-rise-skip { position: fixed; inset: 0; z-index: 1150; background: transparent; }
`;

export function createFightUi({ onFullAhead, onSkip, doc = (typeof document !== 'undefined' ? document : null), calloutMs = 2800 } = {}) {
    let button = null, callout = null, skip = null, calloutTimer = null, lastBtn = '';

    const ensureStyle = () => {
        if (!doc || doc.getElementById(STYLE_ID)) return;
        const s = doc.createElement('style');
        s.id = STYLE_ID;
        s.textContent = CSS;
        doc.head.appendChild(s);
    };

    const showButton = ({ enabled, label }) => {
        if (!doc) return;
        ensureStyle();
        if (!button) {
            button = doc.createElement('button');
            button.id = 'cthulhu-full-ahead';
            button.type = 'button';
            // pointerdown, so a held thumb and a quick tap both count once; stop it reaching the canvas (no walk)
            button.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!button.disabled) onFullAhead?.(); });
            // a click with detail 0 is Enter or Space on the focused button (no pointerdown came first)
            button.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (e.detail === 0 && !button.disabled) onFullAhead?.(); });
            doc.body.appendChild(button);
        }
        const key = `${enabled}|${label}`;
        if (key !== lastBtn) {
            lastBtn = key;
            button.textContent = label;
            button.disabled = !enabled;
            button.setAttribute('aria-disabled', String(!enabled));
        }
        button.style.display = '';
    };

    const hideButton = () => { if (button && button.style.display !== 'none') button.style.display = 'none'; };

    const showCallout = ({ speaker, text }) => {
        if (!doc) return;
        ensureStyle();
        if (!callout) {
            callout = doc.createElement('div');
            callout.id = 'cthulhu-callout';
            callout.setAttribute('role', 'status');
            callout.setAttribute('aria-live', 'polite');
            doc.body.appendChild(callout);
        }
        callout.textContent = '';
        if (speaker) { const s = doc.createElement('span'); s.className = 'speaker'; s.textContent = speaker; callout.appendChild(s); }
        callout.appendChild(doc.createTextNode(text));
        callout.style.display = '';
        if (calloutTimer) clearTimeout(calloutTimer);
        calloutTimer = setTimeout(() => { if (callout) callout.style.display = 'none'; }, calloutMs);
    };

    const riseOverlay = (on) => {
        if (!doc) return;
        if (on && !skip) {
            ensureStyle();
            skip = doc.createElement('div');
            skip.id = 'cthulhu-rise-skip';
            skip.setAttribute('data-blocks-ring', '');
            skip.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onSkip?.(); });
            doc.body.appendChild(skip);
        } else if (!on && skip) { skip.remove(); skip = null; }
    };

    const hideCombatButtons = (on) => {
        if (typeof window === 'undefined') return;
        window.__combatButtonsHiddenBy = on ? 'cthulhu-fight' : null;
    };

    /** The view height and the HUD strip over the canvas, both in game px. */
    const viewMetrics = (scene) => {
        const cam = scene?.cameras?.main;
        const wv = cam?.worldView;
        const viewH = wv?.height || cam?.height || 390;
        let hudPx = 80;
        try {
            const canvas = scene.game.canvas.getBoundingClientRect();
            const hud = doc?.getElementById('inventory-container')?.getBoundingClientRect();
            if (canvas.height > 0 && hud && hud.height > 0) hudPx = Math.max(0, (canvas.bottom - hud.top) * (viewH / canvas.height));
        } catch (e) { /* the 80 px strip */ }
        return { viewH, hudPx };
    };

    const onScreen = (scene, rect) => {
        const cam = scene?.cameras?.main;
        if (!cam?.worldView) return true;
        let canvasRect = null, hudTop = NaN;
        try {
            canvasRect = scene.game.canvas.getBoundingClientRect();
            const r = doc?.getElementById('inventory-container')?.getBoundingClientRect();
            if (r && r.height > 0) hudTop = r.top;
        } catch (e) { /* the camera's view alone */ }
        return glimpseOnScreen(rect, glimpseVisibleBand(cam.worldView, canvasRect, hudTop), 0, 0);
    };

    const destroy = () => {
        if (calloutTimer) clearTimeout(calloutTimer);
        button?.remove(); callout?.remove(); skip?.remove();
        button = callout = skip = null;
        hideCombatButtons(false);
    };

    return { showButton, hideButton, callout: showCallout, riseOverlay, hideCombatButtons, viewMetrics, onScreen, destroy };
}
