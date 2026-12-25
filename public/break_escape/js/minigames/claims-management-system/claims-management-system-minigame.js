/**
 * Claims management system: a read-only case file in tabs (minigameData.sections), each
 * tab marked VIEWED once seen (stateWrites names a global per section; cms_reviewed is set
 * when every section has been seen).
 *
 * Text that depends on the game's state. Each of these may be a plain string, as before,
 * or a variant object:
 *   section.status, section.relevance, each entry of section.relevanceHighlights,
 *   each summary row's label and value, each entry of section.content,
 *   minigameData.headerStatus
 * A variant object is
 *   { "default": "X", "when": [ { "if": "<global condition>", "value": "Y" }, ... ] }
 * The first `when` entry whose `if` holds gives the text; otherwise `default` does. A
 * condition uses the utils/global-condition.js grammar (evaluateGlobalCondition), read
 * against the scenario's globalVariables overlaid by the live gameState.globalVariables.
 * A condition that is malformed or throws counts as not holding, so the default shows.
 * A non-string value or default counts as "". Any other object (a misspelt key, say)
 * counts as a variant too: its string default or "", with one console.warn naming the
 * unexpected keys.
 *   - A content line, highlight or summary row (label or value) whose variant resolves
 *     to "" is left out. Plain strings are never left out.
 *   - A status or relevance that resolves to "" shows the usual fallback text.
 *   - headerStatus: when it resolves to a non-empty text it replaces the computed
 *     "Status: ..." text and takes the "submitted" colour class; absent or "" keeps the
 *     computed text and its review-progress colour.
 * Text is resolved on every render (open, tab change), so it is right after a reload.
 * The screen does not redraw by itself when a global changes while it is open: the new
 * text shows at the next render (a tab tap or reopening).
 * All resolved text goes through escapeText, so it is shown as text.
 */
import { MinigameScene } from '../framework/base-minigame.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { evaluateGlobalCondition } from '../../utils/global-condition.js';

const DEFAULT_TITLE = 'Meridian Claims Management System';

// Scenario defaults overlaid by live state, the same precedence as readGlobal below.
function currentGlobals() {
    return {
        ...(window.gameScenario?.globalVariables || {}),
        ...(window.gameState?.globalVariables || {})
    };
}

// Any plain object in a text field is treated as a variant, so a misspelt one ("defualt",
// "When") shows its default or nothing, never "[object Object]".
function isVariant(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Warns once per set of unexpected keys; names the keys only, never their values.
const warnedVariantKeys = new Set();
function warnUnknownVariantKeys(value) {
    const unknown = Object.keys(value).filter((key) => key !== 'default' && key !== 'when');
    if (unknown.length === 0) {
        return;
    }
    const tag = unknown.join(', ');
    if (warnedVariantKeys.has(tag)) {
        return;
    }
    warnedVariantKeys.add(tag);
    console.warn(`Claims screen: text variant has unexpected key(s): ${tag} (expected "default" and "when")`);
}

// A plain value is returned untouched (so plain-string screens behave as before); a
// variant object resolves to a string, "" when nothing usable is there.
function resolveText(value, globals) {
    if (!isVariant(value)) {
        return value;
    }
    warnUnknownVariantKeys(value);

    const entries = Array.isArray(value.when) ? value.when : [];
    for (const entry of entries) {
        if (!entry || typeof entry !== 'object' || typeof entry.if !== 'string') {
            continue;
        }

        let holds = false;
        try {
            holds = evaluateGlobalCondition(entry.if, globals) === true;
        } catch (err) {
            holds = false;
        }

        if (holds) {
            return typeof entry.value === 'string' ? entry.value : '';
        }
    }

    return typeof value.default === 'string' ? value.default : '';
}

// Resolves a list of lines; a variant that resolves to "" is left out.
function resolveLines(lines, globals) {
    const out = [];
    (Array.isArray(lines) ? lines : []).forEach((line) => {
        const text = resolveText(line, globals);
        if (isVariant(line) && text === '') {
            return;
        }
        out.push(text);
    });
    return out;
}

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

function ensureGlobalStores() {
    if (!window.gameState) {
        window.gameState = {};
    }

    if (!window.gameState.globalVariables) {
        window.gameState.globalVariables = {};
    }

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
    if (oldValue === value) {
        return false;
    }

    window.gameState.globalVariables[varName] = value;

    if (window.gameScenario?.globalVariables) {
        window.gameScenario.globalVariables[varName] = value;
    }

    if (window.npcConversationStateManager) {
        window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
    }

    if (window.eventDispatcher) {
        window.eventDispatcher.emit(`global_variable_changed:${varName}`, {
            name: varName,
            value,
            oldValue
        });
    }

    return true;
}

function normalizeSections(rawSections) {
    if (Array.isArray(rawSections) && rawSections.length > 0) {
        return rawSections
            .map((section, index) => ({
                id: String(section.id || section.key || `section_${index + 1}`),
                label: section.label || section.title || `Section ${index + 1}`,
                heading: section.heading || section.title || section.label || `Section ${index + 1}`,
                status: section.status || 'Review Pending',
                relevance: section.relevance || '',
                relevanceHighlights: Array.isArray(section.relevanceHighlights)
                    ? section.relevanceHighlights
                    : [],
                summary: Array.isArray(section.summary)
                    ? section.summary
                    : [],
                content: Array.isArray(section.content)
                    ? section.content
                    : [section.content || section.text || 'No content provided.']
            }))
            .filter((section) => section.id && section.label);
    }

    if (rawSections && typeof rawSections === 'object') {
        return Object.keys(rawSections).map((key) => {
            const value = rawSections[key];
            return {
                id: key,
                label: value.label || value.title || key,
                heading: value.heading || value.title || value.label || key,
                status: value.status || 'Review Pending',
                relevance: value.relevance || '',
                relevanceHighlights: Array.isArray(value.relevanceHighlights)
                    ? value.relevanceHighlights
                    : [],
                summary: Array.isArray(value.summary)
                    ? value.summary
                    : [],
                content: Array.isArray(value.content)
                    ? value.content
                    : [value.content || value.text || 'No content provided.']
            };
        });
    }

    return [];
}

function normalizeStateWrites(rawStateWrites) {
    if (!rawStateWrites || typeof rawStateWrites !== 'object') {
        return {};
    }

    const normalized = {};
    Object.keys(rawStateWrites).forEach((key) => {
        const value = rawStateWrites[key];
        if (typeof value === 'string' && value.trim().length > 0) {
            normalized[key] = value.trim();
        }
    });

    return normalized;
}

export class ClaimsManagementSystemMinigame extends MinigameScene {
    // Draws in the shared console window (UI decision X8): title bar and X come from there.
    // Its nav, content and relevance panes scroll, so the window takes its full size.
    static consoleWindow = true;
    static consoleWindowFill = true;

    constructor(container, params = {}) {
        super(container, {
            ...params,
            title: params.title || DEFAULT_TITLE,
            showCancel: false
        });

        const scenarioData = params.lockable?.scenarioData || {};
        const minigameData = scenarioData.minigameData || {};

        // Sections are scenario-driven for SIS03; do not inject fallback tabs.
        this.sections = normalizeSections(params.sections || minigameData.sections);
        this.stateWrites = normalizeStateWrites(params.stateWrites || minigameData.stateWrites);
        this.minigameKey = String(params.lockable?.id || params.id || 'claims_management_system');
        // The bar's subtitle comes from the scenario's minigameData; none when absent
        this.subtitleText = String(params.subtitle || minigameData.subtitle || '');
        this.printEnabled = params.printEnabled !== false && minigameData.printEnabled !== false;
        // Optional text for the header status: a string or a variant object (see the top of the file)
        this.headerStatusSource = params.headerStatus ?? minigameData.headerStatus;
        this.activeSectionId = this.sections[0]?.id || null;
        this.viewedSections = new Set();
    }

    consoleTitle() {
        return this.params.title || DEFAULT_TITLE;
    }

    consoleSubtitle() {
        return this.subtitleText || '';
    }

    getViewedSectionStore() {
        if (!window.gameState) {
            window.gameState = {};
        }

        if (!window.gameState.cmsViewedSections || typeof window.gameState.cmsViewedSections !== 'object') {
            window.gameState.cmsViewedSections = {};
        }

        return window.gameState.cmsViewedSections;
    }

    persistViewedSections() {
        const store = this.getViewedSectionStore();
        store[this.minigameKey] = Array.from(this.viewedSections);
    }

    setCmsReviewedIfComplete() {
        if (this.sections.length === 0) {
            return;
        }

        if (this.viewedSections.size < this.sections.length) {
            return;
        }

        if (readGlobal('cms_reviewed') === true) {
            return;
        }

        setGlobalAndNotify('cms_reviewed', true);
    }

    init() {
        super.init();

        this.container.classList.add('cms-minigame-container');
        this.gameContainer.classList.add('cms-minigame-game-container');

        if (this.headerElement) {
            this.headerElement.style.display = 'none';
        }

        this.syncViewedSectionsFromGlobals();
        this.render();
    }

    start() {
        super.start();

        this.syncViewedSectionsFromGlobals();
        // The first section is already on screen, so it counts as read without a tap on its tab.
        if (this.activeSectionId) this.setSectionViewed(this.activeSectionId);
        this.render();
    }

    syncViewedSectionsFromGlobals() {
        const store = this.getViewedSectionStore();
        const persistedSections = Array.isArray(store[this.minigameKey])
            ? store[this.minigameKey]
            : [];

        persistedSections.forEach((sectionId) => {
            this.viewedSections.add(String(sectionId));
        });

        Object.keys(this.stateWrites).forEach((sectionId) => {
            const varName = this.stateWrites[sectionId];
            if (readGlobal(varName) === true) {
                this.viewedSections.add(sectionId);
            }
        });

        this.persistViewedSections();
        this.setCmsReviewedIfComplete();
    }

    // Display only, saves nothing. After a reload only saved globals remain, and a section may have none:
    // a finished review means every section was read.
    showsAsViewed(sectionId) {
        return this.viewedSections.has(sectionId) || readGlobal('cms_reviewed') === true;
    }

    setSectionViewed(sectionId) {
        // UI viewed state should reflect tab visits even when no global write is configured.
        this.viewedSections.add(sectionId);
        this.persistViewedSections();
        this.setCmsReviewedIfComplete();

        const varName = this.stateWrites[sectionId];
        if (!varName) {
            return;
        }

        if (readGlobal(varName) === true) {
            return;
        }

        setGlobalAndNotify(varName, true);
    }

    setActiveSection(sectionId) {
        this.activeSectionId = sectionId;
        this.setSectionViewed(sectionId);
        this.render();
    }

    handlePrintExcerpt() {
        if (!this.printEnabled) {
            return;
        }

        const section = this.sections.find((item) => item.id === this.activeSectionId);
        if (!section) {
            return;
        }

        if (!window.gameState) {
            window.gameState = {};
        }

        if (!Array.isArray(window.gameState.cmsPrintQueue)) {
            window.gameState.cmsPrintQueue = [];
        }

        window.gameState.cmsPrintQueue.push({
            id: section.id,
            title: section.heading,
            printedAt: new Date().toISOString()
        });

        if (window.gameAlert) {
            window.gameAlert('Excerpt queued for printer review.', 'info', 'CMS Print Queue', 2500);
        }
    }

    renderNav(section) {
        const isActive = section.id === this.activeSectionId;
        const isViewed = this.showsAsViewed(section.id);

        return `
            <button
                type="button"
                class="cms-nav-button${isActive ? ' active' : ''}"
                data-cms-section="${escapeHtml(section.id)}"
            >
                <span class="cms-nav-label">${escapeText(section.label)}</span>
                <span class="cms-nav-state${isViewed ? ' viewed' : ''}">${isViewed ? 'VIEWED' : 'PENDING'}</span>
            </button>
        `;
    }

    renderSectionBody(section, globals = currentGlobals()) {
        const contentLines = resolveLines(section.content || [], globals)
            .map((line) => `<li>${escapeText(line)}</li>`)
            .join('');

        return `
            <div class="cms-content-header">
                <h3 class="cms-content-title">${escapeText(section.heading)}</h3>
                <span class="cms-content-status">${escapeText(resolveText(section.status, globals) || 'Review Pending')}</span>
            </div>
            <ul class="cms-content-list">${contentLines}</ul>
        `;
    }

    renderSummaryStrip(section, globals = currentGlobals()) {
        // A row whose label or value is a variant that resolves to "" is left out
        const summaryItems = Array.isArray(section.summary)
            ? section.summary
                .filter((item) => item && typeof item === 'object')
                .map((item) => ({
                    item,
                    label: resolveText(item.label, globals),
                    value: resolveText(item.value, globals)
                }))
                .filter(({ item, label, value }) => !((isVariant(item.label) && label === '')
                    || (isVariant(item.value) && value === '')))
                .map(({ label, value }) => ({ label, value }))
            : [];

        let cards = [];

        if (summaryItems.length > 0) {
            cards = summaryItems.slice(0, 2).map((item) => {
                const label = typeof item.label === 'string' && item.label.trim().length > 0
                    ? item.label
                    : 'Detail';
                const value = typeof item.value === 'string' && item.value.trim().length > 0
                    ? item.value
                    : 'Unavailable';

                return `<div class="cms-summary-card"><span class="cms-summary-label">${escapeText(label)}</span><span class="cms-summary-value">${escapeText(value)}</span></div>`;
            });
        }

        if (cards.length === 0) {
            const reviewState = this.showsAsViewed(section.id) ? 'Viewed' : 'Pending';
            cards = [
                `<div class="cms-summary-card"><span class="cms-summary-label">Section</span><span class="cms-summary-value">${escapeText(section.label)}</span></div>`,
                `<div class="cms-summary-card"><span class="cms-summary-label">Review State</span><span class="cms-summary-value">${escapeText(reviewState)}</span></div>`
            ];
        }

        return `<div class="cms-summary-strip">${cards.join('')}</div>`;
    }

    getHeaderStatus(reviewedCount, totalCount) {
        if (totalCount <= 0 || reviewedCount <= 0) {
            return { text: 'Status: Pending Review', className: 'pending' };
        }

        if (reviewedCount >= totalCount) {
            return { text: 'Status: Ready for Determination', className: 'ready' };
        }

        return { text: 'Status: In Progress', className: 'in-progress' };
    }

    // The header text: minigameData.headerStatus when it resolves to non-empty text (shown in
    // the "submitted" colour, not the review-progress one), else the computed one.
    resolveHeaderStatus(reviewedCount, totalCount, globals = currentGlobals()) {
        const computed = this.getHeaderStatus(reviewedCount, totalCount);
        const custom = resolveText(this.headerStatusSource, globals);
        if (typeof custom === 'string' && custom.trim().length > 0) {
            return { text: custom, className: 'submitted' };
        }
        return computed;
    }

    renderRelevancePanel(section, globals = currentGlobals()) {
        const highlights = resolveLines(section.relevanceHighlights, globals);
        const highlightsMarkup = highlights
            .slice(0, 4)
            .map((item) => `<li>${escapeText(item)}</li>`)
            .join('');

        return `
            <aside class="cms-context">
                <h4>Evidence Relevance</h4>
                <p>${escapeText(resolveText(section.relevance, globals) || 'No additional guidance for this section.')}</p>
                ${highlightsMarkup ? `<ul class="cms-context-highlights">${highlightsMarkup}</ul>` : ''}
            </aside>
        `;
    }

    bindEvents() {
        const navButtons = this.gameContainer.querySelectorAll('[data-cms-section]');
        navButtons.forEach((button) => {
            const sectionId = button.getAttribute('data-cms-section');
            this.addEventListener(button, 'click', () => {
                this.setActiveSection(sectionId);
            });
        });

        const printButton = this.gameContainer.querySelector('#cms-print-button');
        if (printButton) {
            this.addEventListener(printButton, 'click', () => {
                this.handlePrintExcerpt();
            });
        }
    }

    render() {
        const activeSection = this.sections.find((section) => section.id === this.activeSectionId) || this.sections[0];
        if (!activeSection) {
            this.gameContainer.innerHTML = '<div class="cms-empty-state">No CMS sections configured in scenario data.</div>';
            return;
        }

        const reviewedCount = this.sections.filter((section) => this.showsAsViewed(section.id)).length;
        const totalCount = this.sections.length;
        const progressPercent = totalCount > 0
            ? Math.round((reviewedCount / totalCount) * 100)
            : 0;
        // Variant text is resolved here, on every draw, against the globals as they are now
        const globals = currentGlobals();
        const headerStatus = this.resolveHeaderStatus(reviewedCount, totalCount, globals);

        this.gameContainer.innerHTML = `
            <div class="cms-panel pixel-scroll">
                <div class="cms-header">
                    <div class="cms-header-left">
                        <div class="cms-progress-wrap">
                            <div class="cms-progress-label">Review Progress: ${reviewedCount}/${totalCount} sections</div>
                            <div class="cms-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPercent}">
                                <span class="cms-progress-fill" style="width: ${progressPercent}%;"></span>
                            </div>
                        </div>
                    </div>
                    <div class="cms-header-right cms-header-right-${headerStatus.className}">${escapeText(headerStatus.text)}</div>
                </div>

                <div class="cms-body">
                    <nav class="cms-nav pixel-scroll">
                        ${this.sections.map((section) => this.renderNav(section)).join('')}
                    </nav>

                    <main class="cms-content pixel-scroll">
                        ${this.renderSummaryStrip(activeSection, globals)}
                        ${this.renderSectionBody(activeSection, globals)}
                    </main>

                    ${this.renderRelevancePanel(activeSection, globals)}
                </div>

                <div class="cms-footer">
                    <button id="cms-print-button" class="minigame-button cms-print-button" type="button" ${this.printEnabled ? '' : 'disabled'}>Print Excerpt</button>
                </div>
            </div>
        `;

        this.bindEvents();
    }
}
