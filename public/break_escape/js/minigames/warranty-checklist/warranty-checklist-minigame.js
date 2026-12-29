import { MinigameScene } from '../framework/base-minigame.js';
import { displayDashes } from '../../utils/display-dashes.js';

// The case reference stays in the letterhead (page content), so the bar carries the name only
const DEFAULT_TITLE = 'Warranty Compliance Checklist';

const VERDICT_LABELS = {
    compliant: 'Compliant',
    arguable: 'Arguable',
    breached: 'Breached'
};

const DEFAULT_PENDING_TEXT = 'Submitted. Notes on your marks will appear here later.';

function escapeHtml(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Visible text: escaped, with " -- " shown as an en dash (display only; ids use escapeHtml).
function escapeText(value) {
    return escapeHtml(displayDashes(String(value ?? '')));
}

function isVerdict(value) {
    return Object.prototype.hasOwnProperty.call(VERDICT_LABELS, value);
}

function ensureGlobalStores() {
    if (!window.gameState) window.gameState = {};
    if (!window.gameState.globalVariables) window.gameState.globalVariables = {};
    if (window.gameScenario && !window.gameScenario.globalVariables) {
        window.gameScenario.globalVariables = {};
    }
}

function readGlobal(varName) {
    const runtimeGlobals = window.gameState?.globalVariables || {};
    const scenarioGlobals = window.gameScenario?.globalVariables || {};
    if (Object.prototype.hasOwnProperty.call(runtimeGlobals, varName)) {
        return runtimeGlobals[varName];
    }
    return scenarioGlobals[varName];
}

function setGlobalAndNotify(varName, value) {
    ensureGlobalStores();
    const oldValue = readGlobal(varName);
    if (oldValue === value) return false;

    window.gameState.globalVariables[varName] = value;
    if (window.gameScenario?.globalVariables) {
        window.gameScenario.globalVariables[varName] = value;
    }
    if (window.npcConversationStateManager) {
        window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
    }
    if (window.eventDispatcher) {
        window.eventDispatcher.emit(`global_variable_changed:${varName}`, { name: varName, value, oldValue });
    }
    return true;
}

export class WarrantyChecklistMinigame extends MinigameScene {
    // Draws in the shared console window (UI decision X8): title bar and X come from there
    static consoleWindow = true;

    constructor(container, params = {}) {
        super(container, {
            ...params,
            title: params.title || DEFAULT_TITLE,
            showCancel: false
        });

        const scenarioData = params.lockable?.scenarioData || {};
        const minigameData = scenarioData.minigameData || {};

        this.warranties = Array.isArray(params.warranties || minigameData.warranties)
            ? (params.warranties || minigameData.warranties)
            : [];

        this.caseRef = String(params.caseRef || minigameData.caseRef || '');

        // Opt-in: holds row feedback back until this global is true (read at render time)
        this.feedbackGateVar = String(params.feedbackGateVar || minigameData.feedbackGateVar || '');
        this.feedbackPendingText = String(params.feedbackPendingText || minigameData.feedbackPendingText
            || DEFAULT_PENDING_TEXT);

        this.verdicts = {};
        this.submitted = false;
        this.openHints = new Set();
    }

    consoleTitle() {
        return this.params.title || DEFAULT_TITLE;
    }

    init() {
        super.init();
        this.container.classList.add('wcc-minigame-container');
        this.gameContainer.classList.add('wcc-minigame-game-container');
        if (this.headerElement) {
            this.headerElement.style.display = 'none';
        }
        this.submitted = readGlobal('warranty_checklist_complete') === true;
        this.loadPersistedState();
        this.render();
    }

    start() {
        super.start();
        this.submitted = readGlobal('warranty_checklist_complete') === true;
        this.loadPersistedState();
        this.render();
    }

    loadPersistedState() {
        const store = window.gameState?.warrantyChecklist;
        if (store && typeof store === 'object') {
            this.verdicts = store.verdicts ? { ...store.verdicts } : {};
        }
        // gameState.warrantyChecklist is memory only: after a reload a finished checklist
        // gets its verdicts back from the saved globals (rows with a verdictVar)
        if (!this.submitted) return;
        for (const warranty of this.warranties) {
            if (!warranty.verdictVar) continue;
            const saved = readGlobal(warranty.verdictVar);
            if (isVerdict(saved)) this.verdicts[warranty.id] = saved;
        }
    }

    persistState() {
        if (!window.gameState) window.gameState = {};
        window.gameState.warrantyChecklist = {
            verdicts: { ...this.verdicts }
        };
    }

    isEvidenceGatePassed() {
        return readGlobal('warranty_evidence_reviewed') === true;
    }

    isFeedbackHeld() {
        return !!this.feedbackGateVar && readGlobal(this.feedbackGateVar) !== true;
    }

    allVerdictsSet() {
        return this.warranties.length > 0 && this.warranties.every(w => !!this.verdicts[w.id]);
    }

    canSubmit() {
        return this.isEvidenceGatePassed() && this.allVerdictsSet() && !this.submitted;
    }

    handleVerdictClick(warrantyId, verdict) {
        if (this.submitted) return;
        this.verdicts[warrantyId] = verdict;
        this.persistState();
        this.render();
    }

    handleSubmit() {
        if (!this.canSubmit()) return;

        // Verdicts first, so handlers of the completion global can already read them
        for (const warranty of this.warranties) {
            const verdict = this.verdicts[warranty.id];
            if (warranty.verdictVar && isVerdict(verdict)) {
                setGlobalAndNotify(warranty.verdictVar, verdict);
            }
        }

        setGlobalAndNotify('warranty_checklist_complete', true);
        setGlobalAndNotify('ins001_assessed', true);
        setGlobalAndNotify('ins003_assessed', true);

        this.submitted = true;
        this.persistState();
        this.render();

        if (window.gameAlert) {
            window.gameAlert('Warranty assessment submitted to Eleanor Vance.', 'success', 'Checklist Complete', 3000, { kind: 'feedback' });
        }
    }

    getStatusInfo() {
        if (this.submitted) {
            return { text: 'Status: Assessment Submitted', className: 'ready' };
        }
        if (!this.isEvidenceGatePassed()) {
            return { text: 'Status: Evidence Review Required', className: 'locked' };
        }
        if (this.allVerdictsSet()) {
            return { text: 'Status: Ready to Submit', className: 'in-progress' };
        }
        return { text: 'Status: Verdicts Pending', className: 'pending' };
    }

    renderWarrantyRow(warranty) {
        // Saved state is restored from gameState, so only a known verdict reaches the class names
        const saved = this.verdicts[warranty.id];
        const verdict = isVerdict(saved) ? saved : null;
        const isReadOnly = this.submitted;

        const verdictButtons = ['compliant', 'arguable', 'breached'].map(v => {
            const isSelected = verdict === v;
            const disabledAttr = isReadOnly ? 'disabled' : '';
            return `<button
                type="button"
                class="wcc-verdict-btn wcc-verdict-${v}${isSelected ? ' selected' : ''}"
                data-warranty="${escapeHtml(warranty.id)}"
                data-verdict="${v}"
                ${disabledAttr}
            >${VERDICT_LABELS[v]}</button>`;
        }).join('');

        const claimRefsHtml = Array.isArray(warranty.claimRefs) && warranty.claimRefs.length > 0
            ? warranty.claimRefs.map(r => `<span class="wcc-claim-refs">${escapeText(r)}</span>`).join('')
            : '';

        const verdictBadge = verdict
            ? `<span class="wcc-verdict-badge wcc-verdict-badge-${verdict}">${VERDICT_LABELS[verdict]}</span>`
            : '';

        let hintHtml = '';
        if (warranty.hint && !isReadOnly) {
            // Tough (EH start screens) offers no on-request hint: window.beHintLayers is false
            if (warranty.hintOnRequest === true && globalThis.beHintLayers !== false) {
                const open = this.openHints.has(String(warranty.id));
                hintHtml = `<div class="wcc-hint-block">
                    <button type="button" class="wcc-hint-btn" data-warranty="${escapeHtml(warranty.id)}" aria-expanded="${open}">Hint</button>
                    ${open ? `<div class="wcc-hint wcc-hint-requested">${escapeText(warranty.hint)}</div>` : ''}
                </div>`;
            } else if (warranty.hintOnRequest !== true) {
                hintHtml = `<div class="wcc-hint">${escapeText(warranty.hint)}</div>`;
            }
        }

        const feedback = this.submitted && verdict && !this.isFeedbackHeld() ? warranty.feedback?.[verdict] : '';
        const feedbackHtml = feedback
            ? `<div class="wcc-feedback wcc-feedback-${verdict}">${escapeText(feedback)}</div>`
            : '';

        return `
            <div class="wcc-row${verdict ? ` wcc-row-${verdict}` : ''}">
                <div class="wcc-row-header">
                    <span class="wcc-code">${escapeText(warranty.code)}</span>
                    <span class="wcc-row-title">${escapeText(warranty.title)}</span>
                    ${claimRefsHtml}
                    ${verdictBadge}
                </div>
                <div class="wcc-row-context">${escapeText(warranty.context || '')}</div>
                <div class="wcc-row-controls">
                    <div class="wcc-verdict-group">${verdictButtons}</div>
                </div>
                ${hintHtml}
                ${feedbackHtml}
            </div>
        `;
    }

    render() {
        const statusInfo = this.getStatusInfo();

        const gateNote = !this.isEvidenceGatePassed() && !this.submitted
            ? `<div class="wcc-gate-note">Review the Claims Management System quarterly reports and all three evidence packets (Exhibits A, B &amp; C) in the Evidence Archive before submitting this assessment.</div>`
            : '';

        const pendingNote = this.submitted && this.isFeedbackHeld()
            ? `<div class="wcc-pending-note">${escapeText(this.feedbackPendingText)}</div>`
            : '';

        const submitDisabled = !this.canSubmit() ? 'disabled' : '';
        const submitLabel = this.submitted ? 'Submitted' : 'Submit Assessment';

        const emptyState = this.warranties.length === 0
            ? '<div class="wcc-empty-state">No warranty data configured in scenario.</div>'
            : this.warranties.map(w => this.renderWarrantyRow(w)).join('');

        const prevScrollTop = this.gameContainer.querySelector('.wcc-doc-body')?.scrollTop || 0;

        // The shared title bar carries the document's name: the paper repeats it only when the
        // bar says something else (one look per concept)
        const sameName = String(this.consoleTitle() || '').trim().toLowerCase() === DEFAULT_TITLE.toLowerCase();
        const docTitle = sameName ? '' : `<div class="wcc-doc-title">${escapeText(DEFAULT_TITLE)}</div>`;

        this.gameContainer.innerHTML = `
            <div class="wcc-panel">
                <div class="wcc-desk">
                    <div class="wcc-paper">
                        <div class="wcc-letterhead">
                            <h2 class="wcc-letterhead-title">Meridian Cyber Insurance</h2>
                            ${this.caseRef ? `<span class="wcc-letterhead-ref">${escapeText(this.caseRef)}</span>` : ''}
                        </div>
                        <div class="wcc-doc-header">
                            ${docTitle}
                            <div class="wcc-doc-meta">
                                <span>Albion Energy Storage Ltd</span>
                                <span class="wcc-doc-status wcc-status-${escapeText(statusInfo.className)}">${escapeText(statusInfo.text)}</span>
                            </div>
                            ${gateNote}
                            <div class="wcc-header-actions">
                                <button id="wcc-submit-btn" class="wcc-header-btn wcc-header-btn-submit" type="button" ${submitDisabled}>${escapeText(submitLabel)}</button>
                            </div>
                            ${pendingNote}
                        </div>
                        <div class="wcc-doc-body pixel-scroll">
                            ${emptyState}
                        </div>
                    </div>
                </div>
            </div>
        `;

        const body = this.gameContainer.querySelector('.wcc-doc-body');
        if (body && prevScrollTop > 0) {
            body.scrollTop = prevScrollTop;
        }

        this.bindEvents();
    }

    // Adds or removes the hint in place: a full render would drop keyboard focus from the button
    toggleHint(button, warranty) {
        const id = String(warranty.id);
        const open = !this.openHints.has(id);
        if (open) {
            this.openHints.add(id);
            const hint = document.createElement('div');
            hint.className = 'wcc-hint wcc-hint-requested';
            hint.textContent = displayDashes(String(warranty.hint));
            button.parentElement.appendChild(hint);
        } else {
            this.openHints.delete(id);
            button.parentElement.querySelector('.wcc-hint')?.remove();
        }
        button.setAttribute('aria-expanded', String(open));
    }

    bindEvents() {
        const submitBtn = this.gameContainer.querySelector('#wcc-submit-btn');
        if (submitBtn) {
            this.addEventListener(submitBtn, 'click', () => this.handleSubmit());
        }

        const verdictBtns = this.gameContainer.querySelectorAll('.wcc-verdict-btn:not([disabled])');
        verdictBtns.forEach(btn => {
            const warrantyId = btn.getAttribute('data-warranty');
            const verdict = btn.getAttribute('data-verdict');
            this.addEventListener(btn, 'click', () => this.handleVerdictClick(warrantyId, verdict));
        });

        this.gameContainer.querySelectorAll('.wcc-hint-btn').forEach(btn => {
            const warranty = this.warranties.find(w => String(w.id) === btn.getAttribute('data-warranty'));
            if (warranty) this.addEventListener(btn, 'click', () => this.toggleHint(btn, warranty));
        });
    }
}
