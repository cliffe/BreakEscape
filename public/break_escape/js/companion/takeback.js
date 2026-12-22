/**
 * companion/takeback.js - the owner's own key or tap takes the game back from the guide (slice 4a).
 *
 * Window capture listeners for keydown, pointerdown and touchstart. They act only on trusted
 * events (the owner's hardware, never the bridge's synthetic input), only while this tab drives,
 * and never for an event aimed at the companion panel or its HUD button, so typing feedback or
 * opening the drawer leaves the guide playing. The panel's own key handler is also a window
 * capture listener, so the order of the two is not relied on: the target decides.
 *
 * driver.takeBack() runs bridge.companion.takeBack() synchronously, so the hold and the cancels are
 * in place before Phaser's and player.js's own listeners see the same event, which then does what
 * it always does (the owner's arrow walks, the owner's tap walks there).
 *
 * Not take-backs: F8 (the companion's own key), modifier keys alone, media and volume keys.
 */

const PANEL_SELECTOR = '#be-companion-panel, #be-companion-button';
const IGNORED_KEYS = new Set([
    'F8', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'OS', 'Super', 'Hyper', 'Fn', 'FnLock',
    'CapsLock', 'NumLock', 'ScrollLock', 'Symbol', 'SymbolLock'
]);
const MEDIA_KEY = /^(Audio|Media|Volume)/;

/** True when this key press does not take back. */
export function ignoredKey(key) {
    if (typeof key !== 'string' || !key) return false;
    return IGNORED_KEYS.has(key) || MEDIA_KEY.test(key);
}

function inPanel(event) {
    const t = event.target;
    try { return !!(t && typeof t.closest === 'function' && t.closest(PANEL_SELECTOR)); } catch (e) { return false; }
}

export function createTakeback({ driver, win = globalThis, doc = win?.document } = {}) {
    const driving = () => { try { return driver?.state?.driving === true; } catch (e) { return false; } };

    function onKey(event) {
        if (!event.isTrusted || !driving() || inPanel(event)) return;
        if (ignoredKey(event.key)) return;
        driver.takeBack('key');
    }

    function onPointer(event) {
        if (!event.isTrusted || !driving() || inPanel(event)) return;
        driver.takeBack('tap');
    }

    const opts = { capture: true };
    const touchOpts = { capture: true, passive: true };
    win.addEventListener('keydown', onKey, opts);
    win.addEventListener('pointerdown', onPointer, opts);
    win.addEventListener('touchstart', onPointer, touchOpts);

    return {
        destroy() {
            win.removeEventListener('keydown', onKey, opts);
            win.removeEventListener('pointerdown', onPointer, opts);
            win.removeEventListener('touchstart', onPointer, touchOpts);
        }
    };
}
