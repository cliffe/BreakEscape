import { MinigameScene } from '../framework/base-minigame.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { applyActions } from '../../systems/apply-actions.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { resolveConditionalText } from '../../utils/conditional-text.js';
import { escapeHtml } from '../../utils/escape-html.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';

// Scenario text is plain text: escape it once before it goes into HTML

/**
 * ESD Pushbutton Minigame
 *
 * Fully scenario-driven. All Albion-specific values come from scenarioData
 * (passed as params via startEsdPushbuttonMinigame).
 *
 * Required params:
 *   label              — panel label text (e.g. "EMERGENCY SHUTDOWN - RACKS A1-A4")
 *   authVar            — global var that must be true before the button is armed
 *   activatedVar       — global var written true on activation (also used to resume state)
 *   completionActions  — actions[] fired on confirm (set_global, complete_task, etc.)
 *
 * Optional params:
 *   confirmDesc        — first line of confirm modal (default: "This action is irreversible.")
 *   confirmTitle       — heading of the confirm modal (default: "CONFIRM EMERGENCY SHUTDOWN?")
 *   confirmButtonText  — text of the confirm button (default: "CONFIRM - INITIATE SHUTDOWN")
 *   unauthorizedText   — status text when authVar is not yet set
 *   unauthorizedTextVariants — [{ condition, text }] state-aware overrides of unauthorizedText;
 *                      first matching condition (globalVars syntax) wins
 *   alreadyActiveText  — status text shown on reopen when already activated
 *   confirmedText      — status text shown immediately after confirming activation
 *   conditionalActions — [{ ifGlobalFalse: 'varName', actions: [] }] for conditional side-effects
 */

export class EsdPushbuttonMinigame extends MinigameScene {
    // The X sits inside the yellow panel, clear of the label (critique B X4)
    static closeInsideFrame = true;

    closeAnchor() {
        return this.gameContainer?.querySelector?.('.esd-panel') || this.gameContainer;
    }

    constructor(container, params) {
        params = params || {};
        const sd = params.lockable?.scenarioData?.minigameData || {};

        super(container, {
            ...params,
            showCancel: true,
            title:      sd.title      || 'Emergency Shutdown Control',
            cancelText: sd.cancelText || 'Cancel',
        });

        this._sd            = sd;
        this.state          = 'ARMED_GUARD_DOWN';
        this.guardElement   = null;
        this.buttonElement  = null;
        this.confirmModal   = null;
        this.confirmButton  = null;
        this.cancelButton   = null;
        this.statusElement  = null;
        this.ledElement     = null;
        this.lockable       = params.lockable || null;
        this.authorizationGranted = false;
        this.alreadyActivated     = false;
    }

    init() {
        super.init();

        this.container.className  += ' esd-pushbutton-minigame-container';
        this.gameContainer.className += ' esd-pushbutton-game-container';
        this.headerElement.style.display = 'none';

        const globals      = window.gameState?.globalVariables || {};
        const authVar      = this._sd.authVar      || 'esd_authorized';
        const activatedVar = this._sd.activatedVar || 'esd_activated';

        this.authorizationGranted = globals[authVar]      === true;
        this.alreadyActivated     = globals[activatedVar] === true;

        this.render();
        this.applyInitialState();
    }

    start() {
        super.start();
        this._moreBelow = attachMoreBelowCue(this.gameContainer?.querySelector?.('.esd-panel'));

        if (this.guardElement) {
            this.addEventListener(this.guardElement,  'click', () => this.handleGuardFlip());
        }
        if (this.buttonElement) {
            this.addEventListener(this.buttonElement, 'click', () => this.handleButtonPress());
        }
        if (this.confirmButton) {
            this.addEventListener(this.confirmButton, 'click', () => this.handleConfirm());
        }
        if (this.cancelButton) {
            this.addEventListener(this.cancelButton,  'click', () => this.hideConfirmModal());
        }
    }

    render() {
        const label       = this._sd.label       || 'EMERGENCY SHUTDOWN';
        const confirmDesc = this._sd.confirmDesc || 'This action is irreversible without manual reset.';

        const confirmTitle = typeof this._sd.confirmTitle === 'string' && this._sd.confirmTitle
            ? this._sd.confirmTitle : 'CONFIRM EMERGENCY SHUTDOWN?';
        const confirmButtonText = typeof this._sd.confirmButtonText === 'string' && this._sd.confirmButtonText
            ? this._sd.confirmButtonText : 'CONFIRM - INITIATE SHUTDOWN';

        this.gameContainer.innerHTML = `
            <div class="esd-panel pixel-scroll">
                <div class="esd-label">${escapeHtml(displayDashes(label))}</div>
                <div class="esd-housing">
                    <div class="esd-guard" id="esd-guard" aria-label="Safety Guard"></div>
                    <button class="esd-button" id="esd-button" aria-label="ESD Button" disabled></button>
                    <div class="esd-led" id="esd-led" aria-label="Status LED"></div>
                </div>
                <div class="esd-status" id="esd-status">Click the flap to lift it, then press the button.</div>
            </div>
            <div class="esd-confirm-modal" id="esd-confirm-modal" aria-hidden="true">
                <div class="esd-confirm-card">
                    <button type="button" class="minigame-close-button esd-confirm-close" id="esd-confirm-x" aria-label="Close: do not press">&times;</button>
                    <h3>${escapeHtml(displayDashes(confirmTitle))}</h3>
                    <p>${escapeHtml(displayDashes(confirmDesc))}</p>
                    <div class="esd-confirm-actions">
                        <button class="esd-confirm" id="esd-confirm">${escapeHtml(displayDashes(confirmButtonText))}</button>
                    </div>
                </div>
            </div>
        `;

        this.guardElement  = this.gameContainer.querySelector('#esd-guard');
        this.buttonElement = this.gameContainer.querySelector('#esd-button');
        this.confirmModal  = this.gameContainer.querySelector('#esd-confirm-modal');
        this.confirmButton = this.gameContainer.querySelector('#esd-confirm');
        this.cancelButton  = this.gameContainer.querySelector('#esd-confirm-x');
        this.statusElement = this.gameContainer.querySelector('#esd-status');
        this.ledElement    = this.gameContainer.querySelector('#esd-led');
    }

    applyInitialState() {
        const alreadyActiveText = this._sd.alreadyActiveText || 'Emergency shutdown already active.';
        const unauthorizedText  = resolveConditionalText(
            this._sd.unauthorizedText || 'Authorisation required before pressing ESD.',
            (this._sd.unauthorizedTextVariants || []).map(v => ({ condition: v?.condition, value: v?.text })),
            window.gameState?.globalVariables || {}
        );

        if (this.alreadyActivated) {
            this.state = 'ACTIVATED';
            this.guardElement.classList.add('open');
            this.buttonElement.classList.add('pressed');
            this.buttonElement.setAttribute('disabled', 'true');
            this.ledElement.classList.add('active');
            this.statusElement.textContent = displayDashes(alreadyActiveText);
            return;
        }

        if (!this.authorizationGranted) {
            this.statusElement.textContent = displayDashes(unauthorizedText);
            this.guardElement.classList.add('disabled');
            this.buttonElement.setAttribute('disabled', 'true');
        }
    }

    handleGuardFlip() {
        if (!this.authorizationGranted || this.alreadyActivated) return;
        if (this.state === 'CONFIRM_MODAL' || this.state === 'ACTIVATED') return;

        if (this.state === 'ARMED_GUARD_DOWN') {
            this.state = 'GUARD_OPEN';
            this.guardElement.classList.add('open');
            this.buttonElement.removeAttribute('disabled');
            this.statusElement.textContent = 'Guard open. Press button to continue.';
        } else if (this.state === 'GUARD_OPEN') {
            this.state = 'ARMED_GUARD_DOWN';
            this.guardElement.classList.remove('open');
            this.buttonElement.setAttribute('disabled', 'true');
            this.statusElement.textContent = 'Guard closed. Click the flap to lift it, then press the button.';
        }

        if (window.playUISound) window.playUISound('lock');
    }

    // The confirm carries its own X (the way out: do not press) beside its one named button, so
    // the scene X, which sits over the confirm's corner, hides while it is open
    _hideSceneX(hidden) {
        const x = this.container?.querySelector?.('#minigame-close');
        if (x) x.style.visibility = hidden ? 'hidden' : '';
    }

    // The confirm covers the part of the panel in view: on a short window the panel scrolls,
    // so the confirm goes where the panel is scrolled to and the panel holds still under it
    _pinConfirmToView(open) {
        const modal = this.confirmModal;
        const panel = modal?.closest?.('.esd-panel');
        if (!modal || !panel) return;
        if (open) {
            modal.style.top = `${panel.scrollTop}px`;
            modal.style.bottom = 'auto';
            modal.style.height = `${panel.clientHeight}px`;
            panel.style.overflowY = 'hidden';
        } else {
            modal.style.top = modal.style.bottom = modal.style.height = '';
            panel.style.overflowY = '';
        }
    }

    handleButtonPress() {
        if (!this.authorizationGranted || this.alreadyActivated) return;
        if (this.state !== 'GUARD_OPEN') return;

        this.state = 'CONFIRM_MODAL';
        this.confirmModal.classList.add('active');
        this.confirmModal.setAttribute('aria-hidden', 'false');
        this._hideSceneX(true);
        this._pinConfirmToView(true);
        // Focus the confirm's X (the way out: do not press), not the big button underneath
        try { this.cancelButton?.focus({ preventScroll: true }); } catch (e) { /* best effort */ }
    }

    // Esc is Cancel while the confirm is open; with none open it closes the scene
    handleEscapeKey() {
        if (this.state !== 'CONFIRM_MODAL') return false;
        this.hideConfirmModal();
        return true;
    }

    hideConfirmModal() {
        this.state = 'GUARD_OPEN';
        this.confirmModal.classList.remove('active');
        this.confirmModal.setAttribute('aria-hidden', 'true');
        this._hideSceneX(false);
        this._pinConfirmToView(false);
        // Back to the button that opened the confirm
        try { this.buttonElement?.focus({ preventScroll: true }); } catch (e) { /* best effort */ }
    }

    handleConfirm() {
        if (!this.authorizationGranted || this.alreadyActivated) return;
        if (this.state !== 'CONFIRM_MODAL') return;

        this.state = 'ACTIVATED';
        this.confirmModal.classList.remove('active');
        this.confirmModal.setAttribute('aria-hidden', 'true');
        this._hideSceneX(false);
        this._pinConfirmToView(false);

        this.buttonElement.classList.add('pressed');
        this.buttonElement.setAttribute('disabled', 'true');
        this.guardElement.classList.add('open');
        this.ledElement.classList.add('active');

        const confirmedText = this._sd.confirmedText || 'SHUTDOWN ACTIVE';
        this.statusElement.textContent = displayDashes(confirmedText);

        this.applyEsdOutcome();

        this.gameResult = { esdActivated: true, action: 'esd_confirmed' };

        setTimeout(() => this.complete(true), 300);
    }

    applyEsdOutcome() {
        const globals = window.gameState?.globalVariables || {};

        // Conditional side-effects defined in scenarioData
        const conditionalActions = this._sd.conditionalActions || [];
        for (const entry of conditionalActions) {
            if (entry.ifGlobalFalse && !globals[entry.ifGlobalFalse]) {
                applyActions(entry.actions || [], { source: 'esd_minigame' });
            }
            if (entry.ifGlobalTrue && globals[entry.ifGlobalTrue]) {
                applyActions(entry.actions || [], { source: 'esd_minigame' });
            }
        }

        // Main completion actions
        const completionActions = this._sd.completionActions || [];
        applyActions(completionActions, { source: 'esd_minigame' });

        // After the authored actions (their flags and listeners run first), persist the
        // pressed state so a reopen starts activated; a no-op if they already set it.
        const activatedKey = this._sd.activatedVar || 'esd_activated';
        if (globals[activatedKey] !== true) writeGlobal(activatedKey, true, { openChat: false });

        // Unlock the physical object in the game world
        const objectId = this.lockable?.scenarioData?.id || this.lockable?.objectId || 'esd_pushbutton';

        // Only an object that was locked has an unlock to persist. The server refuses
        // POST /unlock for an unlocked object ("Object not found", 422), which logged a
        // console error on every press of sis02's ESD stations (all ESD objects in
        // sis02 and m04 are locked:false).
        const wasLocked = this.lockable?.scenarioData?.locked === true;

        if (this.lockable?.scenarioData) {
            this.lockable.scenarioData.locked    = false;
            this.lockable.scenarioData.esdState  = 'activated';
        }

        if (wasLocked) {
            applyActions([{ type: 'unlock_object', objectId }], {
                source: 'esd_minigame',
                gameId: window.breakEscapeConfig?.gameId || window.gameConfig?.gameId
            });
        }

        if (window.gameState) {
            window.gameState.unlockedObjects = window.gameState.unlockedObjects || [];
            if (objectId && !window.gameState.unlockedObjects.includes(objectId)) {
                window.gameState.unlockedObjects.push(objectId);
            }
        }

        if (window.eventDispatcher) {
            window.eventDispatcher.emit('item_unlocked', {
                itemId:   objectId,
                itemType: this.lockable?.scenarioData?.type,
                itemName: this.lockable?.scenarioData?.name,
                lockType: this.lockable?.scenarioData?.lockType || 'esd_button'
            });
        }

        if (window.playUISound) {
            window.playUISound('confirm');
            window.playUISound('success');
        }
    }

    cleanup() {
        this._moreBelow?.destroy();
        super.cleanup();
    }
}
