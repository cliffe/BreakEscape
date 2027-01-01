import { MinigameScene } from '../framework/base-minigame.js';
import { LOCK_SCOPE_REFUSAL_TEXT, lockScopeRefusal, lockScopeRefusalLine, unlockWithRouteRoomRetry, unlockAnswerKind, resolveAttemptLimit, missionHasUnlimitedTries } from '../../utils/lock-scope-refusal.js';

// The lock's maxAttempts, read only where it changes the answer (no limit)
function lockOwnAttempts(params) {
    const lk = params?.lockable || params?.sprite;
    const own = lk?.maxAttempts ?? lk?.scenarioData?.maxAttempts ?? lk?.doorProperties?.maxAttempts;
    return own === 0 || missionHasUnlimitedTries() ? own : undefined;
}

export class CryptexMinigame extends MinigameScene {
    // The X sits inside the frame (MinigameScene.closeInsideFrame)
    static closeInsideFrame = true;
    constructor(container, params = {}) {
        super(container, {
            ...params,
            title:      'Cryptex Password',
            showCancel: true,
            cancelText: 'Cancel',
        });

        // Configuration
        this.cryptexConfig = params.cryptexConfig || {};
        this.wheelCount = this.cryptexConfig.wheelCount || 5;

        // Set up alphabets (default to uppercase A-Z)
        this.alphabets = this.cryptexConfig.alphabets ||
            Array(this.wheelCount).fill('ABCDEFGHIJKLMNOPQRSTUVWXYZ');

        // Game state
        this.currentIndices = Array(this.wheelCount).fill(0);  // Current position of each wheel
        this.attemptCount = 0;
        this.maxAttempts = resolveAttemptLimit(this.cryptexConfig.maxAttempts ?? lockOwnAttempts(params), 3);
        this.isLocked = false;
        this.isSubmitting = false;
        this.serverResponse = null;

        // Optional features
        this.hintStrip = this.cryptexConfig.hintStrip || {};
        this.wornRings = this.cryptexConfig.wornRings || {};

        // The answer never reaches the client: the server checks the word against the
        // lock's `requires` (unlock gaps build, 2026-11-12), so any word can be submitted.
    }

    // ── Lifecycle ────────────────────────────────────────────────────────────

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        this.container.classList.add('cryptex-minigame-container');
        this.gameContainer.classList.add('cryptex-game-container');
        this._renderLayout();
    }

    start() {
        super.start();
    }

    cleanup() {
        super.cleanup();
    }

    // ── Layout ───────────────────────────────────────────────────────────────

    _renderLayout() {
        this.gameContainer.innerHTML = `
<div class="cryptex-wrapper">
  <div class="cryptex-header">
    <h2>Cryptex Password</h2>
    <p id="cryptex-subtitle">Turn the wheels with ▲ ▼ to spell the word, then Submit</p>
  </div>

  <div class="cryptex-wheels" id="cryptex-wheels"></div>

  ${this.hintStrip.enabled ? `
    <div class="cryptex-hint-strip" id="cryptex-hint-strip"></div>
  ` : ''}

  <div class="cryptex-status">
    <div class="cryptex-status-message" id="cryptex-status"></div>
  </div>

  <div class="cryptex-footer">
    <button class="cryptex-reset-btn" id="cryptex-reset-btn">Reset</button>
    <button class="cryptex-submit-btn ready" id="cryptex-submit-btn">Submit</button>
  </div>
</div>`;

        // Name the bare subtitle so the crisp-text rule in minigames-framework.css can list it
        this.gameContainer.querySelector('#cryptex-subtitle')?.classList.add('cryptex-subtitle');

        // Build wheels
        const wheelsContainer = this.gameContainer.querySelector('#cryptex-wheels');
        for (let i = 0; i < this.wheelCount; i++) {
            const wheelGroup = document.createElement('div');
            wheelGroup.className = 'cryptex-wheel-group';
            wheelGroup.id = `cryptex-wheel-${i}`;

            const label = document.createElement('div');
            label.className = 'cryptex-wheel-label';
            label.textContent = `Wheel ${i + 1}`;
            wheelGroup.appendChild(label);

            const row = document.createElement('div');
            row.className = 'cryptex-wheel-row';

            // Up arrow
            const upBtn = document.createElement('button');
            upBtn.className = 'cryptex-wheel-arrow';
            // Up brings the next letter into view (A to B), down the one before (B to A)
            upBtn.textContent = '▲';
            upBtn.title = 'Next letter';
            upBtn.dataset.wheel = i;
            upBtn.dataset.direction = 'up';
            this.addEventListener(upBtn, 'click', () => this._rotateWheel(i, 1));
            row.appendChild(upBtn);

            // Display
            const display = document.createElement('div');
            display.className = 'cryptex-wheel-display';
            display.id = `cryptex-display-${i}`;
            display.textContent = this.alphabets[i][0];
            row.appendChild(display);

            // Down arrow
            const downBtn = document.createElement('button');
            downBtn.className = 'cryptex-wheel-arrow';
            downBtn.textContent = '▼';
            downBtn.title = 'Previous letter';
            downBtn.dataset.wheel = i;
            downBtn.dataset.direction = 'down';
            this.addEventListener(downBtn, 'click', () => this._rotateWheel(i, -1));
            row.appendChild(downBtn);

            wheelGroup.appendChild(row);
            wheelsContainer.appendChild(wheelGroup);
        }

        // Build hint strip if enabled
        if (this.hintStrip.enabled) {
            const hintContainer = this.gameContainer.querySelector('#cryptex-hint-strip');
            const clueChars = this.hintStrip.clueChars || [];

            for (let i = 0; i < this.wheelCount; i++) {
                const hintChar = document.createElement('div');
                hintChar.className = 'hint-char';

                const char = clueChars[i] || '_';
                hintChar.textContent = char;

                if (char === '_') {
                    hintChar.classList.add('hidden');
                }

                // Mark as worn if in worn positions
                if (this.wornRings.enabled && this.wornRings.wornPositions) {
                    const wheelWornPositions = this.wornRings.wornPositions[`wheel${i}`] || [];
                    if (wheelWornPositions.length > 0) {
                        hintChar.classList.add('worn');
                    }
                }

                hintContainer.appendChild(hintChar);
            }
        }

        // Buttons
        const resetBtn = this.gameContainer.querySelector('#cryptex-reset-btn');
        this.addEventListener(resetBtn, 'click', () => this._handleReset());

        const submitBtn = this.gameContainer.querySelector('#cryptex-submit-btn');
        this.addEventListener(submitBtn, 'click', () => this._handleSubmit());
    }

    // ── Wheel rotation ──────────────────────────────────────────────────────

    _rotateWheel(wheelIndex, direction) {
        if (this.isLocked || this.isSubmitting) return;

        const alphabet = this.alphabets[wheelIndex];
        const alphabetLength = alphabet.length;

        // Rotate: +1 is the next letter (up arrow), -1 the one before (down arrow)
        this.currentIndices[wheelIndex] = (this.currentIndices[wheelIndex] + direction + alphabetLength) % alphabetLength;

        // Update display
        this._updateWheelDisplay(wheelIndex);

        // Play sound
        if (window.playUISound) window.playUISound('keypad');

        // Check if all wheels are complete
        this._checkCompletion();
    }

    // ── Display updates ─────────────────────────────────────────────────────

    _updateWheelDisplay(wheelIndex) {
        const display = this.gameContainer.querySelector(`#cryptex-display-${wheelIndex}`);
        if (display) {
            const alphabet = this.alphabets[wheelIndex];
            const char = alphabet[this.currentIndices[wheelIndex]];
            display.textContent = char;

            // Mark as worn if this character is in worn positions
            if (this.wornRings.enabled && this.wornRings.wornPositions) {
                const wheelWornPositions = this.wornRings.wornPositions[`wheel${wheelIndex}`] || [];
                if (wheelWornPositions.includes(this.currentIndices[wheelIndex])) {
                    display.classList.add('worn');
                } else {
                    display.classList.remove('worn');
                }
            }
        }
    }

    _word() {
        return this.currentIndices.map((idx, w) => this.alphabets[w][idx]).join('');
    }

    // Any word can be tried, the opening one included; only the server knows the
    // answer. The word just refused cannot be sent again until a wheel changes.
    _checkCompletion() {
        const submitBtn = this.gameContainer.querySelector('#cryptex-submit-btn');
        const same = this.lastTried !== undefined && this._word() === this.lastTried;
        submitBtn.disabled = same;
        submitBtn.classList[same ? 'remove' : 'add']('ready');
        if (!same && this.lastTried !== undefined) {
            this._setStatus(`Ready to try ${this._word()}.`, '');
        }
    }

    _setStatus(message, cssClass = '') {
        const statusEl = this.gameContainer.querySelector('#cryptex-status');
        if (statusEl) {
            statusEl.textContent = message;
            statusEl.className = 'cryptex-status-message';
            if (cssClass) statusEl.classList.add(cssClass);
        }
    }

    // ── Reset ───────────────────────────────────────────────────────────────

    _handleReset() {
        if (this.isLocked || this.isSubmitting) return;

        this.currentIndices = Array(this.wheelCount).fill(0);

        for (let i = 0; i < this.wheelCount; i++) {
            this._updateWheelDisplay(i);
        }

        this._checkCompletion();
        this._setStatus('Wheels back at the start.');
    }

    // ── Submit ──────────────────────────────────────────────────────────────

    async _handleSubmit() {
        if (this.isLocked || this.isSubmitting) return;

        this.isSubmitting = true;
        const submitBtn = this.gameContainer.querySelector('#cryptex-submit-btn');
        submitBtn.disabled = true;

        this.scopeRefusal = null;
        this.networkError = false;
        const success = await this._validateWithServer();
        if (this.lateYes) return;

        if (success) {
            this._handleSuccess();
        } else if (this.scopeRefusal) {
            this._handleScopeRefusal(this.scopeRefusal);
        } else if (this.networkError) {
            this._handleNetworkError();
        } else {
            this._handleFailure();
        }

        this.isSubmitting = false;
    }

    // The request never completed (R2 m4): not a wrong try. The wheels stay, no attempt
    // is counted and the word is not marked as tried, so Submit can send it again.
    _handleNetworkError() {
        this._setStatus(this.networkError === 'signed_out'
            ? `Session expired: ${this._word()} was not checked. Reload the page.`
            : `Network error: ${this._word()} was not checked. Press Submit to try again.`, 'wrong');
        const submitBtn = this.gameContainer.querySelector('#cryptex-submit-btn');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.add('ready');
        }
    }

    async _validateWithServer() {
        try {
            const lockable = this.params.lockable || this.params.sprite;
            const targetType = this.params.type || 'object';

            let targetId;
            if (targetType === 'door') {
                targetId = lockable.doorProperties?.connectedRoom || lockable.doorProperties?.roomId;
            } else {
                targetId = lockable.scenarioData?.id || lockable.scenarioData?.name || lockable.objectId;
            }

            if (!targetId) {
                console.error('Could not determine targetId for cryptex validation');
                return false;
            }

            // Build the answer string from current indices
            const answerStr = this.currentIndices
                .map((idx, w) => this.alphabets[w][idx])
                .join('');

            console.log('Validating cryptex with server:', { targetType, targetId, answer: answerStr });

            // Through the shared object-unlock retry so a correct answer on a route-room object is
            // not refused during the pre-promotion window (§3.6).
            const response = await unlockWithRouteRoomRetry(targetType, targetId, answerStr, 'cryptex');
            // Closed while the server was answering: the yes still counts (unlock-system.js)
            if (window.MinigameFramework && window.MinigameFramework.currentMinigame !== this) {
                window.applyLatePadUnlock?.(lockable, targetType, response, 'cryptex');
            }

            if (response.success && response.hasContents && response.contents && lockable.scenarioData) {
                lockable.scenarioData.contents = response.contents;
            }

            this.serverResponse = response;
            return response.success;
        } catch (error) {
            // A status means the server answered and said no -- that is a wrong
            // combination, not a network problem. Only a request that never
            // completed deserves the network message.
            // The server refused the PC the lock sits on (off, not responding or out of
            // reach), not the answer (review R4 m2): no attempt, and never "wrong"
            const refusal = lockScopeRefusal(error);
            if (refusal) {
                this.scopeRefusal = refusal;
                this.scopeRefusalLine = lockScopeRefusalLine(error);
                return false;
            }
            // Only the server's wrong-code answer is a try. Anything else (no answer, a 5xx, a
            // lost session, a 4xx that judged nothing) takes the network path: no attempt is
            // counted and the entry stays sendable
            const kind = unlockAnswerKind(error);
            if (kind === 'wrong') {
                return false;
            }
            console.error('Server validation error:', error);
            this.networkError = kind === 'signed_out' ? 'signed_out' : true;
            return false;
        }
    }

    // ── Success / Failure ────────────────────────────────────────────────────

    // Says why and closes as cancelled, counting no attempt (as the PIN pad does)
    _handleScopeRefusal(reason) {
        this.isLocked = true;
        this._setStatus(this.scopeRefusalLine || LOCK_SCOPE_REFUSAL_TEXT[reason], '');
        this.gameResult = { success: false, cancelled: true, refused: reason, attempts: this.attemptCount };
        setTimeout(() => this.complete(false), 2000);
    }

    /** An earlier pad's yes for this lock arrived while this one is open: succeed as normal. */
    acceptLateYes(response) {
        if (this.lateYes || this.gameResult?.success) return;
        this.lateYes = true;
        this.serverResponse = response;
        this._handleSuccess();
    }

    _handleSuccess() {
        this.isLocked = true;
        this._setStatus('✓ Cryptex Unlocked! The end cap slides free.', 'success');
        this.gameContainer.querySelector('.cryptex-wrapper')?.classList.add('opened');
        const subtitle = this.gameContainer.querySelector('#cryptex-subtitle');
        if (subtitle) subtitle.textContent = 'Open';
        const submitBtn = this.gameContainer.querySelector('#cryptex-submit-btn');
        if (submitBtn) { submitBtn.textContent = 'Open'; submitBtn.disabled = true; }

        if (window.playUISound) window.playUISound('confirm');

        this.gameResult = {
            success: true,
            answer: this.currentIndices.map((idx, w) => this.alphabets[w][idx]).join(''),
            attempts: this.attemptCount,
            timeToComplete: Date.now() - this.startTime,
            serverResponse: this.serverResponse
        };

        this.holdSuccess(1500);
    }

    _handleFailure() {
        this.attemptCount++;

        if (this.attemptCount >= this.maxAttempts) {
            this.isLocked = true;
            this._setStatus('✗ Maximum attempts reached. System locked.', 'wrong');
            if (window.playUISound) window.playUISound('reject');

            this.gameResult = {
                success: false,
                attempts: this.attemptCount,
                maxAttemptsReached: true
            };

            setTimeout(() => this.complete(false), 2000);
        } else {
            const remaining = this.maxAttempts - this.attemptCount;
            const left = Number.isFinite(remaining) ? ` ${remaining} attempt${remaining > 1 ? 's' : ''} left.` : '';
            if (window.playUISound) window.playUISound('reject');

            // Keep wheels in place (don't reset). The same word cannot be sent twice,
            // so Submit waits for a wheel to turn, and the message says so.
            this.lastTried = this._word();
            this._checkCompletion();
            this._setStatus(`✗ ${this.lastTried} did not open it.${left} Turn a wheel to try another word.`, 'wrong');
        }
    }
}
