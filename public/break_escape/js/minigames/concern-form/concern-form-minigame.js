// The concern form overlay (ENG-12): build a short report from fact chips (what, when, where, who)
// and, if you want to, a conclusion chip. The feedback favours facts over a verdict. Reusable: the
// chips, the guidance and the wording all come from the config; nothing here names a product.
//
// Params:
//   config   the form config (see concern-form-model.js: factChips, conclusionChips, guidance,
//            minFacts, strings)
//   episode  alternatively, an object whose `concernForm` is the config (the episode runner)
//   skin     'awareness' picks up the neutral skin's colours (--aw-*)
//
// Steps: Intro, Build (chips by kind, the report so far, Check my report, then the feedback and
// Done), nothing else. Changing a chip after a check clears the feedback, so the feedback always
// describes the report on screen. Close and Esc before Done end the run as { aborted: true } after
// one "keep going?" check when something is picked (one Esc closes one layer).
//
// Result (gameResult at Done): concernRecord(), counts and a tone. Teaching only, never a mark.
//
// Every string the learner reads goes in with textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import {
    KINDS, normaliseConfig, concernText, kindLabel, assessReport, feedbackFor, concernRecord, shownTone,
    applyShowIf, chipNotes, conclusionHold, initialPicks
} from './concern-form-model.js';

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export class ConcernFormMinigame extends SocialOverlayScene {
    // Draws in the shared console window (UI decision X8): title bar and X come from there
    static consoleWindow = true;

    constructor(container, params) {
        super(container, params);
        this.config = null;
        this.picks = new Set();
        this.step = 'intro';
        this.checked = null; // the tone shown, or null when the report has changed since
        this._live = '';
        this._closeAsk = null;
    }

    get text() {
        return (key, tokens) => concernText(key, this.config, tokens);
    }

    // ── lifecycle ────────────────────────────────────────────────────────────

    init() {
        super.init();
        this.container.classList.add('cf-minigame-container');
        const raw = isObj(this.params.config) ? this.params.config : this.params.episode?.concernForm;
        // R3-6.2: chips with a `showIf` that fails are left out, read once as the form opens
        this.config = applyShowIf(normaliseConfig(raw), window.gameState?.globalVariables);
        // Seed the prefilled chips once, here. Not in _showStep('build'), which runs on every toggle:
        // a chip the player removed would come straight back.
        this.picks = new Set(initialPicks(this.config));

        const root = el('div', 'cf-root');
        root.setAttribute('role', 'region');
        root.setAttribute('aria-label', this.text('title'));
        if (this.params.skin === 'awareness') root.classList.add('aw-skin');
        this.root = root;
        this.gameContainer.appendChild(root);

        this._mountSharedClose();

        this.liveEl = el('p', 'cf-live');
        this.liveEl.setAttribute('aria-live', 'polite');
        root.appendChild(this.liveEl);

        this.stageEl = el('div', 'cf-stage');
        root.appendChild(this.stageEl);
        // Footer outside the scroller: the intro's Start sits here, so the copy scrolls above it and
        // Start never covers a line (empty on the other steps, then hidden by CSS)
        this.footEl = el('div', 'cf-foot');
        root.appendChild(this.footEl);
        this._showStep('intro');
    }

    // The overlay turns the framework X off (disableClose); in the shared bar it is the one Close
    // control, so show it and send it through requestClose (the keep-going check, Esc rules)
    _mountSharedClose() {
        const x = this.container.querySelector('#minigame-close');
        if (!x) return;
        x.style.display = '';
        this.addEventListener(x, 'click', (e) => {
            e.preventDefault?.();
            e.stopPropagation?.();
            this.requestClose();
        });
        this.closeButton = x;
    }

    // Called by the base init() before this scene's own init() has read the config
    consoleTitle() {
        if (!this.config) {
            const raw = isObj(this.params.config) ? this.params.config : this.params.episode?.concernForm;
            this.config = normaliseConfig(raw);
        }
        return this.text('title');
    }

    start() {
        super.start();
        this._focusStep();
    }

    _announce(text) {
        this._live = text;
        if (this.liveEl) this.liveEl.textContent = text;
    }

    _showStep(step) {
        this.step = step;
        this.stageEl.textContent = '';
        if (this.footEl) this.footEl.textContent = '';
        if (step === 'intro') this._renderIntro();
        else this._renderBuild();
        this._focusStep();
    }

    _focusStep() {
        const target = this.stageEl?.querySelector?.('[data-autofocus]');
        if (target) { target.tabIndex = target.tabIndex < 0 ? -1 : target.tabIndex; target.focus?.(); }
    }

    // ── 1 Intro ──────────────────────────────────────────────────────────────

    _renderIntro() {
        const p = el('section', 'cf-panel cf-intro');
        // The shared title bar already says the form's name: a heading with the same words is
        // left out (one look per concept), and the intro text takes the first focus instead
        const heading = this.text('heading');
        const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
        const showHeading = !!heading && !same(heading, this.text('title'));
        if (showHeading) {
            const h = el('h3', 'cf-heading', heading);
            h.tabIndex = -1;
            h.dataset.autofocus = '1';
            p.appendChild(h);
        }
        const intro = el('p', 'cf-text', this.text('intro'));
        if (!showHeading) {
            intro.tabIndex = -1;
            intro.dataset.autofocus = '1';
        }
        p.appendChild(intro);
        if (this.config.guidance && this.config.guidanceOnIntro) p.appendChild(el('p', 'cf-guidance', this.config.guidance));
        // The form keeps no state across a close or reload, so a reopen starts the picks again. Say so
        // on the Start card, as the sort drill does (E16 F-E16-8). strings.reloadNote: '' suppresses it.
        const reload = this.config.strings?.reloadNote === '' ? '' : this.text('reloadNote');
        if (reload) p.appendChild(el('p', 'cf-reload-note', reload));
        const start = el('button', 'cf-start cf-button minigame-button', this.text('start'));
        start.type = 'button';
        this.addEventListener(start, 'click', () => this._showStep('build'));
        this.footEl.appendChild(start);
        this.stageEl.appendChild(p);
    }

    // ── 2 Build ──────────────────────────────────────────────────────────────

    _renderBuild() {
        const p = el('section', 'cf-panel cf-build');
        const h = el('h3', 'cf-heading', this.text('factsHeading'));
        h.tabIndex = -1;
        h.dataset.autofocus = '1';
        p.appendChild(h);

        // R3-6.2: with no fact chip on show (every one gated, none found yet) say so, not an empty list
        if (!this.config.factChips.length) {
            const none = el('p', 'cf-facts-none', this.text('factsNone'));
            none.setAttribute('role', 'status');
            p.appendChild(none);
        }

        for (const kind of this.config.kinds.map((k) => k.id)) {
            const chips = this.config.factChips.filter((c) => c.kind === kind);
            if (!chips.length) continue;
            const group = el('div', 'cf-group');
            group.dataset.kind = kind;
            group.setAttribute('role', 'group');
            const label = el('h4', 'cf-kind', kindLabel(kind, this.config));
            label.id = `cf-kind-${kind}`;
            group.setAttribute('aria-labelledby', label.id);
            group.appendChild(label);
            const row = el('div', 'cf-chips');
            for (const c of chips) row.appendChild(this._chip(c, 'fact'));
            group.appendChild(row);
            p.appendChild(group);
        }

        if (this.config.conclusionChips.length) {
            const group = el('div', 'cf-group cf-conclusions');
            group.setAttribute('role', 'group');
            const label = el('h4', 'cf-kind', this.text('conclusionsHeading'));
            label.id = 'cf-kind-conclusion';
            group.setAttribute('aria-labelledby', label.id);
            group.appendChild(label);
            // batch-12 item 4: only one conclusion is kept, and a second pick replaces the first.
            // Say so on screen (it used to swap silently). Shown only when there is more than one to
            // choose between; strings.conclusionsNote: '' suppresses it.
            if (this.config.conclusionChips.length > 1) {
                const note = this.config.strings?.conclusionsNote === '' ? '' : this.text('conclusionsNote');
                if (note) group.appendChild(el('p', 'cf-conclusions-note', note));
            }
            const row = el('div', 'cf-chips');
            for (const c of this.config.conclusionChips) row.appendChild(this._chip(c, 'conclusion'));
            group.appendChild(row);
            p.appendChild(group);
        }

        p.appendChild(this._report());

        const check = el('button', 'cf-check cf-button minigame-button', this.text('check'));
        check.type = 'button';
        this.addEventListener(check, 'click', () => this._check());
        p.appendChild(check);

        if (this.checked) {
            // E16 B1 row 7 (opt-in): when the set requires it, a report that still holds a verdict
            // chip cannot be finished — Done is held back and a line says to remove it first. The
            // feedback above already explains why. Default (requireNoConclusion off): Done appears
            // after any non-empty check, unchanged.
            const assess = assessReport(this.config, [...this.picks]);
            // batch-13 item 1: while a required fact is missing, the praise line ('facts') gives way
            // to a "not finished yet" line, so it never sits above a held-back Done.
            p.appendChild(this._feedback(shownTone(assess), assess));
            const heldByConclusion = this.config.requireNoConclusion && assess.conclusions.length > 0;
            // batch-12 item 15: a report missing a `required` fact cannot be finished either. Opt-in
            // per chip; with none required the list is empty and Done appears as before.
            const missingRequired = Array.isArray(assess.missingRequired) ? assess.missingRequired : [];
            const leftIn = assess.leftIn || [];
            if (this.checked !== 'empty' && !heldByConclusion && !missingRequired.length && !leftIn.length) {
                const done = el('button', 'cf-finish cf-button minigame-button', this.text('done'));
                done.type = 'button';
                this.addEventListener(done, 'click', () => this.finish());
                p.appendChild(done);
            } else {
                if (heldByConclusion) {
                    // R3-6.2: a picked conclusion's own `feedback` stands in for the generic line
                    const note = el('p', 'cf-must-remove', conclusionHold(this.config, assess));
                    note.setAttribute('role', 'status');
                    p.appendChild(note);
                }
                // each distinct reason once: two chips about the same worry may share one line
                for (const text of new Set(leftIn.map((c) => c.feedback).filter(Boolean))) {
                    const note = el('p', 'cf-must-remove', text);
                    note.setAttribute('role', 'status');
                    p.appendChild(note);
                }
                if (this.checked !== 'empty' && missingRequired.length) {
                    const names = missingRequired.map((c) => c.label).join(', ');
                    const note = el('p', 'cf-must-add', this.text('feedbackRequired', { missing: names }));
                    note.setAttribute('role', 'status');
                    p.appendChild(note);
                }
            }
        }
        this.stageEl.appendChild(p);
    }

    _chip(chip, role) {
        const btn = el('button', `cf-chip cf-chip-${role} minigame-button`, chip.label);
        btn.type = 'button';
        btn.dataset.chip = chip.id;
        const on = this.picks.has(chip.id);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) btn.classList.add('cf-on');
        this.addEventListener(btn, 'click', () => this._toggle(chip.id));
        return btn;
    }

    /** The report so far: the picked facts in the config's order, then the conclusion. */
    _report() {
        const a = assessReport(this.config, [...this.picks]);
        const box = el('section', 'cf-report');
        box.setAttribute('aria-label', this.text('reportHeading'));
        box.appendChild(el('h4', 'cf-report-title', this.text('reportHeading')));
        if (!a.facts.length && !a.conclusions.length) {
            box.appendChild(el('p', 'cf-report-empty', this.text('reportEmpty')));
            return box;
        }
        const ul = el('ul', 'cf-report-list');
        for (const c of a.facts) {
            const li = el('li', 'cf-report-fact');
            li.dataset.chip = c.id;
            li.textContent = `${this.text('reportFacts')}, ${kindLabel(c.kind, this.config).toLowerCase()}: ${c.label}`;
            ul.appendChild(li);
        }
        for (const c of a.conclusions) {
            const li = el('li', 'cf-report-conclusion');
            li.dataset.chip = c.id;
            li.textContent = `${this.text('reportConclusion')}: ${c.label}`;
            ul.appendChild(li);
        }
        box.appendChild(ul);
        return box;
    }

    _feedback(tone, assess = null) {
        const fb = el('div', `cf-feedback cf-${tone}`);
        fb.setAttribute('role', 'status');
        fb.dataset.tone = tone;
        fb.appendChild(el('p', 'cf-feedback-line', feedbackFor(this.config, tone, assess)));
        // R3-6.2: a picked fact chip's own reason, as a note; it never holds Done back
        for (const n of chipNotes(assess)) {
            const note = el('p', 'cf-chip-note', n.text);
            note.dataset.chip = n.id;
            fb.appendChild(note);
        }
        // The guidance is on the intro already. Under the feedback it shows once, and only when it is
        // not on screen already, so it does not repeat under every check (E16 MINOR-2).
        if (this.config.guidance && !this._guidanceShown && !this.stageEl?.querySelector?.('.cf-guidance')) {
            fb.appendChild(el('p', 'cf-guidance', this.config.guidance));
            this._guidanceShown = true;
        }
        return fb;
    }

    _toggle(id) {
        if (this.step !== 'build') return;
        const isConclusion = this.config.conclusionChips.some((c) => c.id === id);
        if (!isConclusion && !this.config.factChips.some((c) => c.id === id)) return;
        if (this.picks.has(id)) this.picks.delete(id);
        else {
            // One conclusion at most: picking another swaps it.
            if (isConclusion) for (const c of this.config.conclusionChips) this.picks.delete(c.id);
            this.picks.add(id);
        }
        const hadFeedback = this.checked !== null;
        this.checked = null;
        this._announce(hadFeedback ? this.text('changed') : '');
        this._showStep('build');
        this.stageEl.querySelector(`[data-chip="${id}"].cf-chip`)?.focus?.();
    }

    _check() {
        if (this.step !== 'build') return;
        const assess = assessReport(this.config, [...this.picks]);
        this.checked = assess.tone;
        this._announce(feedbackFor(this.config, shownTone(assess), assess));
        this._showStep('build');
        // Bring the last thing the check drew (Done, a hold note, or the feedback) into view, so Done
        // is never left below the stage's visible edge. Instant, never smooth: no animation at all.
        const drawn = this.stageEl.querySelectorAll('.cf-feedback, .cf-must-remove, .cf-must-add, .cf-finish');
        drawn[drawn.length - 1]?.scrollIntoView?.({ block: 'nearest' });
    }

    // ── exit ─────────────────────────────────────────────────────────────────

    buildResult() {
        return concernRecord(this.config, [...this.picks]);
    }

    finish() {
        if (!this.gameState.isActive || !this.checked || this.checked === 'empty') return;
        // batch-12 item 15 (and E16 B1 row 7): never finish while a required fact is missing or a
        // conclusion must come out, so the gate holds even if Done is reached another way.
        const assess = assessReport(this.config, [...this.picks]);
        if (this.config.requireNoConclusion && assess.conclusions.length > 0) return;
        if (Array.isArray(assess.missingRequired) && assess.missingRequired.length) return;
        if (assess.leftIn?.length) return;
        this.gameResult = this.buildResult();
        this.complete(true);
    }

    /** Before Done, Close and Esc end the run as { aborted: true }: a half-built report is not kept. */
    get closeMode() {
        return 'abort';
    }

    closeResult() {
        return this.buildResult();
    }

    // Dirty means the picks differ from the ones the form opened with (same set), so a form with
    // prefilled chips closed untouched leaves without a prompt.
    _dirty() {
        const start = new Set(initialPicks(this.config));
        return this.picks.size !== start.size || [...this.picks].some((id) => !start.has(id));
    }

    requestClose() {
        if (this._dirty()) {
            if (this._closeAsk) { this._dropCloseAsk(); this.abort(); return; }
            this._askClose();
            return;
        }
        super.requestClose();
    }

    _askClose() {
        const box = el('div', 'cf-close-ask');
        box.setAttribute('role', 'alertdialog');
        // BC3: a checked report with Done on screen is ready but unsent; say so.
        const askKey = this.stageEl && this.stageEl.querySelector('.cf-finish') ? 'closeAskReady' : 'closeAsk';
        box.setAttribute('aria-label', this.text(askKey));
        box.appendChild(el('p', 'cf-close-ask-text', this.text(askKey)));
        const keep = el('button', 'cf-close-keep minigame-button', this.text('keepGoing'));
        keep.type = 'button';
        const leave = el('button', 'cf-close-leave minigame-button', this.text('closeAnyway'));
        leave.type = 'button';
        this.addEventListener(keep, 'click', () => this._dropCloseAsk(true));
        this.addEventListener(leave, 'click', () => { this._dropCloseAsk(); this.abort(); });
        const row = el('div', 'cf-close-ask-actions');
        row.append(keep, leave);
        box.appendChild(row);
        this.root.insertBefore(box, this.liveEl);
        // The keep-going check has two named buttons and no X: the scene X hides while it is open
        if (this.closeButton) this.closeButton.style.visibility = 'hidden';
        this._closeAsk = { box, pop: this.pushLayer(() => this._dropCloseAsk(true), 'close-ask') };
        keep.focus?.();
    }

    _dropCloseAsk(restoreFocus = false) {
        const ask = this._closeAsk;
        if (!ask) return;
        this._closeAsk = null;
        ask.pop?.();
        ask.box.remove();
        if (this.closeButton) this.closeButton.style.visibility = '';
        if (restoreFocus) this.closeButton?.focus?.();
    }

    // ── test bridge ──────────────────────────────────────────────────────────

    getTestState() {
        const a = assessReport(this.config || normaliseConfig(null), [...this.picks]);
        return {
            ...super.getTestState(),
            concernForm: {
                step: this.step,
                factChips: (this.config?.factChips || []).map((c) => ({ id: c.id, kind: c.kind })),
                conclusionChips: (this.config?.conclusionChips || []).map((c) => c.id),
                picks: [...this.picks],
                prefilled: [...(this.config?.factChips || []), ...(this.config?.conclusionChips || [])].filter((c) => c.prefilled === true).map((c) => c.id),
                tone: a.tone,
                checked: this.checked,
                minFacts: this.config?.minFacts ?? null,
                missingRequired: Array.isArray(a.missingRequired) ? a.missingRequired.map((c) => c.id) : [],
                live: this._live,
                factsNone: !(this.config?.factChips || []).length
            }
        };
    }
}

export default ConcernFormMinigame;
