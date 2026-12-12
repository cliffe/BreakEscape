// Takeover clock (ca08 "The first hour"): the attacker scene of the shared `play` stage.
//
// The player sits in a stranger's chair, signed in as Hana, with one hour (14:52 to 15:52) and a list of
// things to do in her account. One action is taken at a time; the clock moves on by its minutes; Hana's
// side reacts. Then the seat flips: the player sees what Hana did, and chooses what Hana should have done
// (tell IT now, change the password and say nothing, let it go). Each choice plays the kept hour forward
// at once. The rules are in takeover-clock-model.js; this file only draws them. Every word comes from
// the scenario's play.params and goes in with textContent.
//
// Phases: hour -> end (the count; Go again / Take Hana's seat) -> seat (the opening "What Hana did"
// replay, three buttons, Continue after any press).
//
// Params (all authored in the scenario; see the validator's takeover-clock checks):
//   landedGlobal         from the play block. Written true when the hour ran its length (rule 7), else false.
//   responseGlobal       the global that records the first button pressed after the opening replay
//                        (default 'kit_ca08_response'); its value is 'tell' | 'password' | 'let'.
//   heading, closeLabel, hourHeading
//   hana { name, initials, avatar (optional: assets/characters/<key>_headshot.png; initials show without it), status{meeting, back, rang}, openingLine, lines{meeting, quiet, back, oneSign, ring} }
//   words { minutes, done, cutOff, struck, again, locked, tooLong, pips, backLog, hanaSees,
//           lockedRead (optional: the reason shown under an action that is locked until "read" is taken),
//           hiddenByRule (optional: prefix of the log row for an email sign the attacker's rule hid from Hana,
//           shown at the minute it would have landed; without it hidden signs leave no row) }
//   actions { read|rule|reply|reset|phone|copy|send: { label, log, sign? } }
//   end { ranLength, cutShort, realCases, again, take }
//   count { minutes, messages, systems, records, waysBack, rangAt, never }
//   replay { heading, prompt, noBlame (optional: a no-blame line shown above the seat replay and its tally),
//            fixedLine, hanaLabel, anchorPip, anchorNoPip, buttons{tell,password,let},
//            summaries{tell,password,let}, continue, lines{ring, signout, drop, back, still},
//            tallyLabels{minutes, actions, left, search, firstOut, deskKnew, never, yes, no},
//            leftBehind{rule|phone|payment|system|contacts|clients|search: {stamp, still}} }
//   revealMs             the gap between desk stamps (default 350; 0 shows them at once)
//   write(name, value)   test hook for the global writer
// Close (the X, or Esc) before Continue is a part-way close: finished false and no globals written.
// An hour in progress is not kept. An hour that has reached the end card is: the scene hands its action
// ids (at most seven) to params.onProgress, and the episode runner keeps them in its state. Reopened with
// params.hourProgress, the scene replays those ids through the model and returns to the end card with
// the same hour. A list the rules would not allow is ignored and the hour starts fresh. Go again passes
// null to drop the kept hour; Continue ends the stage, which clears it in the runner.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { writeGlobal } from '../../systems/global-writer.js';
import {
    ACTIONS, LEFT_BEHIND, MODES, clockText, createHour, offered, pick, summarise, replay, anchorOf, START, END, BACK
} from './takeover-clock-model.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
// An avatar is a plain assets/ image path; anything else (a scheme, a '..', a query) is not used.
const AVATAR_RE = /^assets\/[A-Za-z0-9_\-/]+\.png$/;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(className, text, onClick, scene) {
    const b = el('button', className, text);
    b.type = 'button';
    scene.addEventListener(b, 'click', (e) => { e.preventDefault?.(); onClick(); });
    return b;
}

export class TakeoverClockMinigame extends SocialOverlayScene {
    static framed = true;

    constructor(container, params) {
        super(container, { title: 'The first hour', ...(params || {}) });
        const p = this.params;
        this.hana = isObj(p.hana) ? p.hana : {};
        this.words = isObj(p.words) ? p.words : {};
        this.actionText = isObj(p.actions) ? p.actions : {};
        this.endText = isObj(p.end) ? p.end : {};
        this.countText = isObj(p.count) ? p.count : {};
        this.replayText = isObj(p.replay) ? p.replay : {};
        this.revealMs = Number.isFinite(p.revealMs) ? p.revealMs : 350;
        this.phase = 'hour';
        this.state = createHour();
        this.backShown = false;
        const kept = TakeoverClockMinigame.replayKept(p.hourProgress);
        if (kept) { this.state = kept; this.phase = 'end'; this.rows = this._hourRows(); }
        this.finished = false;
        this.pressed = [];           // modes pressed after the opening replay, in order
        this.shownMode = null;       // the replay on screen: 'opening' or a mode
        this._timers = [];
    }

    /** The finished hour a list of action ids makes, or null if the list is not a full, legal hour. */
    static replayKept(ids) {
        if (!Array.isArray(ids) || ids.length === 0 || ids.length > 7) return null;
        let s = createHour();
        for (const id of ids) {
            if (s.ended) return null;
            const next = pick(s, id);
            if (next === s) return null;
            s = next;
        }
        return s.ended ? s : null;
    }

    _progress(ids) {
        try { if (typeof this.params.onProgress === 'function') this.params.onProgress(ids); } catch (e) { console.error('[takeover-clock] could not keep the hour:', e); }
    }

    _w(key, fallback = '') { return isStr(this.words[key]) ? this.words[key] : fallback; }
    _a(id, key) { const a = this.actionText[id]; return isObj(a) && isStr(a[key]) ? a[key] : ''; }
    _lines(key) { const l = isObj(this.hana.lines) ? this.hana.lines : {}; return isStr(l[key]) ? l[key] : ''; }

    // ── lifecycle ──────────────────────────────────────────────────────────────

    init() {
        super.init();
        if (this.headerElement) this.headerElement.style.display = 'none';
        const root = el('div', 'epr-tc-root');
        root.setAttribute('role', 'region');
        root.setAttribute('aria-label', isStr(this.params.heading) ? this.params.heading : 'The first hour');
        const bar = el('div', 'epr-tc-bar');
        bar.appendChild(el('span', 'epr-tc-title', isStr(this.params.heading) ? this.params.heading : 'The first hour'));
        this.mountCloseControl(bar, isStr(this.params.closeLabel) ? this.params.closeLabel : 'Close');
        root.appendChild(bar);
        this.body = el('div', 'epr-tc-body');
        root.appendChild(this.body);
        this.root = root;
        this.gameContainer.appendChild(root);
        this._draw();
    }

    cleanup() {
        this._clearTimers();
        super.cleanup();
    }

    _clearTimers() {
        for (const t of this._timers) clearTimeout(t);
        this._timers = [];
    }

    // ── drawing: shared ────────────────────────────────────────────────────────

    _draw() {
        this._clearTimers();
        this.body.textContent = '';
        this.body.dataset.phase = this.phase;
        if (this.phase === 'hour') this._drawHour();
        else if (this.phase === 'end') this._drawEnd();
        else this._drawSeat();
    }

    _hanaPanel(statusText, lineText, pips) {
        const panel = el('section', 'epr-tc-hana');
        const initials = isStr(this.hana.initials) ? this.hana.initials : '';
        const badge = el('div', 'epr-tc-badge', initials);
        badge.setAttribute('aria-hidden', 'true');
        const avatar = this.hana.avatar;
        if (isStr(avatar) && AVATAR_RE.test(avatar)) {
            const img = document.createElement('img');
            img.className = 'epr-tc-avatar';
            img.alt = '';
            img.addEventListener('error', () => img.remove());   // the initials show underneath
            img.src = `/break_escape/${avatar}`;   // as person-chat resolves an assets/ path
            badge.appendChild(img);
        }
        panel.appendChild(badge);
        const info = el('div', 'epr-tc-hana-info');
        info.appendChild(el('div', 'epr-tc-hana-name', isStr(this.hana.name) ? this.hana.name : ''));
        info.appendChild(el('div', 'epr-tc-hana-status', statusText || ''));
        if (pips !== null) {
            const row = el('div', 'epr-tc-pips');
            row.dataset.pips = String(pips);
            row.setAttribute('role', 'img');
            row.setAttribute('aria-label', `${this._w('pips', 'Attention')}: ${pips} / 2`);
            row.appendChild(el('span', 'epr-tc-pips-label', this._w('pips', 'Attention')));
            for (let i = 0; i < 2; i++) row.appendChild(el('span', i < pips ? 'epr-tc-pip epr-tc-pip-full' : 'epr-tc-pip'));
            info.appendChild(row);
        }
        panel.appendChild(info);
        const line = el('p', 'epr-tc-hana-line', lineText || '');
        panel.appendChild(line);
        this.hanaLine = line;
        return panel;
    }

    // ── the hour ───────────────────────────────────────────────────────────────

    _hanaStatus() {
        const s = this.state;
        const st = isObj(this.hana.status) ? this.hana.status : {};
        if (s.ring !== null) return st.rang || '';
        return s.t < BACK ? (st.meeting || '') : (st.back || '');
    }

    _hanaLineNow() {
        const s = this.state;
        if (s.taken.length === 0) return isStr(this.hana.openingLine) ? this.hana.openingLine : '';
        if (s.ring !== null) return this._lines('ring');
        if (s.pips === 1) return this._lines('oneSign');
        if (s.t < BACK) return this._lines('meeting');
        return s.signs.some((x) => x.hidden) ? this._lines('quiet') : this._lines('back');
    }

    /** The log: every action taken, then each sign Hana saw, in time order. */
    _hourRows() {
        const s = this.state;
        const rows = [];
        for (const e of s.taken) {
            const cut = e.status === 'cutoff';
            rows.push({
                at: cut ? e.start : e.end, kind: cut ? 'cutoff' : 'action', id: e.id, order: 0,
                text: `${this._a(e.id, 'label')}${cut ? ` (${this._w('cutOff', 'cut off')})` : ''}`
            });
        }
        for (const x of s.signs) {
            if (x.seenAt === null) continue;
            rows.push({ at: x.seenAt, kind: 'sign', id: x.id, order: 1, text: `${this._w('hanaSees', 'Hana sees')}: ${this._a(x.id, 'sign')}` });
        }
        const hiddenWord = this.words.hiddenByRule;
        if (isStr(hiddenWord)) {
            for (const x of s.signs) {
                if (!x.hidden) continue;
                rows.push({ at: x.landed, kind: 'hidden', id: x.id, order: 1, text: `${hiddenWord}: ${this._a(x.id, 'sign')}` });
            }
        }
        if (this.backShown) rows.push({ at: BACK, kind: 'back', id: 'back', order: 0, text: this._w('backLog', '') });
        return rows.sort((a, b) => a.at - b.at || a.order - b.order);
    }

    _drawHour() {
        const s = this.state;
        const left = END - s.t;
        this.body.appendChild(this._hanaPanel(this._hanaStatus(), this._hanaLineNow(), s.pips));

        const clock = el('section', 'epr-tc-clock');
        const time = el('div', 'epr-tc-time', clockText(s.t));
        time.dataset.minute = String(s.t);
        clock.appendChild(time);
        const track = el('div', 'epr-tc-track');
        track.setAttribute('role', 'img');
        track.setAttribute('aria-label', `${clockText(START)} - ${clockText(END)}`);
        const fill = el('div', 'epr-tc-fill');
        fill.style.width = `${Math.round(((s.t - START) / (END - START)) * 100)}%`;
        track.appendChild(fill);
        clock.appendChild(track);
        clock.appendChild(el('div', 'epr-tc-left', `${left} ${this._w('minutes', 'min')}`));
        this.body.appendChild(clock);

        const log = el('ol', 'epr-tc-log');
        log.setAttribute('aria-live', 'polite');
        for (const r of this._hourRows()) {
            const li = el('li', `epr-tc-row epr-tc-row-${r.kind}`);
            li.dataset.row = `${r.kind}:${r.id}`;
            li.appendChild(el('span', 'epr-tc-at', clockText(r.at)));
            li.appendChild(el('span', 'epr-tc-text', r.text));
            if (r.kind === 'action' && this._a(r.id, 'log')) li.appendChild(el('span', 'epr-tc-note', this._a(r.id, 'log')));
            log.appendChild(li);
        }
        this.body.appendChild(log);
        this.log = log;

        const list = el('div', 'epr-tc-actions');
        const open = new Set(offered(s));
        const locked = (a) => a.unlock && !s.taken.some((e) => e.id === a.unlock && e.status === 'done');
        for (const a of ACTIONS) {
            const taken = s.taken.find((e) => e.id === a.id);
            const b = button('epr-tc-action', '', () => this._take(a.id), this);
            b.dataset.action = a.id;
            b.appendChild(el('span', 'epr-tc-action-label', this._a(a.id, 'label')));
            b.appendChild(el('span', 'epr-tc-action-cost', `${a.minutes} ${this._w('minutes', 'min')}`));
            if (taken) {
                b.disabled = true;
                b.appendChild(el('span', 'epr-tc-action-state', taken.status === 'cutoff' ? this._w('cutOff', 'cut off') : this._w('done', 'done')));
            } else if (!open.has(a.id)) {
                b.disabled = true;
                const isLocked = locked(a);
                b.appendChild(el('span', 'epr-tc-action-state', isLocked ? this._w('locked', 'locked') : this._w('tooLong', 'too long')));
                if (isLocked && isStr(this.words.lockedRead)) b.appendChild(el('span', 'epr-tc-action-why', this.words.lockedRead));
            }
            list.appendChild(b);
        }
        this.body.appendChild(list);
        this.actionList = list;
    }

    _take(id) {
        if (this.phase !== 'hour' || !this.gameState?.isActive) return;
        const next = pick(this.state, id);
        if (next === this.state) return;
        const crossed = !this.state.backDone && next.backDone && next.t >= BACK;
        this.state = next;
        if (crossed) this.backShown = true;
        if (next.ended) { this.phase = 'end'; this.rows = this._hourRows(); this._progress(next.taken.map((e) => e.id)); }
        this._draw();
        if (this.phase === 'hour') this.actionList?.querySelector('button:not([disabled])')?.focus?.({ preventScroll: true });
    }

    // ── the end screen ─────────────────────────────────────────────────────────

    _countList(sum) {
        const t = this.countText;
        const list = el('ul', 'epr-tc-count');
        const add = (key, value) => {
            const li = el('li', 'epr-tc-count-row');
            li.dataset.count = key;
            li.appendChild(el('span', 'epr-tc-count-label', isStr(t[key]) ? t[key] : key));
            li.appendChild(el('span', 'epr-tc-count-value', String(value)));
            list.appendChild(li);
        };
        add('minutes', sum.minutes);
        add('messages', sum.messages);
        add('systems', sum.systems);
        add('records', sum.records);
        add('waysBack', sum.waysBack);
        add('rangAt', sum.rangAt === null ? (isStr(t.never) ? t.never : '-') : clockText(sum.rangAt));
        return list;
    }

    _drawEnd() {
        const sum = summarise(this.state);
        const e = this.endText;
        const panel = el('section', 'epr-tc-end');
        panel.dataset.ranLength = String(sum.ranLength);
        panel.appendChild(el('h2', 'epr-tc-end-heading', sum.ranLength ? (e.ranLength || '') : (e.cutShort || '')));
        panel.appendChild(this._countList(sum));
        if (isStr(e.realCases)) panel.appendChild(el('p', 'epr-tc-real', e.realCases));
        const row = el('div', 'epr-tc-controls');
        const again = button('epr-tc-again', e.again || '', () => this._again(), this);
        const take = button('epr-tc-take', e.take || '', () => this._takeSeat(), this);
        row.append(again, take);
        panel.appendChild(row);
        this.body.appendChild(panel);
        take.focus?.({ preventScroll: true });
    }

    _again() {
        if (this.phase !== 'end') return;
        this._progress(null);
        this.state = createHour();
        this.backShown = false;
        this.phase = 'hour';
        this._draw();
    }

    _takeSeat() {
        if (this.phase !== 'end') return;
        this.phase = 'seat';
        this.shownMode = 'opening';
        this.pressed = [];
        this._draw();
    }

    // ── the seat: Hana's choice ────────────────────────────────────────────────

    /** What Hana did in the player's hour: rang at the anchor ('tell') or did not ('let'). */
    hanaMode() {
        const s = this.state;
        return s.ring !== null && s.ring === anchorOf(s) ? 'tell' : 'let';
    }

    _drawSeat() {
        const r = this.replayText;
        const mode = this.shownMode === 'opening' ? this.hanaMode() : this.shownMode;
        const result = replay(this.state, mode);
        const wrap = el('section', 'epr-tc-seat');
        wrap.dataset.shown = this.shownMode;
        wrap.appendChild(el('h2', 'epr-tc-seat-heading', this.shownMode === 'opening' ? (r.heading || '') : (r.buttons?.[mode] || '')));
        if (isStr(r.noBlame)) wrap.appendChild(el('p', 'epr-tc-noblame', r.noBlame));
        if (this.shownMode === 'opening') wrap.appendChild(el('p', 'epr-tc-prompt', r.prompt || ''));

        const log = el('ol', 'epr-tc-log epr-tc-replay-log');
        log.setAttribute('aria-live', 'polite');
        wrap.appendChild(log);
        const tail = el('div', 'epr-tc-tail');
        wrap.appendChild(tail);
        wrap.appendChild(el('p', 'epr-tc-fixed', r.fixedLine || ''));

        const row = el('div', 'epr-tc-choices');
        for (const m of MODES) {
            const b = button('epr-tc-choice', r.buttons?.[m] || '', () => this._choose(m), this);
            b.dataset.mode = m;
            if (m === this.hanaMode()) b.appendChild(el('span', 'epr-tc-hana-tag', r.hanaLabel || ''));
            if (this.shownMode === m) b.setAttribute('aria-pressed', 'true');
            row.appendChild(b);
        }
        wrap.appendChild(row);
        if (this.pressed.length > 0) {
            wrap.appendChild(button('epr-tc-continue', r.continue || '', () => this._continue(), this));
        }
        this.body.appendChild(wrap);
        this._playReplay(result, mode, log, tail);
    }

    _replayRows(result) {
        const r = this.replayText;
        const lines = isObj(r.lines) ? r.lines : {};
        const rows = [];
        const noPip = this.state.anchor === null;
        rows.push({ at: result.anchor, kind: 'anchor', order: -1, text: noPip ? (r.anchorNoPip || '') : (r.anchorPip || '') });
        for (const e of result.entries) {
            const word = e.status === 'cutoff' ? this._w('cutOff', 'cut off')
                : e.status === 'struck' ? this._w('struck', 'no longer happens') : '';
            const again = e.again ? ` (${this._w('again', 'again')})` : '';
            rows.push({
                at: (e.status === 'cutoff' || e.status === 'struck') ? e.start : e.end, kind: e.status, order: 0, id: e.id,
                text: `${this._a(e.id, 'label')}${again}${word ? ` (${word})` : ''}`
            });
        }
        for (const ev of result.events) {
            rows.push({ at: ev.at, kind: `event-${ev.type}`, order: 1, text: lines[ev.type] || '' });
        }
        return rows.sort((a, b) => a.at - b.at || a.order - b.order);
    }

    /** Draw the replay rows, then the desk stamps one at a time, then the sentence and the count. */
    _playReplay(result, mode, log, tail) {
        const r = this.replayText;
        for (const row of this._replayRows(result)) {
            const li = el('li', `epr-tc-row epr-tc-row-${row.kind}`);
            if (row.id) li.dataset.row = `${row.kind}:${row.id}`;
            li.appendChild(el('span', 'epr-tc-at', clockText(row.at)));
            li.appendChild(el('span', 'epr-tc-text', row.text));
            log.appendChild(li);
        }
        const standing = result.entries.filter((e) => e.status === 'done').map((e) => e.id);
        const lb = isObj(r.leftBehind) ? r.leftBehind : {};
        const stamps = LEFT_BEHIND.filter((l) => standing.includes(l.action)).map((l) => {
            const copy = isObj(lb[l.id]) ? lb[l.id] : {};
            const rungDesk = result.desk;
            return { id: l.id, kind: rungDesk ? 'stamp' : 'still', text: (rungDesk ? copy.stamp : copy.still) || '' };
        });
        const search = isObj(lb.search) ? lb.search : {};
        const searchText = result.desk ? search.stamp : search.still;
        if (isStr(searchText)) stamps.push({ id: 'search', kind: result.desk ? 'stamp' : 'still', text: searchText });
        const stampList = el('ul', 'epr-tc-stamps');
        tail.appendChild(stampList);
        const finish = () => {
            const s = r.summaries?.[mode];
            tail.appendChild(el('p', 'epr-tc-summary', isStr(s) ? s : ''));
            tail.appendChild(this._tallyList(result.tally));
        };
        const reveal = (i) => {
            if (i >= stamps.length) { finish(); return; }
            const st = stamps[i];
            const li = el('li', `epr-tc-stamp epr-tc-stamp-${st.kind}`, st.text);
            li.dataset.stamp = st.id;
            stampList.appendChild(li);
            if (this.revealMs > 0) this._timers.push(setTimeout(() => reveal(i + 1), this.revealMs));
            else reveal(i + 1);
        };
        reveal(0);
    }

    _tallyList(t) {
        const l = isObj(this.replayText.tallyLabels) ? this.replayText.tallyLabels : {};
        const never = isStr(l.never) ? l.never : '-';
        const list = el('ul', 'epr-tc-count epr-tc-tally');
        const add = (key, value) => {
            const li = el('li', 'epr-tc-count-row');
            li.dataset.tally = key;
            li.appendChild(el('span', 'epr-tc-count-label', isStr(l[key]) ? l[key] : key));
            li.appendChild(el('span', 'epr-tc-count-value', String(value)));
            list.appendChild(li);
        };
        add('minutes', t.minutes);
        add('actions', t.actions.length);
        add('left', t.left.length);
        add('search', t.searching ? (l.yes || '') : (l.no || ''));
        add('firstOut', t.firstOut === null ? never : clockText(t.firstOut));
        add('deskKnew', t.deskKnew === null ? never : clockText(t.deskKnew));
        return list;
    }

    _choose(mode) {
        if (this.phase !== 'seat' || !MODES.includes(mode)) return;
        this.pressed.push(mode);
        this.shownMode = mode;
        this._draw();
    }

    // ── finishing ──────────────────────────────────────────────────────────────

    _write(name, value) {
        if (typeof this.params.write === 'function') this.params.write(name, value);
        else writeGlobal(name, value, { openChat: false });
    }

    _continue() {
        if (this.phase !== 'seat' || this.pressed.length === 0 || this.finished || !this.gameState?.isActive) return;
        this.finished = true;
        const landed = summarise(this.state).ranLength;
        try {
            if (isStr(this.params.landedGlobal)) this._write(this.params.landedGlobal, landed);
            const responseGlobal = isStr(this.params.responseGlobal) ? this.params.responseGlobal : 'kit_ca08_response';
            this._write(responseGlobal, this.pressed[0]);
            if (typeof window !== 'undefined') window.stateSync?.sync?.();
        } catch (e) {
            console.error('[takeover-clock] could not write the globals:', e);
        }
        this.close();
    }

    closeResult() {
        return { finished: this.finished };
    }

    getTestState() {
        const sum = summarise(this.state);
        return {
            ...super.getTestState(),
            takeoverClock: {
                phase: this.phase, minute: this.state.t, pips: this.state.pips, taken: this.state.taken.map((e) => e.id),
                ranLength: sum.ranLength, shown: this.shownMode, pressed: this.pressed.slice(), finished: this.finished
            }
        };
    }
}

export default TakeoverClockMinigame;
