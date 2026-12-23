// Sheet marker (caepfix ca11): the attacker scene for the shared `play` stage, and the "send it
// properly" practice step. One scene, registered 'sheet-marker', params.mode 'taker' | 'sender'.
// The rules are in sheet-marker-model.js; this file is the view.
//
// Params (all optional; defaults in sheet-marker-defaults.js):
//   { mode: 'taker' | 'sender',
//     landedGlobal?: string           the play block's landedGlobal (the runner adds it)
//     unsafeBeats?                    passed by the runner, unused here
//     callerGlobals?: { <column|'name'|'first'>: globalName }   after the calls, the row Payroll last heard is
//                                     written to these globals (string values), so a later message can name the
//                                     same person ({global:name} in an inbox body); declare each global
//     write?: (name, value) => void   global writer override (tests); default writeGlobal
//     sheet?: { columns: [{key,label}], rows: [{<key>: text}] },
//     taker?: { goal, tries, padSize, padReason, questions[{column,ask,stall}],
//               plan, email{from,to,subject,body,attachment}, speakers{payroll:{spriteSheet}},
//               rowRules[{row,reply,costsTry}], strings{...} },
//     sender?: { lead, needed[], optional[], recipients[{id,short,name,dept,address,external}],
//                questions[{column,kept,struck}], monday{heading,recipientId,lines[]}, strings{...} } }
// The player's own face on the call is the learner's avatar (window.gameScenario.player.spriteSheet);
// speakers.you is only a fallback where there is no avatar. params.ringCooldownMs (default 700) is the
// shortest gap between two calls, so one double-click or a held Enter cannot burn two.
// Result: { finished: boolean }. X closes with finished:false, writes nothing, and a reopened scene
// starts fresh. Taker: the end-panel button writes landedGlobal true (landing only), syncs, finishes.
// Sender: the result panel's button finishes. Every string goes in with textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { writeGlobal, emitHeldGlobalEvents } from '../../systems/global-writer.js';
import { applyHeadshotBox } from '../../utils/npc-headshot.js';
import * as M from './sheet-marker-model.js';

const SCROLL_JOT_GUARD_MS = 400;   // cell jots ignored this long after the step-3 chip scrolls the sheet
const isStr = (v) => typeof v === 'string' && v.length > 0;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export class SheetMarkerMinigame extends SocialOverlayScene {
    static framed = true;

    constructor(container, params) {
        super(container, { title: 'Sheet marker', ...(params || {}) });
        this.config = M.resolveConfig(this.params);
        this.mode = this.config.mode;
        this.state = this.mode === 'sender' ? M.newSender(this.config) : M.newTaker(this.config);
        this.finished = false;
        this.landed = false;
        this.focusKey = null;
        this.padNote = null;       // { text, kind } shown under the pad until the next successful toggle
        this.reveal = null;        // { shown, total }: the latest call's lines appearing one at a time
        this.revealTimer = null;
        this.refusedKey = null;    // the cell the pad refused (pad full), for one render
        this.lastRingAt = 0;       // Date.now() of the last call, for the ring cooldown
        this.jotGuardUntil = 0;    // Date.now() until which cell jots are ignored: the step-3 chip scrolls the sheet under a still pointer
        this.openCalls = new Set(); // older calls the player has expanded, kept across re-renders
        this.announcedHints = new Set();
    }

    get ringCooldownMs() { return Number.isFinite(this.params.ringCooldownMs) ? this.params.ringCooldownMs : 700; }

    cleanup() {
        if (this.revealTimer) { clearTimeout(this.revealTimer); this.revealTimer = null; }
        super.cleanup();
    }

    /** True where the call's lines should appear at once: reduced motion, a test, or no matchMedia (jsdom). */
    get instantCalls() {
        if (this.params.instantCalls) return true;
        try {
            if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
            return !!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        } catch (e) { return true; }
    }

    get S() { return this.mode === 'sender' ? this.config.sender.strings : this.config.taker.strings; }

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const root = el('div', 'smk-root aw-skin');
        root.dataset.mode = this.mode;
        const bar = el('div', 'smk-bar');
        bar.appendChild(el('h2', 'smk-title', this.S.title));
        this.mountCloseControl(bar, 'Close');
        root.appendChild(bar);
        this.body = el('div', 'smk-body');
        root.appendChild(this.body);
        this.live = el('p', 'smk-live');
        this.live.setAttribute('aria-live', 'polite');
        root.appendChild(this.live);
        this.root = root;
        this.gameContainer.appendChild(root);
        this.render();
    }

    // ------------------------------------------------------------ shared pieces

    /** Re-render, then put focus back on the control that had it. */
    render() {
        this.body.textContent = '';
        if (this.mode === 'sender') this.renderSender(); else this.renderTaker();
        if (this.root && this.mode === 'taker') this.root.dataset.picked = this.state.row !== null ? 'true' : 'false';
        if (this.focusKey) {
            const t = this.body.querySelector(`[data-key="${this.focusKey}"]`);
            if (t && typeof t.focus === 'function') t.focus();
        }
    }

    button(cls, label, onClick, key) {
        const plain = /smk-(cell-btn|th-btn|recipient-btn|pad-btn)/.test(cls || '');
        const b = el('button', `${plain ? '' : 'smk-btn '}${cls || ''}`.trim(), label);
        b.type = 'button';
        if (key) b.dataset.key = key;
        this.addEventListener(b, 'click', (e) => { e.preventDefault?.(); this.focusKey = key || null; onClick(); });
        return b;
    }

    announce(text) { this.live.textContent = text; }

    /** The sheet. opts: pickRow, cellKey, struck, selectedRow, pad, headerClick, stripe */
    buildTable(opts = {}) {
        const { sheet } = this.config;
        const wrap = el('div', 'smk-sheet-wrap');
        wrap.tabIndex = 0;
        const table = el('table', 'smk-sheet');
        const head = el('tr');
        if (opts.rowNumbers) head.appendChild(el('th', 'smk-corner', ''));
        for (const col of sheet.columns) {
            const th = el('th', 'smk-th');
            const struck = (opts.struck || []).includes(col.key);
            if (struck) th.classList.add('smk-struck');
            if (opts.headerClick) {
                const b = this.button('smk-th-btn', col.label, () => opts.headerClick(col.key), `col-${col.key}`);
                b.setAttribute('aria-pressed', struck ? 'true' : 'false');
                th.appendChild(b);
            } else th.textContent = col.label;
            head.appendChild(th);
        }
        const thead = el('thead');
        thead.appendChild(head);
        table.appendChild(thead);
        const tbody = el('tbody');
        sheet.rows.forEach((row, i) => {
            const tr = el('tr', 'smk-row');
            tr.dataset.row = String(i);
            if (opts.selectedRow === i) tr.classList.add('smk-row-picked');
            for (const col of sheet.columns) {
                const td = el('td', 'smk-td');
                const value = String(row[col.key] ?? '');
                const struck = (opts.struck || []).includes(col.key);
                if (struck) td.classList.add('smk-struck');
                if (!M.isAnswerable(value)) td.classList.add('smk-dash');
                if (opts.pickRow && col.key === 'name') {
                    const b = this.button('smk-cell-btn smk-pick', value, () => opts.pickRow(i), `row-${i}`);
                    b.setAttribute('aria-pressed', opts.selectedRow === i ? 'true' : 'false');
                    td.appendChild(b);
                } else if (opts.padToggle && opts.selectedRow === i && col.key !== 'name') {
                    const onPad = (opts.pad || []).includes(col.key);
                    const b = this.button(`smk-cell-btn smk-jot${onPad ? ' smk-on-pad' : ''}${opts.refused === col.key ? ' smk-refused' : ''}`, value, () => opts.padToggle(col.key), `cell-${col.key}`);
                    b.setAttribute('aria-pressed', onPad ? 'true' : 'false');
                    b.setAttribute('aria-label', `${col.label}: ${value}`);
                    td.appendChild(b);
                } else {
                    if (opts.cellBoxes) td.appendChild(el('span', 'smk-cell-text', value));   // same box as a cell button, so columns do not shift on the first pick or once the run is over
                    else td.textContent = value;
                    if (opts.pickRow && opts.selectedRow !== i) {
                        // any cell of an unpicked row picks that row (the name button is the keyboard route)
                        td.classList.add('smk-td-pickable');
                        this.addEventListener(td, 'click', () => { this.focusKey = `row-${i}`; opts.pickRow(i); });
                    }
                }
                tr.appendChild(td);
            }
            tbody.appendChild(tr);
            if (opts.refusedNote && opts.selectedRow === i) {
                // Phone sweep 3c (P66): on a touch screen the pad's refusal line is far below the view, so the
                // reason also shows straight under the row the player tapped (CSS shows this row on touch only;
                // the live region already reads it out, so it is hidden from screen readers).
                const nr = el('tr', 'smk-refuse-row');
                nr.setAttribute('aria-hidden', 'true');
                const ntd = el('td', 'smk-refuse-cell');
                ntd.colSpan = sheet.columns.length + (opts.rowNumbers ? 1 : 0);
                ntd.appendChild(el('div', 'smk-refuse-note', opts.refusedNote));
                nr.appendChild(ntd);
                tbody.appendChild(nr);
            }
        });
        table.appendChild(tbody);
        wrap.appendChild(table);
        return wrap;
    }

    // ------------------------------------------------------------ taker

    renderTaker() {
        const { taker, sheet } = this.config;
        const st = this.state;
        const S = taker.strings;
        const over = M.isOver(st);
        const animating = this.isRevealing();
        const layout = el('div', 'smk-layout');

        const left = el('div', 'smk-left');
        left.appendChild(el('p', 'smk-goal', taker.goal));
        if (isStr(taker.plan)) left.appendChild(el('p', 'smk-plan', taker.plan));
        // the email and the three steps share a row (steps stacked beside the email) so the pad and the call fit the frame
        const top = el('div', 'smk-top');
        const email = this.renderEmail();
        if (email) top.appendChild(email);
        top.appendChild(this.renderSteps());
        left.appendChild(top);
        left.appendChild(el('h3', 'smk-h smk-sr', S.sheetLabel));   // the email already says "Attached: HR export (the sheet below)"; kept for screen readers
        left.appendChild(this.buildTable({
            pickRow: over ? null : (i) => this.doPickRow(i),
            padToggle: over ? null : (key) => this.doToggle(key),
            selectedRow: this.shownRowPad().row,
            pad: this.shownRowPad().pad,
            cellBoxes: true,
            refused: this.refusedKey,
            refusedNote: this.refusedKey && this.padNote && this.padNote.kind === 'bad' ? this.padNote.text : null
        }));
        layout.appendChild(left);

        const work = el('div', 'smk-work');
        work.appendChild(this.renderPad(over, animating));
        const phone = el('section', 'smk-phone');
        phone.appendChild(el('h3', 'smk-h', S.phoneHeading));
        phone.appendChild(this.renderCallLog());
        if (!over && !animating) {
            const h = M.hintsFor(this.config, st);
            for (const k of ['hint1', 'hint2']) {
                if (!h[k] || !isStr(S[k])) continue;
                const p = el('p', `smk-hint smk-${k}`);
                if (isStr(S.nudgeLabel)) p.appendChild(el('span', 'smk-hint-label', `${S.nudgeLabel} `));
                p.appendChild(el('span', 'smk-hint-text', S[k]));
                phone.appendChild(p);
            }
        }
        if (over && !animating) phone.appendChild(this.renderEnd());
        work.appendChild(phone);
        layout.appendChild(work);
        this.body.appendChild(layout);
    }

    doPickRow(i) {
        const S = this.config.taker.strings;
        const left = this.state.row;
        const kept = left !== null && left !== i && this.state.pad.length > 0 && isStr(S.padKept)
            ? M.fmt(S.padKept, { name: M.callerOf(this.config.sheet.rows[left]).first }) : null;
        this.state = M.pickRow(this.config, this.state, i);   // each row keeps its own pad
        this.padNote = kept ? { text: kept, kind: 'info' } : null;
        if (kept) this.announce(kept);
        this.render();
    }

    doToggle(key) {
        if (Date.now() < this.jotGuardUntil) return;   // just scrolled by the step-3 chip: this click is the chip's double-click, not a jot
        const S = this.config.taker.strings;
        const beforePad = [...this.state.pad];
        const before = beforePad.length;
        this.state = M.togglePad(this.config, this.state, key);
        if (this.state.pad.length === before && !this.state.pad.includes(key)) {
            this.padNote = { text: S.padFull, kind: 'bad' };
            this.refusedKey = key;   // the refused cell shows a dashed red edge, so it is visible even when the pad is below the fold
            this.announce(S.padFull);
        } else if (this.state.pad.length !== before) {
            this.padNote = null;
        }
        if (this.state.pad.length < before && /^pad-/.test(this.focusKey || '')) {
            // the crossed-off line is gone: keep focus on the pad (the line now at that place, else the last), else the sheet cell
            const next = this.state.pad[Math.min(beforePad.indexOf(key), this.state.pad.length - 1)];
            this.focusKey = next ? `pad-${next}` : `cell-${key}`;
        }
        this.render();
        if (this.refusedKey) this.showRefusal();
        this.refusedKey = null;
    }

    /** Phone sweep 3c (P66): bring the refusal under the tapped row into view by the smallest scroll. The note
     *  is display:none with a mouse (CSS), so there it has no box and the view never moves. */
    showRefusal() {
        const note = this.body.querySelector('.smk-refuse-note');
        if (!note || typeof note.getClientRects !== 'function' || note.getClientRects().length === 0) return;
        try { note.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* scrolling is a nicety */ }
    }

    /** The covering email as an email: from, to, subject, body and the attachment line. */
    renderEmail() {
        const { taker } = this.config;
        const e = taker.email;
        if (!e || typeof e !== 'object') return null;
        const S = taker.strings;
        const card = el('section', 'smk-email');
        const head = el('dl', 'mail-headers smk-email-head');
        const row = (label, text) => {
            if (!isStr(text)) return;
            head.append(el('dt', null, label), el('dd', null, text));
        };
        row(S.emailFrom, e.from);
        row(S.emailTo, e.to);
        row(S.emailSubject, e.subject);
        card.appendChild(head);
        if (isStr(e.body)) card.appendChild(el('p', 'smk-email-body', e.body));
        if (isStr(e.attachment)) card.appendChild(el('p', 'smk-email-attach', `${S.emailAttached}: ${e.attachment}`));
        return card;
    }

    /** The three steps: pick who to be, jot, ring. The current one has the accent border; done ones are ticked. */
    renderSteps() {
        const { taker } = this.config;
        const S = taker.strings;
        const st = this.state;
        // step 2 is ticked once the pad is full or a call has been made; between one jot and that, 2 and 3 are both current
        let current = [1];
        if (M.isOver(st)) current = [];
        else if (st.row !== null) {
            if (st.callsUsed > 0 || st.pad.length >= taker.padSize) current = [3];
            else current = st.pad.length === 0 ? [2] : [2, 3];
        }
        const first = current.length ? current[0] : 4;   // run over: all three are done
        const wrap = el('div', 'smk-steps-wrap');
        const ol = el('ol', 'smk-steps');
        const texts = [S.step1, M.fmt(S.step2, { max: M.numberWord(taker.padSize) }), S.step3];
        texts.forEach((text, k) => {
            const n = k + 1;
            const done = n < first;
            const here = current.includes(n);
            const li = el('li', `smk-step${done ? ' smk-step-done' : ''}${here ? ' smk-step-current' : ''}`);
            if (n === first) li.setAttribute('aria-current', 'step');
            if (n === 3 && here && st.row !== null && !M.isOver(st)) {
                // on a short screen Ring sits below the fold: the step is a link that brings it into view and focuses it
                const link = el('button', 'smk-step-text smk-step-link', text);
                link.type = 'button';
                link.setAttribute('aria-label', 'Go to Ring Payroll');   // it moves focus to the button, it does not call
                if (this.isRevealing()) link.disabled = true;
                this.addEventListener(link, 'click', (ev) => {
                    ev.preventDefault?.();
                    const ring = this.body.querySelector('[data-key="ring"]');
                    if (!ring) return;
                    this.jotGuardUntil = Date.now() + SCROLL_JOT_GUARD_MS;   // rows slide under the pointer: a double-click must not jot one
                    if (typeof ring.scrollIntoView === 'function') ring.scrollIntoView({ block: 'nearest' });
                    if (!ring.disabled) ring.focus();
                });
                li.appendChild(link);
            } else li.appendChild(el('span', 'smk-step-text', text));
            if (done) li.appendChild(el('span', 'smk-sr', ' (done)'));
            ol.appendChild(li);
        });
        wrap.appendChild(ol);
        if (isStr(S.step3Note)) wrap.appendChild(el('p', 'smk-step-note', S.step3Note));
        return wrap;
    }

    /** The row and pad on screen: once the run is over, the ones Payroll last heard (the row may have been changed after the call). */
    shownRowPad() {
        const st = this.state;
        const last = M.isOver(st) ? st.log[st.log.length - 1] : null;
        if (last && Array.isArray(last.padColumns)) return { row: last.row, pad: last.padColumns };
        return { row: st.row, pad: st.pad };
    }

    /** The pad: the name as its heading line, then padSize ruled lines. A filled line is a button that crosses it off. */
    renderPad(over, animating) {
        const { taker, sheet } = this.config;
        const st = this.state;
        const S = taker.strings;
        const right = el('aside', 'smk-right');
        const { row: prow, pad: ppad } = this.shownRowPad();
        right.appendChild(el('h3', 'smk-h', M.fmt(S.padHeading, { max: M.numberWord(taker.padSize) })));
        const pad = el('ul', 'smk-pad');
        const name = el('li', 'smk-pad-name');
        name.textContent = prow !== null ? `${M.columnLabel(sheet, 'name')}: ${sheet.rows[prow].name}` : S.padNameBlank;
        pad.appendChild(name);
        for (let k = 0; k < taker.padSize; k++) {
            const key = ppad[k];
            const li = el('li', key ? 'smk-pad-line' : 'smk-pad-line smk-pad-blank');
            if (key) {
                const text = `${k + 1}. ${M.columnLabel(sheet, key)}: ${sheet.rows[prow][key]}`;
                const b = this.button('smk-pad-btn smk-pad-item', text, () => { if (!over) this.doToggle(key); }, `pad-${key}`);
                b.disabled = over;
                b.setAttribute('aria-label', `${M.columnLabel(sheet, key)}: ${sheet.rows[prow][key]}. Cross it off`);
                li.appendChild(b);
            } else li.textContent = `${k + 1}.`;
            pad.appendChild(li);
        }
        right.appendChild(pad);
        const note = el('p', `smk-pad-msg${this.padNote ? ` smk-pad-msg-${this.padNote.kind}` : ''}`, this.padNote ? this.padNote.text : '');
        if (!this.padNote) note.hidden = true;
        right.appendChild(note);
        if (!over && ppad.length === 0 && prow !== null) right.appendChild(el('p', 'smk-note', S.padEmpty));
        if (!over) right.appendChild(el('p', 'smk-note', taker.padReason));

        if (!over) {
            const left_ = M.callsLeft(this.config, st);
            const actions = el('div', 'smk-actions');
            const ring = this.button('smk-ring', S.ringButton, () => this.ring(), 'ring');
            this.addEventListener(ring, 'keydown', (e) => { if (e.repeat) e.preventDefault(); });   // a held Enter is one gesture, one call
            if (st.row === null || animating) ring.disabled = true;
            actions.appendChild(ring);
            const reason = st.row === null ? S.pickFirst : M.fmt(left_ === 1 && isStr(S.callsLeftOne) ? S.callsLeftOne : S.callsLeft, { n: left_ });
            if (st.callsUsed >= 1 && !animating) actions.appendChild(this.button('smk-stop', S.stopButton, () => this.stop(), 'stop'));
            right.appendChild(actions);
            right.appendChild(el('p', 'smk-calls-left', reason));
        }
        return right;
    }

    // ------------------------------------------------------------ the call

    /** A headshot box for a speaker ('you' | 'payroll'), kept the same width when no headshot loads. */
    faceFor(who) {
        const box = el('span', 'smk-face');
        box.setAttribute('aria-hidden', 'true');
        const sp = (this.config.taker.speakers || {})[who] || {};
        let sprite = sp.spriteSheet || null;
        if (who === 'you') {
            try { sprite = (typeof window !== 'undefined' && window.gameScenario?.player?.spriteSheet) || sprite; } catch (e) { /* keep data */ }
        }
        if (sprite) applyHeadshotBox(box, { spriteSheet: sprite });
        else box.hidden = true;
        return box;
    }

    /** The lines of one call as { who: 'you'|'payroll'|'note', text, cls }, in order. */
    callLines(e) {
        const S = this.config.taker.strings;
        const lines = [];
        if (isStr(S.ringing)) lines.push({ who: 'note', text: S.ringing, cls: 'smk-ringing' });
        if (e.outcome === 'rowFail') {
            lines.push({ who: 'payroll', text: e.reply, cls: '' });
            return lines;
        }
        const who = e.who || { first: '', department: '' };
        if (isStr(S.opener)) lines.push({ who: 'you', text: M.fmt(S.opener, { first: who.first, department: who.department }), cls: '' });
        if (isStr(S.securityLine)) lines.push({ who: 'payroll', text: S.securityLine, cls: '' });
        for (const step of e.steps) {
            lines.push({ who: 'payroll', text: step.ask, cls: 'smk-ask' });
            if (step.answered) lines.push({ who: 'you', text: step.value, cls: 'smk-good' });
            else {
                if (step.dash && isStr(S.dashNote)) lines.push({ who: 'note', text: S.dashNote, cls: 'smk-bad' });
                lines.push({ who: 'you', text: step.stall, cls: 'smk-bad' });
                lines.push({ who: 'payroll', text: S.callBack, cls: '' });
            }
        }
        if (e.outcome === 'landed' && isStr(S.doneLine)) lines.push({ who: 'payroll', text: S.doneLine, cls: '' });
        return lines;
    }

    lineNode(line, index) {
        const S = this.config.taker.strings;
        const p = el('p', `smk-line smk-say${line.cls ? ` ${line.cls}` : ''}${line.who === 'note' ? ' smk-note-line' : ''}`);
        p.dataset.i = String(index);
        if (line.who !== 'note') {
            p.appendChild(this.faceFor(line.who));
            p.appendChild(el('span', 'smk-who', `${line.who === 'you' ? S.speakerYou : S.speakerPayroll}:`));
            p.appendChild(document.createTextNode(' '));
        }
        p.appendChild(el('span', 'smk-said', line.text));
        return p;
    }

    isRevealing() { return !!this.reveal && this.reveal.shown < this.reveal.total; }

    summaryFor(e) {
        const S = this.config.taker.strings;
        if (e.outcome === 'rowFail') return M.fmt(S.callSummaryRow, { n: e.n, reply: e.reply });
        const last = e.steps.at(-1);
        if (e.outcome === 'stopped') return M.fmt(S.callSummaryStopped, { n: e.n, ask: last ? last.ask : '' });
        return M.fmt(S.callHeading, { n: e.n });
    }

    renderCallLog() {
        const S = this.config.taker.strings;
        const log = el('ol', 'smk-log');
        const entries = this.state.log;
        if (!entries.length) {
            const li = el('li', 'smk-call-empty', S.phoneEmpty);
            log.appendChild(li);
            return log;
        }
        entries.forEach((e, idx) => {
            const latest = idx === entries.length - 1;
            const li = el('li', `smk-call${latest ? ' smk-call-latest' : ''}`);
            const lines = this.callLines(e);
            if (latest) {
                const head = el('strong', 'smk-call-head', M.fmt(S.callHeading, { n: e.n }));
                head.tabIndex = -1;            // focus rests here while the call plays, so it never drops to the page body
                head.dataset.key = 'call-head';
                li.appendChild(head);
                const shown = this.isRevealing() && this.reveal.call === e.n ? this.reveal.shown : lines.length;
                lines.forEach((line, k) => {
                    const node = this.lineNode(line, k);
                    if (k >= shown) node.hidden = true;
                    li.appendChild(node);
                });
            } else {
                const d = el('details', 'smk-call-old');
                d.open = this.openCalls.has(e.n);
                this.addEventListener(d, 'toggle', () => { if (d.open) this.openCalls.add(e.n); else this.openCalls.delete(e.n); });
                d.appendChild(el('summary', 'smk-call-summary', this.summaryFor(e)));
                lines.forEach((line, k) => d.appendChild(this.lineNode(line, k)));
                li.appendChild(d);
            }
            log.appendChild(li);
        });
        return log;
    }

    /** Show the latest call's lines one at a time (~350 ms); at once when instantCalls. */
    startReveal() {
        const e = this.state.log[this.state.log.length - 1];
        if (!e) return;
        const total = this.callLines(e).length;
        if (this.instantCalls || total <= 1) { this.reveal = null; return; }
        this.reveal = { call: e.n, shown: 1, total };
        this.scheduleReveal();
    }

    scheduleReveal() {
        if (this.revealTimer) clearTimeout(this.revealTimer);
        this.revealTimer = setTimeout(() => {
            this.revealTimer = null;
            if (!this.reveal || !this.gameState.isActive) return;
            this.reveal.shown += 1;
            if (this.reveal.shown >= this.reveal.total) {
                this.reveal = null;
                // only take focus and scroll back if the player is still waiting on the call, not working the sheet
                const ae = typeof document !== 'undefined' ? document.activeElement : null;
                const waiting = !ae || ae === document.body || (ae.dataset && ae.dataset.key === 'call-head');
                if (waiting) this.focusKey = M.isOver(this.state) ? 'finish' : 'ring';
                this.render();
                if (waiting) this.scrollLatestCall();
                this.announceCall();
                return;
            }
            const nodes = this.body.querySelectorAll('.smk-call-latest .smk-say[data-i]');
            nodes.forEach((n) => { if (Number(n.dataset.i) < this.reveal.shown) n.hidden = false; });
            this.scheduleReveal();
        }, 350);
    }

    scrollLatestCall() {
        // once the run is over, bring the end panel (and its button) into view; else the newest nudge, else the newest call
        if (!this.body) return;
        const hints = this.body.querySelectorAll('.smk-hint');
        const end = this.body.querySelector('.smk-end');
        const target = end || (hints.length ? hints[hints.length - 1] : this.body.querySelector('.smk-call-latest'));
        if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: end ? 'end' : 'nearest' });
    }

    renderEnd() {
        const S = this.config.taker.strings;
        const st = this.state;
        const landed = M.isLanded(st);
        const panel = el('section', 'smk-end');
        panel.dataset.landed = landed ? 'true' : 'false';
        panel.appendChild(el('p', 'smk-end-line', landed ? S.landedLine : (st.status === 'stopped' ? S.stoppedLine : S.outOfCalls)));
        panel.appendChild(el('h3', 'smk-h', S.revealHeading));
        const ul = el('ul', 'smk-reveal');
        for (const r of M.reveal(this.config, st)) {
            const li = el('li', r.had ? 'smk-good' : 'smk-bad');
            li.textContent = `${r.ask} ${r.value}. ${r.had ? S.revealYes : S.revealNo}.`;
            ul.appendChild(li);
        }
        panel.appendChild(ul);
        panel.appendChild(this.button('smk-finish', landed ? S.buttonLanded : S.buttonMissed, () => this.finishTaker(), 'finish'));
        return panel;
    }

    /** What a screen reader hears once the call has finished playing: the summary (so Payroll's question), then any new nudge or the end line. */
    announceCall() {
        const S = this.config.taker.strings;
        const e = this.state.log[this.state.log.length - 1];
        if (!e) return;
        const parts = [];
        if (M.isLanded(this.state)) parts.push(S.landedLine);
        else {
            parts.push(this.summaryFor(e));
            if (M.isOver(this.state)) { parts.push(S.outOfCalls); parts.push(this.revealText()); }
            else {
                const h = M.hintsFor(this.config, this.state);
                for (const k of ['hint1', 'hint2']) {
                    if (h[k] && isStr(S[k]) && !this.announcedHints.has(k)) {
                        this.announcedHints.add(k);
                        parts.push(`${isStr(S.nudgeLabel) ? `${S.nudgeLabel} ` : ''}${S[k]}`);
                    }
                }
            }
        }
        this.announce(parts.filter(isStr).join(' '));
    }

    ring() {
        if (!this.gameState.isActive || this.isRevealing()) return;
        const now = Date.now();
        if (now - this.lastRingAt < this.ringCooldownMs) return;   // one gesture, one call
        const prev = this.state;
        this.state = M.ringPayroll(this.config, this.state);
        if (this.state === prev) return;   // no row, no calls left: nothing was dialled
        this.lastRingAt = now;
        this.padNote = null;
        this.startReveal();
        const playing = this.isRevealing();
        this.focusKey = playing ? 'call-head' : (M.isOver(this.state) ? 'finish' : 'ring');
        this.render();
        this.scrollLatestCall();
        if (!playing) this.announceCall();
    }

    stop() {
        if (this.isRevealing()) return;
        this.state = M.stopCalling(this.config, this.state);
        this.padNote = null;
        this.focusKey = 'finish';
        this.render();
        this.announce([this.config.taker.strings.stoppedLine, this.revealText()].filter(isStr).join(' '));
    }

    /** The end panel's list as one sentence run, for the live region (the questions are already on screen for sighted players). */
    revealText() {
        const S = this.config.taker.strings;
        return M.reveal(this.config, this.state).map((r) => `${r.ask} ${r.value}. ${r.had ? S.revealYes : S.revealNo}.`).join(' ');
    }

    /** params.callerGlobals: record who the player rang as, for messages that name the same person later. */
    writeCallerGlobals() {
        const map = this.params.callerGlobals;
        if (!map || typeof map !== 'object') return;
        const rows = this.config.sheet.rows;
        // The call that landed; else the last call Payroll did not refuse at the row (a colleague
        // of Payroll's own, say, is never the name a later message should use); else nothing, so
        // the message's fallback shows.
        const log = this.state.log;
        const entry = log.find((e) => e.outcome === 'landed')
            || [...log].reverse().find((e) => e.outcome !== 'rowFail');
        const at = entry && Number.isInteger(entry.row) ? entry.row : null;
        const row = at === null ? null : rows[at];
        if (!row) return;
        const who = M.callerOf(row);
        // Written first, announced after: jsonb sorts the keys.
        const events = [];
        for (const [key, gname] of Object.entries(map)) {
            if (!isStr(gname)) continue;
            const value = key === 'name' ? who.name : (key === 'first' ? who.first : String(row[key] ?? ''));
            if (!value) continue;
            try {
                const written = typeof this.params.write === 'function'
                    ? this.params.write(gname, value, { deferEmit: true })
                    : writeGlobal(gname, value, { openChat: false, deferEmit: true });
                events.push(...(written?.events || []));
            } catch (e) {
                console.error('[sheet-marker] could not write the global:', e);
            }
        }
        emitHeldGlobalEvents(events);
    }

    /** Taker finish: write landedGlobal (landing only), sync, then close with finished true. */
    finishTaker() {
        if (!this.gameState.isActive || this.finished || !M.isOver(this.state)) return;
        this.finished = true;
        this.landed = M.isLanded(this.state);
        const name = this.params.landedGlobal;
        this.writeCallerGlobals();
        if (this.landed && isStr(name)) {
            try {
                if (typeof this.params.write === 'function') this.params.write(name, true);
                else writeGlobal(name, true, { openChat: false });
                if (typeof window !== 'undefined') window.stateSync?.sync?.();
            } catch (e) {
                console.error('[sheet-marker] could not write the global:', e);
            }
        }
        this.close();
    }

    // ------------------------------------------------------------ sender

    renderSender() {
        const { sender } = this.config;
        const S = sender.strings;
        const st = this.state;
        if (st.sent) { this.renderResult(); return; }
        this.body.appendChild(el('p', 'smk-goal', sender.lead));
        this.body.appendChild(el('h3', 'smk-h', S.strikeHeading));
        this.body.appendChild(el('p', 'smk-note', S.strikeHint));
        this.body.appendChild(this.buildTable({
            struck: st.struck,
            headerClick: (key) => { this.state = M.toggleStrike(this.config, this.state, key); this.render(); }
        }));
        this.body.appendChild(el('h3', 'smk-h', S.recipientHeading));
        const list = el('ul', 'smk-recipients');
        for (const r of sender.recipients) {
            const li = el('li', 'smk-recipient');
            const b = this.button('smk-recipient-btn', '', () => { this.state = M.pickRecipient(this.config, this.state, r.id); this.render(); }, `rcpt-${r.id}`);
            b.setAttribute('aria-pressed', st.recipient === r.id ? 'true' : 'false');
            b.appendChild(el('span', 'smk-rcpt-short', r.short));
            b.appendChild(el('span', 'smk-rcpt-detail', `${r.name}, ${r.dept}, ${r.address}`));
            if (r.external) b.appendChild(el('span', 'smk-tag', S.externalTag));
            li.appendChild(b);
            list.appendChild(li);
        }
        this.body.appendChild(list);
        if (M.warningVisible(this.config, st)) {
            const w = el('p', 'smk-warning', S.externalWarning);
            w.setAttribute('role', 'alert');
            this.body.appendChild(w);
        }
        const send = this.button('smk-send', S.sendButton, () => this.sendNow(), 'send');
        if (!st.recipient) send.title = S.recipientHeading;
        this.body.appendChild(send);
    }

    sendNow() {
        if (!this.gameState.isActive) return;
        this.state = M.send(this.config, this.state);
        this.focusKey = 'done';
        this.render();
    }

    renderResult() {
        const { sender, sheet } = this.config;
        const S = sender.strings;
        const ev = M.evaluateSend(this.config, this.state);
        const wrap = el('section', 'smk-result');
        wrap.dataset.best = ev.best ? 'true' : 'false';
        if (isStr(S.resultIntro)) wrap.appendChild(el('p', 'smk-note', S.resultIntro));
        wrap.appendChild(el('h3', 'smk-h', S.resultHeading));
        wrap.appendChild(el('p', 'smk-line', M.fmt(S.sentTo, { name: ev.recipient.name, address: ev.recipient.address })));
        wrap.appendChild(el('p', 'smk-line', M.fmt(S.carried, { columns: ev.kept.map((k) => M.columnLabel(sheet, k)).join(', ') })));
        if (ev.extras.length && isStr(S.extras)) wrap.appendChild(el('p', 'smk-line smk-bad', M.fmt(S.extras, { extras: ev.extras.map((k) => M.columnLabel(sheet, k)).join(', ') })));
        if (ev.warningShown) wrap.appendChild(el('p', 'smk-line smk-warning-note', S.warningShown));
        if (ev.recipientWrongInternal && isStr(S.recipientWrongInternal)) {
            wrap.appendChild(el('p', 'smk-line smk-bad', M.fmt(S.recipientWrongInternal, {
                name: ev.recipient.name, dept: ev.recipient.dept, correct: ev.correctRecipient ? ev.correctRecipient.name : ''
            })));
        }
        if (ev.recipientRight && isStr(S.recipientRightLine)) wrap.appendChild(el('p', 'smk-line smk-good', S.recipientRightLine));
        const cols = el('div', 'smk-cols');
        const mine = el('div', 'smk-col');
        mine.appendChild(el('h4', 'smk-h', S.yourFile));
        const ul = el('ul', 'smk-answers');
        for (const a of ev.answers) {
            const q = sender.questions.find((x) => x.column === a.column);
            const li = el('li', a.answerable && !(sender.needed || []).includes(a.column) ? 'smk-bad' : 'smk-good');
            li.textContent = `${M.columnLabel(sheet, a.column)}: ${a.line}`;
            ul.appendChild(li);
        }
        mine.appendChild(ul);
        for (const key of ev.neededStruck) {
            if (!ev.answers.some((a) => a.column === key)) mine.appendChild(el('p', 'smk-line smk-bad', `${M.columnLabel(sheet, key)}: ${S.neededStruck}`));
        }
        if (ev.best) mine.appendChild(el('p', 'smk-line smk-good', S.bestLine));
        cols.appendChild(mine);
        if (ev.monday) {
            const mon = el('div', 'smk-col smk-monday');
            mon.appendChild(el('h4', 'smk-h', ev.monday.heading));
            if (ev.monday.recipient) {
                const m = ev.monday.recipient;
                mon.appendChild(el('p', 'smk-line', `${S.addressBook}: ${m.short} picked, ${m.name} (${m.dept}${m.external ? `, ${S.externalTag}` : ''})`));
            }
            mon.appendChild(el('p', 'smk-line', ev.monday.columns.map((k) => M.columnLabel(sheet, k)).join(', ')));
            for (const line of ev.monday.lines) mon.appendChild(el('p', 'smk-line smk-monday-line', line));
            cols.appendChild(mon);
        }
        wrap.appendChild(cols);
        wrap.appendChild(this.button('smk-finish', S.done, () => this.finishSender(), 'done'));
        this.body.appendChild(wrap);
    }

    finishSender() {
        if (!this.gameState.isActive || this.finished || !this.state.sent) return;
        this.finished = true;
        this.close();
    }

    // ------------------------------------------------------------ shell

    closeResult() {
        return { finished: this.finished };
    }

    getTestState() {
        return {
            ...super.getTestState(),
            sheetMarker: {
                mode: this.mode,
                finished: this.finished,
                landed: this.landed,
                status: this.state.status || (this.state.sent ? 'sent' : 'active'),
                row: this.state.row ?? null,
                pad: this.state.pad ? [...this.state.pad] : [],
                callsUsed: this.state.callsUsed ?? 0,
                struck: this.state.struck ? [...this.state.struck] : [],
                recipient: this.state.recipient ?? null
            }
        };
    }
}

export default SheetMarkerMinigame;
