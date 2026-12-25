// Reply board (caepfix, ca16 "Their seat"): the attacker scene for the shared `play` stage.
//
// Scene 'reply-board', launched by the episode runner's play stage through launchChild. The player
// sits behind an outside offer, sends it to eight unnamed staff, reads who answers and spends a few
// follow-up messages. Any reply is a foothold ("On your list: n of 8"). The model is
// reply-board-model.js (no DOM); this file is the view.
//
// Params: { landedGlobal?: string          the block's play.landedGlobal (ca16 gives none),
//           unsafeBeats: string[] | null   the sandbox beats chosen unsafely (picks the last card's ending),
//           board: { ...model config }     offer, rows, asks, messages, outcomes, quiet, report, last,
//                                          youWere, asksHeading (see reply-board-model.js),
//           strings?: { ...chrome }        every label below, each with a default,
//           write?: (name, value) => void  the global writer (default writeGlobal) }
// Strings: title, sendHeading, sendButton, boardHeading, rowsLegend, asksLegend, numberLabel ({n}),
//   nothing, onList ({n} {total}), pips ({n} left), submit ({i} {n}), pickHint, quietHeading,
//   seeButton, revealHeading, revealNote, continueButton, lastHeading, finishButton, close.
// Result: { finished: boolean }. Finish is finished:true (writes landedGlobal true when authored);
// the X and Esc are finished:false and write nothing. Every string goes in with textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';
import { ReplyBoard, normaliseConfig } from './reply-board-model.js';

const DEFAULTS = Object.freeze({
    title: 'Their seat',
    sendHeading: 'Your offer',
    sendButton: 'Send to all eight',
    boardHeading: 'The replies',
    rowsLegend: 'Who do you write to next?',
    asksLegend: 'What do you ask?',
    numberLabel: 'Number {n}',
    nothing: 'Nothing yet',
    onList: 'On your list: {n} of {total}',
    pips: 'Messages left: {n}',
    submit: 'Send message {i} of {n}',
    pickHint: 'Pick a number and a question.',
    quietHeading: 'The board goes quiet',
    seeButton: 'See what happened',
    revealHeading: 'The firm\'s side',
    revealNote: '',
    continueButton: 'Next',
    lastHeading: 'What you got',
    finishButton: 'Finish',
    close: 'Close'
});

const isStr = (v) => typeof v === 'string' && v.length > 0;
const fill = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export class ReplyBoardMinigame extends SocialOverlayScene {
    static framed = true;

    constructor(container, params) {
        super(container, { title: 'Reply board', ...(params || {}) });
        this.finished = false;
        this.strings = { ...DEFAULTS };
        for (const [k, v] of Object.entries(isStrObj(this.params.strings) ? this.params.strings : {})) if (isStr(v) && k in DEFAULTS) this.strings[k] = v;
        const { config, problems } = normaliseConfig(this.params.board);
        this.config = config;
        this.problems = problems;
        this.model = config ? new ReplyBoard(config, { unsafeBeats: Array.isArray(this.params.unsafeBeats) ? this.params.unsafeBeats : null }) : null;
        this.lastEntry = null;
        this._moreBelow = null;
        this._shownStage = null;
    }

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const root = el('div', 'rb-root');
        const bar = el('div', 'rb-bar');
        bar.appendChild(el('span', 'rb-title', this.strings.title));
        this.mountCloseControl(bar, this.strings.close);
        root.appendChild(bar);
        this.body = el('div', 'rb-body');
        root.appendChild(this.body);
        this.root = root;
        this.gameContainer.appendChild(root);
        this.render();
    }

    render() {
        const body = this.body;
        this._dropCue();
        body.textContent = '';
        if (!this.model) {
            body.appendChild(el('p', 'rb-text', 'This scene has no usable board.'));
            return;
        }
        const stage = this.model.stage;
        body.dataset.stage = stage;
        // a new screen is read from its top, not from where the last one was left
        if (this._shownStage !== stage && this.root) this.root.scrollTop = 0;
        this._shownStage = stage;
        const heading = el('h2', 'rb-heading', this._headingFor(stage));
        heading.tabIndex = -1;
        body.appendChild(heading);
        if (stage === 'send') this._renderSend(body);
        else if (stage === 'board') this._renderBoard(body);
        else if (stage === 'quiet') this._renderQuiet(body);
        else if (stage === 'reveal') this._renderReveal(body);
        else this._renderLast(body);
        heading.focus?.({ preventScroll: true });
        // "More below" sits on the pinned bar's top edge while the screen has content out of view
        const footer = body.querySelector('.rb-actions');
        this._moreBelow = attachMoreBelowCue(this.root, { anySize: true, footer, footerInset: '12px' });
        // first in the bar: it is placed absolutely, and the button stays the bar's last child
        if (footer && this._moreBelow.cue) footer.insertBefore(this._moreBelow.cue, footer.firstChild);
    }

    _dropCue() {
        this._moreBelow?.destroy();
        this._moreBelow = null;
    }

    cleanup() {
        this._dropCue();
        super.cleanup();
    }

    _headingFor(stage) {
        const s = this.strings;
        if (stage === 'send') return s.sendHeading;
        if (stage === 'board') return s.boardHeading;
        if (stage === 'quiet') return s.quietHeading;
        if (stage === 'reveal') return this.config.report.heading || s.revealHeading;
        return s.lastHeading;
    }

    _button(label, cls, onClick) {
        const b = el('button', `aw-button rb-button ${cls}`, label);
        b.type = 'button';
        this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); onClick(); });
        return b;
    }

    /** The pinned action bar: a full-width strip (CSS sticky) holding the optional hint above its button. */
    _actions(body, button, hint = null) {
        const bar = el('div', 'rb-actions');
        if (hint) bar.appendChild(hint);
        bar.appendChild(button);
        body.appendChild(bar);
        return bar;
    }

    _chips(parent, views) {
        const list = el('ul', 'rb-chips');
        for (const v of views) {
            const li = el('li', `rb-chip rb-tone-${v.tone}`);
            li.dataset.slot = String(v.slot);
            li.appendChild(el('span', 'rb-chip-num', fill(this.strings.numberLabel, { n: v.slot })));
            if (v.label) li.appendChild(el('span', 'rb-chip-label', v.label));
            list.appendChild(li);
        }
        parent.appendChild(list);
    }

    _counter(parent) {
        const m = this.model;
        const line = el('p', 'rb-counter', fill(this.strings.onList, { n: m.onList.length, total: m.rows.length }));
        line.dataset.count = String(m.onList.length);
        parent.appendChild(line);
    }

    _renderSend(body) {
        body.appendChild(el('p', 'rb-offer', this.config.offer));
        this._chips(body, this.model.rowViews());
        this._actions(body, this._button(this.strings.sendButton, 'rb-send', () => { this.model.send(); this.render(); }));
    }

    _renderBoard(body) {
        const m = this.model;
        this._counter(body);
        // The target's last reply sits at the top, where it is read first, not after the pinned bar.
        if (this.lastEntry) {
            const card = this._logCard(this.lastEntry);
            body.appendChild(card);
            // a re-render keeps the scroll offset: return to the top so the fresh reply is in view above the pinned bar
            if (this.root) this.root.scrollTop = 0;
        }
        const pips = el('p', 'rb-pips');
        const used = m.config.messages - m.left;
        for (let i = 0; i < m.config.messages; i++) pips.appendChild(el('span', i < used ? 'rb-pip rb-pip-used' : 'rb-pip', ''));
        pips.appendChild(el('span', 'rb-pips-text', fill(this.strings.pips, { n: m.left })));
        body.appendChild(pips);

        const rowsSet = el('fieldset', 'rb-set');
        rowsSet.appendChild(el('legend', 'rb-legend', this.strings.rowsLegend));
        const views = m.rowViews();
        for (const v of views) {
            const label = el('label', `rb-option rb-tone-${v.tone}`);
            const input = el('input', 'rb-radio');
            input.type = 'radio';
            input.name = 'rb-row';
            input.value = String(v.slot);
            input.checked = m.pickedRow === v.slot;
            label.dataset.slot = String(v.slot);
            label.appendChild(input);
            label.appendChild(el('span', 'rb-chip-num', fill(this.strings.numberLabel, { n: v.slot })));
            label.appendChild(el('span', 'rb-chip-label', v.label || this.strings.nothing));
            this.addEventListener(input, 'change', () => { m.pickRow(v.slot); this._sync(); });
            rowsSet.appendChild(label);
        }
        body.appendChild(rowsSet);

        const asksSet = el('fieldset', 'rb-set');
        asksSet.appendChild(el('legend', 'rb-legend', this.strings.asksLegend));
        for (const a of m.asks) {
            const label = el('label', 'rb-option rb-ask');
            const input = el('input', 'rb-radio');
            input.type = 'radio';
            input.name = 'rb-ask';
            input.value = a.id;
            input.checked = m.pickedAsk === a.id;
            label.dataset.ask = a.id;
            label.appendChild(input);
            label.appendChild(el('span', 'rb-chip-label', a.label));
            this.addEventListener(input, 'change', () => { m.pickAsk(a.id); this._sync(); });
            asksSet.appendChild(label);
        }
        body.appendChild(asksSet);

        this.submitButton = this._button('', 'rb-submit', () => this._submit());
        this.hint = el('p', 'rb-hint', this.strings.pickHint);
        this.hint.id = 'rb-hint';
        this.submitButton.setAttribute('aria-describedby', 'rb-hint');
        this._actions(body, this.submitButton, this.hint);
        this._sync();
    }

    /** Refresh the picked highlight and the send button after a radio change. */
    _sync() {
        const m = this.model;
        if (!this.submitButton) return;
        const i = m.config.messages - m.left + 1;
        this.submitButton.textContent = fill(this.strings.submit, { i, n: m.config.messages });
        this.submitButton.disabled = !m.canSubmit;
        if (this.hint) this.hint.style.display = m.canSubmit ? 'none' : '';
        for (const lab of this.body.querySelectorAll('.rb-option')) {
            const input = lab.querySelector('input');
            lab.classList.toggle('rb-picked', !!input?.checked);
        }
    }

    _logCard(entry) {
        const card = el('div', 'rb-log');
        card.dataset.slot = String(entry.slot);
        for (const line of entry.lines) card.appendChild(el('p', `rb-line rb-${line.who}`, line.text));
        return card;
    }

    _submit() {
        const entry = this.model.submit();
        if (!entry) return;
        this.lastEntry = entry;
        this.render();
    }

    _renderQuiet(body) {
        this._counter(body);
        if (this.lastEntry) body.appendChild(this._logCard(this.lastEntry));
        if (this.config.quiet) body.appendChild(el('p', 'rb-text rb-quiet', this.config.quiet));
        this._actions(body, this._button(this.strings.seeButton, 'rb-see', () => { this.model.advance(); this.render(); }));
    }

    _renderReveal(body) {
        if (this.strings.revealNote) body.appendChild(el('p', 'rb-note', this.strings.revealNote));
        this._chips(body, this.model.rowViews());
        for (const t of this.config.report.lines) body.appendChild(el('p', 'rb-text rb-report', t));
        this._actions(body, this._button(this.strings.continueButton, 'rb-next', () => { this.model.advance(); this.render(); }));
    }

    _renderLast(body) {
        for (const l of this.model.lastLines()) {
            if (l.kind === 'asks') {
                if (l.heading) body.appendChild(el('h3', 'rb-subheading', l.heading));
                const ul = el('ul', 'rb-asks');
                for (const it of l.items) {
                    const li = el('li', 'rb-ask-item');
                    li.appendChild(el('span', 'rb-ask-label', it.label));
                    li.appendChild(el('span', 'rb-ask-purpose', it.purpose));
                    ul.appendChild(li);
                }
                body.appendChild(ul);
            } else body.appendChild(el('p', l.kind === 'you' ? 'rb-text rb-you' : 'rb-text', l.text));
        }
        this._actions(body, this._button(this.strings.finishButton, 'rb-finish', () => this._finish()));
    }

    /** Finish: write the landed global when one is authored, then report a finished result. */
    _finish() {
        if (!this.gameState.isActive || this.finished) return;
        this.finished = true;
        const name = this.params.landedGlobal;
        if (isStr(name)) {
            try {
                if (typeof this.params.write === 'function') this.params.write(name, true);
                else writeGlobal(name, true, { openChat: false });
                if (typeof window !== 'undefined') window.stateSync?.sync?.();
            } catch (e) {
                console.error('[reply-board] could not write the global:', e);
            }
        }
        this.close();
    }

    closeResult() {
        return { finished: this.finished };
    }

    getTestState() {
        return { ...super.getTestState(), replyBoard: this.model ? this.model.state() : null };
    }
}

function isStrObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

export default ReplyBoardMinigame;
