import { MinigameScene } from '../framework/base-minigame.js';
import { escapeHtml } from '../../utils/escape-html.js';
// Author text keeps entities and bare <strong> <em> <b> <i> <br> (see utils/author-html.js).
import { authorHtml } from '../../utils/author-html.js';

/**
 * Coverage Decision Form Minigame
 *
 * Fully scenario-driven. All content comes from scenarioData via params.lockable.
 *
 * Required scenarioData fields:
 *   headerRef          — policy reference shown in header and submitted badge
 *   claimsManager      — name shown in header sub-line
 *   openVar            — global var set to true when the form is first opened
 *   sections[]         — form section definitions (see below)
 *   completionActions[]— global var writes executed on submit (see below)
 *
 * Optional scenarioData fields:
 *   formTitle          — text in the cdf-header-title span
 *   outcomeSpeaker     — label above the post-submit NPC quote
 *   outcomeQuoteSection— section id whose selected value keys outcomeQuotes lookup
 *   outcomeQuotes{}    — NPC response quotes keyed by option value
 *   submittedVar       — global var written on submit with the answers ({ sectionId: value });
 *                        when set, a reopen shows the form read-only with those answers and
 *                        runs no completion action again
 *   headerOrg          — organisation named in the window subtitle (default: Meridian Cyber Insurance)
 *   refLabel           — the subtitle's prefix for headerRef (default: "Policy Ref")
 *   managerLabel       — the subtitle's prefix for claimsManager (default: "Claims Manager")
 *   submitLabel        — the submit button's text (default: "[SUBMIT RECOMMENDATION ▶]")
 *   submittedLabel     — the text on the button and in the badge after submit (default:
 *                        "RECOMMENDATION SUBMITTED" and "RECOMMENDATION LOGGED")
 *   sectionDefaults{}  — { "<section id>": { fromGlobal, value } }: when that global is truthy as the
 *                        form opens, the option with that value is pre-selected (a saved submission wins)
 *
 * Section schema:
 *   { id, title, description, options: [{ value, label, sublabel }] }
 *
 * Completion action schema:
 *   { setVariable, value }                        — write a fixed value
 *   { setVariable, fromSection }                  — write the selected option value
 *   { setVariable, fromSection, equalsValue }     — write boolean (selected === equalsValue)
 */

// Plain text of an author string: entities decoded, bare tags dropped, anything else shown as typed
function plainText(value) {
    const probe = document.createElement('div');
    probe.innerHTML = authorHtml(value);
    return probe.textContent;
}

export class CoverageDecisionFormMinigame extends MinigameScene {
    // Draws in the shared console window (UI decision X8): title bar and X come from there
    static consoleWindow = true;

    constructor(container, params = {}) {
        const sd = params.lockable?.scenarioData?.minigameData || {};
        super(container, {
            ...params,
            title:      sd.formTitle ? plainText(sd.formTitle) : 'Coverage Recommendation Form',
        });
        this._headerRef          = sd.headerRef          || '';
        this._claimsManager      = sd.claimsManager      || '';
        this._openVar            = sd.openVar            || '';
        this._formTitle          = sd.formTitle          || 'Coverage Recommendation Form';
        this._outcomeSpeaker     = sd.outcomeSpeaker     || '';
        this._outcomeQuoteSection= sd.outcomeQuoteSection|| '';
        this._outcomeQuotes      = sd.outcomeQuotes      || {};
        this._sections           = sd.sections           || [];
        this._completionActions  = sd.completionActions  || [];
        this._submittedVar       = sd.submittedVar       || '';
        this._headerOrg          = sd.headerOrg !== undefined ? sd.headerOrg : 'Meridian Cyber Insurance';
        this._refLabel           = sd.refLabel           || 'Policy Ref';
        this._managerLabel       = sd.managerLabel       || 'Claims Manager';
        this._submitLabel        = sd.submitLabel        || '';
        this._submittedLabel     = sd.submittedLabel     || '';
        this._sectionDefaults    = (sd.sectionDefaults && typeof sd.sectionDefaults === 'object' && !Array.isArray(sd.sectionDefaults)) ? sd.sectionDefaults : {};
        this._submitted          = false;
    }

    // ── Lifecycle ────────────────────────────────────────────────────────────

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        this.container.classList.add('cdf-minigame-container');
        this.gameContainer.classList.add('cdf-game-container');
        this._renderLayout();
        this._applySectionDefaults();
        this._restoreSubmitted();
    }

    // Opt-in pre-selection: a section whose default names a global that is truthy now starts on that
    // option. Nothing already picked is replaced, and a saved submission (next) still wins.
    _applySectionDefaults() {
        const globals = window.gameState?.globalVariables || {};
        for (const section of this._sections) {
            const d = this._sectionDefaults[section.id];
            if (!d || typeof d !== 'object' || typeof d.fromGlobal !== 'string' || !globals[d.fromGlobal]) continue;
            if (this._checked(section.id)) continue;
            const radio = this._radios(section.id).find(r => r.value === String(d.value));
            if (!radio) continue;
            radio.checked = true;
            this._onRadioChange(radio);
        }
    }

    // A reopen after submit: the saved answers back in the radios, the form read-only,
    // and no completion action run a second time
    _restoreSubmitted() {
        if (!this._submittedVar) return;
        const saved = window.gameState?.globalVariables?.[this._submittedVar];
        // A `{}` default is not a submission: only `true` or an object with an answer counts
        const isObj = typeof saved === 'object' && saved !== null;
        if (!(saved === true || (isObj && Object.keys(saved).length > 0))) return;
        const answers = isObj ? saved : {};
        this._sections.forEach(section => {
            const radio = this._radios(section.id).find(r => r.value === String(answers[section.id]));
            if (radio) {
                radio.checked = true;
                this._onRadioChange(radio);
            }
        });
        this._showSubmitted();
        // m2: a reopened, already-submitted form also ends when the case closes
        this._watchCaseClose();
    }

    // The form's name and its policy line are the window's title and subtitle
    consoleTitle() {
        return plainText(this._formTitle);
    }

    consoleSubtitle() {
        return [
            this._headerOrg ? plainText(this._headerOrg) : null,
            this._headerRef     ? `${plainText(this._refLabel)}: ${plainText(this._headerRef)}`          : null,
            this._claimsManager ? `${plainText(this._managerLabel)}: ${plainText(this._claimsManager)}` : null,
        ].filter(Boolean).join(' \u2014 ');
    }

    start() {
        super.start();
        if (this._openVar) {
            const globals = window.gameState?.globalVariables || {};
            if (!globals[this._openVar]) this._setGlobalAndNotify(this._openVar, true);
        }
    }

    cleanup() {
        this._unwatchCaseClose();
        super.cleanup();
    }

    // R3-6.3: in a scenario with a deduction case, the case's debrief waits for a free screen
    // (deduction-runtime.js openDebrief, idleWait: any open minigame is busy). A submitted form stays
    // open until the player closes it, so "Send it" would show nothing until then. Once submitted,
    // the form closes itself when the server marks the case closed. A scenario without social.deduction
    // never listens, so every other form is unchanged.
    _watchCaseClose() {
        if (this._caseCloseWatch || !window.gameScenario?.social?.deduction) return;
        const dispatcher = window.eventDispatcher;
        if (!dispatcher || typeof dispatcher.on !== 'function') return;
        const event = 'global_variable_changed:deduction_closed';
        const onClosed = (data) => {
            if (data && data.value !== true) return;
            this._unwatchCaseClose();
            if (window.MinigameFramework?.currentMinigame === this) this.complete(false);
        };
        dispatcher.on(event, onClosed);
        this._caseCloseWatch = { dispatcher, event, onClosed };
    }

    _unwatchCaseClose() {
        const w = this._caseCloseWatch;
        if (!w) return;
        this._caseCloseWatch = null;
        if (typeof w.dispatcher.off === 'function') w.dispatcher.off(w.event, w.onClosed);
    }

    // ── Layout ───────────────────────────────────────────────────────────────

    _renderLayout() {
        // HTML: each scenario part goes through authorHtml once. badge is finished HTML
        // (escaped parts joined by literal &mdash; and &#10003;): insert it as it is, never
        // through authorHtml or escapeHtml again.
        const badgeText = this._submittedLabel ? escapeHtml(this._submittedLabel) : 'RECOMMENDATION LOGGED';
        const badge = this._headerRef
            ? `&#10003; ${badgeText} &mdash; ${authorHtml(this._headerRef)}`
            : `&#10003; ${badgeText}`;

        const sectionsHtml = this._sections.map(s => this._renderSection(s)).join('\n');

        this.gameContainer.innerHTML = `
<div class="cdf-wrap">
  <div class="cdf-body pixel-scroll">
    ${sectionsHtml}
  </div>

  <div class="cdf-footer">
    <div class="cdf-outcome-note" id="cdf-outcome-note">
      <div class="cdf-outcome-speaker">${authorHtml(this._outcomeSpeaker)}</div>
      <div id="cdf-outcome-text"></div>
    </div>
    <div class="cdf-submitted-badge" id="cdf-submitted-badge">${badge}</div>
    <button class="cdf-submit-btn" id="cdf-submit-btn" disabled>${this._submitLabel ? escapeHtml(this._submitLabel) : '[SUBMIT RECOMMENDATION &#9654;]'}</button>
    <div class="cdf-hint" id="cdf-hint">Complete all ${this._sections.length} sections to submit your recommendation.</div>
  </div>
</div>`;

        this.gameContainer.querySelectorAll('input[type="radio"]').forEach(radio => {
            this.addEventListener(radio, 'change', () => this._onRadioChange(radio));
        });

        const submitBtn = this.gameContainer.querySelector('#cdf-submit-btn');
        this.addEventListener(submitBtn, 'click', () => this._onSubmit());
    }

    _renderSection(section) {
        const options = section.options.map(opt => `
      <label class="cdf-radio-row" id="${escapeHtml(`${section.id}-${opt.value}`)}">
        <input type="radio" name="${escapeHtml(section.id)}" value="${escapeHtml(opt.value)}">
        <span>
          <span>${authorHtml(opt.label)}</span>
          <span class="cdf-radio-sublabel">${authorHtml(opt.sublabel)}</span>
        </span>
      </label>`).join('');

        return `
    <div class="cdf-section">
      <div class="cdf-section-title">${authorHtml(section.title)}</div>
      <div class="cdf-section-desc">${authorHtml(section.description)}</div>
      ${options}
    </div>`;
    }

    // ── Radio interaction ─────────────────────────────────────────────────────

    // Section ids come from the scenario, so they are matched by property, never
    // spliced into a selector
    _radios(name) {
        return [...this.gameContainer.querySelectorAll('input[type="radio"]')].filter(r => r.name === String(name));
    }

    _checked(name) {
        return this._radios(name).find(r => r.checked) || null;
    }

    _onRadioChange(radio) {
        const name = radio.name;
        this._radios(name).forEach(r => {
            r.closest('.cdf-radio-row').classList.toggle('cdf-selected', r.checked);
        });
        this._updateSubmitButton();
    }

    _updateSubmitButton() {
        if (this._submitted) return;
        const allSelected = this._sections.every(section =>
            !!this._checked(section.id)
        );
        const btn  = this.gameContainer.querySelector('#cdf-submit-btn');
        const hint = this.gameContainer.querySelector('#cdf-hint');
        if (!btn) return;
        btn.disabled = !allSelected;
        btn.classList.toggle('cdf-ready', allSelected);
        if (hint) hint.classList.toggle('hidden', allSelected);
    }

    // ── Submit ────────────────────────────────────────────────────────────────

    _onSubmit() {
        if (this._submitted) return;
        this._showSubmitted();
        if (this._submittedVar) {
            const answers = {};
            this._sections.forEach(section => { answers[section.id] = this._checked(section.id)?.value; });
            this._setGlobalAndNotify(this._submittedVar, answers);
        }

        this._completionActions.forEach(action => {
            if (action.value !== undefined) {
                this._setGlobalAndNotify(action.setVariable, action.value);
            } else if (action.fromSection) {
                const selected = this._checked(action.fromSection)?.value;
                const val = action.equalsValue !== undefined ? selected === action.equalsValue : selected;
                this._setGlobalAndNotify(action.setVariable, val);
            }
        });
        this._watchCaseClose();
    }

    // The submitted look: radios locked, badge and outcome quote shown
    _showSubmitted() {
        this._submitted = true;

        this.gameContainer.querySelectorAll('input[type="radio"]').forEach(r => { r.disabled = true; });
        this.gameContainer.querySelectorAll('.cdf-radio-row').forEach(row => {
            row.style.cursor = 'default';
        });

        const btn = this.gameContainer.querySelector('#cdf-submit-btn');
        if (btn) {
            btn.disabled = true;
            btn.classList.remove('cdf-ready');
            btn.classList.add('cdf-done');
            btn.textContent = this._submittedLabel || 'RECOMMENDATION SUBMITTED';
        }

        const outcomeNote = this.gameContainer.querySelector('#cdf-outcome-note');
        const outcomeText = this.gameContainer.querySelector('#cdf-outcome-text');
        const badge       = this.gameContainer.querySelector('#cdf-submitted-badge');
        const hint        = this.gameContainer.querySelector('#cdf-hint');
        if (hint)  hint.classList.add('hidden');
        if (badge) badge.classList.add('visible');

        if (outcomeNote && outcomeText) {
            const quoteSection = this._outcomeQuoteSection || this._sections[0]?.id;
            const quoteKey     = this._checked(quoteSection)?.value;
            const quote        = this._outcomeQuotes[quoteKey] || '';
            if (quote) {
                // The same author formatting as the rest of the form (entities, bare tags)
                outcomeText.innerHTML = authorHtml(quote);
                outcomeNote.classList.add('visible');
            }
        }
    }

    // ── Global state ──────────────────────────────────────────────────────────

    _setGlobalAndNotify(name, value) {
        if (window.npcManager?.setGlobalVariable) {
            window.npcManager.setGlobalVariable(name, value);
            return;
        }
        const oldValue = window.gameState?.globalVariables?.[name];
        if (window.gameState?.globalVariables) window.gameState.globalVariables[name] = value;
        window.npcConversationStateManager?.broadcastGlobalVariableChange(name, value, null);
        window.eventDispatcher?.emit(`global_variable_changed:${name}`, { name, value, oldValue });
    }
}
