/**
 * Torch HUD button: switches the player's phone torch (systems/lighting.js stampTorch) on and off.
 * A mission with any dark or dim room (lightingSystem.playerTorchMission, set at load) has it throughout, in the
 * same slot; where the room is bright (not lightingSystem.playerTorchOffered) it is greyed (aria-disabled, still
 * focusable) with BRIGHT_HINT. A lit mission never shows it. The T key does the same (core/player.js).
 * The choice is kept by ui/display-settings.js (window.beSetPlayerTorch, setting "torch"), so it survives a reload.
 * Until the player first switches it, lights-off rooms keep the automatic beam and dim rooms have none.
 * Visual only: no clue, NPC sight or stealth check reads the torch.
 *
 * Imports only info-label.js. The icon is an inline pixel grid: assets/ has only wall torches and lanterns (fire).
 */

import { setHudLabel, clearHudLabel } from './info-label.js';

export const TORCH_BUTTON_ID = 'hud-torch-button';
const ANCHOR_ID = 'music-widget-btn-anchor';
const POLL_MS = 250;
export const BRIGHT_HINT = "It's bright enough here";
const TOUCH_HINT_MS = 1500;

// 22x22 grid shown at 2x (44px in the 58px button): a hand torch lying left to right, handle, switch, wider
// head and lens, with a stepped beam out of the lens. The beam shows only while the torch is on (class torch-on);
// off is the same torch with grey glass; greyed (aria-disabled) is the same torch in dull greys (css/hud.css).
const ICON = '<svg class="hud-torch-icon" viewBox="0 0 22 22" width="44" height="44" shape-rendering="crispEdges" aria-hidden="true" focusable="false">'
    + '<rect x="1" y="10" width="9" height="6" fill="#22252a" class="torch-edge"/>'
    + '<rect x="2" y="11" width="7" height="4" fill="#8d96a0" class="torch-body"/>'
    + '<rect x="2" y="11" width="7" height="1" fill="#c3cad2" class="torch-hi"/>'
    + '<rect x="2" y="14" width="7" height="1" fill="#5b636c" class="torch-sh"/>'
    + '<rect x="5" y="9" width="2" height="2" fill="#d94f3d" class="torch-switch"/>'
    + '<rect x="9" y="8" width="5" height="10" fill="#22252a" class="torch-edge"/>'
    + '<rect x="10" y="9" width="3" height="8" fill="#b0b8c1" class="torch-head"/>'
    + '<rect x="13" y="9" width="1" height="8" fill="#fff6d8" class="torch-lens"/>'
    + '<g class="torch-beam">'
    + '<rect x="14" y="9" width="2" height="8" fill="#ffd86b"/>'
    + '<rect x="16" y="8" width="2" height="10" fill="#ffd86b"/>'
    + '<rect x="18" y="7" width="2" height="12" fill="#ffd86b"/>'
    + '<rect x="20" y="6" width="2" height="14" fill="#ffd86b"/>'
    + '<rect x="14" y="11" width="8" height="4" fill="#fff3c4"/>'
    + '</g></svg>';

/** What the button should show: the player's choice once made, else whether the beam is drawn now. */
export function torchShownOn(w = window) {
    if (w.bePlayerTorch === true || w.bePlayerTorch === false) return w.bePlayerTorch;
    return !!w.lightingSystem?.playerTorchOn;
}

const labelFor = (on) => (on ? 'Torch: on (T)' : 'Torch: off (T)');

export function startTorchButton(doc = document, w = window) {
    if (w.__torchButtonStarted) return w.__torchButtonStarted;
    let btn = null;
    let touch = false;      // the last press was a finger: no hover caption, which would never go away
    let hintTimer = null;
    let skipClick = false;  // the greyed tap's hint already showed on pointerup
    function showBrightHint(timed) {
        setHudLabel(BRIGHT_HINT);
        if (hintTimer) w.clearTimeout(hintTimer);
        hintTimer = timed ? w.setTimeout(() => { hintTimer = null; clearHudLabel(); }, TOUCH_HINT_MS) : null;
    }
    const hint = () => (w.lightingSystem?.playerTorchOffered ? labelFor(torchShownOn(w)) : BRIGHT_HINT);

    /** Switch the torch if the room is dark enough for it; returns true when it switched. */
    function toggle() {
        const ls = w.lightingSystem;
        if (!ls?.playerTorchOffered) return false;
        const next = !torchShownOn(w);
        w.beSetPlayerTorch?.(next);
        refresh();
        if (!touch && btn?.matches?.(':hover')) setHudLabel(labelFor(next));
        return true;
    }

    function build() {
        const el = doc.createElement('div');
        el.id = TORCH_BUTTON_ID;
        el.className = 'vm-controls-hud-btn';
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', 'Torch');
        el.setAttribute('aria-keyshortcuts', 'T');
        el.innerHTML = ICON;
        el.addEventListener('pointerdown', (e) => {
            touch = e.pointerType === 'touch';
            // A finger on the button never reaches the game (no walk)
            if (touch) e.stopPropagation();
        });
        // Greyed and tapped: the hint shows from the finger lifting, TOUCH_HINT_MS long, and the click that
        // follows does nothing more (it could be lost or land after a caption reset on a phone)
        el.addEventListener('pointerup', (e) => {
            if (e.pointerType !== 'touch' || w.lightingSystem?.playerTorchOffered) return;
            e.stopPropagation();
            showBrightHint(true);
            skipClick = true;
        });
        el.addEventListener('mouseenter', () => { if (!touch) setHudLabel(hint()); });
        el.addEventListener('mouseleave', () => clearHudLabel());
        el.addEventListener('focus', () => { if (!touch) setHudLabel(hint()); });
        el.addEventListener('blur', () => clearHudLabel());
        // A pointer press must not leave focus here: the next Space (the jump key) would press it again
        el.addEventListener('mousedown', (e) => e.preventDefault());
        el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (skipClick) { skipClick = false; return; }
            if (toggle()) { if (touch) clearHudLabel(); return; }
            // Greyed: say why. A tap has no mouseleave, so the caption is timed out
            showBrightHint(touch);
        });
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault(); e.stopPropagation(); touch = false;
                if (!toggle()) setHudLabel(BRIGHT_HINT);
            }
        });
        return el;
    }

    function mount(anchor) {
        const menu = doc.getElementById('hud-menu-button');
        if (menu && menu.parentNode === anchor) anchor.insertBefore(btn, menu);
        else anchor.appendChild(btn);
        if (w.Event) w.dispatchEvent?.(new w.Event('be:torch-mounted'));
    }

    function refresh() {
        if (!w.lightingSystem?.playerTorchMission) {
            if (btn?.parentNode) {
                if (btn.matches?.(':hover')) clearHudLabel();
                btn.remove();
            }
            return;
        }
        const anchor = doc.getElementById(ANCHOR_ID);
        if (!anchor) return;   // the next poll mounts it
        if (!btn) btn = build();
        if (btn.parentNode !== anchor) mount(anchor);
        const usable = !!w.lightingSystem.playerTorchOffered;
        if (usable) { btn.removeAttribute('aria-disabled'); btn.removeAttribute('aria-description'); }
        else { btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('aria-description', BRIGHT_HINT); }
        const on = usable && torchShownOn(w);
        btn.classList.toggle('torch-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    const timer = w.setInterval ? w.setInterval(refresh, POLL_MS) : null;
    w.addEventListener?.('be:display-settings-changed', refresh);
    refresh();
    function stop() {
        if (timer) w.clearInterval(timer);
        w.removeEventListener?.('be:display-settings-changed', refresh);
        btn?.remove();
        delete w.__torchButtonStarted;
        delete w.playerTorchSwitch;
    }
    w.playerTorchSwitch = { toggle, refresh, stop };
    w.__torchButtonStarted = w.playerTorchSwitch;
    return w.__torchButtonStarted;
}
