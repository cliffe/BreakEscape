// Sheet marker (caepfix ca11): the attacker scene for the shared `play` stage, and the "send it
// properly" practice step. One scene, registered 'sheet-marker', params.mode 'taker' | 'sender'.
// The rules are in sheet-marker-model.js; this file is the view.
//
// Params (all optional; defaults in sheet-marker-defaults.js):
//   { mode: 'taker' | 'sender',
//     landedGlobal?: string           the play block's landedGlobal (the runner adds it)
//     unsafeBeats?                    passed by the runner, unused here
//     write?: (name, value) => void   global writer override (tests); default writeGlobal
//     sheet?: { columns: [{key,label}], rows: [{<key>: text}] },
//     taker?: { goal, tries, padSize, padReason, questions[{column,ask,stall}],
//               rowRules[{row,reply,costsTry}], strings{...} },
//     sender?: { lead, needed[], optional[], recipients[{id,short,name,dept,address,external}],
//                questions[{column,kept,struck}], monday{heading,recipientId,lines[]}, strings{...} } }
// Result: { finished: boolean }. X closes with finished:false, writes nothing, and a reopened scene
// starts fresh. Taker: the end-panel button writes landedGlobal true (landing only), syncs, finishes.
// Sender: the result panel's button finishes. Every string goes in with textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { writeGlobal } from '../../systems/global-writer.js';
import * as M from './sheet-marker-model.js';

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
        if (this.focusKey) {
            const t = this.body.querySelector(`[data-key="${this.focusKey}"]`);
            if (t && typeof t.focus === 'function') t.focus();
        }
    }

    button(cls, label, onClick, key) {
        const plain = /smk-(cell-btn|th-btn|recipient-btn)/.test(cls || '');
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
                    const b = this.button(`smk-cell-btn smk-jot${onPad ? ' smk-on-pad' : ''}`, value, () => opts.padToggle(col.key), `cell-${col.key}`);
                    b.setAttribute('aria-pressed', onPad ? 'true' : 'false');
                    b.setAttribute('aria-label', `${col.label}: ${value}`);
                    td.appendChild(b);
                } else td.textContent = value;
                tr.appendChild(td);
            }
            tbody.appendChild(tr);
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
        const layout = el('div', 'smk-layout');

        const left = el('div', 'smk-left');
        const goal = el('p', 'smk-goal', taker.goal);
        left.appendChild(goal);
        left.appendChild(el('p', 'smk-note', st.row === null ? S.pickRow : S.briefing));
        left.appendChild(el('h3', 'smk-h', S.sheetLabel));
        left.appendChild(this.buildTable({
            pickRow: over ? null : (i) => { this.state = M.pickRow(this.config, this.state, i); this.render(); },
            padToggle: over ? null : (key) => {
                const before = this.state.pad.length;
                this.state = M.togglePad(this.config, this.state, key);
                if (this.state.pad.length === before && !this.state.pad.includes(key)) this.announce(S.padFull);
                this.render();
            },
            selectedRow: st.row,
            pad: st.pad
        }));
        layout.appendChild(left);

        const right = el('aside', 'smk-right');
        right.appendChild(el('h3', 'smk-h', S.padHeading));
        const pad = el('ul', 'smk-pad');
        if (st.row !== null) {
            const li = el('li', 'smk-pad-item smk-pad-name');
            li.textContent = `${M.columnLabel(sheet, 'name')}: ${sheet.rows[st.row].name}`;
            pad.appendChild(li);
        }
        for (const key of st.pad) {
            const li = el('li', 'smk-pad-item');
            li.textContent = `${M.columnLabel(sheet, key)}: ${sheet.rows[st.row][key]}`;
            pad.appendChild(li);
        }
        if (st.row === null || st.pad.length === 0) pad.appendChild(el('li', 'smk-pad-empty', S.padEmpty));
        right.appendChild(pad);
        right.appendChild(el('p', 'smk-count', M.fmt(S.padCount, { n: st.pad.length, max: taker.padSize })));
        right.appendChild(el('p', 'smk-note', taker.padReason));

        if (!over) {
            const left_ = M.callsLeft(this.config, st);
            const actions = el('div', 'smk-actions');
            const ring = this.button('smk-ring', S.ringButton, () => this.ring(), 'ring');
            if (st.row === null) { ring.disabled = true; ring.title = S.pickFirst; }
            actions.appendChild(ring);
            actions.appendChild(el('span', 'smk-calls-left', M.fmt(S.callsLeft, { n: left_ })));
            right.appendChild(actions);
            if (st.callsUsed >= 1) right.appendChild(this.button('smk-stop', S.stopButton, () => this.stop(), 'stop'));
        }
        right.appendChild(this.renderCallLog());
        if (over) right.appendChild(this.renderEnd());
        layout.appendChild(right);
        this.body.appendChild(layout);
    }

    renderCallLog() {
        const S = this.config.taker.strings;
        const log = el('ol', 'smk-log');
        for (const e of this.state.log) {
            const li = el('li', 'smk-call');
            li.appendChild(el('strong', 'smk-call-head', M.fmt(S.callHeading, { n: e.n })));
            if (e.outcome === 'rowFail') {
                li.appendChild(el('p', 'smk-line smk-bad', e.reply));
            } else {
                for (const step of e.steps) {
                    li.appendChild(el('p', 'smk-line smk-ask', step.ask));
                    if (step.answered) li.appendChild(el('p', 'smk-line smk-good', S.answered));
                    else {
                        if (step.dash && isStr(S.dashNote)) li.appendChild(el('p', 'smk-line smk-bad', S.dashNote));
                        li.appendChild(el('p', 'smk-line smk-bad', step.stall));
                        li.appendChild(el('p', 'smk-line smk-bad', S.callBack));
                    }
                }
            }
            log.appendChild(li);
        }
        return log;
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

    ring() {
        if (!this.gameState.isActive) return;
        this.state = M.ringPayroll(this.config, this.state);
        const last = this.state.log[this.state.log.length - 1];
        if (last) this.announce(last.outcome === 'landed' ? this.config.taker.strings.landedLine : (last.reply || last.steps.at(-1)?.stall || ''));
        this.focusKey = M.isOver(this.state) ? 'finish' : 'ring';
        this.render();
    }

    stop() {
        this.state = M.stopCalling(this.config, this.state);
        this.focusKey = 'finish';
        this.render();
    }

    /** Taker finish: write landedGlobal (landing only), sync, then close with finished true. */
    finishTaker() {
        if (!this.gameState.isActive || this.finished || !M.isOver(this.state)) return;
        this.finished = true;
        this.landed = M.isLanded(this.state);
        const name = this.params.landedGlobal;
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
