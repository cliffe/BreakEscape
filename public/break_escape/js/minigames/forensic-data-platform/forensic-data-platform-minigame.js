import { MinigameScene } from '../framework/base-minigame.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { escapeHtml as escapeTitle } from '../../utils/escape-html.js';
import { evaluateGlobalCondition } from '../../utils/global-condition.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { attachScrollCue } from '../../utils/scroll-cue.js';

// The title is plain text (scenario or server data): escaped before it reaches HTML.

// Block content (labels, descriptions, bodies, cells, values) is rich text by design:
// the scenarios use <strong>, <p>, <br> and <code>, a style on <strong> and <p>, and
// HTML entities. Everything else is dropped: other tags are unwrapped to their text,
// script-like elements are removed whole, and every other attribute goes.
const RICH_TAGS = new Set(['STRONG', 'P', 'BR', 'CODE']);
const RICH_STYLE_TAGS = new Set(['STRONG', 'P']);
const RICH_DROP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH',
    'NOSCRIPT', 'TEXTAREA', 'TITLE', 'XMP', 'NOEMBED', 'NOFRAMES', 'SELECT']);
// A plain declaration value: no url(), expression(), @import, escapes or markup.
const SAFE_STYLE = /^[\w\s#%.,()-]*$/;
const UNSAFE_STYLE = /url\s*\(|expression|@import|javascript:/i;
// Only text styling and spacing: nothing that positions, sizes or layers a block, so a
// scenario style cannot cover the game (position:fixed, z-index, width:100%).
const SAFE_STYLE_PROPS = /^(color|background-color|font-weight|font-style|font-size|text-decoration|text-align|(margin|padding)(-(top|right|bottom|left))?)$/;

// A font size held to a readable range: px 8 to 48 or rem 0.5 to 3. Only units that do not
// compound, so nested styled elements cannot multiply a size (em, %, larger and smaller
// would). Anything else (em, %, keywords, calc(), vw, a bare number) is dropped.
const FONT_SIZE_RANGE = { px: [8, 48], rem: [0.5, 3] };
export function clampFontSize(val) {
    const m = /^(\d+(?:\.\d+)?|\.\d+)(px|rem)$/i.exec(val);
    if (!m) return null;
    const unit = m[2].toLowerCase();
    const [lo, hi] = FONT_SIZE_RANGE[unit];
    return `${Math.min(hi, Math.max(lo, Number(m[1])))}${unit}`;
}

// A style attribute value with only allow-listed properties and safe values kept, or ''.
export function cleanStyle(value) {
    return String(value ?? '').split(';').map((decl) => {
        const at = decl.indexOf(':');
        if (at < 0) return null;
        const prop = decl.slice(0, at).trim().toLowerCase();
        const val = decl.slice(at + 1).trim();
        if (!SAFE_STYLE_PROPS.test(prop) || !val || !SAFE_STYLE.test(val) || UNSAFE_STYLE.test(val)) return null;
        if (prop === 'font-size') {
            const size = clampFontSize(val);
            return size ? `${prop}:${size}` : null;
        }
        return `${prop}:${val}`;
    }).filter(Boolean).join(';');
}

// insideP: a <p> already holds this content, so a nested <p> is unwrapped (a <p> in a <p>
// re-parses into sibling paragraphs and an empty one).
function cleanRich(node, insideP = false) {
    for (const child of [...node.childNodes]) {
        if (child.nodeType === 3) continue;                    // text
        if (child.nodeType !== 1) { child.remove(); continue; } // comments and the rest
        const tag = child.tagName.toUpperCase();
        if (RICH_DROP.has(tag)) { child.remove(); continue; }
        cleanRich(child, insideP || tag === 'P');
        if (!RICH_TAGS.has(tag) || (tag === 'P' && insideP)) { child.replaceWith(...child.childNodes); continue; }
        for (const attr of [...child.attributes]) {
            const style = attr.name === 'style' && RICH_STYLE_TAGS.has(tag) ? cleanStyle(attr.value) : '';
            if (style) child.setAttribute('style', style);
            else child.removeAttribute(attr.name);
        }
    }
}

export function sanitizeRich(value, { insideP = false } = {}) {
    // No DOM to parse with (a bare node test): fail closed, as plain text
    if (typeof document === 'undefined') return escapeTitle(value);
    const tpl = document.createElement('template');
    tpl.innerHTML = String(value ?? '');
    cleanRich(tpl.content, insideP);
    const box = document.createElement('div');
    box.appendChild(tpl.content);
    return box.innerHTML;
}

const rich = (value, opts) => sanitizeRich(displayDashes(value), opts);
const plain = (value) => escapeTitle(displayDashes(value));

/**
 * MG-02 — Forensic Data Platform
 *
 * Tab content comes from the scenario: `params.tabs` (the object's minigameData)
 * is an array of tabs, each `{ id, label, heading, blocks }`. A scenario may
 * instead name a built-in set with `params.tabSet` (a key into TAB_SETS below);
 * `tabs` wins when both are given. Each tab's `blocks` array of typed content
 * objects is rendered by generic functions, so no scenario-specific render
 * functions are needed.
 *
 * Block types: p, timeline, log-table, setpoint-table, document-excerpt, list, callout
 * Callout styles: evidence-gap, session-record, compliance-note
 * Conditional blocks: add `showIf: 'globalVarName'` to any block
 *
 * Params (one of tabs / tabSet is required):
 *   tabs             — array of tab objects supplied by the scenario
 *   tabSet           — key into TAB_SETS, used when `tabs` is absent
 *   title            — header left text
 *   caseRef          — header right text (case reference)
 *   reviewedVar      — global var written on first open
 *   confirmedVar     — global var written on causal chain confirm
 *   confirmGateTab   — tab id that must be visited before confirm is enabled
 *   confirmLabel     — confirm button text
 *   confirmHint      — hint shown while gate not met
 *   confirmReadyHint — hint shown when gate is met
 *   confirmSuccessText — text shown after confirming
 *   confirmRequiresAllTabs — opt-in (default false). When true, confirm stays disabled
 *                      until every tab has been opened (confirmGateTab is then ignored),
 *                      the hint counts what is left ("Two items not looked at yet."), and
 *                      tabs not yet opened are drawn with a dashed border, opened ones with
 *                      a solid border and a tick. A tab counts as opened once its onView
 *                      global holds its value, so give every tab an onView global (declared
 *                      in the scenario's globalVariables) for the count to survive closing
 *                      the screen and a reload; a tab without one is remembered only while
 *                      the screen is open. A save that has already confirmed stays confirmed.
 *   confirmRemainingHint    — with confirmRequiresAllTabs: hint while two or more tabs are
 *                      unopened; {count} is the number in words, capitalised at the start
 *                      (default "{count} items not looked at yet.")
 *   confirmRemainingHintOne — the same with one tab left (default "One item not looked at yet.")
 *
 * Reopened after confirming, the screen shows the confirmed state (button and success text).
 */

// ── Tab set registry ───────────────────────────────────────────────────────────
// Built-in tab sets, for a scenario that names one with `tabSet` instead of
// supplying `tabs`. sis03's Albion set (formerly `albion_sis03`) now lives in
// scenarios/sis03_cyber_insurance/scenario.json.erb, so the evidence on screen is
// edited with the scenario's other documents.
const TAB_SETS = {};

// confirmRequiresAllTabs: the count of unopened tabs in the hint, in words
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

// ── Generic block renderers ────────────────────────────────────────────────────

function _renderTimeline(steps) {
    let n = 0;
    const items = steps.map(s => {
        const num = s.warn ? '!' : ++n;
        const cls = s.warn ? ' fdp-timeline-num-warn' : '';
        return `
<li class="fdp-timeline-step">
  <div class="fdp-timeline-num${cls}">${num}</div>
  <div class="fdp-timeline-body">
    <div class="fdp-timeline-label">${rich(s.label)}</div>
    <div class="fdp-timeline-desc">${rich(s.desc)}</div>
  </div>
</li>`;
    }).join('');
    return `<ul class="fdp-timeline">${items}</ul>`;
}

function _renderLogTable(block) {
    const headers = block.columns.map(c => `<th>${rich(c)}</th>`).join('');
    const rows = block.rows.map(r => {
        const rowCls = r.highlight ? ' class="fdp-row-highlight"' : '';
        const cells  = r.cells.map(c => {
            if (c && typeof c === 'object') return `<td class="${escapeTitle(c.class || '')}">${rich(c.html)}</td>`;
            return `<td>${rich(c)}</td>`;
        }).join('');
        return `<tr${rowCls}>${cells}</tr>`;
    }).join('');
    // Phone sweep 4 (P82): the table scrolls sideways in its own box, so the heading and text
    // above it stay put; _renderTabContent puts the shared SCROLL cue on each box that overflows.
    return `<div class="fdp-log-scroll"><table class="fdp-log-table"><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function _renderSetpointTable(block) {
    const rows = block.rows.map(r => `<tr><td>${rich(r.label)}</td><td>${rich(r.value)}</td></tr>`).join('');
    return `<table class="fdp-setpoint-table"><tbody>${rows}</tbody></table>`;
}

function _renderDocumentExcerpt(block) {
    return `<div class="fdp-doc-excerpt">${rich(block.body)}<div class="fdp-doc-source">${rich(block.source)}</div></div>`;
}

function _renderList(block) {
    const items = block.items.map(i => `<li>${rich(i)}</li>`).join('');
    return `<ul class="fdp-list">${items}</ul>`;
}

function _renderCallout(block) {
    const CSS_CLASS = {
        'evidence-gap':    'fdp-evidence-gap',
        'session-record':  'fdp-session-record',
        'compliance-note': 'fdp-compliance-note',
    };
    const TITLE_CLASS = {
        'evidence-gap':   'fdp-evidence-gap-title',
        'session-record': 'fdp-session-record-title',
    };
    const cls       = CSS_CLASS[block.style] || 'fdp-evidence-gap';
    const titleCls  = TITLE_CLASS[block.style];
    const titleHtml = (block.title && titleCls) ? `<div class="${titleCls}">${rich(block.title)}</div>` : '';
    // style2 goes through the same property allow-list as a style inside the rich text
    const style2 = block.style2 ? cleanStyle(block.style2) : '';
    const extraStyle = style2 ? ` style="${escapeTitle(style2)}"` : '';
    return `<div class="${cls}"${extraStyle}>${titleHtml}${rich(block.body)}</div>`;
}

// A bare global name keeps its old meaning (that global is truthy); anything else is a
// global condition such as "!globalVars.deduction_faded_x"
function _showIfHolds(showIf, globals) {
    if (/^\w+$/.test(showIf)) return !!globals[showIf];
    return evaluateGlobalCondition(showIf, globals);
}

function _renderBlocks(blocks, globals) {
    return blocks.map(block => {
        if (block.showIf && !_showIfHolds(block.showIf, globals)) return '';
        switch (block.type) {
            case 'p':                return `<p>${rich(block.html, { insideP: true })}</p>`;
            case 'timeline':        return _renderTimeline(block.steps);
            case 'log-table':       return _renderLogTable(block);
            case 'setpoint-table':  return _renderSetpointTable(block);
            case 'document-excerpt': return _renderDocumentExcerpt(block);
            case 'list':            return _renderList(block);
            case 'callout':         return _renderCallout(block);
            default:                return '';
        }
    }).join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────

export class ForensicDataPlatformMinigame extends MinigameScene {
    // Draws in the shared console window (UI decision X8): title bar and X come from there.
    // Its tabs and evidence panel scroll, so the window takes its full size.
    static consoleWindow = true;
    static consoleWindowFill = true;

    constructor(container, params = {}) {
        super(container, { ...params });
        this._tabsSeen  = new Set();
        this._confirmed = false;

        this._tabs = ForensicDataPlatformMinigame.resolveTabs(params);
    }

    // Scenario-supplied tabs (minigameData.tabs) first, then a built-in TAB_SETS entry.
    static resolveTabs(params = {}) {
        if (Array.isArray(params.tabs) && params.tabs.length > 0) return params.tabs;
        const tabSetKey = params.tabSet;
        if (tabSetKey && !TAB_SETS[tabSetKey]) {
            console.warn(`[FDP] Unknown tabSet "${tabSetKey}" and no tabs in minigameData: no tabs will render.`);
        }
        return tabSetKey ? (TAB_SETS[tabSetKey]?.tabs || []) : [];
    }

    // The platform's name and the case reference are the shared bar's title and subtitle
    consoleTitle() {
        return this.params.title || 'Forensic Data Platform';
    }

    consoleSubtitle() {
        return this.params.caseRef || '';
    }

    // ── Lifecycle ────────────────────────────────────────────────────────────

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        this.container.classList.add('fdp-minigame-container');
        this.gameContainer.classList.add('fdp-game-container');
        this._renderLayout();
    }

    start() {
        super.start();
        this._resumeStateFromGlobals();
        const reviewedVar = this.params.reviewedVar || 'fdp_reviewed';
        if (!window.gameState?.globalVariables?.[reviewedVar]) {
            this._setGlobalAndNotify(reviewedVar, true);
        }
        if (this._tabs.length > 0) this._onTabClick(this._tabs[0].id);
    }

    _resumeStateFromGlobals() {
        const globals  = window.gameState?.globalVariables || {};
        const confirmedVar = this.params.confirmedVar || 'forensic_chain_verified';
        if (globals[confirmedVar] === true) {
            this._confirmed = true;
        }
        // Tabs opened on an earlier visit (or before a reload), read back from their onView globals
        if (this.params.confirmRequiresAllTabs) {
            for (const t of this._tabs) {
                if (ForensicDataPlatformMinigame.onViewHolds(t, globals)) this._tabsSeen.add(t.id);
            }
            this.gameContainer?.querySelectorAll?.('.fdp-tab').forEach(btn => {
                if (this._tabsSeen.has(btn.dataset.tab)) btn.classList.add('fdp-tab-seen');
            });
        }
        if (this._confirmed) this._showConfirmed();
    }

    // Whether a tab's onView global already holds the value opening the tab writes. When that
    // value is also the global's declared starting value (say onView { key, value: false } on a
    // global that starts false), the global cannot show the tab was opened, so this is false and
    // the tab counts only once it is opened on this visit.
    static onViewHolds(tab, globals = {}, defaults = window.gameScenario?.globalVariables || {}) {
        const onView = tab?.onView;
        if (!onView) return false;
        const key = typeof onView === 'string' ? onView : onView.key;
        if (!key) return false;
        const want = typeof onView === 'string' || onView.value === undefined ? true : onView.value;
        if (defaults && Object.prototype.hasOwnProperty.call(defaults, key) && defaults[key] === want) return false;
        return globals[key] === want;
    }

    // The ids of tabs not yet opened (confirmRequiresAllTabs)
    _unseenTabIds() {
        return this._tabs.map(t => t.id).filter(id => !this._tabsSeen.has(id));
    }

    // "Two items not looked at yet." / "One item not looked at yet."
    static remainingHint(count, params = {}) {
        if (count === 1) return params.confirmRemainingHintOne || 'One item not looked at yet.';
        const template = params.confirmRemainingHint || '{count} items not looked at yet.';
        const word = NUMBER_WORDS[count] || String(count);
        const atStart = template.trimStart().startsWith('{count}');
        const shown = atStart ? word.charAt(0).toUpperCase() + word.slice(1) : word;
        return template.split('{count}').join(shown);
    }

    // ── Layout ───────────────────────────────────────────────────────────────

    _renderLayout() {
        const confirmLabel = this.params.confirmLabel || 'CONFIRM CAUSAL CHAIN';
        const confirmHint  = this.params.confirmHint  || 'Review all evidence before confirming.';

        const tabButtons = this._tabs.map(t =>
            `<button class="fdp-tab" data-tab="${escapeTitle(t.id)}">${plain(t.label)}</button>`
        ).join('');

        const wrapCls = this.params.confirmRequiresAllTabs ? 'fdp-wrap fdp-require-all' : 'fdp-wrap';
        this.gameContainer.innerHTML = `
<div class="${wrapCls}">
  <div class="fdp-tab-bar" id="fdp-tab-bar">
    ${tabButtons}
  </div>
  <div class="fdp-panel pixel-scroll" id="fdp-panel"></div>
  <div class="fdp-footer">
    <button class="fdp-confirm-btn" id="fdp-confirm-btn" disabled>
      ${plain(confirmLabel)}
    </button>
    <div id="fdp-confirm-hint" class="fdp-confirm-hint">${plain(confirmHint)}</div>
  </div>
</div>`;

        this.gameContainer.querySelectorAll('.fdp-tab').forEach(btn => {
            this.addEventListener(btn, 'click', () => this._onTabClick(btn.dataset.tab));
        });
        this.addEventListener(this.gameContainer.querySelector('#fdp-confirm-btn'), 'click', () => this._onConfirm());
    }

    // ── Tab interaction ───────────────────────────────────────────────────────

    _onTabClick(tabId) {
        this.gameContainer.querySelectorAll('.fdp-tab').forEach(btn => {
            const isActive = btn.dataset.tab === tabId;
            btn.classList.toggle('fdp-tab-active', isActive);
            if (this._tabsSeen.has(btn.dataset.tab) && !isActive) {
                btn.classList.add('fdp-tab-seen');
            }
        });

        this._tabsSeen.add(tabId);
        // tab.onView: a global name (set true) or { key, value }, written when the tab is opened
        const onView = this._tabs.find(t => t.id === tabId)?.onView;
        if (onView) {
            const key = typeof onView === 'string' ? onView : onView.key;
            if (key) writeGlobal(key, typeof onView === 'string' || onView.value === undefined ? true : onView.value);
        }
        const activeBtn = [...this.gameContainer.querySelectorAll('.fdp-tab')].find(b => b.dataset.tab === tabId);
        if (activeBtn) activeBtn.classList.add('fdp-tab-seen');

        this._renderTabContent(tabId);
        this._updateConfirmButton();
    }

    _updateConfirmButton() {
        if (this._confirmed) { this._showConfirmed(); return; }
        const btn  = this.gameContainer.querySelector('#fdp-confirm-btn');
        const hint = this.gameContainer.querySelector('#fdp-confirm-hint');
        if (!btn || !hint) return;

        const confirmHint  = this.params.confirmHint      || 'Review all evidence before confirming.';
        const readyHint    = this.params.confirmReadyHint || 'All critical evidence reviewed. Confirm the causal chain.';

        if (this.params.confirmRequiresAllTabs) {
            const left = this._unseenTabIds().length;
            btn.disabled     = left > 0;
            hint.textContent = displayDashes(left > 0 ? ForensicDataPlatformMinigame.remainingHint(left, this.params) : readyHint);
            return;
        }

        const gateTab    = this.params.confirmGateTab   || this._tabs[this._tabs.length - 1]?.id;
        if (this._tabsSeen.has(gateTab)) {
            btn.disabled     = false;
            hint.textContent = displayDashes(readyHint);
        } else {
            btn.disabled     = true;
            hint.textContent = displayDashes(confirmHint);
        }
    }

    // The confirmed look: on confirming, and again whenever a confirmed screen is reopened
    _showConfirmed() {
        const successText  = this.params.confirmSuccessText || 'Causal chain confirmed and logged.';
        const confirmLabel = this.params.confirmLabel       || 'CONFIRM CAUSAL CHAIN';
        const btn  = this.gameContainer?.querySelector?.('#fdp-confirm-btn');
        const hint = this.gameContainer?.querySelector?.('#fdp-confirm-hint');
        if (btn)  { btn.disabled = true; btn.textContent = displayDashes(`${confirmLabel} — CONFIRMED`); }
        if (hint) { hint.className = 'fdp-confirm-success'; hint.textContent = displayDashes(successText); }
    }

    _onConfirm() {
        if (this._confirmed) return;
        // A stale or scripted click cannot confirm past the all-tabs gate
        if (this.params.confirmRequiresAllTabs && this._unseenTabIds().length > 0) return;
        this._confirmed = true;

        const confirmedVar = this.params.confirmedVar       || 'forensic_chain_verified';
        this._showConfirmed();

        this._setGlobalAndNotify(confirmedVar, true);
        this._executeCompletionActions();
    }

    _executeCompletionActions() {
        const actions = this.params.completionActions;
        if (!Array.isArray(actions)) return;
        for (const action of actions) {
            if (action.type === 'set_global') {
                this._setGlobalAndNotify(action.key, action.value);
            } else if (action.type === 'complete_task') {
                window.objectivesManager?.completeTask(action.taskId);
            }
        }
    }

    // ── Tab content ───────────────────────────────────────────────────────────

    _renderTabContent(tabId) {
        const panel = this.gameContainer.querySelector('#fdp-panel');
        if (!panel) return;
        const tab = this._tabs.find(t => t.id === tabId);
        if (!tab) { panel.innerHTML = ''; return; }
        const globals = window.gameState?.globalVariables || {};
        const heading = tab.heading ? `<h3>${rich(tab.heading)}</h3>` : '';
        panel.innerHTML = heading + _renderBlocks(tab.blocks, globals);
        this._destroyScrollCues();
        this._scrollCues = Array.from(panel.querySelectorAll?.('.fdp-log-scroll') || []).map(el => attachScrollCue(el));
    }

    _destroyScrollCues() {
        (this._scrollCues || []).forEach(c => c.destroy());
        this._scrollCues = [];
    }

    // ── Global state ──────────────────────────────────────────────────────────

    _setGlobalAndNotify(name, value) {
        if (window.npcManager?.setGlobalVariable) {
            window.npcManager.setGlobalVariable(name, value);
            return;
        }
        const oldValue = window.gameState?.globalVariables?.[name];
        if (window.gameState?.globalVariables) {
            window.gameState.globalVariables[name] = value;
        }
        window.npcConversationStateManager?.broadcastGlobalVariableChange(name, value, null);
        window.eventDispatcher?.emit(`global_variable_changed:${name}`, { name, value, oldValue });
    }

    cleanup() {
        this._destroyScrollCues();
        super.cleanup();
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Starter helper
// ─────────────────────────────────────────────────────────────────────────────

export function startForensicDataPlatformMinigame(scenarioData = {}, extraParams = {}) {
    if (!window.MinigameFramework) {
        console.error('[FDP] MinigameFramework not available');
        return;
    }
    window.MinigameFramework.startMinigame('forensic-data-platform', null, {
        ...scenarioData,
        ...extraParams,
        onComplete: (success, result) => {
            console.log('[FDP] Forensic Data Platform closed');
            if (extraParams.onComplete) extraParams.onComplete(success, result);
        }
    });
}
