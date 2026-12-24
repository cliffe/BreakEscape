import { MinigameScene } from '../framework/base-minigame.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { evaluateGlobalCondition } from '../../utils/global-condition.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';

const DEFAULT_SOURCES = [
    {
        id: 'nas_encrypted',
        name: 'NAS Appliance',
        status: 'ENCRYPTED',
        etaLabel: 'Not recoverable',
        compromised: true,
        etaHours: null,
        marker: 'X',
        statusTone: 'danger',
        bannerTone: 'danger',
        bannerText: 'WARNING: THIS SOURCE IS COMPROMISED',
        icon: '[NAS]',
        bullets: [
            'Data integrity risk: ENCRYPTED - not recoverable without decryption key.',
            'Estimated restore time: no reliable NAS recovery path.',
            'Malware reintroduction risk: source is compromised.',
            'Operational impact during the wait: EHR recovery delayed; manual clinical operations continue.'
        ]
    },
    {
        id: 'tape_wiped',
        name: 'Tape Library',
        status: 'CATALOGUE WIPED',
        etaLabel: '3-5 days estimate',
        compromised: true,
        etaHours: null,
        marker: 'X',
        statusTone: 'danger',
        bannerTone: 'danger',
        bannerText: 'WARNING: THIS SOURCE IS COMPROMISED',
        icon: '[TAPE]',
        bullets: [
            'Data integrity risk: CATALOGUE WIPED - tapes intact but unindexed.',
            'Estimated restore time: 3-5 days minimum.',
            'Malware reintroduction risk: source integrity cannot be guaranteed.',
            'Operational impact during the wait: prolonged manual clinical operations.'
        ]
    },
    {
        id: 'cloud_vendor',
        name: 'Vendor Cloud Backup',
        status: 'AVAILABLE',
        etaLabel: 'ETA: 18 HOURS',
        compromised: false,
        etaHours: 18,
        marker: '!',
        statusTone: 'success',
        bannerTone: 'warning',
        bannerText: 'CAUTION: 18-HOUR RESTORATION WINDOW - MANUAL CLINICAL OPERATIONS REQUIRED',
        icon: '[CLOUD]',
        bullets: [
            'Data integrity risk: AVAILABLE vendor cloud backup (EHR only).',
            'Estimated restore time: ETA 18 HOURS.',
            'Malware reintroduction risk: restoring to an un-isolated network may reintroduce the attacker.',
            'Operational impact during the wait: manual clinical operations required.'
        ]
    }
];

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

// Escaped for innerHTML, with " -- " shown as an en dash. Display only: ids and
// stored data keep escapeHtml / the raw text.
function escapeText(value) {
    return escapeHtml(displayDashes(String(value)));
}

export class BackupRecoveryMinigame extends MinigameScene {
    // Draws in the shared console window (UI decision X8): title bar and X come from there
    static consoleWindow = true;

    consoleTitle() {
        return this.getMinigameData().consoleTitle || 'NORTHGATE TRUST // BACKUP RECOVERY CONSOLE';
    }

    constructor(container, params) {
        params = params || {};
        params.title = params.title || 'Backup Recovery Console';
        params.showCancel = true;
        params.cancelText = params.cancelText || 'Close Console';

        super(container, params);

        this.sources = [];
        this.selectedSourceId = null;
        this.lockedSourceId = null;
        this.choiceLocked = false;
        this.isSubmitting = false;
        this.reinfectionDelayMs = 30000;
        this.confirmHoldUntil = 0;
        this.confirmHoldMs = 750;
    }

    init() {
        super.init();

        this.container.className += ' backup-recovery-minigame-container';
        this.gameContainer.className += ' backup-recovery-game-container';
        this.headerElement.style.display = 'none';

        this.rawSources = this.resolveSources();
        this.baseSources = this.rawSources.map((source) => this.applyWhenAvailable(source));
        this.view = this.computeView();
        this.sources = this.view.sources;
        const persistedSourceId = window.gameState?.globalVariables?.backup_recovery_source || null;
        const hasValidPersistedSource = !!persistedSourceId
            && this.sources.some((source) => source.id === persistedSourceId);
        this.lockedSourceId = hasValidPersistedSource ? persistedSourceId : null;
        this.choiceLocked = !!this.lockedSourceId;
        // A reload after the restore, before the X: the decision is already made, so closing
        // the console still counts as the success it is.
        if (this.choiceLocked) this.markSuccessPending();

        if (this.lockedSourceId && this.sources.some((source) => source.id === this.lockedSourceId)) {
            this.selectedSourceId = this.lockedSourceId;
        }

        this.render();
    }

    start() {
        super.start();

        this.bindEvents();
        this.updateUI();
        this.subscribeLive();
    }

    /**
     * Live refresh: the text on screen follows the globals while the console stays open
     * (an arrest header lifting when the patient is back). Listens to the engine's
     * global_variable_changed:* and drops the subscription in cleanup(). The confirm
     * re-check and changedMessage are untouched: they still guard a console whose text
     * went stale without an event (or a click racing a change).
     */
    subscribeLive() {
        const dispatcher = typeof window !== 'undefined' ? window.eventDispatcher : null;
        if (!dispatcher || typeof dispatcher.on !== 'function' || this._liveSub) {
            return;
        }
        const fn = (data) => this.onLiveGlobalChange(data);
        dispatcher.on('global_variable_changed:*', fn);
        this._liveSub = { dispatcher, fn };
        this._liveKey = this.liveKey();
    }

    unsubscribeLive() {
        const sub = this._liveSub;
        if (!sub) {
            return;
        }
        this._liveSub = null;
        try { sub.dispatcher.off?.('global_variable_changed:*', sub.fn); } catch (e) { /* gone */ }
    }

    cleanup() {
        this.unsubscribeLive();
        this.detachMoreCue();
        super.cleanup();
    }

    // Everything condition-driven that is drawn once: variants and header lines (the view
    // signature), the key slots, and each source's availability / whenAvailable fields.
    liveKey() {
        const rawView = this.computeView();
        const slots = this.getKeySlots().map((slot) => this.isSlotLoaded(slot));
        const avail = (this.rawSources || []).map((source) => {
            const shown = this.applyWhenAvailable(source);
            return [this.isSourceAvailable(source), shown.status, shown.bannerText, shown.etaLabel,
                (shown.bullets || []).length];
        });
        return JSON.stringify([rawView.signature, slots, avail]);
    }

    onLiveGlobalChange(data) {
        if (this._liveBusy || this.outcomeShown || this.isSubmitting || this.choiceLocked) {
            return;
        }
        if (data && typeof data === 'object' && 'oldValue' in data && data.value === data.oldValue) {
            return;
        }
        this._liveBusy = true;
        try {
            this.baseSources = (this.rawSources || this.baseSources).map((source) => this.applyWhenAvailable(source));
            const key = this.liveKey();
            const drawnStale = key !== this._liveKey;
            this._liveKey = key;
            const wasBlocked = !!this.view?.block;
            const textChanged = this.refreshView();
            // Same confirm hold and notice as the click path (and a fresh open): a block that
            // lifts, or text that changes under a selected source, gives the player time to read
            // before the next click can confirm. Missions without a variant or a block see no change.
            const sourceSelected = !!this.getSelectedSource();
            const blockLifted = wasBlocked && !this.view?.block;
            if (blockLifted || (sourceSelected && textChanged)) {
                this.confirmHoldUntil = this.now() + this.confirmHoldMs;
            }
            if (sourceSelected && textChanged) {
                this.changeNotice = this.getMinigameData().changedMessage
                    || 'The situation has changed. Read the routes again, then confirm.';
            }
            if (!drawnStale) {
                // Same text: only the confirm block can have moved.
                this.updateUI();
                return;
            }
            const scrolls = this.captureScroll();
            this.rerender();
            this.restoreScroll(scrolls);
        } finally {
            this._liveBusy = false;
        }
    }

    scrollTargets() {
        const root = this.gameContainer;
        return ['.backup-recovery-shell', '.backup-recovery-panel', '.backup-recovery-tiles']
            .map((sel) => root.querySelector(sel));
    }

    captureScroll() {
        return this.scrollTargets().map((el) => (el ? [el.scrollTop, el.scrollLeft] : null));
    }

    restoreScroll(saved) {
        this.scrollTargets().forEach((el, i) => {
            if (el && saved[i]) {
                el.scrollTop = saved[i][0];
                el.scrollLeft = saved[i][1];
            }
        });
    }

    bindEvents() {
        const tileButtons = this.gameContainer.querySelectorAll('.backup-recovery-tile');
        tileButtons.forEach((btn) => {
            this.addEventListener(btn, 'click', () => {
                const sourceId = btn.getAttribute('data-source-id');
                this.handleSelect(sourceId);
            });
        });

        const confirmBtn = this.gameContainer.querySelector('#backup-recovery-confirm');
        if (confirmBtn) {
            this.addEventListener(confirmBtn, 'click', () => {
                this.handleConfirm();
            });
        }
    }

    /**
     * State-driven text (E1a, m02 restore weight). All opt-in; a scenario that declares
     * none of these renders and behaves exactly as before.
     *
     *   source.variants: [{ condition, ...fields, addBullets, setsGlobal }]
     *       The first variant whose `condition` holds (utils/global-condition.js grammar;
     *       no condition = always) overrides the source's own fields (status, etaLabel,
     *       bannerText, bullets, confirmNote, ...). `addBullets` appends instead of
     *       replacing. `setsGlobal: { name: value }` is written when the player has that
     *       source selected with the variant showing.
     *   minigameData.headerLines: [{ text, tone: danger|warning|neutral, condition }]
     *       A strip above the tiles; lines whose condition fails are left out.
     *   source.confirmNote / minigameData.confirmNote: text above the confirm button.
     *   minigameData.confirmBlockedWhen: { condition, message }
     *       While it holds, the confirm button shows `message` instead and does nothing
     *       but re-check; a console left open across the end of the window unblocks on a
     *       click.
     *   minigameData.changedMessage: shown when a confirm click finds the state has
     *       moved since the console was drawn.
     * The display refreshes on a confirm click and, while the console is open, whenever a
     * global changes (subscribeLive).
     *   minigameData.placeholder: { banner, bullets }
     *       Replaces the generic text shown before a source is picked. An empty bullets
     *       array shows no bullets; an omitted key keeps the default for that part.
     */
    conditionHolds(condition, globals) {
        if (condition === undefined || condition === null || condition === '') {
            return true;
        }
        return evaluateGlobalCondition(condition, globals);
    }

    applyVariant(source, globals) {
        const variants = Array.isArray(source.variants) ? source.variants : [];
        const { variants: _drop, ...base } = source;
        const index = variants.findIndex((v) => v && typeof v === 'object' && this.conditionHolds(v.condition, globals));
        if (index < 0) {
            return { ...base, variantIndex: -1 };
        }
        // A variant changes what the player reads, not what they need to choose it.
        const {
            condition, setsGlobal, addBullets, id,
            needs, requiresGlobal, whenAvailable, variants: _nested, variantIndex, variantSetsGlobal,
            ...fields
        } = variants[index];
        const merged = { ...base, ...fields, variantIndex: index, variantSetsGlobal: setsGlobal || null };
        if (Array.isArray(addBullets) && addBullets.length > 0) {
            merged.bullets = [...(Array.isArray(merged.bullets) ? merged.bullets : []), ...addBullets];
        }
        return merged;
    }

    computeView() {
        const globals = window.gameState?.globalVariables || {};
        const data = this.getMinigameData();
        const sources = (this.baseSources || this.sources || []).map((source) => this.applyVariant(source, globals));
        const headerLines = [];
        const headerKey = [];
        (Array.isArray(data.headerLines) ? data.headerLines : []).forEach((line, i) => {
            if (line && typeof line.text === 'string' && this.conditionHolds(line.condition, globals)) {
                headerLines.push(line);
                headerKey.push(i);
            }
        });
        const blockCfg = data.confirmBlockedWhen;
        const block = blockCfg && typeof blockCfg.condition === 'string'
            && evaluateGlobalCondition(blockCfg.condition, globals)
            ? { message: String(blockCfg.message || 'Not now. Try again in a moment.') }
            : null;
        return {
            sources,
            headerLines,
            block,
            // What the player is reading: which variant each source shows and which header
            // lines. The block is tracked apart, since lifting it alone needs no warning.
            signature: JSON.stringify([sources.map((s) => s.variantIndex), headerKey])
        };
    }

    // Re-read the live state. Returns true when the text on screen is now out of date.
    refreshView() {
        const previous = this.view;
        this.view = this.computeView();
        this.sources = this.view.sources;
        return !!previous && previous.signature !== this.view.signature;
    }

    rerender() {
        this.render();
        this.bindEvents();
        this.updateUI();
    }

    applyVariantGlobals(source) {
        // A locked decision was made before this view: a reopened console must not write
        // "seen" flags after the fact. isSubmitting is NOT a guard, the commit's own
        // updateUI runs with it set and is the write that must land before the source.
        if (this.choiceLocked) {
            return;
        }
        if (!source || !source.variantSetsGlobal || typeof source.variantSetsGlobal !== 'object'
            || !this.isSourceAvailable(source)) {
            return;
        }
        this.appliedVariantSets = this.appliedVariantSets || new Set();
        const key = `${source.id}:${source.variantIndex}`;
        if (this.appliedVariantSets.has(key)) {
            return;
        }
        this.appliedVariantSets.add(key);
        const globals = window.gameState?.globalVariables || {};
        // Written first, announced after: jsonb sorts the keys.
        const announce = [];
        for (const [name, value] of Object.entries(source.variantSetsGlobal)) {
            if (globals[name] !== value) {
                this.setGlobalAndNotify(name, value, announce);
            }
        }
        // A key a listener has since changed is skipped: that write announced itself.
        announce.forEach(data => {
            if (Object.is(window.gameState?.globalVariables?.[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
        });
    }

    resolveSources() {
        const objectData = this.params?.lockable?.scenarioData?.minigameData || {};
        const configuredSources = this.params?.sources
            || objectData.backupRecoverySources
            || objectData.backup_recovery_sources
            || objectData.recoverySources;

        if (!Array.isArray(configuredSources) || configuredSources.length === 0) {
            return DEFAULT_SOURCES;
        }

        const byId = new Map(DEFAULT_SOURCES.map((source) => [source.id, source]));
        const normalized = configuredSources
            .filter((entry) => entry && typeof entry.id === 'string')
            .map((entry) => {
                const base = byId.get(entry.id) || {};
                return {
                    ...base,
                    ...entry,
                    bullets: Array.isArray(entry.bullets) && entry.bullets.length > 0
                        ? entry.bullets
                        : (Array.isArray(base.bullets) ? base.bullets : [])
                };
            });

        return normalized.length > 0 ? normalized : DEFAULT_SOURCES;
    }

    getMinigameData() {
        return this.params?.lockable?.scenarioData?.minigameData || {};
    }

    /**
     * Key slots: the material the console holds, shown as a checklist under the
     * header. A slot is loaded when the player carries the named inventory item
     * (`item`, matched on the item's id) or when the named global is true
     * (`global`). An item-backed slot makes a physical artefact the actual key,
     * rather than a flag the player never sees. Scenarios without `keySlots`
     * render exactly as before.
     */
    getKeySlots() {
        const slots = this.getMinigameData().keySlots;
        return Array.isArray(slots) ? slots.filter((slot) => slot && typeof slot.id === 'string') : [];
    }

    isSlotLoaded(slot) {
        if (!slot) {
            return false;
        }
        if (slot.item) {
            const items = window.inventory?.items || [];
            if (items.some((item) => item?.scenarioData?.id === slot.item)) {
                return true;
            }
        }
        if (slot.global) {
            const globals = window.gameState?.globalVariables || {};
            if (globals[slot.global] === true) {
                return true;
            }
        }
        return false;
    }

    /**
     * The first reason a source cannot be chosen, or null when it can. A source may
     * declare `requiresGlobal` (a global that must be true) and/or `needs` (key slot
     * ids that must all be loaded). Lets a scenario make a prerequisite real rather
     * than writing it in a bullet the console never enforces. Sources with neither
     * are always available, so existing scenarios are unaffected.
     */
    getUnmetRequirement(source) {
        if (!source) {
            return null;
        }
        if (Array.isArray(source.needs) && source.needs.length > 0) {
            const slots = this.getKeySlots();
            for (const slotId of source.needs) {
                const slot = slots.find((s) => s.id === slotId);
                if (slot && !this.isSlotLoaded(slot)) {
                    return slot.blockedText || `${slot.label || slotId} not loaded.`;
                }
            }
        }
        if (source.requiresGlobal) {
            const globals = window.gameState?.globalVariables || {};
            if (globals[source.requiresGlobal] !== true) {
                return source.requiresGlobalLabel || 'That source is not available yet.';
            }
        }
        return null;
    }

    isSourceAvailable(source) {
        return this.getUnmetRequirement(source) === null;
    }

    /**
     * Opt-in (sis01 blind playtest 2): a source may declare `whenAvailable`, card and
     * panel fields (status, statusTone, marker, bannerText, bullets...) that replace
     * its own once its `needs` / `requiresGlobal` are met, so a card stops saying
     * "unverified" after the check that verifies it. Read when the console opens.
     * Sources without `whenAvailable` are returned unchanged.
     */
    applyWhenAvailable(source) {
        if (!source || !source.whenAvailable || typeof source.whenAvailable !== 'object') {
            return source;
        }
        const { whenAvailable, ...base } = source;
        if (!this.isSourceAvailable(base)) {
            return base;
        }
        const { id, needs, requiresGlobal, ...overrides } = whenAvailable;
        return { ...base, ...overrides };
    }

    getSelectedSource() {
        return this.sources.find((source) => source.id === this.selectedSourceId) || null;
    }

    handleSelect(sourceId) {
        if (this.isSubmitting) {
            return;
        }

        const target = this.sources.find((source) => source.id === sourceId);
        if (!target) {
            return;
        }
        this.changeNotice = null;

        if (!this.isSourceAvailable(target)) {
            // Locked out by an unmet prerequisite — show why rather than silently ignoring.
            this.selectedSourceId = sourceId;
            this.updateUI();
            this.revealPanel();
            return;
        }

        this.selectedSourceId = sourceId;
        this.updateUI();
        this.revealPanel();
    }

    // On a short window the panel that says what the picked route costs sits below the tiles,
    // under the sticky confirm row. Bring it into view on a pick; its scroll-margin-bottom
    // keeps it clear of that row. Does nothing when it is already in view.
    // Phones: "MORE BELOW" while the routes, their costs or the rest of the result lie under the
    // fold (a sideways phone shows only the status boxes on open; m02 phone run, shots 75 and 77).
    // Each render replaces the shell, so the cue is attached again to the new one. On the choice
    // screen it sits on the sticky confirm row's top edge; on the result screen it is the last line.
    attachMoreCue() {
        this.detachMoreCue();
        const shell = this.gameContainer?.querySelector?.('.backup-recovery-shell');
        if (!shell) return;
        const footer = shell.querySelector?.('.backup-recovery-actions') || null;
        this._moreCue = footer
            ? attachMoreBelowCue(shell, { footer, footerInset: 'var(--br-pad, 12px)' })
            : attachMoreBelowCue(shell);
    }

    detachMoreCue() {
        const cue = this._moreCue;
        this._moreCue = null;
        try { cue?.destroy?.(); } catch (e) { /* shell already gone */ }
    }

    revealPanel() {
        const panel = this.gameContainer?.querySelector?.('.backup-recovery-panel');
        if (panel && typeof panel.scrollIntoView === 'function') {
            panel.scrollIntoView({ block: 'nearest' });
        }
    }

    now() {
        return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    }

    handleConfirm() {
        if (this.isSubmitting) {
            return;
        }

        if (this.choiceLocked) {
            const lockedSource = this.sources.find((source) => source.id === this.lockedSourceId) || null;
            const lockedLabel = lockedSource?.name || this.lockedSourceId || 'previously selected source';
            if (window.gameAlert) {
                window.gameAlert(
                    displayDashes(`Restore decision already locked to ${lockedLabel}.`),
                    'info',
                    'Decision Locked In',
                    3000
                );
            }
            return;
        }

        // Re-read the live state before acting on what was drawn at open. A blocked
        // confirm only re-checks. If the routes changed under the player, redraw and make
        // them confirm again.
        // Ignore a second click or a held Enter right after a redraw or an unblock, so
        // the player has time to read what changed.
        if (this.now() < this.confirmHoldUntil) {
            return;
        }
        const wasBlocked = !!this.view?.block;
        const textChanged = this.refreshView();
        if (textChanged) {
            this.changeNotice = this.getMinigameData().changedMessage
                || 'The situation has changed. Read the routes again, then confirm.';
            this.confirmHoldUntil = this.now() + this.confirmHoldMs;
            this.rerender();
            return;
        }
        if (this.view.block || wasBlocked) {
            this.changeNotice = null;
            if (wasBlocked && !this.view.block) {
                this.confirmHoldUntil = this.now() + this.confirmHoldMs;
            }
            this.updateUI();
            return;
        }

        const source = this.getSelectedSource();
        if (!source) {
            return;
        }

        if (!this.isSourceAvailable(source)) {
            if (window.gameAlert) {
                window.gameAlert(
                    this.getUnmetRequirement(source),
                    'warning',
                    'Source Unavailable',
                    3500
                );
            }
            return;
        }

        this.isSubmitting = true;
        this.updateUI();

        const result = this.commitSelection(source);
        this.gameResult = result;

        if (window.playUISound) {
            window.playUISound('confirm');
        }

        this.showOutcomeScreen(source);
    }

    commitSelection(source) {
        const globals = window.gameState?.globalVariables || {};
        const wasNetworkIsolatedAtRestoreStart = globals.network_isolated === true;
        const isCompromised = source.compromised === true;
        const etaHours = Number.isFinite(source.etaHours) ? source.etaHours : null;

        // Write in strict order so listeners triggered by backup_restore_initiated
        // can safely read source and ETA values.
        // The debrief judges the network as it was when the restore started. The global_
        // prefix syncs it to ink without a scenario declaration.
        this.setGlobalAndNotify('global_restore_started_on_network',
            wasNetworkIsolatedAtRestoreStart ? 'isolated' : 'open');
        this.setGlobalAndNotify('backup_recovery_source', source.id);
        this.setGlobalAndNotify('recovery_eta_hours', etaHours === null ? 0 : etaHours);
        this.setGlobalAndNotify('backup_restore_initiated', true);

        if (isCompromised) {
            // Compromised sources fail immediately — the restore cannot succeed.
            this.setGlobalAndNotify('backup_reinfected', true);
        } else if (!wasNetworkIsolatedAtRestoreStart) {
            // Cloud restore on an un-isolated network — delayed reinfection risk.
            this.scheduleDelayedReinfection();
        }

        return {
            selectedSource: source.id,
            backupRestoreInitiated: true,
            recoveryEtaHours: etaHours
        };
    }

    showOutcomeScreen(source) {
        const globals = window.gameState?.globalVariables || {};
        const isCompromised = source.compromised === true;
        const wasNetworkIsolated = globals.network_isolated === true;

        let panelTone, headerText, statusText, bullets;

        if (isCompromised) {
            panelTone = 'danger';
            headerText = 'RESTORE FAILED — SOURCE COMPROMISED';
            statusText = source.id === 'nas_encrypted'
                ? 'NAS APPLIANCE — ENCRYPTED PAYLOAD DETECTED'
                : 'TAPE LIBRARY — CATALOGUE INTEGRITY FAILURE';
            bullets = [
                'Restore initiated from a known-compromised source.',
                'Encrypted or corrupted data confirmed. Recovery has failed.',
                'Reinfection risk: active. Systems may be reinfected.',
                'Incident extended. Manual clinical operations continue indefinitely.'
            ];
        } else {
            panelTone = wasNetworkIsolated ? 'success' : 'warning';
            headerText = 'RESTORE INITIATED — VENDOR CLOUD BACKUP';
            statusText = 'VENDOR CLOUD BACKUP — ETA: 18 HOURS';
            bullets = [
                'Restore process initiated with the EHR cloud backup vendor.',
                'Estimated recovery window: 18 hours. Manual operations continue until then.',
                wasNetworkIsolated
                    ? 'Network is isolated. Reinfection risk: mitigated.'
                    : 'WARNING: Network not isolated. Reinfection risk remains elevated.'
            ];
        }

        // A scenario may author its own outcome copy. Anything it omits falls back to
        // the generic wording computed above, so existing scenarios are unaffected.
        if (source.outcomeTone) {
            panelTone = source.outcomeTone;
        }
        if (source.outcomeHeader) {
            headerText = source.outcomeHeader;
        }
        if (source.outcomeStatus) {
            statusText = source.outcomeStatus;
        }
        if (Array.isArray(source.outcomeBullets) && source.outcomeBullets.length > 0) {
            bullets = source.outcomeBullets;
        }

        this.outcomeShown = true;
        this.gameContainer.innerHTML = `
            <div class="backup-recovery-shell backup-recovery-shell--outcome pixel-scroll">
                <div class="backup-recovery-header">${escapeText(headerText)}</div>
                <div class="backup-recovery-outcome-panel backup-recovery-outcome-panel--${escapeHtml(panelTone)}">
                    <div class="backup-recovery-outcome-status">${escapeText(statusText)}</div>
                    <ul class="backup-recovery-panel-bullets">
                        ${bullets.map((b) => `<li>${escapeText(b)}</li>`).join('')}
                    </ul>
                </div>
                <div class="backup-recovery-outcome-close-note">${escapeText('Close this window with the X when you have read the result.')}</div>
            </div>
        `;
        this.attachMoreCue();

        // The result stays up until the player closes the console with the X (or Esc).
        // The choice is already committed, so a close from here counts as the success it
        // is: complete(true) runs once, from that close, instead of after a timer.
        this.markSuccessPending();

        // Keep a record of the outcome on the player's notepad, where they can reread it.
        if (typeof window.addNote === 'function') {
            try {
                const noteTitle = displayDashes(String(headerText));
                const added = window.addNote(
                    noteTitle,
                    [statusText, ...bullets].map((line) => displayDashes(String(line))).join('\n'),
                    false
                );
                if (added && added.read !== true) window.announceNoteAdded?.(noteTitle);
            } catch (err) {
                console.error('backup recovery outcome note failed:', err);
            }
        }
    }

    scheduleDelayedReinfection() {
        setTimeout(() => {
            const globals = window.gameState?.globalVariables || {};

            // Guard against duplicate writes if another system has already set this.
            if (globals.backup_reinfected === true) {
                return;
            }

            this.setGlobalAndNotify('backup_reinfected', true);
        }, this.reinfectionDelayMs);
    }

    // With `announce`, the event is pushed there for the caller to emit.
    setGlobalAndNotify(varName, value, announce = null) {
        if (!window.gameState) {
            window.gameState = {};
        }

        if (!window.gameState.globalVariables) {
            window.gameState.globalVariables = {};
        }

        if (window.npcManager && typeof window.npcManager.setGlobalVariable === 'function') {
            window.npcManager.setGlobalVariable(varName, value);
            return;
        }

        const oldValue = window.gameState.globalVariables[varName];
        window.gameState.globalVariables[varName] = value;

        if (window.npcConversationStateManager) {
            window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
        }

        const data = { name: varName, value, oldValue };
        if (announce) announce.push(data);
        else window.eventDispatcher?.emit(`global_variable_changed:${varName}`, data);
    }

    getPanelMarkup(source) {
        if (!source) {
            const custom = this.getMinigameData().placeholder;
            const hasCustom = custom && typeof custom === 'object';
            return {
                header: 'CONSEQUENCE ASSESSMENT - SELECT SOURCE',
                banner: hasCustom && typeof custom.banner === 'string'
                    ? custom.banner
                    : 'Select a recovery source to assess risk and operational impact.',
                bannerTone: 'neutral',
                bullets: hasCustom && Array.isArray(custom.bullets) ? custom.bullets : [
                    'Data integrity risk varies by backup source.',
                    'Estimated restore time determines the duration of paper operations.',
                    'Malware reintroduction risk depends on source integrity and network isolation.',
                    'Operational impact during the wait must be managed across clinical workflows.'
                ]
            };
        }

        if (!this.isSourceAvailable(source)) {
            return {
                header: `UNAVAILABLE - ${source.name.toUpperCase()}`,
                banner: this.getUnmetRequirement(source),
                bannerTone: 'danger',
                bullets: source.bullets || []
            };
        }

        return {
            header: `CONSEQUENCE ASSESSMENT - ${source.name.toUpperCase()}`,
            banner: source.bannerText,
            bannerTone: source.bannerTone || 'neutral',
            bullets: source.bullets || []
        };
    }

    updateUI() {
        const selected = this.getSelectedSource();

        const tileButtons = this.gameContainer.querySelectorAll('.backup-recovery-tile');
        tileButtons.forEach((btn) => {
            const sourceId = btn.getAttribute('data-source-id');
            const isSelected = selected && selected.id === sourceId;
            const source = this.sources.find((s) => s.id === sourceId);
            const unavailable = !this.isSourceAvailable(source);
            btn.classList.toggle('is-selected', !!isSelected);
            btn.classList.toggle('is-unavailable', unavailable);
            btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
            btn.setAttribute('aria-disabled', unavailable ? 'true' : 'false');
        });

        this.applyVariantGlobals(selected);

        const linesEl = this.gameContainer.querySelector('#backup-recovery-header-lines');
        if (linesEl) {
            linesEl.textContent = '';
            const lines = this.view?.headerLines || [];
            linesEl.hidden = lines.length === 0;
            for (const line of lines) {
                const div = document.createElement('div');
                const tone = ['danger', 'warning', 'neutral'].includes(line.tone) ? line.tone : 'neutral';
                div.className = `backup-recovery-header-line is-${tone}`;
                div.textContent = displayDashes(line.text);
                linesEl.appendChild(div);
            }
        }

        const noteEl = this.gameContainer.querySelector('#backup-recovery-confirm-note');
        if (noteEl) {
            const note = (selected && selected.confirmNote) || this.getMinigameData().confirmNote || '';
            noteEl.textContent = typeof note === 'string' ? displayDashes(note) : '';
            noteEl.hidden = !noteEl.textContent;
        }

        const noticeEl = this.gameContainer.querySelector('#backup-recovery-notice');
        if (noticeEl) {
            noticeEl.textContent = this.changeNotice ? displayDashes(this.changeNotice) : '';
            noticeEl.hidden = !this.changeNotice;
        }

        const panel = this.getPanelMarkup(selected);
        const headerEl = this.gameContainer.querySelector('#backup-recovery-panel-header');
        const bannerEl = this.gameContainer.querySelector('#backup-recovery-panel-banner');
        const bulletsEl = this.gameContainer.querySelector('#backup-recovery-panel-bullets');

        if (headerEl) {
            headerEl.textContent = displayDashes(panel.header);
        }

        if (bannerEl) {
            bannerEl.textContent = displayDashes(panel.banner);
            bannerEl.classList.remove('is-danger', 'is-warning', 'is-neutral');
            const toneClass = panel.bannerTone === 'danger'
                ? 'is-danger'
                : panel.bannerTone === 'warning'
                    ? 'is-warning'
                    : 'is-neutral';
            bannerEl.classList.add(toneClass);
        }

        if (bulletsEl) {
            bulletsEl.innerHTML = panel.bullets
                .map((line) => `<li>${escapeText(line)}</li>`)
                .join('');
        }

        const confirmBtn = this.gameContainer.querySelector('#backup-recovery-confirm');
        if (confirmBtn) {
            confirmBtn.classList.toggle('is-blocked', !this.choiceLocked && !!this.view?.block);
            const baseLabel = selected
                ? displayDashes(`CONFIRM RESTORE FROM ${selected.name.toUpperCase()}`)
                : 'CONFIRM RESTORE FROM THIS SOURCE';
            if (this.choiceLocked) {
                const lockedSource = this.sources.find((source) => source.id === this.lockedSourceId) || null;
                const lockedLabel = (lockedSource?.name || this.lockedSourceId || 'EXISTING SOURCE').toUpperCase();
                confirmBtn.textContent = displayDashes(`DECISION LOCKED: ${lockedLabel}`);
                confirmBtn.disabled = true;
            } else if (this.view?.block) {
                // Held: the message stands in for the button and a click re-checks.
                confirmBtn.textContent = displayDashes(this.view.block.message);
                confirmBtn.disabled = false;
            } else {
                // An unavailable source must not present a live-looking button.
                // handleConfirm() already refuses and explains, but a button
                // that looks clickable reads as a broken control rather than a
                // locked one.
                const blocked = !!selected && !this.isSourceAvailable(selected);
                confirmBtn.textContent = this.isSubmitting
                    ? 'CONFIRMING...'
                    : (blocked ? 'SOURCE UNAVAILABLE' : baseLabel);
                confirmBtn.disabled = this.isSubmitting || !selected || blocked;
            }
        }
    }

    render() {
        const tiles = this.sources.map((source) => {
            const markerClass = source.marker === 'X'
                ? 'is-danger'
                : 'is-warning';
            const statusClass = source.statusTone === 'success'
                ? 'is-success'
                : source.statusTone === 'warning'
                    ? 'is-warning'
                    : 'is-danger';

            return `
                <button type="button" class="backup-recovery-tile" data-source-id="${escapeHtml(source.id)}" aria-pressed="false">
                    <div class="backup-recovery-tile-top">
                        <span class="backup-recovery-icon">${escapeText(source.icon || '[SRC]')}</span>
                        <span class="backup-recovery-marker ${markerClass}">${escapeText(source.marker || '!')}</span>
                    </div>
                    <div class="backup-recovery-source-name">${escapeText(source.name)}</div>
                    <div class="backup-recovery-status-badge ${statusClass}">${escapeText(source.status || 'UNKNOWN')}</div>
                    <div class="backup-recovery-eta">${escapeText(source.etaLabel || '')}</div>
                </button>
            `;
        }).join('');

        const slots = this.getKeySlots();
        const slotsMarkup = slots.length === 0 ? '' : `
                    <ul class="backup-recovery-slots">
                        ${slots.map((slot) => {
                            const loaded = this.isSlotLoaded(slot);
                            const stateText = loaded
                                ? (slot.loadedText || 'LOADED')
                                : (slot.missingText || 'NOT LOADED');
                            return `
                        <li class="backup-recovery-slot ${loaded ? 'is-loaded' : 'is-missing'}" data-slot-id="${escapeHtml(slot.id)}">
                            <span class="backup-recovery-slot-box">${loaded ? '[x]' : '[ ]'}</span>
                            <span class="backup-recovery-slot-label">${escapeText(slot.label || slot.id)}</span>
                            <span class="backup-recovery-slot-state">${escapeText(stateText)}</span>
                        </li>`;
                        }).join('')}
                    </ul>`;

        this.gameContainer.innerHTML = `
            <div class="backup-recovery-shell pixel-scroll">
                <div id="backup-recovery-header-lines" class="backup-recovery-header-lines" role="status" hidden></div>
                ${slotsMarkup ? `<div class="backup-recovery-header">${slotsMarkup}</div>` : ''}

                <div class="backup-recovery-tiles" role="list">
                    ${tiles}
                </div>

                <div class="backup-recovery-panel pixel-scroll">
                    <div id="backup-recovery-panel-header" class="backup-recovery-panel-header"></div>
                    <div id="backup-recovery-panel-banner" class="backup-recovery-panel-banner"></div>
                    <ul id="backup-recovery-panel-bullets" class="backup-recovery-panel-bullets"></ul>
                </div>

                <div id="backup-recovery-notice" class="backup-recovery-notice" role="alert" hidden></div>
                <div id="backup-recovery-confirm-note" class="backup-recovery-confirm-note" hidden></div>
                <div class="backup-recovery-actions">
                    <button type="button" id="backup-recovery-confirm" class="backup-recovery-confirm-btn" disabled>
                        CONFIRM RESTORE FROM THIS SOURCE
                    </button>
                </div>
            </div>
        `;
        this.attachMoreCue();
    }
}
