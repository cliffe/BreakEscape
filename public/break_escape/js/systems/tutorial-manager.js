/**
 * Tutorial Manager
 * Handles the basic actions tutorial for new players
 */

import { isCompactViewport, measureHud } from '../ui/hud-lanes.js';

const TUTORIAL_STORAGE_KEY = 'tutorial_completed';
const TUTORIAL_DECLINED_KEY = 'tutorial_declined';

// The answer is also kept in the game's own global variables, which the server
// saves (state-sync.js) and restores on load (game.js savedGlobalVariables).
// localStorage alone is lost in a fresh browser profile or a partitioned iframe,
// so the prompt came back on every reload of a game the player had declined it in.
const TUTORIAL_COMPLETED_GLOBAL = 'engine_tutorial_completed';
const TUTORIAL_DECLINED_GLOBAL = 'engine_tutorial_declined';

// Shown under the objective when a step is done. Words, not colour, carry the meaning.
const TUTORIAL_READY_TEXT = 'Done. Press Continue (or Enter).';
// Touch-first devices have no Enter key to press
const TUTORIAL_READY_TEXT_TOUCH = 'Done. Tap Continue.';
const READY_OUTLINE_PX = 4; // Continue's ready outline: 2px plus 2px offset

// Skip takes two presses, so a stray one does not end the tutorial
const SKIP_ARMED_TEXT = 'Press again to skip';
const SKIP_ARMED_MS = 4000;
// A second press sooner than this is the same press arriving twice (touch then click, bounce)
const SKIP_DOUBLE_EVENT_MS = 350;

// Dialogs that hold the keyboard while shown. Most are built once and hidden, so the
// check below counts only the ones actually rendered. The tutorial's own panel and
// prompt are left out on purpose (this is the same list as ui/hud-lanes.js DIALOG_SELECTORS).
const OTHER_DIALOG_SELECTOR = '[aria-modal="true"], .game-confirm-overlay, ' +
    '#player-preferences-modal, .ending-check-overlay, .success-screen-overlay';

// Holding the prompt behind the opening screens: poll this often, treat the screen as clear
// only after it stays clear for CLEAR_POLLS polls in a row (a cutscene's close, the brief's
// open and a follow-on chat can leave a gap of a few hundred ms), and after MAX_WAIT_MS stop
// waiting on the flag holds (a stuck flag cannot suppress the tutorial for good). An open
// minigame is always waited for: the prompt would sit under it. Same cap as the brief
// (utils/helpers.js BRIEF_MAX_WAIT_MS).
const PROMPT_POLL_MS = 250;
const PROMPT_CLEAR_POLLS = 2;
const PROMPT_MAX_WAIT_MS = 10 * 60 * 1000;

// A casebook step done by doing it moves on by itself after this long, so "Done" is seen first
const CASEBOOK_AUTO_ADVANCE_MS = 800;
const TARGET_CLASS = 'tutorial-target';
// A step's name in the saved count (FLAGS.count in tutorial-casebook.js)
const stepId = (s) => s.casebookStep || s.title;
// A step's places in the count: one with a second panel (live().second) has a number for each
const countKeys = (s) => (s.secondPanel ? [stepId(s), `${stepId(s)}:2`] : [stepId(s)]);
const OVER_MINIGAME_CLASS = 'tutorial-over-minigame';
// On the body while the strip lies over a scene: the scene's shell gets room to scroll clear of it
const STRIP_BODY_CLASS = 'tutorial-strip-over-minigame';

/** The casebook steps' module (systems/tutorial-casebook.js), set on window by core/game.js. */
const casebook = () => (typeof window !== 'undefined' ? window.tutorialCasebook : null) || null;

// Clear space kept round the target (its 2px frame stands 2px off), and between a card and an edge
const TARGET_CLEARANCE_PX = 4;
const CARD_GAP_PX = 4;
// Dialogs and sheets drawn inside the casebook, laptop or OSINT: the strip is hidden while one is open
const SCENE_DIALOGS = '.ded-confirm-wrap, [role="dialog"], [aria-modal="true"], .ded-icons.ded-narrow .ded-key.is-open, '
    + '.ded-cluetip:not([hidden]), .ded-tilepop';   // a clue's card, book or icon board
const CARD_IDS = ['notification-container', 'clue-popup-layer'];
const CARD_MOVED_CLASS = 'tutorial-card-moved';

/** An element's box, or null when it cannot be measured. */
function rectOf(el) {
    try { return el?.getBoundingClientRect?.() || null; } catch (e) { return null; }
}

/** The same box moved to start at `top`. */
function boxAt(r, top) {
    return { left: r.left, right: r.right, width: r.width, height: r.height, top, bottom: top + r.height };
}

function grow(r, by) {
    if (!r || !(r.width > 0) || !(r.height > 0)) return null;
    return { left: r.left - by, right: r.right + by, top: r.top - by, bottom: r.bottom + by, width: r.width + 2 * by, height: r.height + 2 * by };
}

function rectsOverlap(a, b) {
    return !!(a && b) && a.width > 0 && b.width > 0
        && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/**
 * Is an opening screen up that the tutorial prompt should wait for? A minigame that is not
 * closing (the opening cutscene and any person-chat, the title screen and the Mission Brief
 * are all minigames), or, unless ignoreFlags: the brief about to open (missionBriefPending), an
 * opening conversation still to come, a scripted conversation starting (its 500 ms start delay
 * has no minigame yet) or queued, or the "Resume session?" overlay.
 * @param {Object} [opts]
 * @param {boolean} [opts.ignoreFlags=false] check the open minigame only (the wait has hit its cap)
 */
export function openingScreenUp(win = (typeof window !== 'undefined' ? window : null), { ignoreFlags = false } = {}) {
    if (!win) return false;
    const m = win.MinigameFramework?.currentMinigame;
    if (m && !m._ending) return true;
    if (ignoreFlags) return false;
    if (win.missionBriefPending === true || win.breakEscapeSessionOverlayShowing) return true;
    try {
        const npcs = win.npcManager;
        return !!npcs?.hasPendingOpeningConversation?.()
            || !!npcs?.scriptedConversationActive?.()
            || (npcs?._scriptedCallQueue?.length || 0) > 0;
    } catch (e) {
        return false;
    }
}

function isShown(el) {
    if (!el) return false;
    try {
        if (typeof el.checkVisibility === 'function') return !!el.checkVisibility({ checkVisibilityCSS: true });
        if (el.style && el.style.display === 'none') return false;
        // No checkVisibility (older browsers): an element inside a display:none parent
        // has no client rects, which its own computed style would not show
        if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
        const cs = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(el) : null;
        return !(cs && (cs.display === 'none' || cs.visibility === 'hidden'));
    } catch (e) {
        return true;
    }
}

/** Touch-only by pointer: coarse primary pointer and no fine pointer to fall back on. False without matchMedia. */
function isTouchOnlyPointer() {
    try {
        const mm = window.matchMedia;
        if (typeof mm !== 'function') return false;
        return !!mm.call(window, '(pointer: coarse)').matches && !mm.call(window, '(any-pointer: fine)').matches;
    } catch (e) {
        return false;
    }
}

/**
 * True on a touch-first device: touch-only by pointer (iPadOS Safari with a Mac user agent,
 * an Android tablet in desktop mode) or a mobile user agent. A narrow window with a mouse is
 * not touch-first (it gets the mobile steps, see detectMobile, but keeps Enter wording).
 */
function isTouchFirst() {
    try {
        if (isTouchOnlyPointer()) return true;
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    } catch (e) {
        return false;
    }
}

// The phone layout of ui/hud-lanes.js (isCompactViewport): there the objectives panel is a
// sheet over the map, so the tutorial panel and it compete for space. Wider screens, touch
// or not, have room for both. The rule is hud-lanes.js's, not a copy.
function isCompactHud() {
    return isCompactViewport(window.innerWidth, window.innerHeight);
}

// Same selector the game's key handler (core/player.js) uses for "a control has the focus"
const FOCUSABLE_CONTROL = 'button, input, textarea, select, a[href], [contenteditable]:not([contenteditable="false"])';

function readStorage(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}

function writeStorage(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* storage blocked */ }
}

function gameFlag(name) {
    return window.gameState?.globalVariables?.[name] === true;
}

function setGameFlag(name) {
    const globals = window.gameState?.globalVariables;
    if (!globals || globals[name] === true) return;
    globals[name] = true;
    // Save now rather than at the next 30 s sync, so an early reload keeps it
    window.stateSync?.sync?.();
}

export class TutorialManager {
    constructor() {
        this.active = false;
        this.currentStep = 0;
        this.steps = [];
        this.isMobile = this.detectMobile();
        this.touchFirst = isTouchFirst();
        this.tutorialOverlay = null;
        this.onComplete = null;
        // True from the moment the game decides to ask until the player answers,
        // including the settle delay before the modal appears (isPromptOpen)
        this.promptOpen = false;
        // True only while the modal is on screen (isPromptShowing), not during a wait
        this.promptShowing = false;
        // True when the modal shows or is about to (settle delay, debounce): isPromptDue
        this.promptDue = false;
        this.stepReady = false;
        this.keyHandler = null;
        // Set while Skip waits for its second press
        this.skipTimer = null;
        this.skipArmedAt = 0;
        // True while the panel is collapsed by this tutorial (not by the player)
        this.collapsedObjectives = false;
        // Casebook steps (tutorial-casebook.js): the highlighted element, whether the panel is
        // over a scene (the casebook, laptop or OSINT), and whether this run has casebook steps
        this.highlighted = null;
        this.overMinigame = false;
        this.hasCasebookSteps = false;
        this.autoAdvanceTimer = null;
        // A run in a scenario with the casebook setting (start sets it); other missions run main's code
        this.casebookRun = false;
        // The steps this run counts (start sets it; showStep falls back to the steps)
        this.counted = null;
        this.countIds = null;

        // Track player actions for tutorial progression
        this.playerMoved = false;
        this.playerInteracted = false;
        this.playerRan = false;
        this.playerClickedToMove = false;
        this.playerUsedHoldWalk = false;
        this.playerClickedInventoryItem = false;
        this.playerToggledCombatMode = false;
        this.playerAttackedInCombatMode = false;
        this.playerToggledObjectives = false;
        this.playerSwitchedMythosOn = false;
    }

    /** The mission's hacking assistant as a tutorial step, after Combat Mode; none without one. */
    mythosSteps(tap) {
        const set = window.gameScenario?.networkView?.assistant;
        if (!set) return [];
        const name = (typeof set.name === 'string' && set.name.trim()) || 'Mythos';
        const press = tap ? 'Tap' : 'Click';
        const words = this.isMobile ? {
            instruction: `${name} can break into computers for you. Once you're on a network, ${press.toLowerCase()} its button, then ${press.toLowerCase()} a machine that glows. It spends tokens: the blue bar by your health.`,
            objective: `${press} ${name}'s button to call it, then ${press.toLowerCase()} it again to put it away`,
            // The compact strip shows only this line
            short: `On a network, ${press.toLowerCase()} ${name}, then a glowing machine, to break in. Costs tokens (blue bar). ${press} ${name} now.`
        } : {
            instruction: `${name} can break into computers for you. Once you're on a network, press M, or its button, then click a machine that glows. It spends tokens: the blue bar by your health.`,
            objective: `Press M to call ${name}, then press it again to put it away`,
            short: `On a network, press M and click a glowing machine: ${name} breaks in. Costs tokens (blue bar). Press M now.`
        };
        return [{ title: name, mythos: true, ...words, checkComplete: () => this.playerSwitchedMythosOn }];
    }

    /**
     * Detect if the user is on a mobile device
     */
    detectMobile() {
        // Same helper as the ready wording, plus the narrow-window rule
        return isTouchFirst() || window.innerWidth < 768;
    }

    /**
     * Check if current scenario has objectives
     */
    hasObjectives() {
        // Check if objectives exist in the scenario
        const hasScenarioObjectives = window.gameScenario?.objectives?.length > 0;
        const hasManagerObjectives = window.objectivesManager?.aims?.length > 0;
        return hasScenarioObjectives || hasManagerObjectives;
    }

    /**
     * Check if tutorial has been completed before
     */
    hasCompletedTutorial() {
        return readStorage(TUTORIAL_STORAGE_KEY) === 'true' || gameFlag(TUTORIAL_COMPLETED_GLOBAL);
    }

    /**
     * Check if tutorial was declined
     */
    hasDeclinedTutorial() {
        return readStorage(TUTORIAL_DECLINED_KEY) === 'true' || gameFlag(TUTORIAL_DECLINED_GLOBAL);
    }

    /**
     * Mark tutorial as completed
     */
    markCompleted() {
        writeStorage(TUTORIAL_STORAGE_KEY, 'true');
        setGameFlag(TUTORIAL_COMPLETED_GLOBAL);
    }

    /**
     * Mark tutorial as declined
     */
    markDeclined() {
        writeStorage(TUTORIAL_DECLINED_KEY, 'true');
        setGameFlag(TUTORIAL_DECLINED_GLOBAL);
    }

    /**
     * Is the "would you like a tutorial?" prompt open, or about to open?
     * It is plain DOM, not a minigame, so systems that hold while a minigame is
     * open (npc-sight-challenge.js) check this as well.
     */
    isPromptOpen() {
        return this.promptOpen;
    }

    /**
     * Is the prompt on screen, or about to be? True while the modal shows, through the settle
     * delay, and through the clear-debounce once the opening screens have closed. False while
     * the wait is held by a blocker: a blocking minigame holds barks and rings itself, and a
     * stuck flag hold must not (isPromptOpen stays true then). Barks and rings hold on this one.
     */
    isPromptDue() {
        return this.promptDue;
    }

    /**
     * Is the prompt modal on screen right now? Unlike isPromptOpen this is false during the
     * delay and the wait behind an opening screen, so a conversation that the wait is itself
     * waiting for can check this one without deadlocking.
     */
    isPromptShowing() {
        return this.promptShowing;
    }

    /**
     * Has the prompt been asked for, with nothing left in its way? True through the settle delay, and
     * from the moment the last opening screen closes, which the wait itself only sees at its next
     * polls: toasts held by the briefing are let go in that gap. False behind an opening screen (a
     * minigame holds toasts itself, and a stuck flag must not), and once the modal is on screen.
     */
    isPromptAboutToShow() {
        return this.promptOpen === true && !this.promptShowing && (this.promptDue === true || !openingScreenUp());
    }

    /**
     * Show prompt asking if player wants to do tutorial.
     * @param {Object} [options]
     * @param {number} [options.delayMs=0] wait this long before showing the modal;
     *   the prompt counts as open (isPromptOpen) from the call, not from when it appears
     * @param {Function} [options.isBlocked] when the delay ends, wait until this returns false
     *   (checked every pollMs, and clear for clearPolls polls after a block) before opening.
     *   It is called with true once maxWaitMs has passed, when only a real open screen should
     *   still hold the prompt
     */
    showTutorialPrompt({ delayMs = 0, isBlocked = null, pollMs = PROMPT_POLL_MS,
        clearPolls = PROMPT_CLEAR_POLLS, maxWaitMs = PROMPT_MAX_WAIT_MS, words = null } = {}) {
        this.promptOpen = true;
        this.promptDue = true;
        return new Promise((resolve) => {
          const open = () => {
            this.promptShowing = true;
            // Create modal overlay
            const overlay = document.createElement('div');
            overlay.className = 'tutorial-prompt-overlay';
            overlay.innerHTML = `
                <div class="tutorial-prompt-modal">
                    <h2>Welcome to Hacktivity Games!</h2>
                    <p>Would you like to go through a quick tutorial to learn the basic controls?</p>
                    <div class="tutorial-prompt-buttons">
                        <button id="tutorial-yes" class="tutorial-btn tutorial-btn-primary">Yes, show me</button>
                        <button id="tutorial-no" class="tutorial-btn tutorial-btn-secondary">No, I'll figure it out</button>
                    </div>
                </div>
            `;

            // With casebook steps to come, the welcome says they are part of it
            const cb = casebook();
            const cbCfg = !words && cb?.casebookConfig?.(window.gameScenario);
            if (cbCfg && !cb.isSettled?.(window)) {
                const also = cbCfg.clueFacts.length ? 'your casebook and your laptop' : 'your casebook';
                const line = overlay.querySelector?.('p');
                if (line) line.textContent = `Would you like to go through a quick tutorial to learn the basic controls, ${also}?`;
            }

            // Other words (the casebook steps' own prompt): set as text, never as markup
            if (words) {
                const set = (sel, v) => { const n = overlay.querySelector?.(sel); if (n && typeof v === 'string') n.textContent = v; };
                set('h2', words.title);
                set('p', words.text);
                set('#tutorial-yes', words.yes);
                set('#tutorial-no', words.no);
            }

            document.body.appendChild(overlay);
            // Toasts wait until it is answered (systems/notifications.js)
            try { window.tutorialPromptOpened?.(); } catch (e) { /* a toast fault must not stop the prompt */ }

            document.getElementById('tutorial-yes').addEventListener('click', () => {
                document.body.removeChild(overlay);
                this.promptOpen = false;
                this.promptShowing = false;
                this.promptDue = false;
                resolve(true);
            });

            document.getElementById('tutorial-no').addEventListener('click', () => {
                // The casebook prompt is per game and leaves the basics' answer alone
                if (!words) this.markDeclined();
                document.body.removeChild(overlay);
                this.promptOpen = false;
                this.promptShowing = false;
                this.promptDue = false;
                resolve(false);
            });
          };
          // After the delay, hold behind an opening screen. A clear screen opens at once; one that was
          // up must stay clear for clearPolls polls, so a gap between two screens does not let it in.
          const openWhenClear = () => {
            if (typeof isBlocked !== 'function') return open();
            const started = Date.now();
            let seenBlocked = false;
            let clear = 0;
            const check = () => {
                let blocked = false;
                try { blocked = !!isBlocked(Date.now() - started >= maxWaitMs); } catch (e) { blocked = false; }
                if (blocked) { seenBlocked = true; clear = 0; } else clear++;
                this.promptDue = !blocked;
                if (!blocked && (!seenBlocked || clear >= clearPolls)) return open();
                setTimeout(check, pollMs);
            };
            check();
          };
          if (delayMs > 0) setTimeout(openWhenClear, delayMs);
          else openWhenClear();
        });
    }

    /**
     * Resolve once the opening screens are clear, by the prompt's rule: a clear screen resolves at
     * once, one that was up must stay clear for clearPolls polls; after maxWaitMs only an open
     * minigame holds it (isBlocked is called with true then).
     */
    waitUntilClear(isBlocked = (capped) => openingScreenUp(window, { ignoreFlags: capped }),
        { pollMs = PROMPT_POLL_MS, clearPolls = PROMPT_CLEAR_POLLS, maxWaitMs = PROMPT_MAX_WAIT_MS } = {}) {
        return new Promise((resolve) => {
            const started = Date.now();
            let seenBlocked = false;
            let clear = 0;
            const check = () => {
                let blocked = false;
                try { blocked = !!isBlocked(Date.now() - started >= maxWaitMs); } catch (e) { blocked = false; }
                if (blocked) { seenBlocked = true; clear = 0; } else clear++;
                if (!blocked && (!seenBlocked || clear >= clearPolls)) return resolve();
                setTimeout(check, pollMs);
            };
            check();
        });
    }

    /**
     * Start the tutorial
     * @param {Function} onComplete
     * @param {Object} [opts]
     * @param {boolean} [opts.casebookOnly=false] only the scenario's casebook steps (the basics are
     *   settled already); without a casebook config this run has no steps and completes at once
     */
    async start(onComplete, { casebookOnly = false } = {}) {
        this.active = true;
        this.onComplete = onComplete;
        this.currentStep = 0;
        this.casebookOnly = casebookOnly;

        // Decide the step set and the ready wording together, once per run, so a
        // relaunch after the pointer or window changed still agrees with itself
        this.isMobile = this.detectMobile();
        this.touchFirst = isTouchFirst();

        // Collapse the objectives panel only where it would crowd the tutorial (the compact
        // phone layout); the objectives step then goes, since the panel is out of the way
        const collapseObjectives = !casebookOnly && this.isMobile && isCompactHud();
        if (!collapseObjectives) this.restoreObjectivesPanel();

        // Define tutorial steps based on device type
        // Wording follows the run: touch-first devices are told to tap, never click
        const tap = this.touchFirst;
        const bag = document.getElementById?.('inventory-bag-button') ? ' Other things you pick up go in the Bag.' : '';
        if (this.isMobile) {
            this.steps = [
                {
                    title: 'Movement',
                    instruction: (tap ? 'Tap' : 'Click or tap') + ' on the ground where you want to move. Your character will walk to that position.',
                    objective: 'Try moving around by ' + (tap ? 'tapping' : 'clicking') + ' different locations',
                    short: (tap ? 'Tap' : 'Click') + ' the ground to walk there.',
                    checkComplete: () => this.playerMoved
                },
                {
                    title: 'Hold to Walk',
                    instruction: tap
                        ? 'Touch and hold anywhere on the ground to keep walking toward your finger. Drag around to steer your character.'
                        : 'Press and hold anywhere on the ground to keep walking toward the pointer. Drag around to steer your character.',
                    objective: 'Hold down and drag to walk continuously',
                    short: (tap ? 'Touch' : 'Press') + ' and hold the ground, then drag to steer.',
                    checkComplete: () => this.playerUsedHoldWalk
                },
                {
                    title: 'Interaction',
                    instruction: (tap ? 'Tap' : 'Click or tap') + ' on objects, items, or characters to interact with them.',
                    objective: 'Use an object, or talk to someone',
                    short: (tap ? 'Tap' : 'Click') + ' an object to use it, or a person to talk.',
                    checkComplete: () => this.playerInteracted
                },
                {
                    title: 'Inventory',
                    instruction: 'Your inventory is at the bottom of the screen. ' + (tap ? 'Tap' : 'Click') + ' on items like the Notepad to use them.' + bag,
                    objective: (tap ? 'Tap' : 'Click') + ' the Notepad in your inventory to open it',
                    short: (tap ? 'Tap' : 'Click') + ' the Notepad in your inventory, at the bottom.',
                    checkComplete: () => this.playerClickedInventoryItem
                },
                {
                    title: 'Combat Mode',
                    instruction: tap
                        ? 'Tapping the screen always walks or interacts. To fight, use the buttons at the bottom right: tap Punch (tap again quickly for jab, jab, cross) and hold Block to guard.'
                        : 'Clicking the ground always walks or interacts. To fight, use the buttons at the bottom right: click Punch (click again quickly for jab, jab, cross) and hold Block to guard.',
                    objective: (tap ? 'Tap' : 'Click') + ' Punch, then hold Block',
                    short: (tap ? 'Tap' : 'Click') + ' Punch (bottom right), then hold Block.',
                    practiceAttack: true,
                    checkComplete: () => this.playerToggledCombatMode && this.playerAttackedInCombatMode
                },
                ...this.mythosSteps(tap)
            ];

        } else {
            this.steps = [
                {
                    title: 'Movement',
                    instruction: 'Use W, A, S, D keys to move your character around.',
                    objective: 'Try moving in different directions',
                    short: 'Move with W, A, S and D.',
                    checkComplete: () => this.playerMoved
                },
                {
                    title: 'Running',
                    instruction: 'Hold Shift while moving to run faster.',
                    objective: 'Hold Shift and move with WASD',
                    short: 'Hold Shift while you move to run.',
                    checkComplete: () => this.playerRan
                },
                {
                    title: 'Interaction',
                    instruction: 'Press E to interact with nearby objects, pick up items, or talk to characters.',
                    objective: 'Stand next to an object or a person and press E',
                    short: 'Walk up to an object or a person and press E.',
                    checkComplete: () => this.playerInteracted
                },
                {
                    title: 'Alternative Movement',
                    instruction: 'You can also click on the ground to move to that location.',
                    objective: 'Try clicking where you want to go',
                    short: 'Click the ground to walk there.',
                    checkComplete: () => this.playerClickedToMove
                },
                {
                    title: 'Hold to Walk',
                    instruction: 'Press and hold the mouse button on the ground to keep walking toward the cursor. Move the mouse while holding to steer your character.',
                    objective: 'Hold the mouse button down and move the cursor to walk continuously',
                    short: 'Hold the mouse button on the ground and steer with the cursor.',
                    checkComplete: () => this.playerUsedHoldWalk
                },
                {
                    title: 'Inventory',
                    instruction: 'Your inventory is at the bottom of the screen. Click on items like the Notepad to use them.' + bag,
                    objective: 'Click on the Notepad in your inventory to open it',
                    short: 'Click the Notepad in your inventory, at the bottom.',
                    checkComplete: () => this.playerClickedInventoryItem
                },
                {
                    title: 'Combat Mode',
                    instruction: 'Clicking always walks or interacts. To fight, right-click or press F to punch (press again quickly for jab, jab, cross) and hold Q to block.',
                    objective: 'Punch with F or right-click, then hold Q to block',
                    short: 'Punch with F or right-click, then hold Q to block.',
                    practiceAttack: true,
                    checkComplete: () => this.playerToggledCombatMode && this.playerAttackedInCombatMode
                },
                ...this.mythosSteps(tap)
            ];

        }

        // Only add objectives step if scenario has objectives and the panel stays open
        // (on a compact phone the panel is collapsed below, so the step is dropped there)
        if (!collapseObjectives && this.hasObjectives()) {
            this.steps.push({
                title: 'Objectives',
                instruction: 'The objectives panel in the top-left corner tracks your current tasks. ' +
                    (tap ? 'Tap' : 'Click') + ' the panel header to expand and collapse it.',
                objective: 'Expand and collapse the objectives panel by ' + (tap ? 'tapping' : 'clicking') + ' it',
                short: (tap ? 'Tap' : 'Click') + ' the objectives panel header to open and close it.',
                // The strip goes to the foot of the screen, clear of the panel (BL1)
                place: 'bottom',
                checkComplete: () => this.playerToggledObjectives
            });
        }

        // Scenarios with attacks disabled have no combat to teach (see attacksDisabled() in player-combat.js)
        if (window.gameScenario?.disableAttacks === true) {
            this.steps = this.steps.filter(step => step.title !== 'Combat Mode');
        }

        // The scenario's casebook steps (tutorial.casebook) come first, the basics after them, or
        // they run on their own. Done or declined in this game, they are left out
        const cb = casebook();
        const cbCfg = cb?.casebookConfig?.(window.gameScenario) || null;
        if (cbCfg) this.steps = this.casebookBasics(this.steps, tap);
        const cbSteps = cbCfg && !cb.isSettled?.(window)
            ? (cb.buildSteps(cbCfg, { tap, compact: isCompactHud(), w: window }) || []) : [];
        if (casebookOnly) this.steps = cbSteps;
        else this.steps = cbSteps.concat(this.steps);
        this.hasCasebookSteps = cbSteps.length > 0;
        // In such a run a step already done is left out, and the count with it
        this.skipDone = !!cbCfg;
        this.casebookRun = !!cbCfg;
        // The steps this run counts, fixed now so the total never moves; one done later leaves a gap
        this.counted = this.skipDone ? this.steps.filter((s) => !this.stepAlreadyDone(s)) : this.steps;
        // Saved with the progress, so a reload keeps both the number and the total
        this.countIds = null;
        if (this.casebookRun) {
            try { this.countIds = cb.countIds?.(window, this.counted.flatMap(countKeys)) || null; } catch (e) { this.countIds = null; }
        }

        // Collapse objectives panel on a compact phone so it doesn't obscure the tutorial.
        // setCollapsed keeps this out of the player's own toggle record and the Objectives step
        if (collapseObjectives && window.objectivesPanel && !window.objectivesPanel.isCollapsed) {
            window.objectivesPanel.setCollapsed(true);
            this.collapsedObjectives = true;
        }

        this.createTutorialOverlay();
        this.showStep(0);
    }

    /**
     * Reopen the objectives panel if this tutorial collapsed it. A panel the player
     * collapsed (or reopened) themselves is left as it is.
     */
    restoreObjectivesPanel() {
        if (!this.collapsedObjectives) return;
        this.collapsedObjectives = false;
        if (window.objectivesPanel?.isCollapsed) window.objectivesPanel.setCollapsed(false);
    }

    /**
     * Create the tutorial overlay UI
     */
    createTutorialOverlay() {
        this.tutorialOverlay = document.createElement('div');
        this.tutorialOverlay.className = 'tutorial-overlay';
        this.tutorialOverlay.innerHTML = `
            <div class="tutorial-panel">
                <div class="tutorial-header">
                    <span class="tutorial-progress"></span>
                    <button class="tutorial-skip" title="Skip Tutorial" aria-label="Skip Tutorial" aria-live="polite">Skip<span class="tutorial-skip-rest"> Tutorial</span></button>
                </div>
                <h3 class="tutorial-title"></h3>
                <p class="tutorial-short"></p>
                <p class="tutorial-instruction"></p>
                <div class="tutorial-objective">
                    <strong>Objective:</strong>
                    <span class="tutorial-objective-text"></span>
                </div>
                <p class="tutorial-ready" role="status" aria-live="polite"></p>
                <div class="tutorial-actions">
                    <button class="tutorial-next" style="display: none;">Continue</button>
                </div>
            </div>
        `;

        document.body.appendChild(this.tutorialOverlay);

        // The panel is a strip at one edge (BL1)
        this.applyCompactLayout();
        if (!this.resizeHandler && typeof window.addEventListener === 'function') {
            this.resizeHandler = () => this.applyCompactLayout();
            window.addEventListener('resize', this.resizeHandler);
        }

        // Skip button
        const skipButton = this.tutorialOverlay.querySelector('.tutorial-skip');
        skipButton.addEventListener('click', (event) => this.pressSkip(event));
        // A held Enter auto-repeats into more clicks; only the first counts
        skipButton.addEventListener('keydown', (event) => {
            if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
        });

        // Next button
        this.tutorialOverlay.querySelector('.tutorial-next').addEventListener('click', () => {
            this.nextStep();
        });

        // Enter continues once the step is done (see onKeyDown for when it does not)
        if (!this.keyHandler) {
            this.keyHandler = (event) => this.onKeyDown(event);
            document.addEventListener('keydown', this.keyHandler);
        }
    }

    /**
     * True when something other than the game owns the keyboard: a minigame, a
     * conversation, a modal (confirm, game menu, the tutorial prompt) or a focused control.
     * Mirrors keysBelongToUi in core/player.js for Enter (the only key here: a focused button or field
     * keeps it in both), plus the conversation and aria-modal checks.
     */
    inputBelongsToOther(event) {
        if (window.MinigameFramework?.currentMinigame) return true;
        if (window.currentConversationNPCId || window.currentConversationMinigameType) return true;
        if ((window.openModalCount?.() || 0) > 0) return true;
        if (window.gameConfirmOpen?.()) return true;
        if (this.promptOpen) return true;
        if (window.gameMenu?.isOpen) return true;
        if (document.querySelectorAll) {
            for (const dialog of document.querySelectorAll(OTHER_DIALOG_SELECTOR)) {
                if (isShown(dialog)) return true;
            }
        }
        const target = event?.target;
        return !!(target && typeof target.closest === 'function' && target.closest(FOCUSABLE_CONTROL));
    }

    /**
     * Enter takes the Continue button once the step is complete. Space is not bound:
     * the game uses it to jump. A focused button (Continue itself, Skip) is left to its
     * own Enter handling, so one press never advances twice.
     */
    onKeyDown(event) {
        if (!this.active || !this.stepReady || event.key !== 'Enter') return;
        if (this.tutorialOverlay?.style?.visibility === 'hidden') return;   // a screen is open over the step
        if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
        if (this.inputBelongsToOther(event)) return;
        event.preventDefault?.();
        this.nextStep();
    }

    /**
     * Put the Continue button into its "ready" state: the words under the objective, a frame
     * on the button and a short cue. The class stays so the frame stays; only the cue
     * animation ends, after 3 steps, in CSS. Under prefers-reduced-motion it never animates.
     */
    setStepReady(nextButton) {
        this.stepReady = true;
        nextButton.classList.add('tutorial-next-ready');
        const ready = this.tutorialOverlay?.querySelector('.tutorial-ready');
        if (ready) ready.textContent = this.touchFirst ? TUTORIAL_READY_TEXT_TOUCH : TUTORIAL_READY_TEXT;
        this.revealReadyCue(ready, nextButton);
    }

    /**
     * In short windows (phone landscape) the panel scrolls and the new ready line and
     * Continue can sit below the fold. Scroll the panel, and only the panel, by the least
     * amount that shows the button, keeping the ready line in view if both fit. Instant
     * (assigning scrollTop never animates), no focus change, no window scroll. Does nothing
     * when already visible or when layout measures are unavailable (tests).
     */
    revealReadyCue(readyLine, nextButton) {
        try {
            const panel = this.tutorialOverlay?.querySelector('.tutorial-panel');
            if (!panel || !nextButton || typeof nextButton.getBoundingClientRect !== 'function'
                || typeof panel.getBoundingClientRect !== 'function') return;
            if (!(panel.scrollHeight > panel.clientHeight)) return;
            const box = panel.getBoundingClientRect();
            const btn = nextButton.getBoundingClientRect();
            const lineTop = readyLine && typeof readyLine.getBoundingClientRect === 'function'
                ? readyLine.getBoundingClientRect().top : btn.top;
            // The scrollport is the padding box: the panel's frame (border or border-image,
            // 18px in the themed skin) is not part of it. Leave room for the button's focus
            // outline (2px plus 2px offset).
            const innerTop = box.top + (panel.clientTop || 0);
            const innerBottom = innerTop + panel.clientHeight;
            let delta = btn.bottom + READY_OUTLINE_PX - innerBottom;
            if (!(delta > 0)) return;
            if (lineTop - delta < innerTop) delta = Math.max(0, lineTop - innerTop);
            if (!(delta > 0)) return;
            panel.scrollTop += delta;
        } catch (e) { /* cosmetic only */ }
    }

    clearStepReady() {
        this.stepReady = false;
        const overlay = this.tutorialOverlay;
        overlay?.querySelector('.tutorial-next')?.classList.remove('tutorial-next-ready');
        const ready = overlay?.querySelector('.tutorial-ready');
        if (ready) ready.textContent = '';
    }

    removeKeyHandler() {
        if (this.keyHandler) {
            document.removeEventListener('keydown', this.keyHandler);
            this.keyHandler = null;
        }
        if (this.resizeHandler) {
            window.removeEventListener?.('resize', this.resizeHandler);
            this.resizeHandler = null;
        }
        this.stepReady = false;
        this.disarmSkip();
    }

    /**
     * The Skip button: the first press changes its words, a second one in time skips.
     */
    pressSkip(event) {
        const button = this.tutorialOverlay?.querySelector('.tutorial-skip');
        if (!button) return;
        // A mouse or touch press (detail > 0) must not leave Skip focused: Space, the jump
        // key, would press it again. A keyboard user keeps focus for the second press.
        if (event?.detail > 0) button.blur();
        if (this.skipTimer !== null) {
            if (Date.now() - this.skipArmedAt >= SKIP_DOUBLE_EVENT_MS) this.skip();
            return;
        }
        this.skipArmedAt = Date.now();
        this.skipLabel = button.innerHTML;
        button.textContent = SKIP_ARMED_TEXT;
        button.title = SKIP_ARMED_TEXT;
        button.setAttribute('aria-label', SKIP_ARMED_TEXT);
        button.classList.add('tutorial-skip-armed');
        this.skipTimer = setTimeout(() => this.disarmSkip(), SKIP_ARMED_MS);
    }

    disarmSkip() {
        if (this.skipTimer === null) return;
        clearTimeout(this.skipTimer);
        this.skipTimer = null;
        const button = this.tutorialOverlay?.querySelector('.tutorial-skip');
        if (!button) return;
        button.innerHTML = this.skipLabel;
        button.title = 'Skip Tutorial';
        button.setAttribute('aria-label', 'Skip Tutorial');
        button.classList.remove('tutorial-skip-armed');
    }

    /**
     * The compact strip (BL1), on every screen: the full panel covered the player and the people
     * nearby, and on a phone took the taps steps 1 and 3 ask for. On a phone it is one strip at the top edge
     * (the bottom for the Objectives step, whose panel is at the top), on a computer a small box in
     * the bottom left corner (tutorial.css), with the step and one short line; Continue and Skip stay.
     */
    applyCompactLayout() {
        const overlay = this.tutorialOverlay;
        if (!overlay?.classList) return false;
        overlay.classList.add('tutorial-compact');
        return true;
    }

    /**
     * Show a specific tutorial step
     */
    showStep(stepIndex) {
        const counted = this.counted || this.steps;
        if (this.skipDone) {
            while (stepIndex < this.steps.length && (!counted.includes(this.steps[stepIndex])
                || this.stepAlreadyDone(this.steps[stepIndex]))) stepIndex++;
        }
        if (stepIndex >= this.steps.length) {
            this.complete();
            return;
        }

        // A half-pressed Skip does not carry over to the next step
        this.disarmSkip();
        this.clearHighlight();
        this.currentStep = stepIndex;
        const step = this.steps[stepIndex];
        if (step.casebookStep) casebook()?.markStarted?.(window);   // a reload resumes these
        else if (this.hasCasebookSteps) this.endCasebookSteps();    // into the basics: the casebook part is done
        // A scrolled panel (phone landscape) must start the next step at the top
        try {
            const panel = this.tutorialOverlay?.querySelector('.tutorial-panel');
            if (panel) panel.scrollTop = 0;
        } catch (e) { /* cosmetic only */ }

        // Update UI
        const overlay = this.tutorialOverlay;
        this.onSecondPanel = false;
        this.showProgress(step);
        overlay.querySelector('.tutorial-title').textContent = step.title;
        overlay.querySelector('.tutorial-instruction').textContent = step.instruction;
        overlay.querySelector('.tutorial-objective-text').textContent = step.objective;
        const shortLine = overlay.querySelector('.tutorial-short');
        if (shortLine) shortLine.textContent = step.short || step.objective;
        this.applyLive(step);
        if (overlay.dataset) overlay.dataset.place = step.place || 'top';
        if (this.casebookRun) {
            this.updateCasebookLayer(step);
            this.placeBelowTopBar();
        }

        // Remove completed class from objective
        const objectiveElement = overlay.querySelector('.tutorial-objective');
        if (objectiveElement) {
            objectiveElement.classList.remove('completed');
        }

        // Hide next button initially
        const nextButton = overlay.querySelector('.tutorial-next');
        nextButton.style.display = 'none';
        this.clearStepReady();

        // Start checking for completion
        this.checkStepCompletion(step, nextButton);
    }

    /**
     * Check if current step is completed
     */
    checkStepCompletion(step, nextButton) {
        let done = false;
        const interval = setInterval(() => {
            if (!this.active || this.currentStep !== this.steps.indexOf(step)) {
                clearInterval(interval);
                return;
            }
            // In a casebook run every step keeps its layer up to date (the strip goes while a screen
            // is open); casebook steps their highlight too. Once done, no highlight: during the "Done"
            // pause it would ask for the action again
            if (this.casebookRun) {
                this.applyLive(step);
                this.updateCasebookLayer(step, { done });
                this.placeBelowTopBar();
                if (step.casebookStep && !done) this.updateHighlight(step);
                if (done) return;
            }

            let complete = false;
            try { complete = !!step.checkComplete(); } catch (e) { complete = false; }
            if (complete) {
                done = true;
                // Step completed!
                const objectiveElement = this.tutorialOverlay.querySelector('.tutorial-objective');
                if (objectiveElement) {
                    objectiveElement.classList.add('completed');
                }

                nextButton.style.display = 'inline-block';
                nextButton.textContent = 'Continue →';
                this.setStepReady(nextButton);
                // Other missions: main's code, the check ends here
                if (!this.casebookRun) clearInterval(interval);

                // The player presses Continue, except for casebook steps done by doing them: a
                // Continue inside the casebook is out of reach of Enter, so they move on by themselves
                if (step.autoAdvance) {
                    this.clearHighlight();
                    clearTimeout(this.autoAdvanceTimer);
                    this.autoAdvanceTimer = setTimeout(() => {
                        this.autoAdvanceTimer = null;
                        if (this.active && this.steps[this.currentStep] === step) this.nextStep();
                    }, CASEBOOK_AUTO_ADVANCE_MS);
                }
            }
        }, 100);
    }

    /** Done before it was asked (the opening chat showed the casebook and its key, say). */
    stepAlreadyDone(step) {
        try { return !!step.checkComplete(); } catch (e) { return false; }
    }

    /**
     * The basics in a casebook run: walking and talking in one step, then Combat (when the mission has it).
     * Holding to walk, running, the inventory (the laptop step taught it) and the objectives step are
     * left out, and each step moves on by itself once done. Other missions keep the full basics.
     */
    casebookBasics(steps, tap) {
        const drop = new Set(['Movement', 'Running', 'Interaction', 'Alternative Movement', 'Hold to Walk', 'Inventory', 'Objectives']);
        const press = tap ? 'Tap' : 'Click';
        const walk = this.isMobile ? {
            title: 'Walk and talk',
            instruction: `${press} the ground to walk there. ${press} a person to talk, or an object to use it.`,
            objective: 'Walk somewhere, then talk to someone or use something.',
            short: `${press} the ground to walk, then ${press.toLowerCase()} a person to talk.`,
            checkComplete: () => this.playerMoved && this.playerInteracted
        } : {
            title: 'Walk and talk',
            instruction: 'Walk with W, A, S and D, or click the ground. Click a person to talk, or an object to use it. E works too when you stand next to them.',
            objective: 'Walk somewhere, then talk to someone or use something.',
            short: 'Walk with WASD or click the ground, then click a person to talk.',
            checkComplete: () => (this.playerMoved || this.playerClickedToMove) && this.playerInteracted
        };
        return [walk, ...steps.filter((s) => !drop.has(s.title))].map((s) => ({ ...s, autoAdvance: true }));
    }

    /** Casebook runs on a phone: a strip at the top sits below the top bar, never over it. */
    placeBelowTopBar() {
        const overlay = this.tutorialOverlay;
        if (!overlay?.style?.setProperty) return;
        let px = 0;
        if (!this.overMinigame && isCompactHud() && (overlay.dataset?.place || 'top') === 'top') {
            try {
                const z = parseFloat(window.getComputedStyle(overlay).getPropertyValue('--hud-zoom')) || 1;
                px = Math.max(0, Math.round((measureHud(document, window).topBarBottom || 0) / z));
            } catch (e) { px = 0; }
        }
        const v = `${px}px`;
        if (overlay.style.getPropertyValue('--tutorial-top-clear') !== v) overlay.style.setProperty('--tutorial-top-clear', v);
    }

    /** "Step n of m". A step's second panel has the next number. */
    showProgress(step) {
        const el = this.tutorialOverlay?.querySelector('.tutorial-progress');
        if (!el) return;
        const counted = this.counted || this.steps;
        const key = countKeys(step)[this.onSecondPanel ? 1 : 0];
        const ids = this.countIds?.includes(key) ? this.countIds : counted.flatMap(countKeys);
        el.textContent = `Step ${ids.indexOf(key) + 1} of ${ids.length}`;
    }

    /** A casebook step's words for what is on screen now (the laptop over the button, the casebook open on the clue). */
    applyLive(step) {
        if (!step?.live || !this.tutorialOverlay) return;
        let now = null;
        try { now = step.live(); } catch (e) { now = null; }
        if (!now) return;
        // Once on the second panel the number stays there: it never counts backwards
        if (now.second && step.secondPanel && !this.onSecondPanel) {
            this.onSecondPanel = true;
            this.showProgress(step);
        }
        const set = (sel, text) => {
            const el = this.tutorialOverlay.querySelector(sel);
            if (el && el.textContent !== text) el.textContent = text;
        };
        set('.tutorial-instruction', now.instruction);
        set('.tutorial-objective-text', now.objective);
        set('.tutorial-short', `${now.instruction} ${now.objective}`);
    }

    /** The highlight on the element a casebook step points at (one at a time). */
    updateHighlight(step) {
        let el = null;
        try { el = step.target?.() || null; } catch (e) { el = null; }
        if (el === this.highlighted) return;
        this.clearHighlight();
        if (el?.classList) {
            // A tray slot may be scrolled off the end of a phone's strip. Once per new target, so the
            // player can still scroll the strip while the step waits
            window.revealTraySlot?.(el);
            el.classList.add(TARGET_CLASS);
            this.highlighted = el;
        }
    }

    clearHighlight() {
        this.highlighted?.classList?.remove(TARGET_CLASS);
        this.highlighted = null;
    }

    /**
     * Over the casebook, laptop or OSINT a casebook step's panel goes above the scene, as the strip,
     * at the foot (the phone casebook's Key bar is at the top); elsewhere it is at the top. Either way
     * the strip goes to the other end when its box would cover the element the step points at (measured),
     * and toast and clue cards are kept off that element too. The scene's shell gets padding the strip's
     * height, so its last row can still be scrolled clear.
     */
    updateCasebookLayer(step, { done = false } = {}) {
        const overlay = this.tutorialOverlay;
        if (!overlay?.classList) return;
        let over = false;
        if (step?.casebookStep) {
            try { over = !!casebook()?.inTutorialScene?.(window); } catch (e) { over = false; }
        }
        if (over !== this.overMinigame) {
            this.overMinigame = over;
            overlay.classList.toggle(OVER_MINIGAME_CLASS, over);
            this.applyCompactLayout();
        }
        // The strip lies above everything, so it goes away rather than cover a close button or a
        // dialog: a dialog in one of its own scenes, any other screen, and for a basics step any screen
        // at all (the step waits until the player has closed it)
        const scene = window.MinigameFramework?.currentMinigame;
        const covering = over
            ? !!scene?.container?.querySelector?.(SCENE_DIALOGS)
            : (!!scene && !scene._ending)
                || (typeof document !== 'undefined' && !!document.querySelector?.('.game-confirm-overlay'));
        if (overlay.style) overlay.style.visibility = covering ? 'hidden' : '';
        const preferred = over ? 'bottom' : (step?.place || 'top');
        if (!step?.casebookStep || !overlay.dataset) {
            if (overlay.dataset && overlay.dataset.place !== preferred) overlay.dataset.place = preferred;
            this.setStripRoom(over, preferred);
            this.releaseCards();
            return;
        }
        // What the step points at now, not this.highlighted: that is refreshed after this, so as a scene
        // opened the strip dodged the tray button behind it and stayed at the wrong end
        let target = null;
        if (!done) { try { target = step.target?.() || null; } catch (e) { target = null; } }
        // A new step, a scene opened or closed, or a new target: back to the usual end. Otherwise the
        // strip stays where it is, so it never hops between the two while nothing has changed
        const key = `${this.currentStep}|${over}`;
        if (key !== this.placeKey || (target && target !== this.placeTarget)) {
            this.placeKey = key;
            this.placeTarget = target;
            overlay.dataset.place = preferred;
            this.placeCovered = null;
        }
        const box = rectOf(overlay.querySelector?.('.tutorial-panel'));
        const hit = grow(rectOf(target), TARGET_CLEARANCE_PX);
        // Only the strip can change ends; the full panel of a wide screen has one spot
        if (overlay.classList.contains('tutorial-compact') && rectsOverlap(box, hit)) {
            const atTop = overlay.dataset.place === 'top';
            const vh = window.innerHeight;
            const gap = atTop ? box.top : vh - box.bottom;
            const other = atTop ? 'bottom' : 'top';
            // The other end's box is only a guess (the top one sits below the top bar, the foot one does
            // not), so remember where the target was when an end was seen to cover it. With both ends
            // covering it the strip stays at the usual one, rather than hopping between them
            const seen = this.placeCovered || (this.placeCovered = {});
            seen[overlay.dataset.place] = hit;
            const was = seen[other];
            const still = !!was && Math.abs(was.top - hit.top) < box.height && Math.abs(was.left - hit.left) < box.height;
            if (still) overlay.dataset.place = preferred;
            else if (!rectsOverlap(boxAt(box, atTop ? vh - gap - box.height : gap), hit)) overlay.dataset.place = other;
        }
        this.setStripRoom(over, overlay.dataset.place);
        this.placeCards(hit);
    }

    /**
     * The "Noted" toast (and the clue card) lie above the strip. One that covers the strip or the
     * target goes to the other end of the screen from the strip, or just inside the strip's end,
     * whichever leaves the target clear. It stays moved until it has gone.
     */
    placeCards(hit) {
        if (typeof document === 'undefined' || !document.getElementById) return;
        const strip = rectOf(this.tutorialOverlay?.querySelector?.('.tutorial-panel'));
        const atTop = this.tutorialOverlay?.dataset?.place === 'top';
        const vh = window.innerHeight;
        for (const id of CARD_IDS) {
            const el = document.getElementById(id);
            const r = rectOf(el);
            if (!el?.classList) continue;
            if (!r || !(r.height > 0)) { this.releaseCard(el); continue; }
            if (!el.classList.contains(CARD_MOVED_CLASS) && !rectsOverlap(r, hit) && !rectsOverlap(r, strip)) continue;
            const far = atTop ? vh - r.height - CARD_GAP_PX : CARD_GAP_PX;
            let near = far;
            if (strip) near = atTop ? strip.bottom + CARD_GAP_PX : strip.top - CARD_GAP_PX - r.height;
            const top = [far, near].find((y) => y >= 0 && !rectsOverlap(boxAt(r, y), hit)) ?? far;
            let zoom = 1;
            try { zoom = parseFloat(window.getComputedStyle?.(el)?.zoom) || 1; } catch (e) { zoom = 1; }
            el.style.setProperty('--tutorial-card-top', `${Math.max(0, Math.round(top / zoom))}px`);
            el.classList.add(CARD_MOVED_CLASS);
        }
    }

    releaseCard(el) {
        el?.classList?.remove(CARD_MOVED_CLASS);
        el?.style?.removeProperty?.('--tutorial-card-top');
    }

    releaseCards() {
        if (typeof document === 'undefined' || !document.getElementById) return;
        for (const id of CARD_IDS) this.releaseCard(document.getElementById(id));
    }

    setStripRoom(over, place) {
        const body = typeof document !== 'undefined' ? document.body : null;
        body?.classList?.toggle?.(STRIP_BODY_CLASS, !!over);
        const style = typeof document !== 'undefined' ? document.documentElement?.style : null;
        if (!style?.setProperty) return;
        let h = 0;
        if (over) {
            try { h = Math.ceil(this.tutorialOverlay?.querySelector?.('.tutorial-panel')?.getBoundingClientRect?.().height || 0); } catch (e) { h = 0; }
            if (h > 0) h += 8; // the strip sits 4px off the edge, plus 4px clear
        }
        style.setProperty('--tutorial-strip-top', over && place === 'top' ? `${h}px` : '0px');
        style.setProperty('--tutorial-strip-bottom', over && place !== 'top' ? `${h}px` : '0px');
    }

    /** Everything the casebook steps put on the page goes, and their progress is closed. */
    endCasebookSteps() {
        clearTimeout(this.autoAdvanceTimer);
        this.autoAdvanceTimer = null;
        this.clearHighlight();
        this.overMinigame = false;
        this.placeKey = null;
        if (this.tutorialOverlay?.style) this.tutorialOverlay.style.visibility = '';
        this.setStripRoom(false, 'top');
        this.releaseCards();
        if (this.hasCasebookSteps) {
            try { casebook()?.markDone?.(window); } catch (e) { /* the tutorial still ends */ }
        }
        this.hasCasebookSteps = false;
    }

    /**
     * Advance to next step
     */
    nextStep() {
        this.showStep(this.currentStep + 1);
    }

    /**
     * Complete the tutorial
     */
    complete() {
        this.active = false;
        this.markCompleted();
        this.endCasebookSteps();
        this.removeKeyHandler();
        this.restoreObjectivesPanel();

        if (this.tutorialOverlay) {
            document.body.removeChild(this.tutorialOverlay);
            this.tutorialOverlay = null;
        }

        // Show completion message
        if (window.showNotification) {
            window.showNotification(
                'Look around when you like. Check your objectives in the top-left corner!',
                'success',
                'Tutorial Complete!',
                5000
            );
        }

        if (this.onComplete) {
            this.onComplete();
        }
    }

    /**
     * Skip the tutorial
     */
    skip() {
        this.active = false;
        this.markCompleted();
        this.endCasebookSteps();
        this.removeKeyHandler();
        this.restoreObjectivesPanel();

        if (this.tutorialOverlay) {
            document.body.removeChild(this.tutorialOverlay);
            this.tutorialOverlay = null;
        }

        if (this.onComplete) {
            this.onComplete();
        }
    }

    /**
     * Notify tutorial of player movement
     */
    notifyPlayerMoved() {
        if (this.active) {
            this.playerMoved = true;
        }
    }

    /**
     * Notify tutorial of click-to-move
     */
    notifyPlayerClickedToMove() {
        if (this.active) {
            this.playerClickedToMove = true;
        }
    }

    /**
     * Notify tutorial that the player used hold-to-walk (held the press to walk
     * continuously toward the cursor/finger)
     */
    notifyPlayerUsedHoldWalk() {
        if (this.active) {
            this.playerUsedHoldWalk = true;
        }
    }

    /**
     * Notify tutorial of inventory item click
     */
    notifyPlayerClickedInventoryItem() {
        if (this.active) {
            this.playerClickedInventoryItem = true;
        }
    }

    /**
     * Notify tutorial of player interaction
     */
    notifyPlayerInteracted() {
        if (this.active) {
            this.playerInteracted = true;
        }
    }

    /**
     * Notify tutorial of player running
     */
    notifyPlayerRan() {
        if (this.active) {
            this.playerRan = true;
        }
    }

    /**
     * Notify tutorial that the player raised the guard (Q or the Block
     * button). Completes the combat step's "toggled" half, which used to be
     * switching to an attack mode before the toggle was replaced.
     */
    notifyBlocked() {
        this.notifyCombatModeToggled();
    }

    /**
     * Notify tutorial that the player switched to a combat mode (jab or cross)
     */
    notifyCombatModeToggled() {
        if (this.active) {
            this.playerToggledCombatMode = true;
        }
    }

    /**
     * Notify tutorial that the player attacked while in a combat mode
     */
    notifyAttackedInCombatMode() {
        if (this.active) {
            this.playerAttackedInCombatMode = true;
        }
    }

    /**
     * True while the step on screen asks for a punch: until Continue or Skip, so a second try after
     * "Done" is still practice. Punches then count but reach nobody calm (player-combat.js).
     */
    isPractisingAttack() {
        return this.active && this.steps[this.currentStep]?.practiceAttack === true;
    }

    /** Mythos was switched on (mythos-cast.js arm): its button or M. Nothing is spent by that. Counts only on its own step, so the step is always read. */
    notifyMythosOn() {
        if (this.active && this.steps[this.currentStep]?.mythos) this.playerSwitchedMythosOn = true;
    }

    /**
     * Notify tutorial that the player toggled the objectives panel
     */
    notifyObjectivesToggled() {
        // The player's own toggle: the panel is theirs now, so the end of the run leaves it alone
        this.collapsedObjectives = false;
        if (this.active) {
            this.playerToggledObjectives = true;
        }
    }

    /**
     * Relaunch the tutorial from the beginning (e.g. triggered from preferences modal)
     */
    relaunch() {
        this.playerMoved = false;
        this.playerInteracted = false;
        this.playerRan = false;
        this.playerClickedToMove = false;
        this.playerUsedHoldWalk = false;
        this.playerClickedInventoryItem = false;
        this.playerToggledCombatMode = false;
        this.playerAttackedInCombatMode = false;
        this.playerToggledObjectives = false;
        this.playerSwitchedMythosOn = false;

        localStorage.removeItem(TUTORIAL_STORAGE_KEY);
        localStorage.removeItem(TUTORIAL_DECLINED_KEY);
        const globals = window.gameState?.globalVariables;
        if (globals) {
            globals[TUTORIAL_COMPLETED_GLOBAL] = false;
            globals[TUTORIAL_DECLINED_GLOBAL] = false;
        }

        this.removeKeyHandler();
        // The casebook steps start again too (a clue already found still counts)
        clearTimeout(this.autoAdvanceTimer);
        this.autoAdvanceTimer = null;
        this.clearHighlight();
        this.overMinigame = false;
        this.hasCasebookSteps = false;
        this.placeKey = null;
        this.setStripRoom(false, 'top');
        this.releaseCards();
        try { casebook()?.resetProgress?.(window); } catch (e) { /* the basics still start */ }
        if (this.active && this.tutorialOverlay) {
            document.body.removeChild(this.tutorialOverlay);
            this.tutorialOverlay = null;
            this.active = false;
        }

        this.start(this.onComplete);
    }

    /**
     * Reset tutorial progress (for testing)
     */
    static resetTutorial() {
        localStorage.removeItem(TUTORIAL_STORAGE_KEY);
        localStorage.removeItem(TUTORIAL_DECLINED_KEY);
        const globals = window.gameState?.globalVariables;
        if (globals) {
            globals[TUTORIAL_COMPLETED_GLOBAL] = false;
            globals[TUTORIAL_DECLINED_GLOBAL] = false;
        }
    }
}

// Create singleton instance
let tutorialManagerInstance = null;

export function getTutorialManager() {
    if (!tutorialManagerInstance) {
        tutorialManagerInstance = new TutorialManager();
    }
    return tutorialManagerInstance;
}

// Expose to window for easy access
if (typeof window !== 'undefined') {
    window.getTutorialManager = getTutorialManager;
    window.resetTutorial = TutorialManager.resetTutorial;
    window.relaunchTutorial = () => getTutorialManager().relaunch();
}
