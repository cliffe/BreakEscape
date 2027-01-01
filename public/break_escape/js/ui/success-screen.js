/**
 * The simple success screen: `conclusionScreen: { "type": "success" }`.
 *
 * For short training episodes (the awareness shells) that end without the
 * credits. Story missions use `bond_visualiser` instead; see the ending
 * convention in README_scenario_design.md.
 *
 * What it does, and how it differs from the old `end_screen`:
 *   - shows a title, an optional short body (plain text) and two controls,
 *     "Return to missions" and "Close";
 *   - only ever opens from handleMissionConcluded (objectives-manager.js), so
 *     nothing about it can stand in the way before the mission has concluded;
 *   - waits until no minigame has been open for IDLE_MS, so it never covers a
 *     debrief or a result screen still on show when the mission concludes
 *     (an awareness shell concludes when the triage result saves, before the
 *     episode's own debrief);
 *   - also waits while a registered hold applies (EC1: a step-away awareness
 *     episode between its defend stage and its debrief; see setSuccessScreenHold);
 *   - opens at most once per page load, and Close (or Esc) dismisses it and
 *     gives the game back, the way the credits behave after a reload of a
 *     concluded game. A reload shows it once more, then it can be closed.
 *
 * Return to missions: in Hacktivity mode the game runs in its own tab, so it
 * focuses the opener and closes the tab; when the tab cannot close (or in
 * standalone mode) it goes to /break_escape/missions.
 *
 * Exposed as window.showSuccessScreen for objectives-manager.js, which has no
 * imports of its own.
 */
import { displayDashes } from '../utils/display-dashes.js';
import { isAppWindow, appHomeUrl, safeShellUrl } from '../utils/desktop-app.js';

export const SUCCESS_SCREEN_ID = 'scenario-success-screen';
export const DEFAULT_TITLE = 'Exercise complete';
export const DEFAULT_BUTTON = 'Return to missions';
// Cyber Aware episodes (mission.json "title_style": "ca") are episodes, not missions (00-2).
export const CA_BUTTON = 'Return to episodes';
export const MISSIONS_URL = '/break_escape/missions';
const IDLE_MS = 1000;   // a child overlay can close and the parent reopen in between
const POLL_MS = 250;

let shownThisLoad = false;
let pending = false;    // true while waiting for the game to go idle
let panelHiddenHere = false;   // this screen hid the objectives panel, so its close restores it
let keyHandler = null;
let movementBefore = null;

const win = () => (typeof window !== 'undefined' ? window : null);

/**
 * Holds (EC1 d): named checks that keep the screen waiting while any returns true, read on
 * every idle poll. They live on window.successScreenHolds (a Map), so a module can register one
 * without importing this file; the episode starter registers the step-away hold at boot.
 */
function holds() {
    const w = win();
    if (!w) return null;
    if (!(w.successScreenHolds instanceof Map)) w.successScreenHolds = new Map();
    return w.successScreenHolds;
}

/** Register (or with a non-function, remove) a named hold. */
export function setSuccessScreenHold(id, check) {
    const map = holds();
    if (!map) return;
    if (typeof check === 'function') map.set(id, check);
    else map.delete(id);
}

/** True while any registered hold says the screen must wait. A hold that throws is ignored. */
export function successScreenHeld() {
    const map = holds();
    if (!map) return false;
    for (const check of map.values()) {
        try { if (check() === true) return true; } catch (e) { /* a broken hold must not block the end */ }
    }
    return false;
}

/** True while a minigame (conversation, kiosk, result screen...) is open, or a hold applies. */
function busy() {
    const w = win();
    return !!(w?.MinigameFramework?.currentMinigame) || successScreenHeld();
}

/**
 * Open the success screen once the game is idle. Returns true when it will
 * open (now or once idle), false when it has already been shown this load.
 *
 * @param {Object} [opts]  the conclusionScreen object
 * @param {string} [opts.title]       heading; default 'Exercise complete'
 * @param {string} [opts.body]        one or two plain-text sentences
 * @param {Array} [opts.bodyVariants] [{ condition, body }]: the first that holds replaces body
 * @param {string} [opts.buttonText]  default 'Return to missions'
 * @param {Object} [deps]  test seams: { idleMs, pollMs, schedule, clear, navigate, closeTab }
 */
export function showSuccessScreen(opts = {}, deps = {}) {
    // A CA episode keeps the conclusion for its own end screen (systems/ending-check.js); noted before the guards.
    try { win()?.endingCheck?.noteConcluded?.(opts); } catch (e) { /* never block the screen */ }
    if (shownThisLoad || pending) return false;
    const doc = typeof document !== 'undefined' ? document : null;
    if (!doc || doc.getElementById(SUCCESS_SCREEN_ID)) return false;

    const idleMs = deps.idleMs ?? IDLE_MS;
    const pollMs = deps.pollMs ?? POLL_MS;
    const schedule = deps.schedule || ((fn, ms) => setTimeout(fn, ms));
    let idleFor = 0;

    const tick = () => {
        idleFor = busy() ? 0 : idleFor + pollMs;
        if (idleFor >= idleMs) {
            pending = false;
            openNow(opts, deps);
            return;
        }
        schedule(tick, pollMs);
    };
    pending = true;
    schedule(tick, 0);
    return true;
}

const HELD_GUARDED = '#' + SUCCESS_SCREEN_ID + ' button, .bv-exit-btn';
const guardedWindows = new WeakSet();

/**
 * A held Enter or Space presses nothing on the end screen or EXIT MISSION: repeats are stopped, and so is
 * the release of a Space that went down somewhere else (a button clicks on release).
 */
export function installHeldKeyGuard(w = win()) {
    if (!w?.addEventListener || guardedWindows.has(w)) return;
    guardedWindows.add(w);
    const downOn = new Map();
    const on = (e) => e.key === 'Enter' || e.key === ' ';
    w.addEventListener('keydown', (e) => {
        if (!on(e)) return;
        if (!e.repeat) downOn.set(e.key, e.target);
        else if (e.target?.closest?.(HELD_GUARDED)) e.preventDefault();
    }, true);
    w.addEventListener('keyup', (e) => {
        if (!on(e)) return;
        if (e.target?.closest?.(HELD_GUARDED) && downOn.get(e.key) !== e.target) e.preventDefault();
        downOn.delete(e.key);
    }, true);
}

/** Close it and give the game back. Safe to call when it is not open. */
export function closeSuccessScreen() {
    const doc = typeof document !== 'undefined' ? document : null;
    const el = doc?.getElementById(SUCCESS_SCREEN_ID);
    if (el) el.remove();
    const w = win();
    if (el) { try { w?.objectivesManager?.resumeRetryClock?.(); } catch (e) { /* manager not up */ } } // the player has the game back: queued completions may retry
    if (el && panelHiddenHere) { panelHiddenHere = false; try { if (w) w.__objectivesPanelHideWanted = false; w?.objectivesPanel?.show?.(); } catch (e) { /* panel not up */ } }
    if (keyHandler && w) {
        w.removeEventListener('keydown', keyHandler, true);
        keyHandler = null;
    }
    if (w?.player && movementBefore !== null) w.player.disableMovement = movementBefore;
    movementBefore = null;
}

export function isSuccessScreenOpen() {
    return typeof document !== 'undefined' && !!document.getElementById(SUCCESS_SCREEN_ID);
}

/** Test seam: forget that it was shown this load. */
export function _resetSuccessScreen() {
    closeSuccessScreen();
    shownThisLoad = false;
    pending = false;
}

/**
 * Leave the game for wherever the host sends a finished player: the shell's
 * debrief, the app's home, or the missions list (closing a Hacktivity tab).
 * Also the visualiser's EXIT MISSION once the credits have rolled.
 * @param {Object} [deps]  test seams: { navigate, closeTab, schedule }
 */
export function returnToMissions(deps = {}) {
    const w = win();
    const navigate = deps.navigate || ((url) => { w.location.href = url; });
    const closeTab = deps.closeTab || (() => { w.close(); });
    // A host that launched the game in its own game shell names the page to go
    // back to (the mission's debrief); the game was opened in the same tab.
    // A link that fails safeShellUrl is ignored: the player leaves as if there were no shell.
    const shellReturn = safeShellUrl(w?.breakEscapeConfig?.shellReturnUrl, w?.location?.href);
    if (shellReturn) {
        navigate(shellReturn);
        return;
    }
    // The Hacktivity desktop and Play apps are one window: closing it would quit the app and /break_escape/missions
    // is admin-only. Go to the host's root, which sends the app to its game's event page.
    if (isAppWindow(w)) {
        navigate(appHomeUrl(w));
        return;
    }
    if (w?.breakEscapeConfig?.hacktivityMode) {
        try { w.opener?.focus(); } catch (e) { /* cross-origin opener */ }
        closeTab();
        // A tab the player opened by hand cannot be closed by script
        (deps.schedule || ((fn, ms) => setTimeout(fn, ms)))(() => {
            if (!w.closed) navigate(MISSIONS_URL);
        }, 300);
        return;
    }
    navigate(MISSIONS_URL);
}

/**
 * The label of the button that leaves the game: the shell's own label when the host supplies a safe
 * return link, else the conclusion screen's buttonText, else "Return to episodes" (CA) or
 * "Return to missions". One rule for the success screen and the CA conclusion screen.
 */
export function returnLabel(opts = {}) {
    const w = win();
    const shell = safeShellUrl(w?.breakEscapeConfig?.shellReturnUrl, w?.location?.href)
        ? w.breakEscapeConfig.shellReturnLabel : null;
    if (typeof shell === 'string' && shell.trim()) return shell;
    if (typeof opts?.buttonText === 'string' && opts.buttonText.trim()) return opts.buttonText;
    return w?.breakEscapeConfig?.missionTitleStyle === 'ca' ? CA_BUTTON : DEFAULT_BUTTON;
}

function openNow(opts, deps) {
    const doc = document;
    if (doc.getElementById(SUCCESS_SCREEN_ID)) return;
    installHeldKeyGuard();
    shownThisLoad = true;
    // A CA episode ends on the shared conclusion screen, never on this one. That screen does NOT hide the
    // objectives panel on purpose: its X hands the way out to the panel's "End the episode" button, and a
    // failed leave falls back to it, so the panel must stay up (ending-check.js showCaConclusion).
    if (!opts.oneWayOut && win()?.breakEscapeConfig?.missionTitleStyle === 'ca' && typeof win()?.endingCheck?.showCaEnd === 'function') {
        win().endingCheck.showCaEnd(opts, deps);
        return;
    }

    const title = typeof opts.title === 'string' && opts.title.trim() ? opts.title : DEFAULT_TITLE;
    // bodyVariants are chosen by ui/case-outcome.js, which holds the condition reader
    const text = win()?.conclusionBody?.(opts) ?? opts.body;
    const body = typeof text === 'string' ? text.trim() : '';
    const buttonText = returnLabel(opts);

    const overlay = doc.createElement('div');
    overlay.id = SUCCESS_SCREEN_ID;
    overlay.className = 'success-screen-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'success-screen-title');
    overlay.setAttribute('data-blocks-ring', '');   // no call rings over the success screen
    overlay.style.cssText = [
        'position:fixed', 'top:0', 'left:0', 'width:100%', 'height:100%',
        'background:rgba(0,0,0,0.88)',
        'display:flex', 'justify-content:center', 'align-items:center',
        'z-index:10000', 'flex-direction:column', 'gap:20px',
        'padding:16px', 'box-sizing:border-box',
        'font-family:"Press Start 2P",monospace'
    ].join(';');

    const titleEl = doc.createElement('h1');
    titleEl.id = 'success-screen-title';
    titleEl.textContent = displayDashes(title);
    titleEl.style.cssText = [
        'color:#22ff88', 'font-size:24px', 'font-weight:normal', 'margin:0',
        'text-align:center', 'max-width:820px', 'line-height:1.6',
        'text-shadow:0 0 18px rgba(34,255,136,0.45)'
    ].join(';');
    overlay.appendChild(titleEl);

    if (body) {
        const bodyEl = doc.createElement('p');
        bodyEl.className = 'success-screen-body';
        bodyEl.textContent = displayDashes(body);
        bodyEl.style.cssText = [
            'color:#cccccc', 'font-size:20px', 'font-family:"VT323",monospace',
            'margin:0', 'text-align:center', 'max-width:680px', 'line-height:1.6'
        ].join(';');
        overlay.appendChild(bodyEl);
    }

    const row = doc.createElement('div');
    row.style.cssText = 'display:flex;gap:16px;flex-wrap:wrap;justify-content:center;margin-top:12px';
    const button = (id, label, primary, onClick) => {
        const b = doc.createElement('button');
        b.id = id;
        b.type = 'button';
        b.textContent = label;
        b.style.cssText = [
            'padding:12px 24px', 'font-size:13px', 'font-family:"Press Start 2P",monospace',
            `background:${primary ? '#1d4d33' : '#333'}`, 'color:#dddddd',
            `border:2px solid ${primary ? '#22ff88' : '#666'}`, 'cursor:pointer'
        ].join(';');
        b.addEventListener('click', onClick);
        b.addEventListener('focus', () => { b.style.outline = '2px solid #ffffff'; b.style.outlineOffset = '2px'; });
        b.addEventListener('blur', () => { b.style.outline = ''; });
        row.appendChild(b);
        return b;
    };
    const ret = button('success-screen-return', buttonText, true, () => returnToMissions(deps));
    // oneWayOut: the list after the credits, with nothing to close back to
    if (!opts.oneWayOut) button('success-screen-close', 'Close', false, () => closeSuccessScreen());
    else overlay.style.zIndex = '200001';   // over the visualiser and its credits
    overlay.appendChild(row);
    doc.body.appendChild(overlay);
    // A topic-clue case adds its list above the buttons (ui/case-outcome.js): at once after the credits, else when it arrives
    try {
        if (opts.fill) opts.fill(overlay, row);
        else win()?.caseOutcome?.mount(overlay, row)?.catch?.(() => {});
    } catch (e) { /* the screen stands without it */ }
    // The objectives panel (a HUD layer under this overlay) would show through the dim: hide it while open
    // On a reload the panel is built by a dynamic import that may not have resolved yet: leave a note that
    // game.js applies when it builds the panel, or the panel would show over the replayed screen.
    try {
        const hw = win();
        if (hw?.objectivesPanel?.hide) hw.objectivesPanel.hide();
        else if (hw) hw.__objectivesPanelHideWanted = true;
        panelHiddenHere = true;
    } catch (e) { /* panel not up */ }

    const w = win();
    if (w?.player) {
        movementBefore = !!w.player.disableMovement;
        w.player.disableMovement = true;
    }
    // Keys belong to the screen while it is up: Esc closes it, and nothing
    // reaches the game underneath (no walking or interacting behind it).
    keyHandler = (e) => {
        if (!isSuccessScreenOpen()) return;
        if (e.key === 'Escape' && !opts.oneWayOut) {
            e.preventDefault();
            closeSuccessScreen();
        }
        // Tab stays on this screen's buttons, not the game behind
        if (e.key === 'Tab') {
            e.preventDefault();
            const list = [...overlay.querySelectorAll('button')].filter((b) => !b.disabled);
            const at = list.indexOf(doc.activeElement);
            const to = at < 0 ? 0 : (at + (e.shiftKey ? -1 : 1) + list.length) % list.length;
            list[to]?.focus();
        }
        e.stopPropagation();
    };
    w?.addEventListener('keydown', keyHandler, true);
    try { (row.querySelector('[data-first-focus]') || ret).focus(); } catch (e) { /* jsdom without focus */ }
}

/** The screen after the credits of a topic-clue case (ui/case-outcome.js). Opens at once; true when it did. */
export function showOutcomeScreen(title, fill) {
    if (typeof document === 'undefined' || document.getElementById(SUCCESS_SCREEN_ID)) return false;
    openNow({ title, fill, oneWayOut: true }, {});
    return true;
}

if (typeof window !== 'undefined') {
    installHeldKeyGuard(window);
    window.showOutcomeScreen = showOutcomeScreen;
    window.showSuccessScreen = showSuccessScreen;
    window.closeSuccessScreen = closeSuccessScreen;
    window.setSuccessScreenHold = setSuccessScreenHold;
    window.successReturnLabel = returnLabel;
    window.returnToMissions = returnToMissions;
}
