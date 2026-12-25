// Consequence sandbox (awareness product, ENG-04): the `mistake` stage of a consequence-flip
// episode. In place of an attack half the learner makes a few ordinary choices in a safe
// sandbox, one beat at a time; the flip then runs as a montage of where each choice led.
//
// The scene 'consequence-sandbox', launched by the episode runner through launchChild.
//
// Params: { config: { beats: [{ id, situation, options: [{ id, label, safe, approvedRoute? }] }],
//                     flipBeat, scored: false },
//           strings?: { intro, progress, legend, empty, next, finish } }
//   strings over the defaults below; `progress` may hold {n} and {total}.
// Result: { mistakeChoices: { <beatId>: <optionId> }, finished: boolean }
//   finished is true only once every beat has an answer; the runner advances on that alone, so
//   closing part-way leaves the stage where it was.
//
// Nothing is scored and nothing says which option is the safe one: the sandbox never marks a
// choice right or wrong. The montage shows what each led to. One opt-in exception: with
// `mistake.reveal: "perBeat"` (ca19) each beat is checked on its own and shows a mark, a reason and,
// after a mistake, the better option, then a count after the last beat. The count is never scored. Learner strings go in with
// textContent. Overlay rules (00 §6): requiresKeyboardInput, its own Close, Esc through
// SocialOverlayScene (a normal exit).

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';
import { mistakeBeats, revealOn } from './episode-model.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

const COPY = Object.freeze({
    intro: 'A few ordinary choices from an ordinary day. They are not scored, but the debrief comes back to any worth a second look, so choose what you would really do.',
    progress: 'Choice {n} of {total}',
    legend: 'What do you do?',
    empty: 'There is nothing to choose here.',
    next: 'Next choice',
    finish: 'See where they led',
    // E15 B1 finding: the next/finish button is disabled until a choice is picked; this one-line
    // prompt says so, so pressing it with nothing selected is never silent. Hidden once a choice is made.
    pickPrompt: 'Choose an option to continue.',
    // per-beat reveal (mistake.reveal "perBeat"); `better` takes a {label} token
    check: 'Check',
    better: 'Better: {label}',
    markShut: 'Door shut',
    markPartly: 'Half shut',
    markOpen: 'Left open',
    tally: 'Your afternoon: {shut} shut, {partly} half shut, {open} left open.'
});

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export class ConsequenceSandboxMinigame extends SocialOverlayScene {
    // C-X2: take the shared SE window frame
    static framed = true;

    constructor(container, params) {
        super(container, { title: 'Choices', ...(params || {}) });
        // ca20 E3: a beat played in the world (optionGlobal) is left out of the card sandbox
        this.beats = mistakeBeats({ mistake: isObj(this.params.config) ? this.params.config : {} }).filter((b) => !b.optionGlobal);
        this.copy = isObj(this.params.strings) ? this.params.strings : {};
        this.index = 0;          // the beat on screen
        this.choices = {};       // { beatId: optionId }
        this.pending = null;     // the option picked on this beat, not yet confirmed
        this.finished = false;
        this.reveal = revealOn({ mistake: isObj(this.params.config) ? this.params.config : {} });
        this.phase = 'pick';     // 'pick' | 'reveal' (reveal mode only)
        this.shown = null;       // { mark, better } for the feedback on screen
    }

    _str(key) {
        return isStr(this.copy[key]) ? this.copy[key] : COPY[key];
    }

    // ── lifecycle ──────────────────────────────────────────────────────────────

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const root = el('div', 'epr-sbx-root');
        root.setAttribute('role', 'region');
        root.setAttribute('aria-label', 'Everyday choices');
        this.root = root;

        const bar = el('div', 'epr-sbx-bar');
        bar.appendChild(el('span', 'epr-sbx-title', this.params.title || 'Choices'));
        this.mountCloseControl(bar, 'Close');
        root.appendChild(bar);

        this.card = el('section', 'epr-sbx-card');
        root.appendChild(this.card);
        this.gameContainer.appendChild(root);
        this._draw();
        // Short landscape: the frame scrolls and Next is not pinned, so say there is more below.
        this._moreBelow = attachMoreBelowCue(this.gameContainer);
    }

    cleanup() {
        this._moreBelow?.destroy();
        this._moreBelow = null;
        super.cleanup();
    }

    start() {
        super.start();
        this._focus();
    }

    _focus() {
        try {
            const first = this.card?.querySelector?.('.epr-sbx-radio, .epr-sbx-heading');
            first?.focus?.();
        } catch (e) { /* focus is a nicety */ }
    }

    // ── drawing ────────────────────────────────────────────────────────────────

    _draw() {
        const card = this.card;
        card.textContent = '';
        this.pending = null;
        this.phase = 'pick';
        this.shown = null;
        const beat = this.beats[this.index];
        if (!beat) {
            card.appendChild(el('p', 'epr-sbx-situation', this._str('empty')));
            return;
        }
        const last = this.index === this.beats.length - 1;
        if (this.index === 0) card.appendChild(el('p', 'epr-sbx-intro', this._str('intro')));
        const heading = el('h2', 'epr-sbx-heading',
            this._str('progress').replace('{n}', String(this.index + 1)).replace('{total}', String(this.beats.length)));
        heading.tabIndex = -1;
        card.appendChild(heading);
        if (beat.situation) card.appendChild(el('p', 'epr-sbx-situation', beat.situation));

        const group = el('fieldset', 'epr-sbx-options');
        const legend = el('legend', 'epr-sbx-legend', this._str('legend'));
        group.appendChild(legend);
        const name = `epr_sbx_${beat.id}`;
        for (const opt of beat.options) {
            const label = el('label', 'epr-sbx-option');
            const radio = el('input', 'epr-sbx-radio');
            radio.type = 'radio';
            radio.name = name;
            radio.value = opt.id;
            this.addEventListener(radio, 'change', () => {
                this.pending = opt.id;
                this.confirmButton.disabled = false;
                if (this.pickHint) this.pickHint.hidden = true;
                for (const l of group.querySelectorAll('.epr-sbx-option')) l.classList.remove('epr-sbx-picked');
                label.classList.add('epr-sbx-picked');
                this._moreBelow?.update(); // the hint has gone: the content is shorter
            });
            label.append(radio, el('span', 'epr-sbx-option-label', opt.label));
            group.appendChild(label);
        }
        card.appendChild(group);

        this.confirmButton = el('button', `epr-sbx-confirm${this.reveal ? ' epr-sbx-check' : ''} epr-button aw-button`,
            this.reveal ? this._str('check') : (last ? this._str('finish') : this._str('next')));
        this.confirmButton.type = 'button';
        this.confirmButton.disabled = true;
        this.addEventListener(this.confirmButton, 'click', (e) => {
            e.preventDefault?.();
            this._confirm();
        });
        card.appendChild(this.confirmButton);
        // Shown while the button is disabled, so pressing it with nothing picked is never silent.
        this.pickHint = el('p', 'epr-sbx-hint', this._str('pickPrompt'));
        this.pickHint.setAttribute('role', 'note');
        card.appendChild(this.pickHint);
        this._focus();
        // A new beat starts at its top, not where the last one was left.
        if (this.gameContainer) this.gameContainer.scrollTop = 0;
    }

    /** Reveal mode: lock the beat and show the mark, the reason, and the better option after a mistake. */
    _check(beat) {
        const own = beat.options.find((o) => o.id === this.pending);
        const approved = beat.options.find((o) => o.approvedRoute && o.safe) || beat.options.find((o) => o.safe) || null;
        const last = this.index === this.beats.length - 1;
        this.choices[beat.id] = own.id;
        const card = this.card;
        card.textContent = '';
        this.phase = 'reveal';
        const better = own.mark !== 'shut' && approved ? approved.label : null;
        this.shown = { mark: own.mark, better };
        const heading = el('h2', 'epr-sbx-heading',
            this._str('progress').replace('{n}', String(this.index + 1)).replace('{total}', String(this.beats.length)));
        heading.tabIndex = -1;
        card.appendChild(heading);
        const panel = el('div', 'epr-sbx-feedback');
        panel.setAttribute('role', 'status');
        panel.appendChild(el('p', 'epr-sbx-picked-label', own.label));
        const chipKey = own.mark === 'shut' ? 'markShut' : own.mark === 'partly' ? 'markPartly' : 'markOpen';
        panel.appendChild(el('span', `epr-sbx-chip epr-sbx-chip-${own.mark}`, this._str(chipKey)));
        if (own.why) panel.appendChild(el('p', 'epr-sbx-why', own.why));
        if (better) panel.appendChild(el('p', 'epr-sbx-better', this._str('better').split('{label}').join(better)));
        card.appendChild(panel);
        if (last) {
            // The last check completes the stage at once, so a close now keeps the five answers.
            this.finished = true;
            card.appendChild(el('p', 'epr-sbx-tally', this._tallyText()));
        }
        this.confirmButton = el('button', `epr-sbx-confirm epr-sbx-next epr-button aw-button`,
            last ? this._str('finish') : this._str('next'));
        this.confirmButton.type = 'button';
        this.addEventListener(this.confirmButton, 'click', (e) => {
            e.preventDefault?.();
            if (last) { this.close(); return; }
            this.index++;
            this._draw();
        });
        card.appendChild(this.confirmButton);
        try { heading.focus(); } catch (e) { /* focus is a nicety */ }
        // E2c: the result heading is scrolled to the top of the view, so the mark and reason are never below the fold.
        try { heading.scrollIntoView?.({ block: 'start' }); } catch (e) { /* scrolling is a nicety */ }
    }

    _tallyText() {
        const t = { shut: 0, partly: 0, open: 0 };
        for (const b of this.beats) {
            const o = b.options.find((x) => x.id === this.choices[b.id]);
            if (o) t[o.mark]++;
        }
        return this._str('tally').split('{shut}').join(String(t.shut)).split('{partly}').join(String(t.partly))
            .split('{open}').join(String(t.open));
    }

    /** Store the picked option for this beat and move on; the last beat finishes the scene. */
    _confirm() {
        const beat = this.beats[this.index];
        if (!beat || !this.pending || !beat.options.some((o) => o.id === this.pending)) return;
        if (this.reveal) { this._check(beat); return; }
        this.choices[beat.id] = this.pending;
        if (this.index < this.beats.length - 1) {
            this.index++;
            this._draw();
            return;
        }
        this.finished = true;
        this.close();
    }

    // ── exit and test bridge ───────────────────────────────────────────────────

    closeResult() {
        return { mistakeChoices: { ...this.choices }, finished: this.finished };
    }

    getTestState() {
        return {
            ...super.getTestState(),
            sandbox: {
                beat: this.beats[this.index]?.id ?? null,
                index: this.index,
                total: this.beats.length,
                choices: { ...this.choices },
                pending: this.pending,
                phase: this.phase,
                mark: this.shown ? this.shown.mark : null,
                better: this.shown ? this.shown.better : null,
                finished: this.finished
            }
        };
    }
}

export default ConsequenceSandboxMinigame;
