// Crypto workstation functionality
import { writeGlobal } from '../systems/global-writer.js';

export function createCryptoWorkstation(objectData) {
    // Create the workstation sprite
    const workstationSprite = this.add.sprite(0, 0, 'workstation');
    workstationSprite.setVisible(false);
    workstationSprite.name = "workstation";
    workstationSprite.scenarioData = objectData;
    workstationSprite.setInteractive({ useHandCursor: true });
    
    return workstationSprite;
}

const CYBERCHEF_PATH = '/break_escape/assets/cyberchef/CyberChef_v10.19.4.html';

// ---- Decode watch -------------------------------------------------------
// A workstation item can carry `decodeWatch: [{ contains, setVariable }]`. While the
// popup is open the CyberChef output is read now and then; when it contains a marker
// (matched ignoring case, any run of whitespace counting as one space) the named global is set once, so a
// task can tick on the player decoding something rather than on opening it. The
// markers are plaintext phrases that only a correct decode prints.
// `ignoreIfInInput: true` on an entry (a hash to match, say) makes it skip any tick
// where the marker is also in the Input, or the previous tick was an echo (marker in
// both Input and Output): a pasted marker echoed to the output is not a match, and
// neither is the stale echo left for a moment after the input changes (auto-bake
// delay). With no readable input it does not fire.
export const DECODE_WATCH_INTERVAL_MS = 800;

const squash = (t) => String(t || '').replace(/\s+/g, ' ').toLowerCase();

/**
 * The watches whose marker appears in `outputText`, minus any already fired.
 * `input` (optional): the Input text, or [now, previous Input, previous Output].
 * A watch with ignoreIfInInput is skipped when the marker is in the current Input,
 * when the previous tick was an echo (marker in both its Input and its Output),
 * and when the current Input is not a string (unreadable or not given).
 */
export function matchDecodeWatches(outputText, watches, fired = new Set(), input) {
    const hay = squash(outputText);
    if (!hay || !Array.isArray(watches)) return [];
    const [now, prevIn, prevOut] = Array.isArray(input) ? input : [input];
    const inputReadable = typeof now === 'string';
    const nowIn = inputReadable ? squash(now) : '';
    const wasEcho = typeof prevIn === 'string' && typeof prevOut === 'string'
        ? (marker) => squash(prevIn).includes(marker) && squash(prevOut).includes(marker)
        : () => false;
    return watches.filter((w) => {
        if (!(w && typeof w.contains === 'string' && w.contains
            && w.setVariable && !fired.has(w.setVariable))) return false;
        const marker = squash(w.contains);
        if (!hay.includes(marker)) return false;
        if (w.ignoreIfInInput !== true) return true;
        return inputReadable && !nowIn.includes(marker) && !wasEcho(marker);
    });
}

/** The CyberChef output pane text, '' when the frame is not readable yet. */
export function readCyberChefOutput(frame) {
    try {
        const doc = frame && frame.contentDocument;
        const pane = doc && (doc.querySelector('#output-text .cm-content') || doc.querySelector('#output-text'));
        return pane ? (pane.innerText || pane.textContent || '') : '';
    } catch (e) {
        return '';
    }
}

/**
 * The whole CyberChef Input, or null when it can't be read. CyberChef's own
 * getInput() returns the full editor text (a loaded file is decoded into it too);
 * the `.cm-content` pane is the fallback, and it holds only the lines CodeMirror
 * has drawn, so a long input may be partly missing there.
 */
export function readCyberChefInput(frame) {
    try {
        const win = frame && frame.contentWindow;
        const input = win && win.app && win.app.manager && win.app.manager.input;
        if (input && typeof input.getInput === 'function') {
            const text = input.getInput();
            if (typeof text === 'string') return text;
        }
    } catch (e) { /* fall through to the pane */ }
    try {
        const doc = frame && frame.contentDocument;
        const pane = doc && doc.querySelector('#input-text .cm-content'); // not #input-text: gutter and file panel
        if (!pane) return null;
        const text = pane.innerText ?? pane.textContent;
        return typeof text === 'string' ? text : null;
    } catch (e) {
        return null;
    }
}

function applyDecodeGlobal(name) {
    // The shared writer updates gameState, cached and open-chat stories, and emits the event.
    writeGlobal(name, true);
}

function decodeWatchesFromInventory() {
    const items = (typeof window !== 'undefined' && window.inventory && window.inventory.items) || [];
    for (const it of items) {
        const d = it && (it.scenarioObject?.scenarioData || it.scenarioData);
        if (d && d.type === 'workstation' && Array.isArray(d.decodeWatch)) return d.decodeWatch;
    }
    return [];
}

let decodeTimer = null;
let decodeTick = null;
const firedWatches = new Set();
// The Input and Output as read at the last guarded tick (kept across close and
// reopen: the frame, and so the input, persists).
let lastInput = null;
let lastOutput = null;

function stopDecodeWatch() {
    if (decodeTick) { try { decodeTick(); } catch (e) { /* frame gone */ } decodeTick = null; }
    if (decodeTimer) { clearInterval(decodeTimer); decodeTimer = null; }
}

function startDecodeWatch() {
    stopDecodeWatch();
    const watches = decodeWatchesFromInventory();
    if (!watches.length || typeof setInterval !== 'function') return;
    const guarded = watches.filter((w) => w && w.ignoreIfInInput === true);
    const tick = () => {
        const frame = document.getElementById('cyberchef-frame');
        const output = readCyberChefOutput(frame);
        let input;
        // Read the Input only while a guarded watch is still to fire.
        if (guarded.some((w) => !firedWatches.has(w.setVariable))) {
            const now = readCyberChefInput(frame);
            input = [now, lastInput, lastOutput];
            lastInput = now;
            lastOutput = output;
        }
        for (const m of matchDecodeWatches(output, watches, firedWatches, input)) {
            firedWatches.add(m.setVariable);
            applyDecodeGlobal(m.setVariable);
        }
    };
    decodeTick = tick;
    decodeTimer = setInterval(tick, DECODE_WATCH_INTERVAL_MS);
}

// Open the crypto workstation
export function openCryptoWorkstation() {
    const laptopPopup = document.getElementById('laptop-popup');
    const cyberchefFrame = document.getElementById('cyberchef-frame');
    
    // Load CyberChef only the first time. Closing the laptop keeps the frame
    // loaded, so the player's recipe and input survive close and reopen.
    if (cyberchefFrame.getAttribute('src') !== CYBERCHEF_PATH) {
        cyberchefFrame.src = CYBERCHEF_PATH;
    }
    
    // Show the laptop popup
    laptopPopup.style.display = 'block';
    // A toast on screen as the popup opens is pulled back or cleared, as when a minigame opens (notifications.js)
    try { window.holdRecentNotifications?.(); } catch (e) { /* the popup opens whatever the toasts do */ }
    // Toasts over the popup keep clear of its title bar and X (ui/hud-lanes.js, toast plan 2.8)
    window.hudLanesRelayout?.();
    
    startDecodeWatch();
    remindedThisVisit = false;

    // Disable game input while laptop is open
    if (window.game && window.game.input) {
        window.game.input.mouse.enabled = false;
        window.game.input.keyboard.enabled = false;
    }
}

// Close the crypto workstation
export function closeLaptop() {
    const laptopPopup = document.getElementById('laptop-popup');
    // Hide the laptop popup
    laptopPopup.style.display = 'none';
    stopDecodeWatch();
    disarmReturnReminder();
    
    // Leave the iframe loaded (do not clear src) so the recipe and input persist.
    
    // Re-enable game input
    if (window.game && window.game.input) {
        window.game.input.mouse.enabled = true;
        window.game.input.keyboard.enabled = true;
    }

    // Barks held while the popup was open (npc-barks.js _shouldDefer)
    window.barkSystem?.drainDeferredBarks?.();
    // A held or queued call can ring or open now (phone calls plan 2.9)
    window.phoneRinger?.onPopupClosed?.();
    // Toasts placed over the popup go back to the lane (toast plan 2.8)
    window.hudLanesRelayout?.();
}

// Open the crypto workstation iframe in a new tab. CyberChef keeps the recipe
// and input in the URL hash, so opening the frame's live location carries them over.
export function openCryptoWorkstationInNewTab() {
    const cyberchefFrame = document.getElementById('cyberchef-frame');
    if (!cyberchefFrame) return;

    let url = CYBERCHEF_PATH;
    try {
        const live = cyberchefFrame.contentWindow && cyberchefFrame.contentWindow.location.href;
        if (live && live.indexOf(CYBERCHEF_PATH) !== -1) url = live;
    } catch (e) {
        // Cross-origin or not loaded: fall back to the base URL.
    }
    const tab = window.open(url, '_blank');
    if (tab) remindOnReturnFromTab(); // null: the browser blocked it, so the player went nowhere
}

// The game reads only the popup's own CyberChef, so a decode done in the other tab
// changes nothing here. Say so once, as the player comes back (a toast shown on the
// way out would be gone by then), only while a watched decode is still to do, and at
// most once each time the laptop is opened. Only this button arms it: if the page
// doesn't hide soon after (a background tab, a second window) or the laptop is closed,
// it is disarmed, so switching tabs for anything else never shows it.
export const TAB_LEAVE_WINDOW_MS = 2000;
let returnReminder = null;
let remindedThisVisit = false;
const decodeStillToDo = () => decodeWatchesFromInventory().some((w) => !firedWatches.has(w.setVariable)
    && window.gameState?.globalVariables?.[w.setVariable] !== true);

function disarmReturnReminder() {
    if (!returnReminder) return;
    document.removeEventListener('visibilitychange', returnReminder.onChange);
    clearTimeout(returnReminder.timer);
    returnReminder = null;
}

function remindOnReturnFromTab() {
    if (remindedThisVisit || !decodeStillToDo()) return;
    disarmReturnReminder(); // a second press starts the wait again
    const armed = { timer: null, onChange: null };
    armed.onChange = () => {
        if (document.visibilityState !== 'visible') { clearTimeout(armed.timer); return; }
        disarmReturnReminder();
        if (!decodeStillToDo()) return;
        remindedThisVisit = true;
        // 'warning', because info toasts are held until the laptop is closed (notifications.js)
        // No title and one short line: on a sideways phone the toast sits over CyberChef's headers
        window.gameAlert?.("Work in the other tab doesn't count. Use the laptop's own window.", 'warning', '', 5000);
    };
    armed.timer = setTimeout(() => { if (returnReminder === armed) disarmReturnReminder(); }, TAB_LEAVE_WINDOW_MS);
    returnReminder = armed;
    document.addEventListener('visibilitychange', armed.onChange);
}
