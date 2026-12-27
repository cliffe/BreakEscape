/**
 * OpsLogMinigame: the viewer for an in-game log terminal (object type ops_log_terminal).
 * Plan: docs/achitechture/OPS_LOG_ROWS_PLAN.md 5.2, 6, 7.
 *
 * Reads GET /log_rows through ApiClient.logRows(objectId, { rev, signal, foothold|from }) and
 * shows the rows the server built. Every cell goes in through textContent; no row is ever
 * tinted or marked before a right flag. A reader with an anomaly (minigameData.anomaly.rowId)
 * offers a flag control on the selected row's detail: FLAG, then CONFIRM or CANCEL. The flag is
 * checked here, best effort, as log-filter checks its own: the picked row's id against
 * anomaly.rowId, then flagActions and completionActions run once through the same
 * global-setting path (its _executeActions). "Already flagged" is read from the action's global
 * (the first set_global true of flagActions, else of completionActions), which the normal sync
 * saves, so a reopened terminal after a reload shows it with no state of its own (L2b).
 *
 * The reader's id is sprite.scenarioData.id (never sprite.objectId, which is a throwaway when
 * the terminal is opened from a desktop). The route the screen was reached by arrives as
 * sprite.sourceRoute ({ foothold } or { from }).
 */

import { MinigameScene } from '../framework/base-minigame.js';
import { ApiClient } from '../../api-client.js';
import {
    COLUMNS, TIME_RANGES, EMPTY_FILTERS, buildFilterOptions, applyFilters, cellText,
    countText, detailFields, cleanRows, pruneFilters, sortRowsByTime
} from './ops-log-rows.js';

// Stylesheet: the page links it with a version stamp (show.html.erb, id ops-log-css); this is
// only the fallback for a page that does not
if (typeof document !== 'undefined' && document.head && !document.getElementById('ops-log-css')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/break_escape/css/ops-log-minigame.css';
    link.id = 'ops-log-css';
    document.head.appendChild(link);
}

// Last answer per reader and route, so a reopen sends its rev and an unchanged answer keeps the rows
const answerCache = new Map();
// Reader keys whose "rows were served" POST the server accepted this page load (personal quests, slice 2).
const notedReads = new Set();
const FLAG_LABEL = 'FLAG AS ANOMALY';
const BURN_GLOBAL_PREFIX = 'ops_flag_burned:';
// Generic on purpose: a scenario that wants its own wording (or a spoken line) sets burnMessage
const DEFAULT_BURN_MESSAGE = 'Flagging is locked after a wrong flag.';
const DEFAULT_FLAGGED_NOTE = 'FLAGGED';
// Added under the default note when the flag completes a task. A flag does nothing but the reader's
// set_global and complete_task actions, so this claims no more than that (no casebook entry is written).
const FLAG_TASK_NOTE = 'The flag marked a task done. See your objectives.';
// Shown on the confirm step only when burnOnWrongFlag is on; a free-retry log keeps its plain prompt
const BURN_WARNING = 'One try: a wrong flag locks this log.';
// "Tap" or "Click": the touch check dusting-game.js words its prompts by (no fine pointer)
function pressVerb() {
    const mm = window.matchMedia;
    return !!mm && !mm.call(window, '(any-pointer: fine)').matches ? 'Tap' : 'Click';
}
// A row the player's own sign-in wrote (own: true, only from a source with markOwnRows). The server sets
// the mark from the recorded attempt; the viewer never decides it. Flagging one costs nothing.
const OWN_TAG = 'YOU';
const OWN_ROW_NOTE = 'This is your own sign-in attempt.';
const OWN_FLAG_NOTE = "That's your own sign-in. Flagging it costs nothing.";
export function clearOpsLogCache() { answerCache.clear(); }

// R1-O1: on by default (owner, 3 Dec): any log with a flag target shows the cue unless flagCue: false.
// An authored instructionText is its own cue. Flip this one constant to false to make it opt-in again.
const DEFAULT_FLAG_CUE = true;

export class OpsLogMinigame extends MinigameScene {
    static consoleWindow = true;
    static consoleWindowFill = true;

    consoleTitle() {
        return this._frameTitle;
    }

    constructor(container, params) {
        super(container, params);
        const sd = params?.sprite?.scenarioData || {};
        this._objectId = typeof sd.id === 'string' ? sd.id : '';
        this._frameTitle = sd.name || params?.title || 'Log terminal';
        const route = params?.sprite?.sourceRoute;
        this._route = route && typeof route === 'object' ? route : null;
        const data = sd.minigameData && typeof sd.minigameData === 'object' ? sd.minigameData : {};
        // Rows are shown in the server's order unless the reader asks for time order (rows are matched by id either way)
        this._sortByTime = data.sortByTime === true;
        this._flaggable = !!data.anomaly && typeof data.anomaly === 'object';
        this._anomalyId = this._flaggable && typeof data.anomaly.rowId === 'string' ? data.anomaly.rowId : null;
        this._flagActions = Array.isArray(data.flagActions) ? data.flagActions : [];
        this._completionActions = Array.isArray(data.completionActions) ? data.completionActions : [];
        const doneAction = [...this._flagActions, ...this._completionActions]
            .find(a => a && a.type === 'set_global' && typeof a.key === 'string' && a.value === true);
        this._doneGlobal = doneAction ? doneAction.key : null;
        // R1-O1: the flag-step cue is on by default; flagCue: false opts out; an authored instructionText always shows
        this._cueText = typeof data.instructionText === 'string' && data.instructionText.trim() ? data.instructionText.trim() : '';
        this._flagCue = this._flaggable && (this._cueText !== '' || (typeof data.flagCue === 'boolean' ? data.flagCue : DEFAULT_FLAG_CUE));
        this._flagLabel = typeof data.flagActionLabel === 'string' && data.flagActionLabel.trim() && data.flagActionLabel.length <= 40
            ? data.flagActionLabel.trim() : FLAG_LABEL;
        // Opt-in burn: with burnOnWrongFlag a wrong CONFIRM locks this log's flag for good. One boolean
        // global per log source (ops_flag_burned:<sourceId>) keeps it through a reload; it needs the source id.
        const sourceId = typeof data.logSource === 'string' ? data.logSource.trim() : '';
        // Without an anomaly row id there is no right answer to judge, so a flag could only ever burn: no burn then.
        this._burnKey = this._flaggable && this._anomalyId && data.burnOnWrongFlag === true && sourceId ? `${BURN_GLOBAL_PREFIX}${sourceId}` : null;
        this._burnMessage = typeof data.burnMessage === 'string' && data.burnMessage.trim() && data.burnMessage.length <= 160
            ? data.burnMessage.trim() : DEFAULT_BURN_MESSAGE;
        // Optional wording for the note shown once the anomaly row is flagged; the default stays 'FLAGGED'.
        this._flaggedNote = typeof data.flaggedNote === 'string' && data.flaggedNote.trim() && data.flaggedNote.length <= 160
            ? data.flaggedNote.trim() : DEFAULT_FLAGGED_NOTE;
        // Optional wording added to 'NOT THIS ONE' after a wrong pick on a free-retry log, by whether the picked row
        // names an identity. A burn log keeps its burn message, so the notes are not read for it.
        const wrong = data.burnOnWrongFlag !== true && data.wrongNotes && typeof data.wrongNotes === 'object' ? data.wrongNotes : {};
        const wrongNote = (v) => (typeof v === 'string' && v.trim() && v.trim().length <= 200 ? v.trim() : '');
        this._wrongNotes = { named: wrongNote(wrong.named), unnamed: wrongNote(wrong.unnamed) };
        this._burned = !!this._burnKey && window.gameState?.globalVariables?.[this._burnKey] === true;
        this._flagState = 'idle';         // 'idle' | 'confirm' | 'wrong' | 'own'
        this._flaggedId = null;           // the anomaly's row, set only by a right flag or a set done-global
        // A reopen after a reload: the action's global is already true, so the flag is done
        if (this._flaggable && this._anomalyId && this._doneGlobal && window.gameState?.globalVariables?.[this._doneGlobal] === true) {
            this._flaggedId = this._anomalyId;
            // Only the task entries run again (a no-op for a done task), so a task whose request once failed still completes
            for (const action of [...this._flagActions, ...this._completionActions]) {
                if (action && action.type === 'complete_task') window.objectivesManager?.completeTask(action.taskId);
            }
        }
        this._closed = false;
        this._cacheKey = `${this._objectId}|${this._route?.foothold || ''}|${this._route?.from || ''}|${this._route?.relay === true ? 'relay' : ''}`;

        this._state = 'loading';          // 'loading' | 'ready' | 'denied' | 'nosignal'
        this._note = '';                  // a failed refresh that was not a refusal (rows stay held)
        this._rowEls = new Map();         // row id -> its tr, for the visible rows
        this._rowOrder = [];              // the visible rows' ids, in order (roving tabindex)
        this._selects = {};               // filter key -> its control, built once
        this._optionSig = {};
        this._rows = [];
        this._title = '';
        this._rev = null;
        this._filters = { ...EMPTY_FILTERS };
        this._selectedId = null;
        this._epoch = 0;
        this._abort = null;
        this._dom = {};
        this._eventSubs = [];             // { event, handler } pairs, taken off in cleanup()
    }

    // Lifecycle

    start() {
        super.start();
        this._renderLayout();
        const cached = answerCache.get(this._cacheKey);
        if (cached) {
            this._rows = cached.rows;
            this._title = cached.title;
            this._rev = cached.rev;
            if (cached.flaggedId) this._flaggedId = cached.flaggedId;
            this._state = 'ready';
        }
        this._render();
        this._load();
        // An authored event row (PLAN_V) was written while the reader is open: fetch again. _load drops an
        // older fetch itself and leaves an unchanged list, the focus and an armed CONFIRM alone.
        const onRows = () => { if (!this._closed) this._load(); };
        window.eventDispatcher?.on?.('ops_log_rows_changed', onRows);
        this._eventSubs.push({ event: 'ops_log_rows_changed', handler: onRows });
    }

    cleanup() {
        this._closed = true;
        this._eventSubs.forEach(sub => window.eventDispatcher?.off?.(sub.event, sub.handler));
        this._eventSubs = [];
        this._epoch += 1;
        this.gameContainer?.__routeInfoOff?.(); // J3 R1 M2: end the live route-line watch
        if (this._abort) { try { this._abort.abort(); } catch (e) { /* ignore */ } }
        super.cleanup();
    }

    get _clock() { return window.gameClock || null; }

    // Fetching

    async _load() {
        if (!this._objectId) { this._deny(); return; }
        const epoch = ++this._epoch;
        if (this._abort) { try { this._abort.abort(); } catch (e) { /* ignore */ } }
        this._abort = typeof AbortController === 'function' ? new AbortController() : null;
        let answer;
        try {
            answer = await ApiClient.logRows(this._objectId, {
                rev: this._rev || undefined,
                signal: this._abort ? this._abort.signal : undefined,
                ...(this._route || {})
            });
        } catch (err) {
            if (epoch !== this._epoch) return;      // a newer fetch or a close
            // Only a refusal reads NO ACCESS; a dropped connection or a server fault keeps what is held
            if ([400, 403, 404].includes(err && err.status)) { this._deny(); return; }
            this._note = 'NO SIGNAL - REFRESH';
            if (this._state !== 'ready') this._state = 'nosignal';
            this._render();
            return;
        }
        if (epoch !== this._epoch) return;          // a stale answer never overwrites a newer one
        if (!answer || typeof answer !== 'object') { this._deny(); return; }
        if (answer.unchanged === true && this._state === 'ready') {
            // Nothing changed: the list, its scroll position and the focus are left alone
            this._rev = answer.rev || this._rev;
            this._noteRead();   // a first POST that was dropped is tried again on the next open
            if (this._note) { this._note = ''; this._renderStatus(); }
            return;
        } else if (Array.isArray(answer.rows)) {
            const served = cleanRows(answer.rows);
            this._rows = this._sortByTime ? sortRowsByTime(served, this._clock) : served;
            this._title = typeof answer.title === 'string' ? answer.title : '';
            this._rev = typeof answer.rev === 'string' ? answer.rev : null;
            this._state = 'ready';
            this._note = '';
            this._cacheAnswer();
            this._noteRead();
            if (this._selectedId && !this._rows.some(r => r.id === this._selectedId)) this._selectedId = null;
            // A filter whose value left the list is cleared (its select then reads ALL)
            pruneFilters(this._filters, this._rows);
        } else {
            this._deny();
            return;
        }
        this._render();
    }

    // Posts the "rows were served" record once per reader and route per page load, after the first rows
    // land (personal quests, slice 2). Only a scenario that declares social.trackLogReads (or a topicClues case) sends
    // it, so a scenario without either posts nothing. Fire and forget: the reader is marked done only when the server
    // accepted it, so a refused or dropped POST is tried again the next time rows arrive. A refusal
    // changes nothing on screen.
    _noteRead() {
        if (!this._objectId || notedReads.has(this._cacheKey) || this._readInFlight) return;
        if (typeof ApiClient.logRead !== 'function') return;
        const social = typeof window !== 'undefined' ? window.gameScenario?.social : null;
        // Clues by topic: a reader's clues are earned on the server when its log is read, so such a case always posts
        const topicClues = social?.deduction?.topicClues;
        if (!(social?.trackLogReads === true || (topicClues && typeof topicClues === 'object'))) return;
        this._readInFlight = true;
        let sent;
        try {
            sent = ApiClient.logRead(this._objectId, { ...(this._route || {}) });
        } catch (e) { this._readInFlight = false; return; }
        Promise.resolve(sent).then(
            (answer) => {
                notedReads.add(this._cacheKey);
                this._readInFlight = false;
                if (answer && typeof answer === 'object') {
                    try { window.stateSync?.applyServerWrites?.(answer); } catch (e) { /* the next sync carries them */ }
                    if (answer.facts && typeof answer.facts === 'object') window.deductionRuntime?.grantReadFacts?.(answer.facts, answer.place);
                }
            },
            () => { this._readInFlight = false; }
        );
    }

    _cacheAnswer() {
        answerCache.set(this._cacheKey, { rows: this._rows, title: this._title, rev: this._rev, flaggedId: this._flaggedId });
    }

    _deny() {
        this._note = '';
        answerCache.delete(this._cacheKey);
        this._rows = [];
        this._title = '';
        this._rev = null;
        this._selectedId = null;
        this._flagState = 'idle';
        this._state = 'denied';
        this._render();
    }

    // Layout

    _el(tag, cls, attrs) {
        const el = document.createElement(tag);
        if (cls) for (const c of cls.split(' ')) if (c) el.classList.add(c);
        if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
        return el;
    }

    _renderLayout() {
        if (this.headerElement) this.headerElement.style.display = 'none';
        const c = this.gameContainer;
        c.innerHTML = '';
        const wrap = this._el('div', 'ol-wrapper', { 'data-ops-log': 'viewer' });
        // A route object's preview, or its held line (MCI J A): plain text, passed in by the starter
        const info = this._el('div', 'ol-info', { 'data-ops-log': 'route-info', 'data-route-info': '' });
        info.textContent = typeof this.params?.routeInfo === 'string' ? this.params.routeInfo : '';
        this.params?.routeInfoBind?.(c);
        const caption = this._el('div', 'ol-caption', { 'data-ops-log': 'caption' });
        const filters = this._el('div', 'ol-filters', { 'data-ops-log': 'filters' });
        const tableWrap = this._el('div', 'ol-table-wrap pixel-scroll', { 'data-ops-log': 'table-wrap' });
        const detail = this._el('div', 'ol-detail', { 'data-ops-log': 'detail' });
        // The status bar is built once: the REFRESH button keeps its focus across a refresh
        const status = this._el('div', 'ol-status', { 'data-ops-log': 'status' });
        const count = this._el('span', 'ol-count', { 'data-ops-log': 'count' });
        const btn = this._el('button', 'ol-btn', { type: 'button', 'data-action': 'refresh' });
        btn.textContent = 'REFRESH';
        btn.addEventListener('click', () => this._load());
        status.appendChild(count);
        // A log with a flag target says what the step is, without saying which row. Built only when the cue applies,
        // so a log without a flag target or with flagCue: false keeps exactly the DOM it had (playtests A and C)
        if (this._flagCue) {
            const cue = this._el('span', 'ol-instruction', { 'data-ops-log': 'instruction' });
            this._dom.instruction = cue;
            status.appendChild(cue);
        }
        status.appendChild(btn);
        // One persistent live region for the flag notes: built once and only its text changes, so a screen reader hears
        // each new message once (a note rebuilt on every render, or on every filter keystroke, was not a live change)
        const live = this._el('div', 'ol-live', { 'data-ops-log': 'live', role: 'status', 'aria-live': 'polite' });
        for (const n of [info, caption, filters, tableWrap, detail, status, live]) wrap.appendChild(n);
        c.appendChild(wrap);
        Object.assign(this._dom, { wrap, caption, filters, tableWrap, detail, status, count, live });
    }

    _render() {
        const d = this._dom;
        if (!d.wrap) return;
        d.caption.textContent = this._state === 'ready' ? (this._title || '') : '';
        this._renderFilters();
        this._renderTable();
        this._renderDetail();
        this._renderStatus();
    }

    _afterFilter() { this._renderTable(); this._renderDetail(); this._renderStatus(); }

    // The filter controls are made once; a new answer only refreshes the options of the three
    // selects, so a focused control keeps its focus
    _renderFilters() {
        const host = this._dom.filters;
        if (this._state !== 'ready') {
            host.textContent = '';
            this._selects = {};
            this._optionSig = {};
            return;
        }
        if (!this._selects.time) this._buildFilters(host);
        const opts = buildFilterOptions(this._rows);
        for (const key of ['event', 'where', 'result']) this._syncOptions(key, opts[key]);
    }

    _labelled(label, control) {
        const wrap = this._el('label', 'ol-filter');
        const name = this._el('span', 'ol-filter-label');
        name.textContent = label;
        wrap.appendChild(name);
        wrap.appendChild(control);
        return wrap;
    }

    _buildFilters(host) {
        host.textContent = '';
        const select = (key, label) => {
            const sel = this._el('select', 'ol-filter-input', { 'data-filter': key, 'aria-label': `Filter by ${label}` });
            sel.addEventListener('change', () => { this._filters[key] = sel.value; this._afterFilter(); });
            this._selects[key] = sel;
            return this._labelled(label, sel);
        };
        host.appendChild(select('time', 'TIME'));
        const all = this._el('option');
        all.value = '';
        all.textContent = 'ALL';
        this._selects.time.appendChild(all);
        for (const r of TIME_RANGES) {
            const o = this._el('option');
            o.value = r.id;
            o.textContent = r.label;
            this._selects.time.appendChild(o);
        }
        this._selects.time.value = this._filters.time;
        host.appendChild(select('event', 'EVENT'));
        const input = this._el('input', 'ol-filter-input', { 'data-filter': 'as', type: 'text', maxlength: '32', 'aria-label': 'Filter by IDENTITY' });
        input.value = this._filters.as;
        input.addEventListener('input', () => { this._filters.as = input.value; this._afterFilter(); });
        host.appendChild(this._labelled('IDENTITY', input));
        host.appendChild(select('where', 'LOCATION'));
        host.appendChild(select('result', 'RESULT'));
    }

    _syncOptions(key, values) {
        const sel = this._selects[key];
        const sig = values.join('\u0001');
        if (this._optionSig[key] !== sig) {
            this._optionSig[key] = sig;
            sel.textContent = '';
            const all = this._el('option');
            all.value = '';
            all.textContent = 'ALL';
            sel.appendChild(all);
            for (const v of values) {
                const o = this._el('option');
                o.value = v;
                o.textContent = v;
                sel.appendChild(o);
            }
        }
        sel.value = this._filters[key];
    }

    _visibleRows() {
        return applyFilters(this._rows, this._filters, this._clock);
    }

    _focusedRowId() {
        const ae = typeof document !== 'undefined' ? document.activeElement : null;
        return ae && typeof ae.getAttribute === 'function' ? ae.getAttribute('data-row-id') : null;
    }

    // The table frame is made once; only its body is replaced, and the scroll position and the
    // focused row are put back
    _renderTable() {
        const host = this._dom.tableWrap;
        const scrollTop = host.scrollTop || 0;
        const focusId = this._focusedRowId();
        if (!this._tbody) {
            const table = this._el('table', 'ol-table', { 'data-ops-log': 'table', role: 'grid' });
            const thead = this._el('thead');
            const hr = this._el('tr', null, { role: 'row' });
            for (const col of COLUMNS) {
                const th = this._el('th', 'ol-th', { 'data-col': col.key, scope: 'col', role: 'columnheader' });
                th.textContent = col.label;
                hr.appendChild(th);
            }
            thead.appendChild(hr);
            table.appendChild(thead);
            this._tbody = this._el('tbody');
            table.appendChild(this._tbody);
            host.textContent = '';
            host.appendChild(table);
        }
        const tbody = this._tbody;
        tbody.textContent = '';
        this._rowEls = new Map();
        this._rowOrder = [];
        if (this._state !== 'ready') {
            const word = this._state === 'denied' ? 'NO ACCESS' : (this._state === 'nosignal' ? 'NO SIGNAL - REFRESH' : 'LOADING');
            tbody.appendChild(this._messageRow(word, this._state));
        } else {
            const rows = this._visibleRows();
            if (rows.length === 0) tbody.appendChild(this._messageRow(this._rows.length ? 'NO MATCHING ROWS' : 'NO ROWS', 'empty'));
            for (const row of rows) tbody.appendChild(this._rowEl(row));
            this._setTabStop(this._rowEls.get(this._selectedId) || this._rowEls.get(this._rowOrder[0]));
        }
        host.scrollTop = scrollTop;
        const back = focusId ? this._rowEls.get(focusId) : null;
        if (back && typeof back.focus === 'function') back.focus();
    }

    _messageRow(message, kind) {
        const tr = this._el('tr', 'ol-row ol-message', { 'data-state': kind, role: 'row' });
        const td = this._el('td', 'ol-cell ol-message-cell', { colspan: String(COLUMNS.length), role: 'gridcell' });
        td.textContent = message;
        tr.appendChild(td);
        return tr;
    }

    _rowEl(row) {
        const selected = row.id === this._selectedId;
        const flagged = row.id === this._flaggedId;
        const own = row.own === true;
        const tr = this._el('tr', `ol-row${selected ? ' ol-row-selected' : ''}${flagged ? ' ol-row-flagged' : ''}${own ? ' ol-row-own' : ''}`, {
            'data-row-id': row.id,
            ...(flagged ? { 'data-flagged': 'true' } : {}),
            ...(own ? { 'data-own': 'true' } : {}),
            role: 'row',
            tabindex: '-1',
            'aria-selected': selected ? 'true' : 'false'
        });
        for (const col of COLUMNS) {
            const td = this._el('td', 'ol-cell', { 'data-col': col.key, role: 'gridcell' });
            const text = cellText(row, col.key, this._clock);
            const tagged = own && col.key === 'as';
            // The space keeps the name and the tag two words for a screen reader.
            td.textContent = tagged ? `${text} ` : text;
            if (tagged) {
                const tag = this._el('span', 'ol-own-tag', { 'data-ops-log': 'own-tag' });
                tag.textContent = OWN_TAG;
                td.appendChild(tag);
            }
            tr.appendChild(td);
        }
        this._rowEls.set(row.id, tr);
        this._rowOrder.push(row.id);
        const pick = () => this._select(row.id);
        tr.addEventListener('click', pick);
        tr.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                pick();
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                const at = this._rowOrder.indexOf(row.id) + (e.key === 'ArrowDown' ? 1 : -1);
                const next = this._rowEls.get(this._rowOrder[at]);
                if (next) { this._setTabStop(next); if (typeof next.focus === 'function') next.focus(); }
            }
        });
        return tr;
    }

    // One row is in the tab order (roving tabindex), so REFRESH is one Tab past the table
    _setTabStop(tr) {
        for (const el of this._rowEls.values()) el.setAttribute('tabindex', el === tr ? '0' : '-1');
    }

    _mark(tr, on) {
        if (!tr) return;
        if (on) tr.classList.add('ol-row-selected'); else tr.classList.remove('ol-row-selected');
        tr.setAttribute('aria-selected', on ? 'true' : 'false');
    }

    // A click or Enter moves the mark between the two existing rows; the table is not rebuilt
    _select(id) {
        this._mark(this._rowEls.get(this._selectedId), false);
        if (id !== this._selectedId) this._flagState = 'idle';
        this._selectedId = id;
        const el = this._rowEls.get(id);
        this._mark(el, true);
        this._setTabStop(el);
        this._renderDetail();
        if (el && typeof el.focus === 'function') el.focus();
        this._revealDetail();
    }

    // Phones, either way up: the CSS makes the whole viewer scroll as one (overflow-y: auto), so bring the end of the
    // opened detail, where FLAG and CONFIRM sit, into view, clear of the status bar pinned over the foot. Only the
    // viewer's own scroll moves.
    _revealDetail() {
        const { wrap, detail, status } = this._dom;
        if (!wrap?.getBoundingClientRect || !detail?.getBoundingClientRect) return;
        if (window.getComputedStyle?.(wrap)?.overflowY !== 'auto') return;
        const pinned = window.getComputedStyle(status)?.position === 'sticky' ? status.getBoundingClientRect().height : 0;
        const below = detail.getBoundingClientRect().bottom - (wrap.getBoundingClientRect().bottom - pinned);
        if (below > 0) wrap.scrollTop += Math.ceil(below);
    }

    _renderDetail() {
        const host = this._dom.detail;
        host.textContent = '';
        this._syncRouteInfo();
        const row = this._state === 'ready' ? this._rows.find(r => r.id === this._selectedId) : null;
        if (!row) {
            // With a flag target the FLAG control stays on show (disabled) before any row is picked
            if (this._state === 'ready' && this._flaggable && !this._flaggedId) {
                host.classList.remove('ol-hidden');
                this._renderFlag(host, null);
            } else {
                host.classList.add('ol-hidden');
            }
            return;
        }
        host.classList.remove('ol-hidden');
        const head = this._el('div', 'ol-detail-head');
        head.textContent = 'ROW DETAIL';
        host.appendChild(head);
        const grid = this._el('div', 'ol-detail-grid', { 'data-ops-log': 'detail-grid' });
        for (const [label, value] of detailFields(row, this._clock)) {
            const l = this._el('div', 'ol-detail-label');
            l.textContent = label;
            const v = this._el('div', 'ol-detail-value', { 'data-field': label });
            v.textContent = value;
            grid.appendChild(l);
            grid.appendChild(v);
        }
        host.appendChild(grid);
        if (row.own === true) {
            const mine = this._el('div', 'ol-own-note', { 'data-ops-log': 'own-note' });
            mine.textContent = OWN_ROW_NOTE;
            host.appendChild(mine);
        }
        this._renderFlag(host, row);
    }

    // The done note and the held route line contradict each other, so the line hides once the log is flagged. It stays
    // hidden whichever row is selected: hiding it per row moved the table under the pointer (R1 m1).
    // Leave the line's text: the binder repaints [data-route-info] and would put it back.
    _syncRouteInfo() {
        const wrap = this._dom.wrap;
        if (!wrap) return;
        const done = !!this._flaggedId;
        if (done) wrap.setAttribute('data-flag-done', '');
        else wrap.removeAttribute('data-flag-done');
    }

    // The flag control (L2b). It is offered on whatever row is selected and marks nothing until a right pick.
    _renderFlag(host, row) {
        if (!this._flaggable) return;
        const box = this._el('div', 'ol-flag', { 'data-ops-log': 'flag' });
        let spoken = '';
        const note = (word, kind) => {
            const n = this._el('div', `ol-flag-note ol-flag-${kind}`, { 'data-ops-log': 'flag-note', 'data-state': kind });
            n.textContent = word;
            box.appendChild(n);
            // The "click a row first" hint is static furniture, not news: only the other notes are announced
            if (kind !== 'hint') spoken = word;
            return n;
        };
        const button = (action, word, onClick) => {
            const b = this._el('button', 'ol-btn', { type: 'button', 'data-action': action });
            b.textContent = word;
            b.addEventListener('click', onClick);
            box.appendChild(b);
            return b;
        };
        if (this._flaggedId) {
            // Once flagged there is nothing more to offer
            if (row && row.id === this._flaggedId) {
                note(this._flaggedNote, 'done');
                // A log with no note of its own only said 'FLAGGED': name the row that was taken
                if (this._flaggedNote === DEFAULT_FLAGGED_NOTE) {
                    const what = this._el('div', 'ol-flag-note ol-flag-done', { 'data-ops-log': 'flag-what' });
                    what.textContent = `Row flagged: ${detailFields(row, this._clock).map(f => f[1]).filter(Boolean).join(' · ')}`;
                    box.appendChild(what);
                    spoken = `${spoken}. ${what.textContent}`;
                    const completesTask = [...this._flagActions, ...this._completionActions]
                        .some(a => a && a.type === 'complete_task' && a.taskId);
                    if (completesTask) {
                        const before = spoken; // note() replaces it
                        note(FLAG_TASK_NOTE, 'done').setAttribute('data-ops-log', 'flag-use');
                        spoken = `${before}. ${FLAG_TASK_NOTE}`;
                    }
                }
            } else { this._announce(''); return; }
        } else if (this._burned) {
            // Burned: no FLAG control at all, only the message (also with no row selected)
            note(this._burnMessage, 'burned');
        } else if (row && this._flagState === 'confirm') {
            note(this._burnKey ? `FLAG THIS ROW AS THE ANOMALY? ${BURN_WARNING}` : 'FLAG THIS ROW AS THE ANOMALY?', 'confirm');
            button('flag-confirm', 'CONFIRM', () => this._confirmFlag(row.id));
            button('flag-cancel', 'CANCEL', () => { this._flagState = 'idle'; this._renderDetail(); this._focusFlag('flag'); });
        } else {
            if (row && this._flagState === 'wrong') {
                const extra = this._wrongNotes[cellText(row, 'as') === '-' ? 'unnamed' : 'named'];
                note(extra ? `NOT THIS ONE. ${extra}` : 'NOT THIS ONE', 'wrong');
            }
            if (row && this._flagState === 'own') note(OWN_FLAG_NOTE, 'own');
            const b = button('flag', this._flagLabel, () => {
                if (!this._selectedId) return;
                // The player's own row: no confirm, no burn, nothing run; one line says it costs nothing
                if (this._isOwnRow(this._selectedId)) { this._flagState = 'own'; this._renderDetail(); this._focusFlag('flag'); return; }
                this._flagState = 'confirm'; this._renderDetail(); this._focusFlag('flag-confirm');
            });
            if (!row) {
                // Disabled until a row is selected, with the reason beside it
                b.disabled = true;
                b.setAttribute('disabled', 'disabled');
                b.setAttribute('aria-disabled', 'true');
                note(`${pressVerb()} a row first`, 'hint');
            }
        }
        host.appendChild(box);
        this._announce(spoken);
    }

    // Set the live region's text only when it changes, so a re-render of the same note is not announced again
    _announce(text) {
        const live = this._dom.live;
        if (live && live.textContent !== text) live.textContent = text;
    }

    _focusFlag(action) {
        const b = this._dom.detail.querySelector(`[data-action="${action}"]`);
        if (b && typeof b.focus === 'function') b.focus();
        this._revealDetail();
    }

    // The check is local: the picked row's id against anomaly.rowId. A wrong pick marks nothing and runs
    // nothing; a right one runs flagActions then completionActions once and marks the row.
    _confirmFlag(rowId) {
        if (this._flaggedId || this._closed) return;
        if (this._burned) return;
        if (this._isOwnRow(rowId)) { this._flagState = 'own'; this._renderDetail(); this._focusFlag('flag'); return; }
        if (!this._anomalyId || rowId !== this._anomalyId) {
            if (this._burnKey) {
                // Opt-in burn: lock this log's flag, remember it as one global, grant nothing
                this._burned = true;
                this._flagState = 'idle';
                this._setGlobalAndNotify(this._burnKey, true);
                this._renderDetail();
                this._renderStatus(); // the "...then press FLAG" cue no longer applies once the log is burned
                const tr = this._rowEls.get(rowId);
                if (tr && typeof tr.focus === 'function') tr.focus();
                this._revealDetail();
                return;
            }
            this._flagState = 'wrong';
            this._renderDetail();
            this._focusFlag('flag');
            return;
        }
        this._flaggedId = rowId;
        this._flagState = 'idle';
        this._cacheAnswer();
        this._runActions(this._flagActions);
        this._runActions(this._completionActions);
        this._renderTable();
        this._renderDetail();
        // Focus stays on the flagged row (the confirm button it replaced is gone)
        const tr = this._rowEls.get(rowId);
        if (tr && typeof tr.focus === 'function') tr.focus();
        this._revealDetail();
    }

    // A row the server marked as the player's own sign-in, and never the anomaly row itself
    _isOwnRow(id) {
        if (!id || id === this._anomalyId) return false;
        const row = this._rows.find(r => r.id === id);
        return !!row && row.own === true;
    }

    // The same global-setting path log-filter uses (its _executeActions): set_global and complete_task
    _runActions(actions) {
        if (!Array.isArray(actions)) return;
        for (const action of actions) {
            if (!action || typeof action !== 'object') continue;
            if (action.type === 'set_global' && typeof action.key === 'string') {
                this._setGlobalAndNotify(action.key, action.value);
            } else if (action.type === 'complete_task') {
                window.objectivesManager?.completeTask(action.taskId);
            }
        }
    }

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

    _renderStatus() {
        const base = this._state === 'ready' ? countText(this._visibleRows().length, this._rows.length) : '';
        this._dom.count.textContent = this._note && this._state === 'ready' ? `${base}  ${this._note}` : base;
        if (this._dom.instruction) {
            this._dom.instruction.textContent = this._state === 'ready' && !this._flaggedId && !this._burned
                ? (this._cueText || `${pressVerb()} the row that doesn't fit, then press ${this._flagLabel}.`) : '';
        }
    }
}
