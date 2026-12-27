import { MinigameScene } from '../framework/base-minigame.js';
import { attachContinueHandlers, startDesktopHold, DESKTOP_HOLD_MS, titleScreenName, titleScreenSubtitle,
    titleScreenArt,
    titleScreenStyle, buildCaTitleDom, continueHintText, continuePromptText, setCaBar, caBarSegments } from './title-screen-input.js';
import { isDesktopApp } from '../../utils/desktop-app.js';

// Load title screen CSS
const titleScreenCSS = document.createElement('link');
titleScreenCSS.rel = 'stylesheet';
titleScreenCSS.href = '/break_escape/css/title-screen.css';
titleScreenCSS.id = 'title-screen-css';
if (!document.getElementById('title-screen-css')) {
    document.head.appendChild(titleScreenCSS);
}
// Cyber Aware loading screen (mission.json "title_style": "ca"); only linked for those missions,
// so the SAFETYNET screen never loads it.
function ensureCaCss() {
    if (document.getElementById('title-screen-ca-css')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/break_escape/css/title-screen-ca.css';
    link.id = 'title-screen-ca-css';
    document.head.appendChild(link);
}

/**
 * Title Screen Minigame
 * Phase 1: Hacktivity logo fades in, zooms to 200%, fades out.
 * Phase 2: Mission display_name (or the scenario's titleScreenName, see titleScreenName) typed out terminal-style with blinking cursor.
 * Phase 3: "Continue?" prompt — player gesture required before closing.
 *          This also satisfies the browser's autoplay policy for audio.
 *          In the Hacktivity desktop app (isDesktopApp) there is no prompt: the player has just
 *          clicked "Start mission" in the shell and the app lifts the autoplay policy, so the name
 *          is held for DESKTOP_HOLD_MS and the card closes once game_loaded has fired (typing
 *          "Loading..." meanwhile). A click, Space or Enter skips the hold.
 */
export class TitleScreenMinigame extends MinigameScene {
    constructor(container, params) {
        super(container, params);
        this.autoCloseTimeout = params?.autoCloseTimeout ?? 3000;
        // After a KO Respawn that boots into a combat.respawnCheckpoint (and only then): no Continue?
        // click, closes on game_loaded. autoContinueWhen is asked at game_loaded, once the scenario is
        // loaded (the card opens before it is); autoContinue is a fixed yes for tests and callers.
        this.autoContinue = !!params?.autoContinue;
        this.autoContinueWhen = typeof params?.autoContinueWhen === 'function' ? params.autoContinueWhen : null;
    }

    init() {
        this._caStyle = titleScreenStyle(window.breakEscapeConfig) === 'ca';
        if (this._caStyle) {
            this._initCa();
            return;
        }
        // Opt-in painted backdrop (mission.json "title_art"); missions without it are unchanged.
        const artUrl = titleScreenArt(window.breakEscapeConfig);
        // Optional line under the name (scenario "titleScreenSubtitle"); missions without it get no element.
        const subtitle = titleScreenSubtitle(window.breakEscapeConfig);
        this.container.innerHTML = `
            <div class="title-screen-container${artUrl ? ' has-art' : ''}" data-blocks-ring>
                ${artUrl ? `<div class="title-screen-art" style="background-image: url('${artUrl}');"></div>` : ''}
                <img src="/break_escape/assets/logos/hacktivity-logo.svg" alt="Hacktivity Logo" class="title-screen-logo">
                <div class="title-screen-title" style="visibility: hidden;">
                    <span class="title-screen-typed-text"></span><span class="title-screen-cursor">█</span>
                </div>${subtitle ? `
                <div class="title-screen-subtitle" style="visibility: hidden;"></div>` : ''}
                <div class="title-screen-prompt" style="visibility: hidden;">${continuePromptText()}<span class="title-screen-prompt-hint">${continueHintText()}</span></div>
            </div>
        `;

        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            position: fixed;
            top: 0;
            left: 0;
            z-index: 10000;
            display: flex;
            justify-content: center;
            align-items: center;
            background: #1a1a1a;
            margin: 0;
            padding: 0;
        `;

        this.titleScreenContainer = this.container.querySelector('.title-screen-container');
        // Filled as text, never markup. Hidden but already in the layout, so nothing jumps later.
        if (subtitle) this.container.querySelector('.title-screen-subtitle').textContent = subtitle;
        this._typingStarted = false;
        this._typingTimer = null;
        this._phaseTimer = null;
        this._ended = false;
        this._loadingTimer = null;
        this._typingDone = false;
        this._gameLoaded = false;
        this._playerClicked = false;
        this._clickHandler = null;
        this._detachContinue = null;
    }

    // Cyber Aware branch: the bands-and-seam-bar screen (D350). Same phases and game_loaded hook
    // as the SAFETYNET screen, but no logo zoom, typed text, CRT overlay or green.
    _initCa() {
        ensureCaCss();
        this.container.innerHTML = '<div class="title-screen-container ca-title" data-blocks-ring></div>';
        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            position: fixed;
            top: 0;
            left: 0;
            z-index: 10000;
            display: flex;
            justify-content: center;
            align-items: center;
            background: #000;
            margin: 0;
            padding: 0;
        `;
        this.titleScreenContainer = this.container.querySelector('.title-screen-container');
        this._ca = buildCaTitleDom(document, this.titleScreenContainer, window.breakEscapeConfig,
            titleScreenArt(window.breakEscapeConfig));
        this._ended = false;
        this._loadingTimer = null;
        this._gameLoaded = false;
        this._playerClicked = false;
        this._detachContinue = null;
        this._caStart = Date.now();
        setCaBar(this._ca.bar, 0);
    }

    _caTick() {
        if (this._ended || !this._ca) return;
        setCaBar(this._ca.bar, caBarSegments(Date.now() - this._caStart, this._gameLoaded));
    }

    _caReady() {
        if (this._ended) return;
        const { status, hint } = this._ca;
        const proceed = () => {
            this._detachContinue = null;
            this._playerClicked = true;
            if (this._gameLoaded) {
                this.complete(true);
            } else {
                status.textContent = 'LOADING';
                hint.textContent = '';
            }
        };
        if (isDesktopApp()) {
            this._detachContinue = startDesktopHold(this.container, document, DESKTOP_HOLD_MS, proceed);
            return;
        }
        status.textContent = continuePromptText().toUpperCase();
        hint.textContent = continueHintText();
        this._detachContinue = attachContinueHandlers(this.container, document, proceed);
    }

    start() {
        super.start();
        console.log('🎬 Title Screen started');

        if (this._caStyle) {
            // The bar creeps while the world builds and fills on game_loaded.
            this._loadingTimer = setInterval(() => this._caTick(), 150);
            this._phaseTimer = setTimeout(() => { this._phaseTimer = null; this._caReady(); }, 2500);
        }

        if (!this._caStyle) {
            const logo      = this.container.querySelector('.title-screen-logo');
            const titleEl   = this.container.querySelector('.title-screen-title');
            const typedText = this.container.querySelector('.title-screen-typed-text');
            const promptEl  = this.container.querySelector('.title-screen-prompt');

            // Fade the backdrop in (CSS drops the transition under prefers-reduced-motion).
            const art = this.container.querySelector('.title-screen-art');
            if (art) requestAnimationFrame(() => art.classList.add('is-in'));

            // Phase 1 → 2: fixed timer matching the CSS animation duration.
            // animationend is unreliable when CSS loads async after the element is in the DOM.
            this._phaseTimer = setTimeout(() => {
                this._phaseTimer = null;
                if (this._ended) return;
                logo.style.visibility = 'hidden';
                titleEl.style.visibility = 'visible'; // cursor blinks immediately
                this._startTyping(typedText, promptEl);
            }, 2500);
        }

        if (this.autoContinue) this._playerClicked = true;

        // game_loaded fires when the world finishes building.
        // We close only when BOTH this fires AND the player has clicked.
        this._onGameLoaded = () => {
            window.eventDispatcher?.off('game_loaded', this._onGameLoaded);
            this._onGameLoaded = null;
            console.log('🎬 Title screen: game_loaded received');
            this._gameLoaded = true;
            if (this._caStyle) this._caTick();
            if (!this._playerClicked && this.autoContinueWhen) {
                let yes = false;
                try { yes = !!this.autoContinueWhen(); } catch (err) { yes = false; }
                if (yes) this._playerClicked = true;
            }
            if (this._playerClicked) {
                this.complete(true);
            }
        };

        if (window.eventDispatcher) {
            window.eventDispatcher.on('game_loaded', this._onGameLoaded);
        } else {
            console.warn('🎬 Title screen: eventDispatcher not ready');
            this._gameLoaded = true; // treat as loaded so click closes immediately
            if (this.autoContinue) this.complete(true);
        }

        if (this.autoCloseTimeout) {
            // Dev/test mode: auto-close after timeout, no click required.
            this.autoCloseTimer = setTimeout(() => {
                console.log('⏱️ Title screen auto-closing after timeout');
                this.complete(true);
            }, this.autoCloseTimeout);
        } else {
            // Failsafe: close after 2 minutes even if player never clicks.
            this.autoCloseTimer = setTimeout(() => {
                if (window.MinigameFramework?.currentMinigame === this) {
                    console.log('⏱️ Title screen: failsafe close');
                    this.complete(true);
                }
            }, 120000);
        }
    }

    _startTyping(typedTextEl, promptEl) {
        if (this._ended || this._typingStarted) return;
        this._typingStarted = true;

        const name = titleScreenName(window.breakEscapeConfig);
        const CHAR_DELAY = 85;
        let i = 0;

        const tick = () => {
            if (i < name.length) {
                typedTextEl.textContent = name.slice(0, ++i);
                this._typingTimer = setTimeout(tick, CHAR_DELAY);
            } else {
                this._onTypingComplete(promptEl);
            }
        };
        this._typingTimer = setTimeout(tick, CHAR_DELAY);
    }

    _onTypingComplete(promptEl) {
        if (this._ended) return;
        this._typingDone = true;

        const subtitleEl = this.container.querySelector('.title-screen-subtitle');
        if (subtitleEl) subtitleEl.style.visibility = 'visible';

        if (isDesktopApp()) {
            this._detachContinue = startDesktopHold(this.container, document, DESKTOP_HOLD_MS, () => {
                this._detachContinue = null;
                this._playerClicked = true;
                if (this._gameLoaded) {
                    this.complete(true);
                } else {
                    promptEl.style.animation = 'none';
                    promptEl.style.visibility = 'visible';
                    this._typeLoadingPrompt(promptEl);
                }
            });
            return;
        }

        promptEl.style.visibility = 'visible';

        // A click anywhere, Space or Enter continues (title-screen-input.js).
        // The handlers detach themselves after the first use.
        this._detachContinue = attachContinueHandlers(this.container, document, () => {
            this._detachContinue = null;
            this._playerClicked = true;
            if (this._gameLoaded) {
                this.complete(true);
            } else {
                // Stop the pulse and type the loading state
                promptEl.style.animation = 'none';
                this._typeLoadingPrompt(promptEl);
            }
        });
    }

    _typeLoadingPrompt(promptEl) {
        const LOADING_TEXT = 'Loading';
        const CHAR_DELAY = 85;
        const DOT_DELAY = 700;

        promptEl.textContent = '';
        let i = 0;

        const typeLoading = () => {
            if (i < LOADING_TEXT.length) {
                promptEl.textContent = LOADING_TEXT.slice(0, ++i);
                this._loadingTimer = setTimeout(typeLoading, CHAR_DELAY);
            } else {
                this._loadingTimer = setTimeout(addDot, DOT_DELAY);
            }
        };

        const addDot = () => {
            promptEl.textContent += '.';
            this._loadingTimer = setTimeout(addDot, DOT_DELAY);
        };

        this._loadingTimer = setTimeout(typeLoading, CHAR_DELAY);
    }

    complete(success) {
        console.log('🎬 Title screen closing');
        if (this.autoCloseTimer) clearTimeout(this.autoCloseTimer);
        super.complete(success);
    }

    cleanup() {
        this._ended = true;
        if (this._phaseTimer) { clearTimeout(this._phaseTimer); this._phaseTimer = null; }
        if (this.autoCloseTimer) clearTimeout(this.autoCloseTimer);
        if (this._typingTimer) clearTimeout(this._typingTimer);
        if (this._onGameLoaded) {
            window.eventDispatcher?.off('game_loaded', this._onGameLoaded);
            this._onGameLoaded = null;
        }
        if (this._loadingTimer) { clearTimeout(this._loadingTimer); clearInterval(this._loadingTimer); }
        if (this._clickHandler) {
            this.container.removeEventListener('click', this._clickHandler);
            this._clickHandler = null;
        }
        if (this._detachContinue) {
            this._detachContinue();
            this._detachContinue = null;
        }
        super.cleanup();
    }
}

/**
 * Helper function to start the title screen minigame
 */
export function startTitleScreenMinigame(params = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not initialized');
        return;
    }

    const container = document.createElement('div');
    container.className = 'minigame-container';
    container.style.cssText = `
        width: 100%;
        height: 100%;
        position: fixed;
        top: 0;
        left: 0;
        z-index: 10000;
        display: flex;
        justify-content: center;
        align-items: center;
        background: rgba(26, 26, 26, 0.95);
    `;
    document.body.appendChild(container);

    return window.MinigameFramework.startMinigame('title-screen', container, {
        title: 'BreakEscape',
        hideGameDuringMinigame: false,
        showCancel: false,
        headerElement: null,
        disableGameInput: true,
        ...params
    });
}
