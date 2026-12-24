// Log filter minigame: wording and reopen state come from the scenario (D8, 2026-10-09).
// Run with: node --test test/js/log-filter-wording.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const WRITE_GLOBAL_STUB = 'export const writeGlobal = (n, v) => { const g = window.gameState.globalVariables; g[n] = v; (globalThis.__written ||= []).push([n, v]); return { changed: true }; };';
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// Minimal DOM: enough for the minigame's render paths
class FakeEl {
    constructor(tag) {
        this.tag = tag; this.children = []; this.parent = null; this.listeners = {};
        this.classes = new Set(); this.style = {}; this._text = '';
        const self = this;
        this.classList = {
            add: (...c) => c.forEach(x => self.classes.add(x)),
            remove: (...c) => c.forEach(x => self.classes.delete(x)),
            toggle: (c, on) => { (on === undefined ? !self.classes.has(c) : on) ? self.classes.add(c) : self.classes.delete(c); },
            contains: (c) => self.classes.has(c)
        };
    }
    set textContent(v) { this._text = String(v); this.children = []; }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(' '); }
    set innerHTML(v) { this.children = []; this._text = ''; }
    appendChild(c) { if (c.parent) c.remove(); c.parent = this; this.children.push(c); return c; }
    insertBefore(c, ref) { if (c.parent) c.remove(); c.parent = this; const i = this.children.indexOf(ref); this.children.splice(i < 0 ? this.children.length : i, 0, c); return c; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; }
    addEventListener(n, cb) { (this.listeners[n] ||= []).push(cb); }
    click() { (this.listeners.click || []).forEach(cb => cb()); }
    matches(sel) { return sel.split(',').map(s => s.trim()).some(s => s.startsWith('.') && this.classes.has(s.slice(1))); }
    querySelectorAll(sel) { const out = []; const walk = (n) => n.children.forEach(c => { if (c.matches(sel)) out.push(c); walk(c); }); walk(this); return out; }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
globalThis.document = { createElement: (t) => new FakeEl(t), createTextNode: (t) => { const e = new FakeEl('#text'); e._text = t; return e; } };
globalThis.window = { gameState: { globalVariables: {} } };

const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } start() {} cleanup() {} complete() {} markSuccessPending() { this._successPending = true; } }');
let src = readFileSync(join(js, 'minigames/log-filter/log-filter-minigame.js'), 'utf8');
src = src.split(`'../framework/base-minigame.js'`).join(`'${base}'`)
         .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
         .split(`'../../utils/scroll-cue.js'`).join(`'${dataUrl('export const attachScrollCue = () => ({ update() {}, destroy() {}, cue: null });')}'`)
    .split(`'../../systems/global-writer.js'`).join(`'${dataUrl(WRITE_GLOBAL_STUB)}'`);
const { LogFilterMinigame } = await import(dataUrl(src));


const anomaly = { user: 'm.blake', ip: '185.220.101.47', country: 'RO', mfa: 'NO', result: 'ACCEPT', timestamp: '2025-11-03 08:52', position: 5 };
const vpn = (extra = {}) => ({
    logType: 'vpn', entryCount: 10, anomaly, flagConfirmBody: 'Flag it?',
    completionActions: [{ type: 'set_global', key: 'vpn_done', value: true }],
    ...extra
});
const withTab = (extra = {}) => vpn({
    additionalTabs: [{ id: 'tool_history', type: 'audit_log', label: 'ENG TOOL HISTORY', auditEntries: [] }],
    requireAllTabs: true,
    progressActions: [{ type: 'set_global', key: 'history_seen', value: true, trigger: 'tab_viewed', tabId: 'tool_history' }],
    ...extra
});

function make(data, globals = {}) {
    globalThis.window.gameState.globalVariables = { ...globals };
    globalThis.window.npcManager = { setGlobalVariable: () => {} };
    return new LogFilterMinigame(new FakeEl('div'), { sprite: { scenarioData: { minigameData: data } } });
}

test('defaults are built from the scenario, with no mission-specific wording', () => {
    const plain = make(vpn());
    assert.equal(plain._completeBanner, '✓ INVESTIGATION COMPLETE: Session flagged.');
    const tabbed = make(withTab());
    assert.equal(tabbed._completeBanner, '✓ INVESTIGATION COMPLETE: Session flagged. ENG TOOL HISTORY reviewed.');
    assert.match(tabbed._nextTabPrompt, /Open the ENG TOOL HISTORY tab/);
    assert.equal(tabbed._nextTabButton, '[VIEW ENG TOOL HISTORY →]');
    const src = readFileSync(join(js, 'minigames/log-filter/log-filter-minigame.js'), 'utf8');
    assert.doesNotMatch(src, /SIS|sis_audit|jump_server_confirmed/, 'no sis02 names left in the engine');
});

test('scenario wording overrides the defaults', () => {
    const m = make(withTab({ completeBanner: 'Done.', nextTabPrompt: 'Go on.', nextTabButton: '[GO]' }));
    assert.deepEqual([m._completeBanner, m._nextTabPrompt, m._nextTabButton], ['Done.', 'Go on.', '[GO]']);
});

test('reopen: the completion global marks it done; tab_viewed globals mark tabs visited', () => {
    const m = make(withTab(), { vpn_done: true, history_seen: true });
    m._resumeStateFromGlobals();
    assert.equal(m._sessionFlagged, true);
    assert.equal(m._completionFired, true);
    assert.ok(m._tabsVisited.has('tool_history'));

    const fresh = make(withTab(), {});
    fresh._resumeStateFromGlobals();
    assert.equal(fresh._sessionFlagged, false);
    assert.ok(!fresh._tabsVisited.has('tool_history'));

    const explicit = make(vpn({ completedGlobal: 'other' }), { vpn_done: true });
    explicit._resumeStateFromGlobals();
    assert.equal(explicit._sessionFlagged, false, 'completedGlobal wins over the derived one');
});

test('flag cue is on by default for a log with an anomaly; flagCue: false opts out; instructionText wins; no anomaly, no cue (R1-O1)', () => {
    const cueOf = (data) => {
        const m = make(vpn(data));
        m._dom = { statusBar: new FakeEl('div') };
        m._currentTab = 'session_log';
        m._updateStatusBar();
        return m._dom.statusBar.querySelector('.lf-status-bar-instruction');
    };
    assert.equal(cueOf({}).textContent, "Select the entry that doesn't fit, then press [FLAG SESSION].", 'default on, names the button');
    assert.equal(cueOf({ flagCue: true }).textContent, "Select the entry that doesn't fit, then press [FLAG SESSION].");
    assert.ok(!cueOf({ flagCue: false }), 'flagCue: false opts out');
    assert.ok(!cueOf({ anomaly: undefined }), 'no flag target, no cue');
    assert.ok(!cueOf({ anomaly: undefined, flagCue: true }), 'no flag target, no cue even with flagCue');
    assert.equal(cueOf({ instructionText: 'Click a row to read it.' }).textContent, 'Click a row to read it.', 'authored wording wins');
    assert.equal(cueOf({ instructionText: 'Click a row to read it.', flagCue: false }).textContent, 'Click a row to read it.');
    const noAnomalyCued = cueOf({ anomaly: undefined, instructionText: 'Click a row to read it.' });
    assert.equal(noAnomalyCued.textContent, 'Click a row to read it.');
});

test('instructionText adds a cue to the status bar on the log tab', () => {
    const cued = make(vpn({ instructionText: 'Click a row to read it.' }));
    cued._dom = { statusBar: new FakeEl('div') };
    cued._currentTab = 'session_log';
    cued._updateStatusBar();
    assert.equal(cued._dom.statusBar.querySelector('.lf-status-bar-instruction').textContent, 'Click a row to read it.');
});

test('the cue goes once the login is flagged (sis01 reading R2 m4)', () => {
    const cued = make(vpn({ instructionText: 'Click a row to read it.' }));
    cued._dom = { statusBar: new FakeEl('div') };
    cued._currentTab = 'session_log';
    cued._sessionFlagged = true;
    cued._updateStatusBar();
    assert.ok(!cued._dom.statusBar.querySelector('.lf-status-bar-instruction'));
});

// Flagging ticks the task at once (flagActions); closing before the required tab used to leave the
// completion global unset, so the objective said done and the story did not (sis02, 23 Dec)
const flagged = (extra = {}) => withTab({
    flagActions: [{ type: 'complete_task', taskId: 'find_login' }], ...extra
});
function play(data, globals = {}) {
    const m = make(data, globals);
    const sets = [], tasks = [];
    globalThis.window.npcManager = { setGlobalVariable: (k, v) => sets.push([k, v]) };
    globalThis.window.objectivesManager = { completeTask: (id) => tasks.push(id) };
    m._dom = { statusBar: new FakeEl('div'), tabBar: new FakeEl('div') };
    m._closeOverlay = () => {};
    return { m, sets, tasks };
}

test('closing after the flag but before the required tab records the same completion', () => {
    const { m, sets, tasks } = play(flagged());
    m._onFlagConfirmed();
    assert.deepEqual(tasks, ['find_login']);
    assert.deepEqual(sets, [], 'still open: the full route waits for the tab');
    m.cleanup();
    assert.deepEqual(sets, [['vpn_done', true]], 'completion recorded, the unopened tab is not');
    m.cleanup();
    assert.equal(sets.length, 1, 'never twice');

    const again = play(flagged(), { vpn_done: true });
    again.m._resumeStateFromGlobals();
    assert.equal(again.m._sessionFlagged, true, 'reopens as flagged');
    again.m.cleanup();
    assert.deepEqual(again.sets, []);
});

test('the full route records completion once, and closing then adds nothing', () => {
    const { m, sets } = play(flagged());
    m._tabsVisited.add('tool_history');
    m._onFlagConfirmed();
    m.cleanup();
    assert.deepEqual(sets, [['vpn_done', true]]);
});

test('closing without a flag, or on a log with no flagActions, records nothing', () => {
    const unflagged = play(flagged());
    unflagged.m.cleanup();
    assert.deepEqual([unflagged.sets, unflagged.tasks], [[], []]);
    const plain = play(withTab());
    plain.m._onFlagConfirmed();
    plain.m.cleanup();
    assert.deepEqual(plain.sets, []);
});

test('reopened after an early close, the banner points at the unread tab instead of calling it reviewed', () => {
    const bannerFor = (data, globals) => {
        const { m } = play(data, globals);
        m._resumeStateFromGlobals();
        const body = new FakeEl('div');
        m._renderFilterPane = () => {};
        m._renderLogTable = () => {};
        m._renderSessionLogTab(body);
        return body.querySelector('.lf-complete-banner').textContent;
    };
    assert.match(bannerFor(flagged(), { vpn_done: true }), /Open the ENG TOOL HISTORY tab/);
    assert.match(bannerFor(flagged(), { vpn_done: true, history_seen: true }), /ENG TOOL HISTORY reviewed/);
    assert.match(bannerFor(flagged({ progressActions: [] }), { vpn_done: true }), /reviewed/, 'unknown: as before');
});

// Opening the last required tab used to start the 1.4 s close, so the log shut before anyone
// could read it (sis02 by finger, 24 Dec)
test('opening the last required tab completes the log but leaves it open to read', () => {
    const { m, sets } = play(flagged());
    m._destroyScrollCues = () => {};
    m._dom.body = new FakeEl('div');
    m._onFlagConfirmed();
    m._switchTab('tool_history');
    assert.deepEqual(sets.filter(([k]) => k === 'vpn_done'), [['vpn_done', true]], 'completion recorded at once');
    assert.equal(m._closeTimer, null, 'no timed close');
    assert.equal(m._successPending, true, "the player's own close counts as finished");
    assert.match(m._dom.statusBar.textContent, /Close this window when you have finished reading/);
    m.cleanup();
    assert.equal(sets.filter(([k]) => k === 'vpn_done').length, 1, 'never twice');
});

test('flagging last, on the log itself, still closes by itself', () => {
    const { m } = play(flagged());
    m._tabsVisited.add('tool_history');
    m._onFlagConfirmed();
    assert.notEqual(m._closeTimer, null);
    assert.ok(!m._successPending);
    clearTimeout(m._closeTimer);
});
